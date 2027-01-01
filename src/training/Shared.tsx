import { memo, type ReactNode } from "react";
import {
  Mountain,
  Palette,
  Volume1,
  Volume2,
  VolumeX,
  ChevronDown,
  CircleUserRound,
  Flag,
} from "lucide-react";
import { clock } from "../session";
import type { defaults } from "../usePreferences";

type Preferences = typeof defaults;

export const TrainingHeader = memo(function TrainingHeader({
  p,
  current,
  inert,
  open,
  practice,
  pages,
  study,
  progress,
  toggleSound,
  soundOpen = false,
}: {
  p: Preferences;
  current: "Practice" | "Pages" | "Study";
  inert: boolean;
  open: (name: string) => void;
  practice: () => void;
  pages: () => void;
  study: () => void;
  progress: () => void;
  toggleSound: () => void;
  soundOpen?: boolean;
}) {
  const hint = (text: string) =>
    current === "Practice" ? { "data-tip": text } : { title: text };
  const Icon = p.muted ? VolumeX : p.volume < 45 ? Volume1 : Volume2;
  const brand = (
    <strong>
      <Mountain aria-hidden="true" />
      hill<span>Type</span>
    </strong>
  );
  return (
    <header className="top-nav" inert={inert}>
      {current === "Practice" ? <h1 aria-label="hillType typing practice">{brand}</h1> : brand}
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
        <button
          aria-current={current === "Study" ? "page" : undefined}
          onClick={study}
        >
          Study
          {!__STUDY_ENABLED__ && <span className="soon-badge">Soon</span>}
        </button>
        <button onClick={progress}>Progress</button>
      </nav>
      <div className="tools">
        <button
          aria-label="Theme"
          {...hint("Theme · " + p.theme)}
          onClick={() => open("Theme")}
        >
          <Palette />
        </button>
        <div className="sound-control" data-on={soundOpen || undefined}>
          <button
            className="sound-toggle"
            aria-label={p.muted ? "Unmute typing sounds" : "Mute typing sounds"}
            aria-pressed={p.muted}
            {...hint(
              p.muted
                ? "Muted · " + p.sound + " · " + p.volume + "%"
                : "Sound · " + p.sound + " · " + p.volume + "%",
            )}
            onClick={toggleSound}
          >
            <Icon />
          </button>
          <button
            className="sound-more"
            data-sound-settings
            aria-label="Sound settings"
            aria-haspopup="dialog"
            aria-expanded={soundOpen}
            {...hint("Sound settings")}
            onClick={() => open("Sound")}
          >
            <ChevronDown />
          </button>
        </div>
        <button
          aria-label="Profiles"
          {...hint("Appearance profiles")}
          onClick={() => open("Profiles")}
        >
          <CircleUserRound />
        </button>
      </div>
    </header>
  );
});

export function FinishButton({ finish, toolbar = false }: { finish: () => void; toolbar?: boolean }) {
  const hint = "Finish and view results";
  return (
    <button
      className="finish"
      title={toolbar ? undefined : hint}
      data-tip={toolbar ? hint : undefined}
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

export function sessionClock(seconds: number | null, elapsed: number) {
  const passed = Math.floor(elapsed / 1000);
  return clock(seconds === null ? passed : Math.max(0, seconds - passed));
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
  const remaining = seconds !== null;
  return (
    <div className={visibility ? "glass metrics" : "pg-stats"}>
      {visibility?.timer !== false &&
        (children || (
          <span className="time">
            <b>{sessionClock(seconds, elapsed)}</b>{" "}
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
