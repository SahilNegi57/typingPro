import { useMemo, useState, useRef } from "react";
import { Toggle } from "./Controls";

type Chunk = { text: string; changed: boolean };
// Token offsets retain whitespace and punctuation. Bound the LCS table for
// long pages, dividing large regions at shared token runs where possible.
export function differences(original: string, modified: string) {
  const tokenize = (s: string) => s.match(/[\p{L}\p{N}\p{M}]+|\s+|./gu) ?? [];
  const a = tokenize(original),
    b = tokenize(modified);
  const left: Chunk[] = [],
    right: Chunk[] = [];
  let removed = 0,
    added = 0;
  function push(parts: Chunk[], text: string, changed: boolean) {
    if (!text) return;
    const last = parts.at(-1);
    if (last?.changed === changed) last.text += text;
    else parts.push({ text, changed });
  }
  function same(text: string) {
    push(left, text, false);
    push(right, text, false);
  }
  function compare(i: number, m: number, j: number, n: number, depth: number) {
    while (i < m && j < n && a[i] === b[j]) {
      same(a[i++]);
      j++;
    }
    let end = m;
    while (i < m && j < n && a[m - 1] === b[n - 1]) {
      m--;
      n--;
    }
    const width = n - j + 1;
    if (i < m && j < n && (m - i + 1) * width <= 500000) {
      const table = new Uint32Array((m - i + 1) * width);
      for (let x = m - 1; x >= i; x--)
        for (let y = n - 1; y >= j; y--) {
          const k = (x - i) * width + y - j;
          table[k] =
            a[x] === b[y]
              ? 1 + table[k + width + 1]
              : Math.max(table[k + width], table[k + 1]);
        }
      let k = 0;
      while (i < m && j < n) {
        if (a[i] === b[j]) {
          same(a[i++]);
          j++;
          k += width + 1;
        } else if (table[k + width] >= table[k + 1]) {
          push(left, a[i++], true);
          removed++;
          k += width;
        } else {
          push(right, b[j++], true);
          added++;
          k++;
        }
      }
    } else if (i < m && j < n && depth < 12) {
      const mid = Math.floor((i + m) / 2);
      // Find a stable run near the midpoint without a quadratic scan.
      const offsets = new Map<string, number>();
      const center = Math.floor((j + n) / 2);
      for (let y = j; y + 3 < n; y++) {
        const key = b.slice(y, y + 4).join("\0");
        const last = offsets.get(key);
        if (
          last === undefined ||
          Math.abs(y - center) < Math.abs(last - center)
        )
          offsets.set(key, y);
      }
      for (let d = 0; d < m - i; d++) {
        const x = mid + (d % 2 ? -(d + 1) / 2 : d / 2);
        if (x < i || x + 3 >= m) continue;
        const y = offsets.get(a.slice(x, x + 4).join("\0"));
        if (
          y === undefined ||
          !a.slice(x, x + 4).every((t, q) => t === b[y + q])
        )
          continue;
        compare(i, x, j, y, depth + 1);
        same(a.slice(x, x + 4).join(""));
        compare(x + 4, m, y + 4, n, depth + 1);
        i = m;
        j = n;
        break;
      }
    }
    removed += m - i;
    added += n - j;
    push(left, a.slice(i, m).join(""), true);
    push(right, b.slice(j, n).join(""), true);
    same(a.slice(m, end).join(""));
  }
  compare(0, a.length, 0, b.length, 0);
  return { left, right, removed, added };
}
export function Compare({
  original,
  modified,
  scrollable = true,
}: {
  original: string;
  modified: string;
  scrollable?: boolean;
}) {
  const diff = useMemo(
    () => differences(original, modified),
    [original, modified],
  );
  const [sync, set] = useState(true);
  const panels = useRef<(HTMLPreElement | null)[]>([]);
  return (
    <div className="st-comparison">
      <div className="st-row">
        <span role="status">
          −{diff.removed} removed · +{diff.added} added
        </span>
        {scrollable && (
          <Toggle
            label="Sync scrolling"
            checked={sync}
            change={() => set(!sync)}
          />
        )}
      </div>
      <small>Counts include words, punctuation and whitespace changes.</small>
      <div className="st-compare">
        {[diff.left, diff.right].map((parts, i) => (
          <div key={i}>
            <strong>{i ? "Modified (+)" : "Original (−)"}</strong>
            <pre
              tabIndex={0}
              ref={(el) => {
                panels.current[i] = el;
              }}
              onScroll={(e) => {
                const el = e.currentTarget,
                  other = panels.current[1 - i];
                if (!sync || !other || el.scrollHeight === el.clientHeight)
                  return;
                const top =
                  (el.scrollTop / (el.scrollHeight - el.clientHeight)) *
                  (other.scrollHeight - other.clientHeight);
                if (Math.abs(top - other.scrollTop) > 1) other.scrollTop = top;
              }}
            >
              {parts.map(({ text, changed }, k) =>
                changed ? (
                  i ? (
                    <ins key={k}>{text}</ins>
                  ) : (
                    <del key={k}>{text}</del>
                  )
                ) : (
                  text
                ),
              )}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
