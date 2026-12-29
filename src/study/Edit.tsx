import { useState, useRef, useEffect, useMemo } from "react";
import { Reference, PagePicker, Split } from "./Reference";
import { StudyBook } from "./book";
import { counts } from "./text";
import { maxLength } from "./validation";
import { PageRange } from "./Settings";
import { Compare } from "./Compare";
import { Ellipsis } from "lucide-react";
export function Edit({
  book,
  close,
  copy,
}: {
  book: StudyBook;
  close: () => void;
  copy: (pages: string[]) => void;
}) {
  const [pages, update] = useState(() => book.pages.slice());
  const [page, go] = useState(book.first);
  const [limits, setLimits] = useState<[number, number]>([
    book.first,
    book.last,
  ]);
  const [reference, show] = useState(
    !!book.doc.pages && window.innerWidth >= 760,
  );
  const [expanded, expand] = useState(false);
  const [compare, setCompare] = useState(false);
  const [range, select] = useState<[number, number]>();
  const positions = useRef(new Map<number, number>());
  const input = useRef<HTMLTextAreaElement>(null);
  const dirty = pages.some((v, i) => v !== book.pages[i]);
  const [total, setTotal] = useState(() =>
    pages.reduce((sum, text) => sum + counts(text).wordCount, 0),
  );
  const stats = useMemo(() => counts(pages[page]), [pages, page]);
  const valid =
    pages.some((p) => p.trim()) &&
    pages.reduce((n, p) => n + p.length, 0) <= maxLength;
  function change(i: number) {
    go(i);
    select(undefined);
  }
  useEffect(() => {
    if (input.current)
      input.current.scrollTop = positions.current.get(page) ?? 0;
  }, [page, reference, compare]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function save(part = false) {
    if (dirty) {
      if (
        book.done &&
        !confirm(
          "Save edits? Changed text will need practice again. Choose Cancel to keep editing or save a separate copy.",
        )
      )
        return;
      book.edit(pages);
    }
    if (part && range) {
      // Textareas expose LF positions even for unedited CRLF source.
      function sourcePosition(offset: number) {
        const raw = pages[page];
        if (!raw.includes("\r\n")) return offset;
        let pos = 0;
        while (offset-- > 0) {
          if (raw[pos] === "\r" && raw[pos + 1] === "\n") pos++;
          pos++;
        }
        return pos;
      }
      book.selection = {
        page,
        from: sourcePosition(range[0]),
        to: sourcePosition(range[1]),
      };
      book.configure(book.mode, book.length, page, page);
    } else if (limits[0] !== book.first || limits[1] !== book.last) {
      book.selection = undefined;
      book.configure(book.mode, book.length, ...limits);
    }
    close();
  }
  function replace(value: string) {
    const next = pages.slice();
    setTotal(total - stats.wordCount + counts(value).wordCount);
    next[page] = value;
    update(next);
    select(undefined);
  }
  const editor = (
    <div className="st-editor">
      <strong>Editable text · Page {page + 1}</strong>
      <textarea
        ref={input}
        key={page}
        spellCheck={false}
        value={pages[page]}
        aria-label="Editable text"
        onSelect={(e) => {
          const { selectionStart: a, selectionEnd: b, value } = e.currentTarget;
          select(value.slice(a, b).trim() ? [a, b] : undefined);
        }}
        onScroll={(e) => positions.current.set(page, e.currentTarget.scrollTop)}
        onChange={(e) => replace(e.target.value)}
      />
      <div className="st-row">
        <small>
          {stats.wordCount} words · {stats.characterCount} characters on page ·{" "}
          {total.toLocaleString()} words total
        </small>
        {range && (
          <button disabled={!valid} onClick={() => save(true)}>
            Practise selection
          </button>
        )}
      </div>
    </div>
  );
  return (
    <div className="st-stack st-edit-layout" data-expanded={expanded}>
      <div className="st-row">
        <h1 title={book.doc.title}>Preview &amp; Edit · {book.doc.title}</h1>
        <button aria-pressed={expanded} onClick={() => expand(!expanded)}>
          {expanded ? "Restore" : "Expand"}
        </button>
      </div>
      <div className="st-row">
        {book.doc.pages && (
          <PagePicker page={page} total={pages.length} change={change} />
        )}
        <PageRange
          book={book}
          first={limits[0]}
          last={limits[1]}
          change={(a, b) => setLimits([a, b])}
        />
        <button
          aria-pressed={reference && !compare}
          onClick={() => {
            show(compare || !reference);
            setCompare(false);
          }}
        >
          {reference && !compare ? "Hide reference" : "Show reference"}
        </button>
        <button aria-pressed={compare} onClick={() => setCompare(!compare)}>
          {compare ? "Back to editing" : "Preview Changes"}
        </button>
      </div>
      {compare ? (
        <Compare original={book.original[page]} modified={pages[page]} />
      ) : reference ? (
        <Split
          book={book}
          left={<Reference book={book} page={page} change={change} editor />}
        >
          {editor}
        </Split>
      ) : (
        editor
      )}
      {!valid && (
        <div role="alert">
          Enter text within the two million character limit.
        </div>
      )}
      <div className="st-row">
        <button
          onClick={() => {
            if (!dirty || confirm("Discard unsaved edits?")) close();
          }}
        >
          Cancel
        </button>
        <details className="st-more">
          <summary
            aria-label="More editing actions"
            title="More editing actions"
          >
            <Ellipsis />
          </summary>
          <div>
            <button
              onClick={(e) => {
                e.currentTarget.closest("details")!.open = false;
                if (
                  !dirty ||
                  confirm("Replace edits on this page with original text?")
                )
                  replace(book.original[page]);
              }}
            >
              Reset to Original
            </button>
            <button disabled={!valid} onClick={() => copy(pages)}>
              Save as new
            </button>
          </div>
        </details>
        <button
          className="study-primary"
          disabled={!valid}
          onClick={() => save()}
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}
