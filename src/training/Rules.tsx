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
  numberRate: "Numbers",
  markRate: "Punctuation",
  symbolRate: "Symbols",
};
const groups = { marks: punctuation, symbols };
const options = [
  ["capital", "Initial capitals"],
  ["upper", "UPPERCASE words"],
  ["mixed", "MiXeD case"],
  ["repeat", "Allow early word repeats"],
] as const;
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
  const text = !numeric(content);
  function set(p: Partial<Rules>) {
    change({ ...r, ...p });
  }
  return (
    <div className="rules-body">
      {selected && <p>Only your selected lowercase letters and spaces are used.</p>}
      {text && (
        <>
          <h3>Text</h3>
          <div className="rule-grid">
            {options.filter(([k]) => !selected || k === "repeat").map(([k, label]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  role="switch"
                  checked={r[k] && (k === "repeat" || !!r.capsRate)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    if (k === "repeat") return set({ repeat: checked });
                    const styles = {
                      capital: !!r.capsRate && r.capital,
                      upper: !!r.capsRate && r.upper,
                      mixed: !!r.capsRate && r.mixed,
                      [k]: checked,
                    };
                    set({
                      ...styles,
                      capsRate: Object.values(styles).some(Boolean)
                        ? r.capsRate || defaultRules.capsRate
                        : 0,
                    });
                  }}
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
          {!selected && (
            <div className="chips rule-features">
              {(Object.keys(rates) as (keyof typeof rates)[]).map((k) => (
                <button
                  key={k}
                  aria-pressed={!!r[k]}
                  onClick={() => set({ [k]: r[k] ? 0 : k === "markRate" ? 20 : 100 })}
                >
                  {rates[k]}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {!selected && (content === "Numbers" || (text && !!r.numberRate)) && (
        <>
          <h3>Number formats</h3>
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
        (["marks", "symbols"] as const)
          .filter((k) => content === "Symbols" || (k === "marks" ? r.markRate : r.symbolRate))
          .map((k) => (
            <div key={k}>
              <h3>{k === "marks" ? "Punctuation" : "Symbols"}</h3>
              <div className="chips">
                <button onClick={() => set({ [k]: groups[k] })}>
                  Select all
                </button>
                <button onClick={() => set({ [k]: "" })}>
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
