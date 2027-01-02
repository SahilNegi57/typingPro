import { it, expect } from "vitest";
import { fadeDepth } from "../src/pages/Reader";
import { PageSession } from "../src/pages/engine";
import { empty, recordProgress } from "../src/pages/storage";
import {
  categories,
  words,
  normalize,
  filter,
  randomPassage,
  readingDefaults as prefs,
} from "../src/pages/model";
import { passages } from "../src/pages/passages";
import { entries, backup, parseBackup } from "../src/history";
import { filterReports } from "../src/analytics";
const custom = { ...passages[0], category: "Custom Text", content: "A!\nB2" };
it("offers five full passages in every built-in category with unique ids", () => {
  expect(new Set(passages.map((p) => p.id)).size).toBe(passages.length);
  for (const c of categories.slice(0, 7))
    expect(filter(passages, "", c)).toHaveLength(5);
  for (const p of passages) {
    expect(words(p.content)).toBeGreaterThanOrEqual(250);
    expect(p.content.split("\n").length).toBeGreaterThan(2);
  }
  expect(
    filter(passages, "last FERRY", "Short Stories", "Intermediate")[0],
  ).toBe(passages[0]);
  expect(
    randomPassage(
      passages,
      passages.slice(1).map((p) => p.id),
    ),
  ).toBe(passages[0]);
});
it("keeps originals intact and transforms quotes, newlines, spacing, numbers and case independently", () => {
  const input = "“It’s”  42—yes!\r\n\r\nMy\u00a0test.";
  expect(normalize(input, prefs)).toBe('"It\'s" 42-yes!\nMy test.');
  expect(
    normalize(input, {
      ...prefs,
      capitals: false,
      numbers: false,
      punctuation: false,
    }),
  ).toBe("its yes\nmy test");
  expect(
    normalize(input, { ...prefs, quotes: false, dashes: false }),
  ).toContain("“It’s” 42—yes!");
});
it("tracks Enter, uppercase, punctuation, backspace, corrected attempts and completion", () => {
  const s = new PageSession(custom, prefs, "Complete passage");
  expect(s.press("a", 0)).toBe(false);
  s.press("Backspace", 50);
  s.press("A", 100);
  s.press("!", 200);
  s.press("Enter", 300);
  expect(s.paragraph).toBe(1);
  s.press("Backspace", 400);
  expect(s.paragraph).toBe(0);
  s.press("Enter", 450);
  s.press("B", 500);
  s.press("2", 600);
  expect(s.end).toBe(true);
  const result = s.complete(600)!;
  expect(result).toMatchObject({
    accuracy: 86,
    hits: 7,
    errors: 1,
    wpm: 60,
    pages: [{ percent: 100, completed: 2, paragraphs: 2 }],
  });
  expect(s.complete(700)).toBeUndefined();
  const reports = entries([result], true);
  expect(
    parseBackup(backup({ reports, days: [], legacy: [] })).reports[0],
  ).toEqual(reports[0]);
  expect(filterReports(reports, "Pages", "Last 5 tests", 0)).toHaveLength(1);
  expect(filterReports(reports, "Timed", "Last 5 tests", 0)).toHaveLength(0);
});
it("restricts deletion and stops at a missed target", () => {
  const s = new PageSession(
    custom,
    { ...prefs, stop: true, backspace: false, enter: false },
    60,
  );
  s.press("a", 0);
  expect(s.position).toBe(0);
  s.press("A", 100);
  s.press("Backspace", 200);
  expect(s.position).toBe(1);
  s.press("!", 300);
  expect(s.expected).toBe("B");
  expect(s.press(" ", 400)).toBe(false);
  expect(s.press("B", 500)).toBe(true);
});
it("pauses across a serialized refresh, excludes downtime and resumes after a timeout with fresh scores", () => {
  const s = new PageSession(custom, prefs, 30);
  expect(s.complete(0)).toBeUndefined();
  s.press("A", 500);
  s.pause(1000);
  const restored = PageSession.restore(
    custom,
    JSON.parse(JSON.stringify(s.snapshot(80000))),
  );
  expect(restored.press("!", 80000)).toBeUndefined();
  restored.resume(90000);
  restored.press("!", 90200);
  expect(restored.events[1].delay).toBe(700);
  expect(restored.press("Enter", 119500)).toBeUndefined();
  expect(restored.complete(125000)?.duration).toBe(30000);
  const continued = new PageSession(custom, prefs, 30, restored.position);
  expect(continued.expected).toBe("Enter");
  expect(continued.stats(125000).elapsed).toBe(0);
  expect(new PageSession(custom, prefs, 30).position).toBe(0);
});
it("carries Unlimited scoring across passages and excludes time waiting for another", () => {
  const s = new PageSession({ ...custom, content: "a" }, prefs, "Unlimited");
  s.press("a", 0);
  s.pause(100);
  const next = s.next(custom, 10000);
  next.press("A", 10200);
  expect(next.complete(10400)).toMatchObject({
    hits: 2,
    errors: 0,
    duration: 500,
    pages: [{ finished: true }, { finished: false }],
  });
});
it("keeps partial words separate from character progress and restores a fresh continuation", () => {
  const passage = { ...custom, content: "One two\nthree" };
  const shelf = empty();
  const active = new PageSession(passage, prefs, 30);
  recordProgress(shelf, active);
  expect(shelf.activity[passage.id]).toBeUndefined();
  for (const c of "One t") active.press(c, 100);
  active.complete(30100);
  recordProgress(shelf, active);
  expect(shelf.activity[passage.id]).toMatchObject({
    percent: 38,
    remaining: 2,
    total: 3,
  });
  const fresh = new PageSession(passage, prefs, 30, active.position);
  const next = PageSession.restore(passage, fresh.snapshot(40000));
  expect(next.id).not.toBe(active.id);
  expect(next.paused).toBe(false);
  expect(next.stats(50000)).toEqual({
    elapsed: 0,
    errors: 0,
    wpm: 0,
    accuracy: 100,
  });
  expect(next.press("w", 50000)).toBe(true);
  expect(next.info()).toMatchObject({ completed: 1, typed: 0 });
});
it("can process a long pasted passage without embedding its original text in history", () => {
  const content = "five ".repeat(11000).trim();
  const s = new PageSession({ ...custom, content }, prefs, "Complete passage");
  for (const c of content) s.press(c, s.position * 50);
  expect(s.end).toBe(true);
  const r = s.complete(3000000)!;
  expect(r.pages?.[0].typed).toBe(11000);
  expect(JSON.stringify(r)).not.toContain(content);
});

