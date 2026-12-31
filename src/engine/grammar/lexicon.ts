import { banks } from "../vocabulary";
import { difficulties, type Difficulty, type Role } from "../types";
import { weights, type Pool } from "../selection";
import { nouns, verbs, type Noun, type Verb } from "./forms";
import { actions, modifiers } from "./semantics";
import { topics, type Topic } from "./topics";
import { lemmas, related } from "./words";

export interface Entry {
  readonly word: string;
  readonly lemma: string;
  readonly role: Role;
  readonly topics: readonly Topic[];
  readonly level: Difficulty;
}

export interface Filter {
  level: Difficulty;
  keys?: string;
  role?: Role;
  topic?: Topic;
}

// Sense-specific floors also apply to inflections missing from W1.
const professional = new Set(["research", "researcher", "conduct", "academic", "technical", "efficient"]);
const programming = new Set(["developer", "deploy", "compile", "code", "algorithm", "server", "program"]);

function buildLexicon() {
  const membership = new Map<string, Set<Topic>>();
  function tag(topic: Topic, role: Role, ...words: string[]) {
    for (const word of words) {
      const key = role + "/" + word;
      const tags = membership.get(key) ?? new Set<Topic>();
      tags.add(topic);
      membership.set(key, tags);
    }
  }
  for (const topic of topics) {
    for (const word of related[topic]) {
      for (const role of ["noun", "verb", "adjective", "adverb"] as const) {
        const bases: readonly string[] = lemmas[role];
        if (bases.includes(word)) tag(topic, role, word);
      }
    }
  }
  for (const [topic, subject, verb, object, , place] of actions) {
    tag(topic, "noun", subject, object, place);
    tag(topic, "verb", verb);
  }
  for (const [adj, noun] of modifiers) {
    for (const topic of membership.get("noun/" + noun) ?? []) tag(topic, "adjective", adj);
  }

  const surfaces = new Map<string, { lemma: string; role: Role }[]>();
  function add(lemma: string, role: Role, ...forms: (string | null)[]) {
    for (const word of new Set([lemma, ...forms])) {
      if (word === null) continue;
      const senses = surfaces.get(word) ?? [];
      senses.push({ lemma, role });
      surfaces.set(word, senses);
    }
  }
  for (const role of Object.keys(lemmas) as Role[]) {
    for (const lemma of lemmas[role]) {
      if (role === "noun") add(lemma, role, nouns[lemma as Noun]);
      else if (role === "verb") add(lemma, role, ...verbs[lemma as Verb],
        ...(lemma === "be" ? ["am", "are", "were"] : []));
      else add(lemma, role);
    }
  }

  // Retain bank information only for reviewed words.
  const ranks = new Map<string, number>();
  difficulties.forEach((level, i) => {
    for (const word of banks[level]) if (surfaces.has(word)) ranks.set(word, i);
  });
  const index = new Map<string, readonly Entry[]>();
  for (const [word, senses] of surfaces) {
    index.set(word, Object.freeze(senses.map(({ lemma, role }) => {
      const floor = programming.has(lemma) ? 4 : professional.has(lemma) ? 3
        : role === "contraction" || lemma === "shopper" ? 2 : 0;
      const rank = Math.max(floor, ranks.get(lemma) ?? 1, ranks.get(word) ?? 1);
      return Object.freeze({ lemma, role, word, level: difficulties[rank],
        topics: Object.freeze([...(membership.get(role + "/" + lemma) ?? [])]) });
    })));
  }
  return index;
}

const index = buildLexicon();
export const entries = Object.freeze([...index.values()].flat());

export function lookup(word: string): readonly Entry[] {
  return index.get(word.toLowerCase()) ?? [];
}

function matches(entry: Entry, { level, keys, role, topic }: Filter) {
  return (!role || role === entry.role) && (!topic || entry.topics.includes(topic))
    && weights[level][difficulties.indexOf(entry.level)] > 0
    && (keys === undefined || [...entry.word].every(c => keys.includes(c)));
}

// Check the actual surface after agreement. Include the role for ambiguous words.
export function allows(word: string, filter: Filter) {
  return index.get(word)?.some(entry => matches(entry, filter)) ?? false;
}

// Setup only. A surface shared by two senses belongs to one selector deck.
export function grammarPools(filter: Filter): Pool[] {
  const decks = difficulties.map(() => [] as string[]);
  for (const [word, senses] of index) {
    const eligible = senses.filter(entry => matches(entry, filter));
    if (!eligible.length) continue;
    const rank = Math.min(...eligible.map(entry => difficulties.indexOf(entry.level)));
    decks[rank].push(word);
  }
  return decks.map((words, i) => ({ words: Object.freeze(words), weight: weights[filter.level][i] }))
    .filter(pool => pool.words.length);
}
