import type { Format } from "./model";

export const accept = ".pdf,.docx,.txt,.md";
export const maxLength = 2_000_000;
export class StudyError extends Error {}

export function validate(file: File): Format {
  const ext = /\.(pdf|docx|txt|md)$/i.exec(file.name)?.[1].toLowerCase();
  if (!ext)
    throw new StudyError("Choose a PDF, DOCX, TXT or Markdown (.md) file.");
  if (!file.size) throw new StudyError("This file is empty.");
  if (file.size > 20 * 1024 ** 2)
    throw new StudyError("Choose a file no larger than 20 MB.");
  return ext as Format;
}

export function checkLength(length: number) {
  if (length > maxLength)
    throw new StudyError(
      "Use a shorter document (up to 2 million characters).",
    );
}
