import { useState, type MouseEvent } from "react";
import {
  Check,
  Timer,
  Crosshair,
  Info,
  Keyboard,
  ArrowRight,
  ChevronRight,
  RotateCcw,
  CircleX,
  Gauge,
  Zap,
  Activity,
  Target,
  Flame,
  Trophy,
  ArrowUp,
  ArrowDown,
  Minus,
} from "lucide-react";
import type { Result } from "../Report";
import { timeLabel } from "../analytics";
import {
  comparison,
  keyLabel,
  missedRows,
  rawWpm,
  rhythmStats,
} from "./metrics";
import { Details, type Detail } from "./Details";
import { PerformanceTimeline } from "./PerformanceTimeline";
import { ResultHint } from "./ResultHint";
import "./results.css";
import { alphabet } from "../training/content";
import { breakdown, special, practiceLabel } from "../training/analytics";
import { numeric, fixed, type Setup } from "../training/model";

function CustomRules({ setup }: { setup: Setup }) {
  const { content, rules: r } = setup;
  if (setup.difficulty !== "Custom" || fixed(content)) return null;
  const formats = r.formats.join(", ");
  const description =
    content === "Numbers"
      ? formats
      : content === "Symbols"
        ? r.marks + r.symbols
        : [
            r.vocabulary + " vocabulary",
            r.length + " length",
            r.repeat ? "Early repeats allowed" : "Avoid early repeats",
            r.capsRate &&
              "Case " +
                r.capsRate +
                "% (" +
                [r.capital && "Initial", r.upper && "UPPER", r.mixed && "MiXeD"]
                  .filter(Boolean)
                  .join(", ") +
                ")",
            r.numberRate && "Numbers " + r.numberRate + "% (" + formats + ")",
            r.markRate && "Punctuation " + r.markRate + "% " + r.marks,
            r.symbolRate && "Symbols " + r.symbolRate + "% " + r.symbols,
          ]
            .filter(Boolean)
            .join(" · ");
  return <p>Custom rules · {description}</p>;
}

const hints = {
  wpm: "Every five correct characters you keep, including spaces, count as one word.",
  accuracy: "The percentage of your character attempts that were correct.",
  errors:
    "Every wrong character counts, even if you correct it with Backspace.",
  raw: "Your speed including mistakes. Every five character attempts count as one word.",
  burst: "Your fastest correct typing speed during a single full second.",
  consistency:
    "How steady your correct typing speed was from second to second, including pauses.",
  best: "The most characters you typed correctly in a row during this test.",
  daily: "Consecutive days you completed a test, ending today or yesterday.",
};

function SecondaryMetrics({ r, daily }: { r: Result; daily: number }) {
  const { peak, consistency } = rhythmStats(r.rhythm, r.duration);
  const data = [
    [CircleX, "Errors", r.errors, "/ " + r.hits + " attempts", hints.errors],
    [Gauge, "Raw WPM", rawWpm(r.hits, r.duration), "", hints.raw],
    [Zap, "Peak burst", peak, "WPM", hints.burst],
    [
      Activity,
      "Consistency",
      consistency === null ? null : consistency + "%",
      "",
      hints.consistency,
    ],
    [Target, "Best correct streak", r.best, "correct", hints.best],
    [
      Flame,
      "Daily practice streak",
      daily,
      daily === 1 ? "day" : "days",
      hints.daily,
    ],
  ] as const;
  return (
    <div className="summary">
      {data.map(([Icon, label, value, unit, tip]) => (
        <ResultHint key={label} text={tip}>
          <div
            className="result-metric"
            role="group"
            aria-label={
              label +
              " " +
              (value === null ? "unavailable" : value + " " + unit)
            }
            tabIndex={0}
          >
            <div className="result-label">
              <Icon />
              {label}
            </div>
            <div className="result-number">
              <span className={label === "Errors" && r.errors ? "coral" : ""}>
                {value ?? "—"}
              </span>
              {value !== null && unit && (
                <>
                  {" "}
                  <small>{unit}</small>
                </>
              )}
            </div>
          </div>
        </ResultHint>
      ))}
    </div>
  );
}

