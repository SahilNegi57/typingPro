import type { Hit, Result } from "../Report";
import type { Exercise } from "../session";
import { signature } from "../training/analytics";

// Store only changed seconds. Cumulative counters let the chart query long idle
// periods without materializing a sample for each second of an unlimited test.
type Totals = [
  second: number,
  attempts: number,
  correct: number,
  retained: number,
];
export type Rhythm = {
  totals: Totals[];
  misses: [ms: number, key: string][];
  finalWindow: number;
};
export function collectRhythm(
  events: Hit[],
  removed: number[],
  duration: number,
): Rhythm | undefined {
  if (!events.length || duration <= 0) return;
  const totals: Totals[] = [],
    misses: Rhythm["misses"] = [];
  const last = Math.ceil(duration / 1000) - 1;
  let i = 0,
    j = 0,
    correct = 0,
    finalWindow = 0;
  const bucket = (ms: number) => Math.min(last, Math.floor(ms / 1000));
  while (i < events.length || j < removed.length) {
    const second = bucket(
      Math.min(events[i]?.ms ?? Infinity, removed[j] ?? Infinity),
    );
    while (i < events.length && bucket(events[i].ms) === second) {
      const event = events[i++];
      if (event.ok) correct++;
      else misses.push([event.ms, event.key]);
      if (event.ms >= duration - 3000) finalWindow++;
    }
    while (j < removed.length && bucket(removed[j]) === second) j++;
    totals.push([second, i, correct, correct - j]);
  }
  return { totals, misses, finalWindow };
}

export function validRhythm(value: unknown, r: Result): value is Rhythm {
  if (!value || typeof value !== "object" || r.duration <= 0) return false;
  const v = value as Rhythm;
  if (
    !Array.isArray(v.totals) ||
    !v.totals.length ||
    !Array.isArray(v.misses) ||
    v.misses.length !== r.errors ||
    !Number.isSafeInteger(v.finalWindow) ||
    v.finalWindow < 0 ||
    v.finalWindow > r.hits
  )
    return false;
  let previous = -1,
    hits = 0,
    right = 0,
    deleted = 0,
    lastMiss = -1;
  const remaining = new Map(r.rows.map((row) => [row.key, row.bad]));
  const last = Math.ceil(r.duration / 1000) - 1;
  for (const row of v.totals) {
    if (
      !Array.isArray(row) ||
      row.length !== 4 ||
      !row.every((n) => Number.isSafeInteger(n) && n >= 0)
    )
      return false;
    const [second, total, correct, net] = row;
    if (
      second <= previous ||
      second > last ||
      total < hits ||
      correct < right ||
      correct - right > total - hits ||
      correct - net < deleted
    )
      return false;
    // The tooltip slices the ordered misses using these cumulative counts.
    // Validate the time bucket and target as well as the total error count.
    const errors = total - correct;
    if (errors > r.errors) return false;
    for (let i = hits - right; i < errors; i++) {
      const miss = v.misses[i];
      if (!Array.isArray(miss) || miss.length !== 2) return false;
      const [ms, key] = miss;
      const count = remaining.get(key);
      if (
        !count ||
        !Number.isFinite(ms) ||
        ms < lastMiss ||
        ms > r.duration ||
        Math.min(last, Math.floor(ms / 1000)) !== second
      )
        return false;
      lastMiss = ms;
      remaining.set(key, count - 1);
    }
    previous = second;
    hits = total;
    right = correct;
    deleted = correct - net;
  }
  // A fractional cutoff can split one bucket. Only that bucket is ambiguous.
  const cutoff = (r.duration - 3000) / 1000;
  const maxWindow = hits - at(v.totals, Math.floor(cutoff) - 1)[1];
  const minWindow = hits - at(v.totals, Math.ceil(cutoff) - 1)[1];
  return (
    v.finalWindow >= minWindow &&
    v.finalWindow <= maxWindow &&
    hits === r.hits &&
    hits - right === r.errors &&
    speed(right - deleted, r.duration) === r.wpm
  );
}

export function speed(correct: number, ms: number) {
  return ms ? Math.round((correct * 12000) / Math.max(1000, ms)) : 0;
}
export function rawWpm(attempts: number, ms: number) {
  return ms > 0 ? Math.round((attempts * 12000) / ms) : null;
}
const zero: Totals = [-1, 0, 0, 0];
function at(rows: Totals[], second: number) {
  let lo = 0,
    hi = rows.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (rows[mid][0] <= second) lo = mid + 1;
    else hi = mid;
  }
  return rows[lo - 1] ?? zero;
}

