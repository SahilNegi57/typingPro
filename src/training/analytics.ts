import type { Session } from "../session";
import type { Result } from "../Report";
import { record } from "../storage";
import {
  categories,
  levels,
  loadSetup,
  punctuation,
  symbols,
  rounds,
  unit,
  type Setup,
} from "./model";

export const lengths = [
  "Time",
  "Word count",
  "Group count",
  "One round",
  "Rounds",
  "Unlimited",
] as const;
export type PracticeInfo = {
  setup: Setup;
  length: (typeof lengths)[number];
  complete: boolean;
  covered: string;
  missed: string;
  capitals: { total: number; bad: number };
  prompt?: string;
};
export function practiceLabel(r: Pick<Result, "mode" | "practice">) {
  if (!r.practice) return r.mode;
  const { setup, length } = r.practice;
  const count = r.mode.split(" · ").at(-1)!;
  const limit =
    length === "One round" || length === "Unlimited"
      ? length
      : length === "Time"
        ? count
        : count + " " + unit(setup.content, Number(count));
  return [setup.content, setup.difficulty, limit].join(" · ");
}
export function practiceInfo(s: Session, now: number): PracticeInfo {
  const { config, setup } = s;
  return {
    setup,
    length: config.one
      ? "One round"
      : "seconds" in config
        ? config.seconds === null
          ? "Unlimited"
          : "Time"
        : rounds(setup.content)
          ? "Rounds"
          : config.mode === "Keys" ||
              ["Numbers", "Symbols"].includes(setup.content)
            ? "Group count"
            : "Word count",
    complete: s.done || s.expired(now),
    covered: [...s.covered].sort().join(""),
    missed: [...s.missed].sort().join(""),
    capitals: { ...s.capitals },
    prompt: config.one && rounds(setup.content) ? s.blocks[0] : undefined,
  };
}
export function parseInfo(raw: unknown): PracticeInfo | undefined {
  if (!record(raw) || !record(raw.setup) || !record(raw.capitals)) return;
  const {
    setup,
    length,
    complete,
    covered,
    missed,
    capitals: { total, bad },
    prompt,
  } = raw;
  const kind = lengths.find((l) => l === length);
  if (
    !kind ||
    !categories.some((c) => c === setup.content) ||
    !levels.some((d) => d === setup.difficulty) ||
    typeof complete !== "boolean" ||
    typeof covered !== "string" ||
    typeof missed !== "string" ||
    ![covered, missed].every(
      (s) => /^[a-z]{0,26}$/.test(s) && new Set(s).size === s.length,
    ) ||
    typeof total !== "number" ||
    typeof bad !== "number" ||
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(bad) ||
    bad < 0 ||
    total < bad
  )
    return;
  return {
    setup: loadSetup(setup, setup.content === "Selected Keys"),
    length: kind,
    complete,
    covered,
    missed,
    capitals: { total, bad },
    prompt:
      typeof prompt === "string" && prompt.length <= 500 ? prompt : undefined,
  };
}
export function signature(info?: PracticeInfo) {
  if (!info) return "";
  const { content, difficulty, strict, rules, pangram, sequence } = info.setup;
  return JSON.stringify([
    content,
    difficulty,
    strict,
    info.length,
    info.prompt,
    content === "Pangrams" ? [pangram, sequence] : null,
    difficulty === "Custom"
      ? [
          rules.capital,
          rules.upper,
          rules.mixed,
          rules.repeat,
          rules.length,
          rules.vocabulary,
          [...rules.formats].sort(),
          [...rules.marks].sort(),
          [...rules.symbols].sort(),
          rules.capsRate,
          rules.markRate,
          rules.numberRate,
          rules.symbolRate,
        ]
      : null,
  ]);
}
export const special = (key: string) => (punctuation + symbols).includes(key);
export function breakdown(results: Result[]) {
  const counts = {
    Number: { total: 0, bad: 0 },
    Punctuation: { total: 0, bad: 0 },
    Symbol: { total: 0, bad: 0 },
    Capitalization: { total: 0, bad: 0 },
  };
  for (const r of results) {
    if (!r.practice) continue;
    counts.Capitalization.total += r.practice.capitals.total;
    counts.Capitalization.bad += r.practice.capitals.bad;
    for (const row of r.rows) {
      if (
        r.practice.setup.content === "Symbols" &&
        punctuation.includes(row.key)
      ) {
        counts.Symbol.total += row.total;
        counts.Symbol.bad += row.bad;
      }
      const slot = /^\d$/.test(row.key)
        ? counts.Number
        : punctuation.includes(row.key)
          ? counts.Punctuation
          : symbols.includes(row.key)
            ? counts.Symbol
            : null;
      if (slot) {
        slot.total += row.total;
        slot.bad += row.bad;
      }
    }
  }
  return Object.entries(counts).map(([name, { total, bad }]) => ({
    name,
    total,
    bad,
    accuracy: total ? Math.round((100 * (total - bad)) / total) + "%" : "—",
  }));
}
