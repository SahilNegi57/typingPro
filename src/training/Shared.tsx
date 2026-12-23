import type { ReactNode } from "react";
import {
  Mountain,
  Palette,
  Volume2,
  VolumeX,
  CircleUserRound,
  Maximize,
  Minimize,
  Flag,
} from "lucide-react";
import { clock } from "../session";
import type { defaults } from "../usePreferences";

type Preferences = typeof defaults;

export function TrainingHeader({
  p,
  current,
  inert,
  open,
  practice,
  pages,
  progress,
  focus,
  focused = false,
}: {
  p: Preferences;
  current: "Practice" | "Pages";
  inert: boolean;
  open: (name: string) => void;
  practice: () => void;
  pages: () => void;
  progress: () => void;
  focus?: () => void;
  focused?: boolean;
}) {
  return (
    <header className="top-nav" inert={inert}>
      <strong>
        <Mountain />
        Typing<span>PRo</span>
      </strong>
      <nav aria-label="Main navigation">
        <button
          aria-current={current === "Practice" ? "page" : undefined}
          onClick={practice}
        >
          Practice
        </button>
        <button
          aria-current={current === "Pages" ? "page" : undefined}
          onClick={pages}
        >
          Pages
        </button>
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
        {focus && (
          <button
            className="focus-button"
            title={
              focused ? "Exit focus mode (Esc)" : "Focus mode (Esc to exit)"
            }
            aria-label={focused ? "Exit focus mode" : "Focus"}
            onClick={focus}
          >
            {focused ? <Minimize /> : <Maximize />}
            <span>{focused ? "Exit focus" : "Focus"}</span>
          </button>
        )}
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

export function FinishButton({ finish }: { finish: () => void }) {
  return (
    <button
      className="finish"
      title="Finish and view results"
      onClick={finish}
      onKeyDown={(e) => {
        if (e.repeat && (e.key === "Enter" || e.key === " "))
          e.preventDefault();
      }}
    >
      <Flag />
      Finish
    </button>
  );
}

export function LiveMetrics({
  visibility,
  seconds,
  elapsed,
  wpm,
  accuracy,
  errors,
  children,
}: {
  visibility?: Pick<Preferences, "timer" | "accuracy" | "wpm" | "errors">;
  seconds: number | null;
  elapsed: number;
  wpm: number;
  accuracy: number;
  errors: number;
  children?: ReactNode;
}) {
  const passed = Math.floor(elapsed / 1000);
  const remaining = seconds !== null;
  return (
    <div className={visibility ? "glass metrics" : "pg-stats"}>
      {visibility?.timer !== false &&
        (children || (
          <span className="time">
            <b>{clock(remaining ? Math.max(0, seconds - passed) : passed)}</b>{" "}
            {remaining ? "Time left" : "Elapsed time"}
          </span>
        ))}
      {visibility?.wpm !== false && (
        <span>
          <b>{wpm}</b> WPM
        </span>
      )}
      {visibility?.accuracy !== false && (
        <span className="accuracy">
          <b>{accuracy}%</b> Accuracy
        </span>
      )}
      {visibility?.errors !== false && (
        <span className="error-count">
          <b className={errors ? "has-errors bad" : ""}>{errors}</b> Errors
        </span>
      )}
    </div>
  );
}
