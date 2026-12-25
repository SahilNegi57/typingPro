import { useMemo, useState, type PointerEvent } from "react";
import { Activity } from "lucide-react";
import type { Entry } from "../history";
import { timeLabel } from "../analytics";

const metrics = ["WPM", "Accuracy", "Error rate", "Duration"];
const value = (r: Entry, m: number) =>
  [r.wpm, r.accuracy, (100 * r.errors) / r.hits, r.duration / 1000][m];
function label(r: Entry, sameDay: boolean) {
  if (sameDay)
    return new Date(r.timestamp!).toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  return new Date(r.timestamp!).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

// Preserve real extrema in each interval. The pointer and keyboard still reach every session.
function points(data: number[]) {
  const ids = [0],
    stride = Math.max(1, Math.ceil(data.length / 320));
  for (let i = 1; i < data.length - 1; i += stride) {
    let hi = i,
      lo = i;
    for (let j = i + 1; j < Math.min(i + stride, data.length - 1); j++) {
      if (data[j] > data[hi]) hi = j;
      if (data[j] < data[lo]) lo = j;
    }
    if (lo === hi) ids.push(lo);
    else ids.push(Math.min(lo, hi), Math.max(lo, hi));
  }
  if (data.length > 1) ids.push(data.length - 1);
  return ids;
}
function plot(reports: Entry[], metric: number) {
  const list = reports.filter((r) => r.timestamp !== undefined).reverse();
  const data = list.map((r) => value(r, metric));
  const high = data.reduce((a, b) => Math.max(a, b), 0);
  const max =
    metric === 1 || metric === 2 ? 100 : Math.max(4, Math.ceil(high / 4) * 4);
  const x = (i: number) =>
    list.length < 2 ? 50 : (100 * i) / (list.length - 1);
  const y = (i: number) => 100 - (100 * data[i]) / max;
  const indices = points(data);
  let path = "M" + x(0) + " " + y(0);
  for (let j = 1; j < indices.length; j++) {
    const i = indices[j],
      prev = indices[j - 1],
      dx = (x(i) - x(prev)) * 0.32;
    path +=
      " C" +
      (x(prev) + dx) +
      " " +
      y(prev) +
      " " +
      (x(i) - dx) +
      " " +
      y(i) +
      " " +
      x(i) +
      " " +
      y(i);
  }
  return { list, x, y, path, max };
}

export function PerformanceChart({ reports }: { reports: Entry[] }) {
  const [metric, setMetric] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const { list, x, y, path, max } = useMemo(
    () => plot(reports, metric),
    [reports, metric],
  );
  const n = list.length;
  const index = Math.min(hover ?? n - 1, n - 1);
  const active = list[index];
  const sameDay =
    n > 1 &&
    new Date(list[0].timestamp!).toDateString() ===
      new Date(list[n - 1].timestamp!).toDateString();
  function inspect(e: PointerEvent<HTMLDivElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    if (b.width)
      setHover(
        Math.max(
          0,
          Math.min(
            n - 1,
            Math.round(((n - 1) * (e.clientX - b.left)) / b.width),
          ),
        ),
      );
  }
  const ticks = Array.from(
    new Set([
      0,
      Math.round((n - 1) * 0.25),
      Math.round((n - 1) * 0.5),
      Math.round((n - 1) * 0.75),
      n - 1,
    ]),
  );
  const unit = [" WPM", "%", "%", "s"][metric];
  const info = active
    ? active.date +
      " · " +
      active.mode +
      " · " +
      active.wpm +
      " WPM · " +
      active.accuracy +
      "% accuracy · " +
      timeLabel(active.duration) +
      " · " +
      active.errors +
      " errors"
    : "";
  return (
    <div className="panel chart">
      <div className="panel-head">
        <h2>
          <Activity />
          Performance
        </h2>
        <div className="tabs">
          {metrics.map((m, i) => (
            <button
              key={m}
              aria-pressed={i === metric}
              onClick={() => setMetric(i)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      {!n ? (
        <p className="empty">
          No dated tests in this selection. Finish a test or adjust the filters
          to see your chart.
        </p>
      ) : (
        <>
          <div className="plot">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="gridline"
                style={{ bottom: i * 25 + "%" }}
              >
                <span>
                  {(max * i) / 4}
                  {metric === 0 ? "" : unit}
                </span>
              </div>
            ))}
            {ticks.map((i, j) => (
              <span
                key={i}
                style={{ left: x(i) + "%" }}
                className={
                  "x-label " + (j % 2 && ticks.length > 3 ? "interior" : "")
                }
              >
                {label(list[i], sameDay)}
              </span>
            ))}
            <svg
              className="curve"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="#55efcb" stopOpacity=".28" />
                  <stop offset="1" stopColor="#55efcb" stopOpacity=".01" />
                </linearGradient>
              </defs>
              {n > 1 && (
                <>
                  <path d={path + " L100 100 L0 100Z"} fill="url(#area)" />
                  <path
                    d={path}
                    fill="none"
                    stroke="#65edca"
                    strokeWidth="2.6"
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              )}
            </svg>
            {n <= 45 &&
              list.map((r, i) => (
                <i
                  key={r.id}
                  className="dot"
                  style={{ left: x(i) + "%", top: y(i) + "%" }}
                />
              ))}
            <div
              aria-label={metrics[metric] + " by test"}
              role="slider"
              tabIndex={0}
              aria-valuemin={1}
              aria-valuemax={n}
              aria-valuenow={index + 1}
              aria-valuetext={info}
              className="chart-input"
              onPointerMove={inspect}
              onPointerDown={inspect}
              onFocus={() => setHover((i) => i ?? n - 1)}
              onBlur={() => setHover(null)}
              onPointerLeave={(e) => {
                if (e.currentTarget !== document.activeElement) setHover(null);
              }}
              onKeyDown={(e) => {
                const i = (
                  {
                    ArrowLeft: index - 1,
                    ArrowDown: index - 1,
                    ArrowRight: index + 1,
                    ArrowUp: index + 1,
                    Home: 0,
                    End: n - 1,
                  } as Record<string, number>
                )[e.key];
                if (typeof i === "number") {
                  e.preventDefault();
                  setHover(Math.min(n - 1, Math.max(0, i)));
                }
              }}
            />
            {(hover !== null || n === 1) && (
              <div className="crosshair" style={{ left: x(index) + "%" }}>
                <i className="dot" style={{ top: y(index) + "%" }} />
                <div
                  className="chart-tip"
                  role="tooltip"
                  style={{
                    transform: "translateX(-" + x(index) + "%)",
                    top: y(index) < 50 ? "56%" : "2%",
                  }}
                >
                  <div>{active.date}</div>
                  <span>
                    {active.mode} · {timeLabel(active.duration)}
                  </span>
                  <div>
                    {active.wpm} WPM · {active.accuracy}% accuracy
                  </div>
                  <span>
                    {active.errors} errors ·{" "}
                    {((100 * active.errors) / active.hits).toFixed(1)}% error
                    rate
                  </span>
                </div>
              </div>
            )}
          </div>
          <div className="caption">
            {n === 1
              ? "One dated test. Complete another to see a progression."
              : n +
                " dated tests, oldest to newest. Hover or use the arrow keys to inspect a test."}
          </div>
        </>
      )}
    </div>
  );
}
