import { useState } from "react";
import { Keyboard } from "lucide-react";
import { defaults } from "../usePreferences";
import { feedbackModes } from "../Keyboard";
import { click } from "../practice";

type Preferences = typeof defaults;
type KeysOf<T> = {
  [K in keyof Preferences]: Preferences[K] extends T ? K : never;
}[keyof Preferences];

export function PracticeSettings({
  panel,
  pages,
  p,
  set,
  customize,
  strict,
  setStrict,
}: {
  panel: string;
  pages: boolean;
  p: Preferences;
  set: (next: Preferences) => void;
  customize: () => void;
  strict: boolean;
  setStrict: (strict: boolean) => void;
}) {
  const [section, select] = useState(panel === "Settings" ? "General" : panel);
  const update = (patch: Partial<Preferences>) => set({ ...p, ...patch });
  function check(key: KeysOf<boolean>, title: string) {
    return (
      <label>
        {title}
        <input
          type="checkbox"
          checked={p[key]}
          onChange={(e) => update({ [key]: e.target.checked })}
        />
      </label>
    );
  }
  function range(
    key: KeysOf<number>,
    title: string,
    min: number,
    max: number,
    suffix = "%",
  ) {
    return (
      <label>
        {title} · {p[key]}
        {suffix}
        <input
          type="range"
          aria-label={title}
          min={min}
          max={max}
          value={p[key]}
          onChange={(e) => update({ [key]: +e.target.value })}
        />
      </label>
    );
  }
  function menu(key: KeysOf<string>, title: string, options: string[]) {
    return (
      <label>
        {title}
        <select
          value={p[key]}
          onChange={(e) => update({ [key]: e.target.value })}
        >
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
    );
  }
  const keyboard = (
    <button
      aria-label={p.keyboard ? "Hide keyboard" : "Show keyboard"}
      aria-keyshortcuts="Alt+K"
      onClick={() => update({ keyboard: !p.keyboard })}
    >
      <Keyboard />
      {p.keyboard ? "Hide keyboard" : "Show keyboard"}
      <kbd>Alt + K</kbd>
    </button>
  );
  return (
    <div className="practice-settings">
      {panel === "Settings" && (
        <nav aria-label="Settings sections">
          {[
            "General",
            "Appearance",
            "Keyboard",
            "Sound",
            "Statistics",
            "Advanced",
          ].map((name) => (
            <button
              key={name}
              aria-pressed={section === name}
              onClick={() => select(name)}
            >
              {name}
            </button>
          ))}
        </nav>
      )}
      {section === "General" && (
        <>
          <h3>Typing Behaviour</h3>
          <label>
            Require the correct character to advance
            <input
              type="checkbox"
              checked={strict}
              onChange={(e) => setStrict(e.target.checked)}
            />
          </label>
          {menu("restartKey", "Quick restart", ["Tab", "Enter", "Off"])}
          <p>
            Quick restart works only in the typing area. Press Esc or Shift+Tab
            to leave it.
          </p>
          {check("automaticFocus", "Fade controls while typing")}
          {check("instructions", "Show typing instructions")}
          {check(
            "confirmRestart",
            "Confirm before restarting or generating a new exercise",
          )}
          <p>
            Focus stays on until you press Esc or finish. Choose what stays
            visible below.
          </p>
          {check("focusStats", "Show metrics in Focus Mode")}
          {check("focusKeyboard", "Show keyboard in Focus Mode")}
          {range("focusDim", "Extra dimming in focus", 0, 90)}
        </>
      )}
      {["Theme", "Appearance"].includes(section) && (
        <>
          {["Alpine Glass", "Midnight", "Dusk"].map((theme) => (
            <button
              key={theme}
              aria-pressed={p.theme === theme}
              onClick={() => update({ theme })}
            >
              {theme}
            </button>
          ))}
          {!pages &&
            menu("background", "Practice background", [
              "Theme",
              "Lake",
              "Plain",
            ])}
          {range("dim", "Dim background", 0, 90)}
        </>
      )}
      {section === "Appearance" && (
        <>
          {menu("font", "Font family", [
            "Consolas",
            "Courier New",
            "monospace",
          ])}
          {check("responsiveSize", "Automatic text size")}
          {!p.responsiveSize && range("size", "Text size", 22, 52, "px")}
          {range("line", "Line spacing", 145, 210)}
          {menu("caret", "Caret", ["Bar", "Underline", "Block"])}
          {(["upcoming", "correct", "wrong"] as const).map((key) => (
            <label key={key}>
              {
                {
                  upcoming: "Upcoming text",
                  correct: "Correct text",
                  wrong: "Incorrect text",
                }[key]
              }
              <input
                type="color"
                value={p[key]}
                onChange={(e) => update({ [key]: e.target.value })}
              />
            </label>
          ))}
        </>
      )}
      {section === "Keyboard" && (
        <>
          {keyboard}
          {check("focusKeyboard", "Show keyboard in Focus Mode")}
          {check("guidance", "Finger colours and next finger")}
          {menu("keycaps", "Keycaps", ["Classic", "Slate", "Frost"])}
          <h3>Layout</h3>
          <button
            aria-pressed={!p.lettersOnly}
            onClick={() => update({ lettersOnly: false })}
          >
            Full keyboard
          </button>
          <button
            aria-pressed={p.lettersOnly}
            onClick={() => update({ lettersOnly: true })}
          >
            Letters only
          </button>
          <h3>Feedback</h3>
          {feedbackModes.map((feedback) => (
            <button
              key={feedback}
              aria-pressed={p.feedback === feedback}
              onClick={() => update({ feedback })}
            >
              {feedback}
            </button>
          ))}
          <p>
            Reactive shows your keypresses. Learning highlights the next key.
            Both combines the two.
          </p>
        </>
      )}
      {section === "Sound" && (
        <>
          <p>
            Mechanical uses the original Holy Panda recordings. Choose a sound
            to preview it or Silent to mute.
          </p>
          {range("volume", "Volume", 0, 100)}
          {["Mechanical", "Silent", "Creamy", "Thock", "Clicky"].map(
            (sound) => (
              <button
                key={sound}
                aria-pressed={p.sound === sound}
                onClick={() => {
                  update({ sound });
                  void click(sound, "a", p.volume);
                }}
              >
                {sound}
              </button>
            ),
          )}
        </>
      )}
      {section === "Statistics" && (
        <>
          {check("stats", "Show live statistics")}
          {check("timer", "Timer or progress")}
          {check("wpm", "WPM")}
          {check("accuracy", "Accuracy")}
          {check("errors", "Errors")}
          {check("focusStats", "Show metrics in Focus Mode")}
        </>
      )}
      {section === "Advanced" && (
        <>
          <button onClick={customize}>Custom typing rules</button>
          <p>
            Adjust the difficulty and character mix. Applying a new setup starts
            a new exercise.
          </p>
          <button onClick={() => set({ ...defaults, reading: p.reading })}>
            Reset practice settings
          </button>
        </>
      )}
    </div>
  );
}
