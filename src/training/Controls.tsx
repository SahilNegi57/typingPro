import { memo, type Ref } from "react";
import {
  AlignLeft,
  ChartNoAxesColumn,
  Timer,
  SlidersHorizontal,
  Settings,
  Keyboard,
  RotateCcw,
  Target,
  Shuffle,
  Pause,
  Play,
} from "lucide-react";
import { duration, type Session } from "../session";
import { FinishButton } from "./Shared";
import { unit } from "./model";

const presets = [15, 30, 60, 120];

export const Controls = memo(function Controls({
  session,
  started,
  open,
  chooseSeconds,
  inert,
  minimal,
  restartTarget,
  restart,
  refresh,
  keyboard,
  toggleKeyboard,
  shortcut,
  finish,
  paused,
  resume,
}: {
  chooseSeconds: (seconds: number) => void;
  open: (name: string) => void;
  inert: boolean;
  minimal: boolean;
  restartTarget: Ref<HTMLButtonElement>;
  session: Session;
  started: boolean;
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
  const selected = "seconds" in config ? config.seconds : null;
  const custom = selected === null || !presets.includes(selected);
  const keys = config.mode === "Keys" ? config.drill.keys.length : 0;
  const visibility = keyboard ? "Hide keyboard" : "Show keyboard";
  const primary = [
    [AlignLeft, "Content", setup.content],
    [ChartNoAxesColumn, "Difficulty", setup.difficulty],
    [
      Target,
      "Keys",
      !keys || keys === 26 ? "All Keys" : keys === 1 ? "1 Key" : keys + " Keys",
    ],
  ] as const;
  const restartHint = shortcut === "Off" ? "Restart exercise" : "Restart exercise (" + shortcut + ")";
  return (
    <>
    <footer
      className="practice-bar practice-toolbar"
      aria-label="Practice controls"
      inert={inert}
    >
      <div className="duration-presets" role="group" aria-label="Duration in seconds">
        <Timer aria-hidden />
        {presets.map((seconds) => (
          <button
            key={seconds}
            aria-label={seconds + " seconds"}
            aria-pressed={selected === seconds}
            onClick={() => chooseSeconds(seconds)}
          >
            {seconds}
          </button>
        ))}
        <button
          aria-label="Duration"
          aria-description={"Custom duration, counts or unlimited. Current selection " + time}
          aria-haspopup="dialog"
          aria-pressed={custom}
          data-tip="Custom duration"
          onClick={() => open("Duration")}
        >
          <SlidersHorizontal />
          {custom && time}
        </button>
      </div>
      <div className="primary-controls">
        {primary.map(([Icon, name, value]) => (
          <button
            key={name}
            aria-label={name}
            aria-description={value}
            aria-haspopup="dialog"
            aria-pressed={name === "Keys" ? !!keys : undefined}
            data-tip={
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
        <div className="practice-commands">
          <button
            className="restart"
            aria-label="Restart"
            data-tip={restartHint}
            aria-description={shortcut === "Off" ? undefined : shortcut + " in the typing passage"}
            onClick={restart}
          >
            <RotateCcw /> <span>Restart</span>
          </button>
          <button
            aria-label={visibility}
            aria-pressed={keyboard}
            aria-keyshortcuts="Alt+K"
            data-tip="Toggle keyboard · Alt + K"
            onClick={toggleKeyboard}
          >
            <Keyboard />
          </button>
          <button aria-label="Settings" data-tip="Open settings" onClick={() => open("Settings")}>
            <Settings />
          </button>
          <button aria-label="Generate new exercise" data-tip="Generate new exercise" onClick={refresh}>
            <Shuffle />
          </button>
        </div>
        {started && (
          <button
            className="pause-control"
            onClick={resume}
            aria-label={paused ? "Resume" : "Pause"}
            data-tip={paused ? "Resume" : "Pause"}
          >
            {paused ? <Play /> : <Pause />}
            <span>{paused ? "Resume" : "Pause"}</span>
          </button>
        )}
        {started && <FinishButton finish={finish} toolbar />}
      </div>
    </footer>
    {minimal && (
      <button
        ref={restartTarget}
        className="minimal-restart"
        aria-label="Restart exercise"
        aria-description={restartHint}
        data-tip={restartHint}
        onClick={restart}
      >
        <RotateCcw aria-hidden />
      </button>
    )}
    </>
  );
});