function modeLabel(r: Result) {
  if (r.practice) return practiceLabel(r);
  if (r.pages) {
    const limit = /^Pages · (\d+) sec$/.exec(r.mode);
    if (limit) {
      const elapsed = timeLabel(r.duration);
      return Number(limit[1]) * 1000 === r.duration
        ? r.mode
        : `Pages · ${elapsed} of ${limit[1]} sec`;
    }
    return r.mode + " · " + timeLabel(r.duration);
  }
  if (r.mode === "Unlimited") return "Unlimited · " + timeLabel(r.duration);
  if (r.mode === "Keys · Unlimited")
    return "Keys · Unlimited · " + timeLabel(r.duration);
  if (/^Words · \d+$/.test(r.mode))
    return r.mode.slice(8) + " words · " + timeLabel(r.duration);
  if (/^Keys · \d+$/.test(r.mode))
    return "Keys · " + r.mode.slice(7) + " groups · " + timeLabel(r.duration);
  return r.mode.startsWith("Keys") ? r.mode : "Timed · " + r.mode;
}
function finishedAt(r: Result) {
  if (r.timestamp === undefined) return r.date;
  const d = new Date(r.timestamp);
  return (
    d.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }) +
    " · " +
    d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
  );
}
function countLabel(n: number) {
  return n === 1 ? "once" : n === 2 ? "twice" : n + " times";
}

