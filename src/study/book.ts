import { PageSession } from "../pages/engine";
import type { Result } from "../Report";
import { readingDefaults } from "../pages/model";
import { speed } from "../results/metrics";
import { cleaning, cleanPages, type Cleaning } from "./clean";
import {
  target,
  indexPages,
  sections,
  transfer,
  type Mode,
  type Section,
  type Selection,
  type Target,
  type Span,
} from "./target";
import {
  preferences,
  ignoreMarks,
  storeOptions,
  type Options,
} from "./options";
import type { StudyDocument } from "./model";

export type Version = "Original" | "Cleaned";
export type Summary = {
  label: string;
  hits: number;
  errors: number;
  correct: number;
  elapsed: number;
  words: number;
  complete: boolean;
  report?: Result;
};
export function totals(records: Summary[]) {
  const sum = { hits: 0, errors: 0, correct: 0, elapsed: 0, completed: 0 };
  for (const r of records) {
    sum.hits += r.hits;
    sum.errors += r.errors;
    sum.correct += r.correct;
    sum.elapsed += r.elapsed;
    if (r.complete) sum.completed++;
  }
  return {
    ...sum,
    wpm: speed(sum.correct, sum.elapsed),
    accuracy: sum.hits ? (100 * (sum.hits - sum.errors)) / sum.hits : 100,
  };
}

