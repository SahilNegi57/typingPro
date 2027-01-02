import { report, type Result, type Hit } from "../Report";
import { speed, collectRhythm } from "../results/metrics";
import {
  normalize,
  settings,
  changesTarget,
  words,
  type Reading,
  type Passage,
  type PageInfo,
} from "./model";

export type Limit = number | "Unlimited" | "Complete passage";
export const uid = () =>
  crypto.randomUUID?.() ?? Date.now() + "-" + Math.random();
export class PageSession {
  readonly chars: string[];
  readonly starts = [0];
  readonly total: number;
  readonly id = uid();
  events: Hit[] = [];
  deleted: number[] = [];
  // One entry per traversed source character. Automatic paragraph breaks
  // keep their source index but have no keystroke, score or timing sample.
  marks: (boolean | null)[] = [];
  correct = 0;
  errors = 0;
  rejected = false;
  previous: PageInfo[] = [];
  startAt = 0;
  paragraph = 0;
  paused = false;
  finished = false;
  lastPractised = 0;
  private active: number | null = null;
  private accumulated = 0;
  private last: number | null = null;
  constructor(
    readonly passage: Passage,
    public prefs: Reading,
    readonly limit: Limit,
    offset = 0,
  ) {
    const text = normalize(passage.content, prefs);
    this.chars = Array.from(text);
    this.total = words(text);
    this.chars.forEach((c, i) => {
      if (c === "\n") this.starts.push(i + 1);
    });
    if (!prefs.enter) while (this.chars[offset] === "\n") offset++;
    this.startAt = offset;
    while (this.starts[this.paragraph + 1] <= offset) this.paragraph++;
  }
  get position() {
    return this.startAt + this.marks.length;
  }
  get end() {
    return this.position >= this.chars.length;
  }
  get expected() {
    const c = this.chars[this.position];
    return c === "\n" ? "Enter" : c;
  }
  get percent() {
    return this.end
      ? 100
      : Math.floor((100 * this.position) / this.chars.length);
  }
  get maximum() {
    return typeof this.limit === "number" ? this.limit * 1000 : Infinity;
  }
  elapsed(now: number) {
    return Math.min(
      this.maximum,
      this.accumulated +
        (this.active === null ? 0 : Math.max(0, now - this.active)),
    );
  }
  stats(now: number) {
    const elapsed = this.elapsed(now),
      hits = this.events.length;
    return {
      elapsed,
      wpm: speed(this.correct, elapsed),
      accuracy: hits ? Math.round((100 * (hits - this.errors)) / hits) : 100,
      errors: this.errors,
    };
  }
  pause(now: number) {
    this.accumulated = this.elapsed(now);
    this.active = null;
    this.paused = true;
  }
  resume(now: number) {
    if (!this.paused || this.finished) return;
    this.active = this.events.length ? now : null;
    this.paused = false;
  }
  private advanceParagraph() {
    if (!this.prefs.enter)
      while (this.chars[this.position] === "\n") this.marks.push(null);
    while (this.starts[this.paragraph + 1] <= this.position) this.paragraph++;
  }
  // Only live user input may resume a paused run. Replay and bookmark
  // operations keep the lower-level press guard.
  type(key: string, now: number) {
    if (this.finished || this.end || this.elapsed(now) >= this.maximum) return;
    if (key === "Backspace") {
      if (!this.prefs.backspace || !this.marks.length) return;
    } else if (
      Array.from(key).length !== 1 &&
      !(key === "Enter" && this.expected === "Enter") &&
      !(key === "Tab" && this.expected === "\t")
    ) return;
    this.resume(now);
    return this.press(key, now);
  }
  press(key: string, now: number) {
    if (this.finished || this.paused || this.elapsed(now) >= this.maximum)
      return;
    if (key === "Backspace") {
      if (!this.prefs.backspace || !this.marks.length) return;
      this.lastPractised = Date.now();
      this.last = this.elapsed(now);
      this.rejected = false;
      // Older bookmarks could contain a scored Space for a paragraph break.
      do {
        if (this.marks.pop()) {
          this.correct--;
          this.deleted.push(this.last);
        }
      } while (
        this.marks.length &&
        !this.prefs.enter &&
        this.chars[this.position] === "\n"
      );
      while (this.position < this.starts[this.paragraph]) this.paragraph--;
      return true;
    }
    if (
      this.end ||
      (Array.from(key).length !== 1 && key !== "Enter" && key !== "Tab")
    )
      return;
    if (key === "Tab") {
      if (this.expected !== "\t") return;
      key = "\t";
    }
    if (key === "Enter" && this.chars[this.position] !== "\n") return;
    this.active ??= now;
    this.lastPractised = Date.now();
    const ms = this.elapsed(now);
    const ok =
      key === this.expected ||
      (!this.prefs.capitals && key.toLowerCase() === this.expected);
    const target = this.expected === "Enter" ? "\n" : this.expected;
    this.events.push({
      key: /^[A-Z]$/.test(target) ? target.toLowerCase() : target,
      ok,
      ms,
      delay: this.last === null ? null : ms - this.last,
    });
    this.last = ms;
    if (ok) this.correct++;
    else this.errors++;
    this.rejected = !ok && (this.prefs.stop || this.expected === "Enter");
    if (!this.rejected) {
      this.marks.push(ok);
      this.advanceParagraph();
    }
    return ok;
  }
  info(): PageInfo {
    const completed = (pos: number) => {
      const fragment = this.chars.slice(0, pos).join("");
      return (
        words(fragment) -
        (pos < this.chars.length &&
        /\S$/.test(fragment) &&
        /\S/.test(this.chars[pos])
          ? 1
          : 0)
      );
    };
    const count = completed(this.position);
    const { title, category, difficulty } = this.passage;
    return {
      title,
      category,
      difficulty,
      total: this.total,
      completed: count,
      typed: count - completed(this.startAt),
      percent: this.percent,
      paragraphs: this.paragraph + Number(this.end),
      finished: this.end,
    };
  }
  next(p: Passage, now: number) {
    if (!this.end || this.limit !== "Unlimited" || this.finished)
      throw Error("Finish this passage first");
    const next = new PageSession(p, this.prefs, this.limit);
    Object.assign(next, {
      id: this.id,
      previous: [...this.previous, this.info()],
      events: this.events,
      deleted: this.deleted,
      errors: this.errors,
      correct: this.correct,
      accumulated: this.elapsed(now),
      last: this.last,
      paused: true,
    });
    next.resume(now);
    return next;
  }
  complete(now: number): Result | undefined {
    if (this.finished || !this.events.length) return;
    this.pause(now);
    this.finished = true;
    const { elapsed, wpm, accuracy } = this.stats(now);
    return {
      ...report(
        this.events,
        elapsed,
        wpm,
        accuracy,
        "Pages · " +
          (typeof this.limit === "number" ? this.limit + " sec" : this.limit),
      ),
      drill:
        this.passage.category === "Custom Text" || this.previous.length
          ? undefined
          : [
              this.passage.id,
              this.startAt,
              ...changesTarget.map((k) => this.prefs[k]),
              this.prefs.stop,
              this.prefs.backspace,
            ].join("-"),
      rhythm: collectRhythm(this.events, this.deleted, elapsed),
      pages: [...this.previous, this.info()],
    };
  }
  snapshot(now: number) {
    return {
      id: this.id,
      passage: this.passage.id,
      limit: this.limit,
      prefs: this.prefs,
      events: this.events.slice(),
      deleted: this.deleted.slice(),
      marks: this.marks.slice(),
      previous: this.previous,
      correct: this.correct,
      errors: this.errors,
      startAt: this.startAt,
      paragraph: this.paragraph,
      last: this.last,
      elapsed: this.elapsed(now),
      lastPractised: this.lastPractised,
      updated: Date.now(),
    };
  }
  static restore(p: Passage, s: Snapshot) {
    const a = new PageSession(p, settings(s.prefs), s.limit, s.startAt);
    if (
      !Array.isArray(s.deleted) ||
      !Array.isArray(s.previous) ||
      typeof s.id !== "string" ||
      !Number.isSafeInteger(s.startAt) ||
      s.startAt < 0 ||
      !Number.isSafeInteger(s.paragraph) ||
      s.paragraph < 0 ||
      s.paragraph >= a.starts.length ||
      s.passage !== p.id ||
      !a.total ||
      !Array.isArray(s.events) ||
      !Array.isArray(s.marks) ||
      s.startAt + s.marks.length > a.chars.length ||
      !Number.isFinite(s.elapsed)
    )
      throw Error("Invalid bookmark");
    Object.assign(a, {
      startAt: s.marks.length ? s.startAt : a.startAt,
      id: s.id,
      events: s.events.slice(),
      marks: s.marks.slice(),
      previous: s.previous,
      deleted: s.deleted.slice(),
      correct: s.correct,
      errors: s.errors,
      paragraph: s.paragraph,
      last: s.last,
      accumulated: s.elapsed,
      // A continuation bookmark has an offset but no running session.
      paused: s.events.length > 0,
      lastPractised: s.lastPractised ?? s.updated,
    });
    // Legacy bookmarks may be waiting for a Space at a line break.
    a.advanceParagraph();
    return a;
  }
}
export type Snapshot = ReturnType<PageSession["snapshot"]>;