export function sample(rhythm: Rhythm, duration: number, index: number) {
  const end = Math.min(duration, (index + 1) * 1000);
  const [, hits, correct, net] = at(rhythm.totals, index);
  const [, before, prior] = at(rhythm.totals, index - 1);
  const windowHits =
    end === duration
      ? rhythm.finalWindow
      : hits - at(rhythm.totals, index - 3)[1];
  const cumulative = hits - correct;
  return {
    end,
    wpm: speed(net, end),
    raw: rawWpm(windowHits, Math.min(end, 3000)),
    burst: end - index * 1000 === 1000 ? (correct - prior) * 12 : null,
    accuracy: hits ? Math.round((correct * 100) / hits) : null,
    cumulative,
    misses: rhythm.misses.slice(before - prior, cumulative),
  };
}

// Population coefficient of variation of aligned, complete one-second buckets.
// Missing buckets are real idle seconds. Only the partial tail is excluded.
export function rhythmStats(rhythm: Rhythm | undefined, duration: number) {
  const n = Math.floor(duration / 1000);
  if (!rhythm || !n) return { peak: null, consistency: null };
  let total = 0,
    squares = 0,
    peak = 0;
  for (const [second, , correct] of rhythm.totals) {
    if (second >= n) break;
    const count = correct - total;
    total = correct;
    squares += count * count;
    peak = Math.max(peak, count * 12);
  }
  const mean = total / n;
  const deviation = Math.sqrt(Math.max(0, squares / n - mean * mean));
  const consistency =
    n >= 2 && mean > 0 ? Math.round(100 / (1 + deviation / mean)) : null;
  return { peak, consistency };
}

export function drillSignature(config: Exercise) {
  return config.mode === "Keys"
    ? config.drill.strategy + "-" + [...config.drill.keys].sort().join("")
    : undefined;
}
export function comparison(r: Result, history: Result[]) {
  if (r.practice && !r.practice.complete) return;
  const setup = signature(r.practice);
  if (
    !r.timestamp ||
    !r.hits ||
    r.duration <= 0 ||
    !r.wpm ||
    r.mode.endsWith("Unlimited")
  )
    return;
  const pages = !!r.pages;
  const keys = pages || r.mode.startsWith("Keys");
  if (keys && !r.drill) return;
  const limit = pages
    ? r.mode.slice("Pages · ".length)
    : keys
      ? r.mode.slice(7)
      : r.mode;
  const completed = (a: Result) => a.pages?.length === 1 && a.pages[0].finished;
  if (pages && limit === "Complete passage" && !completed(r)) return;
  const timed = /^(?:(\d+) (sec|min)|(\d+):(\d+))$/.exec(limit);
  if (timed) {
    const seconds = timed[1]
      ? Number(timed[1]) * (timed[2] === "min" ? 60 : 1)
      : Number(timed[3]) * 60 + Number(timed[4]);
    if (seconds * 1000 !== r.duration) return;
  } else if (
    r.practice?.length !== "One round" &&
    !(pages && limit === "Complete passage") &&
    !/^(Keys|Words) · [1-9]\d*$/.test(r.mode)
  )
    return;
  let best = -1,
    previous: Result | undefined;
  for (const old of history) {
    if (
      !old.timestamp ||
      old.timestamp >= r.timestamp ||
      old.mode !== r.mode ||
      (old.practice && !old.practice.complete) ||
      signature(old.practice) !== setup ||
      !old.hits ||
      !old.duration ||
      (timed && old.duration !== r.duration) ||
      (pages &&
        (!old.pages || (limit === "Complete passage" && !completed(old)))) ||
      (keys && old.drill !== r.drill)
    )
      continue;
    if (!previous || old.timestamp > previous.timestamp!) previous = old;
    best = Math.max(best, old.wpm);
  }
  if (!previous) return;
  const diff = r.wpm - previous.wpm;
  if (r.wpm > best)
    return {
      kind: "best",
      label: "New best in saved history · +" + diff + " WPM vs previous",
    } as const;
  if (diff)
    return {
      kind: diff > 0 ? "up" : "down",
      label: (diff > 0 ? "+" : "") + diff + " WPM vs previous test",
    } as const;
  return { kind: "equal", label: "No change from previous test" } as const;
}

export function keyLabel(key: string) {
  return key === "\n"
    ? "Enter"
    : key === "\t"
      ? "Tab"
      : key === " "
        ? "Space"
        : key.toUpperCase();
}

export function missedRows(rows: Result["rows"]) {
  return rows
    .filter((row) => row.bad > 0)
    .sort((a, b) => b.bad - a.bad || b.bad / b.total - a.bad / a.total);
}
