import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X, Shuffle, Pencil, Trash2, Star } from "lucide-react";
import {
  categories,
  levels,
  filter,
  words,
  estimate,
  normalize,
  randomPassage,
  readingDefaults,
  editReading,
  selectPreset,
  type Passage,
  type Reading,
} from "./model";
import { fonts } from "./Reader";
import { uid, type Limit } from "./engine";
import { customSeconds } from "../PracticeOptions";
import { duration } from "../session";
import type { Shelf } from "./storage";

export function Dialog({
  title,
  open = true,
  close,
  children,
}: {
  title: string;
  open?: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    if (!open) return;
    if (el.showModal) el.showModal();
    else el.setAttribute("open", "");
    return () => {
      if (el.close) el.close();
      else el.removeAttribute("open");
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="pg-dialog"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="pg-head">
        <h2>{title}</h2>
        <button aria-label="Close" title="Close (Esc)" onClick={close}>
          <X />
        </button>
      </div>
      <div className="pg-body">{children}</div>
    </dialog>
  );
}
export function Library({
  list,
  shelf,
  prefs,
  favourite,
  select,
  edit,
  remove,
}: {
  list: Passage[];
  shelf: Shelf;
  prefs: Reading;
  favourite: (id: string) => void;
  select: (p: Passage, resume: boolean) => void;
  edit: (p: Passage) => void;
  remove: (p: Passage) => void;
}) {
  const [q, query] = useState(""),
    [cat, category] = useState(""),
    [level, difficulty] = useState(""),
    [view, setView] = useState("All passages"),
    [sort, setSort] = useState("Recency");
  const totals = useMemo(
    () =>
      new Map(
        list.map((p) => [
          p.id,
          shelf.activity[p.id]?.total ?? words(normalize(p.content, prefs)),
        ]),
      ),
    [list, shelf, prefs],
  );
  const { activity, favourites } = shelf;
  const recent = Date.now() - 7 * 86400000;
  const rank = [...levels, "Custom"];
  const matches = filter(list, q, cat, level)
    .filter(({ id }) =>
      view === "Favourites"
        ? favourites.includes(id)
        : view === "Recently practised"
          ? activity[id]?.last >= recent
          : true,
    )
    .sort((a, b) => {
      if (sort === "Title") return a.title.localeCompare(b.title);
      if (sort === "Difficulty")
        return rank.indexOf(a.difficulty) - rank.indexOf(b.difficulty);
      const key = sort === "Progress" ? "percent" : "last";
      return (activity[b.id]?.[key] ?? 0) - (activity[a.id]?.[key] ?? 0);
    });
  return (
    <>
      <div className="pg-tools pg-filters">
        <input
          aria-label="Search passages"
          placeholder="Search passages"
          type="search"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <select
          aria-label="Category"
          value={cat}
          onChange={(e) => category(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Difficulty"
          value={level}
          onChange={(e) => difficulty(e.target.value)}
        >
          <option value="">All levels</option>
          {[...levels, "Custom"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Show passages"
          value={view}
          onChange={(e) => setView(e.target.value)}
        >
          <option>All passages</option>
          <option>Favourites</option>
          <option value="Recently practised">
            Recently practised (7 days)
          </option>
        </select>
        <label>
          Sort by{" "}
          <select
            aria-label="Sort by"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            {["Recency", "Title", "Progress", "Difficulty"].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <button
          disabled={!matches.length}
          onClick={() => select(randomPassage(matches, shelf.recent), true)}
        >
          <Shuffle /> Random
        </button>
      </div>
      {!matches.length && <p>No passages match these filters.</p>}
      {matches.map((p) => {
        const progress = activity[p.id];
        const total = totals.get(p.id)!;
        const left = progress?.remaining ?? total;
        const percent = progress?.percent ?? 0;
        const starred = favourites.includes(p.id);
        const bookmark = shelf.bookmarks[p.id];
        return (
          <div className="pg-item" key={p.id}>
            <button
              className="pg-star"
              aria-label={"Favourite " + p.title}
              title={starred ? "Remove from favourites" : "Add to favourites"}
              aria-pressed={starred}
              onClick={() => favourite(p.id)}
            >
              <Star fill={starred ? "currentColor" : "none"} />
            </button>
            <div>
              <h3>
                {p.title} <span className="pg-level">{p.difficulty}</span>
              </h3>
              <small>
                {p.difficulty !== "Custom" && p.category + " · "}
                {total} {total === 1 ? "word" : "words"} · ~
                {Math.ceil(total / 40)} min ·{" "}
                {progress
                  ? "Last practised " +
                    new Date(progress.last).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  : "Not practised yet"}
              </small>
              <div className="pg-progress">
                <progress
                  max={100}
                  value={percent}
                  aria-label={p.title + " character progress"}
                />
                <em>{percent}%</em>
                <small>
                  {left} {left === 1 ? "word" : "words"} left
                </small>
              </div>
            </div>
            {p.category === "Custom Text" && (
              <>
                <button
                  aria-label={"Edit or rename " + p.title}
                  title="Edit or rename"
                  onClick={() => edit(p)}
                >
                  <Pencil />
                </button>
                <button
                  aria-label={"Delete " + p.title}
                  title="Delete passage"
                  onClick={() => remove(p)}
                >
                  <Trash2 />
                </button>
              </>
            )}
            {bookmark && (
              <button onClick={() => select(p, false)}>Restart</button>
            )}
            <button className="on" onClick={() => select(p, true)}>
              {bookmark
                ? bookmark.events.length
                  ? "Resume"
                  : "Continue"
                : progress?.percent === 100
                  ? "Practise again"
                  : "Open"}
            </button>
          </div>
        );
      })}
    </>
  );
}

const normal = {
  quotes: "Smart quotes and apostrophes",
  spaces: "Collapse repeated spaces",
  whitespace: "Convert unusual whitespace",
  lines: "Collapse blank lines",
  dashes: "Convert typographic dashes",
};
type SettingProps = {
  r: Reading;
  change: (r: Reading) => void;
  focus?: boolean;
  setFocus?: (focus: boolean) => void;
};
function Checks({
  r,
  change,
  labels,
}: SettingProps & { labels: Record<string, string> }) {
  return (
    <div className="pg-checks">
      {Object.entries(labels).map(([key, label]) => (
        <label key={key}>
          <input
            type="checkbox"
            checked={!!r[key as keyof Reading]}
            onChange={(e) => change({ ...r, [key]: e.target.checked })}
          />
          {label}
        </label>
      ))}
    </div>
  );
}
export function Editor({
  r,
  original,
  start,
}: {
  r: Reading;
  original?: Passage;
  start: (p: Passage, r: Reading) => void;
}) {
  const [prefs, set] = useState(r),
    [title, name] = useState(original?.title ?? ""),
    [content, type] = useState(original?.content ?? ""),
    [saved, save] = useState(!!original?.saved);
  const text = normalize(content, prefs);
  const characters = Array.from(text).length;
  const count = words(text);
  const paragraphs = text ? text.split("\n").length : 0;
  return (
    <>
      <input
        className="pg-title"
        aria-label="Passage title"
        placeholder="Optional title"
        maxLength={120}
        value={title}
        onChange={(e) => name(e.target.value)}
      />
      <textarea
        aria-label="Custom text"
        placeholder="Paste your notes or an essay here…"
        value={content}
        onChange={(e) => type(e.target.value)}
      />
      <small>
        {characters} {characters === 1 ? "character" : "characters"} · {count}{" "}
        {count === 1 ? "word" : "words"} · {paragraphs}{" "}
        {paragraphs === 1 ? "paragraph" : "paragraphs"} · ~{estimate(text)} min
        at 40 WPM
      </small>
      <h3>Text normalization</h3>
      <Checks r={prefs} change={set} labels={normal} />
      <p>
        <label>
          <input
            type="checkbox"
            checked={saved}
            disabled={original?.saved}
            onChange={(e) => save(e.target.checked)}
          />{" "}
          Save this passage on this device
        </label>
      </p>
      <small>
        Unsaved text stays in this tab. History includes your title and typing
        statistics.
      </small>
      <div className="pg-end">
        <button
          onClick={() => {
            name("");
            type("");
          }}
        >
          Clear
        </button>
        <button
          className="on"
          disabled={!text}
          onClick={() =>
            start(
              {
                title: title.trim() || "My passage",
                category: "Custom Text",
                id: original?.id ?? uid(),
                content,
                difficulty: "Custom",
                saved,
              },
              prefs,
            )
          }
        >
          {original ? "Save and practise" : "Start practice"}
        </button>
      </div>
    </>
  );
}

export function Limits({
  value,
  apply,
}: {
  value: Limit;
  apply: (l: Limit) => void;
}) {
  const [custom, show] = useState(false),
    [m, min] = useState(
      String(typeof value === "number" ? Math.floor(value / 60) : 1),
    ),
    [s, sec] = useState(String(typeof value === "number" ? value % 60 : 0));
  const total = customSeconds(m, s);
  return (
    <>
      <div className="pg-tools">
        {[30, 60, 120, 180, 300].map((n) => (
          <button key={n} aria-pressed={n === value} onClick={() => apply(n)}>
            {duration(n)}
          </button>
        ))}
        <button onClick={() => show(true)}>Custom</button>
        {(["Unlimited", "Complete passage"] as const).map((mode) => (
          <button
            key={mode}
            aria-pressed={mode === value}
            onClick={() => apply(mode)}
          >
            {mode}
          </button>
        ))}
      </div>
      {custom && (
        <>
          <div className="custom-time">
            <label>
              Minutes
              <input
                value={m}
                inputMode="numeric"
                onChange={(e) => min(e.target.value)}
              />
            </label>
            <label>
              Seconds
              <input
                value={s}
                inputMode="numeric"
                onChange={(e) => sec(e.target.value)}
              />
            </label>
            <button
              className="on"
              disabled={!total}
              onClick={() => total && apply(total)}
            >
              Apply
            </button>
          </div>
          {!total && (
            <p role="alert">
              Enter 1 second to 60 minutes. Use whole numbers and 0 to 59
              seconds.
            </p>
          )}
        </>
      )}
      <p>
        Unlimited lets you move between passages in one session. Complete
        passage ends on the last character.
      </p>
    </>
  );
}

export function Settings({ r, change: apply, focus, setFocus }: SettingProps) {
  const change = (next: Reading) => apply(editReading(r, next));
  function range(
    key: keyof Reading,
    label: string,
    min: number,
    max: number,
    step = 1,
  ) {
    return (
      <label>
        {label} · {String(r[key])}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={Number(r[key])}
          onChange={(e) => change({ ...r, [key]: +e.target.value })}
        />
      </label>
    );
  }
  function select(key: keyof Reading, label: string, options: string[]) {
    return (
      <label>
        {label}
        <select
          value={String(r[key])}
          onChange={(e) => change({ ...r, [key]: e.target.value })}
        >
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
    );
  }
  const checks = (labels: Record<string, string>) => (
    <Checks r={r} change={change} labels={labels} />
  );
  return (
    <>
      <div className="pg-tools" role="group" aria-label="Typography preset">
        {["Reading", "Typing", "Custom"].map((name) => (
          <button
            key={name}
            aria-pressed={r.preset === name}
            onClick={() => apply(selectPreset(r, name))}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="pg-fields">
        {select("font", "Font", Object.keys(fonts))}
        {select("width", "Reading width", [
          "Narrow",
          "Comfortable",
          "Wide",
          "Full width",
        ])}
        {select("focusWidth", "Focus reading width", [
          "Narrow",
          "Comfortable",
          "Wide",
        ])}
        {select("spacesShown", "Show space indicators", [
          "Off",
          "Current space only",
          "All spaces",
        ])}
        {range("size", "Font size", 16, 42)}
        {range("line", "Line height", 1.2, 2.5, 0.05)}
        {range("letter", "Letter spacing", 0, 5, 0.25)}
        {range("word", "Word spacing", 0, 16)}
        {range("gap", "Paragraph spacing", 0, 54)}
        {range("weight", "Font weight", 300, 800, 100)}
        {range("opacity", "Text opacity", 30, 100)}
        {range("upcoming", "Upcoming", 10, 100)}
        {range("completed", "Completed", 0, 100)}
        {select("caret", "Caret", ["Bar", "Underline", "Block"])}
        {select("scroll", "Scrolling", [
          "Smooth continuous",
          "Line by line",
          "Page by page",
          "Manual",
        ])}
        {select("speed", "Speed", ["Slow", "Normal", "Fast"])}
      </div>
      {checks({
        highlight: "Highlight current line",
        separators: "Line separators",
        blink: "Animate caret",
        errors: "Highlight errors",
        breaks: "Paragraph marks",
        stats: "Live statistics",
        keyboard: "Virtual keyboard",
      })}
      <h3>Typing</h3>
      {checks({
        capitals: "Capital letters",
        numbers: "Numbers",
        punctuation: "Punctuation",
        enter: "Enter for paragraphs",
        stop: "Stop on error",
        backspace: "Allow Backspace",
      })}
      <h3>Text normalization</h3>
      {checks(normal)}
      <h3>Hide in focus mode</h3>
      {checks({
        focusNav: "Navigation",
        focusStats: "Statistics",
        focusKeyboard: "Keyboard",
        focusBackdrop: "Scenery",
        focusControls: "Secondary controls",
      })}
      {setFocus && (
        <>
          <h3>Focus mode</h3>
          <button
            aria-pressed={!!focus}
            onClick={() => setFocus(!focus)}
            title={focus ? "Leave focus mode (Esc)" : "Read without controls"}
          >
            {focus ? "Exit focus mode" : "Enter focus mode"}
          </button>
          <p>
            Focus mode hides the items selected above. Press Esc to leave it.
          </p>
        </>
      )}
      <button onClick={() => apply(readingDefaults)}>Reset to Defaults</button>
    </>
  );
}
