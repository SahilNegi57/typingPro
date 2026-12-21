export type Hit = {
  key: string;
  ms: number;
  delay: number | null;
  ok: boolean;
};
export function day(d = new Date()) {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
export function streak(days: number[]) {
  let d = day(),
    n = 0;
  if (!days.includes(d)) d--;
  while (days.includes(d--)) n++;
  return n;
}
export function report(
  events: Hit[],
  duration: number,
  wpm: number,
  accuracy: number,
  mode: string,
) {
  let best = 0,
    run = 0;
  const map = new Map<
    string,
    { key: string; total: number; bad: number; times: number[] }
  >();
  for (const e of events) {
    run = e.ok ? run + 1 : 0;
    best = Math.max(best, run);
    const item = map.get(e.key) ?? {
      key: e.key,
      total: 0,
      bad: 0,
      times: [] as number[],
    };
    item.total++;
    if (!e.ok) item.bad++;
    if (e.delay !== null) item.times.push(e.delay);
    map.set(e.key, item);
  }
  const rows = Array.from(map.values(), (r) => ({
    ...r,
    times: r.times.length,
    avg: r.times.length
      ? Math.round(r.times.reduce((a, b) => a + b, 0) / r.times.length)
      : null,
  })).sort(
    (a, b) => b.bad / b.total - a.bad / a.total || (b.avg ?? 0) - (a.avg ?? 0),
  );
  const weak = rows.filter((r) => r.bad).map((r) => r.key);
  const count = Math.max(1, Math.min(60, Math.floor(duration / 1000))),
    width = Math.max(1, duration) / count;
  const points = Array<number>(count).fill(0);
  for (const e of events)
    if (e.ok) points[Math.min(count - 1, Math.floor(e.ms / width))]++;
  return {
    date: new Date().toLocaleString(),
    duration,
    wpm,
    accuracy,
    mode,
    rows,
    weak,
    best,
    hits: events.length,
    errors: events.filter((e) => !e.ok).length,
    points: points.map((n) => Math.round((n * 12000) / width)),
  };
}
export type Result = ReturnType<typeof report>;
const label = (key: string) => (key === " " ? "Space" : key.toUpperCase());
export function Report({
  r,
  days,
  train,
  again,
}: {
  r: Result;
  days: number[];
  train: () => void;
  again: () => void;
}) {
  const max = Math.max(1, ...r.points),
    secs = r.duration / 1000;
  return (
    <article className="report">
      <small>
        {r.mode} · {r.date}
      </small>
      <h2>Practice complete</h2>
      <div className="summary">
        {[
          [r.wpm, "WPM"],
          [r.accuracy + "%", "Accuracy"],
          [r.errors + " / " + r.hits, "Errors / attempts"],
          [r.best, "Correct in a row"],
          [streak(days), "Day streak"],
        ].map(([v, l]) => (
          <div key={l}>
            <b>{v}</b>
            {l}
          </div>
        ))}
      </div>
      <h3>Speed over time</h3>
      <small>
        Correct presses per interval, in WPM · Peak {Math.max(...r.points)} WPM
      </small>
      <div className="bars">
        {r.points.map((v, j) => (
          <i
            key={j}
            title={
              (((j + 1) * secs) / r.points.length).toFixed(1) +
              " s · " +
              v +
              " WPM"
            }
            style={{ height: (100 * v) / max + "%" }}
          />
        ))}
      </div>
      <small>
        0 s <span style={{ float: "right" }}>{secs.toFixed(1)} s</span>
      </small>
      <h3>Weak keys · {r.weak.map(label).join("  ") || "No mistakes"}</h3>
      <button className="on" onClick={again}>
        New test ↵
      </button>
      {!!r.weak.length && <button onClick={train}>Practise weak keys</button>}
      <h3>Key breakdown</h3>
      <small>
        Sorted by error rate. Timing includes pauses since the previous press,
        excluding the first character. Errors count against the expected key.
      </small>
      <table>
        <thead>
          <tr>
            {["Key", "Attempts", "Errors", "Accuracy", "Avg time"].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {r.rows.map((v) => (
            <tr key={v.key}>
              <td>{label(v.key)}</td>
              <td>{v.total}</td>
              <td>{v.bad}</td>
              <td>{Math.round(100 - (100 * v.bad) / v.total)}%</td>
              <td>{v.avg === null ? "—" : v.avg + " ms"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
