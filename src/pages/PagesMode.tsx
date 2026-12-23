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
  Mountain,
  ChevronDown,
  Plus,
  Settings2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Flag,
  Keyboard,
  Library as LibraryIcon,
  Timer,
} from "lucide-react";
import { usePracticeKeys, VirtualKeyboard } from "../Keyboard";
import { click } from "../practice";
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
    replace(next);
    show(undefined);
    dialog("");
    immerse(false);
    clear();
    persist(next);
  }
  function pause() {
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
    const ok = s.press(key, now());
    if (ok === undefined) return;
    void click(p.sound, key, p.volume);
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
    blocked: locked || s.paused || s.end || !!result,
    done: false,
    reactive: board && p.feedback !== "Learning",
    press,
    escape: () => {
      if (locked || result) return;
      if (focus) toggleFocus(false);
      else if (!s.paused && s.events.length) pause();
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
  const time =
    typeof s.limit === "number"
      ? Math.ceil((s.maximum - stats.elapsed) / 1000)
      : Math.floor(stats.elapsed / 1000);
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
  const hidden = focus && r.focusControls;
  const hideStats = !r.stats || (focus && r.focusStats);
  const hideTools = hidden && !s.paused && !s.end;
  const nav = (
    <header>
      <strong>
        <Mountain /> Typing<span>PRo</span>
      </strong>
      <button onClick={practice}>Practice</button>
      <button
        className="active"
        aria-current="page"
        onClick={() => dialog("Passage library")}
      >
        Pages
      </button>
      <button onClick={progress}>Progress</button>
      <button onClick={() => open("Profiles")}>Profiles</button>
      <button className="theme" onClick={() => open("Theme")}>
        {p.theme}
      </button>
      {!result && (
        <>
          <button onClick={() => editText()}>
            <Plus />
            Paste text
          </button>
          <button onClick={reading}>Aa　Reading settings</button>
        </>
      )}
    </header>
  );
  return (
    <main
      inert={blocked}
      className={
        "pg " +
        p.theme.split(" ")[0] +
        (focus ? " focused" : "") +
        (focus && r.focusBackdrop ? " quiet" : "") +
        (result ? " results-page" : board ? " with-keys" : "") +
        (panel === "Reading settings" ? " adjusting" : "")
      }
      style={{ backgroundColor: "rgba(0,10,23," + p.dim / 100 + ")" }}
      onMouseDownCapture={(e) => {
        if (
          e.target instanceof Element &&
          e.target.closest(".pg-glass button, .exit")
        ) {
          e.preventDefault();
          e.currentTarget
            .querySelector<HTMLElement>(".pg-reader")
            ?.focus({ preventScroll: true });
        }
      }}
    >
      <Fold name="pg-nav" hidden={focus && r.focusNav}>
        {nav}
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
        <div
          className="pg-glass"
          data-width={r.focusWidth}
          onPaste={(e) => e.preventDefault()}
        >
          <div className="pg-head">
            {focus && hidden && (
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
                <h1>
                  <button
                    onClick={() => dialog("Passage library")}
                    aria-label={"Choose passage, " + s.passage.title}
                  >
                    <span>{s.passage.title}</span>
                    <ChevronDown />
                  </button>
                </h1>
              </div>
            </Fold>
            <Fold name="pg-stat-slot" hidden={hideStats}>
              <div className="pg-stats">
                {[
                  [
                    clock(time),
                    typeof s.limit === "number" ? "Time left" : "Elapsed",
                  ],
                  [stats.wpm, "WPM"],
                  [stats.accuracy + "%", "Accuracy"],
                  [stats.errors, "Errors"],
                ].map(([n, label]) => (
                  <div key={label}>
                    <b className={label === "Errors" && n ? "bad" : ""}>{n}</b>
                    {label}
                  </div>
                ))}
              </div>
            </Fold>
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
          <Fold name="pg-toolbar" hidden={hideTools}>
            <footer>
              {(!hidden || hideTools) && (
                <>
                  <button
                    aria-label="Duration"
                    onClick={() => dialog("Duration")}
                  >
                    <Timer />
                    {typeof s.limit === "number" ? duration(s.limit) : s.limit}
                  </button>
                  <button
                    className="pg-focus"
                    aria-label={focus ? "Exit focus mode" : "Focus"}
                    title={focus ? "Exit focus" : "Focus mode"}
                    onClick={() => toggleFocus(!focus)}
                  >
                    <Maximize />
                    {focus ? "Exit focus" : "Focus"}
                  </button>
                  <button
                    aria-label="Passage library"
                    title="Passage library"
                    onClick={() => dialog("Passage library")}
                  >
                    <LibraryIcon />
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
                    aria-label="Reading settings"
                    title="Reading settings"
                    onClick={reading}
                  >
                    <Settings2 />
                  </button>
                  <button
                    title="Restart passage"
                    onClick={() => start(s.passage, false)}
                  >
                    <RotateCcw />
                    Restart
                  </button>
                </>
              )}
              <button onClick={another}>
                <Shuffle />
                {s.end ? "Continue to next" : "New passage"}
              </button>
              <button disabled={!s.events.length} onClick={finish}>
                <Flag />
                Finish
              </button>
              {!s.end && (
                <button
                  className="on"
                  onClick={() => {
                    if (s.paused) {
                      s.resume(now());
                      refresh();
                    } else if (s.events.length) pause();
                    document
                      .querySelector<HTMLElement>(".pg-reader")
                      ?.focus({ preventScroll: true });
                  }}
                >
                  {s.paused ? (
                    <>
                      <Play />
                      Resume
                    </>
                  ) : s.events.length ? (
                    <>
                      <Pause />
                      Pause
                    </>
                  ) : (
                    <>Start typing →</>
                  )}
                </button>
              )}
            </footer>
          </Fold>
        </div>
      )}
      {!result && (
        <Fold name="pg-hint-slot" hidden={hidden}>
          <div className="pg-hint">
            {s.end
              ? "Passage complete. Continue or finish to view results."
              : s.paused
                ? "Paused. Resume when you’re ready."
                : s.events.length
                  ? (r.enter ? "Enter" : "Space") +
                    " for a new paragraph · Esc to pause"
                  : "Start with the highlighted character. The clock starts on your first keystroke."}
          </div>
        </Fold>
      )}
      {!result && (
        <Dialog
          title="Reading settings"
          open={panel === "Reading settings"}
          close={() => dialog("")}
        >
          <ReadingSettings r={r} change={updateReading} />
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
            <Limits
              value={s.limit}
              apply={(l) => {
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
              }}
            />
          )}
        </Dialog>
      )}
    </main>
  );
}
