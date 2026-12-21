import { useState } from "react";
import { X } from "lucide-react";
import {
  alphabet,
  defaultKeys,
  randomKeys,
  rows,
  validKeys,
  type KeyDrill,
} from "./practice";
import { duration, type Exercise } from "./session";

import { groupCounts as counts } from "./usePreferences";
const times = [30, 60, 180, 300];
const presets = {
  "Select All": alphabet,
  "Clear All": "",
  Reset: defaultKeys,
  Random: randomKeys,
  "Home Row": rows[1],
  "Top Row": rows[0],
  "Bottom Row": rows[2],
  "Left Hand": "qwertasdfgzxcvb",
  "Right Hand": "yuiophjklnm",
};

export function customSeconds(minutes: string, seconds: string) {
  if (!/^\d+$/.test(minutes) || !/^\d+$/.test(seconds)) return;
  const total = Number(minutes) * 60 + Number(seconds);
  if (Number(seconds) < 60 && total > 0 && total <= 3600) return total;
}

type OptionsProps = {
  panel: "Keys" | "Time";
  config: Exercise;
  initial: KeyDrill;
  cancel: () => void;
  groups: number;
  keyTime: number;
  apply: (config: Exercise) => void;
};

export function PracticeOptions({
  panel,
  config,
  initial,
  apply,
  cancel,
  groups,
  keyTime,
}: OptionsProps) {
  const keysPanel = panel === "Keys";
  const active = panel === config.mode;
  const timed = active && "seconds" in config;
  const initialSeconds = keysPanel ? keyTime : timed ? config.seconds : 60;
  const [keys, setKeys] = useState(initial.keys);
  const [mode, setMode] = useState(
    !keysPanel
      ? "Time"
      : !timed
        ? "Groups"
        : config.seconds === null
          ? "Unlimited"
          : "Time",
  );
  const [count, setCount] = useState(
    active && "count" in config ? config.count : groups,
  );
  const [choice, setChoice] = useState<number | null | "Custom">(
    initialSeconds !== null && !times.includes(initialSeconds)
      ? "Custom"
      : initialSeconds,
  );
  const [minutes, setMinutes] = useState(
    String(Math.floor((initialSeconds ?? 60) / 60)),
  );
  const [seconds, setSeconds] = useState(String((initialSeconds ?? 60) % 60));
  const custom = mode === "Time" && choice === "Custom";
  const limit = choice === "Custom" ? customSeconds(minutes, seconds) : choice;
  const invalid =
    (keysPanel && !validKeys(keys)) || (custom && limit === undefined);

  function start() {
    if (invalid) return;
    if (keysPanel) {
      const drill = { ...initial, keys };
      if (mode === "Unlimited") apply({ mode: "Keys", drill, seconds: null });
      else if (mode === "Groups") apply({ mode: "Keys", drill, count });
      else if (typeof limit === "number")
        apply({ mode: "Keys", drill, seconds: limit });
    } else if (limit !== undefined) apply({ mode: "Time", seconds: limit });
  }

  return (
    <div className="practice-options">
      {keysPanel && (
        <div className="keys-heading">
          <h2>Keys</h2>
          <span role="status">{keys.length} selected</span>
          <button autoFocus aria-label="Close" onClick={cancel}>
            <X />
          </button>
        </div>
      )}
      <div className="options-body">
        {keysPanel && (
          <>
            <div className="presets">
              {Object.entries(presets).map(([name, selection]) => (
                <button
                  key={name}
                  onClick={() =>
                    setKeys(
                      typeof selection === "function" ? selection() : selection,
                    )
                  }
                >
                  {name}
                </button>
              ))}
            </div>
            {rows.map((row) => (
              <div className="row" key={row}>
                {[...row].map((key) => (
                  <button
                    key={key}
                    aria-pressed={keys.includes(key)}
                    className={keys.includes(key) ? "on" : ""}
                    onClick={() =>
                      setKeys(
                        keys.includes(key) ? keys.replace(key, "") : keys + key,
                      )
                    }
                  >
                    {key}
                  </button>
                ))}
              </div>
            ))}
            <div className="segments" role="group" aria-label="Practice type">
              {["Groups", "Time", "Unlimited"].map((m) => (
                <button
                  key={m}
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="limit-options" key={mode}>
          {mode === "Unlimited" && (
            <p>
              Keep practising until you choose Finish. There’s no countdown.
            </p>
          )}
          {mode === "Groups" &&
            counts.map((n) => (
              <button
                key={n}
                aria-label={n + " groups"}
                aria-pressed={count === n}
                onClick={() => setCount(n)}
              >
                {n}
              </button>
            ))}
          {mode === "Time" &&
            [...times, "Custom" as const, ...(!keysPanel ? [null] : [])].map(
              (value) => (
                <button
                  key={String(value)}
                  aria-pressed={choice === value}
                  onClick={() => {
                    if (value === null || (!keysPanel && value !== "Custom"))
                      apply({ mode: "Time", seconds: value });
                    else {
                      setChoice(value);
                    }
                  }}
                >
                  {value === "Custom"
                    ? value
                    : value === 60
                      ? "60 sec"
                      : duration(value)}
                </button>
              ),
            )}
          {custom && (
            <>
              <div className="custom-time">
                <label>
                  Minutes
                  <input
                    inputMode="numeric"
                    value={minutes}
                    aria-invalid={invalid && limit === undefined}
                    aria-describedby="duration-help"
                    onChange={(e) => setMinutes(e.target.value)}
                  />
                </label>
                <label>
                  Seconds
                  <input
                    inputMode="numeric"
                    value={seconds}
                    aria-invalid={invalid && limit === undefined}
                    aria-describedby="duration-help"
                    onChange={(e) => setSeconds(e.target.value)}
                  />
                </label>
              </div>
              <p
                id="duration-help"
                role="status"
                className={limit === undefined ? "error" : ""}
              >
                {limit === undefined
                  ? "Enter whole minutes and seconds (0–59) for a total of 1 second to 60 minutes."
                  : "Maximum duration is 60 minutes."}
              </p>
            </>
          )}
        </div>
      </div>
      {(keysPanel || custom) && (
        <div className="start-drill">
          {keysPanel && <button onClick={cancel}>Cancel</button>}
          <button disabled={invalid} className="on" onClick={start}>
            {keysPanel ? "Start Practice" : "Start"}
          </button>
        </div>
      )}
    </div>
  );
}
