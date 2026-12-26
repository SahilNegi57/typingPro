import {
  AlignLeft,
  ChartNoAxesColumn,
  Timer,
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

export function Controls({
  session,
  open,
  inert,
  minimal,
  restart,
  refresh,
  keyboard,
  toggleKeyboard,
  shortcut,
  finish,
  paused,
  resume,
}: {
  open: (name: string) => void;
  inert: boolean;
  minimal: boolean;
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
  const primary = [
    [Timer, "Duration", time],
    [AlignLeft, "Content", setup.content],
    [ChartNoAxesColumn, "Difficulty", setup.difficulty],
    [
      Target,
      "Keys",
      !keys || keys === 26 ? "All Keys" : keys === 1 ? "1 Key" : keys + " Keys",
    ],
  ] as const;
  return (
    <footer
      className="practice-bar"
      data-minimal={minimal}
      aria-label="Practice controls"
      inert={inert}
    >
      <div className="primary-controls" inert={minimal}>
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
        <div className="practice-commands" inert={minimal}>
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
            aria-pressed={keyboard}
            aria-keyshortcuts="Alt+K"
            onClick={toggleKeyboard}
          >
            <Keyboard />
          </button>
          <button aria-label="Settings" onClick={() => open("Settings")}>
            <Settings />
          </button>
          <button aria-label="Generate new exercise" onClick={refresh}>
            <Shuffle />
          </button>
        </div>
        {!!session.events.length && (
          <button
            className="pause-control"
            onClick={resume}
            aria-label={paused ? "Resume" : "Pause"}
            title={paused ? "Resume" : "Pause"}
          >
            {paused ? <Play /> : <Pause />}
            <span>{paused ? "Resume" : "Pause"}</span>
          </button>
        )}
        {!!session.events.length && <FinishButton finish={finish} />}
      </div>
    </footer>
  );
}
