import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";

export function useKeyboardShortcut(available: boolean, toggle: () => void) {
  const shortcut = useEffectEvent(toggle);
  useLayoutEffect(() => {
    if (!available) return;
    function keydown(e: KeyboardEvent) {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyK" && !e.repeat) {
        e.preventDefault();
        shortcut();
      }
    }
    window.addEventListener("keydown", keydown, true);
    return () => window.removeEventListener("keydown", keydown, true);
  }, [available]);
}

// Visual state only. Neither timeout owns the practice clock.
export function useTypingFocus(
  available: boolean,
  automatic: boolean,
  toggleKeyboard: () => void,
) {
  const [quiet, setQuiet] = useState(false);
  const [hidden, hideCursor] = useState(false);
  const idle = useRef<number | undefined>(undefined);
  const cursor = useRef<number | undefined>(undefined);

  function restore() {
    window.clearTimeout(idle.current);
    window.clearTimeout(cursor.current);
    idle.current = cursor.current = undefined;
    setQuiet(false);
    hideCursor(false);
  }

  function typed() {
    if (!available || !automatic) return;
    if (idle.current === undefined) {
      setQuiet(true);
      cursor.current = window.setTimeout(() => hideCursor(true), 380);
    }
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(restore, 1800);
  }

  useKeyboardShortcut(available, () => {
    restore();
    toggleKeyboard();
  });
  useLayoutEffect(() => {
    restore();
    if (!available) return;
    function reveal() {
      if (idle.current !== undefined) restore();
    }
    function keydown(e: KeyboardEvent) {
      if (e.key === "Tab" || e.key === "Escape") reveal();
    }
    window.addEventListener("keydown", keydown, true);
    window.addEventListener("pointermove", reveal);
    window.addEventListener("pointerdown", reveal);
    window.addEventListener("blur", reveal);
    return () => {
      window.removeEventListener("keydown", keydown, true);
      window.removeEventListener("pointermove", reveal);
      window.removeEventListener("pointerdown", reveal);
      window.removeEventListener("blur", reveal);
      window.clearTimeout(idle.current);
      window.clearTimeout(cursor.current);
    };
  }, [available, automatic]);
  return { quiet, hidden, typed, restore };
}
