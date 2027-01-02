import {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
} from "react";
import type { PageSession } from "./engine";
import type { Reading } from "./model";
import { useDevice } from "../NativeTyping";
import { typographyStyle } from "../typography";
import type { defaults } from "../usePreferences";
const widths: Record<string, string> = {
  Narrow: "44ch",
  Comfortable: "55ch",
  Wide: "86ch",
  "Full width": "100%",
};
function chunks(chars: string[]) {
  const spans: { start: number; text: string[]; breakLine: boolean }[] = [];
  let start = 0;
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === "\n" || i - start === 199 || i === chars.length - 1) {
      spans.push({
        start,
        text: chars.slice(start, i + 1),
        breakLine: chars[i] === "\n",
      });
      start = i + 1;
    }
  }
  return spans;
}
const Run = memo(function Run({
  chunk,
  session,
  cursor,
  offset,
  all,
}: {
  all: boolean;
  chunk: ReturnType<typeof chunks>[number];
  session: PageSession;
  cursor: number;
  offset: number;
}) {
  const { start, text, breakLine } = chunk;
  if (cursor < 0 && !breakLine && !all)
    return <span className="pg-next">{text.join("")}</span>;
  const parts = [];
  for (let i = 0; i < text.length;) {
    const c = text[i];
    if (c === "\n" && !session.prefs.enter) {
      i++;
      continue;
    }
    const state = (n: number) =>
      n === cursor
        ? "pg-caret"
        : n > cursor
          ? "pg-next"
          : session.marks[start + n - offset] === false
            ? "pg-wrong"
            : "pg-right";
    const style = state(i);
    let j = i + 1;
    const separate = all || style === "pg-wrong";
    if (c !== "\n" && !(separate && c === " "))
      while (
        j < text.length &&
        text[j] !== "\n" &&
        !(separate && text[j] === " ") &&
        state(j) === style
      )
        j++;
    parts.push(
      <span
        key={i}
        className={
          style +
          (c === "\n"
            ? " pg-break"
            : c === " " && j === i + 1
              ? " pg-space"
              : "")
        }
      >
        {c === "\n" ? "↵" : text.slice(i, j).join("")}
      </span>,
    );
    i = j;
  }
  return (
    <>
      {parts}
      {breakLine && <span className="pg-gap" />}
    </>
  );
});
// Only the subtree containing the cursor needs reconciling on each press.
type RangeProps = {
  all: boolean;
  list: ReturnType<typeof chunks>;
  session: PageSession;
  from: number;
  to: number;
  pos: number;
};
const Runs = memo(function Runs({
  all,
  list,
  session,
  from,
  to,
  pos,
}: RangeProps): React.ReactElement {
  if (to - from === 1) {
    const chunk = list[from];
    return (
      <Run
        all={all}
        chunk={chunk}
        session={session}
        cursor={Math.min(chunk.text.length, Math.max(-1, pos - chunk.start))}
        offset={session.startAt}
      />
    );
  }
  if (to <= from) return <></>;
  const mid = Math.floor((from + to) / 2),
    split = list[mid].start;
  return (
    <>
      <Runs
        all={all}
        list={list}
        session={session}
        from={from}
        to={mid}
        pos={Math.min(pos, split)}
      />
      <Runs
        all={all}
        list={list}
        session={session}
        from={mid}
        to={to}
        pos={pos < split ? -1 : pos}
      />
    </>
  );
});
// The trailing scroll cushion is not passage content. Fade only beyond
// the current line, tapering to zero as the last line comes into view.
export function fadeDepth(
  height: number,
  line: number,
  activeBottom: number,
  contentBottom: number,
) {
  return Math.max(
    0,
    Math.min(
      height * 0.18,
      line * 1.25,
      height - activeBottom,
      contentBottom - height,
    ),
  );
}

