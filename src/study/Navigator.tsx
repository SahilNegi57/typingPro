import { useState, useMemo, useLayoutEffect, useRef } from "react";
import { Picker, Toggle } from "./Controls";
import type { StudyBook } from "./book";
export function Navigator({
  book: b,
  jump,
}: {
  book: StudyBook;
  jump: (index: number, position?: number) => void;
}) {
  const [query, search] = useState("");
  const [incomplete, filter] = useState(false);
  const [offset, move] = useState(Math.max(0, b.index - 3));
  const current = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    current.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  const page = b.mode === "Page-wise";
  // Avoid allocating a row for every session in a long document.
  const filtered = useMemo(() => {
    if (!incomplete && !query) return;
    const ids: number[] = [];
    for (let i = 0; i < b.parts.length; i++) {
      const s = b.parts[i];
      if (query && +query !== (page ? s.page : i) + 1) continue;
      if (!incomplete || b.missing(s) < s.end) ids.push(i);
    }
    return ids;
  }, [b, b.parts, page, incomplete, query]);
  const count = filtered?.length ?? b.parts.length;
  const list = Array.from({ length: Math.min(7, count - offset) }, (_, n) => {
    const i = filtered?.[offset + n] ?? offset + n;
    const s = b.parts[i];
    return { s, i, status: b.status(s) };
  });
  const headings = b.data.headings.filter(
    (h) => h.start >= b.parts[0].start && h.start < b.parts.at(-1)!.end,
  );
  return (
    <div className="st-stack st-navigator">
      <div className="st-row">
        <button disabled={!b.index} onClick={() => jump(b.index - 1)}>
          Previous
        </button>
        <input
          type="number"
          min={1}
          aria-label={page ? "Page number" : "Session number"}
          placeholder="Jump to"
          onKeyDown={(e) => {
            if (e.key === "Enter" && count === 1) jump(list[0].i);
          }}
          value={query}
          onChange={(e) => {
            search(e.target.value);
            move(0);
          }}
        />
        <button
          disabled={b.index === b.parts.length - 1}
          onClick={() => jump(b.index + 1)}
        >
          Next
        </button>
      </div>
      <Toggle
        label="Incomplete only"
        checked={incomplete}
        change={() => {
          filter(!incomplete);
          move(0);
        }}
      />
      {!!headings.length && (
        <Picker
          label="Jump to heading"
          options={["Jump to heading", ...headings.map((h) => h.title)]}
          index={0}
          change={(i) => {
            if (!i) return;
            const pos = headings[i - 1].start;
            jump(
              b.parts.findIndex((s) => s.start <= pos && pos < s.end),
              pos,
            );
          }}
        />
      )}
      <div className="st-list">
        {list.map(({ s, i, status }) => (
          <button
            key={i}
            ref={i === b.index ? current : undefined}
            aria-current={i === b.index ? "step" : undefined}
            onClick={() => jump(i)}
          >
            <span>
              {b.label(i)} · {status} · {b.sectionPercent(s)}%
            </span>
            <small>
              {b.data.chars
                .slice(s.start, Math.min(s.start + 56, s.end))
                .join("")}
            </small>
          </button>
        ))}
        {!list.length && <p>No matching sections with text.</p>}
      </div>
      {count > 7 && (
        <div className="st-row">
          <button
            disabled={!offset}
            onClick={() => move(Math.max(0, offset - 7))}
          >
            Earlier
          </button>
          {offset + 1}–{Math.min(offset + 7, count)} of {count}
          <button
            disabled={offset + 7 >= count}
            onClick={() => move(offset + 7)}
          >
            Later
          </button>
        </div>
      )}
    </div>
  );
}
