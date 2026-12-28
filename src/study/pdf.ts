import type { PDFDocumentProxy } from "pdfjs-dist";
import core from "pdfjs-dist/build/pdf.min.mjs?raw";
import PdfWorker from "./pdf.worker?worker&inline";
import type { StudyPage } from "./model";
import { StudyError, checkLength } from "./validation";

// The single-file build flattens normal dynamic imports. Keep PDF.js as
// inert source until needed, including when launched directly via file://.
function moduleUrl(source: string) {
  return URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
}

let library: Promise<typeof import("pdfjs-dist")> | undefined;
async function loadLibrary() {
  const url = moduleUrl(core);
  try {
    return await import(/* @vite-ignore */ url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function readPdf(bytes: Uint8Array, signal: AbortSignal) {
  return withPdf(bytes, signal, async (doc) => {
    const data = await readPages(doc, signal);
    const meta = await doc.getMetadata().catch(() => undefined);
    const title = (meta?.info as { Title?: unknown } | undefined)?.Title;
    return typeof title === "string" ? { ...data, metadataTitle: title } : data;
  });
}

export async function withPdf<T>(
  bytes: Uint8Array,
  signal: AbortSignal,
  use: (doc: PDFDocumentProxy) => Promise<T>,
) {
  const pdf = await (library ??= loadLibrary());
  signal.throwIfAborted();
  // Vite bundles a classic inline worker for file://, where Chrome blocks
  // module workers, and uses the development server's module worker in dev.
  const port = new PdfWorker();
  let bridge: InstanceType<typeof pdf.PDFWorker> | undefined;
  try {
    bridge = pdf.PDFWorker.create({ port });
    const task = pdf.getDocument({
      data: bytes,
      worker: bridge,
      verbosity: 0,
      useWorkerFetch: false,
      useWasm: false,
      stopAtErrors: true,
    });
    const stopped = new Promise<never>((_, reject) => {
      port.onerror = () =>
        reject(new StudyError("Could not open the PDF reader."));
      signal.onabort = () => reject(signal.reason);
    });
    try {
      const doc = await Promise.race([task.promise, stopped]);
      return await Promise.race([use(doc), stopped]);
    } catch (error) {
      if (error instanceof pdf.PasswordException)
        throw new StudyError(
          "Password-protected PDFs are not supported. Choose an unlocked copy.",
        );
      throw error;
    } finally {
      signal.onabort = null;
      void task.destroy().catch(() => {});
    }
  } finally {
    bridge?.destroy();
    port.terminate();
  }
}

export async function readPages(doc: PDFDocumentProxy, signal: AbortSignal) {
  if (doc.numPages > 500)
    throw new StudyError("Choose a PDF with 500 pages or fewer.");
  const pages: StudyPage[] = [];
  let offset = 0;
  for (let number = 1; number <= doc.numPages; number++) {
    signal.throwIfAborted();
    const page = await doc.getPage(number);
    const { items } = await page.getTextContent();
    let text = "";
    for (const item of items) {
      if (!("str" in item)) continue;
      text += item.str;
      if (item.hasEOL) text += "\n";
      checkLength(offset + text.length);
    }
    page.cleanup();
    const end = offset + text.length;
    pages.push({ number, start: offset, end, text });
    offset = end + 2;
  }
  return { pages, originalText: pages.map((page) => page.text).join("\n\n") };
}
