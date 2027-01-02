import { presetTypography, typographyDefaults } from "../typography";

export const categories = [
  "General English",
  "Short Stories",
  "Technology",
  "Science",
  "History",
  "Nature",
  "Personal Development",
  "Travel and Geography",
  "Education",
  "Society and Communication",
  "Custom Text",
];
export const levels = ["Beginner", "Intermediate", "Advanced"];
export type Passage = {
  id: string;
  title: string;
  category: string;
  difficulty: string;
  content: string;
  saved?: boolean;
};
const book = {
  font: "Serif",
  responsive: false,
  size: 25,
  line: 1.85,
  width: "Comfortable",
  letter: 0,
  word: 0,
  gap: 18,
  weight: 400,
  spacesShown: "Off",
  separators: false,
  highlight: true,
};
const typing = {
  ...book,
  ...presetTypography(typographyDefaults),
  gap: 28,
  width: "Wide",
  spacesShown: "Current space only",
};
export const readingDefaults = {
  ...typing,
  preset: "Typing",
  custom: undefined as typeof book | undefined,
  blink: true,
  opacity: 100,
  upcoming: 76,
  completed: 90,
  errors: true,
  breaks: true,
  scroll: "Smooth continuous",
  speed: "Normal",
  stats: true,
  capitals: true,
  punctuation: true,
  numbers: true,
  enter: true,
  stop: false,
  backspace: true,
  quotes: true,
  spaces: true,
  whitespace: true,
  lines: true,
  dashes: true,
};
export type Reading = typeof readingDefaults;
export function selectPreset(r: Reading, preset: string): Reading {
  const values =
    preset === "Reading" ? book : preset === "Typing" ? typing : r.custom;
  return { ...r, ...values, caret: r.caret, preset };
}

export function editReading(r: Reading, next: Reading): Reading {
  const keys = Object.keys(book) as (keyof typeof book)[];
  if (!keys.some((k) => r[k] !== next[k])) return next;
  if (next.size !== r.size) next = { ...next, responsive: false };
  const custom = Object.fromEntries(
    keys.map((k) => [k, next[k]]),
  ) as typeof book;
  return { ...next, preset: "Custom", custom };
}
export const changesTarget = [
  "capitals",
  "punctuation",
  "numbers",
  "enter",
  "quotes",
  "spaces",
  "whitespace",
  "lines",
  "dashes",
] as const;
export function settings(value: unknown): Reading {
  const legacy = value && typeof value === "object" && !("preset" in value);
  const out = legacy
    ? { ...readingDefaults, ...book, preset: "Custom" }
    : { ...readingDefaults };
  if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      if (
        Object.hasOwn(out, k) &&
        typeof v === typeof out[k as keyof Reading] &&
        (typeof v !== "number" || Number.isFinite(v))
      )
        Object.assign(out, { [k]: v });
    }
  // Old saved Typing profiles used wide letter spacing. Normalize them
  // only when the values still match the old preset defaults.
  if (out.preset === "Typing" && out.letter === 1.5 && out.word === 6) {
    out.letter = 0;
    out.word = typing.word;
  }
  if (out.preset === "Typing" && out.word === 4) out.word = typing.word;
  // Old profiles and bookmarks contain only individual fields.
  const saved =
    value && typeof value === "object" && "custom" in value
      ? value.custom
      : null;
  const source = out.preset === "Custom" && !saved ? out : saved;
  if (source && typeof source === "object") {
    const custom = { ...book };
    for (const k of Object.keys(book) as (keyof typeof book)[]) {
      const v = (source as Record<string, unknown>)[k];
      if (
        typeof v === typeof book[k] &&
        (typeof v !== "number" || Number.isFinite(v))
      )
        Object.assign(custom, { [k]: v });
    }
    if (custom.font === "App font") custom.font = "Courier New";
    if (custom.font === "Monospace") custom.font = "monospace";
    out.custom = custom;
  }
  return out;
}
export const words = (text: string) => text.match(/\S+/gu)?.length ?? 0;
export const estimate = (text: string) => Math.ceil(words(text) / 40);
export function normalize(text: string, r: Reading) {
  let t = text.replace(/\r\n?/g, "\n");
  if (r.lines) t = t.replace(/\n(?:[ \t]*\n)+/g, "\n");
  if (r.whitespace)
    t = t.replace(/[^\S\n]/gu, " ").replace(/[\u200B\uFEFF]/g, "");
  if (r.quotes) t = t.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'");
  if (r.dashes) t = t.replace(/[–—‑−]/g, "-");
  if (!r.capitals) t = t.toLowerCase();
  if (!r.punctuation) t = t.replace(/[\p{P}\p{S}]/gu, "");
  if (!r.numbers) t = t.replace(/\p{N}/gu, "");
  if (r.spaces) t = t.replace(/ +/g, " ").replace(/ *\n */g, "\n");
  return t.trim();
}
export function filter(
  list: Passage[],
  q: string,
  category = "",
  difficulty = "",
) {
  return list.filter(
    (p) =>
      (!category || p.category === category) &&
      (!difficulty || p.difficulty === difficulty) &&
      (p.title + " " + p.content)
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
}
export function randomPassage(list: Passage[], recent: string[]) {
  const fresh = list.filter((p) => !recent.includes(p.id));
  if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
  return [...list].sort(
    (a, b) => recent.indexOf(b.id) - recent.indexOf(a.id),
  )[0];
}
export type PageInfo = {
  title: string;
  category: string;
  difficulty: string;
  total: number;
  completed: number;
  typed: number;
  paragraphs: number;
  percent: number;
  finished: boolean;
};
export function validInfo(v: unknown): v is PageInfo {
  const p = v as PageInfo;
  return (
    !!p &&
    [p.title, p.category, p.difficulty].every((x) => typeof x === "string") &&
    typeof p.finished === "boolean" &&
    [p.total, p.completed, p.typed, p.paragraphs, p.percent].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) &&
    p.percent <= 100 &&
    p.completed <= p.total &&
    p.typed <= p.completed
  );
}
