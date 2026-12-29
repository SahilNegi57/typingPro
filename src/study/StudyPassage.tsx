import {
  useLayoutEffect,
  useMemo,
  useState,
  useRef,
  type CSSProperties,
} from "react";
import { PauseHint } from "../training/PauseHint";
import type { defaults } from "../usePreferences";
import type { StudyBook } from "./book";

// Use the same measured 100ch ruler and three-line viewport as Practice.
// Rows use code point indices, including for non-BMP input.
export function lines(chars: string[], width: number) {
  const starts = [0];
  let last = -1;
  for (let i = 0; i < chars.length; i++) {
    if (i - starts[starts.length - 1] >= width)
      starts.push(last > starts[starts.length - 1] ? last + 1 : i);
    if (chars[i] === " ") last = i;
  }
  return starts;
}
export function StudyPassage({
  book: b,
  p,
  paused,
  restart,
  press,
}: {
  book: StudyBook;
  p: typeof defaults;
  paused: boolean;
  restart: () => void;
  press: (key: string) => void;
}) {
  const run = b.run!;
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const ruler = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(60);
  useLayoutEffect(() => {
    const split = box.current!.closest<HTMLElement>(".st-split");
    const fit = () => {
      // Large custom text may need a taller row than the compact default.
      if (split)
        split.style.setProperty(
          "--passage-height",
          box.current!.offsetHeight + "px",
        );
      const w = ruler.current!.getBoundingClientRect().width;
      if (w)
        setWidth(Math.max(1, Math.floor((box.current!.clientWidth * 100) / w)));
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(box.current!);
    observer.observe(ruler.current!);
    return () => observer.disconnect();
  }, [p.font, p.size, p.responsiveSize, p.line]);
  const rows = useMemo(() => lines(run.chars, width), [run, width]);
  let lo = 0,
    hi = rows.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid] <= run.position) lo = mid;
    else hi = mid;
  }
  const scroll = Math.max(0, lo - 1);
  const special =
    /[^ -~]/u.test(run.expected) ||
    (p.lettersOnly && !/[a-z ]/i.test(run.expected));
  const wordEnd = run.chars
    .slice(run.position, run.position + width)
    .indexOf(" ");
  return (
    <div className="practice-stage">
      <div
        ref={box}
        className="copy"
        aria-label="Typing passage"
        onClick={() => input.current?.focus({ preventScroll: true })}
        data-caret={p.caret}
        onKeyDown={(e) => {
          if (
            !paused &&
            !e.nativeEvent.isComposing &&
            e.keyCode !== 229 &&
            e.key === p.restartKey &&
            !e.shiftKey &&
            !e.repeat &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey
          ) {
            e.preventDefault();
            restart();
          }
        }}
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
        {/* Keep IME edits in a real text field, outside the rendered rows.
            Scored keydowns prevent default. Only input-only keyboards need
            the insertText fallback. Composition commits in usePracticeKeys. */}
        <input
          ref={input}
          data-typing=""
          className="st-typing-input"
          aria-label="Type passage"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={(e) => {
            e.currentTarget.value = "";
            queueMicrotask(() => {
              composing.current = false;
            });
          }}
          onInput={(e) => {
            const native = e.nativeEvent as InputEvent;
            if (native.isComposing || composing.current) return;
            e.currentTarget.value = "";
            if (native.inputType === "insertText" && native.data)
              for (const c of native.data.normalize("NFC")) press(c);
          }}
        />
        <div className="measure" ref={ruler} aria-hidden />
        <div
          className="passage-track moving"
          key={width}
          style={{ transform: "translateY(-" + scroll + "lh)" }}
        >
          {rows.slice(Math.max(0, scroll - 1), scroll + 4).map((start, n) => {
            const row = Math.max(0, scroll - 1) + n;
            return (
              <div
                className="passage-line"
                key={start}
                style={{ top: row + "lh" }}
              >
                {run.chars.slice(start, rows[row + 1]).map((c, i) => {
                  const k = start + i;
                  const mark = b.marks[b.current.start + k];
                  const cls =
                    k < run.position
                      ? mark === 2
                        ? "wrong"
                        : mark
                          ? "right"
                          : "upcoming"
                      : k === run.position
                        ? "caret"
                        : wordEnd < 0 || k < run.position + wordEnd
                          ? "current-word"
                          : "upcoming";
                  return (
                    <span key={k} className={cls}>
                      {c}
                    </span>
                  );
                })}
                {lo === row && (
                  <div
                    aria-hidden
                    className="typing-pointer"
                    style={{
                      transform: "translateX(" + (run.position - start) + "ch)",
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="type-hint">
        {paused && <PauseHint />}
        {special ? (
          <button onClick={() => press(run.expected)}>
            Type {run.expected}
            <span>
              {" "}
              · U+{run.expected.codePointAt(0)?.toString(16).toUpperCase()}
            </span>
          </button>
        ) : paused ? null : run.expected === " " ? (
          "Space"
        ) : run.rejected ? (
          "Try again"
        ) : !run.events.length && p.instructions ? (
          "Start typing"
        ) : (
          ""
        )}
      </div>
    </div>
  );
}
