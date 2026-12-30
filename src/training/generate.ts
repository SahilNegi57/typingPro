import { eligible, wordSelector } from "../engine/selection";
import { DrawHistory } from "./history";
export { wordPool } from "../engine/selection";
import { pangrams, sentences, twisters } from "./content";
import { quotes } from "./quotes";
import {
  conversations, easyEndings, easyScenes, findings, shortSnippets, snippets,
} from "./passages";
import {
  levels,
  formats,
  fixed,
  rounds,
  symbols,
  punctuation,
  setupError,
  type Format,
  type Rules,
  type Setup,
} from "./model";
import {
  letterGroups,
  passage,
  validKeys,
  type KeyDrill,
} from "../practice";

export const quoteSource = new Map(quotes.map((q) => [q.text, q.source]));
const library = {
  "Famous Quotes": quotes.map((q) => q.text),
  "Tongue Twisters": twisters,
  Pangrams: pangrams,
};
const sentenceBanks = levels.slice(0, 5).map((_, i) =>
  [...new Set(sentences.map(row => row[i]))],
);
const fixedBanks = Object.fromEntries(Object.entries(library).map(([name, texts]) => {
  const ranked = texts.slice().sort((a, b) => a.length - b.length);
  const size = Math.ceil(ranked.length * 0.5);
  return [name, levels.map((_, i) => {
    const start = Math.round(((ranked.length - size) * i) / 4);
    return ranked.slice(start, start + size);
  })];
}));

function pools(setup: Setup, keys?: string) {
  return eligible(setup.difficulty, keys, setup.difficulty === "Custom" ? setup.rules : undefined);
}

export function keyError(setup: Setup, drill: KeyDrill) {
  if (setup.content !== "Selected Keys") return "";
  if (!validKeys(drill.keys)) return "Choose at least one letter.";
  if (
    drill.strategy === "words" &&
    pools(setup, drill.keys).reduce((n, pool) => n + pool.words.length, 0) < 3
  )
    return "Fewer than three words match these letters and rules. Add letters or choose Key Drills.";
  return "";
}

