import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { banks, difficulties } from "../src/engine";
import { cacheLimit, clearPoolCache, eligible, weights, wordSelector } from "../src/engine/selection";
import { standard } from "../src/training/model";
import { alphabet, measureScenes, measureSelections, seeded } from "../scripts/selection-metrics";
import type { Session as PracticeSession } from "../src/session";

let generator: typeof import("../src/training/generate").generator;
let Session: typeof import("../src/session").Session;
beforeAll(async () => {
  vi.stubGlobal("fetch", async () => new Response());
  ({ generator } = await import("../src/training/generate"));
  ({ Session } = await import("../src/session"));
});
afterAll(() => vi.unstubAllGlobals());

it("uses the specified bank order and statistical targets", () => {
  expect(difficulties.map(level => weights[level])).toEqual([
    [100, 0, 0, 0, 0],
    [40, 60, 0, 0, 0],
    [25, 35, 40, 0, 0],
    [15, 20, 35, 30, 0],
    [10, 15, 25, 20, 30],
  ]);
});

it.each(difficulties)("checks 100,000 unrestricted and 100,000 letter-only draws at %s", difficulty => {
  const setup = { ...standard, difficulty, content: "Selected Keys" as const };
  const drill = { keys: alphabet, strategy: "words" as const };
  const real = generator(setup, drill, seeded());
  const next = wordSelector(eligible(difficulty), seeded());
  for (const restricted of [true, false]) {
    const draw = restricted ? real : (n: number) => Array.from({ length: n }, next).join(" ");
    const metrics = measureSelections(draw, restricted);
    expect(metrics).toMatchObject({ consecutive: 0, repeats: 0, invalid: 0, forbidden: 0, coverage: alphabet });
    const available = difficulties.slice(0, difficulties.indexOf(difficulty) + 1)
      .flatMap(d => banks[d]).filter(w => !restricted || /^[a-z]+$/.test(w));
    expect(metrics.unique).toBe(available.length);
    metrics.counts.forEach((n, i) => {
      const expected = weights[difficulty][i];
      if (!expected) expect(n).toBe(0);
      else expect(Math.abs(n / 1000 - expected)).toBeLessThan(0.6);
    });
  }
});

it("renormalizes unavailable banks and uses the longest possible small-pool window", () => {
  expect(() => wordSelector(eligible("Easy", "qx"))).toThrow(/eligible/);
  const single = wordSelector(eligible("Expert", "a"));
  expect([single(), single()]).toEqual(["a", "a"]);
  const pools = eligible("Expert", "asdf");
  expect(pools.length).toBeLessThan(5);
  const count = pools.reduce((sum, p) => sum + p.words.length, 0);
  const next = wordSelector(pools, () => 0);
  const words = Array.from({ length: 100 }, next);
  for (let i = count; i <= words.length; i++)
    expect(new Set(words.slice(i - count, i)).size).toBe(count);
  const supported = eligible("Easy").map(p => p.words);
  const weighted = wordSelector([
    { words: supported[0], weight: 10 }, { words: [], weight: 70 },
    { words: supported[1], weight: 20 },
  ], seeded());
  const first = new Set(supported[0]);
  const matches = Array.from({ length: 30000 }, weighted).filter(w => first.has(w));
  expect(Math.abs(matches.length - 10000)).toBeLessThan(300);
});

it("keeps immutable pool caches keyed by alphabet, difficulty and Custom rules with bounded eviction", () => {
  clearPoolCache();
  const initial = eligible("Easy", "asdf");
  expect(eligible("Easy", "ffdsaa")).toBe(initial);
  expect(eligible("Advanced", "asdf")).not.toBe(initial);
  expect(eligible("Easy", "asdfg")).not.toBe(initial);
  const rules = { length: "Long", vocabulary: "Everyday" };
  const long = eligible("Custom", alphabet, rules);
  expect(long[0].words.every(w => w.length >= 8)).toBe(true);
  expect(eligible("Custom", alphabet, { ...rules, length: "Short" })).not.toBe(long);
  expect(eligible("Custom", alphabet, { ...rules, vocabulary: "Challenging" })).not.toBe(long);
  expect(Object.isFrozen(initial[0].words)).toBe(true);
  for (const key of alphabet.slice(0, cacheLimit)) eligible("Easy", key);
  expect(eligible("Easy", "asdf")).not.toBe(initial);
});

