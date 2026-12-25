import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useReducer,
  memo,
  useCallback,
  type ReactNode,
} from "react";
import {
  Plus,
  Settings2,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Keyboard,
  Library as LibraryIcon,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePracticeKeys, VirtualKeyboard } from "../Keyboard";
import { click, dropLetter, errorSound, shake } from "../practice";
import { TrainingHeader, LiveMetrics, FinishButton } from "../training/Shared";
import { audible } from "../training/sounds";
import { clock, duration } from "../session";
import { Report, type Result } from "../Report";
import type { defaults } from "../usePreferences";
import type { usePracticeHistory } from "../usePracticeHistory";
import { PageSession, type Limit } from "./engine";
import {
  normalize,
  randomPassage,
  changesTarget,
  type Passage,
  type Reading,
} from "./model";
import {
  checkpoint,
  loadShelf,
  saveShelf,
  empty,
  recordProgress,
} from "./storage";
import { passages } from "./passages";
import { Reader } from "./Reader";
import { Dialog, Editor, Limits, Library, Settings } from "./Panels";
import "./pages.css";

type Props = {
  active: boolean;
  blocked: boolean;
  p: typeof defaults;
  set: (p: typeof defaults) => void;
  archive: ReturnType<typeof usePracticeHistory>;
  practice: () => void;
  progress: () => void;
  open: (panel: string) => void;
  soundOpen?: boolean;
  train: (keys: string[]) => void;
};
const now = () => performance.now();
function Fold({
  hidden,
  name,
  children,
}: {
  hidden: boolean;
  name: string;
  children: ReactNode;
}) {
  return (
    <div className={"pg-fold " + name} inert={hidden} aria-hidden={hidden}>
      <div>{children}</div>
    </div>
  );
}
const Board = memo(VirtualKeyboard);
const ReadingSettings = memo(Settings);

