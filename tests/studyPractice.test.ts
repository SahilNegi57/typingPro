import { differences } from "../src/study/Compare";
import { it, expect, vi, beforeAll, afterAll } from "vitest";
import { cleaning, cleanPages } from "../src/study/clean";
import { sections, target, printable } from "../src/study/target";
import { prepare } from "../src/study/text";
import { StudyBook, totals } from "../src/study/book";
import { lines } from "../src/study/StudyPassage";

function book(...pages: string[]) {
  let offset = 0;
  return new StudyBook(
    prepare(
      {
        originalText: pages.join("\n\n"),
        pages:
          pages.length === 1
            ? undefined
            : pages.map((text, i) => {
                const start = offset,
                  end = start + text.length;
                offset = end + 2;
                return { number: i + 1, text, start, end };
              }),
      },
      { mode: "Write Notes", title: "Notes" },
    ),
  );
}
let time = 0;
function type(b: StudyBook, text: string) {
  for (const c of text) b.press(c, (time += 100));
}
beforeAll(() => vi.stubGlobal("fetch", async () => new Response()));
afterAll(() => vi.unstubAllGlobals());

it("cleans only repeated PDF edges and page markers while preserving technical content", () => {
  const body =
    "1. Newton's law\n\nF = ma; E = mc².\nWe do not change a\nhyphenated-word or Dr. Smith.";
  const original = [1, 2, 3].map(
    (n) => "Biology notes\n" + body + "\nPage " + n,
  );
  const clean = cleanPages(original, cleaning, true);
  expect(clean[0]).toBe(
    "1. Newton's law\n\nF = ma; E = mc².\nWe do not change a hyphenated-word or Dr. Smith.",
  );
  expect(clean).toEqual(cleanPages(original, cleaning, true));
  expect(cleanPages(["123\n\n1. Paragraph 2"], cleaning, true)[0]).toContain(
    "123",
  );
  expect(
    cleanPages(
      Array(4).fill("Same sentence.\nBody\nRepeated sentence."),
      cleaning,
      true,
    )[1],
  ).toContain("Repeated sentence.");
  expect(
    cleanPages(["https://example.org 42"], {
      ...cleaning,
      urls: true,
      numbers: true,
    }),
  ).toEqual([""]);
});
it("preserves original, keeps edits per version and resets reversibly", () => {
  const b = book("Old   note.");
  b.edit(["New note."]);
  b.setVersion("Original");
  expect(b.pages[0]).toBe("Old   note.");
  b.setVersion("Cleaned");
  expect(b.pages[0]).toBe("New note.");
  b.clean({ ...cleaning, lower: true });
  expect(b.pages[0]).toBe("old note.");
  b.reset();
  expect(b.pages[0]).toBe(b.doc.originalText);
});
it.each([1, 7, 100, 250, 500, 1000, 5000])(
  "partitions 30,001 words deterministically at %i",
  (size) => {
    const text = Array.from({ length: 30001 }, (_, i) => "w" + i).join(" ");
    const t = target([text]);
    const parts = sections(t, "Session-wise", size, 0, 0);
    expect(
      parts.map((p) => t.chars.slice(p.start, p.end).join("")).join(" "),
    ).toBe(text);
    expect(parts.every((p) => p.words > 0 && p.words <= size)).toBe(true);
    expect(sections(t, "Session-wise", size, 0, 0)).toEqual(parts);
    expect(sections(t, "Continuous", size, 0, 0)[0].words).toBe(30001);
  },
);
it("prefers paragraphs then sentences and balances a short tail", () => {
  const t = target([
    "one two three four five six seven eight\n\nnine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
  ]);
  expect(sections(t, "Session-wise", 10, 0, 0)[0].words).toBe(8);
  expect(
    sections(target(["word ".repeat(101)]), "Session-wise", 100, 0, 0).map(
      (p) => p.words,
    ),
  ).toEqual([51, 50]);
  expect(
    sections(target(["a b c. d e f g h"]), "Session-wise", 4, 0, 0)[0].words,
  ).toBe(3);
  expect(() => sections(t, "Session-wise", 0, 0, 0)).toThrow();
});
it("normalizes keyboard input and wraps a long word without losing Unicode positions", () => {
  expect(printable("“cafe\u0301”\u200b—x")).toBe('"café"-x');
  const b = book("é🙂\t word\n\n“Hi”");
  b.start();
  expect(b.run!.chars.join("")).toBe('é🙂 word "Hi"');
  expect(lines(b.run!.chars, 3)).toEqual([0, 3, 6, 8, 11]);
  type(b, 'é🙂 word "Hi"');
  expect(b.complete).toBe(true);
});
it("tracks normal mistakes and corrections, strict rejects, relaxed case and punctuation", () => {
  const b = book("Cat!");
  b.start();
  type(b, "x");
  expect(b.done).toBe(1);
  b.press("Backspace", time);
  expect(b.done).toBe(0);
  b.update({ ...b.options, behavior: "Strict" });
  type(b, "x");
  expect(b.done).toBe(0);
  expect(b.run!.errors).toBe(2);
  b.update({
    ...b.options,
    behavior: "Relaxed",
    ignoreCase: true,
    ignorePunctuation: true,
  });
  b.start();
  type(b, "c,aT");
  expect(b.complete).toBe(true);
  expect(b.records.at(-1)!.errors).toBe(0);
});
it("uses active time, weighted accuracy, unique coverage and separate revisions", () => {
  const b = book("abcd");
  b.start();
  b.press("x", 100);
  b.run!.pause(200);
  b.press("b", 300);
  expect(b.cursor).toBe(1);
  b.run!.resume(1200);
  b.press("b", 1300);
  b.press("c", 1400);
  b.press("d", 1500);
  expect(b.records[0].elapsed).toBe(400);
  b.start(0, true);
  type(b, "abcd");
  expect(b.done).toBe(4);
  expect(totals(b.records)).toMatchObject({
    hits: 8,
    errors: 1,
    correct: 7,
    accuracy: 87.5,
    completed: 2,
  });
});
it("retains holes, resumes positions across modes and excludes blank pages", () => {
  const b = book("aa bb", "", "cc dd", "ee ff");
  b.configure("Session-wise", 2);
  b.start();
  type(b, "a");
  b.start(2);
  type(b, "ee ff");
  expect(b.done).toBe(5);
  expect(b.complete).toBe(false);
  b.configure("Continuous", 100);
  b.start();
  expect(b.cursor).toBe(1);
  b.configure("Page-wise");
  expect(b.parts.map((p) => p.page)).toEqual([0, 2, 3]);
  b.start();
  type(b, "a bb");
  expect(b.done).toBe(8);
  b.start(1);
  type(b, "cc dd");
  expect(b.percent).toBe(100);
  expect(b.wordsDone).toBe(6);
  b.configure("Session-wise", 3);
  expect(b.percent).toBe(100);
});
it("maps edits and appends conservatively and limits a selection to whole words", () => {
  const b = book("aa bb cc");
  b.start();
  type(b, "aa bb cc");
  b.edit(["aa bb cc dd"]);
  expect(b.done).toBe(6);
  expect(b.percent).toBe(75);
  b.edit(["aa zz cc dd"]);
  expect(b.done).toBe(4);
  b.selection = { page: 0, from: 4, to: 7 };
  b.configure("Continuous");
  b.start();
  expect(b.run!.chars.join("")).toBe("zz cc");
  b.edit(["unrelated text"]);
  expect(b.done).toBe(0);
});

