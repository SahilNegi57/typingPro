import { memo, useCallback, useLayoutEffect, useRef } from "react";
import type { PassageView } from "./session";

export const Passage = memo(function Passage({
  view,
  size,
  expanded,
  textOnly,
}: {
  view: PassageView;
  size: number;
  expanded: boolean;
  textOnly: boolean;
}) {
  const copy = useRef<HTMLDivElement>(null);
  const previousTop = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = copy.current!;
    const top = el.getBoundingClientRect().top;
    if (
      previousTop.current !== null &&
      el.animate &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      el.animate(
        [
          {
            transform: "translateY(" + (previousTop.current - top) + "px)",
            opacity: 0.7,
          },
          { transform: "none", opacity: 1 },
        ],
        { duration: 220, easing: "ease-out" },
      );
    }
    previousTop.current = top;
    const measure = () => {
      previousTop.current = el.getBoundingClientRect().top;
    };
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [expanded, textOnly]);
  const current = useRef<HTMLSpanElement>(null);
  const align = useCallback(() => {
    const el = current.current;
    if (el?.parentElement) el.parentElement.scrollTop = el.offsetTop;
  }, []);
  useLayoutEffect(align, [align, view, size, expanded]);
  useLayoutEffect(() => {
    window.addEventListener("resize", align);
    return () => window.removeEventListener("resize", align);
  }, [align]);

  return (
    <div
      ref={copy}
      className={expanded ? "copy expanded" : "copy"}
      aria-label="Typing passage"
      style={{ fontSize: "min(" + size + "px, 5vw)" }}
    >
      {[...view.text].map((c, index) => {
        const caret = index === view.typed.length;
        return (
          <span
            key={view.offset + index}
            ref={caret ? current : null}
            className={
              caret
                ? "caret"
                : index >= view.typed.length
                  ? ""
                  : view.typed[index] === c
                    ? "right"
                    : "wrong"
            }
          >
            {c}
          </span>
        );
      })}
    </div>
  );
});
