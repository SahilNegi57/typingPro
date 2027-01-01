import { difficulties, type Difficulty, type Vocabulary, type WordFilter, type WordMetadata } from "./types";
import { vocabulary, technical } from "./vocabulary/legacy";
import { beginner } from "./vocabulary/beginner";
import { easy } from "./vocabulary/easy";
import { intermediate } from "./vocabulary/intermediate";
import { advanced } from "./vocabulary/advanced";
import { expert } from "./vocabulary/expert";

// Editorial exceptions to the length bands for the existing passage words.
// Keep the generator's original order and its overlapping technical list intact.
function assemble(): Vocabulary {
  const familiar = new Set(`afternoon although answered anything arriving beginning birthday branches bringing
building calendar carrying changing children classroom cleaning complete computer
cupboard daughter deciding describe direction envelope evenings everyone everything
families finished followed following fountain happened interest learning listening
mornings notebook notebooks painting pictures possible question questions returned sheep
shopping shortest shoulder sleeping smallest something standing starting stopping
students suddenly telephone together vegetable vegetables water`.split(/\s+/));
  const specialized = new Set(`block channel civil cluster coil column confidence control current cutting cylinder
decimal diagram directory download equipment experiment expression floating horizontal
identifier index interval laboratory laptop library listener machine mass microphone
noise operator origin packet pressure procedure program projection promise proportion
rectangle series shaft slope software square string`.split(/\s+/));
  const banks = {
    Beginner: [...beginner],
    Easy: [...easy],
    Intermediate: [...intermediate],
    Advanced: [...advanced],
    Expert: [...expert, ...technical],
  };
  const shared = new Set(technical);
  for (const word of vocabulary) {
    if (shared.has(word) || word === "dead" || word === "death") continue;
    if (specialized.has(word)) banks.Expert.push(word);
    else if (familiar.has(word)) banks.Easy.push(word);
    else if (["journey", "difference", "neighbours", "themselves"].includes(word))
      banks.Intermediate.push(word);
    else if (word.length <= 5) banks.Beginner.push(word);
    else if (word.length <= 7) banks.Easy.push(word);
    else if (word.length <= 9) banks.Intermediate.push(word);
    else banks.Advanced.push(word);
  }
  for (const level of difficulties) Object.freeze(banks[level]);
  return Object.freeze(banks);
}

export const banks = assemble();

// Iterate supporting levels without copying or merging their arrays.
export function* wordsThrough(level: Difficulty, accept?: WordFilter) {
  for (const current of difficulties) {
    for (const word of banks[current]) {
      if (!accept || accept(word)) yield word;
    }
    if (current === level) return;
  }
}

// Sparse, manually reviewed hints. No inferred part of speech for untagged words.
const hints = new Map<string, WordMetadata>([
  ["a", { roles: ["article"] }],
  ["the", { roles: ["article"] }],
  ["we", { roles: ["pronoun"] }],
  ["and", { roles: ["conjunction"] }],
  ["under", { roles: ["preposition"] }],
  ["green", { roles: ["adjective", "noun"] }],
  ["often", { roles: ["adverb"] }],
  ["walk", { roles: ["noun", "verb"], topics: ["everyday", "health"] }],
  ["school", { roles: ["noun"], topics: ["education"] }],
  ["river", { roles: ["noun"], topics: ["nature"] }],
  ["journey", { roles: ["noun", "verb"], topics: ["travel"] }],
  ["communication", { roles: ["noun"], topics: ["communication"] }],
  ["algorithm", { roles: ["noun"], technical: true, topics: ["technology"] }],
  ["gravity", { roles: ["noun"], technical: true, topics: ["science"] }],
]);
const contraction: WordMetadata = { roles: ["contraction"] };
const technicalHint: WordMetadata = { technical: true };
const contractions = new Set(banks.Intermediate.filter((word) => word.includes("'")));
const terms = new Set(banks.Expert);

export function metadata(word: string): WordMetadata | undefined {
  const key = word.toLowerCase();
  if (contractions.has(key)) return contraction;
  return hints.get(key) ?? (terms.has(key) ? technicalHint : undefined);
}
