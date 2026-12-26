import {
  useId,
  useMemo,
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  type PointerEvent,
} from "react";
import { ResultHint } from "./ResultHint";
import { X } from "lucide-react";
import type { Result } from "../Report";
import { keyLabel, sample } from "./metrics";

const seconds = (ms: number) => String(Number((ms / 1000).toFixed(3)));
const display = (n: number | null) => n ?? "—";

function chart(r: Result, wpm: boolean, rawVisible: boolean) {
  const { rhythm, duration } = r;
  const count = rhythm ? Math.ceil(duration / 1000) : r.points.length;
  function point(index: number) {
    if (rhythm) return sample(rhythm, duration, index);
    return {
      end: ((index + 1) * duration) / count,
      wpm: r.points[index],
      raw: null,
      burst: null,
      accuracy: null,
      cumulative: null,
      misses: [],
    };
  }

  // Limit path complexity while keeping every second addressable with the slider.
  const points: ReturnType<typeof point>[] = [];
  const stride = Math.max(1, Math.ceil(count / 1200));
  // Include extremes even if a burst occurs between displayed samples.
  const indices = new Set<number>([count - 1]);
  for (let i = 0; i < count - 1; i += stride) indices.add(i);
  if (stride > 1 && rhythm) {
    let highestWpm = 0,
      highestRaw = 0,
      peakIndex = 0,
      rawIndex = 0;
    for (const [i] of rhythm.totals) {
      const p = point(i);
      if (p.wpm > highestWpm) {
        highestWpm = p.wpm;
        peakIndex = i;
      }
      if ((p.raw ?? 0) > highestRaw) {
        highestRaw = p.raw ?? 0;
        rawIndex = i;
      }
    }
    indices.add(peakIndex);
    indices.add(rawIndex);
  }
  for (const i of [...indices].sort((a, b) => a - b)) points.push(point(i));
  const high = points.reduce(
    (v, p) => Math.max(v, wpm ? p.wpm : 0, rawVisible ? (p.raw ?? 0) : 0),
    0,
  );
  const step = high <= 40 ? 5 : high <= 160 ? 10 : 50;
  const max = Math.max(4 * step, Math.ceil(high / (4 * step)) * 4 * step);
  const x = (ms: number) => (duration ? (100 * ms) / duration : 0);
  const y = (rate: number) => 100 - (100 * rate) / max;
  function path(raw: boolean) {
    return points
      .map((p, i) => (i ? "L" : "M") + x(p.end) + " " + y(raw ? p.raw! : p.wpm))
      .join(" ");
  }
  return {
    count,
    point,
    max,
    x,
    y,
    primary: wpm ? path(false) : "",
    raw: rhythm && rawVisible ? path(true) : "",
    start: x(points[0].end),
  };
}

// Pack whole seconds into equally spaced slots when badges would collide.
export function markers(r: Result, width: number) {
  const marks: { start: number; end: number; misses: [number, string][] }[] =
    [];
  if (!r.rhythm) return marks;
  const count = Math.ceil(r.duration / 1000);
  const slot = r.errors > 99 ? 46 : r.errors > 9 ? 34 : 26;
  const span = width
    ? Math.max(1, Math.ceil(count / Math.max(1, Math.floor(width / slot))))
    : 1;
  for (const miss of r.rhythm.misses) {
    const second = Math.min(count - 1, Math.floor(miss[0] / 1000));
    const start = Math.floor(second / span) * span;
    if (marks.at(-1)?.start !== start)
      marks.push({ start, end: Math.min(start + span, count) - 1, misses: [] });
    marks.at(-1)!.misses.push(miss);
  }
  return marks;
}

