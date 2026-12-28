import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

// Only accepted input changes the presentation. The session owns time and pause.
export function useTypingFocus(
  available: boolean,
  running: boolean,
  toggleKeyboard: () => void,
) {
  const [mode, setMode] = useState<"controls" | "physical" | "virtual">("controls");
  const origin = useRef<{ x: number; y: number } | null>(null);
  const quiet = available && running && mode !== "controls";
  const restore = () => setMode("controls");

  function typed(physical: boolean) {
    if (!available) return;
    setMode(physical && window.getSelection()?.isCollapsed !== false ? "physical" : "virtual");
  }

  useLayoutEffect(() => {
    if (!available || !running) restore();
  }, [available, running]);

  const navigate = useEffectEvent((e: KeyboardEvent) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyK" && !e.repeat) {
      e.preventDefault();
      restore();
      toggleKeyboard();
    } else if (quiet && (e.key === "Tab" || e.key === "Escape")) {
      // Remove inert before native Tab traversal or the passage's Escape handler.
      flushSync(restore);
    }
  });
  const move = useEffectEvent((e: PointerEvent) => {
    const start = origin.current;
    if (quiet && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10)
      return;
    if (quiet && (start || Math.hypot(e.movementX, e.movementY) >= 10)) restore();
    origin.current = { x: e.clientX, y: e.clientY };
  });
  useLayoutEffect(() => {
    if (!available) return;
    function interact(e: PointerEvent) {
      origin.current = { x: e.clientX, y: e.clientY };
      restore();
    }
    window.addEventListener("keydown", navigate, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", interact, true);
    return () => {
      window.removeEventListener("keydown", navigate, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", interact, true);
      origin.current = null;
    };
  }, [available]);

  return { quiet, hidden: quiet && mode === "physical", typed, restore };
}
