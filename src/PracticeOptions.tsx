import { useState, useMemo } from "react";
import {
  X,
  BookOpen,
  WholeWord,
  Quote,
  MessageCircle,
  Shuffle,
  Hash,
  Keyboard,
  AtSign,
  Speech,
  RefreshCw,
  Check,
} from "lucide-react";
import {
  alphabet,
  defaultKeys,
  randomKeys,
  rows,
  validKeys,
  type KeyDrill,
} from "./practice";
import { duration, Session } from "./session";

import {
  exercise,
  groupCounts as counts,
  type Practice,
} from "./usePreferences";
import {
  categories,
  levels,
  rounds,
  numeric,
  fixed,
  unit,
  setupError,
  standard,
  type Category,
  type Setup,
} from "./training/model";
import { pangrams } from "./training/content";
import { RulesPanel } from "./training/Rules";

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

const tabs = ["Content", "Difficulty", "Duration"];
export const setupPanels = [...tabs, "Custom rules"];
const cards = [
  [WholeWord, "Build speed with familiar vocabulary."],
  [BookOpen, "Practise natural everyday writing."],
  [MessageCircle, "Pangrams with every letter of the alphabet."],
  [Quote, "Type original lines from Shakespeare."],
  [Speech, "Improve coordination and precision."],
  [Hash, "Build numerical accuracy."],
  [AtSign, "Master punctuation and special keys."],
  [Keyboard, "Choose letters or a hand to train."],
  [Shuffle, "Combine words and other challenges."],
] as const;
const descriptions = [
  "Short lowercase words",
  "Longer familiar words",
  "Capitals and everyday punctuation",
  "Numbers, dates and complex punctuation",
  "Symbols and technical vocabulary",
  "Choose your own rules",
];
const contentNames: Partial<Record<Category, string>> = {
  Pangrams: "All 26 Letters",
  "Famous Quotes": "Quotes",
  "Mixed Practice": "Mixed",
};
type Kind = "Groups" | "Words" | "Rounds" | "Time" | "Unlimited" | "One round";
export function PracticeOptions({
  panel,
  practice,
  session,
  initial,
  cancel,
  apply,
}: {
  panel: string;
  practice: Practice;
  session: Session;
  initial: KeyDrill;
  cancel: () => void;
  apply: (preview: Session) => void;
}) {
  const targeted = panel === "Keys" && initial.strategy === "weak";
  const direct = panel === "Keys" && !targeted;
  const rules = panel === "Custom rules";
  const [tab, show] = useState(
    panel === "Keys" ? "Content" : rules ? "Difficulty" : panel,
  );
  const [s, update] = useState<Setup>(
    targeted
      ? { ...standard, content: "Selected Keys" }
      : direct
        ? { ...session.setup, content: "Selected Keys" }
        : rules
          ? { ...session.setup, difficulty: "Custom" }
          : session.setup,
  );
  const c = s.content,
    keysPanel = c === "Selected Keys",
    fixedText = fixed(c);
  const [keys, setKeys] = useState(targeted ? initial.keys : practice.keys);
  const [strategy, setStrategy] = useState(
    rules
      ? "custom"
      : targeted
        ? initial.strategy
        : session.config.mode === "Keys"
          ? session.config.drill.strategy
          : "custom",
  );
  const [alternative, regenerate] = useState<Session>();
  const [advanced, expand] = useState(rules);
  const [editor, editSelection] = useState<Category | null>(
    panel === "Keys" ? "Selected Keys" : null,
  );
  const [customCount, enterCount] = useState(false);
  const [editedLength, markLengthEdited] = useState(false);
  const [count, chooseCount] = useState(
    String(targeted ? 25 : keysPanel ? practice.groups : practice.words),
  );
  const [kind, choose] = useState<Kind>(
    targeted
      ? "Groups"
      : direct && session.config.mode !== "Keys"
        ? practice.timedKeys
          ? practice.keySeconds === null
            ? "Unlimited"
            : "Time"
          : "Groups"
        : session.config.one
          ? "One round"
          : "count" in session.config
            ? rounds(c)
              ? "Rounds"
              : keysPanel || numeric(c)
                ? "Groups"
                : "Words"
            : session.config.seconds === null
              ? "Unlimited"
              : "Time",
  );
  const [time, setTime] = useState(
    keysPanel ? practice.lastKeyTime : (practice.seconds ?? 60),
  );
  const [minutes, min] = useState(String(Math.floor(time / 60)));
  const [seconds, sec] = useState(String(time % 60));
  const [custom, useCustom] = useState(!times.includes(time));
  const selected = s.pangram;
  const timed = kind === "Time" || kind === "Unlimited";
  const counted = !timed && kind !== "One round";
  const length =
    kind === "Unlimited"
      ? null
      : custom
        ? customSeconds(minutes, seconds)
        : time;
  const countKind = rounds(c)
    ? "Rounds"
    : keysPanel || numeric(c)
      ? "Groups"
      : "Words";
  const countOK = /^\d+$/.test(count) && +count >= 1 && +count <= 10000;
  const issue =
    keysPanel && !validKeys(keys)
      ? "Choose at least one letter."
      : timed && length === undefined
        ? "Enter whole minutes and seconds (0–59) for a total of 1 second to 60 minutes."
        : counted && !countOK
          ? "Choose a whole number from 1 to 10,000."
          : setupError(s);
  const preview = useMemo(() => {
    if (issue) return;
    const p: Practice = {
      ...practice,
      setup: s,
      keys,
      strategy,
      mode: keysPanel ? "Keys" : timed ? "Time" : "Words",
      timedKeys: timed,
      seconds: length ?? null,
      keySeconds: length ?? null,
      one: kind === "One round",
      groups: +count,
      words: +count,
    };
    return new Session(exercise(p), alternative ?? session);
  }, [
    s,
    keys,
    strategy,
    kind,
    length,
    count,
    issue,
    alternative,
    session,
    practice,
  ]);
  function change(part: Partial<Setup>) {
    if (part.difficulty && keysPanel) setStrategy("custom");
    update({ ...s, ...part });
  }
  function chooseContent(content: Category) {
    editSelection(
      content === "Selected Keys" || content === "Pangrams" ? content : null,
    );
    if (content === c) return;
    if (editedLength) {
      if (counted)
        choose(
          rounds(content)
            ? "Rounds"
            : numeric(content) || content === "Selected Keys"
              ? "Groups"
              : "Words",
        );
      if (content === "Selected Keys") setStrategy("custom");
    } else if (content === "Selected Keys") {
      choose(
        practice.timedKeys
          ? practice.keySeconds === null
            ? "Unlimited"
            : "Time"
          : "Groups",
      );
      chooseCount(String(practice.groups));
      pickTime(practice.lastKeyTime);
      setStrategy("custom");
    } else if (keysPanel || rounds(content) !== rounds(c)) {
      choose(
        rounds(content)
          ? "One round"
          : practice.mode === "Words"
            ? numeric(content)
              ? "Groups"
              : "Words"
            : practice.seconds === null
              ? "Unlimited"
              : "Time",
      );
      chooseCount(String(practice.words));
      pickTime(practice.seconds ?? 60);
    } else if (counted)
      choose(
        numeric(content) ? "Groups" : rounds(content) ? "Rounds" : "Words",
      );
    change({ content });
  }
  function pickTime(t: number) {
    setTime(t);
    useCustom(!times.includes(t));
    min(String(Math.floor(t / 60)));
    sec(String(t % 60));
  }
  function editKeys(next: string) {
    setKeys(next);
    setStrategy("custom");
  }
  const sample = preview?.blocks[0] ?? "";
  const end =
    !rounds(c) && sample.length > 84 ? sample.lastIndexOf(" ", 84) : -1;
  const options = (
    <div
      className="length-options"
      onChangeCapture={() => markLengthEdited(true)}
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("button")) markLengthEdited(true);
      }}
    >
      <div className="segments" role="group" aria-label="Practice length">
        {([countKind, "Time", "Unlimited", "One round"] as Kind[]).map((m) => (
          <button key={m} aria-pressed={kind === m} onClick={() => choose(m)}>
            {m}
          </button>
        ))}
      </div>
      <p>
        {kind === "Time"
          ? "Practise until the timer runs out."
          : kind === "Unlimited"
            ? "Keep practising until you choose Finish."
            : kind === "One round"
              ? rounds(c)
                ? "Complete one whole prompt."
                : "Complete one exercise of ten " + unit(c) + "."
              : "Finish after the selected number of " + unit(c) + "."}
      </p>
      {counted && (
        <div className="chips">
          {counts.map((n) => (
            <button
              key={n}
              aria-label={n + " " + unit(c)}
              aria-pressed={!customCount && +count === n}
              onClick={() => {
                chooseCount(String(n));
                enterCount(false);
              }}
            >
              {n}
            </button>
          ))}
          <button
            aria-pressed={customCount || !counts.includes(+count)}
            onClick={() => enterCount(true)}
          >
            Custom
          </button>
          {(customCount || !counts.includes(+count)) && (
            <label>
              Number of {unit(c)}{" "}
              <input
                inputMode="numeric"
                value={count}
                onChange={(e) => chooseCount(e.target.value)}
              />
            </label>
          )}
        </div>
      )}
      {kind === "Time" && (
        <>
          <div className="chips">
            {times.map((t) => (
              <button
                key={t}
                aria-pressed={!custom && time === t}
                onClick={() => pickTime(t)}
              >
                {t === 60 ? "60 sec" : duration(t)}
              </button>
            ))}
            <button aria-pressed={custom} onClick={() => useCustom(true)}>
              Custom
            </button>
          </div>
          {custom && (
            <div className="custom-time">
              <label>
                Minutes
                <input
                  inputMode="numeric"
                  value={minutes}
                  onChange={(e) => min(e.target.value)}
                />
              </label>
              <label>
                Seconds
                <input
                  inputMode="numeric"
                  value={seconds}
                  onChange={(e) => sec(e.target.value)}
                />
              </label>
            </div>
          )}
        </>
      )}
    </div>
  );
  return (
    <div className="setup" data-tab={tab}>
      <div className="setup-top">
        <h2>
          {tab === "Difficulty" && advanced
            ? "Custom rules"
            : tab === "Content" && editor
              ? editor
              : tab === "Duration"
                ? "Practice length"
                : tab}
        </h2>
        <button
          autoFocus
          title="Close (Esc)"
          aria-label="Close"
          onClick={cancel}
        >
          <X />
        </button>
      </div>
      <div className="setup-tabs">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={t === tab}
            onClick={() => {
              show(t);
              expand(false);
              editSelection(null);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="setup-scroll" key={tab + advanced + editor}>
        {tab === "Content" && (
          <>
            {editor ? (
              <button onClick={() => editSelection(null)}>← All content</button>
            ) : (
              <div className="choice-grid">
                {categories.map((name, i) => {
                  const [Icon, help] = cards[i];
                  return (
                    <button
                      key={name}
                      aria-label={name}
                      aria-pressed={c === name}
                      onClick={() => chooseContent(name)}
                    >
                      <Icon />
                      <span>
                        {contentNames[name] ?? name}
                        <small>{help}</small>
                      </span>
                      {c === name && <Check />}
                    </button>
                  );
                })}
              </div>
            )}
            {editor === "Pangrams" && (
              <>
                <p>
                  A pangram is a sentence containing all 26 letters of the
                  English alphabet.
                </p>
                <label>
                  Starting pangram{" "}
                  <select
                    value={selected}
                    onChange={(e) =>
                      change({ pangram: +e.target.value, sequence: true })
                    }
                  >
                    <option value={-1}>Random pangram</option>
                    {pangrams.map((p, i) => (
                      <option key={p} value={i}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="chips">
                  <button
                    aria-pressed={s.sequence && kind !== "One round"}
                    onClick={() => {
                      change({ sequence: true });
                      if (kind === "One round") choose("Unlimited");
                    }}
                  >
                    Practise a sequence
                  </button>
                  <button
                    disabled={!preview}
                    aria-pressed={!s.sequence && s.pangram >= 0}
                    onClick={() => {
                      const n =
                        selected >= 0
                          ? selected
                          : pangrams.indexOf(preview!.blocks[0]);
                      change({ pangram: n, sequence: false });
                      if (kind === "One round") choose("Unlimited");
                    }}
                  >
                    Repeat this pangram
                  </button>
                </div>
              </>
            )}
            {editor === "Selected Keys" && (
              <div className="key-editor">
                <div className="keys-heading">
                  <h3>Selected Keys</h3>
                  <span role="status">{keys.length} selected</span>
                </div>
                <p>
                  {strategy === "spacing"
                    ? "Practise spaces between short words. Edit a letter to switch to a custom selection."
                    : "When there are too few words, we build groups from just your letters."}
                </p>
                <div className="chips presets">
                  {Object.entries(presets).map(([name, value]) => (
                    <button
                      key={name}
                      onClick={() =>
                        editKeys(typeof value === "function" ? value() : value)
                      }
                    >
                      {name}
                    </button>
                  ))}
                </div>
                {rows.map((row) => (
                  <div className="row" key={row}>
                    {[...row].map((k) => (
                      <button
                        key={k}
                        className={keys.includes(k) ? "on" : ""}
                        aria-pressed={keys.includes(k)}
                        onClick={() =>
                          editKeys(
                            keys.includes(k) ? keys.replace(k, "") : keys + k,
                          )
                        }
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                ))}
                {options}
              </div>
            )}
          </>
        )}
        {tab === "Difficulty" &&
          (advanced ? (
            <>
              <button onClick={() => expand(false)}>← All levels</button>
              {fixedText ? (
                <p>
                  Original wording, case and punctuation stay intact. Custom
                  draws from all lengths. A pinned pangram takes priority.
                </p>
              ) : (
                <RulesPanel
                  content={c}
                  rules={s.rules}
                  change={(rules) => change({ rules, difficulty: "Custom" })}
                />
              )}
            </>
          ) : (
            <>
              <div className="choice-grid levels">
                {levels.map((d, i) => (
                  <button
                    key={d}
                    aria-label={d}
                    aria-pressed={s.difficulty === d}
                    onClick={() => {
                      change({ difficulty: d });
                      expand(d === "Custom");
                    }}
                  >
                    <span>
                      {d}
                      <small>{descriptions[i]}</small>
                    </span>
                    {s.difficulty === d && <Check />}
                  </button>
                ))}
              </div>
              {fixedText && (
                <p>
                  Levels select prompt lengths. Original text and pinned
                  pangrams stay intact.
                </p>
              )}
              {numeric(c) && <p>Levels change group length and formats.</p>}
              {keysPanel && (
                <p>
                  Levels change group length and capitals. Custom enables
                  numbers and marks.
                </p>
              )}
            </>
          ))}
        {tab === "Duration" && options}
        <label className="check-line">
          <input
            type="checkbox"
            checked={s.strict}
            onChange={(e) => change({ strict: e.target.checked })}
          />{" "}
          Require the correct character to advance
        </label>
      </div>
      <div className="setup-bottom">
        <div className="sample-head">
          <span>
            Live preview · {c} · {s.difficulty}
          </span>
          <button
            aria-label="Refresh example"
            title="Refresh example"
            disabled={!!issue}
            onClick={() => {
              if (c === "Pangrams" && s.pangram >= 0) {
                const n = (s.pangram + 1) % pangrams.length;
                change({ pangram: n });
              }
              regenerate(preview);
            }}
          >
            <RefreshCw />
          </button>
        </div>
        {issue ? (
          <p role="alert">{issue}</p>
        ) : (
          <div key={preview?.blocks[0]} className="sample" aria-live="polite">
            {end > 0 ? sample.slice(0, end) + "…" : sample}
            {preview?.source && <small> — {preview.source}</small>}
          </div>
        )}
        <div className="setup-end">
          <small>
            {kind === "Time"
              ? length === undefined
                ? "Custom time"
                : duration(length)
              : counted
                ? count + " " + unit(c, +count)
                : kind}
          </small>
          <button onClick={cancel}>Cancel</button>
          <button
            className="on"
            aria-label="Apply and start practice"
            disabled={!preview}
            onClick={() => preview && apply(preview)}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
