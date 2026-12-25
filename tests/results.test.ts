import { markers } from "../src/results/PerformanceTimeline";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { report, type Hit, type Result } from "../src/Report";
import { entries, backup, parseBackup } from "../src/history";
import {
  collectRhythm,
  comparison,
  drillSignature,
  missedRows,
  rawWpm,
  rhythmStats,
  sample,
  speed,
  validRhythm,
} from "../src/results/metrics";
let Session: typeof import("../src/session").Session;
beforeAll(async () => {
  vi.stubGlobal("fetch", async () => new Response());
  ({ Session } = await import("../src/session"));
});
afterAll(() => vi.unstubAllGlobals());

function hit(ms: number, key = "t", ok = true): Hit {
  return { ms, key, ok, delay: ms ? 50 : null };
}

it("preserves net WPM, cumulative accuracy, correct runs and error timestamps through corrections", () => {
  const s = new Session({ mode: "Time", seconds: null });
  s.press("t", 100);
  s.press("!", 250);
  s.press("Backspace", 300);
  s.press("h", 650);
  s.press("Backspace", 1150);
  s.press("x", 1200);
  s.press("Backspace", 1250);
  s.press("h", 2300);
  s.press("e", 2450);
  const stats = s.stats(2600);
  const rhythm = s.rhythm(2600)!;
  expect(sample(rhythm, 2500, 0)).toMatchObject({
    wpm: 24,
    raw: 36,
    burst: 24,
    accuracy: 67,
    cumulative: 1,
    misses: [[150, "h"]],
  });
  expect(sample(rhythm, 2500, 1)).toMatchObject({
    wpm: 6,
    raw: 24,
    burst: 0,
    accuracy: 50,
    cumulative: 2,
    misses: [[1100, "h"]],
  });
  const final = sample(rhythm, 2500, 2);
  expect(final).toMatchObject({
    wpm: 14,
    raw: 29,
    burst: null,
    accuracy: 67,
    cumulative: 2,
    misses: [],
  });
  expect(final.wpm).toBe(stats.speed);
  expect(final.accuracy).toBe(stats.accuracy);
  const r = report(
    s.events,
    stats.elapsed,
    stats.speed,
    stats.accuracy,
    "Unlimited",
  );
  expect(r.best).toBe(2);
  expect(validRhythm(rhythm, r)).toBe(true);
});

it("retains simultaneous errors, spaces, punctuation and sorts misses by count then rate", () => {
  const events = [
    hit(0),
    hit(5, "t", false),
    hit(5, " ", false),
    hit(9, ".", false),
    hit(11, "t", false),
    hit(1000, "q", false),
  ];
  const rhythm = collectRhythm(events, [], 2000)!;
  expect(sample(rhythm, 2000, 0).misses).toEqual([
    [5, "t"],
    [5, " "],
    [9, "."],
    [11, "t"],
  ]);
  expect(sample(rhythm, 2000, 1).misses).toEqual([[1000, "q"]]);
  const r = report(events, 2000, 6, 17, "2 sec");
  expect(missedRows(r.rows).map((x) => x.key)).toEqual(["t", " ", ".", "q"]);
  expect(entries([r])).toHaveLength(1);
});

it("uses a trailing three seconds including errors and a fractional final cutoff", () => {
  const rhythm = collectRhythm(
    [hit(0), hit(1200), hit(1500), hit(2200, "a", false), hit(2500), hit(4500)],
    [],
    4500,
  )!;
  expect(sample(rhythm, 4500, 2).raw).toBe(20);
  expect(sample(rhythm, 4500, 3).raw).toBe(16);
  expect(sample(rhythm, 4500, 4)).toMatchObject({
    raw: 16,
    wpm: 13,
    accuracy: 83,
    burst: null,
  });
  expect(rawWpm(6, 4500)).toBe(16);
});
it("measures consistency across whole seconds including idle time and ignores a partial burst", () => {
  const regular = collectRhythm(
    [hit(0), hit(400), hit(1000), hit(1500), hit(2000), hit(2001), hit(2002)],
    [],
    2010,
  )!;
  expect(rhythmStats(regular, 2010)).toEqual({ peak: 24, consistency: 100 });
  const paused = collectRhythm([hit(0), hit(400)], [], 2000)!;
  expect(rhythmStats(paused, 2000)).toEqual({ peak: 24, consistency: 50 });
  expect(sample(paused, 2000, 1).burst).toBe(0);
  expect(
    rhythmStats(collectRhythm([hit(0, "x", false)], [], 4000), 4000),
  ).toEqual({ peak: 0, consistency: null });
});
it("avoids invented measurements for empty, zero-time and sub-second tests", () => {
  expect(collectRhythm([], [], 1000)).toBeUndefined();
  expect(collectRhythm([hit(0)], [], 0)).toBeUndefined();
  expect(rawWpm(1, 0)).toBeNull();
  expect(speed(1, 0)).toBe(0);
  const rhythm = collectRhythm([hit(0)], [], 200)!;
  expect(sample(rhythm, 200, 0)).toMatchObject({
    end: 200,
    wpm: 12,
    raw: 60,
    accuracy: 100,
    burst: null,
  });
  expect(rhythmStats(rhythm, 200)).toEqual({ peak: null, consistency: null });
  expect(rhythmStats(rhythm, 1000).consistency).toBeNull();
});

