import { it, expect, vi, beforeAll, afterAll } from "vitest";
import {
  alphabet,
  isPangram,
  pangrams,
  buildSentenceBank,
  twisters,
  vocabulary,
} from "../src/training/content";
import { quotes } from "../src/training/quotes";
import { conversations, easyEndings, easyScenes } from "../src/training/passages";
import {
  categories,
  levels,
  formats,
  loadSetup,
  rounds,
  setupError,
  standard,
  defaultRules,
  tracker,
  type Setup,
  type Rules,
} from "../src/training/model";
import { practiceInfo, breakdown } from "../src/training/analytics";
import { report, type Result } from "../src/Report";
import { backup, parseBackup, entries } from "../src/history";
import { comparison } from "../src/results/metrics";

let generator: typeof import("../src/training/generate").generator;
let Session: typeof import("../src/session").Session;
beforeAll(async () => {
  vi.stubGlobal("fetch", async () => new Response());
  ({ generator } = await import("../src/training/generate"));
  ({ Session } = await import("../src/session"));
});
afterAll(() => vi.unstubAllGlobals());
function seeded(n = 431) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
const keys = { keys: "asdf", strategy: "custom" as const };
function custom(
  part: Partial<Rules>,
  content: Setup["content"] = "Common Words",
): Setup {
  return {
    ...standard,
    content,
    difficulty: "Custom",
    rules: { ...defaultRules, ...part },
  };
}
it("validates the offline collections and every alphabet prompt", () => {
  expect(new Set(pangrams).size).toBeGreaterThanOrEqual(25);
  expect(pangrams.every(isPangram)).toBe(true);
  expect(isPangram("the quick brown fox")).toBe(false);
  expect(new Set(quotes.map((q) => q.text)).size).toBeGreaterThanOrEqual(50);
  expect(
    quotes.every((q) => q.source.startsWith("William Shakespeare · ")),
  ).toBe(true);
  expect(new Set(vocabulary).size).toBeGreaterThanOrEqual(1000);
  expect(new Set(twisters).size).toBeGreaterThanOrEqual(30);
  expect(new Set(buildSentenceBank(1)).size).toBeGreaterThanOrEqual(
    300,
  );
});
for (const content of categories)
  it.each(levels)(
    content + " produces valid, varied %s practice",
    (difficulty) => {
      const draw = generator(
        { ...standard, content, difficulty },
        keys,
        seeded(),
      );
      const samples = Array.from({ length: 8 }, () => draw(17));
      expect(new Set(samples).size).toBeGreaterThan(1);
      for (const text of samples) {
        expect(text).toMatch(/^[ -~]+$/);
        expect(text).not.toMatch(/undefined|NaN|  /);
        if (!rounds(content)) expect(text.split(" ")).toHaveLength(17);
        if (content === "Selected Keys")
          expect(text.toLowerCase()).toMatch(/^[asdf ]+$/);
        if (content === "Famous Quotes")
          expect(quotes.some((q) => q.text === text)).toBe(true);
        if (content === "Pangrams") expect(isPangram(text)).toBe(true);
        if (content === "Numbers") expect(text).not.toMatch(/[a-z]/i);
        if (content === "Symbols") expect(text).not.toMatch(/[\da-z]/i);
      }
    },
  );
