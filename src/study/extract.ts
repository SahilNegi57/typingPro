import { prepare, decode } from "./text";
import { StudyError, validate } from "./validation";
import type { Extraction } from "./model";

export async function extract(file: File, signal: AbortSignal) {
  const format = validate(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  let data: Extraction;
  if (format === "pdf") {
    if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-"))
      throw new StudyError("This is not a valid PDF.");
    const { readPdf } = await import("./pdf");
    data = await readPdf(bytes, signal);
  } else if (format === "docx") {
    const { docxText } = await import("./docx");
    signal.throwIfAborted();
    data = { originalText: docxText(bytes) };
  } else {
    data = { originalText: decode(bytes) };
  }
  signal.throwIfAborted();
  if (!data.originalText.trim())
    throw new StudyError(
      format === "pdf"
        ? "This PDF contains no selectable text. Scanned PDFs are not supported yet."
        : "This document contains no text.",
    );
  return prepare(data, { file, format });
}
