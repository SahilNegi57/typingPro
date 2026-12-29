import { heading } from "./clean";
export type Mode = "Continuous" | "Page-wise" | "Session-wise";
export type Span = { start: number; end: number };
export type Section = Span & { words: number; page: number };
export type Selection = { page: number; from: number; to: number };
export type Token = Span & {
  page: number;
  from: number;
  to: number;
  paragraph: boolean;
  sentence: boolean;
};

// The editable source uses DOM UTF-16 offsets. The typing engine indexes
// Unicode code points. Every word retains its source range on its own page.
export function printable(raw: string, ignore = false) {
  let text = raw
    .replace(
      /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Default_Ignorable_Code_Point}\uFFFC\uFFFD]/gu,
      "",
    )
    .normalize("NFC")
    .replace(/[•◦▪‣⁃●]/g, "-")
    .replace(/\u00a0/g, " ")
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—‑−]/g, "-")
    .replace(/…/g, "...")
    .replace(/[ﬀ-ﬆ]/g, (c) => c.normalize("NFKC"));
  if (ignore) text = text.replace(/\p{P}/gu, "");
  return text;
}

function* scan(pages: string[], ignore: boolean) {
  const tokens: Token[] = [],
    chars: string[] = [],
    ranges: Section[] = [],
    headings: { title: string; start: number }[] = [];
  for (const [i, page] of pages.entries()) {
    const first = tokens.length;
    let last = 0;
    for (const m of page.matchAll(/\S+/gu)) {
      const from = m.index,
        to = from + m[0].length;
      const word = printable(m[0], ignore);
      if (!word) continue;
      const gap = page.slice(last, from);
      const line = last === 0 || gap.includes("\n");
      if (chars.length) chars.push(" ");
      const start = chars.length;
      if (line) {
        const name = page
          .slice(from, from + 120)
          .split("\n", 1)[0]
          .trim();
        if (heading(name)) headings.push({ title: name, start });
      }
      for (const c of word) chars.push(c);
      tokens.push({
        page: i,
        start,
        end: chars.length,
        from,
        to,
        paragraph: !last || /\n\s*\n/.test(gap),
        sentence: /[.!?。！？]["')\]]*$/u.test(word),
      });
      last = to;
      if (tokens.length % 4000 === 0) yield;
    }
    ranges.push({
      page: i,
      start: tokens[first]?.start ?? chars.length,
      end: chars.length,
      words: tokens.length - first,
    });
  }
  return { tokens, chars, ranges, headings };
}
export function target(pages: string[], ignore = false) {
  const index = scan(pages, ignore);
  let result = index.next();
  while (!result.done) result = index.next();
  return result.value;
}
// Yield between batches on large imports. Avoid copying the entire character
// and word index between workers and the main thread.
export async function indexPages(
  pages: string[],
  ignore: boolean,
  signal: AbortSignal,
) {
  const index = scan(pages, ignore);
  while (true) {
    signal.throwIfAborted();
    const result = index.next();
    if (result.done) return result.value;
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}
export type Target = ReturnType<typeof target>;

export function sections(
  t: Target,
  mode: Mode,
  length: number,
  first: number,
  last: number,
  selection?: Selection,
) {
  if (!Number.isInteger(length) || length < 1 || length > 5000)
    throw Error("Choose 1–5,000 words.");
  const words = t.tokens.filter(
    (w) =>
      w.page >= first &&
      w.page <= last &&
      (!selection ||
        (w.page === selection.page &&
          w.from < selection.to &&
          w.to > selection.from)),
  );
  if (!words.length) return [];
  const result: Section[] = [];
  for (let i = 0; i < words.length;) {
    let end = words.length;
    if (mode === "Page-wise") {
      end = i + 1;
      while (end < words.length && words[end].page === words[i].page) end++;
    } else if (mode === "Session-wise" && end - i > length) {
      const remain = end - i;
      end = i + length;
      if (length >= 10 && remain - length < length * 0.2)
        end = i + Math.ceil(remain / 2);
      else {
        const min = i + Math.ceil(length * 0.75);
        for (const boundary of ["paragraph", "sentence"] as const) {
          let j = end;
          while (
            j >= min &&
            !(boundary === "paragraph"
              ? words[j].paragraph
              : words[j - 1].sentence)
          )
            j--;
          if (j >= min) {
            end = j;
            break;
          }
        }
      }
    }
    result.push({
      start: words[i].start,
      end: words[end - 1].end,
      page: words[i].page,
      words: end - i,
    });
    i = end;
  }
  return result;
}

// Copy only matching whole words at unchanged page edges or unambiguous
// interior anchors. Position changes on other PDF pages are independent.
export function transfer(old: Target, next: Target, marks: Uint8Array) {
  const result = new Uint8Array(next.chars.length);
  const groups = (t: Target) => {
    const byPage = t.ranges.map(() => [] as Token[]);
    for (const w of t.tokens) byPage[w.page].push(w);
    return byPage;
  };
  const before = groups(old),
    after = groups(next);
  after.forEach((b, page) => {
    const a = before[page] ?? [];
    const key = (t: Target, w: Token) => t.chars.slice(w.start, w.end).join("");
    const x = a.map((w) => key(old, w)),
      y = b.map((w) => key(next, w));
    function copy(i: number, j: number) {
      result.set(marks.subarray(a[i].start, a[i].end), b[j].start);
      if (i && j && x[i - 1] === y[j - 1])
        result[b[j].start - 1] = marks[a[i].start - 1];
    }
    let l = 0,
      r = a.length,
      s = b.length;
    while (l < r && l < s && x[l] === y[l]) {
      copy(l, l);
      l++;
    }
    while (l < r && l < s && x[r - 1] === y[s - 1]) copy(--r, --s);
    if (r - l < 3 || s - l < 3) return;
    function anchors(keys: string[], end: number) {
      const map = new Map<string, number>();
      for (let k = l; k + 2 < end; k++) {
        const phrase = keys.slice(k, k + 3).join(" ");
        map.set(phrase, map.has(phrase) ? -1 : k);
      }
      return map;
    }
    const prior = anchors(x, r);
    for (const [phrase, j] of anchors(y, s)) {
      const i = prior.get(phrase);
      if (j >= 0 && i !== undefined && i >= 0)
        for (let k = 0; k < 3; k++) copy(i + k, j + k);
    }
  });
  return result;
}
