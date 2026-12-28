import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { clock } from "../session";
import { totals, type StudyBook, type Summary } from "./book";
import { LiveMetrics } from "../training/Shared";
import { PerformanceTimeline } from "../results/PerformanceTimeline";
const quantity = (n: number, word: string) =>
  n.toLocaleString() + " " + word + (n === 1 ? "" : "s");
export function Progress({ book: b }: { book: StudyBook }) {
  return (
    <div className="st-progress">
      <progress
        aria-label="Document progress"
        value={Math.max(0, b.coveredWords)}
        max={b.data.tokens.length || 1}
      />
      {b.percent}%
    </div>
  );
}
export function Detail({ records }: { records: Summary[] }) {
  const total = totals(records);
  const [selected, select] = useState(records.length - 1);
  const current = records[selected];
  return (
    <div className="st-stack">
      <LiveMetrics
        visibility={{ wpm: true, errors: true, accuracy: true, timer: true }}
        seconds={null}
        {...total}
        accuracy={+total.accuracy.toFixed(1)}
      />
      <div>
        {quantity(total.hits, "keystroke")} ·{" "}
        {quantity(total.correct, "correct character")} after corrections
      </div>
      {current.report && (
        <div className="st-rhythm">
          <small>
            Attempt {selected + 1} · {current.label}
          </small>
          <PerformanceTimeline r={current.report} key={selected} />
        </div>
      )}
      <div className="st-list">
        {records
          .slice()
          .reverse()
          .map((r, i) => (
            <button
              key={i}
              aria-pressed={selected === records.length - 1 - i}
              onClick={() => select(records.length - 1 - i)}
            >
              <span>
                {r.label} · {r.complete ? "Completed" : "Partial"} ·{" "}
                {quantity(r.words, "word")}
              </span>
              <small>
                {totals([r]).wpm} WPM · {totals([r]).accuracy.toFixed(1)}%
                accuracy · {quantity(r.errors, "error")} ·{" "}
                {clock(Math.floor(r.elapsed / 1000))}
              </small>
            </button>
          ))}
      </div>
    </div>
  );
}
export function Notice({
  record,
  book: b,
  close,
  report,
}: {
  record: Summary;
  book: StudyBook;
  close: () => void;
  report: () => void;
}) {
  const [hover, over] = useState(false),
    [focus, inside] = useState(false);
  const [percent] = useState(b.percent);
  const left = useRef(6000);
  const dismiss = useRef(close);
  dismiss.current = close;
  const [fade, setFade] = useState(false);
  useEffect(() => {
    if (hover || focus) {
      setFade(false);
      return;
    }
    const now = performance.now();
    const anim = setTimeout(
      () => setFade(true),
      Math.max(0, left.current - 240),
    );
    const timer = setTimeout(() => dismiss.current(), left.current);
    return () => {
      clearTimeout(timer);
      clearTimeout(anim);
      left.current -= performance.now() - now;
    };
  }, [hover, focus]);
  const stats = totals([record]);
  return (
    <div
      className={"st-notice" + (fade ? " st-fade" : "")}
      onMouseEnter={() => over(true)}
      onMouseLeave={() => over(false)}
      onFocus={() => inside(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) inside(false);
      }}
    >
      <div className="st-row">
        <span role="status">
          {record.label} completed!{" "}
          {b.options.achievements && !record.errors ? "Flawless typing" : ""}
        </span>
        <button aria-label="Dismiss notification" onClick={close}>
          <X />
        </button>
      </div>
      <div>
        {stats.wpm} WPM · {stats.accuracy.toFixed(1)}% accuracy ·{" "}
        {quantity(record.errors, "error")}
      </div>
      <small>
        {clock(Math.floor(record.elapsed / 1000))} ·{" "}
        {quantity(record.words, "word")} · Document {percent}%
      </small>
      <progress value={percent} max={100} aria-label="Progress at completion" />
      <div className="st-row">
        <button onClick={report}>View Report</button>
        <button
          onClick={() => {
            b.update({ ...b.options, notifications: false });
            close();
          }}
        >
          Don’t show again
        </button>
      </div>
    </div>
  );
}

export function Results({
  book: b,
  back,
  upload,
  play,
}: {
  book: StudyBook;
  back: () => void;
  upload: () => void;
  play: () => void;
}) {
  const [detail, show] = useState(false);
  const final = b.complete && (b.options.summary || b.options.quiet);
  const last = b.records.at(-1)!;
  const records = final ? b.records : [last];
  const stats = totals(records);
  const pages = b.data.ranges.filter(
    (s) => s.words && b.status(s) === "Completed",
  ).length;
  return (
    <>
      <small>{b.doc.title}</small>
      <h1>
        {final
          ? "Document completed"
          : last.label + (last.complete ? " completed" : " · partial")}
      </h1>
      <Progress book={b} />
      {detail ? (
        <Detail records={b.records} />
      ) : (
        <>
          <LiveMetrics
            visibility={{
              timer: true,
              wpm: true,
              errors: true,
              accuracy: true,
            }}
            {...stats}
            seconds={null}
            accuracy={+stats.accuracy.toFixed(1)}
          />
          <span>
            {quantity(final ? b.wordsDone : last.words, "word")} ·{" "}
            {final
              ? quantity(stats.completed, "session") + " completed"
              : last.label}
            {b.doc.pages && " · " + quantity(pages, "page") + " completed"}
          </span>
        </>
      )}
      <button onClick={() => show(!detail)}>
        {detail ? "Summary" : "View Detailed Report"}
      </button>
      <div className="st-row">
        {!b.complete && (
          <button
            className="study-primary"
            onClick={() => {
              let next = b.next();
              if (next < 0) next = b.next(-1);
              if (next < 0) {
                b.all();
                next = b.next(-1);
              }
              b.continue(next);
              play();
            }}
          >
            {b.next() < 0 ? "Continue unfinished material" : "Continue"}
          </button>
        )}
        {b.complete ? (
          <button
            className="study-primary"
            onClick={() => {
              b.again();
              play();
            }}
          >
            Practise Again
          </button>
        ) : (
          <button
            onClick={() => {
              b.start(b.index, true);
              play();
            }}
          >
            Retry Session
          </button>
        )}
      </div>
      <div className="st-row">
        <button onClick={back}>Return to Document</button>
        <button onClick={upload}>Upload New Document</button>
      </div>
    </>
  );
}
