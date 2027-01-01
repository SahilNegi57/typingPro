import { createHash } from "node:crypto";
import { expect, it, vi } from "vitest";
import { banks, difficulties, inspectVocabulary, metadata, wordsThrough } from "../src/engine";
import { technical, vocabulary } from "../src/engine/vocabulary/legacy";
import { levels, standard } from "../src/training/model";

const alphabet = "abcdefghijklmnopqrstuvwxyz";
const inspect = (...words: string[]) => inspectVocabulary({
  Beginner: words, Easy: [], Intermediate: [], Advanced: [], Expert: [],
});

it("validates the entire corpus, including cross-level uniqueness and coverage", () => {
  const { issues, total, levels: stats } = inspectVocabulary(banks);
  expect(issues).toEqual([]);
  expect(total).toMatchObject({ unique: 9000, duplicates: 0, invalid: 0 });
  expect(difficulties).toEqual(levels.slice(0, -1));
  expect(difficulties.map(level => stats[level].unique)).toEqual([1000, 2000, 3000, 2000, 1000]);
  for (const level of difficulties) {
    expect(stats[level].letters).toBe(alphabet);
    expect(Object.isFrozen(banks[level])).toBe(true);
    expect(banks[level].every(word => word === word.toLowerCase())).toBe(true);
  }
});

it("keeps the expected difficulty anchors and predominant lengths", () => {
  expect(banks.Beginner).toEqual(expect.arrayContaining(["a", "i", "is", "we", "home", "green", "tree"]));
  expect(banks.Beginner.every(word => /^[a-z]{1,5}$/.test(word))).toBe(true);
  expect(banks.Easy.filter(word => word.length >= 5 && word.length <= 8).length).toBeGreaterThan(1800);
  expect(banks.Easy).toEqual(expect.arrayContaining(["school", "family", "water", "garden"]));
  expect(banks.Intermediate).toEqual(expect.arrayContaining(["couldn't", "beautiful", "opportunity"]));
  expect(banks.Advanced).toEqual(expect.arrayContaining(["architecture", "responsibility", "communication"]));
  expect(banks.Expert).toEqual(expect.arrayContaining(["algorithm", "asynchronous", "synchronization"]));
});

it("identifies both duplicate kinds and preserves the original location", () => {
  const source = { Beginner: ["sun", "sun"], Easy: ["Sun"], Intermediate: [], Advanced: [], Expert: [] };
  const { issues, total } = inspectVocabulary(source);
  expect(issues.map(issue => issue.reason)).toEqual(["duplicate", "case duplicate"]);
  expect(issues[1].first).toEqual({ level: "Beginner", index: 0 });
  expect(total).toMatchObject({ unique: 1, duplicates: 2, invalid: 0 });
});

it("reports malformed entries without repairing or counting them", () => {
  const invalid = ["", " sun", "sun ", "sun rises", "read.", "123", "a2", "c++",
    "a_b", "we’re", "a\u200bb", "a\ufeff", "a\u00a0b", "\ufffd", "a\tb", "a\nb",
    "don''t", "cant'", "'tis", "not'aword", "you'm", "a--b", "a-", "-a", "K"];
  const { issues, total } = inspect(...invalid);
  expect(issues.map(issue => issue.word)).toEqual(invalid);
  expect(total.invalid).toBe(invalid.length);
  expect(total.unique).toBe(0);
});

it("measures typed characters including hyphens and apostrophes", () => {
  const { total } = inspect("I'm", "we're", "won't", "up-to-date", "well-known");
  expect(total).toMatchObject({
    invalid: 0, min: 3, max: 10, average: 6.6, lengths: { 3: 1, 5: 2, 10: 2 },
  });
});

it("allows supporting vocabulary and strict letter-only filters", () => {
  const allowed = (word: string) => /^[asdfjkl]+$/.test(word);
  const restricted = [...wordsThrough("Intermediate", allowed)];
  expect(restricted).toEqual(expect.arrayContaining(["ask", "dad", "sad"]));
  expect(restricted.every(allowed)).toBe(true);
  expect([...wordsThrough("Easy")]).toEqual([...banks.Beginner, ...banks.Easy]);
  expect([...wordsThrough("Expert")]).toHaveLength(9000);
});

it("keeps hints sparse and marks the technical and contraction sets", () => {
  expect(metadata("Walk")?.roles).toEqual(["noun", "verb"]);
  expect(metadata("algorithm")?.topics).toContain("technology");
  expect(metadata("unlisted-term")).toBeUndefined();
  expect(banks.Expert.every(word => metadata(word)?.technical)).toBe(true);
  for (const word of wordsThrough("Expert")) {
    if (word.includes("'")) expect(metadata(word)?.roles).toContain("contraction");
  }
});

it("preserves the ordered v0.4.0 inputs and draws the complete W1 Beginner bag", async () => {
  expect(createHash("sha256").update(JSON.stringify([vocabulary, technical])).digest("hex"))
    .toBe("fc46e241e7abe5da7013163d4c4fd2a2007cd76db31d55925434b810f5ba01e5");
  vi.stubGlobal("fetch", async () => new Response());
  try {
    const { generator } = await import("../src/training/generate");
    const generate = generator({ ...standard, difficulty: "Beginner" }, undefined, () => 0.5);
    expect(new Set(generate(banks.Beginner.length).split(" "))).toEqual(new Set(banks.Beginner));
  } finally {
    vi.unstubAllGlobals();
  }
});
