import { validInfo } from "./pages/model";
import { parseInfo } from "./training/analytics";
import { day, type Result } from "./Report";
import { list, read, record } from "./storage";
import { validRhythm } from "./results/metrics";

export type Entry = Result & { id: string };
export type History = { reports: Entry[]; days: number[]; legacy: string[] };
export const emptyHistory: History = { reports: [], days: [], legacy: [] };
const natural = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const finite = (n: unknown): n is number =>
  typeof n === "number" &&
  Number.isFinite(n) &&
  n >= 0 &&
  n <= Number.MAX_SAFE_INTEGER;
const key = (k: unknown) => typeof k === "string" && Array.from(k).length === 1;
const label = (s: unknown): s is string =>
  typeof s === "string" && s.trim().length > 0 && s.length <= 250;
export function validReport(v: unknown): v is Result {
  if (
    !record(v) ||
    (v.pages !== undefined &&
      (!Array.isArray(v.pages) ||
        !v.pages.length ||
        !v.pages.every(validInfo))) ||
    !label(v.date) ||
    !label(v.mode) ||
    !finite(v.duration) ||
    !finite(v.wpm) ||
    !finite(v.accuracy) ||
    v.accuracy > 100 ||
    !natural(v.hits) ||
    !v.hits ||
    !natural(v.errors) ||
    v.errors > v.hits ||
    !natural(v.best) ||
    v.best > v.hits ||
    !Array.isArray(v.points) ||
    !v.points.length ||
    v.points.length > 60 ||
    !v.points.every(finite) ||
    !Array.isArray(v.weak) ||
    !v.weak.every(key) ||
    !Array.isArray(v.rows) ||
    (v.timestamp !== undefined &&
      (!natural(v.timestamp) || v.timestamp > 8640000000000000)) ||
    (v.id !== undefined && !label(v.id))
  )
    return false;
  let total = 0,
    errors = 0;
  const seen = new Set();
  for (const row of v.rows) {
    if (
      !record(row) ||
      !key(row.key) ||
      seen.has(row.key) ||
      !natural(row.total) ||
      !row.total ||
      !natural(row.bad) ||
      row.bad > row.total ||
      !natural(row.times) ||
      row.times > row.total ||
      (row.times ? !finite(row.avg) : row.avg !== null)
    )
      return false;
    total += row.total;
    errors += row.bad;
    seen.add(row.key);
  }
  return (
    total === v.hits &&
    errors === v.errors &&
    Math.abs(v.accuracy - 100 * (1 - errors / total)) <= 0.501
  );
}

// Older reports have only a locale-formatted string. Honour the local date order,
// including day-first dates that Date.parse either rejects or interprets as US dates.
const order = new Intl.DateTimeFormat()
  .formatToParts(new Date(2001, 10, 22))
  .filter((p) => ["day", "month", "year"].includes(p.type))
  .map((p) => p.type);
export function legacyTime(date: string) {
  const parts = date.match(/^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})(.*)$/);
  if (parts && parts[1].length !== 4) {
    const values = parts.slice(1, 4).map(Number);
    const y = values[order.indexOf("year")];
    let d = values[order.indexOf("day")],
      m = values[order.indexOf("month")];
    if (m > 12 && d <= 12) [m, d] = [d, m];
    if (y >= 1000 && m <= 12 && d <= 31) {
      const parsed = Date.parse(
        m + "/" + d + "/" + y + parts[4].replace(/[\u202f\u00a0]/g, " "),
      );
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  const ms = Date.parse(date);
  return Number.isFinite(ms) ? ms : undefined;
}

export function entries(input: unknown[], strict = false): Entry[] {
  const results: Entry[] = [];
  const seen = new Set<string>();
  const occurrences = new Map<string, number>();
  for (const raw of input) {
    if (!validReport(raw)) {
      if (strict) throw Error("Invalid session record. No data was imported.");
      continue;
    }
    const timestamp = raw.timestamp ?? legacyTime(raw.date);
    const base = [
      "legacy",
      raw.date.slice(0, 80),
      raw.mode.slice(0, 60),
      raw.duration,
      raw.hits,
      raw.errors,
      raw.wpm,
    ].join("|");
    const index = occurrences.get(base) ?? 0;
    occurrences.set(base, index + 1);
    const id =
      "id" in raw && typeof raw.id === "string"
        ? raw.id
        : base + "|" + (strict ? 0 : index);
    if (!seen.has(id)) {
      const entry = { ...raw, timestamp, id };
      // An invalid optional timeline must not discard a valid older score.
      if (entry.rhythm !== undefined && !validRhythm(entry.rhythm, entry)) {
        if (strict) throw Error("Invalid session timeline");
        delete entry.rhythm;
      }
      if (typeof entry.drill !== "string") delete entry.drill;
      if (entry.practice !== undefined) {
        const info = parseInfo(entry.practice);
        if (info) entry.practice = info;
        else delete entry.practice;
      }
      results.push(entry);
    }
    seen.add(id);
  }
  return results;
}
export function validDay(d: unknown): d is number {
  return natural(d) && d <= day() + 1;
}
export function localHistory(): History {
  const raw = list("reports");
  const legacy = list("history").slice(raw.length).filter(label);
  const old = {
    reports: entries(raw),
    days: list("days").filter(validDay),
    legacy,
  };
  const extra = read("archive");
  if (!record(extra)) return old;
  return merge(old, {
    reports: Array.isArray(extra.reports) ? entries(extra.reports) : [],
    days: Array.isArray(extra.days) ? extra.days.filter(validDay) : [],
    legacy: Array.isArray(extra.legacy) ? extra.legacy.filter(label) : [],
  });
}
export function merge(a: History, b: History): History {
  const byId = new Map(a.reports.map((r) => [r.id, r]));
  for (const r of b.reports) if (!byId.has(r.id)) byId.set(r.id, r);
  const reports = Array.from(byId.values()).sort(
    (x, y) => (y.timestamp ?? -1) - (x.timestamp ?? -1),
  );
  const days = new Set([...a.days, ...b.days]);
  for (const r of reports)
    if (r.timestamp !== undefined) days.add(day(new Date(r.timestamp)));
  return {
    reports,
    days: [...days],
    legacy: [...new Set([...a.legacy, ...b.legacy])],
  };
}

export function parseBackup(text: string): History {
  const data: unknown = JSON.parse(text);
  if (
    !record(data) ||
    data.format !== "TypingPRo/history/1" ||
    !Array.isArray(data.reports) ||
    !Array.isArray(data.days) ||
    !data.days.every(validDay) ||
    !Array.isArray(data.legacy) ||
    !data.legacy.every(label)
  )
    throw Error("Select a valid TypingPRo history backup.");
  const reports = entries(data.reports, true);
  if (
    reports.some(
      (r) => r.timestamp === undefined && !r.id.startsWith("legacy|"),
    )
  )
    throw Error("Missing test date");
  return { reports, days: data.days, legacy: data.legacy };
}
export function backup(h: History) {
  return JSON.stringify({ format: "TypingPRo/history/1", ...h });
}
export function csv(reports: Entry[]) {
  function field(value: string | number) {
    const s = String(value);
    return (
      '"' +
      (/^[\s\u0000-\u001f]*[=+@\-]/.test(s) ? "'" : "") +
      s.replaceAll('"', '""') +
      '"'
    );
  }
  return [
    "Date and time,Mode,Duration (ms),WPM,Accuracy (%),Errors,Attempts",
    ...reports.map((r) =>
      [r.date, r.mode, r.duration, r.wpm, r.accuracy, r.errors, r.hits]
        .map(field)
        .join(","),
    ),
  ].join("\r\n");
}
