import { createRoot } from "react-dom/client";
import { useEffect, useState as state, useRef } from "react";
import {
  Maximize,
  SlidersHorizontal,
  Timer,
  AlignLeft,
  Keyboard,
  Volume2,
  PanelsTopLeft,
  RotateCcw,
  ChevronDown,
  X,
} from "lucide-react";
import { passage, click, validKeys, type KeyDrill } from "./practice";
import "./style.css";
import { Report, day, report, streak, type Hit, type Result } from "./Report";
const duration = (n: number) => (n < 60 ? n + " sec" : n / 60 + " min");

const defaults = {
  theme: "Alpine Glass",
  sound: "Mechanical",
  volume: 70,
  keyboard: true,
  size: 36,
  dim: 25,
  stats: true,
};
function read<T>(key: string, f: T): T {
  try {
    return JSON.parse(localStorage.getItem("tp:" + key) ?? "null") ?? f;
  } catch {
    return f;
  }
}
function save(key: string, data: unknown) {
  try {
    localStorage.setItem("tp:" + key, JSON.stringify(data));
  } catch {}
}
function App() {
  const [p, set] = state(() => ({
      ...defaults,
      ...read("settings", defaults),
    })),
    [panel, open] = state(""),
    [focus, F] = state(false);
  const [history, H] = state<string[]>(() => read("history", [])),
    [profiles, P] = state<{ name: string; p: typeof defaults }[]>(() =>
      read("profiles", []),
    );
  const [mode, M] = state("Time"),
    [limit, L] = state(60),
    [activeDrill, setActiveDrill] = state<KeyDrill>({
      keys: "asdfjkl",
      strategy: "custom",
    }),
    [draft, setDraft] = state(activeDrill),
    [text, T] = state(() => passage("Time", 60, activeDrill.keys));
  const [typed, U] = state(""),
    [start, S] = state(0),
    [elapsed, E] = state(0),
    [done, D] = state(false),
    [hits, A] = state(0),
    [errors, B] = state(0);
  const events = useRef<Hit[]>([]),
    last = useRef(0);
  const [review, reviewSet] = state<Result | null>(null);
  const [days, daysSet] = state<number[]>(() => read("days", [])),
    [reports, store] = state<Result[]>(() => read("reports", [])),
    [selected, selectResult] = state<Result | null>(null);
  const current = useRef<HTMLSpanElement>(null);
  const i = typed.length,
    correct = [...typed].filter((c, j) => c === text[j]).length;
  const offset =
    i < 300 ? 0 : text.lastIndexOf(" ", Math.floor(i / 300) * 300 - 150) + 1;
  const speed = elapsed
      ? Math.round((correct * 12000) / Math.max(1000, elapsed))
      : 0,
    accuracy = hits ? Math.round((100 * (hits - errors)) / hits) : 100;
  function reset(m = mode, n = limit, drill = activeDrill) {
    if (m === "Keys" && !validKeys(drill.keys)) return;
    const next = passage(m, n, drill.keys, drill.strategy);
    if (!next.trim()) return;
    if (m === "Keys") setActiveDrill(drill);
    events.current = [];
    last.current = 0;
    selectResult(null);
    window.scrollTo(0, 0);
    M(m);
    L(n);
    T(next);
    U("");
    S(0);
    E(0);
    D(false);
    A(0);
    B(0);
    open("");
  }
  function trainWeak(weak: string[], preview = false) {
    const keys = weak.filter((key) => /^[a-z]$/.test(key)).join("");
    if (!keys) {
      // Keep the last letter selection available when practising only Space.
      if (weak.includes(" "))
        reset("Keys", 25, { keys: activeDrill.keys, strategy: "spacing" });
      return;
    }
    if (preview) {
      setDraft({ keys, strategy: "weak" });
      open("Keys");
    } else reset("Keys", 25, { keys, strategy: "weak" });
  }
  useEffect(() => save("settings", p), [p]);
  useEffect(() => {
    const el = current.current;
    if (el?.parentElement) el.parentElement.scrollTop = el.offsetTop;
  }, [i, text, p.size, p.keyboard]);
  useEffect(() => {
    if (!start || done) return;
    const tick = () => {
      const ms = performance.now() - start;
      if (mode === "Time" && ms >= limit * 1000) {
        E(limit * 1000);
        D(true);
      } else E(ms);
    };
    const id = setInterval(tick, 80);
    return () => clearInterval(id);
  }, [start, done]);
  useEffect(() => {
    if (done && text.trim() && events.current.length) {
      open("");
      F(false);
      const result = report(
        events.current,
        elapsed,
        speed,
        accuracy,
        mode === "Time" ? duration(limit) : mode + " · " + limit,
      );
      const list = [result, ...reports].slice(0, 30);
      const dates = [...new Set([...days, day()])];
      daysSet(dates);
      save("days", dates);
      store(list);
      save("reports", list);
      selectResult(result);
      window.scrollTo(0, 0);
      const h = [
        new Date().toLocaleString() +
          " · " +
          mode +
          " · " +
          speed +
          " WPM · " +
          accuracy +
          "%",
        ...history,
      ].slice(0, 30);
      H(h);
      save("history", h);
    }
  }, [done]);
  function type(c: string) {
    if (panel || done) return;
    const now = performance.now();
    if (start && mode === "Time" && now - start >= limit * 1000) return;
    if (c === "Backspace") {
      last.current = now;
      void click(p.sound, c, p.volume);
      U(typed.slice(0, -1));
      return;
    }
    if (c.length !== 1) return;

    if (start && mode === "Time" && now - start >= limit * 1000) return;
    events.current.push({
      key: text[i],
      ok: c === text[i],
      delay: start ? now - last.current : null,
      ms: start ? now - start : 0,
    });
    last.current = now;
    if (!start) S(now);
    U(typed + c);
    A(hits + 1);
    if (c !== text[i]) B(errors + 1);
    if (mode === "Time" && i + 1 === text.length)
      T(text + " " + passage("Time", limit, activeDrill.keys));
    else if (i + 1 === text.length) {
      E(now - start);
      D(true);
    }
    void click(p.sound, c, p.volume);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        open("");
        F(false);
        return;
      }
      if (panel || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      if (
        e.key === "Enter" &&
        done &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        reset();
        return;
      }
      if (
        e.key === " " &&
        e.target instanceof HTMLButtonElement &&
        e.target.matches(":focus-visible")
      )
        return;
      if (e.key.length === 1 || e.key === "Backspace") {
        e.preventDefault();
        type(e.key);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function row(r: string, select = false) {
    return (
      <div className="row" key={r}>
        {[...r].map((c) => (
          <button
            key={c}
            className={(select ? draft.keys.includes(c) : text[i] === c) ? "on" : ""}
            onClick={() =>
              select
                ? setDraft({
                    ...draft,
                    keys: draft.keys.includes(c)
                      ? draft.keys.replace(c, "")
                      : draft.keys + c,
                  })
                : type(c)
            }
          >
            {c === " " ? "space" : c === "←" ? "⌫" : c}
          </button>
        ))}
      </div>
    );
  }
  const board = (select = false) =>
    ["qwertyuiop", "asdfghjkl", "zxcvbnm"].map((r) => row(r, select));
  return (
    <main
      className={p.theme.split(" ")[0]}
      style={{ backgroundColor: "rgba(0,10,23," + p.dim / 100 + ")" }}
      onClickCapture={(e) => {
        if (e.target instanceof Element) e.target.closest("button")?.blur();
      }}
    >
      <header>
        <strong>TypingPRo</strong>
        <button className="active" onClick={() => reset()}>
          Practice
        </button>
        {["Progress", "Profiles"].map((t) => (
          <button key={t} onClick={() => open(t)}>
            {t}
          </button>
        ))}
        <button className="theme" onClick={() => open("Theme")}>
          {p.theme}
          <ChevronDown />
        </button>
        <button onClick={() => F(true)}>
          <Maximize />
          Focus
        </button>
        <button onClick={() => open("Customize")}>
          <SlidersHorizontal />
          Customize
        </button>
      </header>
      <section>
        {p.stats && !done && (
          <div className="glass metrics">
            <span>
              <b>
                {mode === "Time"
                  ? new Date((limit - Math.floor(elapsed / 1000)) * 1000)
                      .toISOString()
                      .slice(14, 19)
                  : typed.trim().split(/ +/).filter(Boolean).length +
                    "/" +
                    limit}
              </b>{" "}
              {mode === "Time" ? "left" : "words"}
            </span>
            <span>
              <b>{speed}</b> WPM
            </span>
            <span>
              <b>{accuracy}%</b> accuracy
            </span>
          </div>
        )}
        {done ? (
          selected && (
            <Report
              r={selected}
              days={days}
              again={() => reset()}
              train={() => trainWeak(selected.weak)}
            />
          )
        ) : (
          <>
            <div
              className="copy"
              aria-label="Typing passage"
              style={{ fontSize: "min(" + p.size + "px, 5vw)" }}
              key={text.slice(0, 80)}
            >
              {[...text.slice(offset, i + 240)].map((c, idx) =>
                ((j: number) => (
                  <span
                    key={j}
                    ref={j === i ? current : null}
                    className={
                      j === i
                        ? "caret"
                        : j < i
                          ? typed[j] === c
                            ? "right"
                            : "wrong"
                          : ""
                    }
                  >
                    {c}
                  </span>
                ))(idx + offset),
              )}
            </div>
            {p.keyboard && !focus && (
              <div className="board">
                {board()}
                <div className="row">
                  <button onClick={() => type(" ")} style={{ width: "55%" }}>
                    space
                  </button>
                  <button onClick={() => type("Backspace")}>⌫</button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
      <footer className="glass">
        {["Time", "Words", "Keys", "Sound", "Layout"].map((m, j) => {
          const Icon = [Timer, AlignLeft, Keyboard, Volume2, PanelsTopLeft][j];
          return (
            <button
              key={m}
              className={mode === m ? "selected" : ""}
              onClick={() => {
                if (m === "Keys")
                  setDraft({ keys: activeDrill.keys, strategy: "custom" });
                open(m);
              }}
            >
              <Icon />
              {m}{" "}
              {m === "Sound"
                ? "· " + p.sound
                : mode === m
                  ? m === "Time"
                    ? duration(limit)
                    : limit
                  : ""}
            </button>
          );
        })}
        <button aria-label="Restart" title="Restart" onClick={() => reset()}>
          <RotateCcw />
        </button>
      </footer>
      {focus && <style>{"header,footer.glass{visibility:hidden}"}</style>}
      {focus && (
        <button className="exit" onClick={() => F(false)}>
          Exit focus · Esc
        </button>
      )}
      {panel && (
        <aside onClick={() => open("")}>
          <article
            style={panel === "Review" ? { width: "min(96vw,930px)" } : {}}
            onClick={(e) => e.stopPropagation()}
          >
            <button style={{ float: "right" }} onClick={() => open("")}>
              <X />
            </button>
            <h2>{panel}</h2>
            {panel === "Review" && review && (
              <Report
                r={review}
                days={days}
                again={() => reset()}
                train={() => trainWeak(review.weak, true)}
              />
            )}
            {["Time", "Words"].includes(panel) &&
              (panel === "Time"
                ? [15, 30, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600]
                : [10, 25, 50, 100, 250, 500]
              ).map((n) => (
                <button key={n} onClick={() => reset(panel, n)}>
                  {panel === "Time" ? duration(n) : n + " words"}
                </button>
              ))}
            {panel === "Keys" && (
              <>
                <p>
                  {draft.strategy === "weak"
                    ? "Practise the selected letters evenly in 25 groups."
                    : "Choose letters for a 25-group drill. Letter groups supplement matching words."}
                </p>
                {board(true)}
                <button onClick={() => setDraft({ ...draft, keys: "" })}>Clear</button>
                <button
                  disabled={!validKeys(draft.keys)}
                  className="on"
                  onClick={() => reset("Keys", 25, draft)}
                >
                  Start · {draft.keys.length} selected
                </button>
              </>
            )}
            {["Sound", "Customize"].includes(panel) && (
              <>
                <h3>Keystroke sound</h3>
                <p>
                  Mechanical uses Holy Panda recordings. Select a sound to
                  preview it.
                </p>
                <label>
                  Volume {p.volume}%{" "}
                  <input
                    type="range"
                    value={p.volume}
                    onChange={(e) => set({ ...p, volume: +e.target.value })}
                  />
                </label>
                <br />
                {["Mechanical", "Silent", "Creamy", "Thock", "Clicky"].map(
                  (sound) => (
                    <button
                      key={sound}
                      className={p.sound === sound ? "on" : ""}
                      onClick={() => {
                        set({ ...p, sound });
                        void click(sound, "a", p.volume);
                      }}
                    >
                      {sound}
                    </button>
                  ),
                )}
              </>
            )}
            {["Theme", "Customize"].includes(panel) && (
              <>
                <h3>Appearance</h3>
                {["Alpine Glass", "Midnight", "Dusk"].map((theme) => (
                  <button
                    key={theme}
                    className={p.theme === theme ? "on" : ""}
                    onClick={() => set({ ...p, theme })}
                  >
                    {theme}
                  </button>
                ))}
              </>
            )}
            {["Layout", "Customize"].includes(panel) && (
              <>
                <h3>Layout</h3>
                <button onClick={() => set({ ...p, keyboard: !p.keyboard })}>
                  Keyboard · {p.keyboard ? "On" : "Off"}
                </button>
                <button onClick={() => set({ ...p, stats: !p.stats })}>
                  Stats · {p.stats ? "On" : "Off"}
                </button>
                <p>
                  Text size{" "}
                  <input
                    type="range"
                    min="22"
                    max="52"
                    value={p.size}
                    onChange={(e) => set({ ...p, size: +e.target.value })}
                  />
                </p>
                <p>
                  Dim background{" "}
                  <input
                    type="range"
                    max="90"
                    value={p.dim}
                    onChange={(e) => set({ ...p, dim: +e.target.value })}
                  />
                </p>
                <button onClick={() => set(defaults)}>Reset settings</button>
              </>
            )}
            {panel === "Progress" && (
              <>
                <h3>
                  {streak(days)} day streak · {days.length} active{" "}
                  {days.length === 1 ? "day" : "days"}
                </h3>
                {reports.length > 0 && (
                  <p>
                    Best of last {reports.length} tests ·{" "}
                    {Math.max(...reports.map((r) => r.wpm))} WPM
                  </p>
                )}
                {reports.map((r, j) => (
                  <button
                    key={j}
                    onClick={() => {
                      reviewSet(r);
                      open("Review");
                    }}
                  >
                    {r.date} · {r.mode} · {r.wpm} WPM · {r.accuracy}%
                  </button>
                ))}
                {history.slice(reports.length).map((h, j) => (
                  <p key={j}>{h}</p>
                ))}
                {!history.length && "Complete a test to see your results here."}
              </>
            )}
            {panel === "Profiles" && (
              <>
                <p>Save your appearance, layout and sound on this device.</p>
                <button
                  className="on"
                  onClick={() => {
                    const name = prompt("Profile name")?.trim();
                    if (name) {
                      const a = [
                        { name, p },
                        ...profiles.filter((v) => v.name !== name),
                      ];
                      P(a);
                      save("profiles", a);
                    }
                  }}
                >
                  Save current settings
                </button>
                {profiles.map((v) => (
                  <button
                    key={v.name}
                    onClick={() => {
                      set({ ...defaults, ...v.p });
                      open("");
                    }}
                  >
                    {v.name}
                  </button>
                ))}
              </>
            )}
          </article>
        </aside>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
