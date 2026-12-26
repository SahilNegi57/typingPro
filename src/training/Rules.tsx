import { Choice } from "./Choice";
import {
  defaultRules,
  formats,
  numeric,
  punctuation,
  symbols,
  type Category,
  type Rules,
} from "./model";
const rates = {
  capsRate: "Capitalization",
  numberRate: "Numbers",
  markRate: "Punctuation",
  symbolRate: "Symbols",
};
const groups = { marks: punctuation, symbols };
export function RulesPanel({
  content,
  rules: r,
  change,
}: {
  content: Category;
  rules: Rules;
  change: (next: Rules) => void;
}) {
  const lengths = ["Any", "Short", "Medium", "Long"];
  const selected = content === "Selected Keys";
  const text = !numeric(content),
    sentence = content === "Sentences";
  function set(p: Partial<Rules>) {
    change({ ...r, ...p });
  }
  return (
    <div className="rules-body">
      <p>
        {selected
          ? "Only selected letters are used. Number, punctuation and symbol rules are saved for other content."
          : sentence
            ? "Practise natural label and sign descriptions. Frequencies apply to each sentence. Case affects the opening word. Word choices apply to printed words."
            : text
              ? "Each set of four groups has a number slot in position two and a symbol slot in position four. Unused slots are words. Case and punctuation apply to each word."
              : content === "Numbers"
                ? "Every group uses one of your selected formats."
                : "Every group uses only your selected marks and symbols."}
      </p>
      {text && (
        <>
          <h3>Text</h3>
          <div className="rule-grid">
            {(
              [
                ["capital", "Initial capitals"],
                ["upper", "UPPERCASE words"],
                ["mixed", "MiXeD case"],
                ["repeat", "Allow early word repeats"],
              ] as const
            ).map(([k, label]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  role="switch"
                  checked={r[k]}
                  onChange={(e) => set({ [k]: e.target.checked })}
                />
                {label}
              </label>
            ))}
            <Choice
              label="Word length"
              options={["Any", "Short (2–4)", "Medium (5–7)", "Long (8+)"]}
              index={lengths.indexOf(r.length)}
              change={(i) => set({ length: lengths[i] })}
            />
            <Choice
              label="Vocabulary"
              options={["Everyday", "Challenging"]}
              index={r.vocabulary === "Everyday" ? 0 : 1}
              change={(i) =>
                set({ vocabulary: i ? "Challenging" : "Everyday" })
              }
            />
          </div>
          <h3>Frequency</h3>
          <p>
            0% skips a feature. 100% uses it at every eligible opportunity.
            Short previews can vary.
          </p>
          <div className="rule-grid">
            {(Object.keys(rates) as (keyof typeof rates)[])
              .filter((k) => !selected || k === "capsRate")
              .map((k) => (
                <label key={k}>
                  {rates[k]} · {r[k]}%
                  <input
                    aria-label={rates[k] + " frequency"}
                    type="range"
                    min="0"
                    max="100"
                    value={r[k]}
                    onChange={(e) => set({ [k]: +e.target.value })}
                  />
                </label>
              ))}
          </div>
        </>
      )}
      {!selected && content !== "Symbols" && (
        <>
          <h3>Number formats</h3>
          <p>
            Formats include their own separators, percent or currency signs,
            independently of the character lists below.
          </p>
          <div className="chips">
            {formats.map((n) => (
              <button
                key={n}
                aria-pressed={r.formats.includes(n)}
                onClick={() =>
                  set({
                    formats: r.formats.includes(n)
                      ? r.formats.filter((f) => f !== n)
                      : [...r.formats, n],
                  })
                }
              >
                {n}
              </button>
            ))}
          </div>
        </>
      )}
      {!selected &&
        content !== "Numbers" &&
        (["marks", "symbols"] as const).map((k) => (
          <div key={k}>
            <h3>{k === "marks" ? "Punctuation" : "Symbols"}</h3>
            <div className="chips">
              <button onClick={() => set({ [k]: groups[k] })}>
                Select all
              </button>
              <button
                onClick={() =>
                  set({
                    [k]: "",
                    [k === "marks" ? "markRate" : "symbolRate"]: 0,
                  })
                }
              >
                Clear all
              </button>
              {[...groups[k]].map((ch) => (
                <button
                  className="char"
                  key={ch}
                  aria-pressed={r[k].includes(ch)}
                  onClick={() =>
                    set({
                      [k]: r[k].includes(ch) ? r[k].replace(ch, "") : r[k] + ch,
                    })
                  }
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>
        ))}
      <button onClick={() => change(defaultRules)}>Reset to defaults</button>
    </div>
  );
}
