import { day, streak } from "./Report";
import type { Entry } from "./history";

export const modes = [
  "All modes",
  "Pages",
  "Timed",
  "Words",
  "Custom keys",
  "Unlimited",
];
export const ranges = [
  "Last 5 tests",
  "Last 10 tests",
  "Last 30 tests",
  "Last 7 days",
  "Last 30 days",
  "All available history",
];
export function timed(r: Entry) {
  return !r.pages && /(?:sec|min|\d+:\d+)$/.test(r.mode);
}
export function matches(r: Entry, mode: string) {
  if (r.pages) return mode === "Pages" || mode === "All modes";
  switch (mode) {
    case "Pages":
      return false;
    case "Timed":
      return timed(r);
    case "Words":
      return r.practice
        ? r.practice.length === "Word count"
        : r.mode.startsWith("Words");
    case "Custom keys":
      return r.mode.startsWith("Keys");
    case "Unlimited":
      return r.mode.endsWith("Unlimited");
    default:
      return true;
  }
}
export function filterReports(
  all: Entry[],
  mode: string,
  range: string,
  ms: number,
  today = day(),
) {
  const count = Number(range.split(" ")[1]);
  const rows = all.filter((r) => {
    if (!matches(r, mode) || (ms && (!timed(r) || r.duration !== ms)))
      return false;
    if (!range.endsWith("days")) return true;
    if (r.timestamp === undefined) return false;
    const age = today - day(new Date(r.timestamp));
    return age >= 0 && age < count;
  });
  return range.endsWith("tests") ? rows.slice(0, count) : rows;
}

export function summary(reports: Entry[]) {
  let speed = 0,
    best = 0,
    duration = 0,
    hits = 0,
    errors = 0;
  for (const r of reports) {
    speed += r.wpm;
    best = Math.max(best, r.wpm);
    duration += r.duration;
    errors += r.errors;
    hits += r.hits;
  }
  return {
    wpm: reports.length ? speed / reports.length : 0,
    best,
    duration,
    count: reports.length,
    accuracy: hits ? (100 * (hits - errors)) / hits : 0,
  };
}

export type KeyStats = {
  key: string;
  total: number;
  bad: number;
  times: number;
  avg: number | null;
  accuracy: number;
};
export function keyStats(reports: Entry[]) {
  const stats = new Map<string, KeyStats>();
  for (const report of reports)
    for (const row of report.rows) {
      // Only letters can appear on the heatmap or start a targeted letter drill.
      if (!/^[a-z]$/.test(row.key)) continue;
      const s = stats.get(row.key) ?? {
        key: row.key,
        total: 0,
        bad: 0,
        times: 0,
        avg: null,
        accuracy: 0,
      };
      s.total += row.total;
      s.bad += row.bad;
      if (row.times && row.avg !== null) {
        s.avg =
          ((s.avg ?? 0) * s.times + row.avg * row.times) /
          (s.times + row.times);
        s.times += row.times;
      }
      s.accuracy = (100 * (s.total - s.bad)) / s.total;
      stats.set(s.key, s);
    }
  return stats;
}
export function accuracyBand(k?: KeyStats) {
  return !k || k.total < 10
    ? "unknown"
    : k.accuracy >= 95
      ? "good"
      : k.accuracy >= 85
        ? "fair"
        : "poor";
}
export function recommendations(keys: Map<string, KeyStats>) {
  return [...keys.values()]
    .filter((k) => k.total >= 10 && k.bad > 0)
    .sort((a, b) => a.accuracy - b.accuracy || (b.avg ?? 0) - (a.avg ?? 0))
    .slice(0, 3);
}

export function comparisons(reports: Entry[]) {
  if (reports.some((r) => r.pages)) return;
  const half = Math.floor(reports.length / 2);
  if (half < 3) return;
  const recent = reports.slice(0, half),
    older = reports.slice(-half);
  return {
    half,
    recent: summary(recent),
    older: summary(older),
    recentKeys: keyStats(recent),
    olderKeys: keyStats(older),
  };
}

export function insights(
  reports: Entry[],
  keys: Map<string, KeyStats>,
  comparison: ReturnType<typeof comparisons>,
) {
  const messages: string[] = [];
  if (comparison) {
    const { recent, older, half } = comparison;
    const diff = recent.accuracy - older.accuracy;
    const change = recent.wpm - older.wpm;
    if (change >= 1 && diff <= -1)
      messages.push(
        "Speed rose while accuracy fell. Try keeping a steady pace.",
      );
    else if (Math.abs(diff) >= 1)
      messages.push(
        "Accuracy " +
          (diff > 0 ? "rose" : "fell") +
          " by " +
          Math.abs(diff).toFixed(1) +
          " percentage points across the two groups of " +
          half +
          " tests.",
      );
    else if (change >= 1)
      messages.push(
        "Average speed rose by " +
          change.toFixed(1) +
          " WPM while accuracy held steady.",
      );
    if (reports[0].wpm > summary(reports.slice(1)).best)
      messages.push("Your latest test is the fastest in this selection.");
  }
  const slow = [...keys.values()]
    .filter((k) => k.times >= 10)
    .sort((a, b) => b.avg! - a.avg!);
  if (slow.length > 1 && slow[0].avg! > slow[1].avg!)
    messages.push(
      slow[0].key.toUpperCase() +
        " has the longest average interval among letters with at least 10 timing samples (" +
        Math.round(slow[0].avg!) +
        " ms).",
    );
  const frequent = recommendations(keys).filter(
    (k) => k.bad >= 3 && k.accuracy < 90,
  );
  if (frequent.length)
    messages.push(
      "More than 1 in 10 attempts missed the target on " +
        frequent.map((k) => k.key.toUpperCase()).join(", ") +
        ".",
    );
  return messages;
}

export function activity(reports: Entry[], days: number[], today = day()) {
  const buckets = new Map<number, Entry[]>();
  for (const r of reports) {
    if (r.timestamp === undefined) continue;
    const date = day(new Date(r.timestamp));
    const bucket = buckets.get(date) ?? [];
    bucket.push(r);
    buckets.set(date, bucket);
  }
  const active = [...new Set([...days, ...buckets.keys()])]
    .filter((d) => d <= today)
    .sort((a, b) => a - b);
  let run = 0,
    longest = 0,
    most: number | undefined;
  const calendar = new Map<number, ReturnType<typeof summary> | null>();
  active.forEach((date, i) => {
    run = active[i - 1] === date - 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    const rows = buckets.get(date);
    calendar.set(date, rows ? summary(rows) : null);
    if (
      rows &&
      (most === undefined || rows.length >= buckets.get(most)!.length)
    )
      most = date;
  });
  return {
    calendar,
    most,
    longest,
    current: streak(active, today),
    total: active.length,
    earliest: active[0],
  };
}
export const dateLabel = (d: number) =>
  new Date(d * 86400000).toLocaleDateString(undefined, {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export function timeLabel(ms: number) {
  const secs = Math.floor(ms / 1000);
  return secs < 60
    ? ms > 0 && secs === 0
      ? "<1s"
      : secs + "s"
    : secs < 3600
      ? Math.floor(secs / 60) + "m " + (secs % 60) + "s"
      : Math.floor(secs / 3600) + "h " + Math.floor((secs % 3600) / 60) + "m";
}
