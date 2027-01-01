import { passage, timeBlock, type KeyDrill } from "./engine/drills";
import type { Hit } from "./Report";
import { collectRhythm, speed } from "./results/metrics";
import { DrawHistory } from "./training/history";
import { generator, quoteSource } from "./training/generate";
import { rounds, standard, type Setup } from "./training/model";

// A null duration is unlimited. Counted exercises never have a duration.
type Timing = { seconds: number | null };
export type Exercise = { setup?: Setup; one?: boolean } & (
  | ({ mode: "Time" } & Timing)
  | { mode: "Words"; count: number }
  | ({ mode: "Keys"; drill: KeyDrill } & ({ count: number } | Timing))
);

export function clock(seconds: number) {
  const padded = (n: number) => String(n).padStart(2, "0");
  return padded(Math.floor(seconds / 60)) + ":" + padded(seconds % 60);
}

export function duration(n: number | null) {
  if (n === null) return "Unlimited";
  if (n < 60) return n + " sec";
  return n % 60 ? clock(n) : n / 60 + " min";
}

export function limitLabel(config: Exercise) {
  if (config.one) return "One round";
  return "count" in config ? String(config.count) : duration(config.seconds);
}

function generate(config: Exercise, previous?: string) {
  if (config.mode === "Time") return timeBlock(previous);
  const count = "count" in config ? config.count : 50;
  const drill = config.mode === "Keys" ? config.drill : undefined;
  const next = passage(config.mode, count, drill?.keys ?? "", drill?.strategy);
  if (next !== previous) return next;

  // Even a repeated random draw can be reordered without changing coverage.
  const groups = next.split(" ");
  const different = groups.findIndex((word) => word !== groups[0]);
  if (different > 0) {
    [groups[0], groups[different]] = [groups[different], groups[0]];
  } else if (config.mode === "Words") {
    groups[0] = groups[0] === "lake" ? "sky" : "lake";
  }
  return groups.join(" ");
}

export type PassageView = {
  text: string;
  typed: string;
  offset: number;
};

// Older input is needed for arbitrary Backspace. Pack completed pages into
// strings instead of retaining one array slot per character for the session.
const pageSize = 512;
class TypedHistory {
  private readonly pages: string[] = [];
  private active: string[] = [];

  get length() { return this.pages.length * pageSize + this.active.length; }
  get last() { return this.active.at(-1) ?? this.pages.at(-1)?.at(-1); }

  push(key: string) {
    if (this.active.length === pageSize) {
      this.pages.push(this.active.join(""));
      this.active.length = 0;
    }
    this.active.push(key);
  }

  pop() {
    if (!this.active.length) this.active = this.pages.pop()?.split("") ?? [];
    return this.active.pop();
  }

  from(offset: number) {
    const local = offset - this.pages.length * pageSize;
    if (local >= 0) return this.active.slice(local).join("");
    const start = Math.floor(offset / pageSize);
    return this.pages.slice(start).join("").slice(offset % pageSize) + this.active.join("");
  }
}

// Keep generated blocks for exact restart and backtracking. Only inspect the
// current block and its neighbours while typing, regardless of session length.
export class Session {
  readonly covered = new Set<string>();
  readonly missed = new Set<string>();
  readonly capitals = { total: 0, bad: 0 };
  readonly setup: Setup;
  private readonly draws: DrawHistory;
  private readonly stream: (count: number) => string;
  private readonly roundLimit: number;
  get round() {
    return this.block + 1;
  }
  get source() {
    return quoteSource.get(this.blocks[this.block]);
  }
  get betweenRounds() {
    return (
      rounds(this.setup.content) &&
      !this.done &&
      this.position === this.blocks[this.block].length
    );
  }
  readonly events: Hit[] = [];
  private readonly removedCorrect: number[] = [];
  readonly blocks: string[];
  private readonly durationMs: number | null;
  private block = 0;
  private position = 0;
  private readonly typed = new TypedHistory();
  private last = 0;
  private correct = 0;
  private errors = 0;
  private groups = 0;
  private start: number | null = null;
  private pausedAt: number | null = null;
  done = false;

  constructor(
    readonly config: Exercise,
    previous?: Session,
    restart = false,
  ) {
    this.setup = config.setup ?? {
      ...standard,
      content: config.mode === "Keys" ? "Selected Keys" : "Common Words",
    };
    this.roundLimit =
      "seconds" in config
        ? Infinity
        : rounds(this.setup.content)
          ? config.count
          : 1;
    const continuing = previous && previous.setup.content === this.setup.content &&
      previous.setup.difficulty === this.setup.difficulty;
    this.draws = new DrawHistory(continuing ? previous.draws : undefined);
    this.stream = generator(
      this.setup,
      config.mode === "Keys" ? config.drill : undefined,
      Math.random,
      restart ? "" : previous?.blocks[0]?.slice(0, 200),
      this.draws,
    );
    this.durationMs =
      "seconds" in config && config.seconds !== null
        ? config.seconds * 1000
        : null;
    this.blocks =
      restart && previous
        ? previous.blocks.slice()
        : [this.generate(previous?.blocks[0])];
    if (restart && previous && this.setup.content === "Pangrams" && this.setup.pangram >= 0)
      for (const _ of this.blocks) this.stream(1);
    if (this.blocks.length === 1 && this.roundLimit > 1) this.extend();
  }

