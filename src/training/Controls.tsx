import {
  AlignLeft,
  ChartNoAxesColumn,
  Timer,
  Volume2,
  VolumeX,
  Settings2,
  Keyboard,
  RotateCcw,
  Flag,
  Target,
  Shuffle,
  Pause,
  Mountain,
  Palette,
  CircleUserRound,
  Maximize,
  Play,
} from "lucide-react";
import { duration, type Session } from "../session";
import type { defaults } from "../usePreferences";
import { unit } from "./model";

type Common = {
  p: typeof defaults;
  open: (name: string) => void;
  inert: boolean;
};

export function PracticeHeader({
  p,
  open,
  inert,
  pages,
  progress,
  focus,
}: Common & {
  pages: () => void;
  progress: () => void;
  focus: () => void;
}) {
  return (
    <header className="top-nav" inert={inert}>
      <strong>
        <Mountain />
        Typing<span>PRo</span>
      </strong>
      <nav aria-label="Main navigation">
        <button
          aria-current="page"
          onClick={() =>
            document
              .querySelector<HTMLElement>(".training .copy")
              ?.focus({ preventScroll: true })
          }
        >
          Practice
        </button>
        <button onClick={pages}>Pages</button>
        <button onClick={progress}>Progress</button>
      </nav>
      <div className="tools">
        <button
          aria-label="Theme"
          title={"Theme · " + p.theme}
          onClick={() => open("Theme")}
        >
          <Palette />
        </button>
        <button
          aria-label="Sound"
          title={"Sound · " + p.sound + " · " + p.volume + "%"}
          onClick={() => open("Sound")}
        >
          {p.sound === "Silent" || !p.volume ? <VolumeX /> : <Volume2 />}
        </button>
        <button
          className="focus-button"
          title="Focus mode (Esc to exit)"
          aria-label="Focus"
          onClick={focus}
        >
          <Maximize />
          <span>Focus</span>
        </button>
        <button
          aria-label="Profiles"
          title="Appearance profiles"
          onClick={() => open("Profiles")}
        >
          <CircleUserRound />
        </button>
      </div>
    </header>
  );
}

export function Controls({
  session,
  open,
  inert,
  restart,
  refresh,
  keyboard,
  toggleKeyboard,
  shortcut,
  finish,
  paused,
  resume,
}: Omit<Common, "p"> & {
  session: Session;
  restart: () => void;
  refresh: () => void;
  keyboard: boolean;
  toggleKeyboard: () => void;
  shortcut: string;
  finish: () => void;
  paused: boolean;
  resume: () => void;
}) {
  const { config, setup } = session;
  const time = config.one
    ? "One round"
    : "count" in config
      ? config.count + " " + unit(setup.content, config.count)
      : config.seconds !== null && config.seconds <= 60
        ? config.seconds + "s"
        : duration(config.seconds);
  const keys = config.mode === "Keys" ? config.drill.keys.length : 0;
  const visibility = keyboard ? "Hide keyboard" : "Show keyboard";
  const labels: Record<string, string> = {
    "Common Words": "Words",
    "Selected Keys": "Content",
    "Famous Quotes": "Quotes",
    "Mixed Practice": "Mixed",
  };
  const primary = [
    [Timer, "Duration", time],
    [AlignLeft, "Content", labels[setup.content] ?? setup.content],
    [ChartNoAxesColumn, "Difficulty", setup.difficulty],
    [Target, "Keys", keys === 1 ? "1 Key" : keys ? keys + " Keys" : "Keys"],
  ] as const;
  return (
    <footer
      className="practice-bar"
      aria-label="Practice controls"
      inert={inert}
    >
      <div className="primary-controls">
        {primary.map(([Icon, name, value]) => (
          <button
            key={name}
            aria-label={name}
            aria-description={value}
            aria-haspopup="dialog"
            aria-pressed={name === "Keys" ? !!keys : undefined}
            title={
              name === "Keys"
                ? "Practise selected keys"
                : name === "Content" && keys
                  ? "Return to regular content"
                  : name + " · " + value
            }
            onClick={() => open(name)}
          >
            <Icon />
            {value}
          </button>
        ))}
      </div>
      <div className="practice-actions">
        <button
          className="restart"
          aria-label="Restart"
          title="Restart this exercise"
          onClick={restart}
        >
          <RotateCcw /> Restart {shortcut !== "Off" && <kbd>{shortcut}</kbd>}
        </button>
        <button
          aria-label={visibility}
          title={visibility}
          aria-pressed={keyboard}
          aria-keyshortcuts="Alt+K"
          onClick={toggleKeyboard}
        >
          <Keyboard />
        </button>
        <button
          aria-label="Settings"
          title="Practice settings"
          onClick={() => open("Settings")}
        >
          <Settings2 />
        </button>
        <button
          aria-label="Generate new exercise"
          title="Generate new exercise"
          onClick={refresh}
        >
          <Shuffle />
        </button>
        {!!session.events.length && (
          <button
            onClick={resume}
            aria-label={paused ? "Resume" : "Pause"}
            title={paused ? "Resume" : "Pause"}
          >
            {paused ? <Play /> : <Pause />}
            <span>{paused ? "Resume" : "Pause"}</span>
          </button>
        )}
        {!!session.events.length && (
          <button
            className="finish"
            aria-label="Finish"
            title="Finish and view results"
            onClick={finish}
          >
            <Flag />
            <span>Finish</span>
          </button>
        )}
      </div>
    </footer>
  );
}
