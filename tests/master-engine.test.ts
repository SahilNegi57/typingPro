import { expect, it } from "vitest";
import { seeded } from "../scripts/selection-metrics";
import { generator } from "../src/training/generate";
import { standard, levels } from "../src/training/model";
import { shortSnippets, snippets } from "../src/training/passages";
import { Session } from "../src/session";
import { catalog } from "../src/engine/prose";
import { eligible } from "../src/engine/selection";

const counts = [1, 2, 3, 5, 10, 15, 25, 50, 75, 100, 150, 250, 500, 1000, 10000];
it.each(levels)("keeps exact lengths and sane whitespace at %s", difficulty => {
  const draw = generator({ ...standard, difficulty }, undefined, seeded());
  for (const n of [...counts, ...Array.from({ length: 55 }, (_, i) => i + 1)]) {
    const text = draw(n);
    expect(text.split(" ").length, String(n)).toBe(n);
    expect(text).not.toMatch(/[^ -~]|^ | $|  /);
    if (difficulty !== "Expert") expect(text).not.toMatch(/ [.,?!](?: |$)/);
    if (difficulty === "Beginner") expect(text).toMatch(/^[a-z]{1,5}( [a-z]{1,5})*$/);
    if (difficulty === "Advanced") expect(text).toMatch(/\.$/);
    if (difficulty === "Expert") expect(text).toMatch(/(?:[;} ]|token: \S+)$/);
  }
  for (const invalid of [-1, 0, 1.5, Infinity, NaN]) expect(() => draw(invalid)).toThrow();
});

it("parses code as function bodies without running the examples", () => {
  for (const code of [...Object.keys(snippets), ...shortSnippets]) expect(() => new Function(code)).not.toThrow();
  const draw = generator({ ...standard, difficulty: "Expert" }, undefined, seeded());
  const examples = draw(500);
  expect(examples).toContain("https://example.org/");
  expect(examples).toContain("support@example.com");
  expect(examples).toContain("./data/samples.csv");
  expect(examples).toContain("**");
  const reports = generator({ ...standard, difficulty: "Advanced" }, undefined, seeded())(500);
  expect(reports).toContain("10% reserve ($120)");
  expect(reports).toContain("250 g");
  expect(reports).toContain("six-month");
});

const groups = ["abcdefghijklmnopqrstuvwxyz", "asdfghjkl", "qwertyuiop", "zxcvbnm",
  "qwertasdfgzxcvb", "yuiophjklnm", "qzx", "a", "aassdd", "thela"];
it.each(groups)("keeps drills restricted after formatting on %s", keys => {
  for (const difficulty of levels) {
    for (const strategy of ["words", "custom", "weak", "spacing"] as const) {
      const setup = { ...standard, difficulty, content: "Selected Keys" } as const;
      const create = () => generator(setup, { strategy, keys }, seeded());
      if (strategy === "words" && eligible(difficulty, keys, setup.rules)
        .reduce((n, pool) => n + pool.words.length, 0) < 3) {
        expect(create).toThrow(/Key Drills/);
        continue;
      }
      const draw = create();
      for (const n of [1, 25, 50]) {
        const text = draw(n);
        expect(text.split(" ")).toHaveLength(n);
        expect([...text].every(c => c === " " || keys.includes(c))).toBe(true);
        if (strategy === "weak") {
          const counts = [...keys].map(c => text.split(c).length - 1);
          expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
        }
      }
    }
  }
});

it("retains typed mistakes and exact backtracking through compact history pages", () => {
  const s = new Session({ mode: "Time", seconds: null, setup: standard });
  let input = "";
  for (let i = 0; i < 3200; i++) {
    const view = s.view();
    const key = i % 7 ? view.text[view.typed.length] : "!";
    s.press(key, i);
    input += key;
  }
  const saved = s.blocks.slice();
  for (let i = 3200; i > 0; i--) {
    const view = s.view();
    if (view.typed !== input.slice(view.offset, i)) throw Error("Input drift at " + i);
    s.press("Backspace", 7000 - i);
  }
  expect(s.view().typed).toBe("");
  expect(s.blocks).toEqual(saved);
  expect(s.stats(7500)).toMatchObject({ hits: 3200, errors: Math.ceil(3200 / 7), speed: 0 });
});

it("avoids reintroducing a situation or sentence across replenishment", () => {
  for (const difficulty of ["Easy", "Intermediate"] as const) {
    const draw = generator({ ...standard, difficulty }, undefined, seeded(4));
    const scenes = catalog(difficulty).pools[25];
    const recent: string[] = [];
    let repeats = 0;
    for (let i = 0; i < 400; i++) {
      const paragraph = draw(25);
      expect(scenes.includes(paragraph)).toBe(true);
      for (const line of paragraph.split(/(?<=[.?!]) /)) {
        if (recent.includes(line)) repeats++;
        recent.push(line);
        if (recent.length > 10) recent.shift();
      }
    }
    expect(repeats).toBeLessThan(4);
  }
});