export const Reader = memo(function Reader({
  rejected,
  preferences,
  session,
  pos,
  r,
}: {
  session: PageSession;
  pos: number;
  rejected: boolean;
  r: Reading;
  preferences: typeof defaults;
}) {
  const all = r.spacesShown === "All spaces";
  const list = useMemo(() => chunks(session.chars), [session]);
  const viewport = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLSpanElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);
  const phone = useDevice() === "phone";
  const tip = useRef<HTMLSpanElement>(null);
  const update = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    const box = viewport.current!;
    const text = box.firstElementChild as HTMLElement;
    const cursor = pointer.current!;
    const highlight = guide.current!;
    let frame = 0;
    let top = -1;
    let position = -1;
    let height = 0;
    let width = 0;
    let line = 0;
    // Each paragraph restarts the line grid after its own gap. Locate only
    // the two edge paragraphs when settling, never scan the entire passage.
    const gaps = text.querySelectorAll<HTMLElement>(".pg-gap, .pg-text-end");
    function boundary(edge: number, upper: boolean) {
      let lo = 0, hi = gaps.length - 1;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (gaps[mid].offsetTop < edge) lo = mid + 1;
        else hi = mid;
      }
      const prev = gaps[lo - 1];
      if (prev && edge < prev.offsetTop + prev.offsetHeight) return 0;
      const distance = gaps[lo].offsetTop - edge;
      if (distance <= 0 || (!prev && edge < text.offsetTop)) return 0;
      const remaining = distance % line;
      if (Math.min(remaining, line - remaining) < 2) return 0;
      return upper ? remaining : line - remaining;
    }
    function settle() {
      if (!line || frame || session.prefs.scroll === "Manual") {
        box.style.clipPath = "";
        return;
      }
      const scroll = box.scrollTop;
      const above = Math.min(boundary(scroll, true), Math.max(0, top - scroll));
      const below = Math.min(boundary(scroll + height, false),
        Math.max(0, scroll + height - top - line));
      box.style.clipPath = above || below ? `inset(${above}px 0 ${below}px)` : "";
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      box.style.clipPath = "";
    }
    // Only typing across a line starts a scroll animation. Layout changes
    // preserve the line's previous offset, clamping it inside the new view.
    function align() {
      const caret = box.querySelector<HTMLElement>(".pg-caret");
      if (!caret) {
        stop();
        line = 0;
        return;
      }
      const prefs = session.prefs;
      line =
        parseFloat(getComputedStyle(box).lineHeight) || prefs.line * prefs.size;
      const { offsetTop, offsetHeight, offsetWidth, offsetLeft } = caret;
      // Absolute positioning starts inside the reserved scrollbar gutter.
      const x = offsetLeft - box.clientLeft;
      const y = Math.max(0, Math.round(offsetTop - (line - offsetHeight) / 2));
      const h = box.clientHeight;
      const w = text.clientWidth;
      const resized = height !== h || width !== w;
      const moved = position !== session.position;
      const previous = top;
      const initial = previous < 0;
      const from = box.scrollTop;
      const visible = previous >= from && previous < from + height;
      position = session.position;
      height = h;
      width = w;
      top = y;
      // Move two persistent overlays, never the text runs. Skip horizontal
      // interpolation on wraps, reflows, and changes of passage.
      if (previous !== y) {
        highlight.classList.toggle("moving", moved && !initial && !resized);
        highlight.style.transform = `translateY(${y}px)`;
      }
      cursor.classList.toggle("moving", moved && previous === y && !resized);
      cursor.style.transform = `translate(${x}px, ${offsetTop}px)`;
      cursor.style.width = offsetWidth + "px";
      cursor.style.height = offsetHeight + "px";
      if (tip.current && session.position === 0) {
        tip.current.style.left = x + "px";
        tip.current.style.top = offsetTop + "px";
      }
      if (!resized && previous === y) {
        if (!moved) settle();
        return;
      }
      stop();
      const manual = prefs.scroll === "Manual";
      const page = prefs.scroll === "Page by page";
      if (manual && !initial && (moved || !visible)) return;
      const bottom = Math.max(0, h - line - Math.min(h * 0.07, line / 2));
      if (phone && !session.events.length && session.position === 0 && !manual) {
        box.scrollTop = 0;
        settle();
        return;
      }
      if (initial || resized || !moved) {
        const anchor =
          initial
            ? page
              ? 0
              : h * 0.4
            : (moved ? y : previous) - from;
        const offset = Math.max(0, Math.min(anchor, bottom));
        if (Math.abs(y - offset - from) >= 1) box.scrollTop = y - offset;
        settle();
        return;
      }
      if (page && y >= from && y <= from + bottom) return settle();
      const target = Math.max(0, y - (page ? 0 : h * 0.4));
      if (target === from) return settle();
      if (prefs.scroll === "Line by line" || reduced?.matches) {
        box.scrollTop = target;
        settle();
        return;
      }
      // Rapid wrapping can outpace a smooth scroll. Reveal the current
      // line immediately, then ease the rest of the way to its target.
      const origin = Math.max(y - bottom, Math.min(y, from));
      if (origin !== from) box.scrollTop = origin;
      const start = performance.now();
      const duration =
        prefs.speed === "Slow" ? 300 : prefs.speed === "Fast" ? 150 : 220;
      function step(now: number) {
        const f = Math.max(0, Math.min(1, (now - start) / duration));
        box.scrollTop = origin + (target - origin) * (1 - (1 - f) ** 3);
        frame = f < 1 ? requestAnimationFrame(step) : 0;
        if (!frame) settle();
      }
      frame = requestAnimationFrame(step);
    }
    update.current = align;
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(align) : null;
    observer?.observe(box);
    observer?.observe(text);
    box.addEventListener("wheel", stop, { passive: true });
    box.addEventListener("touchstart", stop, { passive: true });
    box.addEventListener("scrollend", settle);
    return () => {
      observer?.disconnect();
      box.removeEventListener("wheel", stop);
      box.removeEventListener("touchstart", stop);
      box.removeEventListener("scrollend", settle);
      stop();
    };
  }, [session, phone]);
  useLayoutEffect(() => {
    update.current();
  }, [pos, r, session, preferences]);
  const fresh =
    !session.end && !session.finished && pos === 0 && !session.events.length;
  return (
    <div
      ref={viewport}
      aria-label="Passage"
      tabIndex={0}
      className={[
        "pg-reader",
        r.highlight ? "highlight" : "",
        r.blink ? "blink" : "",
        r.errors ? "errors" : "",
        r.breaks ? "breaks" : "",
        preferences.caret,
        all
          ? "all-spaces"
          : r.spacesShown === "Current space only"
            ? "current-space"
            : "",
        rejected ? "rejected" : "",
        r.separators ? "ruled" : "",
      ].join(" ")}
      style={
        {
          ...typographyStyle(preferences),
          fontWeight: r.weight,
          opacity: r.opacity / 100,
          "--spacing": r.gap + "px",
          "--upcoming": r.upcoming / 100,
          "--completed": r.completed / 100,
        } as CSSProperties
      }
    >
      <div style={{ width: `min(100%, ${widths[r.width]})` }}>
        <Runs
          all={all}
          list={list}
          session={session}
          pos={pos}
          from={0}
          to={list.length}
        />
        <span className="pg-text-end" aria-hidden />
      </div>
      <span
        ref={guide}
        className="pg-guide"
        hidden={session.end || !r.highlight}
        aria-hidden
      />
      <span
        ref={pointer}
        className="pg-pointer"
        hidden={session.end || preferences.caret === "Block"}
        aria-hidden
      />
      <span
        ref={tip}
        className={"pg-start-tip" + (fresh ? "" : " hide")}
        aria-hidden
      >
        {phone ? "Tap to type" : "Start Typing!"}
      </span>
    </div>
  );
});
