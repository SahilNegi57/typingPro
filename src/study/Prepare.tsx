import { useMemo, useState } from "react";
import {
  FileText,
  Ellipsis,
  Pencil,
  X,
  ArrowRight,
  Settings,
} from "lucide-react";
import type { StudyBook } from "./book";
import type { Mode } from "./target";
import { StudySettings, PageRange } from "./Settings";
import { cleaning, type Cleaning } from "./clean";
import { Picker } from "./Controls";

export function Prepare({
  book: b,
  wpm,
  refresh,
  edit,
  start,
  browse,
  back,
  remove,
  restore,
}: {
  book: StudyBook;
  wpm: number;
  refresh: () => void;
  edit: () => void;
  start: () => void;
  browse: () => void;
  back: () => void;
  remove: () => void;
  restore?: () => void;
}) {
  const [settings, open] = useState("");
  const [range, showRange] = useState(false);
  const lengths = ["100", "250", "500", "1000", "Custom"];
  const limited =
    !!b.selection || b.first > 0 || b.last < b.original.length - 1;
  const [rename, setRename] = useState(false);
  const [full, expand] = useState(false);
  const [custom, customize] = useState(
    ![100, 250, 500, 1000].includes(b.length),
  );
  const [amount, setAmount] = useState(String(b.length));
  const [name, setName] = useState(b.doc.title);
  const source = useMemo(() => b.pages.join("\n\n"), [b.pages]);
  const title = b.doc.title;
  const customized = (Object.keys(cleaning) as (keyof Cleaning)[]).some(
    (k) => b.rules[k] !== cleaning[k],
  );
  const modes: Mode[] = b.doc.pages
    ? ["Continuous", "Page-wise", "Session-wise"]
    : ["Continuous", "Session-wise"];
  const words = useMemo(
    () => b.parts.reduce((n, p) => n + p.words, 0),
    [b.parts],
  );
  const estimate = (n: number) =>
    Math.max(1, Math.ceil(n / (wpm || 40))) + " min";
  const invalid =
    b.mode === "Session-wise" &&
    custom &&
    (!Number.isInteger(+amount) || +amount < 1 || +amount > 5000);
  function length(value: string) {
    setAmount(value);
    if (Number.isInteger(+value) && +value >= 1 && +value <= 5000) {
      b.configure(b.mode, +value);
      refresh();
    }
  }
  const current = b.current;
  const preview = useMemo(
    () =>
      b.selection && current
        ? b.pages[b.selection.page].slice(
            b.data.tokens.find((t) => t.start === b.parts[0].start)?.from,
            b.data.tokens.find((t) => t.end === b.parts.at(-1)?.end)?.to,
          )
        : b.first === 0 && b.last === b.pages.length - 1
          ? source
          : b.pages.slice(b.first, b.last + 1).join("\n\n"),
    [b.parts, source],
  );
  function beginRename() {
    setName(title);
    setRename(true);
  }
  return (
    <>
      <div className="st-title">
        <FileText />
        {rename ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) {
                b.doc.title = name.trim();
                b.doc.modifiedAt = Date.now();
                setRename(false);
                refresh();
              }
            }}
          >
            <input
              aria-label="Document title"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Escape") setRename(false);
              }}
            />
            <button>Save</button>
            <button type="button" onClick={() => setRename(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <>
            <h1 title={b.doc.filename ? title + " · " + b.doc.filename : title}>
              {title}
            </h1>
            <button aria-label="Rename" title="Rename" onClick={beginRename}>
              <Pencil />
            </button>
            <details className="st-more">
              <summary aria-label="More document actions">
                <Ellipsis />
              </summary>
              <div>
                {b.doc.filename && <small>{b.doc.filename}</small>}
                <button
                  onClick={(e) => {
                    e.currentTarget.closest("details")!.open = false;
                    open("Cleaning");
                  }}
                >
                  Customize Cleaning
                </button>
                <button
                  onClick={() => {
                    if (
                      (Object.keys(b.edits).length || b.done) &&
                      !confirm(
                        "Reset both versions and remove edits? Only matching progress will carry over.",
                      )
                    )
                      return;
                    b.reset();
                    refresh();
                  }}
                >
                  Reset to Original
                </button>
                <button onClick={browse}>Replace Document</button>
                <button
                  onClick={(e) => {
                    e.currentTarget.closest("details")!.open = false;
                    expand(!full);
                  }}
                >
                  {full ? "Short preview" : "Inspect text"}
                </button>
                {restore && <button onClick={restore}>Switch document</button>}
                <button onClick={remove}>Remove</button>
              </div>
            </details>
            <button
              title="Back to input"
              aria-label="Back to input"
              onClick={back}
            >
              <X />
              <span className="st-sr">Back to input</span>
            </button>
          </>
        )}
      </div>
      <div className="st-meta" title={"Estimated at " + (wpm || 40) + " WPM"}>
        {b.doc.format.toUpperCase()}{" "}
        {b.doc.pages &&
          "· " +
            b.original.length +
            (b.original.length === 1 ? " page" : " pages")}{" "}
        · {words.toLocaleString()} {words === 1 ? "word" : "words"} · ~
        {estimate(words)} {b.done > 0 && " · " + b.percent + "% complete"}
      </div>
      <div className="st-row st-config">
        <span>Text version</span>
        {(["Original", "Cleaned"] as const).map((v) => (
          <button
            key={v}
            aria-pressed={b.version === v}
            onClick={() => {
              b.setVersion(v);
              refresh();
            }}
          >
            {v}
            {b.edits[v]
              ? " · edited"
              : v === "Cleaned" && customized
                ? " · custom"
                : ""}
          </button>
        ))}
      </div>
      <div className="st-row st-config">
        <span>Practice mode</span>
        {modes.map((m) => (
          <button
            key={m}
            aria-pressed={b.mode === m}
            onClick={() => {
              if (b.mode !== m) b.configure(m);
              refresh();
            }}
          >
            {m}
          </button>
        ))}
      </div>
      {b.mode === "Session-wise" && (
        <div className="st-row st-config">
          <span>Session length</span>
          <Picker
            label="Session length"
            options={lengths.map((v) => (v === "Custom" ? v : v + " words"))}
            values={lengths}
            index={custom ? 4 : lengths.indexOf(String(b.length))}
            change={(i) => {
              customize(i === 4);
              if (i !== 4) length(lengths[i]);
            }}
          />
          {custom && (
            <input
              aria-label="Custom words"
              type="number"
              min={1}
              max={5000}
              value={amount}
              onChange={(e) => length(e.target.value)}
            />
          )}
        </div>
      )}
      {b.doc.pages && (
        <div className="st-row st-config">
          {b.mode === "Page-wise" || limited || range ? (
            <PageRange
              book={b}
              change={(first, last) => {
                b.selection = undefined;
                b.configure(b.mode, b.length, first, last);
                refresh();
              }}
            />
          ) : (
            <button onClick={() => showRange(true)}>Choose page range</button>
          )}
          {limited && (
            <button
              onClick={() => {
                b.all();
                showRange(false);
                refresh();
              }}
            >
              Use whole document
            </button>
          )}
          {range && !limited && b.mode !== "Page-wise" && (
            <button onClick={() => showRange(false)}>All pages</button>
          )}
        </div>
      )}
      <pre tabIndex={0} data-full={full} aria-label="Document preview">
        {full || preview.length <= 450 ? preview : preview.slice(0, 450) + "…"}
      </pre>
      {invalid ? (
        <span role="alert">Choose 1–5,000 whole words.</span>
      ) : !current ? (
        <span role="alert">
          No text to practise. Change the selection or cleaning options.
        </span>
      ) : (
        <small>
          {b.label()} · {current.words} {current.words === 1 ? "word" : "words"}{" "}
          · ~{estimate(current.words)}
        </small>
      )}
      <div className="study-actions">
        <button aria-label="Study settings" onClick={() => open("General")}>
          <Settings />
          Settings
        </button>
        <button onClick={edit}>Preview &amp; Edit</button>
        <button
          className="study-primary"
          disabled={!current || invalid}
          onClick={start}
        >
          {b.run ? "Resume typing" : "Start Typing"} <ArrowRight />
        </button>
      </div>
      {settings && (
        <StudySettings
          book={b}
          refresh={refresh}
          initial={settings}
          close={() => open("")}
        />
      )}
    </>
  );
}