it("preserves exact word coverage across lengths, revisions, versions and reconfiguration", () => {
  const b = book("x y muchlonger abc def");
  b.configure("Session-wise", 2);
  b.start();
  type(b, "x y");
  expect(b.percent).toBe(40);
  b.configure("Continuous");
  expect(b.percent).toBe(40);
  b.configure("Session-wise", 1);
  b.start(0);
  type(b, "x");
  expect(b.percent).toBe(40);
  b.edit(["x y muchlonger changed def"]);
  b.start(3);
  type(b, "changed");
  expect(b.percent).toBe(60);
  b.setVersion("Original");
  expect(b.percent).toBe(40);
  b.setVersion("Cleaned");
  expect(b.percent).toBe(60);
  b.again();
  expect(b.percent).toBe(0);
});

it("does not average attempt rates or include paused time", () => {
  const a = {
    label: "a",
    words: 1,
    hits: 10,
    correct: 10,
    errors: 0,
    elapsed: 1000,
    complete: true,
  };
  const b = { ...a, hits: 90, correct: 80, errors: 10, elapsed: 19000 };
  expect(totals([a, b])).toMatchObject({
    accuracy: 90,
    wpm: 54,
    elapsed: 20000,
  });
});

it("maps PDF artifacts to visible keys while retaining source text, page offsets and typed coverage", () => {
  const raw = "• “Café”\u00a0— it’s…\u200d\u2060\u00ad\n/!?%@#&()+=:; 42 © β";
  const b = book(raw, "Next page");
  b.setVersion("Original");
  const expected = '- "Café" - it\'s... /!?%@#&()+=:; 42 © β';
  b.configure("Page-wise");
  b.start();
  expect(b.run!.chars.join("")).toBe(expected);
  type(b, expected.slice(0, 9));
  const progress = b.done;
  b.setVersion("Cleaned");
  b.start();
  expect(b.done).toBe(progress);
  expect(b.run!.expected).toBe(expected[9]);
  type(b, expected.slice(9));
  expect(b.records[0]).toMatchObject({ errors: 0, complete: false, hits: 9 });
  expect(b.records[1]).toMatchObject({ errors: 0, complete: true });
  expect(b.original[0]).toBe(raw);
  expect(b.original[1]).toBe("Next page");
});

