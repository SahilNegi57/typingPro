import { memo, useCallback, useLayoutEffect, useRef } from "react";
import type { PassageView } from "./session";

export const Passage = memo(function Passage({
  view,
  size,
  expanded,
}: {
  view: PassageView;
  size: number;
  expanded: boolean;
}) {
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
