import { useMemo, useState } from "react";
import {
  History,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  FileText,
} from "lucide-react";

import { timeLabel } from "../analytics";
import type { Entry } from "../history";
import { practiceLabel } from "../training/analytics";

const columns = [
  "Date",
  "Time",
  "Practice mode",
  "Duration",
  "WPM",
  "Accuracy",
  "Errors",
];
const size = 10;
function field(r: Entry, column: number) {
  if (column === 0) return r.timestamp ?? -1;
  if (column === 1) {
    if (r.timestamp === undefined) return -1;
    const d = new Date(r.timestamp);
    return (
      r.timestamp -
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    );
  }
  return [practiceLabel(r), r.duration, r.wpm, r.accuracy, r.errors][
    column - 2
  ];
}

export function SessionHistory({
  reports,
  legacy,
  review,
}: {
  reports: Entry[];
  legacy: string[];
  review: (r: Entry) => void;
}) {
  const [column, sort] = useState(0);
  const [direction, order] = useState(-1);
  const [page, go] = useState(0);
  const sorted = useMemo(() => {
    if (!column && direction === -1) return reports;
    return reports
      .map((r) => ({ r, v: field(r, column) }))
      .sort(
        (a, b) =>
          direction *
          (typeof a.v === "string"
            ? a.v.localeCompare(String(b.v))
            : a.v - Number(b.v)),
      )
      .map((o) => o.r);
  }, [reports, column, direction]);
  const pages = Math.ceil(sorted.length / size);
  const current = Math.min(page, Math.max(0, pages - 1));
  return (
    <aside className="panel history-records" aria-label="Session history">
      <div className="panel-head">
        <h2>
          <History />
          Session history
        </h2>
        <span className="caption">{sorted.length} selected tests</span>
      </div>
      {sorted.length ? (
        <>
          <table>
            <thead>
              <tr>
                {columns.map((name, i) => {
                  const Icon =
                    i !== column
                      ? ArrowUpDown
                      : direction === 1
                        ? ArrowUp
                        : ArrowDown;
                  return (
                    <th
                      key={name}
                      aria-sort={
                        column === i
                          ? direction === 1
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button
                        onClick={() => {
                          go(0);
                          sort(i);
                          order(column === i ? -direction : 1);
                        }}
                      >
                        {name}
                      </button>
                      <Icon aria-hidden="true" />
                    </th>
                  );
                })}
                <th>Report</th>
              </tr>
            </thead>
            <tbody>
              {sorted.slice(current * size, (current + 1) * size).map((r) => {
                const d =
                  r.timestamp !== undefined ? new Date(r.timestamp) : null;
                const date =
                  d?.toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  }) ?? r.date;
                const time =
                  d?.toLocaleTimeString(undefined, {
                    hour: "numeric",
                    minute: "2-digit",
                  }) ?? "—";
                const fields = [
                  date,
                  time,
                  practiceLabel(r),
                  timeLabel(r.duration),
                  r.wpm,
                  r.accuracy + "%",
                  r.errors,
                ];
                return (
                  <tr key={r.id} onClick={() => review(r)}>
                    {fields.map((v, i) => (
                      <td key={i} data-label={columns[i]}>
                        {v}
                      </td>
                    ))}
                    <td>
                      <button aria-label={"View report " + r.date}>
                        <FileText />
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pages > 1 && (
            <div className="pagination">
              <button disabled={!current} onClick={() => go(current - 1)}>
                <ChevronLeft />
                Previous
              </button>{" "}
              {current + 1} / {pages}{" "}
              <button
                disabled={current === pages - 1}
                onClick={() => go(current + 1)}
              >
                Next
                <ChevronRight />
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="empty">No sessions match these filters.</p>
      )}
      {legacy.length > 0 && (
        <details>
          <summary>
            Earlier scores without detailed reports ({legacy.length})
          </summary>
          {legacy.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
        </details>
      )}
    </aside>
  );
}