it("does not mutate quotations or remove pangram letters under restrictive rules", () => {
  for (const content of ["Pangrams", "Famous Quotes"] as const) {
    const draw = generator(
      custom({ capsRate: 0, markRate: 0, numberRate: 100, marks: "" }, content),
      undefined,
      seeded(),
    );
    const list = content === "Pangrams" ? pangrams : quotes.map((q) => q.text);
    expect(new Set(list.map(() => draw(1)))).toEqual(new Set(list));
  }
});
it("generates meaningful sentence variants at each level", () => {
  for (const [i, pattern] of [
    /^[a-z ]+$/,
    /^[A-Z][a-zA-Z ,]+\.$/,
    /^[A-Z][a-zA-Z ,']+[.!?]$/,
    /\d/,
    /[\[()%#]/,
  ].entries()) {
    const draw = generator(
      { ...standard, content: "Sentences", difficulty: levels[i] },
      undefined,
      seeded(),
    );
    for (let n = 0; n < 25; n++) expect(draw(1)).toMatch(pattern);
  }
});
it("applies rates to eligible slots, keeps exact counts and respects character sets", () => {
  const all = {
    capsRate: 100,
    markRate: 100,
    marks: "!",
    numberRate: 100,
    symbolRate: 100,
    symbols: "#",
    capital: false,
    upper: true,
  };
  const draw = generator(custom(all), undefined, seeded());
  const words = draw(500).split(" ");
  expect(words).toHaveLength(500);
  words.forEach((w, i) =>
    expect(w).toMatch([/^[A-Z]+!$/, /^\d+$/, /^[A-Z]+!$/, /^#$/][i % 4]),
  );
  const none = generator(custom({ capsRate: 0 }), undefined, seeded())(250);
  expect(none).toMatch(/^[a-z ]+$/);
  expect(new Set(none.split(" ")).size).toBe(250);
  const mixed = generator(
    custom({ ...all, numberRate: 50, markRate: 50, symbolRate: 50 }),
    undefined,
    seeded(),
  )(4000).split(" ");
  const numbers = mixed.filter((w) => /^\d+$/.test(w)).length;
  expect(numbers).toBeGreaterThan(430);
  expect(numbers).toBeLessThan(570);
  expect(mixed.filter((w) => w === "#").length).toBeCloseTo(500, -2);
  expect(mixed.filter((w) => w.endsWith("!")).length).toBeCloseTo(1500, -2);
});
it("honours each number format and generates only requested symbols", () => {
  const patterns = [
    /^\d+$/,
    /^\d+\.\d\d$/,
    /^\d+%$/,
    /^20\d\d-\d\d-\d\d$/,
    /^\d\d:\d\d$/,
    /^\$\d+\.\d\d$/,
  ];
  formats.forEach((format, i) => {
    const draw = generator(
      custom({ formats: [format] }, "Numbers"),
      undefined,
      seeded(),
    );
    for (const group of draw(40).split(" ")) expect(group).toMatch(patterns[i]);
  });
  const draw = generator(
    custom({ marks: "?", symbols: "^" }, "Symbols"),
    undefined,
    seeded(),
  );
  expect(draw(51)).toMatch(/^[?^ ]+$/);
  expect(
    setupError(custom({ marks: "", symbols: "" }, "Symbols")),
  ).toBeTruthy();
  expect(setupError(custom({ formats: [] }, "Numbers"))).toBeTruthy();
  expect(setupError(custom({ numberRate: 10, formats: [] }))).toBeTruthy();
});
it("restricts selected keys, word size and optional features", () => {
  const draw = generator(
    custom(
      {
        capsRate: 0,
        length: "Long",
        numberRate: 100,
        markRate: 100,
        marks: "?",
      },
      "Selected Keys",
    ),
    keys,
    seeded(),
  );
  const words = draw(40).split(" ");
  words.forEach((w) => expect(w).toMatch(/^[asdf]{8}$/));
  expect(
    loadSetup({
      content: "Numbers",
      difficulty: "Custom",
      rules: { formats: [], numberRate: -1 },
    }).rules,
  ).toEqual(defaultRules);
});
it("tracks coverage across case, strict errors, pauses and backspace and resets on restart", () => {
  const setup: Setup = {
    ...standard,
    content: "Pangrams",
    strict: true,
    pangram: 0,
  };
  expect(tracker(setup)).toBe(true);
  expect(tracker({ ...setup, content: "Numbers", coverage: true })).toBe(false);
  const s = new Session({ mode: "Words", one: true, count: 1, setup });
  expect(s.press("t", 1)).toBe(false);
  expect(s.view().typed).toBe("");
  expect(s.missed.has("t")).toBe(true);
  expect(s.covered.size).toBe(0);
  s.press("T", 2);
  s.press("Backspace", 3);
  s.pause(4);
  expect(s.press("T", 30)).toBeUndefined();
  expect([...s.covered]).toEqual(["t"]);
  s.resume(40);
  for (const ch of s.blocks[0]) s.press(ch, 100);
  expect(s.done).toBe(true);
  expect(s.capitals).toEqual({ total: 3, bad: 1 });
  expect([...s.covered].sort().join("")).toBe(alphabet);
  const replay = new Session(s.config, s, true);
  expect(replay.covered.size).toBe(0);
  expect(replay.blocks).toEqual(s.blocks);
});
it("keeps a quotation and its attribution together when crossing and undoing a round boundary", () => {
  const s = new Session({
    mode: "Words",
    count: 2,
    setup: { ...standard, content: "Famous Quotes" },
  });
  const [first, second] = s.blocks;
  for (const ch of first) s.press(ch, 100);
  expect(s.view().text).toBe(first + " ");
  expect(s.betweenRounds).toBe(true);
  s.press(" ", 110);
  expect(s.view().text).toBe(second);
  expect(s.view().typed).toBe("");
  expect(s.source).toBe(quotes.find((q) => q.text === second)?.source);
  s.press("Backspace", 120);
  expect(s.view().typed).toBe(first);
  expect(s.source).toBe(quotes.find((q) => q.text === first)?.source);
});
it("finishes a sequence on its last character and repeats a pinned prompt in unlimited mode", () => {
  const setup: Setup = { ...standard, content: "Pangrams", pangram: 2 };
  const s = new Session({ mode: "Words", count: 3, setup });
  for (const ch of pangrams.slice(2, 5).join(" "))
    expect(s.press(ch, 100)).toBe(true);
  expect(s.done).toBe(true);
  const repeated = new Session({
    mode: "Time",
    seconds: null,
    setup: { ...setup, sequence: false },
  });
  for (const ch of pangrams[2] + " ") repeated.press(ch, 5);
  expect(repeated.blocks[2]).toEqual(pangrams[2]);
  expect(repeated.expired(200000)).toBe(false);
});
it("records compatible completions and preserves legacy comparisons and JSON data", () => {
  const s = new Session({ mode: "Time", seconds: 30, setup: standard });
  s.press(s.blocks[0][0], 0);
  expect(s.press(s.blocks[0][1], 30000)).toBeUndefined();
  const info = practiceInfo(s, 30000);
  const r: Result = {
    ...report(s.events, 30000, 20, 100, "30 sec"),
    practice: info,
    timestamp: 100,
  };
  const old = { ...r, timestamp: 50, wpm: 10 };
  const legacy = { ...old, practice: undefined };
  expect(comparison(r, [legacy])).toBeUndefined();
  expect(
    comparison(r, [
      {
        ...old,
        practice: { ...info, setup: { ...standard, difficulty: "Expert" } },
      },
    ]),
  ).toBeUndefined();
  expect(comparison(r, [old])?.kind).toBe("best");
  expect(breakdown([r]).map(v => v.accuracy)).toEqual(["—", "—", "—", "100%"]);
  expect(breakdown([legacy]).every((v) => v.accuracy === "—")).toBe(true);
  const data = entries([r, legacy]);
  const restored = parseBackup(
    backup({ reports: data, days: [], legacy: [] }),
  ).reports;
  expect(restored[0].practice).toEqual(info);
  expect(restored[1].practice).toBeUndefined();
});

it("keeps common vocabulary separate from sentences and uses real technical tokens", () => {
  for (const difficulty of levels.slice(0, 5)) {
    const draw = generator({ ...standard, difficulty }, undefined, seeded());
    const groups = draw(250).split(" ");
    expect(groups).toHaveLength(250);
    if (difficulty === "Advanced" || difficulty === "Expert") {
      expect(groups.join(" ")).toMatch(
        /\d{4}-\d\d-\d\d .*?, .*?\d\d:\d\d .*?;/,
      );
    } else if (difficulty === "Intermediate") {
      expect(groups.join(" ")).toMatch(/^[A-Z].*[.!?] [A-Z].*[.!?]$/);
      expect(groups.join(" ")).toMatch(/[a-z]'[a-z]/i);
      expect(groups.join(" ")).not.toMatch(/[0-9@#$%]/);
    } else if (difficulty === "Easy") {
      expect(groups.join(" ")).toMatch(/^[A-Z][a-zA-Z ,.]+\.$/);
    } else expect(groups.join(" ")).toMatch(/^[a-z]{1,5}( [a-z]{1,5})+$/);
    if (difficulty === "Advanced") expect(groups.join(" ")).toMatch(/\d+%/);
    if (difficulty === "Expert")
      expect(
        groups.some((w) =>
          [
            "C++",
            "user_id",
            "UTF-8",
            "index.html",
            "x86_64",
            "input/output",
            "#include",
          ].includes(w),
        ),
      ).toBe(true);
  }
});

it("cycles through Beginner dictionary matches without filler and balances letter drills", () => {
  const setup: Setup = { ...standard, difficulty: "Beginner", content: "Selected Keys" };
  const real = { strategy: "words" as const, keys: "asdf" };
  expect(() => generator(setup, { ...real, keys: "qx" })).toThrow(/Key Drills/);
  const restricted = generator(setup, real, seeded())(60).split(" ");
  expect(new Set(restricted.slice(0, 3)).size).toBe(3);
  for (const word of restricted)
    expect(["a", "as", "add", "sad", "dad", "fad"]).toContain(word);
  const all = generator(setup, { ...real, keys: alphabet }, seeded())(100);
  expect(all).toMatch(/^[a-z]{1,5}( [a-z]{1,5})+$/);
  expect(all).not.toMatch(/qwerty|uiopas|dfghjk/);
  const drills = generator(setup, { strategy: "custom", keys: "qzx" })(31);
  const counts = [..."qzx"].map((c) => drills.split(c).length - 1);
  expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
});

it.each(levels)("keeps home-row practice strictly within the selected keys at %s", difficulty => {
  for (const strategy of ["words", "custom"] as const) {
    const draw = generator(
      { ...standard, difficulty, content: "Selected Keys" },
      { keys: "asdfghjkl", strategy },
      seeded(),
    );
    for (let i = 0; i < 4; i++)
      expect(draw(50)).toMatch(/^[asdfghjkl]+( [asdfghjkl]+){49}$/);
  }
});

it("varies Intermediate questions and keeps declarative scenes across timed blocks", () => {
  for (const dialogue of conversations) {
    const words = dialogue.split(" ");
    expect(words).toHaveLength(25);
    expect(words[9]).toMatch(/\.$/);
    expect(words[14]).toMatch(/\?$/);
    expect(words[24]).toMatch(/[.!]$/);
  }
  const draw = generator({ ...standard, difficulty: "Intermediate" }, undefined, seeded());
  const blocks = Array.from({ length: 250 }, () => draw(50));
  expect(new Set(blocks).size).toBeGreaterThan(240);
  expect(blocks.join(" ")).toMatch(/^[A-Za-z ,.'?!]+$/);
  expect(blocks.join(" ")).toContain("!");
  const rate = blocks.join(" ").split("?").length / blocks.join(" ").split(/[.!?]/).length;
  expect(rate).toBeGreaterThan(0.09);
  expect(rate).toBeLessThan(0.21);
  expect(blocks.some(b => !b.includes("?"))).toBe(true);
  expect(blocks.some(b => /^[^.!]+\? /.test(b))).toBe(true);
  expect(blocks.some(b => /\. [^.!?]+\?/.test(b))).toBe(true);
  for (const block of blocks) {
    expect(block).toMatch(/^[A-Z].*[.!?]$/);
    expect(block.split(" ")).toHaveLength(50);
  }
});

it("keeps professional reports and code samples intact at preset counts", () => {
  const advanced = generator({ ...standard, difficulty: "Advanced" }, undefined, seeded());
  const expert = generator({ ...standard, difficulty: "Expert" }, undefined, seeded());
  for (const count of [10, 25, 50, 100, 250, 500]) {
    const report = advanced(count);
    const code = expert(count);
    expect(report.split(" ")).toHaveLength(count);
    expect(code.split(" ")).toHaveLength(count);
    expect(report).toMatch(/\d{4}-\d\d-\d\d .*?\d\d:\d\d .*?;.*\.$/);
    expect(code).toMatch(/[=<>?]/);
    if (count > 10) {
      expect(report).toMatch(/\d+%/);
      expect(code.match(/\[build log\]/g)).toHaveLength(count / 25);
      expect(code).toMatch(/token: \S+$/);
    }
  }
});

it("uses whole Easy sentences with natural case and the intended punctuation density", () => {
  expect(standard.difficulty).toBe("Easy");
  for (const scene of easyScenes) {
    expect(scene.split(" ")).toHaveLength(25);
    expect(scene.match(/,/g)).toHaveLength(1);
    expect(scene.match(/\./g)).toHaveLength(2);
    const words = scene.replace(/[.,]/g, "").split(" ");
    expect(words.filter(w => w.length >= 3 && w.length <= 8).length).toBeGreaterThan(12);
    for (const line of scene.slice(0, -1).split(". ")) {
      expect(line.split(" ").length).toBeGreaterThanOrEqual(8);
      expect(line.split(" ").length).toBeLessThanOrEqual(15);
      expect(line).toMatch(/^[A-Z][a-z]*,?( (?:I|[a-z]+),?)+$/);
      expect(line).not.toMatch(/\bi\b/);
    }
  }
  expect(new Set(easyScenes.map(scene => scene.split(" ")[0])).size).toBeGreaterThan(16);
  easyEndings.forEach((row, i) => {
    for (const line of row) expect(line.split(" ")).toHaveLength(i + 1);
  });
  const draw = generator(standard, undefined, seeded());
  for (const count of [...Array.from({ length: 75 }, (_, i) => i + 1), 100, 250, 500, 10000]) {
    const text = draw(count);
    expect(text.split(" ")).toHaveLength(count);
    expect(text).toMatch(/^[A-Z][a-zA-Z ,.]*\.$/);
    expect(text).not.toMatch(/\bi\b|[a-z][A-Z]|\. [a-z]|  /);
  }
});

it.each([30, null])("replays and shuffles Easy blocks with duration %s", seconds => {
  const config = { mode: "Time", seconds, setup: standard } as const;
  const session = new Session(config);
  for (let i = 0; i < 4; i++) {
    const block = session.blocks[i];
    expect(block.split(" ")).toHaveLength(50);
    expect(block.match(/,/g)).toHaveLength(2);
    expect(block.match(/\./g)?.length).toBeGreaterThanOrEqual(4);
    expect(block.match(/\./g)?.length).toBeLessThanOrEqual(6);
    for (const key of block + " ") session.press(key, 1);
  }
  expect(session.stats(2).errors).toBe(0);
  expect(new Session(config, session, true).blocks).toEqual(session.blocks);
  expect(new Session(config, session).blocks[0]).not.toBe(session.blocks[0]);
});

it("preserves random pangrams and saved sentence selections", () => {
  expect(loadSetup({}).pangram).toBe(0);
  for (const pangram of [-1, 0, 8])
    expect(loadSetup({ pangram }).pangram).toBe(pangram);
  const random = generator(
    { ...standard, content: "Pangrams", pangram: -1 },
    undefined,
    seeded(),
  );
  expect(random(1)).not.toBe(random(1));
});
