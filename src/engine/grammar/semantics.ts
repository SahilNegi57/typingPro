import { nouns, type Noun, type Verb } from "./forms";
import type { Topic } from "./topics";
import type { Adjective, functionWords } from "./words";

type Place = "market" | "bridge" | "porch" | "home" | "school" | "classroom" | "kitchen" | "park" | "tree" | "garden"
  | "shop" | "station" | "office" | "lab" | "field" | "studio" | "street" | "room" | "table";
type Preposition = typeof functionWords.preposition[number];
export type Action = readonly [Topic, Noun, Verb, Noun, Preposition, Place];
export type Modifier = readonly [Adjective, Noun];

// Each row is one approved event. Never cross-product the columns.
export const actions: readonly Action[] = [
  ["everyday", "friend", "drink", "tea", "at", "shop"],
  ["sports", "child", "kick", "ball", "on", "field"],
  ["communication", "friend", "write", "letter", "at", "home"],
  ["family", "sister", "find", "kitten", "in", "garden"],
  ["education", "teacher", "bring", "clock", "to", "school"],
  ["nature", "bird", "build", "nest", "on", "porch"],
  ["food", "brother", "bake", "loaf", "at", "home"],
  ["food", "baker", "mix", "dough", "in", "kitchen"],
  ["travel", "train", "cross", "bridge", "near", "station"],
  ["work", "friend", "share", "fruit", "in", "office"],
  ["shopping", "farmer", "sell", "corn", "at", "market"],
  ["hobbies", "child", "fly", "kite", "in", "park"],
  ["home", "neighbor", "fix", "fence", "in", "garden"],
  ["communication", "friend", "send", "postcard", "from", "home"],
  ["everyday", "boy", "drink", "milk", "at", "home"],
  ["everyday", "girl", "eat", "apple", "in", "park"],
  ["everyday", "person", "take", "walk", "in", "park"],
  ["morning", "child", "eat", "breakfast", "at", "home"],
  ["morning", "father", "make", "tea", "in", "kitchen"],
  ["morning", "girl", "make", "bed", "in", "room"],
  ["morning", "mother", "cook", "egg", "in", "kitchen"],
  ["family", "sister", "read", "story", "at", "home"],
  ["family", "family", "prepare", "meal", "at", "home"],
  ["family", "friend", "send", "message", "from", "home"],
  ["education", "student", "read", "book", "at", "school"],
  ["education", "teacher", "explain", "lesson", "in", "classroom"],
  ["education", "student", "write", "report", "at", "school"],
  ["nature", "bird", "build", "nest", "in", "tree"],
  ["nature", "bird", "sing", "song", "in", "garden"],
  ["nature", "bird", "drink", "water", "in", "garden"],
  ["food", "chef", "prepare", "meal", "in", "kitchen"],
  ["food", "chef", "cook", "rice", "in", "kitchen"],
  ["food", "baker", "bake", "bread", "in", "kitchen"],
  ["food", "child", "drink", "water", "at", "table"],
  ["travel", "driver", "park", "car", "near", "station"],
  ["travel", "driver", "drive", "bus", "to", "school"],
  ["travel", "student", "catch", "train", "at", "station"],
  ["travel", "boy", "ride", "bicycle", "in", "park"],
  ["work", "manager", "review", "report", "in", "office"],
  ["work", "researcher", "conduct", "study", "in", "lab"],
  ["work", "researcher", "conduct", "research", "in", "lab"],
  ["work", "engineer", "write", "report", "in", "office"],
  ["sports", "player", "kick", "ball", "on", "field"],
  ["sports", "girl", "throw", "ball", "in", "park"],
  ["sports", "runner", "drink", "water", "in", "park"],
  ["shopping", "shopper", "buy", "bag", "at", "shop"],
  ["shopping", "mother", "buy", "bread", "at", "shop"],
  ["shopping", "friend", "buy", "orange", "at", "shop"],
  ["technology", "developer", "compile", "code", "in", "office"],
  ["technology", "developer", "deploy", "program", "in", "lab"],
  ["technology", "engineer", "test", "algorithm", "in", "lab"],
  ["technology", "developer", "open", "file", "at", "home"],
  ["reading", "reader", "read", "novel", "at", "home"],
  ["reading", "child", "read", "book", "under", "tree"],
  ["reading", "girl", "read", "story", "in", "park"],
  ["hobbies", "artist", "paint", "picture", "in", "studio"],
  ["hobbies", "child", "draw", "picture", "at", "home"],
  ["hobbies", "friend", "sing", "song", "at", "school"],
  ["home", "child", "clean", "room", "at", "home"],
  ["home", "father", "open", "window", "in", "kitchen"],
  ["home", "boy", "clean", "table", "at", "home"],
  ["communication", "student", "write", "letter", "at", "home"],
  ["communication", "teacher", "send", "message", "from", "school"],
  ["communication", "mother", "read", "letter", "in", "garden"],
];

export const modifiers: readonly Modifier[] = [
  ["small", "kitten"], ["old", "clock"], ["fresh", "fruit"], ["fresh", "corn"],
  ["red", "kite"], ["old", "bridge"], ["warm", "loaf"], ["small", "dog"],
  ["warm", "sunlight"], ["fresh", "bread"], ["quiet", "street"], ["heavy", "rain"],
  ["clear", "sky"], ["blue", "sky"], ["bright", "sunlight"], ["tall", "tree"],
  ["green", "apple"], ["red", "apple"], ["fresh", "egg"], ["warm", "bread"],
  ["hot", "tea"], ["cold", "water"], ["cold", "milk"], ["small", "bird"],
  ["old", "book"], ["new", "car"], ["open", "window"], ["clean", "room"],
  ["fast", "train"], ["short", "story"], ["long", "letter"], ["early", "train"],
  ["honest", "person"], ["useful", "book"], ["quiet", "park"], ["small", "nest"],
  ["academic", "research"], ["technical", "report"], ["efficient", "algorithm"],
];

export function compatible(subject: Noun, verb: Verb, object: Noun, place?: Place) {
  return actions.some(([, s, v, o, , p]) =>
    s === subject && v === verb && o === object && (place === undefined || p === place));
}

export function canModify(adjective: Adjective, noun: Noun) {
  return modifiers.some(([a, n]) => a === adjective && n === noun);
}

// Bare mass nouns and plural forms have no indefinite article.
export function indefiniteArticle(noun: Noun, adjective?: Adjective, number: "singular" | "plural" = "singular") {
  if (adjective && !canModify(adjective, noun)) throw new RangeError("Unsupported modifier");
  if (number === "plural" || nouns[noun] === null) return null;
  const first = adjective ?? noun;
  if (first === "hour" || first === "honest") return "an";
  if (first === "university" || first === "useful") return "a";
  return /^[aeiou]/.test(first) ? "an" : "a";
}
