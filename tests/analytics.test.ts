import { describe, it, expect, vi } from "vitest";
import {
  activity,
  summary,
  filterReports,
  keyStats,
  accuracyBand,
  recommendations,
  comparisons,
  insights,
} from "../src/analytics";
import { day, report } from "../src/Report";
import {
  emptyHistory,
  merge,
  parseBackup,
  backup,
  entries,
  csv,
  validReport,
  type Entry,
} from "../src/history";
import { migrate } from "../src/archive";

const today = day();
function sample(
  id: string,
  key = "a",
  hits = 10,
  bad = 1,
  delay = 100,
  age = 0,
): Entry {
  const date = new Date();
  date.setDate(date.getDate() - age);
  return {
    ...report(
      Array.from({ length: hits }, (_, i) => ({
        key,
        ms: i * delay,
        ok: i >= bad,
        delay: i ? delay : null,
      })),
      60000,
      50,
      Math.round((100 * (hits - bad)) / hits),
      "1 min",
    ),
    id,
    timestamp: date.getTime(),
  };
}
describe("history analytics", () => {
  it("weights accuracy by attempts and times by measured intervals", () => {
    const reports = [sample("a"), sample("b", "a", 20, 8, 300)];
    expect(summary(reports)).toEqual({
      accuracy: 70,
      wpm: 50,
      best: 50,
      count: 2,
      duration: 120000,
    });
    const a = keyStats(reports).get("a")!;
    expect(a.accuracy).toBe(70);
    expect(a.times).toBe(28);
    expect(a.avg).toBeCloseTo((9 * 100 + 19 * 300) / 28);
    expect(accuracyBand(a)).toBe("poor");
  });
  it("ranks eligible keys by rate then response time and applies exact rating boundaries", () => {
    const keys = keyStats([
      sample("a", "a", 9, 9),
      sample("b", "b", 20, 1),
      sample("c", "c", 20, 3),
      sample("d", "d", 20, 3, 400),
      sample("e", "e", 20, 4),
    ]);
    expect(["a", "b", "c", "e"].map((k) => accuracyBand(keys.get(k)))).toEqual([
      "unknown",
      "good",
      "fair",
      "poor",
    ]);
    expect(recommendations(keys).map((k) => k.key)).toEqual(["e", "d", "c"]);
    expect(recommendations(keyStats([sample("x", "x", 20, 0)]))).toEqual([]);
  });
  it("keeps punctuation and spaces in report totals but out of letter drills", () => {
    const records = [
      sample("comma", ",", 12, 12),
      sample("space", " ", 20, 15),
      sample("letter", "r", 10, 2),
    ];
    expect(summary(records).accuracy).toBeCloseTo((13 / 42) * 100);
    const stats = keyStats(records);
    expect([...stats.keys()]).toEqual(["r"]);
    expect(recommendations(stats).map((k) => k.key)).toEqual(["r"]);
  });
  it("filters before applying range limits and matches identical timed durations", () => {
    const records = Array.from({ length: 40 }, (_, i) =>
      sample(String(i), "k", 10, 2, 100, i),
    );
    records[0].mode = "Keys · Unlimited";
    records[1].mode = "Words · 25";
    records[2].mode = "Keys · 1 min";
    expect(
      filterReports(records, "Timed", "Last 5 tests", 60000).map((r) => r.id),
    ).toEqual(["2", "3", "4", "5", "6"]);
    expect(filterReports(records, "All modes", "Last 7 days", 0)).toHaveLength(
      7,
    );
    expect(
      filterReports(records, "Unlimited", "Last 10 tests", 0),
    ).toHaveLength(1);
    expect(
      filterReports(records, "Custom keys", "Last 30 days", 0),
    ).toHaveLength(2);
    expect(filterReports(records, "Words", "Last 30 tests", 0)).toHaveLength(1);
  });
  it("uses local days and preserves unknown test counts on older active dates", () => {
    const a = activity(
      [sample("1"), sample("2")],
      [today - 1, today - 3, today - 4, today - 5],
    );
    expect(a).toMatchObject({ total: 5, longest: 3, current: 2, most: today });
    expect(a.calendar.get(today - 1)).toBeNull();
    expect(a.calendar.get(today)?.duration).toBe(120000);
    expect(activity([], [today - 1, today - 2]).current).toBe(2);
  });
  it("avoids fabricated insights and trends", () => {
    expect(comparisons([sample("a")])).toBeUndefined();
    expect(insights([], new Map(), undefined)).toEqual([]);
    const records = Array.from({ length: 6 }, (_, i) => ({
      ...sample(String(i)),
      wpm: 70 - i,
    }));
    expect(
      insights(records, keyStats(records), comparisons(records)).join(" "),
    ).toContain("fastest");
  });
});
describe("backup and migration", () => {
  it("validates records, prevents duplicate imports and escapes spreadsheet formulas", () => {
    const r = sample("1");
    const h = { ...emptyHistory, reports: [r] };
    expect(merge(h, parseBackup(backup(h))).reports).toEqual([r]);
    expect(() =>
      parseBackup(backup({ ...h, reports: [{ ...r, hits: 0 }] })),
    ).toThrow();
    expect(entries([{}, null, { ...r, rows: [null] }, r])).toEqual([r]);
    expect(validReport({ ...r, points: [Infinity] })).toBe(false);
    expect(csv([{ ...r, mode: "  =1+1", date: "-1" }])).toContain('"\'  =1+1"');
  });
  it("verifies migration, keeps the source and skips already copied sessions", async () => {
    const { id, timestamp, ...old } = sample("1");
    const original = {
      ...emptyHistory,
      reports: entries([old, old]),
      days: [today],
    };
    let db = emptyHistory;
    const write = vi.fn(async (delta) => {
      db = merge(db, delta);
    });
    const first = await migrate(original, async () => db, write);
    const second = await migrate(original, async () => db, write);
    expect(first.reports).toHaveLength(2);
    expect(second).toEqual(first);
    expect(write).toHaveBeenCalledTimes(1);
    await expect(
      migrate(
        original,
        async () => emptyHistory,
        async () => {},
      ),
    ).rejects.toThrow("verify");
    expect(original.reports).toHaveLength(2);
  });
});