// Keep the keyboard and settings independent of the 100ms clock updates.
function useHandler<T>(handler: (value: T) => void) {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });
  return useCallback((value: T) => latest.current(value), []);
}
function different(a: Reading, b: Reading) {
  return changesTarget.some((k) => a[k] !== b[k]);
}
export function PagesMode({
  active,
  blocked,
  p,
  set,
  archive,
  practice,
  progress,
  open,
  soundOpen,
  train,
}: Props) {
  const shelf = useRef(empty());
  const [s, replace] = useState(
    () => new PageSession(passages[0], p.reading, 60),
  );
  const [ready, loaded] = useState(false),
    [problem, warn] = useState("");
  const [result, show] = useState<Result>();
  const [panel, dialog] = useState(""),
    [editing, edit] = useState<Passage>();
  const [focus, immerse] = useState(false);
  const [focusBoard, overrideBoard] = useState<boolean>();
  const [peek, setPeek] = useState(false);
  const [autoPaused, setAutoPaused] = useState(false);
  const inactivityTimer = useRef<number | undefined>(undefined);
  const peekTimer = useRef<number | undefined>(undefined);
  const typingNow = !!s.events.length && !s.paused && !s.end && !result;
  useEffect(() => {
    if (typingNow) return;
    setPeek(false);
    window.clearTimeout(peekTimer.current);
  }, [typingNow]);
  useEffect(() => () => window.clearTimeout(peekTimer.current), []);
  useEffect(() => () => window.clearTimeout(inactivityTimer.current), []);
  function toggleFocus(value: boolean) {
    overrideBoard(undefined);
    immerse(value);
    document
      .querySelector<HTMLElement>(".pg-reader")
      ?.focus({ preventScroll: true });
  }
  const [, refresh] = useReducer((n) => n + 1, 0);
  const r = s.prefs;
  const locked = blocked || !!panel || !active || !ready;
  // Focus mode is entered from Reading settings, so return focus to the text.
  useLayoutEffect(() => {
    if (!focus || locked || result) return;
    document
      .querySelector<HTMLElement>(".pg-reader")
      ?.focus({ preventScroll: true });
  }, [focus, locked, result]);
  useLayoutEffect(() => {
    if (!locked && !result && document.activeElement === document.body)
      document
        .querySelector<HTMLElement>(".pg-reader")
        ?.focus({ preventScroll: true });
  }, [locked, result, s]);
  const dirty = useRef(false),
    writable = useRef(true);
  function saveLibrary() {
    if (writable.current)
      void saveShelf(shelf.current).catch(() =>
        warn("Changes could not be saved. Keep this tab open."),
      );
  }
  function persist(current: PageSession) {
    const data = shelf.current;
    recordProgress(data, current);
    data.limit = current.limit;
    const id = current.passage.id;
    data.recent = [id, ...data.recent.filter((i) => i !== id)].slice(0, 12);
    if (current.finished && !current.end)
      data.bookmarks[id] = new PageSession(
        current.passage,
        current.prefs,
        current.limit,
        current.position,
      ).snapshot(now());
    else if (current.finished || (!current.startAt && !current.events.length))
      delete data.bookmarks[id];
    else data.bookmarks[id] = current.snapshot(now());
    dirty.current = false;
    saveLibrary();
  }
  function install(next: PageSession) {
    window.clearTimeout(inactivityTimer.current);
    setAutoPaused(false);
    replace(next);
    show(undefined);
    dialog("");
    immerse(false);
    clear();
    persist(next);
  }
  function pause() {
    window.clearTimeout(inactivityTimer.current);
    setAutoPaused(false);
    if (!s.finished && s.elapsed(now()) >= s.maximum) {
      finish();
      return;
    }
    if (!s.finished) {
      s.pause(now());
      persist(s);
      refresh();
    }
  }
  useEffect(() => {
    let cancelled = false;
    loadShelf()
      .then((data) => {
        if (cancelled) return;
        shelf.current = data;
        const first =
          [...data.custom, ...passages].find((a) => a.id === data.recent[0]) ??
          passages[0];
        if (!data.recent.length) data.recent.push(first.id);
        const saved = data.bookmarks[first.id];
        if (saved) {
          const restored = PageSession.restore(first, saved);
          replace(restored);
          if (different(restored.prefs, p.reading))
            set({ ...p, reading: restored.prefs });
        } else replace(new PageSession(first, p.reading, data.limit ?? 60));
      })
      .catch(() => {
        writable.current = false;
        warn("Saved Pages are unavailable. This session will stay in memory.");
      })
      .finally(() => {
        if (!cancelled) loaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useLayoutEffect(() => {
    if (!ready || s.finished) return;
    if (!active || blocked || panel) {
      if (!s.paused && s.events.length) pause();
      return;
    }
    if (s.prefs !== p.reading) {
      if (s.position || s.events.length) {
        if (different(s.prefs, p.reading)) {
          if (
            normalize(s.passage.content, p.reading) &&
            confirm(
              "Apply the new typing rules and restart this passage? Cancel keeps your current target and position.",
            )
          ) {
            install(new PageSession(s.passage, p.reading, s.limit));
            return;
          }
          const copy = { ...p.reading };
          for (const k of changesTarget) copy[k] = s.prefs[k];
          s.prefs = copy;
          set({ ...p, reading: copy });
        } else s.prefs = p.reading;
        refresh();
      } else if (normalize(s.passage.content, p.reading))
        replace(new PageSession(s.passage, p.reading, s.limit));
    }
  }, [active, blocked, panel, p.reading, ready, s]);
  useEffect(() => {
    if (!ready || !active || s.finished) return;
    const hidden = () => {
      if (document.hidden && s.events.length) pause();
    };
    const leave = () => {
      pause();
      checkpoint(shelf.current);
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hidden);
    const save = setInterval(() => {
      if (dirty.current) persist(s);
    }, 2000);
    const tick = setInterval(() => {
      if (s.paused || !s.events.length || s.finished) return;
      if (s.elapsed(now()) >= s.maximum) finish();
      else refresh();
    }, 100);
    return () => {
      clearInterval(tick);
      clearInterval(save);
      // A React unmount can happen without a browser pagehide event.
      if (dirty.current && !s.finished) persist(s);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [ready, active, s]);
  function finish() {
    window.clearTimeout(inactivityTimer.current);
    setAutoPaused(false);
    const report = s.complete(now());
    if (!report) return;
    archive.add(report, s.id);
    persist(s);
    show(report);
    immerse(false);
    dialog("");
  }
  function press(key: string) {
    if (locked || result) return;
    if (autoPaused) {
      s.resume(now());
      setAutoPaused(false);
      window.clearTimeout(inactivityTimer.current);
    }
    const ok = s.press(key, now());
    window.clearTimeout(inactivityTimer.current);
    if (!s.end && !s.paused && !result) {
      inactivityTimer.current = window.setTimeout(() => {
        if (s.paused || s.end || result) return;
        s.pause(now());
        setAutoPaused(true);
        dirty.current = true;
        persist(s);
        refresh();
      }, 9000);
    }
    if (ok === undefined) return;
    if (ok === false) {
      errorSound(audible(p), p.volume);
      shake(document.querySelector(".pg-reader"));
      dropLetter(
        document.querySelector(".pg-reader .pg-caret") ??
          document.querySelector(".pg-reader .pg-pointer:not([hidden])"),
        key,
      );
    } else void click(audible(p), key, p.volume);
    dirty.current = true;
    if (s.end && s.limit !== "Unlimited") finish();
    else if (s.end) pause();
    else refresh();
    return ok;
  }
  const board = focus && r.focusKeyboard ? !!focusBoard : r.keyboard;
  const virtualPress = useHandler(press);
  const updateReading = useHandler(change);
  const { pressed, clear } = usePracticeKeys({
    pages: true,
    allowTab: s.expected === "\t",
    blocked: locked || (s.paused && !autoPaused) || s.end || !!result,
    done: false,
    reactive: board && p.feedback !== "Learning",
    press,
    escape: () => {
      if (locked || result) return;
      window.clearTimeout(inactivityTimer.current);
      setAutoPaused(false);
      if (focus) toggleFocus(false);
      else if (!s.paused && s.events.length) pause();
      setPeek(false);
    },
    again: () => {},
  });
  if (!active) return null;
  if (!ready)
    return (
      <main>
        Opening Pages…<button onClick={practice}>Practice</button>
      </main>
    );
  const stats = s.stats(now());
  function start(passage: Passage, resume: boolean) {
    if (!s.finished) persist(s);
    const bookmark = shelf.current.bookmarks[passage.id];
    if (
      !resume &&
      bookmark &&
      (bookmark.events.length || bookmark.startAt) &&
      !confirm("Restart this passage and discard its unfinished session?")
    )
      return;
    if (!normalize(passage.content, r) && (!resume || !bookmark)) {
      warn("This text is empty with the current typing options.");
      return;
    }
    try {
      const next =
        resume && bookmark
          ? PageSession.restore(passage, bookmark)
          : new PageSession(passage, r, s.limit);
      if (!resume) delete shelf.current.activity[passage.id];
      if (next.prefs !== r) set({ ...p, reading: next.prefs });
      install(next);
    } catch {
      warn("Could not resume this passage. Choose Restart to begin again.");
    }
  }
  function change(next: Reading) {
    if (different(r, next)) {
      if (!normalize(s.passage.content, next)) {
        alert("These settings would leave no text to type.");
        return;
      }
      if (
        (s.position || s.events.length) &&
        !confirm("The target text will change. Restart this passage?")
      )
        return;
      const fresh = new PageSession(s.passage, next, s.limit);
      delete shelf.current.activity[s.passage.id];
      replace(fresh);
      persist(fresh);
    } else {
      s.prefs = next;
      dirty.current = true;
    }
    set({ ...p, reading: next });
  }
  function another() {
    const next = randomPassage(
      passages.filter((a) => a.id !== s.passage.id),
      shelf.current.recent,
    );
    if (s.limit === "Unlimited" && s.end && !s.finished) {
      const available = passages.filter(
        (a) => !shelf.current.bookmarks[a.id] && a.id !== s.passage.id,
      );
      if (!available.length) {
        warn("Finish this session before resuming another bookmarked passage.");
        return;
      }
      delete shelf.current.bookmarks[s.passage.id];
      install(s.next(randomPassage(available, shelf.current.recent), now()));
    } else start(next, true);
  }
  function editText(original?: Passage) {
    edit(original);
    dialog("Paste text");
  }
  function saveText(item: Passage, next: Reading) {
    const data = shelf.current;
    const old = data.bookmarks[item.id];
    const changed = editing && editing.content !== item.content;
    if (
      old &&
      (changed || different(old.prefs, next)) &&
      (old.events.length || old.startAt) &&
      !confirm("Editing this text will reset its bookmark. Continue?")
    )
      return;
    if (s.passage.id !== item.id) persist(s);
    if (changed || (old && different(old.prefs, next)))
      delete data.activity[item.id];
    data.custom = [item, ...data.custom.filter((a) => a.id !== item.id)];
    const fresh =
      old && !changed && !different(old.prefs, next)
        ? PageSession.restore(item, old)
        : new PageSession(item, next, s.limit);
    fresh.prefs = next;
    set({ ...p, reading: next });
    install(fresh);
  }
  function remove(item: Passage) {
    if (!confirm("Delete this custom text and its bookmark?")) return;
    const data = shelf.current;
    data.custom = data.custom.filter((a) => a.id !== item.id);
    delete data.bookmarks[item.id];
    delete data.activity[item.id];
    data.favourites = data.favourites.filter((id) => id !== item.id);
    data.recent = data.recent.filter((id) => id !== item.id);
    if (s.passage.id === item.id) {
      const previous = data.bookmarks[passages[0].id];
      install(
        previous
          ? PageSession.restore(passages[0], previous)
          : new PageSession(passages[0], r, s.limit),
      );
    } else {
      persist(s);
      refresh();
    }
  }
  const reading = () => dialog("Reading settings");
  function applyLimit(l: Limit) {
    if (l === s.limit) {
      dialog("");
      return;
    }
    if (
      s.events.length &&
      !confirm("Change duration and restart this session?")
    )
      return;
    install(new PageSession(s.passage, r, l, s.startAt));
    document
      .querySelector<HTMLElement>(".pg-reader")
      ?.focus({ preventScroll: true });
  }
  function resume() {
    if (!s.paused || s.finished) return;
    s.resume(now());
    setAutoPaused(false);
    window.clearTimeout(inactivityTimer.current);
    if (!s.end && !result) {
      inactivityTimer.current = window.setTimeout(() => {
        if (s.paused || s.end || result) return;
        s.pause(now());
        setAutoPaused(true);
        dirty.current = true;
        persist(s);
        refresh();
      }, 9000);
    }
    refresh();
    document
      .querySelector<HTMLElement>(".pg-reader")
      ?.focus({ preventScroll: true });
  }
  const timerValues = [60, 180, 300];
  if (typeof s.limit === "number" && !timerValues.includes(s.limit))
    timerValues.push(s.limit);
  timerValues.sort((a, b) => a - b);
  const hidden = focus && r.focusControls;
  const hideStats = !r.stats || (focus && r.focusStats);
  const started = !!s.events.length;
  const muted = p.muted;
  function toggleSound() {
    set({ ...p, muted: !p.muted });
  }
  const compact = hidden && !s.paused && !s.end;
  return (
    <main
      inert={blocked}
      className={
        "pg " +
        p.theme.split(" ")[0] +
        (focus ? " focused" : "") +
        (focus && r.focusBackdrop ? " quiet" : "") +
        (started && !result ? " typing" : "") +
        (result ? " results-page" : board ? " with-keys" : "") +
        (panel === "Reading settings" ? " adjusting" : "")
      }
      style={{ backgroundColor: "rgba(0,10,23," + p.dim / 100 + ")" }}
      onPointerMove={() => {
        if (!typingNow) return;
        setPeek(true);
        window.clearTimeout(peekTimer.current);
        peekTimer.current = window.setTimeout(() => setPeek(false), 2000);
      }}
      onMouseDownCapture={(e) => {
        if (
          e.target instanceof Element &&
          e.target.closest(".pg-glass button, .pg-strip button, .pg-nav button")
        ) {
          e.preventDefault();
          e.currentTarget
            .querySelector<HTMLElement>(".pg-reader")
            ?.focus({ preventScroll: true });
        }
      }}
    >
      <Fold name="pg-nav" hidden={!result || (focus && r.focusNav)}>
        <TrainingHeader
          p={p}
          current="Pages"
          open={open}
          inert={blocked || !!panel}
          practice={practice}
          pages={() =>
            result
              ? dialog("Passage library")
              : document
                  .querySelector<HTMLElement>(".pg-reader")
                  ?.focus({ preventScroll: true })
          }
          progress={progress}
          toggleSound={toggleSound}
          soundOpen={soundOpen}
        />
      </Fold>
      {(problem || archive.warning) && (
        <div role="status">{problem || archive.warning}</div>
      )}
      {result ? (
        <Report
          history={archive.loading ? [] : archive.reports}
          r={result}
          days={archive.days}
          targeted={train}
          train={() => train(result.weak)}
          again={another}
          restart={() => start(s.passage, false)}
          resume={
            !s.end
              ? () =>
                  install(new PageSession(s.passage, r, s.limit, s.position))
              : undefined
          }
        />
      ) : (
        <>
        {autoPaused && !result && (
          <div className="pg-toast" role="status" aria-live="polite">
            Timer paused — resume typing to continue.
          </div>
        )}
        <header className="pg-top" inert={blocked || !!panel}>
          <button
            className="pg-back"
            title="Back to home"
            aria-label="Back to home"
            onClick={practice}
          >
            ← Home
          </button>
          <div className="pg-top-title" title={s.passage.title}>
            {s.passage.title}
          </div>
          <div className="pg-top-tools">
            {started && !s.paused && !s.end && typeof s.limit === "number" && (
              <span className="pg-remaining" aria-label="Time remaining">
                {clock(
                  Math.max(
                    0,
                    Math.ceil((s.limit * 1000 - stats.elapsed) / 1000),
                  ),
                )}
              </span>
            )}
            <button
              title="Restart passage"
              aria-label="Restart"
              onClick={() => start(s.passage, false)}
            >
              <RotateCcw />
            </button>
            <button
              title={muted ? "Turn sound on" : "Turn sound off"}
              aria-label="Sounds"
              aria-pressed={muted}
              onClick={toggleSound}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button
              title="Reading settings"
              aria-label="Open reading settings"
              onClick={reading}
            >
              <Settings2 />
            </button>
          </div>
        </header>
        <div
          className={"pg-strip" + (typingNow && !peek ? " off" : "")}
          inert={typingNow && !peek}
          aria-hidden={typingNow && !peek}
        >
          <div>
            <label className="pg-timer" title="Practice duration">
              <Timer aria-hidden="true" />
              <select
                aria-label="Timer"
                value={String(s.limit)}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "custom") {
                    dialog("Duration");
                    return;
                  }
                  applyLimit(
                    v === "Unlimited" || v === "Complete passage"
                      ? v
                      : Number(v),
                  );
                }}
              >
                {timerValues.map((n) => (
                  <option key={n} value={String(n)}>
                    {duration(n)}
                  </option>
                ))}
                <option value="Unlimited">No limit</option>
                <option value="Complete passage">Complete passage</option>
                <option value="custom">Custom…</option>
              </select>
            </label>
            <button
              title="Passage library"
              aria-label="Passage library"
              onClick={() => dialog("Passage library")}
            >
              <LibraryIcon aria-hidden="true" />
              Library
            </button>
            <button title="New passage" onClick={another}>
              <Shuffle aria-hidden="true" />
              New passage
            </button>
            <button
              title="+ Paste text"
              aria-label="+ Paste text"
              onClick={() => editText()}
            >
              + Paste text
            </button>
            {started && s.paused && !s.end && (
              <button
                className="pg-resume"
                title="Resume typing (Esc)"
                onClick={resume}
              >
                <Play aria-hidden="true" />
                Resume
              </button>
            )}
          </div>
        </div>
        <div
          className="pg-glass"
          data-width={r.focusWidth}
          onPaste={(e) => e.preventDefault()}
        >
          <div className="pg-head">
            {focus && r.focusNav && (
              <button
                className="pg-exit"
                aria-label="Exit focus mode"
                title="Exit focus mode (Esc)"
                onClick={() => toggleFocus(false)}
              >
                <Minimize /> Esc
              </button>
            )}
            <Fold name="pg-title-slot" hidden={hidden}>
              <div className="pg-name">
                <small>
                  <em>PAGES</em>　/　{s.passage.category}
                </small>
                <h1 title={s.passage.title}>{s.passage.title}</h1>
              </div>
            </Fold>
            {!focus && (
              <div className="pg-actions">
                <button
                  title="Paste text"
                  aria-label="Paste text"
                  onClick={() => editText()}
                >
                  <Plus />
                  Paste text
                </button>
                <button
                  title="Reading settings"
                  aria-label="Reading settings"
                  onClick={reading}
                >
                  <Settings2 />
                  Reading settings
                </button>
              </div>
            )}
            <Fold name="pg-stat-slot" hidden={hideStats}>
              <LiveMetrics
                {...stats}
                seconds={typeof s.limit === "number" ? s.limit : null}
              />
            </Fold>
          </div>
          <div className="pg-bar" aria-hidden="true">
            <span style={{ width: s.percent + "%" }} />
          </div>
          <Fold name="pg-progress-slot" hidden={false}>
            <div className="pg-progress">
              Paragraph {s.paragraph + 1} of {s.starts.length}
              <progress
                max="100"
                value={s.percent}
                aria-label="Passage completion"
              />
              <em>{s.percent}%</em>
              {compact && started && <FinishButton finish={finish} />}
            </div>
          </Fold>
          <Reader
            session={s}
            pos={s.position}
            r={r}
            focus={focus}
            rejected={s.rejected}
          />
          <Fold name="pg-keyboard" hidden={!board}>
            <Board
              extended
              pressed={pressed}
              press={virtualPress}
              expected={
                !board || p.feedback === "Reactive" ? undefined : s.expected
              }
            />
          </Fold>
          <Fold name="pg-toolbar" hidden={compact}>
            <footer aria-label="Pages controls">
              {!hidden && (
                <>
                  <button
                    aria-label="Duration"
                    title="Practice duration"
                    onClick={() => dialog("Duration")}
                  >
                    <Timer />
                    {typeof s.limit === "number" ? duration(s.limit) : s.limit}
                  </button>
                  <button
                    aria-label="Passage library"
                    title="Passage library"
                    onClick={() => dialog("Passage library")}
                  >
                    <LibraryIcon />
                    <span>Library</span>
                  </button>
                  <button
                    aria-label="Toggle keyboard"
                    title={board ? "Hide keyboard" : "Show keyboard"}
                    aria-pressed={board}
                    onClick={() =>
                      focus && r.focusKeyboard
                        ? overrideBoard(!board)
                        : change({ ...r, keyboard: !board })
                    }
                  >
                    <Keyboard />
                  </button>
                  <button
                    className="restart"
                    title="Restart passage"
                    onClick={() => start(s.passage, false)}
                  >
                    <RotateCcw />
                    Restart
                  </button>
                </>
              )}
              {(!started || s.end) && (
                <button onClick={another}>
                  <Shuffle />
                  {s.end ? "Continue to next" : "New passage"}
                </button>
              )}
              {started && !s.end && (
                <button
                  className="pg-pause"
                  onClick={() => {
                    window.clearTimeout(inactivityTimer.current);
                    setAutoPaused(false);
                    if (s.paused) {
                      s.resume(now());
                      refresh();
                    } else pause();
                    document
                      .querySelector<HTMLElement>(".pg-reader")
                      ?.focus({ preventScroll: true });
                  }}
                >
                  {s.paused ? <Play /> : <Pause />}
                  {s.paused ? "Resume" : "Pause"}
                </button>
              )}
              {started && !compact && <FinishButton finish={finish} />}
            </footer>
          </Fold>
        </div>
        </>
      )}
      {!result && (
        <Fold name="pg-hint-slot" hidden={hidden}>
          <div className="pg-hint">
            {!started
              ? "Start typing to begin."
              : s.end
                ? "Passage complete. Continue or finish to view results."
                : s.paused
                  ? "Paused"
                  : ""}
          </div>
        </Fold>
      )}
      {!result && (
        <Dialog
          title="Reading settings"
          open={panel === "Reading settings"}
          close={() => dialog("")}
        >
          <ReadingSettings
            r={r}
            change={updateReading}
            focus={focus}
            setFocus={(value) => {
              dialog("");
              if (value) {
                s.resume(now());
                setAutoPaused(false);
                refresh();
              }
              toggleFocus(value);
            }}
          />
        </Dialog>
      )}
      {panel && panel !== "Reading settings" && (
        <Dialog title={panel} close={() => dialog("")}>
          {panel === "Passage library" && (
            <Library
              list={[...shelf.current.custom, ...passages]}
              shelf={shelf.current}
              prefs={r}
              favourite={(id) => {
                const data = shelf.current;
                data.favourites = data.favourites.includes(id)
                  ? data.favourites.filter((value) => value !== id)
                  : [...data.favourites, id];
                saveLibrary();
                refresh();
              }}
              select={start}
              edit={editText}
              remove={remove}
            />
          )}
          {panel === "Paste text" && (
            <Editor r={r} original={editing} start={saveText} />
          )}
          {panel === "Duration" && (
            <Limits value={s.limit} apply={applyLimit} />
          )}
        </Dialog>
      )}
    </main>
  );
}