it("keeps the first repeated heading, optional copyright and separate table lines", () => {
  const pages = ["A", "B", "C"].map(
    (x) =>
      "CAMPUS HIRING\nCAMPUS HIRING\n" +
      x +
      " = 42\ncell one    cell two\nother data\n© 2027",
  );
  const smart = cleanPages(pages, cleaning, true);
  expect(smart.join(" ").match(/CAMPUS HIRING/g)).toHaveLength(1);
  expect(smart[0]).toContain("cell one cell two\nother data");
  expect(
    cleanPages(["© 2027\nx = 42"], { ...cleaning, copyright: true }),
  ).toEqual(["x = 42"]);
  expect(cleanPages(["© 2027\nx = 42"])).toEqual(["© 2027\nx = 42"]);
  expect(
    cleanPages(
      ["Body\nCampus Hiring 2027", "Campus Hiring 2027\nMore"],
      cleaning,
      true,
    )[1],
  ).toBe("More");
});

it("uses meaningful metadata or a first heading for generated names and retains the filename", () => {
  const name = "9318ca2c-124d-4900-bb0a-250dbc4b791d.pdf";
  const file = { name, size: 123 } as File;
  const originalText = "Campus Hiring 2027\nPage text";
  const doc = prepare({ originalText }, { file, format: "pdf" });
  expect(doc).toMatchObject({
    filename: name,
    title: "Campus Hiring 2027",
    originalText,
  });
  expect(
    prepare(
      { originalText, metadataTitle: "Career fair" },
      { file, format: "pdf" },
    ).title,
  ).toBe("Career fair");
});

it("counts on-demand replacements, case, whitespace and deletions without losing either version", () => {
  const a = "Campus hiring 2027",
    b = "campus hiring";
  const diff = differences(a, b);
  expect(diff).toMatchObject({ added: 1, removed: 3 });
  expect(diff.left.map((x) => x.text).join("")).toBe(a);
  expect(diff.right.map((x) => x.text).join("")).toBe(b);
  expect(diff.left.filter((x) => x.changed).map((x) => x.text)).toEqual([
    "Campus",
    " 2027",
  ]);
  const long = "word ".repeat(2000);
  expect(differences("A " + long + "x", "B " + long + "y")).toMatchObject({
    added: 2,
    removed: 2,
  });
});

it.each(["Continuous", "Session-wise", "Page-wise"] as const)(
  "resumes %s on valid keys with active-time scoring",
  (mode) => {
    const b = book("a !z2", "more");
    b.configure(mode);
    b.start();
    const r = b.run!;
    b.press("a", 100, true);
    r.pause(500);
    b.update({ ...b.options, backspace: false });
    expect(b.press("Backspace", 1000, true)).toBeUndefined();
    expect(r.paused).toBe(true);
    b.press(" ", 10000, true);
    r.pause(10200);
    b.press("!", 50000, true);
    r.pause(50100);
    b.update({ ...b.options, behavior: "Strict" });
    expect(b.press("x", 90000, true)?.ok).toBe(false);
    expect(r.paused).toBe(false);
    expect(r.expected).toBe("z");
    expect(r.stats(90000)).toMatchObject({
      elapsed: 700,
      errors: 1,
      accuracy: 75,
    });
    expect(r.events.map((v) => v.ms)).toEqual([0, 400, 600, 700]);
  },
);