export class StudyBook {
  readonly original: string[];
  cleaned: string[];
  edits: Partial<Record<Version, string[]>> = {};
  version: Version = "Cleaned";
  rules = { ...cleaning };
  options = preferences();
  mode: Mode = "Session-wise";
  referenceZoom: "Fit Page" | "Fit Width" | number = "Fit Page";
  referenceWidth = 46;
  length = 250;
  first = 0;
  last: number;
  selection?: Selection;
  data: Target;
  // 0 unseen, 1 completed correctly, 2 traversed with an error.
  marks: Uint8Array;
  visited = new Set<number>();
  done = 0;
  required = 0;
  coveredWords = 0;
  parts: Section[] = [];
  index = 0;
  cursor = 0;
  run?: PageSession;
  records: Summary[] = [];
  private undo: number[] = [];
  private previousEnd = false;
  private positions = new Map<number, number>();
  // Keep coverage for text temporarily hidden by a version or punctuation
  // toggle. Invalidate the corresponding buffers when its source is edited.
  private coverage: Partial<
    Record<Version, { plain?: Uint8Array; full?: Uint8Array }>
  > = {};
  private rememberCoverage() {
    const version = (this.coverage[this.version] ??= {});
    version[ignoreMarks(this.options) ? "plain" : "full"] = this.marks;
  }
  static async open(doc: StudyDocument, signal: AbortSignal) {
    const pages = doc.pages?.map((p) => p.text) ?? [doc.originalText];
    const cleaned = cleanPages(pages, cleaning, !!doc.pages);
    const options = preferences();
    const data = await indexPages(cleaned, ignoreMarks(options), signal);
    return new StudyBook(doc, { cleaned, data, options });
  }
  constructor(
    public doc: StudyDocument,
    prepared?: { cleaned: string[]; data: Target; options: Options },
  ) {
    this.original = doc.pages?.map((p) => p.text) ?? [doc.originalText];
    this.last = this.original.length - 1;
    this.options = prepared?.options ?? this.options;
    this.cleaned =
      prepared?.cleaned ?? cleanPages(this.original, this.rules, !!doc.pages);
    this.data = prepared?.data ?? target(this.pages, ignoreMarks(this.options));
    this.marks = new Uint8Array(this.data.chars.length);
    this.recount();
    this.divide();
  }
  get pages() {
    return (
      this.edits[this.version] ??
      (this.version === "Original" ? this.original : this.cleaned)
    );
  }
  get current() {
    return this.parts[this.index];
  }
  get percent() {
    if (this.complete) return 100;
    return Math.min(
      99,
      Math.floor(
        (100 * this.coveredWords) / (this.data.tokens.length || 1) + 1e-7,
      ),
    );
  }
  get complete() {
    return this.required > 0 && this.done === this.required;
  }
  get page() {
    return (
      this.data.ranges.find((p) => p.words && p.end > this.cursor)?.page ??
      this.current?.page ??
      0
    );
  }
  get wordsDone() {
    return this.data.tokens.filter((w) => this.missing(w) === w.end).length;
  }
  missing({ start, end }: Span) {
    for (let k = start; k < end; k++)
      if (this.data.chars[k] !== " " && !this.marks[k]) return k;
    return end;
  }
  sectionPercent(span: Span) {
    let done = 0,
      total = 0;
    for (let i = span.start; i < span.end; i++)
      if (this.data.chars[i] !== " ") {
        total++;
        if (this.marks[i]) done++;
      }
    return total ? Math.floor((100 * done) / total) : 0;
  }
  status(span: Span) {
    const missing = this.missing(span);
    if (missing === span.end) return "Completed";
    if (missing > span.start) return "In progress";
    for (let i = span.start; i < span.end; i++)
      if (this.marks[i]) return "In progress";
    return "Unstarted";
  }
  label(i = this.index) {
    if (this.mode === "Continuous") return "Continuous";
    if (this.mode === "Page-wise")
      return "Page " + (this.parts[i].page + 1) + "/" + this.original.length;
    return "Session " + (i + 1) + "/" + this.parts.length;
  }
  private recount() {
    this.required = 0;
    this.done = 0;
    this.coveredWords = 0;
    for (const word of this.data.tokens) {
      let covered = 0;
      for (let i = word.start; i < word.end; i++) if (this.marks[i]) covered++;
      this.required += word.end - word.start;
      this.done += covered;
      this.coveredWords += covered / (word.end - word.start);
    }
  }
  divide() {
    this.parts = sections(
      this.data,
      this.mode,
      this.length,
      this.first,
      this.last,
      this.selection,
    );
    const at = this.parts.findIndex(
      (s) => s.start <= this.cursor && this.cursor < s.end,
    );
    this.index =
      at >= 0 && this.status(this.parts[at]) !== "Completed"
        ? at
        : Math.max(0, this.next(-1));
  }
  configure(
    mode: Mode,
    length = this.length,
    first = this.first,
    last = this.last,
    selection = this.selection,
  ) {
    if (!Number.isInteger(length) || length < 1 || length > 5000)
      throw Error("Choose 1–5,000 words.");
    this.archive();
    this.positions.clear();
    this.mode = mode;
    this.length = length;
    this.first = first;
    this.last = last;
    this.selection = selection;
    this.divide();
  }
  all() {
    this.selection = undefined;
    this.configure(this.mode, this.length, 0, this.original.length - 1);
  }
  rebuild() {
    const next = target(this.pages, ignoreMarks(this.options));
    const marks = transfer(this.data, next, this.marks);
    const cached =
      this.coverage[this.version]?.[
        ignoreMarks(this.options) ? "plain" : "full"
      ];
    if (cached?.length === marks.length)
      for (let i = 0; i < marks.length; i++) marks[i] ||= cached[i];
    const old = this.data;
    const previous = this.cursor;
    this.archive();
    this.positions.clear();
    this.cursor = 0;
    for (
      let i = 0;
      i < Math.min(next.chars.length, old.chars.length) && i < previous;
      i++
    ) {
      if (old.chars[i] !== next.chars[i]) break;
      this.cursor++;
    }
    this.data = next;
    this.marks = marks;
    this.visited.clear();
    this.selection = undefined;
    this.recount();
    this.divide();
  }
  setVersion(version: Version) {
    if (version === this.version) return;
    this.rememberCoverage();
    this.version = version;
    this.rebuild();
  }
  clean(rules: Cleaning) {
    this.rememberCoverage();
    delete this.coverage.Cleaned;
    this.rules = rules;
    this.cleaned = cleanPages(this.original, rules, !!this.doc.pages);
    this.version = "Cleaned";
    delete this.edits.Cleaned;
    this.rebuild();
  }
  edit(pages: string[]) {
    delete this.coverage[this.version];
    this.edits[this.version] = pages.slice();
    this.doc.modifiedAt = Date.now();
    this.rebuild();
  }
  reset() {
    this.coverage = {};
    this.version = "Original";
    this.edits = {};
    this.rules = { ...cleaning };
    this.cleaned = cleanPages(this.original, this.rules, !!this.doc.pages);
    this.rebuild();
  }
  update(options: Options) {
    const change = ignoreMarks(options) !== ignoreMarks(this.options);
    if (change) this.rememberCoverage();
    this.options = options;
    storeOptions(options);
    if (change) this.rebuild();
    if (this.run) Object.assign(this.run.prefs, this.behavior());
  }
  private behavior() {
    return {
      stop: this.options.behavior === "Strict",
      backspace: this.options.backspace,
    };
  }
  next(after = this.index) {
    for (let i = after + 1; i < this.parts.length; i++)
      if (this.missing(this.parts[i]) < this.parts[i].end) return i;
    return -1;
  }
  start(index = this.index, retry = false, position?: number) {
    const span = this.parts[index];
    if (!span) return;
    if (!retry && position === undefined && this.run && index === this.index)
      return;
    this.archive();
    this.index = index;
    this.visited.add(span.start);
    const missing = this.missing(span);
    let pos =
      position ?? (retry || missing === span.end ? span.start : missing);
    const resume = this.positions.get(span.start) ?? this.cursor;
    if (
      !retry &&
      position === undefined &&
      resume >= span.start &&
      resume < span.end &&
      !this.marks[resume] &&
      resume <= pos
    )
      pos = resume;
    this.cursor = pos;
    this.undo = [];
    this.previousEnd = false;
    this.run = new PageSession(
      {
        id: this.doc.id,
        title: this.doc.title,
        category: "Study",
        difficulty: "Custom",
        content: this.data.chars.slice(span.start, span.end).join(""),
      },
      { ...readingDefaults, ...this.behavior(), quotes: false, dashes: false },
      "Unlimited",
      pos - span.start,
    );
  }
  private mark(i: number, value: number) {
    // A partially typed word contributes its fraction. Word separators
    // vary by mode, so they affect typing accuracy but not unique coverage.
    const delta = Number(!!value) - Number(!!this.marks[i]);
    if (delta && this.data.chars[i] !== " ") {
      const words = this.data.tokens;
      let lo = 0,
        hi = words.length;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (words[mid].start <= i) lo = mid;
        else hi = mid;
      }
      this.done += delta;
      this.coveredWords += delta / (words[lo].end - words[lo].start);
    }
    this.marks[i] = value;
  }
  press(key: string, now: number, live = false) {
    const r = this.run;
    if (!r || (!live && r.paused) || r.finished) return;
    if (this.previousEnd && key === " " && r.expected !== " ") {
      this.previousEnd = false;
      return;
    }
    this.previousEnd = false;
    if (this.options.behavior === "Relaxed") {
      if (
        this.options.ignoreCase &&
        key.toLowerCase() === r.expected.toLowerCase()
      )
        key = r.expected;
      if (this.options.ignorePunctuation && /^\p{P}$/u.test(key)) return;
    }
    const before = r.position;
    const ok = live ? r.type(key, now) : r.press(key, now);
    if (ok === undefined) return;
    if (before > r.position) this.mark(--this.cursor, this.undo.pop()!);
    const wasComplete = this.complete;
    if (before < r.position) {
      this.undo.push(this.marks[this.cursor]);
      this.mark(this.cursor++, ok ? 1 : 2);
    }
    if (!r.end && (wasComplete || !this.complete)) return { ok };
    const result = this.archive(now, true)!;
    return { ok, result };
  }
  continue(index: number) {
    this.start(index);
    this.previousEnd = true;
  }
  archive(now = performance.now(), complete = false) {
    const r = this.run;
    if (!r) return;
    this.positions.set(this.current.start, this.cursor);
    this.run = undefined;
    // PageSession snapshots the active clock, corrections and rhythm once.
    // The report stays in this book and never enters the practice archive.
    const report = r.complete(now);
    if (!report) return;
    report.mode = this.label();
    const record = {
      report,
      label: this.label(),
      hits: r.events.length,
      errors: r.errors,
      correct: r.correct,
      elapsed: r.elapsed(now),
      words: report.pages![0].typed,
      complete: complete && this.status(this.current) === "Completed",
    };
    this.records.push(record);
    return record;
  }
  again() {
    this.archive();
    this.coverage = {};
    this.marks.fill(0);
    this.visited.clear();
    this.done = 0;
    this.coveredWords = 0;
    this.records = [];
    this.cursor = 0;
    this.all();
    this.start(0, true);
  }
}