  private generate(previous?: string) {
    if (!this.config.setup && this.config.mode !== "Keys")
      return generate(this.config, previous);
    const count = this.config.one
      ? 10
      : "count" in this.config
        ? this.config.count
        : 50;
    return this.stream(count);
  }
  private extend() {
    if (this.blocks.length < this.roundLimit)
      this.blocks.push(this.generate(this.blocks.at(-1)));
  }

  view(): PassageView {
    const current = this.blocks[this.block];
    // Keep attribution and the visible prompt in sync across round boundaries.
    const prompt = rounds(this.setup.content);
    const prefix =
      this.block && !prompt
        ? this.blocks[this.block - 1].slice(-160) + " "
        : "";
    const suffix = this.blocks[this.block + 1];
    const context =
      prefix + current + (suffix ? (prompt ? " " : " " + suffix) : "");
    const cursor = prefix.length + this.position;
    const cut =
      cursor < 300
        ? 0
        : context.lastIndexOf(" ", Math.floor(cursor / 300) * 300 - 150) + 1;
    const offset = this.typed.length - cursor + cut;
    return {
      text: context.slice(cut, cursor + 240),
      typed: this.typed.from(offset),
      offset,
    };
  }

  stats(now: number) {
    const elapsed = this.elapsed(now);
    const hits = this.events.length;
    return {
      elapsed,
      hits,
      errors: this.errors,
      groups: this.groups,
      speed: speed(this.correct, elapsed),
      accuracy: hits ? Math.round((100 * (hits - this.errors)) / hits) : 100,
    };
  }

  rhythm(now: number) {
    return collectRhythm(this.events, this.removedCorrect, this.elapsed(now));
  }

  private elapsed(now: number) {
    const ms = this.start === null ? 0 : (this.pausedAt ?? now) - this.start;
    return this.durationMs === null ? ms : Math.min(this.durationMs, ms);
  }

  pause(now: number) {
    if (this.start !== null && !this.done) this.pausedAt ??= now;
  }

  resume(now: number) {
    if (this.pausedAt === null || this.start === null) return;
    const pause = now - this.pausedAt;
    this.start += pause;
    this.last += pause;
    this.pausedAt = null;
  }

  expired(now: number) {
    return this.durationMs !== null && this.elapsed(now) >= this.durationMs;
  }

  private expected() {
    return this.blocks[this.block][this.position] ?? " ";
  }

  type(key: string, now: number) {
    if (
      this.done ||
      this.expired(now) ||
      (key === "Backspace" ? !this.typed.length : key.length !== 1)
    )
      return;
    this.resume(now);
    return this.press(key, now);
  }

  press(key: string, now: number) {
    if (this.done || this.pausedAt !== null || this.expired(now)) return;
    if (key === "Backspace") {
      this.last = now;
      if (this.typed.length) {
        if (this.position === 0)
          this.position = this.blocks[--this.block].length;
        else this.position--;
        const removed = this.typed.pop();
        if (removed === this.expected()) {
          this.correct--;
          this.removedCorrect.push(this.elapsed(now));
        }
        if (
          removed !== " " &&
          (!this.typed.length || this.typed.last === " ")
        )
          this.groups--;
      }
      return true;
    }
    if (key.length !== 1) return;
    const target = this.expected();
    const ok = key === target;
    if (/^[a-z]$/i.test(target)) {
      (ok ? this.covered : this.missed).add(target.toLowerCase());
      if (/[A-Z]/.test(target)) {
        this.capitals.total++;
        if (!ok) this.capitals.bad++;
      }
    }
    this.events.push({
      key: target.toLowerCase(),
      ok,
      delay: this.start === null ? null : now - this.last,
      ms: this.elapsed(now),
    });
    this.last = now;
    this.start ??= now;
    if (!ok && this.setup.strict) {
      this.errors++;
      return false;
    }
    if (key !== " " && (!this.typed.length || this.typed.last === " "))
      this.groups++;
    this.typed.push(key);
    if (ok) this.correct++;
    else this.errors++;

    this.position++;
    const length = this.blocks[this.block].length;
    if (this.round === this.roundLimit) {
      this.done = this.position === length;
    } else if (this.position > length) {
      // The inter-block space is a normal scored character.
      this.position = 0;
      this.block++;
      if (this.block === this.blocks.length - 1) this.extend();
    }
    return ok;
  }
}
