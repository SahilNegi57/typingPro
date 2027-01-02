import { useDevice } from "./NativeTyping";
import { typographyStyle } from "./typography";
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

// Keep the fixed-column fast path for the original monospace layout.
type Columns = number | ((text: string, start: number) => number);
function capacity(text: string, start: number, columns: Columns) {
  return typeof columns === "number" ? columns : columns(text, start);
}

function measuredColumns(box: HTMLElement, width: number): Columns {
  const style = getComputedStyle(box);
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = style.fontSize + " " + style.fontFamily;
  const letter = parseFloat(style.letterSpacing) || 0;
  const word = parseFloat(style.wordSpacing) || 0;
  const widths = new Map<string, number>();
  return (text, start) => {
    let remaining = width;
    let i = start;
    for (; i < text.length; i++) {
      const char = text[i];
      let advance = widths.get(char);
      if (advance === undefined) {
        advance = ctx.measureText(char).width + letter + (char === " " ? word : 0);
        widths.set(char, advance);
      }
      remaining -= advance;
      if (remaining < 0) break;
    }
    return Math.max(1, i - start);
  };
}

// Keep the separating space on its own word's line, including its error mark.
function nextLine(text: string, start: number, end: number) {
  const space = text.lastIndexOf(" ", end - 1);
  return space < start ? end : space + 1;
}

// Session.view() trims its prefix at word boundaries, which need not be
// line boundaries. Index whole lines in the append-only stream so the same
// character always wraps at the same column, even on reverse traversal.
export function lineIndex(session: Session, columns: Columns) {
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
        let start = starts[row] - base;
        let end = start + capacity(text, start, columns);
        while (end >= text.length && block + 1 < session.blocks.length) {
          text = text.slice(start) + " " + session.blocks[++block];
          base = starts[row];
          start = 0;
          end = capacity(text, start, columns);
        }
        starts.push(base + nextLine(text, start, end));
      }
      row++;
    }
    return starts[row] - offset;
  };
}

export function wrap(text: string, start: number, columns: Columns) {
  const rows: number[] = [];
  while (start < text.length) {
    rows.push(start);
    const end = start + capacity(text, start, columns);
    if (end >= text.length) break;
    start = nextLine(text, start, end);
  }
  return rows;
}

const Line = memo(function Line({
  text,
  typed,
  active,
  repeat,
  wordEnd,
}: {
  text: string;
  typed: string;
  active: boolean;
  repeat: boolean;
  wordEnd: number;
}) {
  const pointer = useRef<HTMLElement>(null);
  const previous = useRef({ column: -1, time: -Infinity });
  useLayoutEffect(() => {
    // Each character owns its own overlay. A new target detaches the old
    // animation, so a burst or a line change can never queue a long glide.
    const last = previous.current;
    const time = performance.now();
    const column = active ? typed.length : -1;
    previous.current = { column, time };
    if (!pointer.current || repeat || last.column < 0 || time - last.time < 45) return;
    const delta = last.column - column;
    if (Math.abs(delta) === 1) {
      pointer.current.style.setProperty("--from", delta + "ch");
      pointer.current.classList.add("stepping");
    }
  }, [active, typed.length, repeat]);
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
                : i < wordEnd
                  ? "current-word"
                  : "upcoming"
          }
        >
          {c}
          {active && i === typed.length && (
            <i aria-hidden className="typing-pointer" ref={pointer} />
          )}
        </span>
      ))}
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
  view: PassageView & { rejected?: boolean; repeat?: boolean };
  session: Session;
  preferences: typeof defaults;
  restart: () => void;
  paused: boolean;
  showStartTip: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const phone = useDevice() === "phone";
  const tip = useRef<HTMLSpanElement>(null);
  const [columns, resize] = useState<Columns>(60);
  useLayoutEffect(() => {
    function fit() {
      const width = measure.current!.getBoundingClientRect().width;
      const available = box.current!.clientWidth;
      if (!width || !available) return;
      if (p.letter || p.word || !["Consolas", "Courier New", "monospace"].includes(p.font)) {
        const measureLine = measuredColumns(box.current!, available);
        resize(() => measureLine);
      } else {
        resize(Math.max(1, Math.floor((available * 100) / width)));
      }
    }
    fit();
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    observer?.observe(box.current!);
    observer?.observe(measure.current!);
    return () => observer?.disconnect();
  }, [p.font, p.size, p.responsiveSize, p.letter, p.word]);

  const { text, typed, offset } = view;
  const firstLine = useMemo(
    () => lineIndex(session, columns),
    [session, columns],
  );
  const start = firstLine(offset);
  const rows = wrap(text, start, columns);
  const active = rows.filter((i) => i <= typed.length).length - 1;
  const scroll = Math.max(0, active - 1);
  const separator = text.indexOf(" ", typed.length);
  const wordEnd = separator < 0 ? text.length : separator;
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
  }, [session, offset, columns, p.line, p.font, p.size, p.responsiveSize]);

  return (
    <>
    <div
      data-state={paused ? "paused" : session.events.length ? "typing" : "ready"}
      data-rejected={view.rejected || undefined}
      tabIndex={0}
      className={"copy" + (centered ? " centered-lines" : "")}
      role="region"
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
            .querySelector<HTMLElement>('.practice-bar [aria-label="Duration"]')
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
          ...typographyStyle(p),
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
            repeat={n === active && !!view.repeat}
            wordEnd={n < active ? 0 : Math.max(0, wordEnd - i)}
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
      {phone ? "Tap to type" : "Start Typing!"}
    </span>
    </>
  );
});
