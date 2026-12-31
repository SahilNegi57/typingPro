import { expect, it } from "vitest";
import { banks, difficulties, weights, wordSelector } from "../src/engine";
import {
  actions, allows, canModify, compatible, entries, finiteVerb, grammarPools,
  indefiniteArticle, inspectGrammar, lemmas, lookup, modifiers, nounForm, nouns,
  topics, verbs, type Action, type Entry, type Noun, type Verb,
} from "../src/engine/grammar";

it("classifies reviewed senses without guessing unknown roles", () => {
  for (const [role, words] of Object.entries(lemmas)) {
    for (const word of words) expect(lookup(word).map(e => e.role)).toContain(role);
  }
  expect(lookup("Walk").map(e => e.role)).toEqual(["noun", "verb"]);
  expect(lookup("fast").map(e => e.role)).toEqual(["adjective", "adverb"]);
  expect(lookup("before").map(e => e.role)).toEqual(["preposition", "conjunction"]);
  expect(lookup("synchronization")).toEqual([]);
});

it("records irregular paradigms including unchanged past spelling", () => {
  expect(verbs.go).toEqual(["goes", "went", "going"]);
  expect(verbs.write).toEqual(["writes", "wrote", "writing"]);
  expect(verbs.read).toEqual(["reads", "read", "reading"]);
  expect(verbs.run).toEqual(["runs", "ran", "running"]);
  for (const [lemma, forms] of Object.entries(verbs)) {
    for (const form of forms) expect(lookup(form)).toContainEqual(expect.objectContaining({ lemma, role: "verb" }));
  }
});

it("distinguishes count and mass senses", () => {
  expect(nounForm("child", "plural")).toBe("children");
  expect(nounForm("person", "plural")).toBe("people");
  expect(nounForm("woman", "singular")).toBe("woman");
  expect(nounForm("bread", "plural")).toBeNull();
  for (const [lemma, plural] of Object.entries(nouns)) {
    if (plural) expect(lookup(plural)).toContainEqual(expect.objectContaining({ lemma, role: "noun" }));
  }
});

it("agrees with singular, plural, mass and pronoun subjects", () => {
  expect(finiteVerb("go", "child")).toBe("goes");
  expect(finiteVerb("go", "children")).toBe("go");
  expect(finiteVerb("write", "people", "past")).toBe("wrote");
  expect(finiteVerb("have", "she")).toBe("has");
  expect(finiteVerb("do", "they")).toBe("do");
  expect(finiteVerb("be", "i")).toBe("am");
  expect(finiteVerb("be", "you")).toBe("are");
  expect(finiteVerb("be", "rain")).toBe("is");
  expect(finiteVerb("be", "we", "past")).toBe("were");
  expect(finiteVerb("be", "i", "past")).toBe("was");
  expect([finiteVerb("be", "students"), verbs.write[2]]).toEqual(["are", "writing"]);
});

it("selects articles by sound and the first spoken word", () => {
  expect(indefiniteArticle("hour")).toBe("an");
  expect(indefiniteArticle("university")).toBe("a");
  expect(indefiniteArticle("apple")).toBe("an");
  expect(indefiniteArticle("apple", "red")).toBe("a");
  expect(indefiniteArticle("person", "honest")).toBe("an");
  expect(indefiniteArticle("book", "useful")).toBe("a");
  expect(indefiniteArticle("bread", "fresh")).toBeNull();
  expect(indefiniteArticle("child", undefined, "plural")).toBeNull();
  expect(() => indefiniteArticle("chair", "fresh")).toThrow();
});

it("accepts only reviewed combinations including locations", () => {
  expect(compatible("student", "read", "book", "school")).toBe(true);
  expect(compatible("teacher", "explain", "lesson")).toBe(true);
  expect(compatible("chef", "prepare", "meal")).toBe(true);
  expect(compatible("bird", "build", "nest")).toBe(true);
  expect(compatible("driver", "park", "car")).toBe(true);
  expect(compatible("driver", "park", "car", "kitchen")).toBe(false);
  expect(compatible("child", "drink", "chair")).toBe(false);
  expect(compatible("student", "read", "bicycle")).toBe(false);
  expect(compatible("chef", "cook", "mountain")).toBe(false);
  expect(compatible("bird", "read", "book")).toBe(false);
  expect(canModify("heavy", "rain")).toBe(true);
  expect(canModify("heavy", "sunlight")).toBe(false);
  for (const [adj, noun] of modifiers) expect(canModify(adj, noun)).toBe(true);
});

