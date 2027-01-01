import {
  useRef,
  useLayoutEffect,
  useEffect,
  useEffectEvent,
  useState,
  memo,
} from "react";
import { rows } from "./practice";

export const feedbackModes = ["Reactive", "Learning", "Both"] as const;
export type Feedback = (typeof feedbackModes)[number];
type Pressed = ReadonlyMap<string, boolean>;
const empty: Pressed = new Map();

function physicalKey(event: KeyboardEvent) {
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3).toLowerCase();
  if (event.key === "Enter") return "Enter";
  if (event.code.startsWith("Digit")) return event.code.slice(5);
  const punctuation: Record<string, string> = {
    Backquote: "\u0060",
    Backslash: "\\",
    Minus: "-",
    Equal: "=",
    BracketLeft: "[",
    BracketRight: "]",
    Semicolon: ";",
    Quote: "'",
    Comma: ",",
    Period: ".",
    Slash: "/",
  };
  if (punctuation[event.code]) return punctuation[event.code];
  if (event.code === "Space") return " ";
  return event.key.toLowerCase() === "backspace"
    ? "Backspace"
    : event.key.toLowerCase();
}

export function FeedbackOptions({
  value,
  change,
}: {
  value: Feedback;
  change: (feedback: Feedback) => void;
}) {
  return (
    <>
      <h3>Feedback</h3>
      {feedbackModes.map((feedback) => (
        <button
          key={feedback}
          aria-pressed={value === feedback}
          onClick={() => change(feedback)}
        >
          {feedback}
        </button>
      ))}
    </>
  );
}

export function usePracticeKeys({
  active,
  pages = false,
  allowTab = false,
  paused = false,
  suspend,
  blocked,
  done,
  preferences,
  press,
  escape,
  again,
}: {
  active: boolean;
  pages?: boolean;
  allowTab?: boolean;
  paused?: boolean;
  suspend: () => void;
  blocked: boolean;
  done: boolean;
  preferences: { keyboard: boolean; feedback: Feedback };
  press: (key: string, physical?: boolean, repeat?: boolean) => boolean | undefined;
  escape: () => void;
  again: (event: KeyboardEvent) => void;
}) {
  const reactive = preferences.keyboard && preferences.feedback !== "Learning";
  const [pressed, setPressed] = useState<Pressed>(empty);
  const [modifiers, setModifiers] = useState({ shift: false, caps: false });
  function modifiersFor(e: KeyboardEvent) {
    const shift = e.shiftKey || (e.key === "Shift" && e.type === "keydown");
    const caps = e.getModifierState("CapsLock");
    setModifiers((old) =>
      old.shift === shift && old.caps === caps ? old : { shift, caps },
    );
  }
  const clear = () => setPressed(empty);
  // A repeat can outlive a pause, including after a different key resumes.
  const heldKeys = useRef(new Set<string>());
  useLayoutEffect(() => {
    if (blocked || paused || done || !active) heldKeys.current.clear();
    if (blocked || paused || done || !reactive) clear();
  }, [active, blocked, paused, done, reactive]);
  const interrupt = useEffectEvent(() => {
    if (!blocked && !done) suspend();
  });
  const composed = useEffectEvent((event: CompositionEvent) => {
    if (
      blocked ||
      done ||
      document.hidden ||
      !(event.target instanceof Element) ||
      !event.target.closest(".copy,.pg-reader") ||
      !event.data
    )
      return;
    for (const c of event.data.normalize("NFC")) press(c);
  });

  const keydown = useEffectEvent((event: KeyboardEvent) => {
    const { key, target } = event;
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.keyCode === 229 ||
      document.hidden ||
      ((event.ctrlKey || event.altKey) &&
        !event.getModifierState("AltGraph")) ||
      event.metaKey
    )
      return;
    if (event.repeat && (paused || !heldKeys.current.has(physicalKey(event)))) {
      if (
        !blocked &&
        (key === " " ||
          (target instanceof Element && target.matches("[data-typing]")))
      )
        event.preventDefault();
      return;
    }
    if (key === "Escape") {
      if (!event.repeat) escape();
      return;
    }
    if (
      blocked ||
      (target instanceof Element &&
        target.closest(
          "input:not([data-typing]), textarea, select, [contenteditable], dialog, [role=menu], [role=combobox][aria-expanded=true], [role=listbox], [inert], summary, a[href]",
        ))
    )
      return;
    modifiersFor(event);
    if (done) {
      if (
        key === "Enter" &&
        !event.repeat &&
        !(target instanceof HTMLButtonElement)
      )
        again(event);
      return;
    }
    if (
      key === " " &&
      target instanceof HTMLButtonElement &&
      target.matches(":focus-visible")
    )
      return;
    if (pages && key === "Enter" && target instanceof HTMLButtonElement) return;
    if (
      Array.from(key).length !== 1 &&
      key !== "Backspace" &&
      !(
        pages &&
        (key === "Enter" || (key === "Tab" && allowTab && !event.shiftKey))
      )
    )
      return;
    event.preventDefault();
    // Holding Space must not consume the next letter. A new press still scores.
    if (pages && key === " " && event.repeat) return;
    // Once typing resumes, the next space belongs to the passage.
    if (target instanceof HTMLButtonElement) target.blur();
    heldKeys.current.add(physicalKey(event));
    const ok = press(key, true, event.repeat);
    if (reactive && ok !== undefined) {
      const id = physicalKey(event);
      setPressed((held) => held.get(id) === ok ? held : new Map(held).set(id, ok));
    }
  });

  useEffect(() => {
    if (!active) {
      setModifiers({ shift: false, caps: false });
      return;
    }
    function keyup(event: KeyboardEvent) {
      modifiersFor(event);
      const id = physicalKey(event);
      heldKeys.current.delete(id);
      setPressed((held) => {
        if (!held.has(id)) return held;
        const remaining = new Map(held);
        remaining.delete(id);
        return remaining;
      });
    }
    function hidden() {
      if (document.hidden) blur();
    }
    function blur() {
      interrupt();
      heldKeys.current.clear();
      clear();
      setModifiers({ shift: false, caps: false });
    }
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("compositionend", composed);
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("compositionend", composed);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
    };
  }, [active]);
  return { pressed, clear, modifiers };
}