it("stores only active seconds in a long unlimited run and excludes Progress time", () => {
  const s = new Session({ mode: "Time", seconds: null });
  s.press("t", 0);
  s.pause(400);
  s.resume(10400);
  s.press("h", 10500);
  s.press("e", 36010000);
  const rhythm = s.rhythm(36012000)!;
  expect(rhythm.totals).toHaveLength(2);
  expect(sample(rhythm, 36002000, 0).wpm).toBe(24);
  expect(sample(rhythm, 36002000, 20000)).toMatchObject({
    raw: 0,
    burst: 0,
    accuracy: 100,
  });
  expect(sample(rhythm, 36002000, 36001).wpm).toBe(s.stats(36012000).speed);
});
it("round-trips real timelines and keeps older scores when optional details are unavailable", () => {
  const events = [hit(0), hit(2, "a", false)];
  const r = report(events, 1000, 12, 50, "1 sec");
  const entry = { ...r, id: "abc", rhythm: collectRhythm(events, [], 1000) };
  expect(
    parseBackup(backup({ reports: [entry], days: [], legacy: [] })).reports[0],
  ).toEqual(entry);
  expect(entries([r])[0].rhythm).toBeUndefined();
  expect(entries([{ ...entry, rhythm: { totals: null } }])[0].wpm).toBe(12);
  expect(
    entries([{ ...entry, rhythm: { totals: null } }])[0].rhythm,
  ).toBeUndefined();
});

it("rejects contradictory timeline details on import and keeps the local score readable", () => {
  const events = [hit(0), hit(1250, "a", false), hit(3400)];
  const base = report(events, 4000, 6, 67, "4 sec");
  const rhythm = collectRhythm(events, [], base.duration)!;
  expect(validRhythm(rhythm, base)).toBe(true);
  for (const invalid of [
    { ...rhythm, misses: [[2250, "a"]] },
    { ...rhythm, misses: [[1250, "t"]] },
    { ...rhythm, finalWindow: 3 },
  ]) {
    const record = { ...base, rhythm: invalid };
    const [saved] = entries([record]);
    expect(saved.wpm).toBe(6);
    expect(saved.rhythm).toBeUndefined();
    expect(() => entries([record], true)).toThrow("Invalid session timeline");
  }
});

it("only compares previous equivalent completed tests, matching drill strategy and letters", () => {
  const base: Result = {
    ...report([hit(0)], 30000, 50, 100, "30 sec"),
    timestamp: 500,
  };
  const old = { ...base, timestamp: 400, wpm: 47 };
  expect(
    comparison(base, [
      base,
      { ...old, mode: "Words · 30" },
      { ...old, duration: 60000 },
      { ...old, timestamp: 600 },
    ]),
  ).toBeUndefined();
  expect(comparison(base, [old])?.label).toContain("New best in saved history");
  expect(
    comparison(base, [old, { ...old, wpm: 70, timestamp: 200 }])?.label,
  ).toBe("+3 WPM vs previous test");
  expect(comparison({ ...base, hits: 0 }, [old])).toBeUndefined();
  expect(
    comparison({ ...base, duration: 10000 }, [{ ...old, duration: 10000 }]),
  ).toBeUndefined();
  const custom = { ...base, mode: "01:15", duration: 75000 };
  expect(
    comparison(custom, [{ ...custom, timestamp: 300, wpm: 40 }])?.label,
  ).toContain("+10 WPM");
  expect(
    comparison({ ...base, mode: "Unlimited" }, [{ ...old, mode: "Unlimited" }]),
  ).toBeUndefined();
  const drill = drillSignature({
    mode: "Keys",
    drill: { keys: "qa", strategy: "weak" },
    count: 10,
  });
  const keys = { ...base, drill, mode: "Keys · 10" };
  expect(drill).toBe("weak-aq");
  expect(
    comparison(keys, [
      { ...old, mode: keys.mode, drill: "custom-aq" },
      { ...old, mode: keys.mode, drill: "weak-az" },
      { ...old, mode: "Keys · 25", drill },
    ]),
  ).toBeUndefined();
  expect(
    comparison(keys, [{ ...old, mode: keys.mode, drill, duration: 41000 }])
      ?.label,
  ).toContain("New best");
});
it("reserves trophies for records and distinguishes improvement, decline and ties", () => {
  const base = {
    ...report([hit(0)], 30000, 50, 100, "30 sec"),
    timestamp: 400,
  };
  for (const [previous, kind] of [
    [45, "up"],
    [55, "down"],
    [50, "equal"],
  ] as const) {
    expect(
      comparison(base, [
        { ...base, wpm: previous, timestamp: 300 },
        { ...base, wpm: 60, timestamp: 200 },
      ])?.kind,
    ).toBe(kind);
  }
  expect(comparison(base, [{ ...base, wpm: 45, timestamp: 300 }])?.kind).toBe(
    "best",
  );
});
it("regroups crowded intervals on resize without changing timestamps or totals", () => {
  const events = [
    hit(0, "x", false),
    hit(600, " ", false),
    hit(1700, "t", false),
    hit(5999, "a", false),
  ];
  const r = {
    ...report(events, 6000, 0, 0, "6 sec"),
    rhythm: collectRhythm(events, [], 6000),
  };
  const wide = markers(r, 800),
    narrow = markers(r, 60);
  expect(wide.map((m) => m.misses.length)).toEqual([2, 1, 1]);
  expect(narrow.map((m) => m.misses.length)).toEqual([3, 1]);
  expect(narrow.flatMap((m) => m.misses)).toEqual(
    events.map((e) => [e.ms, e.key]),
  );
});
