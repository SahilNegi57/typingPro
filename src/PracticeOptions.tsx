import { useMemo, useState } from "react";
import {
  X,
  BookOpen,
  WholeWord,
  Quote,
  MessageCircle,
  Shuffle,
  Hash,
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
  type KeyDrill,
} from "./practice";
import { Session, type Exercise } from "./session";
import { groupCounts, type Practice } from "./usePreferences";
import {
  levels,
  fixed,
  unit,
  setupError,
  standard,
  type Category,
  type Level,
  type Setup,
} from "./training/model";
import { pangrams } from "./training/content";
import { generator, keyError } from "./training/generate";
import { Choice } from "./training/Choice";
import { RulesPanel } from "./training/Rules";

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
export const setupPanels = [
  "Duration",
  "Content",
  "Difficulty",
  "Keys",
  "Custom rules",
];
const cards = [
  ["Common Words", WholeWord, "Build speed with familiar vocabulary."],
  ["Sentences", BookOpen, "Practise everyday writing."],
  ["Pangrams", MessageCircle, "Practise all 26 letters in a sentence."],
  ["Famous Quotes", Quote, "Type original lines from Shakespeare."],
  ["Tongue Twisters", Speech, "Practise tricky letter combinations."],
  ["Numbers", Hash, "Build numerical accuracy."],
  ["Symbols", AtSign, "Master punctuation and special keys."],
  ["Mixed Practice", Shuffle, "Combine words and other challenges."],
] as const;
const descriptions = [
  "Short lowercase words without punctuation.",
  "Simple sentences with capitals, commas and periods.",
  "Natural sentences and everyday punctuation.",
  "Numbers, dates and complex punctuation.",
  "Technical vocabulary and complex symbols.",
  "Choose your own typing rules.",
];
function levelExample(setup: Setup, difficulty: Level, drill: KeyDrill) {
  const next = { ...setup, difficulty };
  const issue = keyError(next, drill) || setupError(next);
  if (issue) return issue;
  // Isolate previews from the active session's shuffle bags and cursor.
  const sample = generator(next, drill)(10);
  if (setup.content === "Common Words" && difficulty === "Expert")
    return sample.slice(0, sample.indexOf(";") + 1);
  return sample.length > 83 ? sample.slice(0, 80).trimEnd() + "…" : sample;
}
type Props = {
  panel: string;
  practice: Practice;
  session: Session;
  initial: KeyDrill;
  cancel: () => void;
  apply: (preview: Session) => void;
};
type Length = { seconds: number | null } | { count: number; one?: boolean };
function lengthOf(config: Exercise): Length {
  return "seconds" in config
    ? { seconds: config.seconds }
    : { count: config.count, one: config.one };
}
// Only the unit changes when moving between words, rounds and key groups.
function configure(setup: Setup, length: Length, drill: KeyDrill): Exercise {
  if (setup.content === "Selected Keys")
    return { mode: "Keys", setup, drill, ...length };
  return "seconds" in length
    ? { mode: "Time", setup, ...length }
    : { mode: "Words", setup, ...length };
}

function DurationMenu({
  practice,
  session,
  choose,
  cancel,
}: {
  cancel: () => void;
  practice: Practice;
  session: Session;
  choose: (l: Length) => void;
}) {
  const c = session.setup.content;
  const config = session.config;
  const keys = config.mode === "Keys";
  const time = "seconds" in config ? config.seconds : undefined;
  const count = "count" in config && !config.one ? config.count : undefined;
  const counts = keys ? groupCounts.slice(0, 5) : groupCounts;
  const [custom, edit] = useState(count && !counts.includes(count) ? "count" : "time");
  const initial =
    time ?? (keys || practice.timedKeys ? practice.lastKeyTime : practice.seconds) ?? 60;
  const [minutes, min] = useState(String(Math.floor(initial / 60)));
  const [seconds, sec] = useState(String(initial % 60));
  const [amount, setAmount] = useState(
    String(count ?? (keys ? practice.groups : practice.words)),
  );
  const total = customSeconds(minutes, seconds);
  const valid = /^\d+$/.test(amount) && +amount >= 1 && +amount <= 10000;
  function submit() {
    if (custom === "time" && total) choose({ seconds: total });
    if (custom === "count" && valid) choose({ count: +amount });
  }
  return (
    <div
      className="length-options"
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement && e.key === "Enter") {
          e.preventDefault();
          submit();
        }
      }}
    >
      <div className="chips">
        <button aria-label="Custom time" aria-pressed={custom === "time"} onClick={() => edit("time")}>
          Custom time
        </button>
        <button aria-pressed={time === null} onClick={() => choose({ seconds: null })}>
          Unlimited
        </button>
      </div>
      {custom === "time" && (
        <>
          <div className="custom-time">
            <label>
              Minutes
              <input
                autoFocus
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
            <button className="on" disabled={!total} onClick={submit}>
              Apply
            </button>
          </div>
          {!total && (
            <p role="alert">
              Enter 1 second to 60 minutes. Use whole numbers and 0 to 59
              seconds.
            </p>
          )}
        </>
      )}
      <h3>{unit(c, 1)} count</h3>
      <div className="chips">
        {counts.map((n) => (
          <button
            key={n}
            aria-label={n + " " + unit(c)}
            aria-pressed={count === n}
            onClick={() => choose({ count: n })}
          >
            {n}
          </button>
        ))}
        <button
          aria-label="Custom count"
          aria-pressed={custom === "count"}
          onClick={() => edit("count")}
        >
          Custom
        </button>
      </div>
      {custom === "count" && (
        <>
          <div className="chips count-entry">
            <label>
              Number of {unit(c)}{" "}
              <input
                autoFocus
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <button className="on" disabled={!valid} onClick={submit}>
              Apply
            </button>
          </div>
          {!valid && (
            <p role="alert">Choose a whole number from 1 to 10,000.</p>
          )}
        </>
      )}
      <div className="chips duration-end">
        <button
          aria-pressed={!!config.one}
          onClick={() => choose({ count: 1, one: true })}
        >
          One round
        </button>
        <button onClick={cancel}>Cancel</button>
      </div>
    </div>
  );
}

