import { PagesMode } from "./pages/PagesMode";
import { dismiss, usePanel } from "./modal";
import { createRoot } from "react-dom/client";
import { useEffect, useEffectEvent, useState as state } from "react";
import {
  Mountain,
  ChartNoAxesColumn,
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
import { click, validKeys, type KeyDrill } from "./practice";
import { PracticeOptions } from "./PracticeOptions";
import { feedbackModes, usePracticeKeys, VirtualKeyboard } from "./Keyboard";
import { Passage } from "./Passage";
import { clock, limitLabel, Session, type Exercise } from "./session";
import "./style.css";
import { Report, report, type Result } from "./Report";
import { drillSignature } from "./results/metrics";

import {
  defaults,
  exercise,
  usePreferences,
  wordCounts,
} from "./usePreferences";
import { usePracticeHistory } from "./usePracticeHistory";
import { ProgressDashboard } from "./progress/ProgressDashboard";
function App() {
  const [pages, showPages] = state(false);
  const [visited, visit] = state(false);
  const [progress, navigate] = state(false);
  const {
    p,
    set,
    profiles,
    saveProfile,
    practice,
    remember,
    setTextOnly,
    warning,
    resetPreferences,
  } = usePreferences();
  const { keys: activeKeys, textOnly } = practice;
  const [panel, open] = state("");
  const { ref, trigger } = usePanel(panel);
  const closePanel = () => dismiss(ref.current, () => open(""));
  const archive = usePracticeHistory();
  const { days } = archive;
  const [session, setSession] = state(() => new Session(exercise(practice)));
  const [view, setView] = state(() => session.view());
  const [stats, setStats] = state(() => session.stats(0));
  const [draft, setDraft] = state<KeyDrill>({
    keys: activeKeys,
    strategy: "custom",
  });
  const [review, reviewSet] = state<Result | null>(null);
  const [selected, selectResult] = state<Result | null>(null);

  const config = session.config;
  const { mode } = config;
  const { speed, accuracy, hits, errors, elapsed } = stats;
  const running = hits > 0 && !selected && !progress && !pages;
  const unlimited = "seconds" in config && config.seconds === null;
  const showKeyboard = p.keyboard && !textOnly;
  const toggleLabel = p.keyboard ? "Hide keyboard" : "Show keyboard";

  function reset(next: Exercise = config, restart = false) {
    if (next.mode === "Keys" && !validKeys(next.drill.keys)) return;
    if (next !== config) remember(next);
    showPages(false);
    navigate(false);
    replaceSession(new Session(next, session, restart));
  }

  function replaceSession(fresh: Session) {
    setSession(fresh);
    setView(fresh.view());
    setStats(fresh.stats(0));
    clear();
    selectResult(null);
    open("");
    window.scrollTo(0, 0);
  }

  function showProgress(show: boolean) {
    if (show) session.pause(performance.now());
    else if (!pages) session.resume(performance.now());
    navigate(show);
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
    if (textOnly) setTextOnly(false);
    const { elapsed, speed, accuracy } = session.stats(now);
    const result: Result = {
      ...report(
        session.events,
        elapsed,
        speed,
        accuracy,
        (mode === "Time" ? "" : mode + " · ") + limitLabel(config),
      ),
      rhythm: session.rhythm(now),
      drill: drillSignature(config),
    };
    archive.add(result);
    selectResult(result);
    window.scrollTo(0, 0);
  }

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
    blocked: !!panel || progress || pages,
    done: !!selected,
    reactive: showKeyboard && p.feedback !== "Learning",
    press,
    escape: () => {
      if (panel) closePanel();
      else if (progress) showProgress(false);
      else if (pages) return;
      else if (textOnly) setTextOnly(false);
    },
    again: () => reset(),
  });

  return (
    <div
      className="app-shell"
      onClickCapture={(e) => {
        if (!panel && e.target instanceof Element)
          trigger.current = e.target.closest("button");
      }}
    >
      {visited && (
        <PagesMode
          active={pages && !progress}
          blocked={!!panel}
          p={p}
          set={set}
          archive={archive}
          practice={() => {
            showPages(false);
            session.resume(performance.now());
          }}
          progress={() => showProgress(true)}
          open={open}
          train={(keys) => trainWeak(keys)}
        />
      )}
      {progress ? (
        <ProgressDashboard
          archive={{
            ...archive,
            clear: async () => {
              await archive.clear();
              reviewSet(null);
              if (selected) replaceSession(new Session(exercise(practice)));
            },
          }}
          blocked={!!panel}
          warning={warning}
          back={() => showProgress(false)}
          train={(keys) => trainWeak(keys)}
          review={(r) => {
            reviewSet(r);
            open("Review");
          }}
          reset={() => {
            resetPreferences();
            if (!hits && !selected)
              replaceSession(new Session({ mode: "Time", seconds: 60 }));
          }}
        />
      ) : pages ? null : (
        <main
          className={
            p.theme.split(" ")[0] +
            (textOnly ? " text-only" : "") +
            (selected ? " results-page" : "")
          }
          style={{ backgroundColor: "rgba(0,10,23," + p.dim / 100 + ")" }}
          onClickCapture={(e) => {
            if (!selected && e.detail && e.target instanceof Element)
              e.target.closest("button")?.blur();
          }}
        >
          {selected ? (
            <header className="result-nav" inert={!!panel}>
              <button
                className="result-brand"
                aria-label="Practice"
                onClick={() => reset()}
                title="Return to practice"
              >
                <Mountain />
                <span>
                  Typing<span>PRo</span>
                </span>
              </button>
              <button onClick={() => showProgress(true)}>
                <ChartNoAxesColumn />
                Progress
              </button>
              <button onClick={() => open("Theme")} title="Change theme">
                <Mountain />
                {p.theme}
              </button>
            </header>
          ) : (
            !textOnly && (
              <header inert={!!panel}>
                <strong>TypingPRo</strong>
                <button className="active" onClick={() => reset()}>
                  Practice
                </button>
                <button
                  onClick={() => {
                    session.pause(performance.now());
                    visit(true);
                    showPages(true);
                  }}
                >
                  Pages
                </button>
                {["Progress", "Profiles"].map((t) => (
                  <button
                    key={t}
                    onClick={() =>
                      t === "Progress" ? showProgress(true) : open(t)
                    }
                  >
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
            )
          )}
          {selected && archive.warning && (
            <div role="status">{archive.warning}</div>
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
                      <b>
                        {clock(config.seconds - Math.floor(elapsed / 1000))}
                      </b>{" "}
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
                <span className="error-count">
                  <b key={errors} className={errors ? "has-errors" : ""}>
                    {errors}
                  </b>{" "}
                  Errors
                </span>
              </div>
            )}
            {selected ? (
              <Report
                r={selected}
                targeted={(keys) => trainWeak(keys)}
                days={days}
                history={archive.loading ? [] : archive.reports}
                restart={() => reset(config, true)}
                again={() => reset()}
                train={() => trainWeak(selected.weak)}
              />
            ) : (
              <>
                <Passage
                  view={view}
                  size={p.size}
                  expanded={!showKeyboard}
                  textOnly={textOnly}
                />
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
          {!textOnly && !selected && (
            <footer
              className="glass"
              aria-label="Practice controls"
              inert={!!panel}
            >
              {["Time", "Words", "Keys", "Sound", "Layout"].map((m, j) => {
                const Icon = [
                  Timer,
                  AlignLeft,
                  Keyboard,
                  Volume2,
                  PanelsTopLeft,
                ][j];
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
                <button
                  aria-label={toggleLabel}
                  title={toggleLabel}
                  onClick={() => set({ ...p, keyboard: !p.keyboard })}
                >
                  {p.keyboard ? <KeyboardOff /> : <Keyboard />}
                </button>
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
                {unlimited && (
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
        </main>
      )}
      {panel && (
        <aside onClick={closePanel}>
          <article
            ref={ref}
            key={panel}
            role="dialog"
            aria-modal="true"
            aria-label={panel}
            className={
              panel === "Review"
                ? "review-panel"
                : panel === "Keys"
                  ? "keys-panel"
                  : undefined
            }
            onClick={(e) => e.stopPropagation()}
          >
            {panel !== "Keys" && (
              <>
                <button
                  autoFocus
                  aria-label="Close"
                  style={{ float: "right" }}
                  onClick={closePanel}
                >
                  <X />
                </button>
                <h2>{panel}</h2>
              </>
            )}
            {warning && (
              <p role="status">
                Preferences could not be saved on this device.
              </p>
            )}
            {panel === "Review" && review && (
              <Report
                r={review}
                targeted={(keys) => trainWeak(keys)}
                days={days}
                again={() => reset()}
                train={() => trainWeak(review.weak, true)}
              />
            )}
            {panel === "Words" &&
              wordCounts.map((count) => (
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
                cancel={closePanel}
                groups={practice.groups}
                keyTime={practice.lastKeyTime}
                config={
                  draft.strategy === "weak" && panel === "Keys"
                    ? { mode: "Keys", count: 25, drill: draft }
                    : exercise(practice, panel)
                }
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
            {panel === "Profiles" && (
              <>
                <p>Save your appearance, layout and sound on this device.</p>
                <button
                  className="on"
                  onClick={() => {
                    const name = prompt("Profile name")?.trim();
                    if (name) saveProfile(name);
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
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
