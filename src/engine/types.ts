export const difficulties = [
  "Beginner", "Easy", "Intermediate", "Advanced", "Expert",
] as const;

export type Difficulty = (typeof difficulties)[number];
export type Vocabulary = Readonly<Record<Difficulty, readonly string[]>>;
export type WordFilter = (word: string) => boolean;

export type Role =
  | "noun" | "verb" | "adjective" | "adverb" | "pronoun"
  | "article" | "preposition" | "conjunction" | "contraction";

export interface WordMetadata {
  readonly roles?: readonly Role[];
  readonly topics?: readonly ("everyday" | "education" | "nature" | "technology"
    | "travel" | "work" | "communication" | "health" | "science" | "business")[];
  readonly technical?: boolean;
}