function LetterPicker({
  keys,
  edit,
}: {
  keys: string;
  edit: (next: string) => void;
}) {
  return (
    <div className="key-editor">
      <p>Select All chooses all 26 letters. Reset restores A S D F J K L.</p>
      <div className="chips presets">
        {Object.entries(presets).map(([name, value]) => (
          <button
            key={name}
            onClick={() => edit(typeof value === "function" ? value() : value)}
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
                edit(keys.includes(k) ? keys.replace(k, "") : keys + k)
              }
            >
              {k}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export function PracticeOptions({
  panel,
  practice,
  session,
  initial,
  cancel,
  apply,
}: Props) {
  const targeted = panel === "Keys" && initial.strategy === "weak";
  const config = session.config;
  const [setup, setSetup] = useState<Setup>(() =>
    panel === "Keys"
      ? { ...(targeted ? standard : session.setup), content: "Selected Keys" }
      : panel === "Custom rules"
        ? { ...session.setup, difficulty: "Custom" }
        : session.setup,
  );
  const [drill, setDrill] = useState<KeyDrill>(() => {
    if (
      targeted ||
      config.mode !== "Keys" ||
      (panel === "Keys" && config.drill.strategy === "spacing")
    )
      return initial;
    return config.drill;
  });
  const [advanced, expand] = useState(panel === "Custom rules");
  const [example, showExample] = useState(session.setup.difficulty);
  const exampleText = useMemo(
    () => panel === "Difficulty" && !advanced
      ? levelExample(setup, example, drill)
      : "",
    [panel, advanced, setup, example, drill],
  );
  const [pangram, editPangram] = useState(false);
  const [alternative, regenerate] = useState<Session>();
  const [problem, warn] = useState("");
  const keys = panel === "Keys" && !advanced;
  const length = useMemo(
    () => (targeted ? { count: 25 } : lengthOf(config)),
    [config, targeted],
  );
  const issue = keyError(setup, drill) || setupError(setup);
  const preview = useMemo(
    () =>
      advanced && !issue
        ? new Session(configure(setup, length, drill), alternative ?? session)
        : undefined,
    [advanced, issue, setup, length, drill, alternative, session],
  );
  function commit(next: Setup, limit = length, selection = drill) {
    const error = keyError(next, selection) || setupError(next);
    if (error) {
      setSetup(next);
      warn(error);
      return;
    }
    const sameLength =
      "seconds" in limit
        ? "seconds" in config && limit.seconds === config.seconds
        : "count" in config &&
          limit.count === config.count &&
          !!limit.one === !!config.one;
    if (
      !session.done &&
      panel !== "Difficulty" &&
      !targeted &&
      sameLength &&
      next.content === session.setup.content &&
      next.difficulty === session.setup.difficulty &&
      !pangram &&
      !keys
    )
      return cancel();
    apply(new Session(configure(next, limit, selection), session));
  }
  function chooseContent(content: Category) {
    const next = { ...session.setup, content };
    if (content === "Pangrams") {
      setSetup(next);
      editPangram(true);
      warn("");
    } else commit(next);
  }
  function customize() {
    setSetup({ ...setup, difficulty: "Custom" });
    expand(true);
    warn("");
  }
  const title = advanced
    ? "Custom rules"
    : keys
      ? "Select Keys"
      : pangram
        ? "Pangrams"
        : panel;
  const sample = preview?.blocks[0] ?? "";
  const end = sample.length > 110 ? sample.lastIndexOf(" ", 110) : -1;
  return (
    <div className="setup">
      <div className="setup-top">
        <h2>{title}</h2>
        <button
          autoFocus
          title="Close (Esc)"
          aria-label="Close"
          onClick={cancel}
        >
          <X />
        </button>
      </div>
      <div className="setup-scroll" key={title}>
        {advanced ? (
          fixed(setup.content) ? (
            <p>
              Custom draws from all lengths. Original wording, case and
              punctuation stay intact. A pinned pangram takes priority.
            </p>
          ) : (
            <RulesPanel
              content={setup.content}
              rules={setup.rules}
              change={(rules) => setSetup({ ...setup, rules })}
            />
          )
        ) : panel === "Difficulty" ? (
          <div className="choice-grid levels">
            {levels.map((d, i) => (
              <button
                key={d}
                aria-label={d}
                aria-pressed={setup.difficulty === d}
                aria-describedby="level-example"
                onPointerEnter={() => showExample(d)}
                onFocus={() => showExample(d)}
                onClick={() =>
                  d === "Custom"
                    ? customize()
                    : commit({ ...setup, difficulty: d })
                }
              >
                <span>
                  {d}
                  <small>{descriptions[i]}</small>
                </span>
                {setup.difficulty === d && <Check />}
              </button>
            ))}
          </div>
        ) : panel === "Duration" ? (
          <DurationMenu
            session={session}
            practice={practice}
            cancel={cancel}
            choose={(limit) => commit(setup, limit)}
          />
        ) : keys ? (
          <>
            <div className="chips">
              <button
                aria-pressed={drill.strategy === "words"}
                onClick={() => setDrill({ ...drill, strategy: "words" })}
              >
                Real Words
              </button>
              <button
                aria-pressed={drill.strategy !== "words"}
                onClick={() => setDrill({ ...drill, strategy: "custom" })}
              >
                Key Drills
              </button>
            </div>
            <LetterPicker
              keys={drill.keys}
              edit={(keys) =>
                setDrill({
                  keys,
                  strategy: drill.strategy === "words" ? "words" : "custom",
                })
              }
            />
          </>
        ) : pangram ? (
          <>
            <p>Practise all 26 letters in a sentence.</p>
            <Choice
              label="Choose a sentence"
              options={["Random sentence", ...pangrams]}
              index={setup.pangram + 1}
              change={(i) =>
                setSetup({
                  ...setup,
                  pangram: i - 1,
                  sequence: i === 0 || setup.sequence,
                })
              }
            />
            <div className="chips">
              <button
                aria-pressed={setup.sequence}
                onClick={() => setSetup({ ...setup, sequence: true })}
              >
                Different sentences
              </button>
              <button
                aria-pressed={!setup.sequence}
                onClick={() =>
                  setSetup({
                    ...setup,
                    sequence: false,
                    pangram:
                      setup.pangram >= 0
                        ? setup.pangram
                        : Math.floor(Math.random() * pangrams.length),
                  })
                }
              >
                Repeat sentence
              </button>
            </div>
          </>
        ) : (
          <div className="choice-grid">
            {cards.map(([name, Icon, help]) => (
              <button
                key={name}
                aria-label={name === "Famous Quotes" ? "Quotes" : name}
                aria-pressed={session.setup.content === name}
                onClick={() => chooseContent(name)}
              >
                <Icon />
                <span>
                  {name === "Famous Quotes" ? "Quotes" : name}
                  <small>{help}</small>
                </span>
                {session.setup.content === name && <Check />}
              </button>
            ))}
          </div>
        )}
        {problem && (
          <>
            <p role="alert">{problem}</p>
            {keyError(setup, drill) ? (
              <button
                onClick={() =>
                  commit(setup, length, { ...drill, strategy: "custom" })
                }
              >
                Use Key Drills
              </button>
            ) : (
              <button onClick={customize}>Edit custom rules</button>
            )}
          </>
        )}
      </div>
      {exampleText && (
        <div className="level-example" id="level-example" aria-live="polite">
          <strong>{example} example</strong>
          <span>{exampleText}</span>
        </div>
      )}
      {(advanced || keys || pangram) && (
        <div className="setup-bottom">
          {advanced && (
            <>
              <div className="sample-head">
                Live preview · {setup.content}
                <button
                  title="Refresh example"
                  aria-label="Refresh example"
                  disabled={!preview}
                  onClick={() => regenerate(preview)}
                >
                  <RefreshCw />
                </button>
              </div>
              {preview && (
                <div className="sample" aria-live="polite">
                  {end > 0 ? sample.slice(0, end) + "…" : sample}
                  {preview.source && <small> — {preview.source}</small>}
                </div>
              )}
            </>
          )}
          {issue && (
            <p role="alert">
              {issue}{" "}
              {advanced && keyError(setup, drill) && (
                <button
                  onClick={() => setDrill({ ...drill, strategy: "custom" })}
                >
                  Use Key Drills
                </button>
              )}
            </p>
          )}
          <div className="setup-end">
            {keys && (
              <small role="status">
                {drill.keys.length} of 26 letters selected
              </small>
            )}
            <button onClick={cancel}>Cancel</button>
            <button
              className="on"
              disabled={!!issue}
              onClick={() => (preview ? apply(preview) : commit(setup))}
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
