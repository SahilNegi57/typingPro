import { difficulties } from "../types";
import { entries, type Entry } from "./lexicon";
import { actions, modifiers, type Action, type Modifier } from "./semantics";
import { topics } from "./topics";
import { lemmas } from "./words";
import { nouns, verbs, type Noun, type Verb } from "./forms";

// Offline audit of an entire resource set. Never run on the typing path.
export function inspectGrammar(
  words: readonly Entry[] = entries,
  events: readonly Action[] = actions,
  pairs: readonly Modifier[] = modifiers,
) {
  const issues: string[] = [];
  const seen = new Set<string>();
  function unique(key: string) {
    if (seen.has(key)) issues.push("duplicate " + key);
    seen.add(key);
  }
  for (const { word, lemma, role, topics: tags, level } of words) {
    unique(role + "/" + word);
    const validWord = role === "contraction" ? /^[a-z]+'[a-z]+$/ : /^[a-z]+$/;
    const bases: readonly string[] = lemmas[role] ?? [];
    if (typeof word !== "string" || !validWord.test(word) || !Array.isArray(bases)
        || !bases.includes(lemma) || !difficulties.includes(level)
        || !Array.isArray(tags) || tags.some(tag => !topics.includes(tag)) || new Set(tags).size !== tags.length
        || (level === "Beginner" && word.length > 5)
        || (role === "contraction" && (level === "Beginner" || level === "Easy"))) {
      issues.push("malformed " + word);
      continue;
    }
    if (word !== lemma && !(role === "noun" && nouns[lemma as Noun] === word)
        && !(role === "verb" && (verbs[lemma as Verb].some(form => form === word)
          || (lemma === "be" && ["am", "are", "were"].includes(word))))) {
      issues.push("invalid form " + word);
    }
  }
  for (const { word, role } of entries) {
    const key = role + "/" + word;
    if (!seen.has(key)) issues.push("missing " + key);
  }
  const bases = new Set(words.filter(e => e.word === e.lemma).map(e => e.role + "/" + e.word));
  for (const [topic, s, v, o, prep, place] of events) {
    unique(["action", topic, s, v, o, prep, place].join("/"));
    if (!topics.includes(topic) || !bases.has("verb/" + v) || !bases.has("preposition/" + prep)
        || ![s, o, place].every(noun => bases.has("noun/" + noun))) {
      issues.push("invalid action " + [s, v, o].join(" "));
    }
  }
  for (const [adj, noun] of pairs) {
    unique("modifier/" + adj + "/" + noun);
    if (!bases.has("adjective/" + adj) || !bases.has("noun/" + noun)) {
      issues.push("invalid modifier " + adj + " " + noun);
    }
  }
  return issues;
}
