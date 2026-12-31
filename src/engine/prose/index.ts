import { easyScenes, easyEndings, conversations } from "../../training/passages";
import type { DrawHistory } from "../../training/history";
import { clause } from "./clauses";
import { easyThreads, intermediateThreads } from "./threads";

type Level = "Easy" | "Intermediate";

export function validProse(text: string, level: Level, keys?: string) {
  const pattern = level === "Easy" ? /^[A-Z][a-zA-Z ,.]*\.$/ : /^[A-Z][a-zA-Z ,.'?!]*[.!?]$/;
  if (!pattern.test(text) || /  | [,.?!]|[.!?] [a-z]|\bi\b/.test(text)) return false;
  if (keys !== undefined) {
    for (const c of text) if (c !== " " && !keys.includes(c)) return false;
  }
  return true;
}

const lengthOf = (text: string) => text.split(" ").length;
const firstSentence = (text: string) => text.split(/(?<=[.?!]) /, 1)[0];

function compile(level: Level) {
  const easy = level === "Easy";
  const threads = easy ? easyThreads() : intermediateThreads();
  const sizes = Array.from({ length: 26 }, () => new Set<string>());
  const contexts = new Map<string, string>();
  function add(text: string, context: string) {
    const n = lengthOf(text);
    if (n > 25) return;
    sizes[n].add(text);
    contexts.set(text, context);
  }
  const scenes = easy ? easyScenes : conversations;
  const singles = scenes.map(firstSentence);
  for (const scene of scenes) add(scene, firstSentence(scene));
  for (const { topic, leads, ends } of threads) {
    singles.push(...leads);
    for (const lead of leads) {
      for (const end of ends) add(lead + " " + end, topic);
    }
  }
  if (easy) {
    singles.push(
      clause("Our", "teacher", "bring", "clock", "old", "present") + " to school each year.",
      clause("Two", "farmer", "sell", "corn", "fresh", "present") + " at the weekend market.",
      clause("My", "brother", "bake", "loaf", "warm", "present") + " of bread each morning.",
      clause("Some", "child", "fly", "kite", "red", "present") + " in the park after school.",
    );
  }
  for (const lines of easyEndings.slice(0, 12)) {
    for (const line of lines) add(line, line);
  }
  for (const line of singles) if (lengthOf(line) <= 12) add(line, line);
  const pools = sizes.map(set => [...set]);
  // Retain W2's conversational opening rhythm. Later scenes can also
  // contain statements, a different question position or an exclamation.
  const openings = easy ? pools[25] : pools[25].filter(text => {
    const words = text.split(" ");
    return words[9].endsWith(".") && words[14].endsWith("?")
      && firstSentence(text).includes(",") && firstSentence(text).includes("'");
  });
  const otherRhythms = easy ? [] : pools[25].filter(text => !text.split(" ")[14].endsWith("?"));
  const rounds = singles.filter(line => easy ? !/\bI\b/.test(line) : /[,?]/.test(line));
  return { pools, contexts, openings, otherRhythms, rounds };
}

// At most two small indexes. No parsing or agreement work on keystrokes.
const catalogs = new Map<Level, ReturnType<typeof compile>>();
export function catalog(level: Level) {
  let result = catalogs.get(level);
  if (!result) {
    result = compile(level);
    catalogs.set(level, result);
  }
  return result;
}

export function proseStream(level: Level, history: DrawHistory, random: () => number, previous: string) {
  const { pools, contexts, openings, otherRhythms, rounds } = catalog(level);
  type Bucket = number | "round" | "opening" | "variation";
  const draws = new Map<Bucket, () => string>();
  let prior = firstSentence(previous);
  function choose(size: Bucket): string {
    const pool = size === "round" ? rounds : size === "opening" ? openings
      : size === "variation" ? otherRhythms : pools[size];
    let draw = draws.get(size);
    if (!draw) {
      draw = history.bag("prose" + size, pool, random, previous);
      draws.set(size, draw);
    }
    const recent = history.scenes;
    const topics = new Set(recent.slice(-5).map(s => contexts.get(s) ?? s));
    let best = "", score = Infinity;
    // A small length bucket may have fewer contexts than the cooldown.
    // Two deck traversals guarantee a different opening when one exists.
    for (let i = 0; i < pool.length * 2; i++) {
      const text = draw();
      const lead = firstSentence(text);
      const cost = (lead === prior ? 100 : 0) + (recent.includes(text) ? 10 : 0)
        + (topics.has(contexts.get(text) ?? text) ? 2 : 0)
        + (lead.split(" ", 1)[0] === prior.split(" ", 1)[0] ? 1 : 0);
      if (cost < score) { best = text; score = cost; }
      if (!score) break;
    }
    if (size === "variation" && score >= 10) return choose(25);
    prior = firstSentence(best);
    recent.push(best);
    if (recent.length > 23) recent.shift();
    return best;
  }
  return (count: number, round = false) => {
    const parts: string[] = [];
    if (round) parts.push(choose("round"));
    else {
      // Split 26–37 into two complete short scenes. Never leave a
      // one-word tail or slice a sentence to meet a requested count.
      while (count > 0) {
        // Vary the pace inside longer exercises without disturbing the
        // opening or the usual two-scene timed block.
        const varied = parts.length > 0 && count >= 75 && random() < 0.35;
        const n = varied ? 18 + Math.floor(random() * 7)
          : count > 25 && count < 38 ? Math.floor(count / 2) : Math.min(25, count);
        let bucket: Bucket = n;
        if (n === 25 && level === "Intermediate") {
          if (!parts.length && count > 25) bucket = "opening";
          else if (parts.length && random() < 0.45) bucket = "variation";
        }
        parts.push(choose(bucket));
        count -= n;
      }
    }
    const text = parts.join(" ");
    if (!validProse(text, level)) throw Error("Invalid formatted practice text");
    return text;
  };
}