const fingers = [
  ["Left little finger", "`1qaz"],
  ["Left ring finger", "2wsx"],
  ["Left middle finger", "3edc"],
  ["Left index finger", "45rtfgvb"],
  ["Right index finger", "67yuhjnm"],
  ["Right middle finger", "8ik,"],
  ["Right ring finger", "9ol."],
  ["Right little finger", "0-=p[]\\;'/"],
  ["Either thumb", " "],
];
const zone = (key: string) =>
  key === "Enter" ? 7 : fingers.findIndex(([, keys]) => keys.includes(key));

export const VirtualKeyboard = memo(function VirtualKeyboard({
  pressed,
  extended = false,
  pages = false,
  guidance = false,
  hints = true,
  modifiers,
  expected,
  press,
}: {
  pressed: Pressed;
  extended?: boolean;
  pages?: boolean;
  guidance?: boolean;
  hints?: boolean;
  modifiers?: { shift: boolean; caps: boolean };
  expected?: string;
  press: (key: string) => void;
}) {
  const [virtualShift, setShift] = useState(false);
  const [virtualCaps, setCaps] = useState(false);
  const shift = virtualShift || !!modifiers?.shift;
  const caps = virtualCaps || !!modifiers?.caps;
  const plain = "\u00601234567890-=[]\\;',./",
    upper = '~!@#$%^&*()_+{}|:"<>?';
  const expectedKey =
    expected && upper.includes(expected)
      ? plain[upper.indexOf(expected)]
      : expected === "Backspace" || expected === "Enter"
        ? expected
        : expected?.toLowerCase();
  const needsShift =
    !!expected &&
    (/^[a-z]$/i.test(expected)
      ? caps !== /[A-Z]/.test(expected)
      : upper.includes(expected));
  function keycap(key: string) {
    const symbol =
      (/[a-z]/.test(key) ? shift !== caps : shift) &&
      key.length === 1 &&
      key !== " "
        ? plain.includes(key)
          ? upper[plain.indexOf(key)]
          : key.toUpperCase()
        : key;
    const held = pressed.has(key);
    const state = held
      ? pressed.get(key)
        ? "pressed correct"
        : "pressed incorrect"
      : "";
    return (
      <button
        key={key}
        aria-label={key === " " ? "Space" : key}
        title={key === "Backspace" ? key : undefined}
        data-symbol={symbol}
        data-zone={guidance ? zone(key) : undefined}
        className={[hints && key === expectedKey ? "expected" : "", state]
          .join(" ")
          .trim()}
        onClick={() => {
          press(symbol);
          setShift(false);
        }}
      >
        {key === " " ? "space" : key === "Backspace" ? "⌫" : symbol}
      </button>
    );
  }

  return (
    <div className="board" role="group" aria-label="Virtual keyboard">
      {guidance && (
        <div className="finger-guide">
          {expectedKey ? (
            <>
              {fingers[zone(expectedKey)]?.[0]} · {needsShift && "Shift + "}
              {expected === " " ? "Space" : expected}
            </>
          ) : (
            "\u00a0"
          )}
        </div>
      )}
      {(extended
        ? [
            "\u00601234567890-=",
            rows[0] + "[]\\",
            rows[1] + ";'",
            rows[2] + ",./",
          ]
        : rows
      ).map((row) => (
        <div className="row" key={row}>
          {[...row].map(keycap)}
        </div>
      ))}
      <div className="row">
        {(extended || modifiers) && (
          <button
            aria-pressed={shift}
            className={hints && needsShift ? "expected" : ""}
            onClick={() => setShift(!virtualShift)}
          >
            Shift
          </button>
        )}
        {modifiers && (
          <button
            title="Caps Lock"
            aria-label="Caps Lock"
            aria-pressed={caps}
            onClick={() => setCaps(!virtualCaps)}
          >
            Caps
          </button>
        )}
        {keycap(" ")}
        {keycap("Backspace")}
        {pages && keycap("Enter")}
      </div>
    </div>
  );
});
