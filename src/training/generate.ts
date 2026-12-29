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
// Common Words stays a continuous stream. Short phrases share the existing
// shuffle bags and leave the count and round semantics to the session.
const easyPhrases = [
  "morning coffee makes everyone smile",
  "fresh bread from the bakery",
  "walking together after school",
  "sunlight through the kitchen window",
  "reading quietly before breakfast",
  "a friendly voice answered",
  "another evening with friends",
  "remember to bring your jacket",
];
const everyday = [
  "The lake is quiet, and I can't hear the wind.",
  "It's getting late, but the sky is still bright outside.",
  "We missed the bus, so we're walking home together today.",
  "If you're free tonight, come over for dinner with us.",
  "The rain has stopped, and there's a rainbow over town.",
  "I packed lunch, but I didn't bring anything to drink.",
  "After work, we'll meet at the cafe near the station.",
  "When you're ready, we can take the long way home.",
];
const questions = [
  "Did you hear the rain?",
  "Where did you find it?",
  "Can we try again tomorrow?",
  "Have you seen my keys?",
];
const snippets = [
  "const total = (price * quantity) + tax;",
  "return cache[key] ?? fetchValue(key);",
  "if (latency >= threshold) retry();",
  "const average = samples.reduce(add, 0) / samples.length;",
];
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
  const easy = bag(easyPhrases);
  const line = bag(previous ? everyday : everyday.slice(1));
  const question = bag(questions);
  const shortLine = bag([
    "It's late, so let's go.",
    "Come in, we're almost ready.",
    "Relax, there's plenty of time.",
  ]);
  const snippet = bag(snippets);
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
  function customGroup(base: string, i: number) {
    if (i % 4 === 1 && chance(r.numberRate)) return number();
    if (i % 4 === 3 && chance(r.symbolRate)) return pick([...r.symbols]);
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
    if (level === 1) {
      add(easy());
      while (words.length < count) add(sentence().slice(0, -1).toLowerCase());
    } else if (level === 2) {
      // Ten-word lines and short questions fit the standard count presets.
      if (!last && count >= 10) add(everyday[0]);
      while (words.length < count) {
        if (words.length % 25 === 10) add(question());
        else if (count - words.length <= 5) add(shortLine());
        else add(line());
      }
    } else {
      const date = numberValue("Dates", level, random);
      const time = numberValue("Times", level, random);
      if (level === 3) {
        if (count === 1) return date;
        const city = pick(["Paris", "London", "Berlin", "Delhi", "Tokyo"]);
        add(`On ${date} in ${city}, the ${time} train arrived; we boarded.`);
      } else {
        add(snippet());
        add(`[build log] ${date} UTC, ${time} status=OK; token: ${token()}`);
      }
      while (words.length < count) add(sentence());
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
            : customGroup(word(), i),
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
