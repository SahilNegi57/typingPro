import { nouns, pronouns, verbs, type Noun } from "./forms";
import type { Topic } from "./topics";
import type { Role } from "../types";

export const adjectives = [
  "warm", "fresh", "quiet", "heavy", "clear", "old", "new", "hot", "cold",
  "bright", "small", "tall", "green", "red", "blue", "open", "clean", "fast",
  "short", "long", "early", "honest", "useful", "academic", "technical", "efficient",
] as const;
export type Adjective = typeof adjectives[number];

export const functionWords = {
  adverb: ["often", "soon", "slowly", "quickly", "quietly", "carefully", "early", "fast"],
  pronoun: pronouns,
  article: ["a", "an", "the"],
  preposition: ["at", "in", "on", "under", "near", "by", "to", "with", "from", "before"],
  conjunction: ["and", "but", "or", "because", "when", "before"],
  contraction: ["don't", "can't", "isn't", "we're", "they're", "she's", "couldn't", "didn't"],
} as const satisfies Partial<Record<Role, readonly string[]>>;

export const lemmas = {
  noun: Object.keys(nouns), verb: Object.keys(verbs), adjective: adjectives, ...functionWords,
} satisfies Record<Role, readonly string[]>;

// Additional memberships beyond those supplied by action and modifier pairs.
export const related: Record<Topic, readonly (Noun | keyof typeof verbs | Adjective)[]> = {
  everyday: ["person", "man", "woman", "go", "have", "be", "do", "hour", "street", "walk"],
  morning: ["sunlight", "early", "cup", "tea", "bed"],
  family: ["family", "child", "friend", "father", "mother", "sister"],
  education: ["university", "study", "book", "teacher", "student"],
  nature: ["river", "mountain", "rain", "sky", "sunlight", "tree"],
  food: ["apple", "orange", "egg", "rice", "water", "milk", "cup"],
  travel: ["street", "bicycle", "car", "station"],
  work: ["office", "report", "research", "manager"],
  sports: ["run", "shoe", "field", "fast"],
  shopping: ["shop", "bag", "shoe"],
  technology: ["code", "file", "program", "server"],
  reading: ["read", "story", "novel", "book"],
  hobbies: ["music", "paint", "sing", "picture"],
  home: ["chair", "kitchen", "table", "window", "room"],
  communication: ["write", "letter", "message", "friend"],
};
