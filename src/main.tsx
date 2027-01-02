import { StudyMode } from "#study-mode";
import { isStudyLink, recordStudyVisit } from "./studyLinks";
import { PagesMode } from "./pages/PagesMode";
import { dismiss, usePanel } from "./modal";
import { createRoot } from "react-dom/client";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState as state,
} from "react";
import { Mountain, ChartNoAxesColumn, X } from "lucide-react";
import { useTypingFocus } from "./training/useTypingFocus";
import { PracticeSettings } from "./training/Settings";
import { KeyboardFold } from "./training/KeyboardFold";
import { Controls } from "./training/Controls";
import { TrainingHeader, LiveMetrics, sessionClock } from "./training/Shared";
import { SoundPopover } from "./training/Sound";
import { audible } from "./training/sounds";
import {
  rounds,
  unit,
  standard,
  defaultRules,
  symbols,
  punctuation,
} from "./training/model";
import { practiceInfo, special } from "./training/analytics";
import {
  click,
  dropLetter,
  errorSound,
  validKeys,
  type KeyDrill,
} from "./practice";
import { PracticeOptions, setupPanels } from "./PracticeOptions";
import { PauseHint } from "./training/PauseHint";
import { usePracticeKeys } from "./Keyboard";
import { Passage } from "./Passage";
import { limitLabel, Session, type Exercise } from "./session";
import "./style.css";
import "./training/practice.css";
import { Report, report, type Result } from "./Report";
import { ResultHint } from "./results/ResultHint";
import { drillSignature } from "./results/metrics";

import { defaults, exercise, usePreferences, initial } from "./usePreferences";
import { usePracticeHistory } from "./usePracticeHistory";
import { ProgressDashboard } from "./progress/ProgressDashboard";

import { DeviceContext, NativeTyping, useDeviceType } from "./NativeTyping";
import "./mobile.css";

// Keep memoized controls connected to the latest committed session without
// changing their event handlers on every key or clock tick.
function useAction<Args extends unknown[]>(action: (...args: Args) => void) {
  const latest = useRef(action);
  useLayoutEffect(() => {
    latest.current = action;
  });
  return state(() => (...args: Args) => latest.current(...args))[0];
}

// Restore the static homepage title when leaving a workspace.
const homepageTitle = document.title;

