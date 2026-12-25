import { useLayoutEffect, useRef } from "react";

export function dismiss(el: HTMLElement | null, close: () => void) {
  if (
    !el?.animate ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return close();
  if (el.dataset.closing) return;
  el.dataset.closing = "true";
  const animation = el.animate(
    [{ opacity: 1 }, { opacity: 0, transform: "translateY(6px)" }],
    { duration: 160, easing: "ease-in" },
  );
  animation.onfinish = () => {
    if (el.isConnected) close();
  };
}

export function usePanel(panel: string) {
  const ref = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!panel) {
      trigger.current?.focus({ preventScroll: true });
      trigger.current = null;
      return;
    }
    // Sound uses a compact popover instead of the shared panel article.
    const popup =
      ref.current ?? document.querySelector<HTMLElement>("[data-panel]");
    if (!popup) return;
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || document.querySelector("dialog[open]")) return;
      const items = [
        ...popup.querySelectorAll<HTMLElement>(
          "button:enabled,input:enabled,select:enabled,[tabindex='0']",
        ),
      ].filter((x) => !x.hidden);
      const first = items[0],
        last = items.at(-1);
      if (
        !popup.contains(document.activeElement) ||
        document.activeElement === (e.shiftKey ? first : last)
      ) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => document.removeEventListener("keydown", trap);
  }, [panel]);
  return { ref, trigger };
}
