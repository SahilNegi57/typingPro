import { afterAll, beforeAll, expect, it, vi } from "vitest";

// The practice module also preloads the WAVs, which are unrelated to generation.
let passage: typeof import("../src/practice").passage;
beforeAll(async () => {
  vi.stubGlobal("fetch", async () => new Response());
  ({ passage } = await import("../src/practice"));
});
afterAll(() => vi.unstubAllGlobals());

const alphabet = "abcdefghijklmnopqrstuvwxyz";
const pairs = [...alphabet].flatMap((a, i) =>
  [...alphabet.slice(i + 1)].map((b) => a + b),
);

function checkDrill(text: string, keys: string) {
  expect(text).toMatch(/^[a-z]+( [a-z]+){24}$/);
  expect(new Set(text.replaceAll(" ", ""))).toEqual(new Set(keys));
}

it.each(["", " ", "  \t\n"])("rejects blank selection %j", (keys) => {
  expect(() => passage("Keys", 25, keys)).toThrow();
});

it.each([...alphabet])("practises a single letter %s", (key) => {
  checkDrill(passage("Keys", 25, key), key);
});

it.each(pairs)("covers exactly the pair %s", (keys) => {
  for (let i = 0; i < 5; i++) checkDrill(passage("Keys", 25, keys), keys);
});

const selections = [...alphabet].map((_, i) => alphabet.slice(0, i + 1));
it.each(["asdfjkl", "atq", ...selections])(
  "covers every selected letter on repeated generations for %s",
  (keys) => {
    for (let i = 0; i < 30; i++) checkDrill(passage("Keys", 25, keys), keys);
  },
);

it.each(selections)("balances all weak letters in %s", (keys) => {
  for (let i = 0; i < 10; i++) {
    const text = passage("Keys", 25, keys, "weak");
    checkDrill(text, keys);
    const counts = [...keys].map((key) => text.split(key).length - 1);
    expect(counts.reduce((a, b) => a + b)).toBe(100);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  }
});

it("does not repeat words when enough dictionary choices are available", () => {
  const groups = passage("Keys", 25, alphabet).split(" ");
  expect(new Set(groups).size).toBe(25);
});

it("rejects invalid sizes and empty weak-key drills", () => {
  expect(() => passage("Keys", 0, "xyz")).toThrow(RangeError);
  expect(() => passage("Keys", 25, "", "weak")).toThrow(RangeError);
});

it("keeps timed and word-count practice available", () => {
  expect(passage("Time", 600, "")).toMatch(/^the lake is still /);
  expect(passage("Words", 500, "").split(" ")).toHaveLength(500);
});

it("uses real words and supplements the missing j", () => {
  const groups = passage("Keys", 25, "asdfjkl").split(" ");
  expect(groups.some((word) => word.includes("j"))).toBe(true);
  expect(groups).toEqual(expect.arrayContaining(["ask", "flask", "salad"]));
});

it("does not depend on lucky random draws for coverage", () => {
  const random = vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    checkDrill(passage("Keys", 25, "qzx"), "qzx");
    checkDrill(passage("Keys", 25, alphabet), alphabet);
  } finally {
    random.mockRestore();
  }
});
