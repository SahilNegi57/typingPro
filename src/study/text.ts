import type { EditorMode, Extraction, Format, StudyDocument } from "./model";
import { checkLength, StudyError } from "./validation";

export function counts(text: string) {
  let words = 0;
  const word = /\S+/gu;
  while (word.test(text)) words++;
  return { wordCount: words, characterCount: text.length };
}

function displayTitle(name: string, data: Extraction) {
  const generated = (s: string) =>
    /^(?:[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}|[a-f\d]{16,}|\d{10,}|(?:scan|download|document)[-_ ]?\d{6,})(?:\.\w+)?$/i.test(
      s,
    );
  if (!generated(name)) return name;
  const first = data.originalText
    .trimStart()
    .slice(0, 160)
    .split(/[\r\n]/, 1)[0]
    .replace(/^#+\s*/, "");
  for (const raw of [data.metadataTitle, first]) {
    const value = raw?.trim().replace(/\s+/g, " ");
    if (
      value &&
      value.length <= 95 &&
      !generated(value) &&
      /\p{L}{2}/u.test(value) &&
      !/^(?:untitled|document\d*|microsoft word|https?:|copyright|©)|[.!?;]$/i.test(
        value,
      ) &&
      value.split(" ").length <= 12
    )
      return value;
  }
  return "Untitled document";
}

export function prepare(
  data: Extraction,
  input: { file: File; format: Format } | { mode: EditorMode; title: string },
): StudyDocument {
  checkLength(data.originalText.length);
  if (!data.originalText.trim())
    throw new StudyError("Add some text to continue.");
  const now = Date.now();
  return {
    ...data,
    ...counts(data.originalText),
    id: crypto.randomUUID(),
    createdAt: now,
    modifiedAt: now,
    pageCount: data.pages?.length,
    ...("file" in input
      ? {
          source: "file" as const,
          format: input.format,
          title: displayTitle(input.file.name, data),
          originalFile: input.file,
          filename: input.file.name,
          fileSize: input.file.size,
        }
      : {
          source: input.mode,
          format: "txt" as const,
          title:
            input.title.trim() ||
            (input.mode === "Paste Text" ? "Pasted text" : "Untitled notes"),
        }),
  };
}

export function decode(bytes: Uint8Array) {
  const encoding =
    bytes[0] === 255 && bytes[1] === 254
      ? "utf-16le"
      : bytes[0] === 254 && bytes[1] === 255
        ? "utf-16be"
        : "utf-8";
  const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  if (/[\x00-\x08\x0e-\x1f]/.test(text) || text.startsWith("%PDF-"))
    throw new StudyError("This file does not appear to be plain text.");
  return text;
}