type Props = {
  r: Result;
  daily: number;
  history?: Result[];
  targeted: (keys: string[]) => void;
  train: () => void;
  again: () => void;
  resume?: () => void;
  restart?: () => void;
  difficulty?: () => void;
};
export function ResultsDashboard({
  r,
  daily,
  history,
  train,
  targeted,
  again,
  resume,
  restart,
  difficulty,
}: Props) {
  const [detail, show] = useState<Detail | null>(null);
  const [expanded, expand] = useState(false);
  const missed = missedRows(r.rows);
  const signs = missed.filter((row) => special(row.key));
  const top = missed[0];
  const compare = history && comparison(r, history);
  const Indicator =
    compare &&
    { best: Trophy, up: ArrowUp, down: ArrowDown, equal: Minus }[compare.kind];
  const eligible = r.weak.some((key) => /^[a-z ]$/.test(key));
  function open(e: MouseEvent<HTMLButtonElement>, next: Detail) {
    e.currentTarget.focus({ preventScroll: true });
    show(next);
  }
  return (
    <article className="report" aria-label="Practice results">
      <div className="result-heading">
        <h2>
          <Check />
          {r.practice?.complete === false || r.pages?.at(-1)?.finished === false
            ? "Session ended"
            : "Practice complete"}
        </h2>
        <div className="result-meta">
          <span>
            <Timer />
            {modeLabel(r)}
          </span>
          <time>{finishedAt(r)}</time>
        </div>
      </div>
      {r.pages?.map((p, i) => (
        <div className="page-report" key={i}>
          <b>{p.title}</b> · {p.category}
          {p.difficulty !== "Custom" && " · " + p.difficulty}
          <div>
            {p.completed}/{p.total} {p.total === 1 ? "word" : "words"} completed
            {" · "}
            {p.paragraphs} {p.paragraphs === 1 ? "paragraph" : "paragraphs"}{" "}
            completed
            {" · "}
            {p.percent}% of characters
          </div>
        </div>
      ))}
      <div className="performance">
        <div className="primary-metrics">
          <ResultHint text={hints.wpm}>
            <div
              className="result-metric"
              role="group"
              aria-label={r.wpm + " words per minute"}
              tabIndex={0}
            >
              Words per minute<div className="result-wpm">{r.wpm}</div>
            </div>
          </ResultHint>
          <ResultHint text={hints.accuracy}>
            <div
              className="result-metric"
              role="group"
              aria-label={r.accuracy + "% accuracy"}
              tabIndex={0}
            >
              Accuracy<div className="result-accuracy">{r.accuracy}%</div>
            </div>
          </ResultHint>
          {compare && Indicator && (
            <div className={"result-comparison " + compare.kind}>
              <Indicator aria-hidden />
              {compare.label}
            </div>
          )}
        </div>
        <PerformanceTimeline r={r} />
      </div>
      <SecondaryMetrics r={r} daily={daily} />
      <div className="missed-line">
        {top ? (
          <>
            <h3>Missed keys</h3>
            <div className="missed-caps">
              {missed.slice(0, expanded ? undefined : 6).map(({ key, bad }) => {
                const label = keyLabel(key) + " missed " + countLabel(bad);
                return (
                  <ResultHint key={key} text={label}>
                    <button
                      aria-label={label}
                      onClick={(e) => open(e, { kind: "keys", key })}
                    >
                      {keyLabel(key)}
                    </button>
                  </ResultHint>
                );
              })}
              {missed.length > 6 && (
                <button
                  aria-expanded={expanded}
                  onClick={() => expand(!expanded)}
                >
                  {expanded ? "Less" : "+" + (missed.length - 6)}
                </button>
              )}
            </div>
            <span>
              {keyLabel(top.key)} missed {countLabel(top.bad)}
            </span>
          </>
        ) : (
          <span className="perfect">
            <Check />
            Perfect accuracy. No missed keys.
          </span>
        )}
        <button
          className="breakdown-link"
          onClick={(e) => open(e, { kind: "keys" })}
        >
          <Keyboard />
          View key breakdown
          <ChevronRight />
        </button>
      </div>
      {r.practice && (
        <details className="training-details">
          <summary>
            Practice details · {r.practice.setup.content}
            {!numeric(r.practice.setup.content) &&
              " · " + r.practice.covered.length + "/26 letters"}
          </summary>
          <PracticeBreakdown results={[r]} />
          {!numeric(r.practice.setup.content) && (
            <>
              <p>
                Missing letters ·{" "}
                {[...alphabet]
                  .filter((k) => !r.practice!.covered.includes(k))
                  .join(" ")
                  .toUpperCase() || "None"}
              </p>
              <p>
                Letters to improve ·{" "}
                {r.practice.missed.toUpperCase().split("").join(" ") || "None"}
              </p>
            </>
          )}
          <p>
            Missed digits ·{" "}
            {missed
              .filter((row) => /^[0-9]$/.test(row.key))
              .map((row) => row.key + " × " + row.bad)
              .join(", ") || "None"}
          </p>
          <p>
            Missed marks and symbols ·{" "}
            {signs.map((row) => row.key + " × " + row.bad).join(", ") || "None"}
          </p>
          <CustomRules setup={r.practice.setup} />
        </details>
      )}
      <footer className="result-actions">
        {resume && (
          <button className="new-test" onClick={resume}>
            Continue passage <ArrowRight />
          </button>
        )}
        <ResultHint
          text={
            r.pages && restart
              ? "Choose another passage (Enter)"
              : "New exercise with the same settings (Enter)"
          }
        >
          <button
            className={resume ? undefined : "new-test"}
            aria-keyshortcuts={r.pages && restart ? "Enter" : undefined}
            onClick={again}
          >
            {r.pages && restart ? "New passage" : "New Test"}
            {!resume && <ArrowRight />}
          </button>
        </ResultHint>
        {restart && (
          <ResultHint text="Repeat this exact exercise">
            <button onClick={restart}>
              <RotateCcw />
              {r.pages ? "Restart passage" : "Restart"}
            </button>
          </ResultHint>
        )}
        {eligible && (
          <ResultHint text="Practise the keys missed in this test">
            <button onClick={train}>
              <Crosshair />
              Practise Missed Keys
            </button>
          </ResultHint>
        )}
        {r.practice && !!signs.length && (
          <button onClick={() => targeted(signs.map((r) => r.key))}>
            Practise missed symbols
          </button>
        )}
        {difficulty && <button onClick={difficulty}>Change difficulty</button>}
        <ResultHint text="Learn how each result is calculated">
          <button onClick={(e) => open(e, { kind: "scores" })}>
            <Info />
            How Scores Work
          </button>
        </ResultHint>
      </footer>
      {detail && (
        <Details
          targeted={targeted}
          rows={r.rows}
          detail={detail}
          close={() => show(null)}
        />
      )}
    </article>
  );
}
export function PracticeBreakdown({ results }: { results: Result[] }) {
  return (
    <div className="practice-breakdown">
      {breakdown(results).map(({ name, total, bad, accuracy }) => (
        <div key={name}>
          {name} accuracy <b>{accuracy}</b>
          <small>
            {total
              ? bad +
                " missed / " +
                total +
                (total === 1 ? " attempt" : " attempts")
              : "No attempts"}
          </small>
        </div>
      ))}
    </div>
  );
}
