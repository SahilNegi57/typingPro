import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ArrowLeft,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Settings,
} from "lucide-react";
import { usePracticeKeys, VirtualKeyboard } from "../Keyboard";
import { TrainingHeader, LiveMetrics } from "../training/Shared";
import { click, errorSound } from "../practice";
import { audible } from "../training/sounds";
import { useTypingFocus } from "../training/useTypingFocus";
import { Reference, Split } from "./Reference";
import { Navigator } from "./Navigator";
import { StudyPassage } from "./StudyPassage";
import { Detail, Notice, Progress } from "./Results";
import { Panel, Picker } from "./Controls";
import { StudySettings } from "./Settings";
import type { StudyBook, Summary } from "./book";
import type { StudyProps } from "./StudyMode";

type View = "Typing Only" | "Split View" | "Reference View";
export function Typing({
  book: b,
  props,
  back,
  finish,
}: {
  book: StudyBook;
  props: StudyProps;
  back: () => void;
  finish: () => void;
}) {
  const { p, blocked, set, active, reports, ...header } = props;
  const [, refresh] = useReducer((n) => n + 1, 0);

  const [panel, open] = useState("");
  const [notice, notify] = useState<Summary>();
  const [report, show] = useState<Summary>();
  const [view, change] = useState<View>("Typing Only");
  const [page, go] = useState(b.page);
  const [small, compact] = useState(innerWidth < 760);
  const [part, setPart] = useState(b.index);
  const views: View[] = small
    ? ["Typing Only", "Reference View"]
    : ["Typing Only", "Split View", "Reference View"];
  const effective = small && view === "Split View"
      ? "Reference View"
      : view;
  const run = b.run;
  const paused = !!run?.paused && !!run.events.length;
  const enabled =
    active && !blocked && !panel && effective !== "Reference View" && !!run;
  const keyboard = p.keyboard;
  const toggleKeyboard = () => set({ ...p, keyboard: !keyboard });
  const auto = useTypingFocus(
    enabled,
    !!run?.events.length && !paused && !run.finished,
    toggleKeyboard,
  );
  const root = useRef<HTMLElement>(null);
  const restore = () =>
    root.current
      ?.querySelector<HTMLElement>(".st-typing-input")
      ?.focus({ preventScroll: true });
  const quiet = b.options.quiet;
  const alarm = !quiet && b.options.notifications;
  const visibility =
    b.options.metrics && p.stats;
  useEffect(() => {
    const resize = () => compact(innerWidth < 760);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    go(b.page);
  }, [b.page]);
  function suspend() {
    if (run?.events.length && !run.paused && !run.finished) {
      run.pause(performance.now());
      refresh();
    }
  }
  function togglePause() {
    if (!run || !enabled) return;
    if (run.paused) {
      run.resume(performance.now());
      refresh();
    } else suspend();
    restore();
  }
  useLayoutEffect(() => {
    if (!enabled) suspend();
    else restore();
    return () => {
      if (run?.events.length && !run.finished) run.pause(performance.now());
    };
  }, [run, enabled]);
  useEffect(() => {
    if (!enabled || !visibility || paused || !run?.events.length) return;
    const timer = window.setInterval(refresh, 250);
    return () => clearInterval(timer);
  }, [enabled, visibility, paused, run, !!run?.events.length]);
  useLayoutEffect(() => {
    if (enabled) restore();
  }, [effective]);
  function restart() {
    if (p.confirmRestart) suspend();
    if (
      p.confirmRestart &&
      run?.events.length &&
      !confirm("Restart this attempt? Document progress will be kept.")
    )
      return;
    b.start(b.index, true);
    notify(undefined);
    refresh();
  }
  function press(key: string, physical = true) {
    if (!enabled || !b.run || b.run !== run || document.hidden) return;
    const hit = b.press(key, performance.now(), true);
    if (!hit) return;
    if (hit.ok) void click(audible(p), key, p.volume);
    else errorSound(audible(p), p.volume);
    if (hit.result) {
      if (!quiet && b.options.sound) void click(audible(p), " ", p.volume);
      const next = b.next();
      if (
        next < 0 ||
        !hit.result.complete ||
        !(b.options.auto || b.options.quiet)
      ) {
        finish();
        return hit.ok;
      }
      if (alarm) notify(hit.result);
      b.continue(next);
      setPart(next);
    }
    if (!hit.result) auto.typed(physical && effective === "Typing Only");
    refresh();
    return hit.ok;
  }
  const input = useRef(press);
  useLayoutEffect(() => {
    input.current = press;
  });
  const [virtual] = useState(() => (key: string) => input.current(key, false));
  const { pressed, modifiers } = usePracticeKeys({
    active: active && !blocked && !panel,
    blocked: !enabled,
    paused,
    suspend,
    done: false,
    reactive: keyboard && p.feedback !== "Learning",
    press,
    again: restart,
    escape: () => {
      if (effective !== "Typing Only") change("Typing Only");
      else suspend();
    },
  });
  function close() {
    open("");
    if (!b.run) {
      if (!b.current) {
        back();
        return;
      }
      b.start();
    }
    refresh();
  }
  function jump(i: number, pos?: number) {
    if (i < 0) return;
    b.start(i, false, pos);
    setPart(i);
    notify(undefined);
    close();
  }
  const ref = <Reference book={b} page={page} change={go} />;
  const stats = run?.stats(performance.now());
  const stage = run && (
    <StudyPassage
      key={run.id}
      book={b}
      p={p}
      paused={paused}
      restart={restart}
      press={press}
    />
  );
  const silent = auto.quiet && !paused && !panel && !blocked;
  const advance = () => {
    notify(undefined);
    restore();
  };
  if (!active) return null;
  return (
    <main
      ref={root}
      className={
        "training study st-typing " +
        p.theme.split(" ")[0] +
        (silent ? " quiet" : "") + (auto.hidden ? " cursor-hidden" : "")
      }
      data-background={p.background}
      data-keycaps={p.keycaps}
      style={
        { "--dim": p.dim / 100 } as CSSProperties
      }
      onClickCapture={(e) => {
        if (
          e.detail &&
          (e.target as HTMLElement).closest(
            ".board button,.practice-bar button",
          )
        )
          restore();
      }}
    >
      <TrainingHeader
        {...header}
        p={p}
        current="Study"
        study={back}
        inert={silent || blocked || !!panel}
      />
      <section inert={blocked || !!panel}>
          <div className="st-context">
            <div className="st-row">
              <button
                onClick={back}
                aria-label="Return to Document"
                title={
                  b.doc.title + (b.doc.filename ? " · " + b.doc.filename : "")
                }
              >
                <ArrowLeft />
                <span>{b.doc.title}</span>
              </button>
              {b.current && (
                <button
                  onClick={() => open("Navigator")}
                  aria-haspopup="dialog"
                >
                  {b.label()}
                </button>
              )}
              <Picker
                label="Reference view"
                options={views}
                index={views.indexOf(effective)}
                change={(i) => change(views[i])}
              />
            </div>
            {b.options.progress && <Progress book={b} />}
          </div>
        {effective !== "Reference View" && visibility && stats && (
          <LiveMetrics visibility={p} seconds={null} {...stats} />
        )}
        {effective === "Reference View" ? (
          ref
        ) : effective === "Split View" ? (
          <Split book={b} left={ref}>
            {stage}
          </Split>
        ) : (
          stage
        )}
        {effective !== "Reference View" && keyboard && run && (
          <div className="keyboard-slot">
            <div>
              <VirtualKeyboard
                pressed={pressed}
                modifiers={modifiers}
                expected={
                  p.feedback !== "Reactive" || p.guidance
                    ? run.expected
                    : undefined
                }
                extended={!p.lettersOnly}
                hints={p.feedback !== "Reactive"}
                guidance={p.guidance}
                press={virtual}
              />
            </div>
          </div>
        )}
      </section>
      <footer
        className="practice-bar"
        aria-label="Study controls"
        inert={silent || blocked || !!panel}
      >
        {effective !== "Reference View" && (
          <>
            <button aria-label="Restart" title="Restart" onClick={restart}>
              <RotateCcw />
            </button>
            <button
              aria-label={keyboard ? "Hide keyboard" : "Show keyboard"}
              aria-keyshortcuts="Alt+K"
              onClick={toggleKeyboard}
            >
              <Keyboard />
            </button>
          </>
        )}
        <button
          aria-label="Study settings"
          title="Study settings"
          onClick={() => open("Study settings")}
        >
          <Settings />
        </button>
        {effective === "Reference View" ? (
          <button onClick={() => change("Typing Only")}>Type</button>
        ) : (
          <button
            aria-label={paused ? "Resume" : "Pause"}
            disabled={!run?.events.length}
            onClick={togglePause}
          >
            {paused ? <Play /> : <Pause />}
            {paused ? "Resume" : "Pause"}
          </button>
        )}
      </footer>
      {panel === "Study settings" ? (
        <StudySettings book={b} refresh={refresh} close={close} back={back} />
      ) : (
        panel && (
          <Panel name={panel} close={close}>
            {panel === "Navigator" ? (
              <Navigator book={b} jump={jump} />
            ) : (
              report && <Detail records={[report]} />
            )}
          </Panel>
        )
      )}
      {notice && alarm && (
        <Notice
          key={part}
          record={notice}
          book={b}
          close={advance}
          report={() => {
            show(notice);
            notify(undefined);
            open("Session report");
          }}
        />
      )}
    </main>
  );
}
