import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  memo,
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type CSSProperties,
} from "react";
import { Minus, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { Picker } from "./Controls";
import type { StudyBook } from "./book";

export function PagePicker({
  page,
  total,
  change,
}: {
  page: number;
  total: number;
  change: (i: number) => void;
}) {
  return (
    <div className="st-row">
      <button
        disabled={!page}
        aria-label="Previous reference page"
        onClick={() => change(page - 1)}
      >
        <ChevronLeft />
      </button>
      <Picker
        label="Reference page"
        index={page}
        change={change}
        options={Array.from(
          { length: total },
          (_, i) => "Page " + (i + 1) + " / " + total,
        )}
      />
      <button
        aria-label="Next reference page"
        disabled={page + 1 === total}
        onClick={() => change(page + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
}

function PdfPage({
  file,
  page,
  zoom,
  report,
}: {
  file: File;
  page: number;
  zoom: StudyBook["referenceZoom"];
  report: (percent: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, loaded] = useState<PDFDocumentProxy>();
  const [message, setMessage] = useState("Opening PDF…");
  useEffect(() => {
    const abort = new AbortController();
    const signal = abort.signal;
    async function open() {
      const { withPdf } = await import("./pdf");
      await withPdf(new Uint8Array(await file.arrayBuffer()), signal, (doc) => {
        loaded(doc);
        // Keep one worker alive across zoom and page changes, until close.
        return new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
      });
    }
    open().catch(() => {
      if (!signal.aborted) setMessage("Could not open this PDF.");
    });
    return () => abort.abort();
  }, [file]);
  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    let frame = 0;
    const el = canvas.current!;
    const box = el.parentElement!;
    let observer: ResizeObserver | undefined;
    async function draw(doc: PDFDocumentProxy) {
      const sheet = await doc.getPage(page + 1);
      if (cancelled) {
        sheet.cleanup();
        return;
      }
      // PDF user units are 1/72 inch. Keep layout and bitmap dimensions
      // separate so high-DPI rendering never changes the reading scale.
      const size = sheet.getViewport({ scale: 96 / 72 });
      let previous = 0;
      const fit = () => {
        if (cancelled || !box.clientWidth || !box.clientHeight) return;
        const width = (box.clientWidth - 4) / size.width;
        const scale =
          typeof zoom === "number"
            ? zoom / 100
            : zoom === "Fit Width"
              ? width
              : Math.min(width, (box.clientHeight - 4) / size.height, 1.5);
        if (scale <= 0 || previous === scale) return;
        previous = scale;
        report(Math.round(scale * 100));
        el.style.width = size.width * scale + "px";
        el.style.height = size.height * scale + "px";
        const view = sheet.getViewport({
          scale:
            (96 / 72) *
            Math.min(
              scale * Math.max(devicePixelRatio, 1),
              3500 / Math.max(size.width, size.height),
            ),
        });
        stop?.();
        el.width = Math.round(view.width);
        el.height = Math.round(view.height);
        const task = sheet.render({ canvas: el, viewport: view });
        stop = () => task.cancel();
        task.promise
          .then(() => {
            if (!cancelled) setMessage("");
          })
          .catch((error) => {
            if (!cancelled && error.name !== "RenderingCancelledException")
              setMessage("Could not display this PDF page.");
          })
          .finally(() => sheet.cleanup());
      };
      fit();
      observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(fit);
      });
      observer.observe(box);
    }
    draw(pdf).catch(() => {
      if (!cancelled) setMessage("Could not display this PDF page.");
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      stop?.();
      el.width = el.height = 0;
    };
  }, [pdf, page, zoom, report]);
  return (
    <>
      {message && <p role="status">{message}</p>}
      <canvas ref={canvas} aria-label={"Original PDF page " + (page + 1)} />
    </>
  );
}

export const Reference = memo(function Reference({
  book,
  editor = false,
  page,
  change,
}: {
  book: StudyBook;
  editor?: boolean;
  page: number;
  change: (i: number) => void;
}) {
  const [zoom, setZoom] = useState<StudyBook["referenceZoom"]>(
    book.doc.pages ? book.referenceZoom : 100,
  );
  const [fit, report] = useState(100);
  const percent = typeof zoom === "number" ? zoom : fit;
  const [full, expand] = useState(false);
  useEffect(() => {
    book.referenceZoom = zoom;
  }, [book, zoom]);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sheet.current) sheet.current.scrollTop = 0;
  }, [page]);
  return (
    <div
      className="st-reference"
      data-reading={full}
      onKeyDown={(e) => {
        if (e.key === "Escape" && full) {
          expand(false);
          e.stopPropagation();
        } else if (
          e.key !== "Escape" &&
          (e.target as HTMLElement).closest(
            "select,[role=listbox],[aria-expanded=true]",
          )
        )
          e.stopPropagation();
      }}
    >
      <div className="st-row">
        {editor ? (
          <strong>{book.doc.pages ? "PDF reference" : "Original text"}</strong>
        ) : book.doc.pages ? (
          <PagePicker
            page={page}
            total={book.original.length}
            change={change}
          />
        ) : (
          <span>Original text</span>
        )}
        {book.doc.pages && (
          <Picker
            label="Page scale"
            options={[
              "Fit Page",
              "Fit Width",
              "Actual Size",
              ...(typeof zoom === "number" && percent !== 100
                ? [percent + "%"]
                : []),
            ]}
            index={
              zoom === "Fit Page"
                ? 0
                : zoom === "Fit Width"
                  ? 1
                  : percent === 100
                    ? 2
                    : 3
            }
            change={(i) =>
              setZoom(
                i === 0
                  ? "Fit Page"
                  : i === 1
                    ? "Fit Width"
                    : i === 2
                      ? 100
                      : percent,
              )
            }
          />
        )}
        <div className="st-row">
          <button
            aria-label="Zoom out"
            disabled={percent <= 10}
            onClick={() => setZoom(Math.max(10, percent - 15))}
          >
            <Minus />
          </button>
          <output>{percent}%</output>
          <button
            aria-label="Zoom in"
            disabled={percent >= 400}
            onClick={() => setZoom(Math.min(400, percent + 15))}
          >
            <Plus />
          </button>
        </div>
        {!editor && (
          <button className="st-expand" onClick={() => expand(!full)}>
            {full ? "Restore" : "Expand"}
          </button>
        )}
      </div>
      <div className="st-sheet" ref={sheet} tabIndex={0}>
        {book.doc.pages && book.doc.originalFile ? (
          <PdfPage
            file={book.doc.originalFile}
            page={page}
            zoom={zoom}
            report={report}
          />
        ) : (
          <pre style={{ fontSize: percent + "%" }}>{book.original[page]}</pre>
        )}
      </div>
    </div>
  );
});
export function Split({
  left,
  children,
  book,
}: {
  left: ReactNode;
  children: ReactNode;
  book: StudyBook;
}) {
  const [width, setWidth] = useState(book.referenceWidth);
  useEffect(() => {
    book.referenceWidth = width;
  }, [book, width]);
  const box = useRef<HTMLDivElement>(null);
  return (
    <div
      className="st-split"
      ref={box}
      style={{ "--split": width + "%" } as CSSProperties}
    >
      {left}
      <div
        className="st-resize"
        role="separator"
        aria-label="Resize reference"
        tabIndex={0}
        aria-orientation="vertical"
        aria-valuenow={width}
        aria-valuemin={32}
        aria-valuemax={65}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const rect = box.current!.getBoundingClientRect();
          setWidth(
            Math.max(
              32,
              Math.min(
                65,
                Math.round((100 * (e.clientX - rect.left)) / rect.width),
              ),
            ),
          );
        }}
        onKeyDown={(e) => {
          if (e.key !== "Escape") e.stopPropagation();
          if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            setWidth(
              Math.min(
                65,
                Math.max(32, width + (e.key === "ArrowLeft" ? -2 : 2)),
              ),
            );
          }
        }}
      />
      {children}
    </div>
  );
}
