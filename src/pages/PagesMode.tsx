import { presetTypography, sharedTypography } from "../typography";
import { Fold, KeyboardFold } from "../training/KeyboardFold";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useReducer,
  memo,
  useCallback,
} from "react";
import {
  Plus,
  Settings2,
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
import { PauseHint } from "../training/PauseHint";
import { FeedbackOptions, usePracticeKeys } from "../Keyboard";
import { useTypingFocus } from "../training/useTypingFocus";
import { click, dropLetter, errorSound, shake } from "../practice";
import { TrainingHeader, LiveMetrics, FinishButton } from "../training/Shared";
import { audible } from "../training/sounds";
import { duration } from "../session";
import { Report, type Result } from "../Report";
import { defaults } from "../usePreferences";
import type { usePracticeHistory } from "../usePracticeHistory";
import { PageSession, type Limit } from "./engine";
import {
  readingDefaults,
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
import { PassageSwitcher } from "./PassageSwitcher";
import { NativeTyping, useDevice } from "../NativeTyping";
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
  study: () => void;
  progress: () => void;
  open: (panel: string) => void;
  soundOpen?: boolean;
  train: (keys: string[]) => void;
};
const now = () => performance.now();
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
  study,
  progress,
  open,
  soundOpen,
  train,
}: Props) {
  const shelf = useRef(empty());
  const selection = useRef<ReadonlySet<string> | undefined>(undefined);
  const advancedFrom = useRef<string | undefined>(undefined);
  const [s, replace] = useState(
    () => new PageSession(passages[0], p.reading, 60),
  );
  const [ready, loaded] = useState(false),
    [problem, warn] = useState("");
  const [result, show] = useState<Result>();
  const [panel, dialog] = useState(""),
    [editing, edit] = useState<Passage>();
  const inactivityTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(inactivityTimer.current), []);
  const [, refresh] = useReducer((n) => n + 1, 0);
  const r = s.prefs;
  const appearance = useMemo(() => ({ ...r, ...presetTypography(p) }), [r, p]);
  const locked = blocked || !!panel || !active || !ready;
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
    // A second keydown can arrive before React commits the reader.
    if (result) advancedFrom.current = s.id;
    replace(next);
    show(undefined);
    dialog("");
    clear();
    persist(next);
  }
  function pause() {
    window.clearTimeout(inactivityTimer.current);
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
    if (!ready || !active || result || s.finished) return;
    const leave = () => {
      pause();
      checkpoint(shelf.current);
    };
    window.addEventListener("pagehide", leave);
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
    };
  }, [ready, active, s, result]);
  function finish() {
    window.clearTimeout(inactivityTimer.current);
    const report = s.complete(now());
    if (!report) return;
    archive.add(report, s.id);
    persist(s);
    show(report);
    dialog("");
  }
  function press(key: string, physical = true) {
    if (locked || result) return;
    const ok = s.type(key, now());
    if (ok === undefined) return;
    auto.typed(physical);
    scheduleIdle();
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
  const device = useDevice();
  const phone = device === "phone";
  const board = !phone && p.keyboard;
  function toggleKeyboard() {
    if (phone) return;
    set({ ...p, keyboard: !board });
    document.querySelector<HTMLElement>(".pg-reader")?.focus({ preventScroll: true });
  }
  const auto = useTypingFocus(
    !locked && !result,
    !!s.events.length && !s.paused && !s.end,
    toggleKeyboard,
  );
  const virtualPress = useHandler((key: string) => press(key, false));
  const updateReading = useHandler(change);
  const { pressed, clear, modifiers } = usePracticeKeys({
    active: active && !blocked,
    pages: true,
    allowTab: s.expected === "\t",
    blocked: locked || (s.end && !result),
    paused: s.paused,
    suspend: () => {
      if (!s.paused && s.events.length) pause();
    },
    done: !!result,
    preferences: p,
    press,
    escape: () => {
      if (locked || result) return;
      if (!s.paused && s.events.length) pause();
    },
    again: (event) => {
      if (!result || event.shiftKey) return;
      const control = "button, input, textarea, select, a[href], summary, [contenteditable], " +
        "[role=button], [role=combobox], [role=listbox], [role=menu]";
      if (
        document.querySelector('dialog[open], [aria-modal="true"]') ||
        document.activeElement?.closest(control) ||
        (event.target instanceof Element && event.target.closest(control))
      ) return;
      event.preventDefault();
      another();
    },
  });
  if (!active) return null;
  if (!ready)
    return (
      <main>
        Opening Pages…<button onClick={practice}>Practice</button>
      </main>
    );
  const stats = s.stats(now());
  function start(passage: Passage, resume: boolean, matches?: ReadonlySet<string>) {
    if (!s.finished) persist(s);
    const bookmark = shelf.current.bookmarks[passage.id];
    if (!resume && bookmark && (bookmark.events.length || bookmark.startAt)) {
      if (s.events.length && !s.paused) pause();
      if (!confirm("Restart this passage and discard its unfinished session?"))
        return;
    }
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
      selection.current = matches;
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
    const keyboardDefaults = next === readingDefaults
      ? { keyboard: defaults.keyboard, feedback: defaults.feedback }
      : {};
    set({ ...p, ...sharedTypography(next), reading: next, ...keyboardDefaults });
  }
  function another() {
    const matches = selection.current;
    const pool = matches ? library.filter(item => matches.has(item.id)) : passages;
    if (s.limit === "Unlimited" && s.end && !s.finished) {
      const available = pool.filter(
        (a) => !shelf.current.bookmarks[a.id] && a.id !== s.passage.id &&
          (a.category !== "Custom Text" || normalize(a.content, r)),
      );
      if (!available.length) {
        warn("Finish this session before resuming another bookmarked passage.");
        return;
      }
      delete shelf.current.bookmarks[s.passage.id];
      install(s.next(randomPassage(available, shelf.current.recent), now()));
      return;
    }
    if (result && advancedFrom.current === s.id) return;
    const { bookmarks, recent } = shelf.current;
    const eligible = pool.filter(item => {
      if (item.id === s.passage.id) return false;
      // Leave unfinished attempts for explicit Resume. Only a compatible
      // continuation position can be used with the current typing rules.
      const saved = bookmarks[item.id];
      if (saved) return !result || (!saved.events.length && !different(saved.prefs, r));
      return item.category !== "Custom Text" || !!normalize(item.content, r);
    });
    const next = eligible.length ? randomPassage(eligible, recent) : s.passage;
    const continuation = bookmarks[next.id];
    if (result && continuation) {
      install(new PageSession(next, r, s.limit, continuation.startAt));
      return;
    }
    start(next, true, matches);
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
    selection.current = undefined;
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
  const reading = () => {
    dialog("Reading settings");
  };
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
    if (!s.paused || s.finished || s.end) return;
    s.resume(now());
    scheduleIdle();
    refresh();
    document
      .querySelector<HTMLElement>(".pg-reader")
      ?.focus({ preventScroll: true });
  }
  function scheduleIdle() {
    window.clearTimeout(inactivityTimer.current);
    if (!s.end && !result) {
      inactivityTimer.current = window.setTimeout(() => {
        if (s.paused || s.end || result) return;
        pause();
      }, 9000);
    }
  }
  const timerValues = [60, 180, 300];
  if (typeof s.limit === "number" && !timerValues.includes(s.limit))
    timerValues.push(s.limit);
  timerValues.sort((a, b) => a - b);
  const hidden = auto.quiet;
  const hideStats = !r.stats;
  const started = !!s.events.length;
  const muted = p.muted;
  function toggleSound() {
    set({ ...p, muted: !p.muted });
  }
  const library = [...shelf.current.custom, ...passages];
  return (
    <main
      inert={blocked}
      data-keycaps={p.keycaps}
      className={
        "pg " +
        p.theme.split(" ")[0] +
        (hidden ? " quiet" : "") + (auto.hidden ? " cursor-hidden" : "") +
        (started && !result ? " typing" : "") +
        (result ? " results-page" : board ? " with-keys" : "") +
        (panel === "Reading settings" ? " adjusting" : "")
      }
      style={{ backgroundColor: "rgba(0,10,23," + p.dim / 100 + ")" }}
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
      <Fold name="pg-nav" hidden={!result}>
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
          study={study}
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
          restart={() => start(s.passage, false, selection.current)}
          resume={
            !s.end
              ? () =>
                  install(new PageSession(s.passage, r, s.limit, s.position))
              : undefined
          }
        />
      ) : (
        <>
        <header className="pg-top" inert={hidden || blocked || !!panel}>
          <button
            className="pg-back"
            title="Back to home"
            aria-label="Back to home"
            onClick={practice}
          >
            ← Home
          </button>
          <PassageSwitcher
            current={s.passage}
            library={library}
            shelf={shelf.current}
            select={(item) => start(item, true)}
            browse={() => dialog("Passage library")}
          />
          <div className="pg-top-tools">
            <button
              title="Restart passage"
              aria-label="Restart"
              onClick={() => start(s.passage, false, selection.current)}
            >
              <RotateCcw />
            </button>
            <button
              className="pg-keyboard-toggle"
              aria-label="Toggle keyboard"
              title={board ? "Hide keyboard" : "Show keyboard"}
              aria-keyshortcuts="Alt+K"
              aria-pressed={board}
              onClick={toggleKeyboard}
            >
              <Keyboard />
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
        <div className="pg-strip" inert={hidden}>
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
              {s.end ? "Continue to next" : "New passage"}
            </button>
            <button
              title="+ Paste text"
              aria-label="+ Paste text"
              onClick={() => editText()}
            >
              + Paste text
            </button>
            {started && !s.end && (
              <button
                className={s.paused ? "pg-resume" : "pg-pause"}
                onClick={s.paused ? resume : pause}
              >
                {s.paused ? <Play aria-hidden /> : <Pause aria-hidden />}
                {s.paused ? "Resume" : "Pause"}
              </button>
            )}
            {started && <FinishButton finish={finish} />}
            <div className="pg-live" hidden={!started} data-timer-only={hideStats}>
              <LiveMetrics
                {...stats}
                seconds={typeof s.limit === "number" ? s.limit : null}
              />
            </div>
          </div>
        </div>
        <div
          className="pg-glass"
          onPaste={(e) => e.preventDefault()}
        >
          <div className="pg-head" inert={hidden}>
            <Fold name="pg-title-slot" hidden={false}>
              <div className="pg-name">
                <small>
                  <em>PAGES</em>　/　{s.passage.category}
                </small>
                <h1 title={s.passage.title}>{s.passage.title}</h1>
              </div>
            </Fold>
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
          </div>
          <div
            className="pg-bar"
            role="progressbar"
            aria-label="Passage completion"
            aria-valuenow={s.percent}
          >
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
            </div>
          </Fold>
          {s.paused && !s.end && started && <PauseHint />}
          <Reader
            preferences={p}
            session={s}
            pos={s.position}
            r={r}
            rejected={s.rejected}
          />
          {device !== "desktop" && !board && !locked && !s.end && (
            <NativeTyping pages press={virtualPress} restore={auto.restore} />
          )}
          {!phone && <KeyboardFold
            pages
            preferences={p}
            pressed={pressed}
            modifiers={modifiers}
            expected={s.expected}
            press={virtualPress}
          />}
          <Fold name="pg-toolbar" hidden={hidden}>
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
                    className="restart"
                    title="Restart passage"
                    onClick={() => start(s.passage, false, selection.current)}
                  >
                    <RotateCcw />
                    Restart
                  </button>
                </>
              )}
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
            r={appearance}
            change={updateReading}
            keyboard={!phone && panel === "Reading settings" && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={board}
                    onChange={() => set({ ...p, keyboard: !board })}
                  />
                  Virtual keyboard
                </label>
                <FeedbackOptions
                  value={p.feedback}
                  change={(feedback) => set({ ...p, feedback })}
                />
              </>
            )}
          />
        </Dialog>
      )}
      {panel && panel !== "Reading settings" && (
        <Dialog title={panel} close={() => dialog("")}>
          {panel === "Passage library" && (
            <Library
              list={library}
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