it("keeps action membership across forms and separates ambiguous roles", () => {
  expect(new Set(actions.map(a => a[0]))).toEqual(new Set(topics));
  expect(topics).toHaveLength(15);
  expect(lookup("books")[0].topics).toEqual(expect.arrayContaining(["reading", "education"]));
  expect(allows("park", { level: "Expert", topic: "travel", role: "verb" })).toBe(true);
  expect(allows("park", { level: "Expert", topic: "travel", role: "noun" })).toBe(true);
  expect(allows("park", { level: "Expert", topic: "sports", role: "noun" })).toBe(true);
  expect(allows("park", { level: "Expert", topic: "sports", role: "verb" })).toBe(false);
  for (const [topic, subject, verb, object, , place] of actions) {
    for (const word of [subject, object, place]) {
      expect(allows(word, { level: "Expert", role: "noun", topic })).toBe(true);
    }
    expect(allows(finiteVerb(verb, subject), { level: "Expert", role: "verb", topic })).toBe(true);
  }
});

it("preserves bank floors and editorial restrictions", () => {
  const rank = new Map(difficulties.flatMap((level, i) => banks[level].map(w => [w, i] as const)));
  for (const e of entries) {
    expect(difficulties.indexOf(e.level)).toBeGreaterThanOrEqual(rank.get(e.word) ?? 1);
    if (e.level === "Beginner") expect(e.word).toMatch(/^[a-z]{1,5}$/);
    if (e.level === "Easy") expect(e.word).toMatch(/^[a-z]+$/);
  }
  expect(allows("book", { level: "Beginner" })).toBe(true);
  expect(allows("children", { level: "Beginner" })).toBe(false);
  expect(allows("children", { level: "Easy" })).toBe(true);
  expect(allows("can't", { level: "Easy" })).toBe(false);
  expect(allows("can't", { level: "Intermediate" })).toBe(true);
  expect(allows("research", { level: "Intermediate" })).toBe(false);
  expect(allows("research", { level: "Advanced" })).toBe(true);
  expect(allows("compiled", { level: "Advanced" })).toBe(false);
  expect(allows("compiled", { level: "Expert" })).toBe(true);
});

it("checks every typed character after inflection", () => {
  expect(allows("read", { level: "Easy", keys: "read" })).toBe(true);
  expect(allows("reads", { level: "Easy", keys: "read" })).toBe(false);
  expect(allows("can't", { level: "Intermediate", keys: "cant" })).toBe(false);
  expect(allows("can't", { level: "Intermediate", keys: "can't" })).toBe(true);
  expect(grammarPools({ level: "Expert", keys: "" })).toEqual([]);
});

it("supplies unique weighted decks compatible with W2 repetition prevention", () => {
  const pools = grammarPools({ level: "Expert" });
  expect(pools.map(p => p.weight)).toEqual(weights.Expert);
  const words = pools.flatMap(p => p.words);
  expect(new Set(words).size).toBe(words.length);
  const draw = wordSelector(pools, () => 0);
  expect(new Set(Array.from({ length: 21 }, draw)).size).toBe(21);
  const filter = { level: "Easy", role: "noun", topic: "reading", keys: "bok" } as const;
  expect(grammarPools(filter).flatMap(p => p.words)).toEqual(["book"]);
});

it("audits all resources and reports duplicate and malformed records", () => {
  expect(inspectGrammar()).toEqual([]);
  const bad: Entry[] = [
    entries[0], { ...entries[0], word: "two words" }, { ...entries[0], word: "childs" },
  ];
  const broken: Action = ["home", "chair", "missing" as Verb, "book", "in", "room"];
  const issues = inspectGrammar([...entries, ...bad], [...actions, actions[0], broken],
    [...modifiers, modifiers[0], ["warm", "missing" as Noun]]);
  expect(issues.filter(s => s.startsWith("duplicate"))).toHaveLength(3);
  expect(issues).toEqual(expect.arrayContaining(["malformed two words", "invalid form childs",
    "invalid action chair missing book", "invalid modifier warm missing"]));
  expect(inspectGrammar(entries.filter(e => e.word !== "went"))).toContain("missing verb/went");
});
