import { passage, timeBlock, type KeyDrill } from "./practice";
import type { Hit } from "./Report";
import { collectRhythm, speed } from "./results/metrics";

// A null duration is unlimited. Counted exercises never have a duration.
type Timing = { seconds: number | null };
export type Exercise =
  | ({ mode: "Time" } & Timing)
  | { mode: "Words"; count: number }
  | ({ mode: "Keys"; drill: KeyDrill } & ({ count: number } | Timing));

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

// Keep generated blocks for exact restart and backtracking. Only inspect the
// current block and its neighbours while typing, regardless of session length.
export class Session {
  readonly events: Hit[] = [];
  private readonly removedCorrect: number[] = [];
  readonly blocks: string[];
  private readonly durationMs: number | null;
  private block = 0;
  private position = 0;
  private typed: string[] = [];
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
    this.durationMs =
      "seconds" in config && config.seconds !== null
        ? config.seconds * 1000
        : null;
    this.blocks =
      restart && previous
        ? previous.blocks.slice()
        : [generate(config, previous?.blocks[0])];
    if ("seconds" in config && this.blocks.length === 1) this.extend();
  }

  private extend() {
    this.blocks.push(generate(this.config, this.blocks.at(-1)));
  }

  view(): PassageView {
    const current = this.blocks[this.block];
    const prefix = this.block
      ? this.blocks[this.block - 1].slice(-160) + " "
      : "";
    const suffix = this.blocks[this.block + 1];
    const context = prefix + current + (suffix ? " " + suffix : "");
    const cursor = prefix.length + this.position;
    const cut =
      cursor < 300
        ? 0
        : context.lastIndexOf(" ", Math.floor(cursor / 300) * 300 - 150) + 1;
    const offset = this.typed.length - cursor + cut;
    return {
      text: context.slice(cut, cursor + 240),
      typed: this.typed.slice(offset).join(""),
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
          (!this.typed.length || this.typed.at(-1) === " ")
        )
          this.groups--;
      }
      return true;
    }
    if (key.length !== 1) return;
    const target = this.expected();
    const ok = key === target;
    this.events.push({
      key: target,
      ok,
      delay: this.start === null ? null : now - this.last,
      ms: this.elapsed(now),
    });
    this.last = now;
    this.start ??= now;
    if (key !== " " && (!this.typed.length || this.typed.at(-1) === " "))
      this.groups++;
    this.typed.push(key);
    if (ok) this.correct++;
    else this.errors++;

    this.position++;
    const length = this.blocks[this.block].length;
    if ("count" in this.config) {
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
