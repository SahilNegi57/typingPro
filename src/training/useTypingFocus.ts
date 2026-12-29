import { useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";

// Only accepted input changes the presentation. The session owns time and pause.
export function useTypingFocus(
  available: boolean,
  running: boolean,
  toggleKeyboard: () => void,
  restart?: RefObject<HTMLButtonElement | null>,
) {
  const [mode, setMode] = useState<"controls" | "physical" | "virtual" | "pointing">("controls");
  const origin = useRef<{ x: number; y: number } | null>(null);
  const quiet = available && running && mode !== "controls";
  const reveal = useRef<number | undefined>(undefined);
  const cancelReveal = () => {
    if (reveal.current === undefined) return;
    window.clearTimeout(reveal.current);
    reveal.current = undefined;
  };
  const restore = () => {
    cancelReveal();
    setMode("controls");
  };

  function typed(physical: boolean) {
    if (!available) return;
    cancelReveal();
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
    const step = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : 0;
    if (quiet && start && step < 10 && mode !== "pointing") return;
    origin.current = { x: e.clientX, y: e.clientY };
    if (!quiet) return;
    // The toolbar occupies the restart target's row. Keep it folded while
    // approaching the icon, then reveal on stopping anywhere else.
    const button = restart?.current;
    if (button) {
      cancelReveal();
      const rect = button.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const distance = Math.hypot(e.clientX - x, e.clientY - y);
      if (rect.width && distance <= 34) {
        if (mode !== "pointing") setMode("pointing");
        return;
      }
      const closer = start ? Math.hypot(start.x - x, start.y - y) - distance : 0;
      if (rect.width && (!start || closer > 0 || (mode === "pointing" && step < 3))) {
        if (mode !== "pointing") setMode("pointing");
        // Allow longer gaps between samples on a direct approach. Movement
        // toward other controls only incurs a short settling delay.
        const aimed = !start || closer >= step * 0.8;
        reveal.current = window.setTimeout(restore, aimed ? 480 : 140);
        return;
      }
    }
    if (start || Math.hypot(e.movementX, e.movementY) >= 10) restore();
  });
  useLayoutEffect(() => {
    if (!available) return;
    function interact(e: PointerEvent) {
      origin.current = { x: e.clientX, y: e.clientY };
      if (e.target instanceof Node && restart?.current?.contains(e.target)) {
        cancelReveal();
        return;
      }
      restore();
    }
    window.addEventListener("keydown", navigate, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", interact, true);
    return () => {
      window.removeEventListener("keydown", navigate, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", interact, true);
      cancelReveal();
      origin.current = null;
    };
  }, [available, restart]);

  return { quiet, hidden: quiet && mode === "physical", typed, restore };
}
