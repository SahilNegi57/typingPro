import { useMemo, useState } from "react";
import { ArrowLeft, MountainSnow, SlidersHorizontal } from "lucide-react";
import {
  modes,
  ranges,
  filterReports,
  activity,
  summary,
  comparisons,
  insights,
  keyStats,
  recommendations,
  timed,
  matches,
  timeLabel,
} from "../analytics";
import type { usePracticeHistory } from "../usePracticeHistory";
import type { Entry } from "../history";
import { Overview, Recommendation, Insights } from "./Overview";
import { PerformanceChart } from "./PerformanceChart";
import { KeyboardHeatmap } from "./KeyboardHeatmap";
import { ActivityCalendar } from "./ActivityCalendar";
import { SessionHistory } from "./SessionHistory";
import { DataManagement } from "./DataManagement";
import "./progress.css";
import { categories, levels } from "../training/model";
import { lengths } from "../training/analytics";
import { PracticeBreakdown } from "../results/ResultsDashboard";

type Props = {
  archive: ReturnType<typeof usePracticeHistory>;
  back: () => void;
  train: (keys: string[]) => void;
  reset: () => void;
  review: (r: Entry) => void;
  blocked: boolean;
  warning: boolean;
};
export function ProgressDashboard({
  archive,
  back,
  train,
  review,
  reset,
  blocked,
  warning,
}: Props) {
  const [mode, setMode] = useState(modes[0]);
  const [range, setRange] = useState(ranges[5]);
  const [requestedDuration, setDuration] = useState(0);
  const [content, setContent] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [length, setLength] = useState("");
  const { reports, days } = archive;
  const durations = useMemo(
    () =>
      [
        ...new Set(
          reports
            .filter((r) => timed(r) && matches(r, mode))
            .map((r) => r.duration),
        ),
      ].sort((a, b) => a - b),
    [reports, mode],
  );
  const duration = durations.includes(requestedDuration)
    ? requestedDuration
    : 0;
  const filtered = useMemo(
    () =>
      filterReports(
        reports.filter(
          (r) =>
            mode === "Pages" ||
            ((!content ||
              (content === "Earlier practice"
                ? !r.pages && !r.practice
                : r.practice?.setup.content === content)) &&
              (!difficulty || r.practice?.setup.difficulty === difficulty) &&
              (!length || r.practice?.length === length)),
        ),
        mode,
        range,
        duration,
      ),
    [reports, mode, range, duration, content, difficulty, length],
  );
  const activityData = useMemo(() => activity(reports, days), [reports, days]);
  const { stats, compare, keys, messages, recommended } = useMemo(() => {
    const keys = keyStats(filtered),
      compare = comparisons(filtered);
    return {
      stats: summary(filtered),
      compare,
      keys,
      messages: insights(filtered, keys, compare),
      recommended: recommendations(keys),
    };
  }, [filtered]);
  const filters = [range, mode, duration, content, difficulty, length].join(
    "-",
  );
  return (
    <main className="progress" inert={blocked}>
      <div className="dash">
        <div className="dash-nav">
          <div className="brand">
            <MountainSnow />
            <span>hill<span>Type</span></span>
          </div>
          <button onClick={back}>
            <ArrowLeft />
            Back to Practice
          </button>
        </div>
        <div className="dash-title">
          <h1>Progress</h1>
          <div className="tools filters">
            <SlidersHorizontal />
            <select
              aria-label="Practice mode"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setDuration(0);
              }}
            >
              {modes.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <select
              aria-label="Session range"
              value={range}
              onChange={(e) => setRange(e.target.value)}
            >
              {ranges.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            {mode !== "Pages" && mode !== "Words" && mode !== "Unlimited" && (
              <select
                aria-label="Compare timed durations"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              >
                <option value={0}>All durations</option>
                {durations.map((ms) => (
                  <option key={ms} value={ms}>
                    {timeLabel(ms)} timed
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
        {mode !== "Pages" && (
          <div className="tools filters practice-filters">
            <select
              aria-label="Content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            >
              <option value="">All content</option>
              {[...categories, "Earlier practice"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              aria-label="Difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              <option value="">All difficulties</option>
              {levels.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              aria-label="Practice length"
              value={length}
              onChange={(e) => setLength(e.target.value)}
            >
              <option value="">All lengths</option>
              {lengths.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {(content || difficulty || length) && (
              <button
                onClick={() => {
                  setContent("");
                  setDifficulty("");
                  setLength("");
                }}
              >
                Clear practice filters
              </button>
            )}
          </div>
        )}
        {(archive.warning || warning) && (
          <div className="notice" role="status">
            {archive.warning} {warning && "Preferences could not be saved."}
          </div>
        )}
        {archive.loading && <div role="status">Loading saved history…</div>}
        <Recommendation
          keys={recommended}
          train={train}
          empty={!reports.length}
        />
        <div className="panel-head overview-title">
          <h2>Performance overview</h2>
          <span className="caption">
            {stats.count} of {reports.length} available tests
          </span>
        </div>
        <Overview
          stats={stats}
          compare={compare}
          current={activityData.current}
        />
        {mode === "Pages" && <PageStats reports={filtered} />}
        {filtered.some((r) => r.practice) && (
          <details className="training-details">
            <summary>Practice accuracy by character type</summary>
            <PracticeBreakdown results={filtered} />
          </details>
        )}
        <PerformanceChart reports={filtered} key={"chart" + filters} />
        <div className="split">
          <KeyboardHeatmap
            stats={keys}
            train={train}
            compare={compare}
            key={"heat" + filters}
          />
          <Insights messages={messages} />
        </div>
        <ActivityCalendar data={activityData} />
        <SessionHistory
          reports={filtered}
          legacy={archive.legacy}
          review={review}
          key={"history" + filters}
        />
        <DataManagement archive={archive} reset={reset} />
      </div>
    </main>
  );
}
function PageStats({ reports }: { reports: Entry[] }) {
  const all = reports.flatMap((r) => r.pages ?? []);
  const groups = new Map<string, Entry[]>();
  for (const r of reports) {
    const pages = r.pages!;
    for (const k of ["category", "difficulty"] as const) {
      const labels = new Set(pages.map((p) => p[k]));
      const name =
        (k === "category" ? "Category · " : "Level · ") +
        (labels.size === 1 ? pages[0][k] : "Mixed");
      const group = groups.get(name) ?? [];
      group.push(r);
      groups.set(name, group);
    }
  }
  return (
    <div className="panel">
      <h2>Pages</h2>
      <p>
        {all.filter((p) => p.finished).length} completed passages ·{" "}
        {all.reduce((sum, p) => sum + p.typed, 0)} words typed ·{" "}
        {all.length
          ? Math.round(
              all.reduce((sum, p) => sum + p.percent, 0) / all.length,
            ) + "%"
          : "—"}{" "}
        average passage completion
      </p>
      {[...groups].map(([name, entries]) => {
        const stats = summary(entries);
        return (
          <p key={name}>
            {name} · {stats.count} tests · {stats.wpm.toFixed(1)} WPM ·{" "}
            {stats.accuracy.toFixed(1)}% accuracy · {timeLabel(stats.duration)}
          </p>
        );
      })}
    </div>
  );
}