export function PerformanceTimeline({ r }: { r: Result }) {
  const id = useId();
  const plot = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, select] = useState<number | null>(null);
  const [visible, toggle] = useState([true, true, true]);
  const [wpm, rawVisible, errors] = visible;
  const [group, setGroup] = useState<number | null>(null);
  const { count, point, max, x, y, primary, raw, start } = useMemo(
    () => chart(r, wpm, rawVisible),
    [r, wpm, rawVisible],
  );
  const marks = useMemo(() => markers(r, width), [r, width]);
  const mark =
    errors && group !== null
      ? marks.find((m) => m.start <= group && group <= m.end)
      : undefined;
  const index = mark?.end ?? hover ?? count - 1;
  const p = point(index);
  const left = x(p.end);
  const missed = new Map<string, number>();
  for (const [, k] of mark?.misses ?? p.misses)
    missed.set(k, (missed.get(k) ?? 0) + 1);
  const keys = [...missed]
    .map(([k, n]) => keyLabel(k) + (mark || n > 1 ? " × " + n : ""))
    .join(", ");
  const last = point(count - 1);
  const available = r.duration > 0;
  const title =
    mark && mark.start !== mark.end
      ? mark.start + "–" + seconds(p.end) + " s · end rates"
      : (r.rhythm ? "Second " : "Interval ") +
        (r.rhythm ? seconds(p.end) : index + 1) +
        " / " +
        (r.rhythm ? seconds(r.duration) : count);
  const rows: [string, string | number][] = [];
  if (wpm) rows.push([r.rhythm ? "WPM" : "Correct WPM", p.wpm]);
  if (r.rhythm) {
    if (rawVisible) rows.push(["Raw · 3s", display(p.raw)]);
    if (wpm) rows.push(["Burst", display(p.burst)]);
    rows.push(["Accuracy", p.accuracy === null ? "—" : p.accuracy + "%"]);
    if (errors) {
      rows.push(
        ["Interval errors", mark?.misses.length ?? p.misses.length],
        ["Total errors", p.cumulative!],
      );
      if (keys)
        rows.push([missed.size > 1 ? "Missed keys" : "Missed key", keys]);
    }
  }

  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const inspecting = hover !== null;
  useLayoutEffect(() => {
    const el = tip.current;
    if (!el) return;
    const parent = plot.current!;
    function position() {
      const bounds = parent.getBoundingClientRect();
      const half = el!.offsetHeight / 2;
      const center = Math.max(
        half + 8,
        Math.min(window.innerHeight - half - 8, bounds.top + bounds.height / 2),
      );
      el!.style.top = center - bounds.top + "px";
    }
    position();
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    return () => {
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
    };
  }, [hover, width, group]);
  useEffect(() => {
    if (!inspecting) return;
    function dismiss(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        select(null);
        setGroup(null);
      }
    }
    function outside(e: globalThis.PointerEvent) {
      if (!plot.current?.contains(e.target as Node)) {
        select(null);
        setGroup(null);
      }
    }
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", outside);
    };
  }, [inspecting]);

  function inspect(e: PointerEvent<HTMLDivElement>) {
    const bounds = e.currentTarget.getBoundingClientRect();
    const ms =
      Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width)) *
      r.duration;
    const marker = (e.target as Element).closest<HTMLElement>("[data-miss]");
    setGroup(marker ? Number(marker.dataset.miss) : null);
    const nearest = marker
      ? Number(marker.dataset.miss)
      : !r.rhythm
        ? Math.round((ms * count) / r.duration) - 1
        : ms >= ((count - 1) * 1000 + r.duration) / 2
          ? count - 1
          : Math.round(ms / 1000) - 1;
    select(Math.min(count - 1, Math.max(0, nearest)));
  }
  const ticks = width < 400 ? 3 : r.duration === 30000 ? 6 : 5;
  const tipWidth = Math.min(missed.size > 4 ? 310 : 204, width || 204);
  const offset = (width * left) / 100;
  const tipLeft =
    offset > tipWidth + 14
      ? offset - tipWidth - 14
      : Math.max(0, Math.min(offset + 14, width - tipWidth));
  return (
    <div className="rhythm">
      <div className="rhythm-head">
        <h3>Typing rhythm</h3>
        {available && (
          <div className="rhythm-key">
            {r.rhythm ? (
              ["WPM", "Raw · 3s", "Errors"].map((label, i) => {
                const locked =
                  visible[i] &&
                  !visible.some(
                    (shown, j) => j !== i && shown && (j !== 2 || r.errors > 0),
                  );
                return (
                  <ResultHint
                    key={label}
                    text={
                      locked
                        ? "Keep at least one series visible"
                        : "Toggle " + label
                    }
                  >
                    <button
                      aria-pressed={visible[i]}
                      aria-disabled={locked}
                      onClick={() => {
                        if (!locked) {
                          toggle(visible.map((v, j) => (i === j ? !v : v)));
                          select(null);
                          setGroup(null);
                        }
                      }}
                    >
                      {i === 2 && <X aria-hidden />}
                      {label}
                    </button>
                  </ResultHint>
                );
              })
            ) : (
              <span>Correct attempts · WPM</span>
            )}
          </div>
        )}
      </div>
      {!available ? (
        <p className="rhythm-help">
          This test was too short to measure a timeline.
        </p>
      ) : (
        <>
          <div
            className={
              "rhythm-plot" + (!wpm && !rawVisible ? " errors-only" : "")
            }
            ref={plot}
            role="slider"
            tabIndex={0}
            aria-label="Typing rhythm in words per minute"
            aria-describedby={id + "-help"}
            aria-valuemin={1}
            aria-valuemax={count}
            aria-valuenow={index + 1}
            aria-valuetext={
              title + ". " + rows.map(([name, v]) => name + " " + v).join(". ")
            }
            onPointerMove={inspect}
            onPointerDown={inspect}
            onPointerLeave={(e) => {
              if (e.pointerType !== "touch") {
                select(null);
                setGroup(null);
              }
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(":focus-visible"))
                select((i) => i ?? 0);
            }}
            onBlur={() => {
              select(null);
              setGroup(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                return;
              }
              if (
                errors &&
                marks.length &&
                (e.key === "ArrowUp" || e.key === "ArrowDown")
              ) {
                e.preventDefault();
                const current = mark ? marks.indexOf(mark) : -1;
                const next =
                  marks[
                    e.key === "ArrowDown"
                      ? (current + 1) % marks.length
                      : current <= 0
                        ? marks.length - 1
                        : current - 1
                  ];
                setGroup(next.start);
                select(next.end);
                return;
              }
              const target = (
                {
                  ArrowLeft: index - 1,
                  ArrowRight: index + 1,
                  Home: 0,
                  End: count - 1,
                } as Record<string, number>
              )[e.key];
              if (typeof target === "number") {
                e.preventDefault();
                setGroup(null);
                select(Math.min(count - 1, Math.max(0, target)));
              }
            }}
          >
            {!wpm && !rawVisible && (
              <div className="only-label">
                {r.errors} {r.errors === 1 ? "error" : "errors"} · inspect the
                markers below
              </div>
            )}
            {(wpm || rawVisible) &&
              [0, 1, 2, 3, 4].map((i) => (
                <div
                  className="rhythm-grid"
                  key={i}
                  style={{ bottom: i * 25 + "%" }}
                >
                  <span>
                    {i === 4 ? (
                      <>
                        {max}
                        <small> WPM</small>
                      </>
                    ) : (
                      (i * max) / 4
                    )}
                  </span>
                </div>
              ))}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#65f3ce" stopOpacity=".26" />
                  <stop offset="1" stopColor="#65f3ce" stopOpacity=".01" />
                </linearGradient>
              </defs>
              {wpm && (
                <path
                  d={primary + " L100 100 L" + start + " 100Z"}
                  fill={"url(#" + id + ")"}
                />
              )}
              {raw && (
                <path
                  d={raw}
                  stroke="#97baff"
                  strokeWidth="2"
                  fill="none"
                  strokeDasharray="5 5"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {wpm && (
                <path
                  d={primary}
                  fill="none"
                  stroke="#6bf4d1"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
            {wpm && (
              <i
                className="rhythm-point"
                style={{ left: "100%", top: y(last.wpm) + "%" }}
              />
            )}
            {rawVisible && count === 1 && last.raw !== null && (
              <i
                className="rhythm-point raw"
                style={{ left: "100%", top: y(last.raw) + "%" }}
              />
            )}
            {errors &&
              marks.map((m, i) => (
                <span
                  key={i}
                  data-miss={m.start}
                  className="error-cross"
                  style={{
                    left:
                      x(
                        (m.start * 1000 +
                          Math.min((m.end + 1) * 1000, r.duration)) /
                          2,
                      ) + "%",
                    top: "calc(100% + 14px)",
                  }}
                >
                  ×{m.misses.length > 1 && <sup>{m.misses.length}</sup>}
                </span>
              ))}
            {Array.from({ length: ticks + 1 }, (_, i) => (
              <span
                className="rhythm-time"
                key={i}
                style={{ left: (i * 100) / ticks + "%" }}
              >
                {Number(
                  ((r.duration * i) / ticks / 1000).toFixed(
                    r.duration < 1000 ? 3 : r.duration < 10000 ? 2 : 1,
                  ),
                )}
                s
              </span>
            ))}
            {inspecting && (
              <>
                <div className="rhythm-guide" style={{ left: left + "%" }} />
                {wpm && (
                  <i
                    className="rhythm-point"
                    style={{ left: left + "%", top: y(p.wpm) + "%" }}
                  />
                )}
                {rawVisible && p.raw !== null && (
                  <i
                    className="rhythm-point raw"
                    style={{ left: left + "%", top: y(p.raw) + "%" }}
                  />
                )}
                <div
                  ref={tip}
                  role="tooltip"
                  className="rhythm-tooltip"
                  style={{ width: tipWidth, left: tipLeft }}
                >
                  <div>{title}</div>
                  {rows.map(([name, value]) => (
                    <div
                      key={name}
                      data-error={/errors|Missed/.test(name)}
                      data-keys={name.startsWith("Missed")}
                    >
                      <span>{name}</span>
                      <span>{value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <p className="rhythm-help" id={id + "-help"}>
            {r.rhythm
              ? "Hover, tap or use ← → for seconds" +
                (errors && marks.length ? " · ↑ ↓ for errors" : "")
              : "Earlier report · Only correct attempts per interval were recorded. Cumulative speed and error times are unavailable."}
          </p>
        </>
      )}
    </div>
  );
}
