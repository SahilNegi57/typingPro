import {
  memo,
  useLayoutEffect,
  useRef,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import type { PassageView, Session } from "./session";
import { rounds } from "./training/model";
import type { defaults } from "./usePreferences";

// Keep the separating space on its own word's line, including its error mark.
function nextLine(text: string, start: number, columns: number) {
  const space = text.lastIndexOf(" ", start + columns - 1);
  return space < start ? start + columns : space + 1;
}

// Session.view() trims its prefix at word boundaries, which need not be
// line boundaries. Index whole lines in the append-only stream so the same
// character always wraps at the same column, even on reverse traversal.
export function lineIndex(session: Session, columns: number) {
  const starts = [0];
  let row = 0,
    block = 0,
    base = 0;
  let text = session.blocks[0];
  return (offset: number) => {
    if (rounds(session.setup.content)) return 0;
    while (row && starts[row - 1] >= offset) row--;
    while (starts[row] < offset) {
      if (row === starts.length - 1) {
        // Only join a short trailing fragment to the next block.
        while (
          starts[row] - base + columns >= text.length &&
          block + 1 < session.blocks.length
        ) {
          text = text.slice(starts[row] - base) + " " + session.blocks[++block];
          base = starts[row];
        }
        starts.push(base + nextLine(text, starts[row] - base, columns));
      }
      row++;
    }
    return starts[row] - offset;
  };
}

export function wrap(text: string, start: number, columns: number) {
  const rows: number[] = [];
  while (start < text.length) {
    rows.push(start);
    if (start + columns >= text.length) break;
    start = nextLine(text, start, columns);
  }
  return rows;
}

const Line = memo(function Line({
  text,
  typed,
  active,
}: {
  text: string;
  typed: string;
  active: boolean;
}) {
  const end = active ? text.indexOf(" ", typed.length) : 0;
  return (
    <div className="passage-line">
      {[...text].map((c, i) => (
        <span
          key={i}
          className={
            i < typed.length
              ? typed[i] === c
                ? "right"
                : "wrong"
              : active && i === typed.length
                ? "caret"
                : active && (end < 0 || i < end)
                  ? "current-word"
                  : "upcoming"
          }
        >
          {c}
        </span>
      ))}
      {active && (
        <div
          aria-hidden
          className="typing-pointer"
          style={{ transform: "translateX(" + typed.length + "ch)" }}
        />
      )}
    </div>
  );
});

export const Passage = memo(function Passage({
  view,
  session,
  preferences: p,
  restart,
  paused,
  showStartTip,
}: {
  view: PassageView;
  session: Session;
  preferences: typeof defaults;
  restart: () => void;
  paused: boolean;
  showStartTip: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const [columns, resize] = useState(60);
  useLayoutEffect(() => {
    function fit() {
      const width = measure.current!.getBoundingClientRect().width;
      if (width)
        resize(
          Math.max(1, Math.floor((box.current!.clientWidth * 100) / width)),
        );
    }
    fit();
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    observer?.observe(box.current!);
    observer?.observe(measure.current!);
    return () => observer?.disconnect();
  }, [p.font, p.size, p.responsiveSize]);

  const { text, typed, offset } = view;
  const firstLine = useMemo(
    () => lineIndex(session, columns),
    [session, columns],
  );
  const start = firstLine(offset);
  const rows = wrap(text, start, columns);
  const active = rows.filter((i) => i <= typed.length).length - 1;
  const scroll = Math.max(0, active - 1);
  const track = useRef<HTMLDivElement>(null);
  // Short prompts center each line independently. Measure only on rewrap.
  const centered = rounds(session.setup.content);
  const firstRow = text.slice(rows[scroll], rows[scroll + 1]);
  useLayoutEffect(() => {
    const stage = box.current?.parentElement;
    const line = track.current?.children[scroll] as HTMLElement | undefined;
    if (!centered || !stage || !line) return;
    const align = () => stage.style.setProperty("--first-line", line.offsetLeft + "px");
    align();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(align);
    observer?.observe(stage);
    observer?.observe(line);
    return () => {
      observer?.disconnect();
      stage.style.removeProperty("--first-line");
    };
  }, [centered, scroll, firstRow]);
  // Keep the shared Start Typing! badge directly above the first character.
  useLayoutEffect(() => {
    if (!showStartTip) return;
    const place = () => {
      const first = box.current?.querySelector<HTMLElement>(
        ".passage-line > span",
      );
      if (!first || !tip.current) return;
      const rect = first.getBoundingClientRect();
      tip.current.style.left = rect.left + "px";
      tip.current.style.top = rect.top + "px";
    };
    place();
    window.addEventListener("resize", place);
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    const stage = box.current?.parentElement ?? box.current;
    if (stage) observer?.observe(stage);
    if (box.current) observer?.observe(box.current);
    return () => {
      window.removeEventListener("resize", place);
      observer?.disconnect();
    };
  }, [showStartTip, columns, p.font, p.size, p.responsiveSize, p.line]);
  // Translate only for actual line changes. Re-basing the DOM window and
  // reflowing after a resize must be instantaneous.
  useLayoutEffect(() => {
    track.current!.classList.remove("moving");
    // A single animation frame can run before the new transform is painted.
    // Leave transitions off for that paint, including when reversing a cut.
    let id = window.requestAnimationFrame?.(() => {
      id = window.requestAnimationFrame(() =>
        track.current?.classList.add("moving"),
      );
    });
    return () => {
      if (id !== undefined) window.cancelAnimationFrame(id);
    };
  }, [session, offset, columns, p.line]);

  return (
    <>
    <div
      tabIndex={0}
      className={"copy" + (centered ? " centered-lines" : "")}
      aria-label="Typing passage"
      aria-description="Press Escape to leave the typing area. Shift+Tab moves to the previous control."
      aria-keyshortcuts={
        paused || p.restartKey === "Off" ? undefined : p.restartKey
      }
      onKeyDown={(e) => {
        if (
          e.target !== e.currentTarget ||
          e.currentTarget !== document.activeElement ||
          e.currentTarget.closest("[inert]") ||
          e.defaultPrevented ||
          e.nativeEvent.isComposing ||
          e.ctrlKey ||
          e.altKey ||
          e.metaKey
        )
          return;
        if (e.shiftKey) return;
        if (e.key === "Escape") {
          e.currentTarget.blur();
          document
            .querySelector<HTMLElement>(".primary-controls button")
            ?.focus({ preventScroll: true });
        } else if (
          !paused &&
          p.restartKey !== "Off" &&
          e.key === p.restartKey
        ) {
          e.preventDefault();
          if (!e.repeat) restart();
        }
      }}
      ref={box}
      data-caret={p.caret}
      style={
        {
          fontSize: p.responsiveSize ? undefined : p.size,
          fontFamily: p.font + ", 'Liberation Mono', monospace",
          lineHeight: p.line / 100,
          "--upcoming": p.upcoming,
          "--correct": p.correct,
          "--wrong": p.wrong,
        } as CSSProperties
      }
    >
      <div className="measure" aria-hidden ref={measure} />
      <div
        ref={track}
        className="passage-track"
        style={{ transform: "translateY(-" + scroll + "lh)" }}
      >
        {rows.map((i, n) => (
          <Line
            key={offset + i}
            active={n === active}
            text={text.slice(i, rows[n + 1])}
            typed={typed.slice(i, rows[n + 1])}
          />
        ))}
      </div>
    </div>
    <span
      ref={tip}
      className={
        "pg-start-tip practice-start-tip" + (showStartTip ? "" : " hide")
      }
      aria-hidden
    >
      Start Typing!
    </span>
    </>
  );
});
