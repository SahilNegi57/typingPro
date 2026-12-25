import { useState } from "react";
import { Keyboard, ArrowRight } from "lucide-react";
import { rows } from "../practice";
import { accuracyBand, type KeyStats, type comparisons } from "../analytics";

export function KeyboardHeatmap({
  stats,
  compare,
  train,
}: {
  stats: Map<string, KeyStats>;
  compare: ReturnType<typeof comparisons>;
  train: (keys: string[]) => void;
}) {
  const [metric, choose] = useState("Accuracy");
  const [selection, select] = useState<string[]>([]);
  const key = selection.at(-1);
  const selected = key ? stats.get(key) : undefined;
  const older = key ? compare?.olderKeys.get(key) : undefined;
  const recent = key ? compare?.recentKeys.get(key) : undefined;
  const change =
    older && recent && older.total >= 10 && recent.total >= 10
      ? recent.accuracy - older.accuracy
      : null;
  const measure = (k: KeyStats) =>
    metric === "Error frequency" ? k.bad : k.avg;
  const max = Math.max(
    0,
    ...Array.from(stats.values(), (k) => measure(k) ?? 0),
  );
  return (
    <div className="panel heat">
      <div className="panel-head">
        <h2>
          <Keyboard />
          Keyboard heatmap
        </h2>
        <select
          aria-label="Keyboard metric"
          value={metric}
          onChange={(e) => choose(e.target.value)}
        >
          {["Accuracy", "Average response time", "Error frequency"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <div className="key-matrix">
        {rows.map((row) => (
          <div key={row}>
            {[...row].map((c) => {
              const k = stats.get(c);
              const accuracy = metric === "Accuracy";
              const value = k ? measure(k) : null;
              const tone = accuracy
                ? accuracyBand(k)
                : value === null
                  ? "unknown"
                  : "intensity level" + Math.ceil((4 * value) / (max || 1));
              const detail = !k
                ? "No attempts"
                : accuracy
                  ? k.accuracy.toFixed(1) + "% accuracy"
                  : value === null
                    ? "No timing samples"
                    : Math.round(value) +
                      (metric === "Error frequency" ? " errors" : " ms");
              return (
                <button
                  key={c}
                  title={c.toUpperCase() + " · " + detail}
                  aria-pressed={selection.includes(c)}
                  aria-label={"Select " + c.toUpperCase()}
                  className={tone}
                  onClick={() =>
                    select(
                      selection.includes(c)
                        ? selection.filter((s) => s !== c)
                        : [...selection, c],
                    )
                  }
                >
                  {c.toUpperCase()}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="legend">
        {metric === "Accuracy" ? (
          <>
            <span className="good" />
            95%+
            <span className="fair" />
            85% to under 95%
            <span className="poor" />
            Below 85%
            <span className="unknown" />
            Under 10 attempts
          </>
        ) : max ? (
          <>
            0{" "}
            {[0, 1, 2, 3, 4].map((n) => (
              <span className={"intensity level" + n} key={n} />
            ))}{" "}
            {Math.round(max)} {metric === "Error frequency" ? "errors" : "ms"} ·
            Grey means no data
          </>
        ) : metric === "Error frequency" ? (
          "No recorded errors"
        ) : (
          "No measured delays above zero"
        )}
      </div>
      {key ? (
        <div className="key-detail">
          <div className="key-numbers">
            {[
              ["Key", key.toUpperCase()],
              ["Attempts", selected?.total ?? 0],
              ["Correct", selected ? selected.total - selected.bad : 0],
              ["Incorrect", selected?.bad ?? 0],
              ["Accuracy", selected ? selected.accuracy.toFixed(1) + "%" : "—"],
              [
                "Avg interval",
                selected?.avg != null ? Math.round(selected.avg) + " ms" : "—",
              ],
            ].map(([label, value]) => (
              <div key={label}>
                {label}
                <span>{value}</span>
              </div>
            ))}
          </div>
          {change !== null && (
            <p className="caption">
              Accuracy change between the earliest and latest {compare?.half}{" "}
              tests · {change > 0 ? "+" : ""}
              {change.toFixed(1)} percentage points
            </p>
          )}
          <div className="tools">
            <button className="primary" onClick={() => train(selection)}>
              {selection.length === 1
                ? "Practise This Key"
                : "Practise " + selection.length + " keys"}
              <ArrowRight />
            </button>
            <button onClick={() => select([])}>Clear selection</button>
          </div>
        </div>
      ) : (
        <p className="caption">
          Select a letter to see its details. Select more to practise them
          together.
        </p>
      )}
    </div>
  );
}
