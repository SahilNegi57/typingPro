import {
  cloneElement,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactElement,
} from "react";
import { createPortal } from "react-dom";

// Keep the trigger in the grid and the description outside the glass card's
// containing block. Modal dialogs have their own top layer.
export function ResultHint({
  text,
  children,
}: {
  text: string;
  children: ReactElement<HTMLAttributes<HTMLElement>>;
}) {
  const id = useId();
  const tip = useRef<HTMLSpanElement>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);

  useLayoutEffect(() => {
    if (!anchor || !tip.current) return;
    const trigger = anchor;
    const bubble = tip.current;
    function position() {
      const rect = trigger.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return close();
      const { width, height } = bubble.getBoundingClientRect();
      const edge = 8;
      const right = document.documentElement.clientWidth - width - edge;
      const bottom = window.innerHeight - height - edge;
      const above = rect.top - height - edge;
      const below = rect.bottom + edge;
      const top =
        above >= edge ||
        (below > bottom && rect.top > window.innerHeight - rect.bottom)
          ? above
          : below;
      bubble.style.left =
        Math.max(edge, Math.min(right, rect.left + (rect.width - width) / 2)) +
        "px";
      bubble.style.top = Math.max(edge, Math.min(bottom, top)) + "px";
      bubble.dataset.side = top === above ? "above" : "below";
    }
    function outside(e: Event) {
      if (
        !trigger.contains(e.target as Node) &&
        !bubble.contains(e.target as Node)
      )
        close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    }
    position();
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    // Moving from a keyboard-focused score to another score must not stack hints.
    document.addEventListener("pointerover", outside, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      document.removeEventListener("pointerover", outside, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [anchor]);

  return (
    <>
      {cloneElement(children, {
        "aria-describedby":
          children.props["aria-label"] === text ? undefined : id,
        onPointerCancel: close,
        onFocus: (e) => {
          if (e.currentTarget.matches(":focus-visible"))
            setAnchor(e.currentTarget);
        },
        onBlur: close,
        onPointerEnter: (e) => {
          if (e.pointerType !== "touch") setAnchor(e.currentTarget);
        },
        onPointerLeave: (e) => {
          if (
            e.pointerType !== "touch" &&
            !(
              e.relatedTarget instanceof Node &&
              tip.current?.contains(e.relatedTarget)
            )
          )
            close();
        },
        onPointerDown: (e) => {
          if (e.currentTarget instanceof HTMLButtonElement) close();
          else if (e.pointerType === "touch")
            setAnchor(anchor ? null : e.currentTarget);
        },
      })}
      {createPortal(
        <span
          role="tooltip"
          id={id}
          ref={tip}
          hidden={!anchor}
          className="result-hint"
          onPointerLeave={(e) => {
            if (e.pointerType !== "touch") close();
          }}
        >
          {text}
        </span>,
        anchor?.closest("dialog") ?? document.body,
      )}
    </>
  );
}