it.each([true, false])(
  "scores each preserved space once and handles CRLF transitions with Enter=%s",
  (enter) => {
    const content = "  A\u00a0\u2003B  C\r\nD  ";
    const s = new PageSession(
      { ...custom, content },
      { ...prefs, enter, spaces: false },
      "Complete passage",
    );
    expect(s.chars.join("")).toBe("A  B  C\nD");
    let hits = 0;
    for (const [i, c] of s.chars.entries()) {
      if (!enter && c === "\n") continue;
      expect(s.press(c === "\n" ? "Enter" : c, i * 10)).toBe(true);
      expect(s.position).toBe(!enter && i === 6 ? 8 : i + 1);
      expect(s.events).toHaveLength(++hits);
      expect(s.stats(i * 10)).toMatchObject({ accuracy: 100, errors: 0 });
      expect(s.paragraph).toBe(s.position >= 8 ? 1 : 0);
    }
    expect(s.passage.content).toBe(content);
  },
);
it("keeps tabs and unusual whitespace exact when conversion is disabled", () => {
  const content = "a\tb\u00a0c";
  const s = new PageSession(
    { ...custom, content },
    { ...prefs, whitespace: false, stop: true },
    60,
  );
  expect(s.chars.join("")).toBe(content);
  for (const key of ["a", "Tab", "b"]) expect(s.press(key, 10)).toBe(true);
  expect(s.press(" ", 20)).toBe(false);
  expect(s.rejected).toBe(true);
  expect(s.position).toBe(3);
  expect(s.press("\u00a0", 30)).toBe(true);
  expect(s.rejected).toBe(false);
});
it("preserves a legacy bookmark's typography while ignoring obsolete Focus settings without changing scores", () => {
  const s = new PageSession(custom, prefs, 60);
  s.press("A", 10);
  const saved = JSON.parse(JSON.stringify(s.snapshot(20)));
  saved.prefs = {
    font: "Cambria",
    size: 31,
    line: 1.5,
    letter: 2,
    word: 4,
    focusStats: true,
  };
  const restored = PageSession.restore(custom, saved);
  expect(restored.prefs).toMatchObject({
    font: "Cambria", size: 31, line: 1.5, letter: 2, word: 4,
    preset: "Custom",
    spacesShown: "Off",
  });
  expect(restored.prefs).not.toHaveProperty("focusStats");
  expect(restored.position).toBe(1);
  expect(restored.stats(30)).toEqual(s.stats(20));
});

