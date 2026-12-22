import {
  useEffect,
  useEffectEvent,
  useState,
  useLayoutEffect,
  useRef,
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

export function usePracticeKeys({
  pages = false,
  allowTab = false,
  blocked,
  done,
  reactive,
  press,
  escape,
  again,
}: {
  pages?: boolean;
  allowTab?: boolean;
  blocked: boolean;
  done: boolean;
  reactive: boolean;
  press: (key: string) => boolean | undefined;
  escape: () => void;
  again: () => void;
}) {
  const [pressed, setPressed] = useState<Pressed>(empty);
  const clear = () => setPressed(empty);
  useEffect(() => {
    if (blocked || done || !reactive) clear();
  }, [blocked, done, reactive]);

  const keydown = useEffectEvent((event: KeyboardEvent) => {
    const { key, target } = event;
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    )
      return;
    if (key === "Escape") {
      escape();
      return;
    }
    if (
      blocked ||
      (target instanceof Element &&
        target.closest("input, textarea, select, [contenteditable]"))
    )
      return;
    if (done) {
      if (key === "Enter" && !(target instanceof HTMLButtonElement)) again();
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
    // Once typing resumes, the next space belongs to the passage.
    if (target instanceof HTMLButtonElement) target.blur();
    const ok = press(key);
    if (reactive && ok !== undefined) {
      const id = physicalKey(event);
      setPressed((held) => new Map(held).set(id, ok));
    }
  });

  useEffect(() => {
    function keyup(event: KeyboardEvent) {
      const id = physicalKey(event);
      setPressed((held) => {
        if (!held.has(id)) return held;
        const remaining = new Map(held);
        remaining.delete(id);
        return remaining;
      });
    }
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", clear);
    };
  }, []);
  return { pressed, clear };
}

export function VirtualKeyboard({
  pressed,
  extended = false,
  expected,
  press,
}: {
  pressed: Pressed;
  extended?: boolean;
  expected?: string;
  press: (key: string) => void;
}) {
  const [shift, setShift] = useState(false);
  const plain = "\u00601234567890-=[]\\;',./",
    upper = '~!@#$%^&*()_+{}|:"<>?';
  const expectedKey =
    expected && upper.includes(expected)
      ? plain[upper.indexOf(expected)]
      : expected === "Backspace" || expected === "Enter"
        ? expected
        : expected?.toLowerCase();
  const board = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = board.current!;
    if (
      extended ||
      !el.animate ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    return () => {
      // Fade an inert snapshot so input and passage layout update immediately.
      const rect = el.getBoundingClientRect();
      const snapshot = el.cloneNode(true) as HTMLDivElement;
      snapshot.inert = true;
      snapshot.setAttribute("aria-hidden", "true");
      Object.assign(snapshot.style, {
        position: "fixed",
        left: rect.left + "px",
        top: rect.top + "px",
        width: rect.width + "px",
        animation: "none",
        pointerEvents: "none",
      });
      document.body.append(snapshot);
      const animation = snapshot.animate(
        [
          { opacity: 1 },
          { opacity: 0, transform: "translateY(12px) scale(.985)" },
        ],
        { duration: 210, easing: "ease-out" },
      );
      animation.onfinish = animation.oncancel = () => snapshot.remove();
    };
  }, [extended]);
  function keycap(key: string) {
    const symbol =
      shift && key.length === 1 && key !== " "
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
        title={extended && key === "Backspace" ? key : undefined}
        className={[key === expectedKey ? "expected" : "", state]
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
    <div
      ref={board}
      className="board"
      role="group"
      aria-label="Virtual keyboard"
    >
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
        {extended && (
          <button aria-pressed={shift} onClick={() => setShift(!shift)}>
            Shift
          </button>
        )}
        {keycap(" ")}
        {keycap("Backspace")}
        {extended && keycap("Enter")}
      </div>
    </div>
  );
}
