import { pangrams } from "./content";
import { record } from "../storage";
export const categories = [
  "Common Words",
  "Sentences",
  "Pangrams",
  "Famous Quotes",
  "Tongue Twisters",
  "Numbers",
  "Symbols",
  "Selected Keys",
  "Mixed Practice",
] as const;
export const levels = [
  "Beginner",
  "Easy",
  "Intermediate",
  "Advanced",
  "Expert",
  "Custom",
] as const;
export type Category = (typeof categories)[number];
export type Level = (typeof levels)[number];
export const formats = [
  "Integers",
  "Decimals",
  "Percentages",
  "Dates",
  "Times",
  "Currency",
] as const;
export type Format = (typeof formats)[number];
export const punctuation = ".,;:?!'\"-";
export const symbols = "@#$%^&*()[]{}+=/\\_<>|~`";
export const defaultRules = {
  capital: true,
  upper: false,
  mixed: false,
  repeat: false,
  length: "Any",
  vocabulary: "Everyday",
  formats: ["Integers"] as Format[],
  marks: ".,?!",
  symbols: "@#&*",
  capsRate: 20,
  numberRate: 0,
  markRate: 0,
  symbolRate: 0,
};
export type Rules = typeof defaultRules;
export type Setup = {
  content: Category;
  difficulty: Level;
  rules: Rules;
  pangram: number;
  sequence: boolean;
  coverage: boolean;
  pangramCoverage: boolean;
  strict: boolean;
};
export const standard: Setup = {
  content: "Common Words",
  difficulty: "Beginner",
  rules: defaultRules,
  pangram: 0,
  sequence: true,
  coverage: false,
  pangramCoverage: true,
  strict: false,
};
export const fixed = (c: Category) =>
  ["Famous Quotes", "Pangrams", "Tongue Twisters"].includes(c);
export const rounds = (c: Category) => fixed(c) || c === "Sentences";
export const numeric = (c: Category) => c === "Numbers" || c === "Symbols";
export function unit(c: Category, count?: number) {
  const plural = rounds(c)
    ? "rounds"
    : c === "Common Words" || c === "Mixed Practice"
      ? "words"
      : "groups";
  return count === 1 ? plural.slice(0, -1) : plural;
}
export const tracker = (s: Setup) =>
  s.content === "Pangrams"
    ? s.pangramCoverage
    : !numeric(s.content) && s.coverage;
export function setupError(s: Setup) {
  const { content: c, difficulty: d, rules: r } = s;
  if (d !== "Custom" || fixed(c)) return "";
  if (c === "Numbers")
    return r.formats.length ? "" : "Choose at least one number format.";
  if (c === "Symbols")
    return r.symbols + r.marks
      ? ""
      : "Choose at least one punctuation mark or symbol.";
  if (r.capsRate && !r.capital && !r.upper && !r.mixed)
    return "Choose a case style or set capitalization to 0%.";
  if (c === "Selected Keys") return "";
  if (r.numberRate && !r.formats.length)
    return "Choose a number format or set numbers to 0%.";
  if (r.markRate && !r.marks)
    return "Choose punctuation or set its frequency to 0%.";
  if (r.symbolRate && !r.symbols)
    return "Choose symbols or set their frequency to 0%.";
  return "";
}
export function loadSetup(data: unknown, keys = false): Setup {
  const v = record(data) ? data : {};
  const r = record(v.rules) ? v.rules : {};
  const rules = { ...defaultRules };
  for (const k of ["capital", "upper", "mixed", "repeat"] as const)
    if (typeof r[k] === "boolean") rules[k] = r[k];
  for (const k of [
    "capsRate",
    "numberRate",
    "markRate",
    "symbolRate",
  ] as const) {
    const n = r[k];
    if (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 100)
      rules[k] = n;
  }
  if (
    typeof r.length === "string" &&
    ["Any", "Short", "Medium", "Long"].includes(r.length)
  )
    rules.length = r.length;
  if (r.vocabulary === "Challenging") rules.vocabulary = r.vocabulary;
  const selected = r.formats;
  if (Array.isArray(selected))
    rules.formats = formats.filter((f) => selected.includes(f));
  for (const [key, pool] of [
    ["marks", punctuation],
    ["symbols", symbols],
  ] as const) {
    const chars = r[key];
    if (typeof chars === "string")
      rules[key] = [...pool].filter((c) => chars.includes(c)).join("");
  }
  const setup: Setup = {
    content: keys
      ? "Selected Keys"
      : (categories.find((c) => c !== "Selected Keys" && c === v.content) ??
        standard.content),
    difficulty: levels.find((d) => d === v.difficulty) ?? standard.difficulty,
    rules,
    pangram:
      typeof v.pangram === "number" &&
      Number.isInteger(v.pangram) &&
      pangrams[v.pangram]
        ? v.pangram
        : v.pangram === -1
          ? -1
          : standard.pangram,
    sequence: v.sequence !== false,
    coverage: v.coverage === true,
    pangramCoverage: v.pangramCoverage !== false,
    strict: v.strict === true,
  };
  if (setupError(setup)) setup.rules = defaultRules;
  return setup;
}