function App() {
  const device = useDeviceType();
  const phone = device === "phone";
  const [modeTab, setTab] = state<"Practice" | "Pages" | "Study">(
    () => !__STUDY_ENABLED__ && isStudyLink() ? "Study" : "Practice",
  );
  const pages = modeTab === "Pages";
  const study = modeTab === "Study";
  const [visited, visit] = state(false);
  const [progress, navigate] = state(false);
  useLayoutEffect(() => {
    const workspace = progress ? "Progress" : modeTab;
    document.title = workspace === "Practice" ? homepageTitle : "hillType — " + workspace;
  }, [modeTab, progress]);
  const {
    p,
    set,
    profiles,
    saveProfile,
    practice,
    persist,
    remember,
    warning,
    resetPreferences,
  } = usePreferences();
  const { keys: activeKeys } = practice;
  const [panel, open] = state("");
  const [paused, setPaused] = state(false);
  const recorded = useRef<Session | null>(null);
  const configuring = setupPanels.includes(panel);
  function configure(name: string) {
    if (name === "Keys")
      setDraft({
        keys: activeKeys,
        strategy: practice.strategy === "words" ? "words" : "custom",
      });
    if (setupPanels.includes(name)) {
      const now = performance.now();
      if (!session.done && session.expired(now)) return finish(now);
      session.pause(now);
    }
    open(name);
  }
  function approve() {
    if (!session.events.length || session.done) return true;
    suspendPractice();
    return confirm(
      "Start a new practice session? Your current attempt will be discarded.",
    );
  }
  const { ref, trigger } = usePanel(panel);
  useLayoutEffect(() => {
    if (!configuring || pages || progress) return;
    const anchor = document.querySelector<HTMLElement>(
      '.practice-bar [aria-label="' + panel + '"]',
    );
    const popup = ref.current;
    if (!anchor || !popup) return;
    const position = () => {
      const button = anchor.getBoundingClientRect();
      const width = popup.offsetWidth;
      const left = Math.max(
        8,
        Math.min(
          innerWidth - width - 8,
          button.left + button.width / 2 - width / 2,
        ),
      );
      const bar = anchor.closest("footer")!.getBoundingClientRect();
      const bottom = Math.max(
        8,
        Math.min(innerHeight - 160, innerHeight - bar.top + 10),
      );
      Object.assign(popup.style, {
        position: "fixed",
        left: left + "px",
        bottom: bottom + "px",
      });
      popup.style.setProperty(
        "--available",
        Math.max(100, innerHeight - bottom - 12) + "px",
      );
    };
    position();
    if (trigger.current?.matches(".copy")) popup.focus({ preventScroll: true });
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(position);
    observer?.observe(popup);
    window.addEventListener("resize", position);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", position);
    };
  }, [panel, configuring, pages, progress]);
  const closePanel = () =>
    dismiss(ref.current, () => {
      open("");
    });
  const archive = usePracticeHistory();
  const { days } = archive;
  const [session, setSession] = state(() => new Session(exercise(practice)));
  const [view, setView] = state<ReturnType<Session["view"]> & { rejected?: boolean; repeat?: boolean }>(
    () => session.view(),
  );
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
  const practicing = !selected && !progress && !pages && !study;
  const running = hits > 0 && practicing && !paused;
  const showKeyboard = !phone && p.keyboard;
  const showStats = p.stats && (p.timer || p.wpm || p.accuracy || p.errors);
  function toggleKeyboard() {
    if (phone) return;
    set({ ...p, keyboard: !p.keyboard });
  }
  const restartTarget = useRef<HTMLButtonElement>(null);
  const auto = useTypingFocus(practicing && !panel, running, toggleKeyboard, restartTarget);
  const hidden = auto.quiet && p.hideControls;
  function chooseSeconds(seconds: number) {
    if ("seconds" in config && config.seconds === seconds) return;
    if (!approve()) return;
    const setup = session.setup;
    reset(config.mode === "Keys"
      ? { mode: "Keys", drill: config.drill, setup, seconds }
      : { mode: "Time", setup, seconds });
  }
  // Session groups include the word in progress until its separator is typed.
  const completed = stats.groups - (view.typed && !view.typed.endsWith(" ") ? 1 : 0);
  const indicator = "seconds" in config
    ? sessionClock(config.seconds, elapsed)
    : rounds(session.setup.content)
      ? session.round + " / " + config.count
      : completed + " / " + config.count;
  function toggleSound() {
    set({ ...p, muted: !p.muted });
  }
  const showStartTip =
    !paused &&
    !session.done &&
    !session.betweenRounds &&
    !session.source &&
    !hits &&
    p.instructions;
  function pause() {
    if (!session.events.length || session.done) return;
    const now = performance.now();
    if (session.expired(now)) return finish(now);
    if (paused) session.resume(now);
    else session.pause(now);
    setPaused(!paused);
    open("");
  }
  function retry(same: boolean) {
    if (!p.confirmRestart || approve()) reset(config, same);
  }

  function reset(next: Exercise = config, restart = false) {
    if (next.mode === "Keys" && !validKeys(next.drill.keys)) return;
    if (next !== config) remember(next);
    switchTab("Practice");
    navigate(false);
    replaceSession(new Session(next, session, restart));
  }

  function replaceSession(fresh: Session) {
    recorded.current = null;
    auto.restore();
    setPaused(false);
    setSession(fresh);
    setView(fresh.view());
    setStats(fresh.stats(0));
    clear();
    selectResult(null);
    open("");
    window.scrollTo(0, 0);
  }

  function switchTab(next: typeof modeTab, fromHistory = false) {
    if (next === modeTab) return;
    if (!__STUDY_ENABLED__ && !fromHistory && (study || next === "Study"))
      recordStudyVisit(modeTab, next);
    if (next !== "Practice") {
      if (session.events.length) setPaused(true);
      session.pause(performance.now());
      if (next === "Pages") visit(true);
    }
    setTab(next);
    window.scrollTo(0, 0);
  }

  const followStudyLink = useAction(() => {
    const requested = isStudyLink();
    if (!requested && !study) return;
    open("");
    navigate(false);
    const previous = history.state?.studyReturn === "Pages" ? "Pages" : "Practice";
    switchTab(requested ? "Study" : previous, true);
  });
  useEffect(() => {
    if (__STUDY_ENABLED__) return;
    window.addEventListener("popstate", followStudyLink);
    return () => window.removeEventListener("popstate", followStudyLink);
  }, [followStudyLink]);

  function showProgress(show: boolean) {
    if (show) {
      if (session.events.length) setPaused(true);
      session.pause(performance.now());
    }
    navigate(show);
    window.scrollTo(0, 0);
  }

  function targeted(keys: string[]) {
    const chars = keys.filter(special);
    if (!chars.length) return trainWeak(keys);
    const rules = {
      ...defaultRules,
      marks: chars.filter((k) => punctuation.includes(k)).join(""),
      symbols: chars.filter((k) => symbols.includes(k)).join(""),
    };
    reset({
      mode: "Words",
      count: 25,
      setup: { ...standard, content: "Symbols", difficulty: "Custom", rules },
    });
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

  function suspendPractice() {
    if (paused || selected || !session.events.length || session.done) return;
    const now = performance.now();
    if (session.expired(now)) return finish(now);
    session.pause(now);
    setPaused(true);
  }
  const autoPause = useEffectEvent(suspendPractice);
  useLayoutEffect(() => {
    if (practicing && panel) autoPause();
  }, [practicing, panel]);
  // A fresh view marks accepted input, including backspace. Leaving the
  // exercise or opening a panel cancels its pending idle deadline.
  useEffect(() => {
    if (!running || panel) return;
    const timer = window.setTimeout(autoPause, 9000);
    return () => window.clearTimeout(timer);
  }, [running, panel, view]);
  function finish(now: number) {
    if (
      recorded.current === session ||
      selected ||
      !session.events.length ||
      !session.blocks[0].trim()
    )
      return;
    recorded.current = session;
    const metadata = practiceInfo(session, now);
    session.done = true;
    auto.restore();
    open("");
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
      practice: metadata,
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
    if (!running || panel) return;
    const id = setInterval(tick, 80);
    return () => clearInterval(id);
  }, [running, session, panel]);

  function press(key: string, physical = true, repeat = false) {
    if (panel || !practicing || session.done) return;
    const now = performance.now();
    const ok = session.type(key, now);
    if (ok === undefined) return;
    setPaused(false);
    if (!session.done && document.activeElement === document.body)
      document
        .querySelector<HTMLElement>(".training .copy")
        ?.focus({ preventScroll: true });
    if (ok === false) {
      errorSound(audible(p), p.volume);
      dropLetter(document.querySelector(".training .copy .caret"), key, repeat);
    } else void click(audible(p), key, p.volume);
    if (session.done) finish(now);
    else {
      if (session.events.length) auto.typed(physical);
      setView({ ...session.view(), rejected: !ok && session.setup.strict, repeat });
      setStats(session.stats(now));
    }
    return ok;
  }

  const virtualPress = useAction((key: string) => press(key, false));
  const restart = useAction(() => retry(true));
  const toolbar = {
    open: useAction(configure),
    chooseSeconds: useAction(chooseSeconds),
    restart,
    refresh: useAction(() => retry(false)),
    toggleKeyboard: useAction(toggleKeyboard),
    finish: useAction(() => finish(performance.now())),
    resume: useAction(pause),
  };
  const navigation = {
    practice: useAction(() => document.querySelector<HTMLElement>(".training .copy")?.focus({ preventScroll: true })),
    pages: useAction(() => switchTab("Pages")),
    study: useAction(() => switchTab("Study")),
    progress: useAction(() => showProgress(true)),
    toggleSound: useAction(toggleSound),
  };
  const { pressed, clear, modifiers } = usePracticeKeys({
    active: (!pages && !study) || progress || !!panel,
    blocked: !!panel || progress || study || pages,
    paused,
    suspend: suspendPractice,
    done: !!selected,
    preferences: p,
    press,
    escape: () => {
      if (panel) closePanel();
      else if (progress) showProgress(false);
    },
    again: () => reset(),
  });

  return (
    <DeviceContext value={device}>
    <div data-phone={phone || undefined}
      className="app-shell"
      onClickCapture={(e) => {
        if (!panel && e.target instanceof Element) {
          const clicked = e.target.closest("button");
          // Pointer users may need to type a space immediately after closing a panel.
          trigger.current =
            e.detail && clicked?.closest(".training, .pg:not(.results-page)")
              ? document.querySelector<HTMLElement>(
                  ".training .copy, .pg-reader",
                )
              : clicked;
        }
      }}
    >
      {visited && (
        <PagesMode
          active={pages && !progress}
          blocked={!!panel}
          p={p}
          set={set}
          archive={archive}
          practice={() => switchTab("Practice")}
          study={() => switchTab("Study")}
          progress={() => showProgress(true)}
          open={open}
          soundOpen={panel === "Sound"}
          train={(keys) => trainWeak(keys)}
        />
      )}
      <StudyMode
        reports={archive.reports}
        set={set}
        active={study && !progress}
        p={p}
        blocked={!!panel}
        soundOpen={panel === "Sound"}
        open={open}
        toggleSound={toggleSound}
        practice={() => switchTab("Practice")}
        pages={() => switchTab("Pages")}
        progress={() => showProgress(true)}
      />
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
              replaceSession(new Session(exercise(initial)));
          }}
        />
      ) : pages || study ? null : (
        <main
          className={
            p.theme.split(" ")[0] +
            (selected
              ? " results-page"
              : " training" +
                (hidden ? " quiet" : "") +
                (auto.hidden && p.hidePointer ? " cursor-hidden" : ""))
          }
          data-background={selected ? undefined : p.background}
          data-contrast={selected ? undefined : p.contrast}
          data-keycaps={selected ? undefined : p.keycaps}
          style={
            selected
              ? { backgroundColor: "rgba(0,10,23," + p.dim / 100 + ")" }
              : ({
                  "--dim": p.dim / 100,
                } as React.CSSProperties)
          }
          onMouseDownCapture={(e) => {
            if (
              !selected &&
              e.target instanceof Element &&
              e.target.closest(".practice-bar button,.board button,.minimal-restart")
            )
              e.preventDefault();
          }}
          onClickCapture={(e) => {
            if (!selected && e.detail && e.target instanceof Element) {
              e.target.closest("button")?.blur();
              if (e.target.closest(".practice-bar, .board, .minimal-restart"))
                e.currentTarget
                  .querySelector<HTMLElement>(".copy")
                  ?.focus({ preventScroll: true });
            }
          }}
        >
          {selected ? (
            <header className="result-nav" inert={!!panel}>
              <ResultHint text="Return to practice">
                <button
                  className="result-brand"
                  aria-label="Practice"
                  onClick={() => reset()}
                >
                  <Mountain />
                  <span>
                    hill<span>Type</span>
                  </span>
                </button>
              </ResultHint>
              <button onClick={() => showProgress(true)}>
                <ChartNoAxesColumn />
                Progress
              </button>
              <ResultHint text="Change theme">
                <button onClick={() => open("Theme")}>
                  <Mountain />
                  {p.theme}
                </button>
              </ResultHint>
            </header>
          ) : (
            <TrainingHeader
              current="Practice"
              {...navigation}
              p={p}
              inert={hidden || (!!panel && panel !== "Sound")}
              open={open}
              soundOpen={panel === "Sound"}
            />
          )}
          {selected && archive.warning && (
            <div role="status">{archive.warning}</div>
          )}
          <section inert={!!panel} className={!showKeyboard ? "centered" : ""}>
            {!selected && (
              <div className="stat-slot" inert={!showStats} aria-hidden={hidden || !showStats}>
                <LiveMetrics
                  visibility={p}
                  elapsed={elapsed}
                  seconds={"seconds" in config ? config.seconds : null}
                  wpm={speed}
                  accuracy={accuracy}
                  errors={errors}
                >
                  {"count" in config && (
                    <span className="count">
                      <b
                        style={{
                          minWidth: config.one
                            ? undefined
                            : String(config.count).length * 2 + 1 + "ch",
                        }}
                      >
                        {config.one
                          ? "1"
                          : (rounds(session.setup.content)
                              ? session.round
                              : stats.groups) +
                            "/" +
                            config.count}
                      </b>{" "}
                      {config.one
                        ? "round"
                        : unit(session.setup.content, config.count)}
                    </span>
                  )}
                </LiveMetrics>
              </div>
            )}
            {selected ? (
              <Report
                r={selected}
                targeted={targeted}
                days={days}
                history={archive.loading ? [] : archive.reports}
                restart={() => reset(config, true)}
                difficulty={() => configure("Difficulty")}
                again={() => reset()}
                train={() => trainWeak(selected.weak)}
              />
            ) : (
              <>
                <div className="practice-stage">
                  <div className="minimal-progress" aria-hidden={!hidden}>
                    {p.liveTimer && <b>{indicator}</b>}
                    {p.liveWpm && <span className="live-wpm">{speed} WPM</span>}
                    {p.liveAccuracy && <span className="live-accuracy">{accuracy}% Accuracy</span>}
                    {p.liveErrors && <span className={errors ? "has-errors" : ""}>{errors} Errors</span>}
                  </div>
                  <Passage
                    session={session}
                    view={view}
                    preferences={p}
                    restart={restart}
                    paused={paused}
                    showStartTip={showStartTip}
                  />
                  <div className="type-hint">
                    {paused
                      ? <PauseHint />
                      : session.betweenRounds && p.instructions
                        ? "Press Space for the next round."
                        : (session.source ?? "")}
                  </div>
                </div>
                {device !== "desktop" && !showKeyboard && !panel && (
                  <NativeTyping press={virtualPress} restore={auto.restore} />
                )}
                {!phone && <KeyboardFold
                  preferences={p}
                  pressed={pressed}
                  modifiers={modifiers}
                  expected={view.text[view.typed.length]}
                  press={virtualPress}
                />}
              </>
            )}
          </section>
          {!selected && (
            <Controls
              {...toolbar}
              session={session}
              started={hits > 0}
              inert={!!panel || hidden}
              minimal={hidden}
              restartTarget={restartTarget}
              keyboard={showKeyboard}
              shortcut={p.restartKey}
              paused={paused}
            />
          )}
        </main>
      )}
      {panel && (
        <aside
          className={panel === "Sound" ? "sound-aside" : undefined}
          onClick={closePanel}
        >
          {panel === "Sound" ? (
            <SoundPopover p={p} set={set} close={closePanel} />
          ) : (
          <article
            ref={ref}
            tabIndex={-1}
            key={panel}
            role="dialog"
            aria-modal="true"
            aria-label={panel}
            className={
              panel === "Review"
                ? "review-panel"
                : configuring
                  ? "keys-panel setup-panel"
                  : practicing || pages || study
                    ? "preferences-panel"
                    : undefined
            }
            onClick={(e) => e.stopPropagation()}
          >
            {!configuring && (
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
                targeted={targeted}
                days={days}
                again={() => reset()}
                train={() => trainWeak(review.weak, true)}
              />
            )}
            {configuring && (
              <PracticeOptions
                panel={panel}
                practice={practice}
                initial={draft}
                session={session}
                cancel={closePanel}
                apply={(preview) => {
                  if (approve()) {
                    if (panel === "Difficulty")
                      trigger.current = document.querySelector<HTMLElement>(".training .copy");
                    remember(preview.config);
                    switchTab("Practice");
                    navigate(false);
                    replaceSession(preview);
                  }
                }}
              />
            )}
            {["Theme", "Settings"].includes(panel) &&
              (!practicing && !pages && !study && panel === "Theme" ? (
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
              ) : (
                <PracticeSettings
                  pages={pages || study}
                  panel={panel}
                  p={p}
                  set={set}
                  customize={() => configure("Custom rules")}
                  strict={session.setup.strict}
                  setStrict={(strict) => {
                    if (!approve()) return;
                    const next = {
                      ...config,
                      setup: { ...session.setup, strict },
                    };
                    remember(next);
                    replaceSession(new Session(next, session, true));
                  }}
                />
              ))}
            {panel === "Profiles" && (
              <>
                <p>
                  Save appearance, sound, layout and practice choices on this
                  device.
                </p>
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
                      if (v.practice && !pages && !study) {
                        if (!approve()) return;
                        persist(v.practice);
                        replaceSession(new Session(exercise(v.practice)));
                      }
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
          )}
        </aside>
      )}
    </div>
    </DeviceContext>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
