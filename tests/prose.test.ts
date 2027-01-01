import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { seeded } from "../scripts/selection-metrics";
import { topics } from "../src/engine/grammar/topics";
import { catalog, validProse } from "../src/engine/prose";
import { situationsFor } from "../src/engine/prose/situations";
import { clause } from "../src/engine/prose/clauses";
import { easyThreads, intermediateThreads } from "../src/engine/prose/threads";
import { DrawHistory } from "../src/training/history";
import { standard } from "../src/training/model";
import { conversations, easyScenes } from "../src/training/passages";

let generator: typeof import("../src/training/generate").generator;
beforeAll(async () => {
  // The Practice module preloads local key sounds when imported.
  vi.stubGlobal("fetch", async () => new Response());
  ({ generator } = await import("../src/training/generate"));
});
afterAll(() => vi.unstubAllGlobals());

it("inflects only approved events, including mass objects and irregular subjects", () => {
  expect(clause("Our", "train", "cross", "bridge", "old", "present")).toBe("Our train crosses an old bridge");
  expect(clause("Two", "child", "fly", "kite", "red", "present")).toBe("Two children fly a red kite");
  expect(clause("Two", "child", "fly", "kite", "red")).toBe("Two children flew a red kite");
  expect(clause("A", "farmer", "sell", "corn", "fresh")).toBe("A farmer sold fresh corn");
  expect(() => clause("A", "child", "drink", "chair")).toThrow();
  expect(() => clause("A", "farmer", "sell", "corn", "heavy")).toThrow();
});

it("keeps past and habitual continuations attached to their own participants", () => {
  const { pools } = catalog("Easy");
  const letters = pools.flat().filter(p => p.startsWith("Every month, my friend writes"));
  expect(letters).toHaveLength(2);
  expect(letters.every(p => /\. (She leaves|Sometimes she slips)/.test(p))).toBe(true);
  const kittens = pools.slice(13).flat().filter(p => p.startsWith("My sister found a small kitten"));
  expect(kittens.length).toBeGreaterThan(1);
  expect(kittens.every(p => /carried|was fast asleep|found its owner|wrapped/.test(p))).toBe(true);
});

it("checks final capitalization, punctuation and apostrophes against actual keys", () => {
  expect(validProse("It's fine!", "Intermediate", "It'sfine!")).toBe(true);
  expect(validProse("It's fine!", "Intermediate", "Itsfine!")).toBe(false);
  expect(validProse("It's fine!", "Easy")).toBe(false);
  expect(validProse("Go home.", "Easy", "gohme.")).toBe(false);
  expect(validProse("Go home.", "Easy", "Gohme")).toBe(false);
  expect(validProse("Go home.", "Easy", "Gohme.")).toBe(true);
});

for (const difficulty of ["Easy", "Intermediate"] as const) {
  const setup = { ...standard, difficulty };
  const easy = difficulty === "Easy";
  it(`indexes only intact ${difficulty} scenes from an approved thread`, () => {
    const threads = easy ? easyThreads() : intermediateThreads();
    threads.push(...situationsFor(difficulty));
    expect(new Set(threads.map(t => t.topic))).toEqual(new Set(topics));
    const { pools, contexts, rounds } = catalog(difficulty);
    const approved = new Set(threads.flatMap(t => t.leads.flatMap(a => t.ends.map(b => a + " " + b))));
    for (const legacy of easy ? easyScenes : conversations) approved.add(legacy);
    for (const [size, pool] of pools.entries()) {
      if (!size) continue;
      expect(pool.length).toBeGreaterThan(1);
      for (const text of pool) {
        expect(validProse(text, difficulty), text).toBe(true);
        expect(text.split(" ")).toHaveLength(size);
        if (size >= 13) {
          expect(text.split(/(?<=[.!?]) /).length).toBeGreaterThanOrEqual(2);
          expect(text.split(/(?<=[.!?]) /).length).toBeLessThanOrEqual(5);
          expect(topics.some(t => t === contexts.get(text))).toBe(true);
          if (size < 30) expect(approved.has(text), text).toBe(true);
        }
      }
    }
    expect(rounds.every(s => validProse(s, difficulty) && !/[.!?] /.test(s))).toBe(true);
    expect(pools[25].length).toBeGreaterThanOrEqual(250);
    const lines = pools.flat().flatMap(p => p.split(/(?<=[.!?]) /));
    expect(new Set(lines.map(s => s.toLowerCase().replace(/[^a-z ]/g, ""))).size).toBeGreaterThanOrEqual(1000);
  });

  it(`ends every ${difficulty} count on a complete sentence`, () => {
    const draw = generator(setup, undefined, seeded());
    for (const n of [...Array.from({ length: 151 }, (_, i) => i + 1), 250, 500, 10000]) {
      const text = draw(n);
      expect(text.split(" ")).toHaveLength(n);
      expect(text).toMatch(easy ? /^[a-zA-Z ,.]+\.$/ : /^[a-zA-Z ,.'?!]+[.!?]$/);
      expect(text).not.toMatch(/\bi\b|[a-z][A-Z]|[.?!] [a-z]|  /);
    }
  });

  it(`bounds ${difficulty} continuous history and supports deterministic replay`, () => {
    const history = new DrawHistory();
    const draw = generator(setup, undefined, seeded(81), "", history);
    const replay = generator(setup, undefined, seeded(81));
    const blocks = Array.from({ length: 200 }, () => draw(50));
    expect(blocks).toEqual(Array.from({ length: 200 }, () => replay(50)));
    expect(history.scenes).toHaveLength(23);
    expect(new Set(history.scenes).size).toBe(23);
    const all = blocks.join(" ");
    if (easy) {
      expect(all.match(/,/g)).toHaveLength(400);
      const periods = all.match(/\./g)?.length ?? 0;
      expect(periods).toBeGreaterThan(800);
      expect(periods).toBeLessThanOrEqual(1200);
    } else {
      expect(all).toMatch(/\?/);
      expect(all).toMatch(/!/);
      expect(all).toMatch(/[a-z]'[a-z]/);
    }
  });
}
