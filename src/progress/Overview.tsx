import {
  Gauge,
  Trophy,
  Crosshair,
  Clock3,
  ListChecks,
  Flame,
  ArrowUpRight,
  ArrowDownRight,
  Lightbulb,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import {
  type comparisons,
  type summary,
  type KeyStats,
  timeLabel,
} from "../analytics";

export function Recommendation({
  keys,
  train,
  empty,
}: {
  keys: KeyStats[];
  train: (keys: string[]) => void;
  empty: boolean;
}) {
  const letters = keys.map((k) => k.key);
  const names = new Intl.ListFormat("en", {
    style: "long",
    type: "conjunction",
  }).format(letters.map((k) => k.toUpperCase()));
  return (
    <div className="summit">
      <div className="eyebrow">
        <Sparkles />
        Next practice
      </div>
      <h2>
        {names ? (
          <>
            Focus on <em>{names}</em>
          </>
        ) : empty ? (
          "Complete your first test"
        ) : (
          "Keep building your accuracy"
        )}
      </h2>
      <p>
        {names
          ? letters.length === 1
            ? "This letter has the highest eligible error rate in your selection. Try a focused drill to improve accuracy."
            : "These letters have the highest error rates in your selection. Practise them together to build accuracy."
          : "Recommendations appear when a letter has at least 10 attempts and a recorded error. Try another range or complete more tests."}
      </p>
      {names && (
        <button className="primary" onClick={() => train(letters)}>
          Practise These Keys <ArrowRight />
        </button>
      )}
    </div>
  );
}

type Summary = ReturnType<typeof summary>;
export function Overview({
  stats,
  compare,
  current,
}: {
  stats: Summary;
  compare: ReturnType<typeof comparisons>;
  current: number;
}) {
  const cards = [
    ["Average WPM", Gauge, stats.wpm.toFixed(1), "wpm", "wpm"],
    ["Best WPM", Trophy, stats.best, "wpm", "best"],
    ["Average accuracy", Crosshair, stats.accuracy.toFixed(1), "%", "accuracy"],
    ["Total practice time", Clock3, timeLabel(stats.duration), "", "duration"],
    [
      "Tests completed",
      ListChecks,
      stats.count,
      stats.count === 1 ? "test" : "tests",
      "count",
    ],
    [
      "Current daily streak",
      Flame,
      current,
      current === 1 ? "day" : "days",
      "streak",
    ],
  ] as const;
  return (
    <>
      <div className="overview-grid">
        {cards.map(([name, Icon, value, unit, key]) => {
          const diff =
            compare && key !== "streak"
              ? compare.recent[key] - compare.older[key]
              : 0;
          const delta =
            key === "duration"
              ? timeLabel(Math.abs(diff))
              : Math.abs(diff).toFixed(1) + (key === "accuracy" ? " pp" : "");
          const Arrow = diff > 0 ? ArrowUpRight : ArrowDownRight;
          return (
            <div key={key} className={"panel stat " + key}>
              <div className="stat-top">
                <Icon />
                {diff !== 0 && Math.abs(diff) >= 0.05 && (
                  <span
                    className={diff > 0 ? "rise" : "fall"}
                    aria-label={(diff > 0 ? "Up " : "Down ") + delta}
                  >
                    <Arrow />
                    {delta}
                  </span>
                )}
              </div>
              <div className="stat-number">
                {stats.count || key === "count" || key === "streak" ? (
                  <>
                    {value} <small>{unit}</small>
                  </>
                ) : (
                  "—"
                )}
              </div>
              <div>{name}</div>
              {key === "streak" && <small>All activity</small>}
            </div>
          );
        })}
      </div>
      {compare && (
        <div className="caption trend-note">
          Arrows compare the latest {compare.half} selected tests with the
          earliest {compare.half}. Accuracy changes use percentage points.
        </div>
      )}
    </>
  );
}
export function Insights({ messages }: { messages: string[] }) {
  return (
    <div className="panel notes">
      <h2>
        <Lightbulb />
        Personal insights
      </h2>
      {messages.length ? (
        messages.map((m) => <p key={m}>{m}</p>)
      ) : (
        <p>
          Complete more tests to see patterns in your speed and accuracy. Trends
          compare at least three tests in each group.
        </p>
      )}
    </div>
  );
}
