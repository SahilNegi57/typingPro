import { pangrams, sentences, twisters, vocabulary } from "./content";
import { quotes } from "./quotes";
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
  bank,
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
const simple = vocabulary.filter((w) => w.length <= 5);
const technical =
  "algorithm archive bandwidth calibration circuit compiler configuration constraint database deployment efficiency encryption framework function geometry hypothesis interface inventory latency measurement network parameter precision protocol resolution sequence simulation spectrum storage template threshold variable workflow".split(
    " ",
  );
const more = [...new Set([...vocabulary, ...technical])];
const challenging =
  "axis byte code core data disk echo edge flux grid hash heap host icon idle iris item java lens link load loop mass mode node path peak port rate risk scan slot task unit user view wave wire zone abstract analogy argument assess balance channel circuit command concept context control convert culture design develop digital dynamic economy element engine feature formula history improve inspect insight install logic method pattern process project quality science service signal system theory"
    .split(" ")
    .concat(technical);
export function wordPool(r: Rules) {
  return (r.vocabulary === "Challenging" ? challenging : vocabulary).filter(
    (w) => {
      const n = w.length;
      return r.length === "Short"
        ? n <= 4
        : r.length === "Medium"
          ? n >= 5 && n <= 7
          : r.length === "Long"
            ? n >= 8
            : true;
    },
  );
}
const keyVocabulary = [
  ...new Set([
    ...more,
    ...bank,
    ..."dash flash flag glass half hall shall shake shade salad glad flask sad dad lad fad alas ask".split(
      " ",
    ),
  ]),
];

function matches(setup: Setup, keys: string) {
  const custom = setup.difficulty === "Custom";
  const pool = custom ? wordPool(setup.rules) : keyVocabulary;
  return pool.filter(
    (w) =>
      [...w].every((letter) => keys.includes(letter)) &&
      (custom || setup.difficulty !== "Beginner" || w.length <= 5),
  );
}

export function keyError(setup: Setup, drill: KeyDrill) {
  if (setup.content !== "Selected Keys") return "";
  if (!validKeys(drill.keys)) return "Choose at least one letter.";
  if (drill.strategy === "words" && matches(setup, drill.keys).length < 3)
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
// Shuffle bags belong to a single exercise, including all its timed blocks.
export function generator(
  setup: Setup,
  drill?: KeyDrill,
  random: () => number = Math.random,
  previous = "",
) {
  const { content: c, difficulty: d, rules: r } = setup;
  const error = setupError(setup);
  if (error) throw Error(error);
  const custom = d === "Custom";
  const level = custom ? 2 : levels.indexOf(d);
  const pick = <T>(items: readonly T[]) =>
    items[Math.floor(random() * items.length)];
  const chance = (rate: number) => random() * 100 < rate;
  function bag(pool: string[]) {
    let rest: string[] = [];
    let last = previous.split(" ")[0];
    return () => {
      if (!rest.length) {
        rest = pool.slice();
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        if (
          rest.length > 1 &&
          (last === rest.at(-1) || previous.startsWith(rest.at(-1)!))
        )
          rest.unshift(rest.pop()!);
      }
      return (last = rest.pop()!);
    };
  }
  let wordList = custom
    ? wordPool(r)
    : level === 0
      ? simple
      : level === 1
        ? vocabulary.filter((w) => w.length >= 4 && w.length <= 7)
        : level === 2
          ? vocabulary
          : more.filter((w) => w.length >= 6);
  if (c === "Selected Keys") {
    if (!drill) throw Error("Choose some letters.");
    const issue = keyError(setup, drill);
    if (issue) throw Error(issue);
    if (drill.strategy === "words") {
      const allowed = matches(setup, drill.keys);
      const longer = allowed.filter((w) => w.length >= level + 3);
      wordList = !custom && level && longer.length >= 3 ? longer : allowed;
    }
  }
  const nextWord = bag(wordList);
  const compound = bag([
    "don't",
    "we'll",
    "today's",
    "well-known",
    "self-care",
  ]);
  const token = bag([
    "C++",
    "user_id",
    "UTF-8",
    "index.html",
    "x86_64",
    "input/output",
    "#include",
  ]);

  const word = () => (custom && r.repeat ? pick(wordList) : nextWord());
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
  const sentence = bag(sentences.map((row) => row[level]));
  let source: string[] = [];
  if (fixed(c)) {
    source = library[c as keyof typeof library];
    if (!custom) {
      const ranked = source.slice().sort((a, b) => a.length - b.length);
      const size = Math.ceil(ranked.length * 0.5);
      const start = Math.round(((ranked.length - size) * level) / 4);
      source = ranked.slice(start, start + size);
    }
  }
  const fixedText = bag(source);
  let index = 0;
  function phrase() {
    if (c === "Pangrams" && setup.pangram >= 0)
      return pangrams[
        (setup.pangram + (setup.sequence ? index++ : 0)) % pangrams.length
      ];
    if (fixed(c)) return fixedText();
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
  function group(base: string, i: number) {
    if (custom) {
      // Each cycle reserves one number slot and one symbol slot. Other
      // positions always remain words, even with all four controls at 100%.
      if (i % 4 === 1 && chance(r.numberRate)) return number();
      if (i % 4 === 3 && chance(r.symbolRate)) return pick([...r.symbols]);
      return (
        (chance(r.capsRate) ? caseWord(base, r, random) : base) +
        (chance(r.markRate) ? pick([...r.marks]) : "")
      );
    }
    // Keep punctuation attached to whole words.
    if (level < 2) return base;
    if (level === 2 && i % 8 === 3) return compound();
    if (level >= 3 && i % 6 === 2)
      return numberValue(
        (["Dates", "Times", "Percentages"] as const)[Math.floor(i / 6) % 3],
        level,
        random,
      );
    if (level === 4 && i % 6 === 4) return token();
    if (level >= 3 && i % 6 === 3) return base + (i % 12 === 3 ? "," : ";");
    return i === 0 ? first(base) : base;
  }
  let last = previous;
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
        return Array.from({ length: count }, (_, i) => {
          const base = groups?.[i] ?? word();
          if (custom)
            return chance(r.capsRate) ? caseWord(base, r, random) : base;
          return level >= 2 && i === 0 ? first(base) : base;
        }).join(" ");
      }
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
            : group(word(), i),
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
