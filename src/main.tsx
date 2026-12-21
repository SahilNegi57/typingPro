import { createRoot } from "react-dom/client";
import { useEffect, useEffectEvent, useState as state } from "react";
import {
  Maximize,
  Minimize,
  SlidersHorizontal,
  Timer,
  AlignLeft,
  Keyboard,
  KeyboardOff,
  Volume2,
  PanelsTopLeft,
  RotateCcw,
  RefreshCw,
  ChevronDown,
  X,
  Flag,
} from "lucide-react";
import { click, defaultKeys, validKeys, type KeyDrill } from "./practice";
import { PracticeOptions } from "./PracticeOptions";
import {
  feedbackModes,
  usePracticeKeys,
  VirtualKeyboard,
  type Feedback,
} from "./Keyboard";
import { Passage } from "./Passage";
import { clock, limitLabel, Session, type Exercise } from "./session";
import "./style.css";
import { Report, day, report, streak, type Result } from "./Report";

const defaults = {
  theme: "Alpine Glass",
  sound: "Mechanical",
  volume: 70,
  keyboard: true,
  feedback: "Reactive" as Feedback,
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
    [textOnly, setTextOnly] = state(false);
  const [history, H] = state<string[]>(() => read("history", [])),
    [profiles, P] = state<{ name: string; p: typeof defaults }[]>(() =>
      read("profiles", []),
    );

  const [session, setSession] = state(
    () => new Session({ mode: "Time", seconds: 60 }),
  );
  const [view, setView] = state(() => session.view());
  const [stats, setStats] = state(() => session.stats(0));
  const [activeKeys, setActiveKeys] = state(defaultKeys);
  const [draft, setDraft] = state<KeyDrill>({
    keys: defaultKeys,
    strategy: "custom",
  });
  const [review, reviewSet] = state<Result | null>(null);
  const [days, daysSet] = state<number[]>(() => read("days", [])),
    [reports, store] = state<Result[]>(() => read("reports", [])),
    [selected, selectResult] = state<Result | null>(null);

  const config = session.config;
  const { mode } = config;
  const { speed, accuracy, hits, elapsed } = stats;
  const running = hits > 0 && !selected;
  const unlimited = "seconds" in config && config.seconds === null;
  const showKeyboard = p.keyboard && !textOnly;
  const toggleLabel = p.keyboard ? "Hide keyboard" : "Show keyboard";

  function reset(next: Exercise = config, restart = false) {
    if (next.mode === "Keys") {
      if (!validKeys(next.drill.keys)) return;
      setActiveKeys(next.drill.keys);
    }
    const fresh = new Session(next, session, restart);
    setSession(fresh);
    setView(fresh.view());
    setStats(fresh.stats(0));
    clear();
    selectResult(null);
    open("");
    window.scrollTo(0, 0);
  }

  function trainWeak(weak: string[], preview = false) {
    const keys = weak.filter((key) => /^[a-z]$/.test(key)).join("");
    if (!keys) {
      if (weak.includes(" "))
        reset({
          mode: "Keys",
          count: 25,
          drill: { keys: activeKeys, strategy: "spacing" },
        });
      return;
    }
    const drill: KeyDrill = { keys, strategy: "weak" };
    if (preview) {
      setDraft(drill);
      open("Keys");
    } else reset({ mode: "Keys", count: 25, drill });
  }

  function finish(now: number) {
    if (selected || !session.events.length || !session.blocks[0].trim()) return;
    session.done = true;
    open("");
    setTextOnly(false);
    const { elapsed, speed, accuracy } = session.stats(now);
    const result = report(
      session.events,
      elapsed,
      speed,
      accuracy,
      (mode === "Time" ? "" : mode + " · ") + limitLabel(config),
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
      result.date + " · " + mode + " · " + speed + " WPM · " + accuracy + "%",
      ...history,
    ].slice(0, 30);
    H(h);
    save("history", h);
  }

  useEffect(() => save("settings", p), [p]);
  const tick = useEffectEvent(() => {
    const now = performance.now();
    if (session.expired(now)) {
      finish(now);
      return;
    }
    // Poll the deadline at full precision, but only render visible changes.
    const next = session.stats(now);
    if (
      next.speed !== speed ||
      Math.floor(next.elapsed / 1000) !== Math.floor(elapsed / 1000)
    )
      setStats(next);
  });
  useEffect(() => {
    if (!running) return;
    const id = setInterval(tick, 80);
    return () => clearInterval(id);
  }, [running, session]);

  function press(key: string) {
    if (panel || selected) return;
    const now = performance.now();
    const ok = session.press(key, now);
    if (ok === undefined) return;
    void click(p.sound, key, p.volume);
    if (session.done) finish(now);
    else {
      setView(session.view());
      setStats(session.stats(now));
    }
    return ok;
  }

  const { pressed, clear } = usePracticeKeys({
    blocked: !!panel,
    done: !!selected,
    reactive: showKeyboard && p.feedback !== "Learning",
    press,
    escape: () => {
      open("");
      setTextOnly(false);
    },
    again: () => reset(),
  });

  return (
    <main
      className={p.theme.split(" ")[0] + (textOnly ? " text-only" : "")}
      style={{ backgroundColor: "rgba(0,10,23," + p.dim / 100 + ")" }}
      onClickCapture={(e) => {
        if (e.detail && e.target instanceof Element)
          e.target.closest("button")?.blur();
      }}
    >
      {!textOnly && (
        <header inert={!!panel}>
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
          {!selected && (
            <button
              onClick={() => setTextOnly(true)}
              title="Text Only · Escape to exit"
            >
              <Maximize />
              Text Only
            </button>
          )}
          <button onClick={() => open("Customize")}>
            <SlidersHorizontal />
            Customize
          </button>
        </header>
      )}
      <section inert={!!panel} className={!showKeyboard ? "centered" : ""}>
        {p.stats && !selected && !textOnly && (
          <div className="glass metrics">
            <span>
              {"count" in config ? (
                <>
                  <b>
                    {stats.groups}/{config.count}
                  </b>{" "}
                  {mode === "Keys" ? "groups" : "words"}
                </>
              ) : config.seconds === null ? (
                <>
                  <b>{clock(Math.floor(elapsed / 1000))}</b> elapsed
                </>
              ) : (
                <>
                  <b>{clock(config.seconds - Math.floor(elapsed / 1000))}</b>{" "}
                  left
                </>
              )}
            </span>
            <span>
              <b>{speed}</b> WPM
            </span>
            <span>
              <b>{accuracy}%</b> accuracy
            </span>
          </div>
        )}
        {selected ? (
          <Report
            r={selected}
            days={days}
            again={() => reset()}
            train={() => trainWeak(selected.weak)}
          />
        ) : (
          <>
            <Passage view={view} size={p.size} expanded={!showKeyboard} />
            {showKeyboard && (
              <VirtualKeyboard
                pressed={pressed}
                expected={
                  p.feedback === "Reactive"
                    ? undefined
                    : view.text[view.typed.length]
                }
                press={press}
              />
            )}
          </>
        )}
      </section>
      {!textOnly && (
        <footer
          className="glass"
          aria-label="Practice controls"
          inert={!!panel}
        >
          {["Time", "Words", "Keys", "Sound", "Layout"].map((m, j) => {
            const Icon = [Timer, AlignLeft, Keyboard, Volume2, PanelsTopLeft][
              j
            ];
            return (
              <button
                key={m}
                className={mode === m ? "selected" : ""}
                onClick={() => {
                  if (m === "Keys")
                    setDraft({ keys: activeKeys, strategy: "custom" });
                  open(m);
                }}
              >
                <Icon />
                {m}{" "}
                {m === "Sound"
                  ? "· " + p.sound
                  : mode === m
                    ? limitLabel(config)
                    : ""}
              </button>
            );
          })}
          <div className="actions">
            {!selected && (
              <button
                aria-label={toggleLabel}
                title={toggleLabel}
                onClick={() => set({ ...p, keyboard: !p.keyboard })}
              >
                {p.keyboard ? <KeyboardOff /> : <Keyboard />}
              </button>
            )}
            <button
              aria-label="Restart"
              title="Restart this exact passage"
              onClick={() => reset(config, true)}
            >
              <RotateCcw />
            </button>
            <button
              aria-label="Refresh"
              title="Refresh with a new passage"
              onClick={() => reset()}
            >
              <RefreshCw />
            </button>
            {unlimited && !selected && (
              <button
                className="on"
                disabled={!hits}
                onClick={() => finish(performance.now())}
              >
                <Flag /> Finish
              </button>
            )}
          </div>
        </footer>
      )}
      {textOnly && (
        <button
          className="exit"
          aria-label="Exit Text Only"
          title="Exit Text Only (Escape)"
          onClick={() => setTextOnly(false)}
        >
          <Minimize /> Esc
        </button>
      )}
      {panel && (
        <aside onClick={() => open("")}>
          <article
            role="dialog"
            aria-modal="true"
            aria-label={panel}
            style={panel === "Review" ? { width: "min(96vw,930px)" } : {}}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              autoFocus
              aria-label="Close"
              style={{ float: "right" }}
              onClick={() => open("")}
            >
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
            {panel === "Words" &&
              [10, 25, 50, 100, 250, 500].map((count) => (
                <button
                  key={count}
                  onClick={() => reset({ mode: "Words", count })}
                >
                  {count} words
                </button>
              ))}
            {(panel === "Time" || panel === "Keys") && (
              <PracticeOptions
                key={panel}
                panel={panel}
                initial={draft}
                config={config}
                apply={reset}
              />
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
                <h3>Keyboard feedback</h3>
                {feedbackModes.map((feedback) => (
                  <button
                    key={feedback}
                    aria-pressed={p.feedback === feedback}
                    className={p.feedback === feedback ? "on" : ""}
                    onClick={() => set({ ...p, feedback })}
                  >
                    {feedback}
                  </button>
                ))}
                <p>Reactive shows your presses. Learning marks the next key.</p>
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
                    aria-label="Text size"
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
                    aria-label="Dim background"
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