function numberValue(f: Format, level: number, random: () => number) {
  const int = (n: number) => Math.floor(random() * n);
  const pad = (n: number) => String(n).padStart(2, "0");
  const digits = () =>
    Array.from({ length: level + 2 }, () => int(10)).join("");
  switch (f) {
    case "Integers":
      return digits();
    case "Decimals":
      return int(1000) + "." + pad(int(100));
    case "Percentages":
      return int(100) + (level >= 4 ? "." + int(10) : "") + "%";
    case "Dates":
      return 2000 + int(40) + "-" + pad(1 + int(12)) + "-" + pad(1 + int(28));
    case "Times":
      return pad(int(24)) + ":" + pad(int(60));
    case "Currency":
      return "$" + int(1000) + "." + pad(int(100));
  }
}
const first = (word: string) => word[0].toUpperCase() + word.slice(1);
export function caseWord(word: string, r: Rules, random: () => number) {
  const options = [
    r.capital && first(word),
    r.upper && word.toUpperCase(),
    r.mixed &&
      [...word].map((c, i) => (i % 2 === 0 ? c.toUpperCase() : c)).join(""),
  ].filter((s): s is string => !!s);
  return options[Math.floor(random() * options.length)] ?? word;
}
// The session supplies a copy of recent draws when continuing a configuration.
export function generator(
  setup: Setup,
  drill?: KeyDrill,
  random: () => number = Math.random,
  previous = "",
  history = new DrawHistory(),
) {
  const { content: c, difficulty: d, rules: r } = setup;
  const error = setupError(setup);
  if (error) throw Error(error);
  const custom = d === "Custom";
  const level = custom ? 2 : levels.indexOf(d);
  const pick = <T>(items: readonly T[]) =>
    items[Math.floor(random() * items.length)];
  const chance = (rate: number) => random() * 100 < rate;
  const bag = (name: string, pool: readonly string[]) =>
    history.bag(name, pool, random, previous);
  if (c === "Selected Keys") {
    if (!drill) throw Error("Choose some letters.");
    const issue = keyError(setup, drill);
    if (issue) throw Error(issue);
  }

  // Sentence-only and specialized exercises never allocate a word deck.
  let select: (() => string) | undefined;
  function word() {
    select ??= wordSelector(
      pools(setup, c === "Selected Keys" ? drill?.keys : undefined),
      random, history.words, custom && r.repeat,
      previous.split(" ", 1)[0].replace(/[^a-z]+$/i, ""),
    );
    return select();
  }
  const scene = bag("scene", level === 1 ? easyScenes : conversations);
  const endings = new Map<number, () => string>();
  function ending(size: number) {
    let next = endings.get(size);
    if (!next) {
      next = bag("ending" + size, easyEndings[size - 1]);
      endings.set(size, next);
    }
    return next();
  }
  const finding = bag("finding", findings);
  const shortLine = bag("short", [
    "It's late, so let's go.",
    "Come in, we're almost ready.",
    "Relax, there's plenty of time!",
  ]);
  const snippet = bag("snippet", Object.keys(snippets));
  const shortSnippet = bag("shortSnippet", shortSnippets);
  const token = bag("token", [
    "C++",
    "user_id",
    "UTF-8",
    "index.html",
    "x86_64",
    "input/output",
    "#include",
  ]);

  const number = () =>
    numberValue(
      pick(custom ? r.formats : formats.slice(0, [1, 1, 3, 5, 6][level])),
      level,
      random,
    );
  const symbolSet = custom
    ? r.symbols + r.marks
    : [
        "!?.",
        ",.!?-",
        "@#&*%?!",
        symbols.slice(0, 16) + punctuation,
        symbols + punctuation,
      ][level];
  const symbolGroup = () =>
    Array.from({ length: level + 2 }, () => pick([...symbolSet])).join("");
  const sentence = bag("sentence", sentenceBanks[level]);
  const fixedText = fixed(c)
    ? bag("fixed", custom ? library[c as keyof typeof library] : fixedBanks[c][level])
    : undefined;
  let index = 0;
  function phrase() {
    if (c === "Pangrams" && setup.pangram >= 0)
      return pangrams[
        (setup.pangram + (setup.sequence ? index++ : 0)) % pangrams.length
      ];
    if (fixedText) return fixedText();
    if (!custom) return sentence();
    // Short sign and label descriptions make arbitrary numeric and special
    // characters meaningful without attaching them to an unrelated sentence.
    const noun = pick([
      "label",
      "card",
      "screen",
      "sign",
      "ticket",
      "notice",
      "display",
      "poster",
      "page",
      "stamp",
    ]);
    const printed =
      [
        chance(r.numberRate) ? number() : "",
        chance(r.symbolRate) ? pick([...r.symbols]) : "",
      ].join("") || word();
    const mark = chance(r.markRate) ? pick([...r.marks]) : "";
    const templates: Record<string, string> = {
      "?": `does the ${noun} say ${printed}?`,
      "!": `look for the ${noun} marked ${printed}!`,
      ",": `on the ${noun}, we saw ${printed}`,
      ";": `check the ${noun}; it should say ${printed}`,
      ":": `the ${noun} shows this code: ${printed}`,
      "'": `the ${noun}'s code is ${printed}`,
      '"': `the ${noun} reads "${printed}"`,
      "-": `the hand-made ${noun} shows ${printed}`,
    };
    const line = templates[mark] ?? `the ${noun} reads ${printed}${mark}`;
    return chance(r.capsRate)
      ? line.replace(/^\w+/, (w) => caseWord(w, r, random))
      : line;
  }
  function customGroup(i: number) {
    if (i % 4 === 1 && chance(r.numberRate)) return number();
    if (i % 4 === 3 && chance(r.symbolRate)) return pick([...r.symbols]);
    const base = word();
    return (
      (chance(r.capsRate) ? caseWord(base, r, random) : base) +
      (chance(r.markRate) ? pick([...r.marks]) : "")
    );
  }

  let last = previous;
  function common(count: number) {
    if (level === 0) return Array.from({ length: count }, word).join(" ");
    const words: string[] = [];
    const add = (text: string) => words.push(...text.split(" "));
    if (level === 1 || level === 2) {
      while (count - words.length >= 25) add(scene());
      const remaining = count - words.length;
      if (level === 1) {
        // Split 16–24 words into two complete sentences, never a clipped one.
        // Prefer different banks so two-entry banks can shuffle independently.
        if (remaining > 15) add(ending(Math.max(8, Math.floor((remaining - 1) / 2))));
        if (words.length < count) add(ending(count - words.length));
      } else if (remaining) {
        add(remaining <= 5 ? shortLine() : scene());
      }
    } else if (level === 3) {
      const date = numberValue("Dates", level, random);
      const time = numberValue("Times", level, random);
      if (count === 1) return date;
      const city = pick(["Paris", "London", "Berlin", "Delhi", "Tokyo"]);
      add(pick([
        `On ${date} in ${city}, the ${time} meeting ended; negotiations resumed.`,
        `On ${date} in ${city}, the ${time} review concluded; funding doubled.`,
        `On ${date} in ${city}, our ${time} inspection began; conditions improved.`,
        `On ${date} in ${city}, the ${time} flight departed; operations resumed.`,
      ]));
      // Pair ten-word reports with fifteen-word findings for full blocks.
      while (words.length < count) {
        if (count - words.length >= 15) add(finding());
        if (words.length < count) add(sentence());
      }
    } else {
      if (count === 10) return shortSnippet();
      while (words.length < count) {
        const date = numberValue("Dates", level, random);
        const time = numberValue("Times", level, random);
        const code = snippet();
        add(code);
        add(snippets[code]);
        add(`[build log] ${date} UTC, ${time} status=OK; token: ${token()}`);
      }
    }
    return words.slice(0, count).join(" ");
  }
  return (count: number) => {
    if (rounds(c)) return phrase();
    const make = () => {
      if (c === "Selected Keys" && drill) {
        if (drill.strategy === "spacing" || drill.strategy === "weak")
          return passage("Keys", count, drill.keys, drill.strategy);
        const width = custom
          ? r.length === "Long"
            ? 8
            : r.length === "Medium"
              ? 6
              : 4
          : 4 + level;
        const groups =
          drill.strategy === "words"
            ? undefined
            : letterGroups([...drill.keys], count, new Set(), width);
        return groups?.join(" ") ?? Array.from({ length: count }, word).join(" ");
      }
      if (c === "Common Words" && !custom) return common(count);
      if (c === "Mixed Practice" && !custom) {
        const groups: string[] = [];
        while (groups.length < count) {
          const line = sentence().split(" ");
          if (line.length <= count - groups.length) groups.push(...line);
          const n = Math.min(4, count - groups.length);
          if (n)
            groups.push(
              ...Array.from({ length: n }, (_, i) =>
                i === 1 && level > 0
                  ? number()
                  : i === 2 && level >= 2
                    ? symbolGroup()
                    : word(),
              ),
            );
        }
        return groups.join(" ");
      }
      return Array.from({ length: count }, (_, i) =>
        c === "Numbers"
          ? number()
          : c === "Symbols"
            ? symbolGroup()
            : customGroup(i),
      ).join(" ");
    };
    let next = make();
    for (let i = 0; i < 3 && next === last; i++) next = make();
    // A small alphabet can produce the same draw repeatedly. Reorder
    // complete groups without changing coverage or custom frequency slots.
    if (
      next === last &&
      c === "Selected Keys" &&
      !custom &&
      drill?.strategy !== "words"
    ) {
      const groups = next.split(" ");
      const index = groups.findIndex((g) => g !== groups[0]);
      if (index > 0) {
        [groups[0], groups[index]] = [groups[index], groups[0]];
        next = groups.join(" ");
      }
    }
    return (last = next);
  };
}
