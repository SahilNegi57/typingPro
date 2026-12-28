export const cleaning = {
  spaces: true,
  wrap: true,
  numbersAtEdge: true,
  repeats: true,
  paragraphs: true,
  headings: true,
  punctuation: true,
  copyright: false,
  urls: false,
  numbers: false,
  symbols: false,
  lower: false,
};
export type Cleaning = typeof cleaning;
export const labels: Record<keyof Cleaning, string> = {
  spaces: "Remove unnecessary spaces",
  wrap: "Fix broken line breaks",
  numbersAtEdge: "Remove detected page numbers",
  repeats: "Remove repeated headers and footers",
  paragraphs: "Preserve paragraphs",
  headings: "Preserve headings",
  punctuation: "Preserve punctuation",
  copyright: "Remove copyright notices",
  urls: "Remove URLs",
  numbers: "Remove numbers",
  symbols: "Remove special characters",
  lower: "Convert to lowercase",
};

export function heading(line: string) {
  return (
    /^(?:#{1,6}\s+\S|(?:chapter|section|unit|lesson|part)\s+[\dIVX]+\b)/i.test(
      line,
    ) ||
    (/^[\p{Lu}][\p{Lu}\d —:-]{3,75}$/u.test(line) && /\p{Lu}{3}/u.test(line))
  );
}

export function cleanPages(pages: string[], opts = cleaning, pdf = false) {
  const rows = pages.map((page) => page.replace(/\r\n?/g, "\n").split("\n"));
  const edges = rows.map((lines) => [
    lines.findIndex((s) => !!s.trim()),
    lines.length - 1 - [...lines].reverse().findIndex((s) => !!s.trim()),
  ]);
  const marginKey = (line?: string) => line?.trim().replace(/\s+/g, " ");
  const freq = [new Map<string, number>(), new Map<string, number>()];
  const pageNumber = (line: string, i: number) =>
    /^page\s+\d+(?:\s*(?:of|\/)\s*\d+)?$/i.test(line) ||
    (/^\d+$/.test(line) && Number(line) === i + 1 && pages.length > 1);
  // A running footer may sit immediately above a separate folio.
  const margins = edges.map((pair, i) =>
    pair.map((at, k) => {
      if (!pdf || !pageNumber(rows[i][at]?.trim() ?? "", i)) return at;
      const step = k === 0 ? 1 : -1;
      let j = at + step;
      while (j >= 0 && j < rows[i].length && !rows[i][j].trim()) j += step;
      return j;
    }),
  );
  if (pdf)
    rows.forEach((lines, i) =>
      margins[i].forEach((at, k) => {
        const key = marginKey(lines[at]);
        if (
          lines.filter((s) => s.trim()).length >= 3 &&
          key &&
          key.length <= 80 &&
          !/[.!?;:]$/.test(key) &&
          !/^\d+$/.test(key) &&
          !/^(chapter|unit|part|lesson|section)\b/i.test(key) &&
          !/[=|]/.test(key)
        )
          freq[k].set(key, (freq[k].get(key) ?? 0) + 1);
      }),
    );
  let lastLine = "";
  return rows.map((lines, i) => {
    const out: string[] = [];
    let previous = "";
    lines.forEach((raw, j) => {
      const trimmed = raw.trim();
      const edge = margins[i].indexOf(j);
      if (
        pdf &&
        opts.numbersAtEdge &&
        edges[i].includes(j) &&
        pageNumber(trimmed, i) &&
        (edges[i][0] !== edges[i][1] || /^page/i.test(trimmed))
      )
        return;
      if (
        opts.copyright &&
        /^(?:©|copyright\b|\(c\)\s*\d{4}|all rights reserved\.?$)/i.test(
          trimmed,
        )
      )
        return;
      if (pdf && edge >= 0 && trimmed) {
        if (
          opts.repeats &&
          (!heading(trimmed) || i > 0) &&
          (freq[edge].get(marginKey(trimmed)!) ?? 0) >=
            Math.max(3, Math.ceil(pages.length * 0.6))
        ) {
          lastLine = trimmed;
          return;
        }
      }
      // Only collapse adjacent title lines, or a verbatim sentence spanning
      // the boundary. Repeated equations and short table rows are meaningful.
      if (
        pdf &&
        opts.repeats &&
        trimmed &&
        trimmed === lastLine &&
        (heading(trimmed) ||
          (/^\p{Lu}/u.test(trimmed) &&
            trimmed.length < 80 &&
            !/[.|=!?;\t]/.test(trimmed) &&
            trimmed.split(/\s+/).length >= 2) ||
          (!out.length && trimmed.length >= 50 && /[.!?]$/.test(trimmed)))
      )
        return;
      if (trimmed) lastLine = trimmed;

      if (!opts.headings && heading(trimmed)) return;
      let line = raw.replace(/[\u00ad\u200b\ufeff]/g, "");
      line = line.replace(/^(\s*)[•◦▪‣⁃●]\s*/u, "$1- ");
      if (opts.urls) line = line.replace(/(?:https?:\/\/|www\.)[^\s]+/gi, "");
      if (opts.numbers) line = line.replace(/\p{N}+/gu, "");
      if (!opts.punctuation) line = line.replace(/\p{P}/gu, "");
      if (opts.symbols) line = line.replace(/\p{S}/gu, "");
      if (opts.lower) line = line.toLowerCase();
      const table = /[\t|=]| {2,}/;
      if (opts.spaces) line = line.trim().replace(/[ \u00a0]+/g, " ");
      if (
        opts.wrap &&
        previous &&
        !heading(previous.trim()) &&
        !heading(trimmed) &&
        !table.test(previous) &&
        !table.test(raw) &&
        !/^\s*(?:[-*•#]|\d+[.)])/.test(previous) &&
        /[\p{Ll},\u00ad-]$/u.test(previous.trim()) &&
        /^\p{Ll}/u.test(trimmed) &&
        (previous.trim().split(/\s+/).length >= 4 ||
          /[\u00ad-]$/.test(previous))
      ) {
        out[out.length - 1] =
          out[out.length - 1].trimEnd() +
          (/[\u00ad-]$/.test(previous) ? "" : " ") +
          line.trimStart();
      } else out.push(line);
      previous = raw;
    });
    const result = out.join("\n");
    const text = opts.paragraphs ? result : result.replace(/\n+/g, " ");
    return opts.spaces ? text.replace(/\n{3,}/g, "\n\n") : text;
  });
}
