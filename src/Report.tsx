import { ResultsDashboard } from "./results/ResultsDashboard";
import type { Rhythm } from "./results/metrics";
export type Hit = {
  key: string;
  ms: number;
  delay: number | null;
  ok: boolean;
};
export function day(d = new Date()) {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
export function streak(days: number[], today = day()) {
  const dates = new Set(days);
  let d = today,
    n = 0;
  if (!dates.has(d)) d--;
  while (dates.has(d--)) n++;
  return n;
}
export function report(
  events: Hit[],
  duration: number,
  wpm: number,
  accuracy: number,
  mode: string,
) {
  let best = 0,
    run = 0,
    errors = 0;
  const map = new Map<
    string,
    { key: string; total: number; bad: number; times: number; sum: number }
  >();
  for (const e of events) {
    run = e.ok ? run + 1 : 0;
    best = Math.max(best, run);
    const item = map.get(e.key) ?? {
      key: e.key,
      total: 0,
      bad: 0,
      times: 0,
      sum: 0,
    };
    item.total++;
    if (!e.ok) {
      item.bad++;
      errors++;
    }
    if (e.delay !== null) {
      item.times++;
      item.sum += e.delay;
    }
    map.set(e.key, item);
  }
  const rows = Array.from(map.values(), ({ sum, ...r }) => ({
    ...r,
    avg: r.times ? Math.round(sum / r.times) : null,
  })).sort(
    (a, b) => b.bad / b.total - a.bad / a.total || (b.avg ?? 0) - (a.avg ?? 0),
  );
  const weak = rows.filter((r) => r.bad).map((r) => r.key);
  const count = Math.max(1, Math.min(60, Math.floor(duration / 1000))),
    width = Math.max(1, duration) / count;
  const points = Array<number>(count).fill(0);
  for (const e of events)
    if (e.ok) points[Math.min(count - 1, Math.floor(e.ms / width))]++;
  const finished = new Date();
  return {
    date: finished.toLocaleString(),
    timestamp: finished.getTime(),
    duration,
    wpm,
    accuracy,
    mode,
    rows,
    weak,
    best,
    hits: events.length,
    errors,
    points: points.map((n) => Math.round((n * 12000) / width)),
  };
}
export type Result = Omit<ReturnType<typeof report>, "timestamp"> & {
  timestamp?: number;
  pages?: import("./pages/model").PageInfo[];
  practice?: import("./training/analytics").PracticeInfo;
  rhythm?: Rhythm;
  drill?: string;
};

export function Report({
  days,
  ...props
}: {
  days: number[];
  r: Result;
  history?: Result[];
  again: () => void;
  resume?: () => void;
  restart?: () => void;
  difficulty?: () => void;
  targeted: (keys: string[]) => void;
  train: () => void;
}) {
  return <ResultsDashboard {...props} daily={streak(days)} />;
}