it("compares Custom words before case changes and excludes only actual word slots", () => {
  const draw = generator({ ...standard, difficulty: "Custom", rules: {
    ...standard.rules, vocabulary: "Challenging", capsRate: 100,
    mixed: true, upper: true, numberRate: 100, symbolRate: 100,
  } }, undefined, seeded());
  const words = draw(3000).toLowerCase().split(" ").filter(w => /^[a-z]+$/.test(w));
  expect(words.length).toBe(1500);
  expect(words.every((w, i) => !words.slice(Math.max(0, i - 20), i).includes(w))).toBe(true);
});

it("handles a prior uppercase target and allows explicitly requested early repeats", () => {
  const pools = eligible("Beginner", "asdf");
  const prior = [pools[0].words[0].toUpperCase()];
  const first = prior[0].toLowerCase();
  expect(wordSelector(pools, () => 0, prior)()).not.toBe(first);
  const early = wordSelector(pools, () => 0.999, [], true);
  const words = Array.from({ length: 10 }, early);
  expect(words[2]).toBe(words[0]);
  expect(words.every((w, i) => w !== words[i - 1])).toBe(true);
});

it("keeps Easy shuffles fresh even for two short sentences", ({ onTestFinished }) => {
  const random = vi.spyOn(Math, "random").mockImplementation(seeded());
  onTestFinished(() => random.mockRestore());
  for (const count of [10, 16, 18, 20, 22, 24, 25, 50, 100, 250, 500]) {
    const config = { mode: "Words", count, setup: standard } as const;
    let session = new Session(config);
    for (let i = 0; i < 30; i++) {
      const previous = session.blocks[0];
      session = new Session(config, session);
      expect(session.blocks[0].split(" ")).toHaveLength(count);
      expect(session.blocks[0].split(".")[0]).not.toBe(previous.split(".")[0]);
    }
  }
});

it.each(["Easy", "Intermediate"] as const)("exhausts %s passages in long streams and repeated session shuffles", difficulty => {
  const setup = { ...standard, difficulty };
  const stream = generator(setup, undefined, seeded());
  const result = { openings: 0, adjacent: 0, repeats: 0, cycles: 20 };
  const continuous = measureScenes(() => stream(50), 240);
  expect(continuous).toMatchObject(result);
  expect(continuous.unique).toBeGreaterThan(90);
  const random = vi.spyOn(Math, "random").mockImplementation(seeded());
  try {
    let session: PracticeSession | undefined;
    const shuffled = measureScenes(() => {
      session = new Session({ mode: "Words", count: 25, setup }, session);
      return session.blocks[0];
    }, 480);
    expect(shuffled).toMatchObject(result);
    expect(shuffled.unique).toBeGreaterThan(90);
  } finally {
    random.mockRestore();
  }
});

it("maintains restricted word history across unlimited blocks, Backspace and exact Restart", () => {
  const config = { mode: "Keys", seconds: null, drill: { strategy: "words", keys: "asdf" },
    setup: { ...standard, content: "Selected Keys", difficulty: "Beginner" } } as const;
  const session = new Session(config);
  const advance = (s: PracticeSession, index: number) => {
    for (const ch of s.blocks[index] + " ") s.press(ch, 10);
  };
  for (let i = 0; i < 6; i++) advance(session, i);
  const generated = session.blocks.slice();
  session.press("Backspace", 11);
  session.press(" ", 12);
  expect(session.blocks).toEqual(generated);
  const replay = new Session(config, session, true);
  expect(replay.blocks).toEqual(generated);
  for (let i = 0; i < generated.length; i++) advance(replay, i);
  const words = replay.blocks.join(" ").split(" ");
  expect(words.every((w, i) => /^[asdf]+$/.test(w) &&
    !words.slice(Math.max(0, i - 4), i).includes(w))).toBe(true);
  expect(replay.stats(20).accuracy).toBe(100);
  expect(new Session(config, replay).blocks[0]).not.toBe(generated[0]);
});
