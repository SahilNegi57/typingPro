import { easyScenes, easyEndings, conversations } from "../../training/passages";
import type { DrawHistory } from "../../training/history";
import { situationsFor } from "./situations";
import { clause } from "./clauses";
import { easyThreads, intermediateThreads } from "./threads";
import type { Topic } from "../grammar/topics";

type Level = "Easy" | "Intermediate";

// W2 scenes in their original order. Keep these tags aligned when editing
// the source passages. They share the same cooldown as the newer threads.
const legacyTopics: Record<Level, Topic[]> = {
  Easy: [
    "nature", "food", "sports", "home", "nature", "family", "morning", "travel",
    "education", "travel", "nature", "shopping", "family", "sports", "hobbies", "shopping",
    "nature", "morning", "hobbies", "travel", "shopping", "travel", "reading", "hobbies",
  ],
  Intermediate: [
    "nature", "everyday", "travel", "food", "nature", "shopping", "work", "travel",
    "home", "hobbies", "travel", "hobbies", "food", "reading", "hobbies", "travel",
    "morning", "technology", "education", "nature", "food", "travel", "sports", "shopping",
  ],
};

const relatedTopics: Topic[][] = [
  ["travel", "nature", "sports", "hobbies"], ["home", "family", "morning", "everyday"],
  ["food", "shopping", "family", "home"], ["work", "education", "technology", "communication"],
  ["reading", "hobbies", "education", "communication"],
];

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
  threads.push(...situationsFor(level));
  const sizes = Array.from({ length: 31 }, () => new Set<string>());
  const contexts = new Map<string, string>();
  function add(text: string, context: string) {
    const n = lengthOf(text);
    if (n >= sizes.length) throw new RangeError("Scene too long for the index");
    sizes[n].add(text);
    contexts.set(text, context);
  }
  const scenes = easy ? easyScenes : conversations;
  const singles = scenes.map(firstSentence);
  scenes.forEach((scene, i) => add(scene, legacyTopics[level][i]));
  for (const { topic, leads, ends } of threads) {
    singles.push(...leads.filter(line => !/[.!?] /.test(line)));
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
  // At 30 words include two alternative scenes for a fresh shuffle.
  if (easy) {
    add("We found a quiet spot for lunch beside a stream. By the time we opened the picnic basket, a family of ducks had come to see what we had brought.", "nature");
  } else {
    add("I thought we'd have the whole beach to ourselves this morning. Then I noticed a row of shoes on the sand. A local swim club was already in the water!", "sports");
  }
  const pools = sizes.map(set => [...set]);
  const rounds = [...new Set(singles)];
  return { pools, contexts, rounds };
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
  const { pools, contexts, rounds } = catalog(level);
  const draws = new Map<number, () => string>();
  let prior = firstSentence(previous);
  function choose(size: number): string {
    const pool = size === 0 ? rounds : pools[size];
    let draw = draws.get(size);
    if (!draw) {
      draw = history.bag("prose" + size, pool, random, previous);
      draws.set(size, draw);
    }
    const recent = history.scenes;
    const topics = recent.slice(-4).map(s => contexts.get(s));
    const nearby = recent.slice(-6).flatMap(sentencesOf);
    const openings = new Set(nearby.map(opening));
    const last = recent.at(-1) ?? "";
    const adjacent = relatedTopics.filter(group => group.some(t => t === contexts.get(last))).flat();
    const words = new Set(contentWords(last));
    const lastShape = shape(last);
    let best = "", score = Infinity;
    // Every eligible text has already met the hard length/keyboard rules.
    // Relax topic and opening preferences before replaying a sentence.
    for (let i = 0; i < Math.min(16, pool.length * 2); i++) {
      const text = draw();
      const lines = sentencesOf(text);
      const lead = lines[0];
      const cost = (lead === prior ? 1000 : 0) + (recent.includes(text) ? 100 : 0)
        + (lines.some(line => nearby.includes(line)) ? 32 : 0)
        + (topics.includes(contexts.get(text)) ? 12 : 0)
        + (lines.some(line => openings.has(opening(line))) ? 6 : 0)
        + (lead.split(" ", 1)[0] === prior.split(" ", 1)[0] ? 4 : 0)
        + (contentWords(text).some(word => words.has(word)) ? 2 : 0)
        + (last.includes("?") && text.includes("?") ? 5 : 0)
        + (shape(text) === lastShape ? 1 : 0)
        + (i < 2 && adjacent.length && !adjacent.some(t => t === contexts.get(text)) ? 1 : 0);
      if (cost < score) { best = text; score = cost; }
      if (!score) break;
    }
    prior = firstSentence(best);
    recent.push(best);
    if (recent.length > 23) recent.shift();
    return best;
  }
  return (count: number, round = false) => {
    const parts: string[] = [];
    if (round) parts.push(choose(0));
    else {
      while (count > 0) {
        // Keep 50-word timed blocks divisible into complete passages.
        // The shortest two-sentence pool is 13 words.
        const n = count <= 30 ? count : count < 38 ? Math.floor(count / 2)
          : count > 50 && random() < 0.6 ? 19 + Math.floor(random() * 10) : 25;
        parts.push(choose(n));
        count -= n;
      }
    }
    const text = parts.join(" ");
    if (!validProse(text, level)) throw Error("Invalid formatted practice text");
    return text;
  };
}

const sentencesOf = (text: string) => text.split(/(?<=[.!?]) /);
const opening = (line: string) => line.split(" ", 2).join(" ").toLowerCase();
const contentWords = (text: string) => text.toLowerCase().match(/[a-z]{5,}/g) ?? [];
const shape = (text: string) => text.replace(/[^,.?!]/g, "");
