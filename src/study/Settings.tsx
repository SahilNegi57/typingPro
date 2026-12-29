import { useMemo, useState, type ReactNode } from "react";
import type { StudyBook } from "./book";
import type { Options } from "./options";
import { Panel, Picker, Toggle } from "./Controls";
import { Compare } from "./Compare";
import { PagePicker } from "./Reference";
import { cleaning, cleanPages, labels, type Cleaning } from "./clean";

export function StudySettings({
  book: b,
  close,
  refresh,
  initial = "General",
  keyboard,
  back,
}: {
  book: StudyBook;
  close: () => void;
  refresh: () => void;
  initial?: string;
  keyboard?: ReactNode;
  back?: () => void;
}) {
  const [tab, select] = useState(initial);
  const [rules, set] = useState(b.rules);
  const [compare, preview] = useState(false);
  const [page, go] = useState(b.first);
  const clean = tab === "Cleaning";
  const o = b.options;
  const texts = useMemo(
    () => (clean ? cleanPages(b.original, rules, !!b.doc.pages) : []),
    [clean, b, rules],
  );
  const valid = texts.some((v) => v.trim());
  const custom = Object.keys(cleaning).some(
    (k) => rules[k as keyof Cleaning] !== cleaning[k as keyof Cleaning],
  );
  const update = (patch: Partial<Options>) => {
    b.update({ ...o, ...patch });
    refresh();
  };
  function toggle(
    k: Exclude<keyof Options, "behavior">,
    label: string,
    disabled = false,
  ) {
    return (
      <Toggle
        label={label}
        checked={disabled ? k === "summary" || k === "auto" : o[k]}
        disabled={disabled}
        change={() => update({ [k]: !o[k] })}
      />
    );
  }
  function apply() {
    if (
      (b.edits.Cleaned || b.done) &&
      !confirm(
        "Rebuild cleaned text from the original? Manual changes to Cleaned will be replaced. Only matching progress will carry over.",
      )
    )
      return;
    b.clean(rules);
    refresh();
    close();
  }
  const modes = ["Normal", "Strict", "Relaxed"] as const;
  return (
    <Panel name="Study settings" close={close}>
      <nav className="st-row" aria-label="Study settings sections">
        {["General", "Cleaning", "Notifications"].map((v) => (
          <button key={v} onClick={() => select(v)} aria-pressed={v === tab}>
            {v}
          </button>
        ))}
      </nav>
      <div className="st-options settings-body" key={tab}>
        {tab === "General" ? (
          <>
            <div className="st-toggle">
              <span>Typing behaviour</span>
              <Picker
                label="Typing behaviour"
                options={[...modes]}
                index={modes.indexOf(o.behavior)}
                change={(i) => update({ behavior: modes[i] })}
              />
            </div>
            {keyboard && <div className="st-row">{keyboard}</div>}
            <Toggle
              label="Stop on error"
              checked={o.behavior === "Strict"}
              change={() =>
                update({
                  behavior: o.behavior === "Strict" ? "Normal" : "Strict",
                })
              }
            />
            {o.behavior === "Relaxed" ? (
              <>
                {toggle("ignoreCase", "Ignore capitalization")}
                {toggle("ignorePunctuation", "Ignore punctuation")}
              </>
            ) : (
              <small>
                Choose Relaxed to ignore capitalization or punctuation.
              </small>
            )}
            {toggle("backspace", "Allow Backspace")}
            {toggle("metrics", "Live metrics")}
            {toggle("progress", "Document progress")}
            {toggle("auto", "Auto-continue", o.quiet)}
            {toggle("quiet", "Distraction-Free")}
            <small>
              Spaces and line breaks become one space. Use the character button
              for symbols outside your keyboard layout.
            </small>
          </>
        ) : clean ? (
          <>
            <div className="st-row">
              <button
                aria-pressed={!custom}
                onClick={() => set({ ...cleaning })}
              >
                Smart Clean
              </button>
              <span>{custom ? "Custom" : "Recommended"}</span>
              <button aria-pressed={compare} onClick={() => preview(!compare)}>
                {compare ? "Edit filters" : "Preview Changes"}
              </button>
            </div>
            {compare ? (
              <>
                {b.doc.pages && (
                  <PagePicker page={page} total={texts.length} change={go} />
                )}
                <Compare
                  original={b.original[page]}
                  modified={texts[page]}
                  scrollable={false}
                />
              </>
            ) : (
              (Object.keys(labels) as (keyof Cleaning)[]).map((k) => (
                <Toggle
                  key={k}
                  label={labels[k]}
                  checked={rules[k]}
                  change={() => set({ ...rules, [k]: !rules[k] })}
                />
              ))
            )}
            {!valid && <span role="alert">These filters remove all text.</span>}
          </>
        ) : (
          <>
            {toggle("notifications", "Session notifications", o.quiet)}
            {toggle(
              "achievements",
              "Achievements",
              o.quiet || !o.notifications,
            )}
            {toggle("sound", "Completion sound", o.quiet)}
            {toggle("summary", "Final document summary", o.quiet)}
          </>
        )}
        {o.quiet && !clean && (
          <small>
            Automatic continuation and final summary stay on. Intermediate
            alerts are silent.
          </small>
        )}
      </div>
      <div className="st-row">
        {clean ? (
          <>
            <button onClick={close}>Cancel</button>
            <button className="study-primary" disabled={!valid} onClick={apply}>
              Apply cleaning
            </button>
          </>
        ) : (
          <>
            {back && <button onClick={back}>Document settings</button>}
            <button className="study-primary" onClick={close}>
              Done
            </button>
          </>
        )}
      </div>
    </Panel>
  );
}

export function PageRange({
  book,
  first = book.first,
  last = book.last,
  change,
}: {
  book: StudyBook;
  first?: number;
  last?: number;
  change: (first: number, last: number) => void;
}) {
  if (!book.doc.pages) return null;
  const options = book.original.map(
    (_, i) => String(i + 1) + (book.data.ranges[i].words ? "" : " (blank)"),
  );
  return (
    <div className="st-row st-range">
      <span>Practice pages</span>
      <Picker
        label="First page"
        options={options}
        index={first}
        change={(i) => change(i, Math.max(i, last))}
      />{" "}
      to
      <Picker
        label="Last page"
        options={options}
        index={last}
        change={(i) => change(Math.min(first, i), i)}
      />
    </div>
  );
}
