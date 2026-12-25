import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { day } from "../Report";
import { type activity, dateLabel, timeLabel } from "../analytics";
export function ActivityCalendar({
  data,
}: {
  data: ReturnType<typeof activity>;
}) {
  const today = day();
  const [range, setRange] = useState(90);
  const [metric, setMetric] = useState<"duration" | "count">("count");
  const [selected, select] = useState(today);
  const yearly = data.earliest !== undefined && data.earliest <= today - 90;
  const length = !yearly && range === 365 ? 90 : range;
  const start = today - length + 1;
  const days = Array.from({ length }, (_, i) => i + start);
  const max = Math.max(
    1,
    ...days.map((d) => data.calendar.get(d)?.[metric] ?? 0),
  );
  const active = selected >= start ? selected : today;
  const stat = data.calendar.get(active);

  const weekday = new Date(start * 86400000).getUTCDay();
  const blocks =
    length === 365
      ? [days.slice(0, 182 - weekday), days.slice(182 - weekday)]
      : [days];
  return (
    <div className="panel activity">
      <div className="panel-head">
        <h2>
          <CalendarDays />
          Practice activity <small>All modes</small>
        </h2>
        <div className="tools">
          <select
            aria-label="Activity metric"
            value={metric}
            onChange={(e) =>
              setMetric(e.target.value === "count" ? "count" : "duration")
            }
          >
            <option value="count">Tests completed</option>
            <option value="duration">Typing duration</option>
          </select>
          <select
            aria-label="Activity range"
            value={length}
            onChange={(e) => {
              setRange(Number(e.target.value));
              select(today);
            }}
          >
            <option value={28}>Last 28 days</option>
            <option value={90}>Last 90 days</option>
            {yearly && <option value={365}>Last year</option>}
          </select>
        </div>
      </div>
      <div className="activity-layout">
        <div>
          <div className="calendar-dates">
            <span>{dateLabel(start)}</span>
            <span>{dateLabel(today)}</span>
          </div>
          <div
            className={"calendar " + (length === 365 ? "year" : "")}
            onKeyDown={(e) => {
              const offset = (
                {
                  ArrowLeft: -7,
                  ArrowRight: 7,
                  ArrowUp: -1,
                  ArrowDown: 1,
                } as Record<string, number>
              )[e.key];
              if (typeof offset === "number") {
                e.preventDefault();
                e.currentTarget
                  .querySelector<HTMLButtonElement>(
                    '[data-day="' +
                      (Number((e.target as HTMLElement).dataset.day) + offset) +
                      '"]',
                  )
                  ?.focus();
              }
            }}
          >
            {blocks.map((block, j) => (
              <div
                className="weeks"
                key={j}
                style={{
                  gridTemplateColumns:
                    "repeat(" +
                    Math.ceil((block.length + (j ? 0 : weekday)) / 7) +
                    ",1fr)",
                }}
              >
                {block.map((d, i) => {
                  const item = data.calendar.get(d);
                  const level =
                    item === null
                      ? "recorded"
                      : "level" + Math.ceil((4 * (item?.[metric] ?? 0)) / max);
                  return (
                    <button
                      key={d}
                      data-day={d}
                      tabIndex={d === active ? 0 : -1}
                      aria-label={dateLabel(d)}
                      aria-pressed={active === d}
                      style={
                        !j && !i ? { gridRowStart: weekday + 1 } : undefined
                      }
                      className={level}
                      onClick={() => select(d)}
                      onFocus={() => select(d)}
                      onMouseEnter={() => select(d)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
          <div className="legend">
            Less{" "}
            {[0, 1, 2, 3, 4].map((n) => (
              <span className={"level" + n} key={n} />
            ))}{" "}
            More{" "}
            {Array.from(data.calendar.values()).includes(null) && (
              <>
                <span className="recorded" />
                Active day only
              </>
            )}
          </div>
        </div>
        <div className="day-info" aria-live="polite">
          <h3>{dateLabel(active)}</h3>
          {stat ? (
            <>
              <p>
                {stat.count} {stat.count === 1 ? "test" : "tests"} ·{" "}
                {timeLabel(stat.duration)}
              </p>
              <p>
                {stat.wpm.toFixed(1)} WPM · {stat.accuracy.toFixed(1)}% accuracy
              </p>
            </>
          ) : (
            <p>
              {stat === null
                ? "Practice recorded. No session details available."
                : "No recorded tests."}
            </p>
          )}
        </div>
      </div>
      <div className="key-numbers activity-stats">
        <div>
          Current streak
          <span>
            {data.current} {data.current === 1 ? "day" : "days"}
          </span>
        </div>
        <div>
          Longest streak
          <span>
            {data.longest} {data.longest === 1 ? "day" : "days"}
          </span>
        </div>
        <div>
          Active days<span>{data.total}</span>
        </div>
        <div>
          Most tests in a day
          <span>
            {data.most === undefined
              ? "—"
              : dateLabel(data.most) +
                " · " +
                data.calendar.get(data.most)!.count}
          </span>
        </div>
      </div>
      <div className="caption">
        All recorded activity. Daily totals use available detailed reports.{" "}
        {metric === "duration"
          ? "Brighter days have more typing time."
          : "Brighter days have more tests."}
      </div>
    </div>
  );
}
