import { expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { extract } from "../src/study/extract";
import { readPages } from "../src/study/pdf";
import { counts } from "../src/study/text";
import { validate } from "../src/study/validation";
import { pdf } from "./studyFixtures.js";

const signal = new AbortController().signal;

it.each(["PDF", "docx", "txt", "md"])("recognizes %s", (ext) => {
  expect(validate(new File(["x"], "notes." + ext))).toBe(ext.toLowerCase());
});

it("rejects unsupported, missing, empty and oversized files", () => {
  for (const name of ["notes", "txt", "notes.pdf.exe", "image.png"])
    expect(() => validate(new File(["x"], name))).toThrow(/Choose/);
  expect(() => validate(new File([], "empty.txt"))).toThrow(/empty/);
  expect(() =>
    validate({ name: "large.pdf", size: 21 * 1024 ** 2 } as File),
  ).toThrow(/20 MB/);
});

it("preserves Markdown source and text line endings, strips BOMs and retains the file", async () => {
  const source = "# Heading\r\n\r\n*one* two\n<script>alert(1)</script>";
  const file = new File(["\ufeff" + source], "notes.md");
  const doc = await extract(file, signal);
  expect(doc.originalText).toBe(source);
  expect(doc.originalFile).toBe(file);
  expect(doc.pageCount).toBeUndefined();
  expect(doc.pages).toBeUndefined();
  expect(doc.fileSize).toBe(file.size);
  const txt = new File(
    [new Uint8Array([255, 254, 65, 0, 10, 0, 66, 0])],
    "bom.txt",
  );
  expect((await extract(txt, signal)).originalText).toBe("A\nB");
});

it("counts whitespace-separated words and UTF-16 positions", () => {
  expect(counts("a  b\n😊")).toEqual({ wordCount: 3, characterCount: 7 });
  expect(counts("  \n").wordCount).toBe(0);
});

it.each([
  ["bad.pdf", "bad"],
  ["bad.docx", "PKbad"],
  ["bad.txt", "ab\0"],
  ["empty.md", " \t\n"],
])("rejects unreadable input %s", async (name, text) => {
  await expect(extract(new File([text], name), signal)).rejects.toThrow();
});

it("extracts genuine PDF pages with exact exclusive offsets", async () => {
  const task = getDocument({ data: pdf(), verbosity: 0, useSystemFonts: true });
  try {
    const result = await readPages(await task.promise, signal);
    expect(result.originalText).toBe("First page\n\nSecond page");
    expect(result.pages).toEqual([
      { number: 1, start: 0, end: 10, text: "First page" },
      { number: 2, start: 12, end: 23, text: "Second page" },
    ]);
  } finally {
    await task.destroy();
  }
});