it("skips unscored blank lines in both directions, including across a saved position", () => {
  const passage = { ...custom, content: "A\n\nB" };
  const s = new PageSession(
    passage,
    { ...prefs, enter: false, lines: false },
    "Unlimited",
  );
  s.press("A", 100);
  expect(s).toMatchObject({
    position: 3,
    paragraph: 2,
    expected: "B",
    correct: 1,
  });
  const saved = s.snapshot(200);
  const resumed = PageSession.restore(passage, saved);
  resumed.resume(1000);
  resumed.press("Backspace", 1050);
  expect(resumed).toMatchObject({
    position: 0,
    paragraph: 0,
    expected: "A",
    correct: 0,
  });
  expect(saved.marks).toEqual([true, null, null]);
  resumed.press("A", 1150);
  resumed.press("B", 1250);
  expect(resumed.events.map((e) => e.key)).toEqual(["a", "a", "b"]);
  expect(resumed.complete(1300)).toMatchObject({
    hits: 3,
    errors: 0,
    duration: 400,
    pages: [{ finished: true, paragraphs: 3 }],
  });
});

it("upgrades a bookmark waiting on a legacy paragraph space without changing its hits", () => {
  const s = new PageSession(custom, { ...prefs, enter: false }, "Unlimited");
  s.press("A", 0);
  s.press("!", 100);
  const old = { ...s.snapshot(200), marks: [true, true], paragraph: 0 };
  const resumed = PageSession.restore(custom, old);
  expect(resumed).toMatchObject({
    position: 3,
    expected: "B",
    paragraph: 1,
    correct: 2,
  });
  expect(resumed.events).toHaveLength(2);
  const continuation = PageSession.restore(custom, {
    ...old,
    startAt: 2,
    events: [],
    marks: [],
    correct: 0,
    elapsed: 0,
  });
  expect(continuation).toMatchObject({
    startAt: 3,
    position: 3,
    expected: "B",
    paused: false,
  });
});

it("limits the reader fade to the space below the active line and tapers at the final line", () => {
  expect(fadeDepth(500, 40, 200, 900)).toBe(50);
  expect(fadeDepth(500, 40, 485, 900)).toBe(15);
  expect(fadeDepth(500, 40, 510, 900)).toBe(0);
  expect(fadeDepth(500, 40, 200, 505)).toBe(5);
  expect(fadeDepth(500, 40, 200, 500)).toBe(0);
  expect(fadeDepth(500, 40, 200, 220)).toBe(0);
});

it("keeps complete, distinct offline targets across the editorial lengths", () => {
  const lengths = passages.map(p => words(p.content));
  for (const [min, max] of [[150, 250], [300, 500], [600, 1000], [1200, 2000]]) {
    expect(lengths.filter(n => n >= min && n <= max).length).toBeGreaterThanOrEqual(2);
  }
  expect(new Set(passages.map(p => normalize(p.content, prefs))).size).toBe(passages.length);
  for (const p of passages.slice(35)) {
    expect(categories).toContain(p.category);
    expect(p.content).toMatch(/[.!?]"?$/);
    expect(p.content).toBe(normalize(p.content, prefs));
  }
});

it("exhausts a small pool before revisiting the least recent item", () => {
  const pool = passages.slice(0, 3);
  const [a, b, c] = pool.map(p => p.id);
  expect(randomPassage(pool, [a, b]).id).toBe(c);
  expect(randomPassage(pool, [c, a, b]).id).toBe(b);
  expect(randomPassage(pool.slice(0, 1), [a]).id).toBe(a);
});

it("keeps a restored bookmark independent as the live session crosses a paragraph twice", () => {
  const first = new PageSession(custom, prefs, 60);
  first.type("A", 0);
  first.type("!", 1);
  first.type("Enter", 2);
  const saved = first.snapshot(3);
  const next = PageSession.restore(custom, saved);
  next.type("Backspace", 10);
  expect(next.expected).toBe("Enter");
  next.type("Enter", 11);
  next.type("B", 12);
  expect(next.position).toBe(4);
  expect(saved.events).toHaveLength(3);
  expect(saved.deleted).toEqual([]);
  expect(PageSession.restore(custom, saved).position).toBe(3);
});

it("preserves the last word and selected punctuation across a large paste", () => {
  const raw = "“It's”\t—  one\r\n\r\n" + "two ".repeat(9996) + "z".repeat(600);
  const target = normalize(raw, prefs);
  expect(words(target)).toBe(10000);
  expect(target.startsWith("\"It's\" - one\n")).toBe(true);
  expect(target.endsWith("z".repeat(600))).toBe(true);
  expect(normalize(raw, { ...prefs, quotes: false, dashes: false, lines: false,
    spaces: false, whitespace: false })).toBe(raw.replaceAll("\r\n", "\n"));
});
