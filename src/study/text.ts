import type { EditorMode, Extraction, Format, StudyDocument } from "./model";
import { checkLength, StudyError } from "./validation";

export function counts(text: string) {
  let words = 0;
  const word = /\S+/gu;
  while (word.test(text)) words++;
  return { wordCount: words, characterCount: text.length };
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
          title: input.file.name,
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
