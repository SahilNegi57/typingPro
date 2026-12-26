import { ResultHint } from "./ResultHint";
import { dismiss } from "../modal";
import { rows as layout } from "../keyLayout";
import { useState, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, Search, X, Info } from "lucide-react";
import { accuracyBand } from "../analytics";
import type { Result } from "../Report";
import { keyLabel, missedRows } from "./metrics";

export type Detail = { kind: "keys"; key?: string } | { kind: "scores" };

function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute("open", "");
    dialog.querySelector<HTMLElement>("input,button")?.focus();
    return () => {
      dialog.close?.();
      if (previous instanceof HTMLElement)
        previous.focus({ preventScroll: true });
    };
  }, []);
  const exit = () => dismiss(ref.current, close);
  return createPortal(
    <dialog
      ref={ref}
      className="result-dialog"
      aria-modal="true"
      aria-labelledby="result-title"
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          exit();
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === ref.current) exit();
      }}
    >
      <div className="detail-content">
        <div className="detail-heading">
          <h2 id="result-title">{title}</h2>
          <button aria-label="Close details" onClick={exit}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

type Row = Result["rows"][number];
const accuracy = (r: Row) => (100 * (r.total - r.bad)) / r.total;
const columns = [
  ["Key", (r: Row) => keyLabel(r.key)],
  ["Attempts", (r: Row) => r.total],
  ["Correct", (r: Row) => r.total - r.bad],
  ["Errors", (r: Row) => r.bad],
  ["Accuracy", accuracy],
  ["Avg interval", (r: Row) => r.avg],
] as const;
type Selection = {
  rows: Row[];
  selected: string[];
  toggle: (key: string) => void;
};
const eligible = (key: string) => /^[a-z ]$/.test(key);
function KeyTable({
  rows,
  initial,
  selected,
  toggle,
}: Selection & { initial?: string }) {
  const [query, setQuery] = useState(initial ? keyLabel(initial) : "");
  const [missed, filter] = useState(false);
  const [sort, setSort] = useState({ column: 3, ascending: false });
  const search = query === " " ? "space" : query.trim().toLowerCase();
  const value = columns[sort.column][1];
  const filtered = rows
    .filter(
      (r) =>
        (!missed || r.bad) &&
        (!search ||
          (search.length === 1
            ? r.key.toLowerCase() === search
            : keyLabel(r.key).toLowerCase().includes(search))),
    )
    .sort((a, b) => {
      const av = value(a),
        bv = value(b);
      if (av === null || bv === null)
        return av === bv ? 0 : av === null ? 1 : -1;
      const difference =
        typeof av === "string" ? av.localeCompare(String(bv)) : av - Number(bv);
      return (sort.ascending ? 1 : -1) * difference;
    });
  return (
    <>
      <div className="detail-tools">
        <label>
          <Search />
          <input
            type="search"
            value={query}
            aria-label="Search keys"
            placeholder="Search keys"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          <input
            type="checkbox"
            role="switch"
            checked={missed}
            onChange={(e) => filter(e.target.checked)}
          />
          Missed keys only
        </label>
      </div>
      <table>
        <thead>
          <tr>
            <th aria-label="Select"></th>
            {columns.map(([label], i) => {
              const Icon =
                sort.column !== i
                  ? ArrowUpDown
                  : sort.ascending
                    ? ArrowUp
                    : ArrowDown;
              return (
                <th
                  key={label}
                  aria-sort={
                    sort.column !== i
                      ? "none"
                      : sort.ascending
                        ? "ascending"
                        : "descending"
                  }
                >
                  <button
                    onClick={() =>
                      setSort({
                        column: i,
                        ascending:
                          i === sort.column
                            ? !sort.ascending
                            : i === 0 || i === 4,
                      })
                    }
                  >
                    {label}
                    <Icon />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {filtered.map((r) => {
            const score = accuracy(r);
            const band = accuracyBand({ ...r, accuracy: score });
            return (
              <tr key={r.key}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={"Select " + keyLabel(r.key)}
                    checked={selected.includes(r.key)}
                    disabled={!eligible(r.key)}
                    onChange={() => toggle(r.key)}
                  />
                </td>
                <td>
                  <kbd>{keyLabel(r.key)}</kbd>
                </td>
                <td>{r.total}</td>
                <td>{r.total - r.bad}</td>
                <td>{r.bad}</td>
                <td className={band}>
                  {Number(score.toFixed(1))}%
                  {band === "unknown" && (
                    <ResultHint text="Fewer than 10 attempts">
                      <span
                        className="result-metric"
                        tabIndex={0}
                        role="img"
                        aria-label="Small sample"
                      >
                        <Info aria-hidden />
                      </span>
                    </ResultHint>
                  )}
                  <span className="accuracy-meter">
                    <i style={{ width: score + "%" }} />
                  </span>
                </td>
                <td>{r.avg === null ? "—" : r.avg + " ms"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!filtered.length && <p role="status">No matching keys.</p>}
    </>
  );
}

const explanations = {
  wpm: "Words per minute counts correct characters still in the passage, including spaces. Five characters make one word. The timer uses a one-second minimum.",
  raw: "Raw WPM counts all character attempts, including mistakes, divided by five and by elapsed minutes. Raw · 3s shows the last three seconds, or the elapsed time if shorter.",
  accuracy:
    "Accuracy is the percentage of all character attempts that were correct.",
  errors:
    "Every incorrect character attempt counts. Backspace removes a character without erasing an attempt or its error.",
  burst:
    "Peak burst is the highest rate in a complete one-second interval. Each correct attempt in that second counts as 12 WPM.",
  consistency:
    "Consistency measures how steady your correct typing speed was across full seconds, including pauses. It is 100 divided by one plus the standard deviation divided by the mean. It needs two full seconds and a nonzero mean.",
  best: "Best correct streak counts consecutive correct character attempts within this test.",
  daily:
    "Daily practice streak counts consecutive local days with a completed test, ending today or yesterday.",
};

export function Details({
  targeted,
  detail,
  close,
  rows,
}: {
  targeted: (keys: string[]) => void;
  detail: Detail;
  close: () => void;
  rows: Row[];
}) {
  return (
    <Modal
      title={detail.kind === "keys" ? "Key Breakdown" : "How Scores Work"}
      close={close}
    >
      {detail.kind === "keys" ? (
        <Breakdown rows={rows} initial={detail.key} targeted={targeted} />
      ) : (
        <div className="score-definitions">
          {Object.entries(explanations).map(([name, description]) => (
            <p key={name}>{description}</p>
          ))}
          <p>An em dash means the measurement is unavailable.</p>
        </div>
      )}
    </Modal>
  );
}
function Overview({ rows }: { rows: Row[] }) {
  const slow = rows
    .filter((r) => r.times >= 10 && r.avg !== null)
    .sort((a, b) => b.avg! - a.avg!)[0];
  const accurate = rows
    .filter((r) => r.total >= 10)
    .sort((a, b) => accuracy(b) - accuracy(a) || b.total - a.total)[0];
  const missed = missedRows(rows),
    top = missed[0];
  return (
    <>
      <dl className="key-summary">
        {[
          [
            "Most frequently missed",
            top ? keyLabel(top.key) + " · " + top.bad + " errors" : "No errors",
          ],
          [
            "Slowest key",
            slow
              ? keyLabel(slow.key) + " · " + slow.avg + " ms"
              : "Needs 10 measured intervals per key",
          ],
          [
            "Most accurate",
            accurate
              ? keyLabel(accurate.key) +
                " · " +
                Number(accuracy(accurate).toFixed(1)) +
                "%"
              : "Needs 10 attempts per key",
          ],
          ["Unique keys attempted", rows.length],
          ["Unique keys missed", missed.length],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <details>
        <summary>How these statistics work</summary>
        <p>
          {explanations.accuracy} Errors count against the expected key, even
          after corrections. Average interval measures time since the previous
          press, including Backspace and pauses during practice. The first press
          has no interval.
        </p>
        <p>
          Accuracy rankings need 10 attempts. Speed rankings need 10 measured
          intervals. Only this session counts.
        </p>
      </details>
    </>
  );
}

function SessionHeatmap({ rows, selected, toggle }: Selection) {
  const [metric, setMetric] = useState("Accuracy");
  const [active, inspect] = useState(
    rows.find((r) => eligible(r.key))?.key ?? " ",
  );
  const map = new Map(rows.map((r) => [r.key, r]));
  const current = map.get(active);
  const interval = metric === "Average interval";
  const score = (r: Row) => (interval ? r.avg : r.bad);
  const max = Math.max(
    0,
    ...rows.filter((r) => eligible(r.key)).map((r) => score(r) ?? 0),
  );
  return (
    <>
      <div className="detail-tools">
        <strong>Session keys</strong>
        <select
          aria-label="Heatmap metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value)}
        >
          {["Accuracy", "Error frequency", "Average interval"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <div className="session-board">
        {[...layout, " "].map((line, row) => (
          <div key={line}>
            {[...line].map((k, column) => {
              const r = map.get(k);
              const value = r ? score(r) : null;
              const band = !r
                ? "absent"
                : metric === "Accuracy"
                  ? accuracyBand({ ...r, accuracy: accuracy(r) })
                  : value === null
                    ? "unknown"
                    : "level" + Math.ceil((4 * value) / (max || 1));
              const label = keyLabel(k);
              return (
                <button
                  key={k}
                  className={band}
                  onKeyDown={(e) => {
                    const board = e.currentTarget.parentElement!.parentElement!;
                    const dy =
                      Number(e.key === "ArrowDown") -
                      Number(e.key === "ArrowUp");
                    const dx =
                      Number(e.key === "ArrowRight") -
                      Number(e.key === "ArrowLeft");
                    if (!dx && !dy) return;
                    e.preventDefault();
                    const target =
                      board.children[row + dy]?.querySelectorAll("button");
                    target?.[Math.min(column + dx, target.length - 1)]?.focus();
                  }}
                  aria-label={label + (r ? "" : " unattempted")}
                  aria-pressed={selected.includes(k)}
                  onMouseEnter={() => inspect(k)}
                  onFocus={() => inspect(k)}
                  onClick={() => {
                    inspect(k);
                    toggle(k);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="heat-key">
        {metric === "Accuracy" ? (
          <>
            <span className="good">95%+</span>
            <span className="fair">85–&lt;95%</span>
            <span className="poor">Below 85%</span>
            <span className="unknown">Under 10 attempts</span>
          </>
        ) : (
          <>
            0 <i /> {max} {interval ? "ms" : "errors"}{" "}
            {interval && " · Grey means no interval"}
          </>
        )}
        <span className="absent">Unattempted</span>
      </div>
      <p aria-live="polite">
        <kbd>{keyLabel(active)}</kbd>{" "}
        {current
          ? current.total +
            " attempts · " +
            (current.total - current.bad) +
            " correct · " +
            current.bad +
            " errors · " +
            Number(accuracy(current).toFixed(1)) +
            "% accuracy · " +
            (current.avg === null
              ? "No timing sample"
              : current.avg + " ms average")
          : "Unattempted in this session"}
      </p>
    </>
  );
}

const tabs = ["Overview", "Detailed Table", "Keyboard Heatmap"];
function Breakdown({
  rows,
  initial,
  targeted,
}: {
  rows: Row[];
  initial?: string;
  targeted: (keys: string[]) => void;
}) {
  const [tab, choose] = useState(initial ? 1 : 0);
  const [selected, set] = useState<string[]>([]);
  const missed = missedRows(rows)
    .map((r) => r.key)
    .filter(eligible);
  function toggle(k: string) {
    set((prev) =>
      prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k],
    );
  }
  const props = { rows, selected, toggle };
  return (
    <>
      <div role="tablist" aria-label="Key analysis" className="segments">
        {tabs.map((label, i) => (
          <button
            role="tab"
            aria-selected={tab === i}
            id={"tab-" + i}
            aria-controls={"view-" + i}
            tabIndex={tab === i ? 0 : -1}
            key={label}
            onClick={() => choose(i)}
            onKeyDown={(e) => {
              const next = (
                {
                  ArrowLeft: (i + 2) % 3,
                  ArrowRight: (i + 1) % 3,
                  Home: 0,
                  End: 2,
                } as Record<string, number>
              )[e.key];
              if (typeof next === "number") {
                e.preventDefault();
                choose(next);
                document.getElementById("tab-" + next)?.focus();
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {[
        <Overview rows={rows} />,
        <KeyTable {...props} initial={initial} />,
        <SessionHeatmap {...props} />,
      ].map((view, i) => (
        <div
          key={i}
          id={"view-" + i}
          role="tabpanel"
          aria-labelledby={"tab-" + i}
          hidden={tab !== i}
          tabIndex={0}
        >
          {view}
        </div>
      ))}
      <div className="selection-actions">
        <span role="status">{selected.length} selected</span>
        <button disabled={!missed.length} onClick={() => set(missed)}>
          Select missed keys
        </button>
        <button disabled={!selected.length} onClick={() => set([])}>
          Clear selection
        </button>
        <button
          className="on"
          disabled={!selected.length}
          onClick={() => targeted(selected)}
        >
          Practise selected keys
        </button>
      </div>
    </>
  );
}
