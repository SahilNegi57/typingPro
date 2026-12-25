import { standard } from "../src/training/model";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

let Session: typeof import("../src/session").Session;
beforeAll(async () => {
  vi.stubGlobal("fetch", async () => new Response());
  ({ Session } = await import("../src/session"));
});
afterAll(() => vi.unstubAllGlobals());

const drill = {
  keys: "abcdefghijklmnopqrstuvwxyz",
  strategy: "custom",
} as const;
function verify(block: string, keys: string) {
  expect(block).toMatch(/^[a-z]+( [a-z]+)*$/);
  expect(new Set(block.replaceAll(" ", ""))).toEqual(new Set(keys));
}

it.each([10, 25, 50, 100, 250])(
  "covers the exact selected alphabet in %i groups",
  (count) => {
    for (const keys of ["j", "qzx", "asdfjkl", drill.keys]) {
      const session = new Session({
        mode: "Keys",
        count,
        drill: { ...drill, keys },
      });
      const [block] = session.blocks;
      verify(block, keys);
      expect(block.split(" ")).toHaveLength(count);
      for (const key of block) session.press(key, 1);
      expect(session.done).toBe(true);
    }
  },
);

it.each([30, 60, 180, 300, 75, 3600, null])(
  "covers every selection in each continuous block at %s seconds",
  (seconds) => {
    for (const keys of ["j", "xzq", "asdfjkl", drill.keys]) {
      const session = new Session({
        mode: "Keys",
        seconds,
        drill: { ...drill, keys },
      });
      for (let i = 0; i < 3; i++) {
        const block = session.blocks[i];
        verify(block, keys);
        for (const key of block + " ") expect(session.press(key, 0)).toBe(true);
      }
      expect(session.done).toBe(false);
      expect(session.expired(3600000)).toBe(seconds !== null);
      expect(session.blocks.length).toBeGreaterThan(3);
    }
  },
);

it("keeps the render window bounded, scores across blocks and replays the exact stream", () => {
  const config = { mode: "Time", seconds: null } as const;
  const session = new Session(config);
  let now = 0;
  let maxLength = 0;
  for (let i = 0; i < 100; i++) {
    for (const key of session.blocks[i] + " ") {
      const view = session.view();
      if (view.text[view.typed.length] !== key)
        throw new Error("Incorrect caret at " + now);
      maxLength = Math.max(maxLength, view.text.length);
      session.press(key, now++);
    }
  }
  expect(maxLength).toBeLessThan(720);
  expect(session.done).toBe(false);
  expect(session.stats(now)).toMatchObject({
    hits: now,
    accuracy: 100,
    speed: 12000,
  });
  session.press("Backspace", now);
  session.press("Backspace", now);
  expect(session.press(session.blocks[99].at(-1)!, now)).toBe(true);
  expect(session.press(" ", now)).toBe(true);
  expect(session.stats(now).speed).toBe(12000);
  const replay = new Session(config, session, true);
  expect(replay.blocks).toEqual(session.blocks);
  expect(replay.events).toHaveLength(0);
  expect(replay.view().typed).toBe("");
});

it("avoids identical refreshes even with repeated random draws when alternatives exist", () => {
  const random = vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    for (const config of [
      { mode: "Words", count: 25 },
      { mode: "Keys", count: 10, drill },
      {
        mode: "Keys",
        count: 10,
        drill,
        setup: { ...standard, content: "Selected Keys" },
      },
      { mode: "Time", seconds: 60 },
    ] as const) {
      const first = new Session(config);
      const next = new Session(config, first);
      expect(next.blocks[0]).not.toBe(first.blocks[0]);
    }
  } finally {
    random.mockRestore();
  }
});

it("keeps line and column through stream cuts, block boundaries, resize and undo", async () => {
  const { lineIndex, wrap } = await import("../src/Passage");
  const s = new Session({ mode: "Time", seconds: null });
  const widths = [16, 60, 67, 88];
  const indexes = widths.map((width) => lineIndex(s, width));
  const cols = (text: string, start: number, width: number, at: number) => {
    const rows = wrap(text, start, width);
    return at - rows.filter((n) => n <= at).at(-1)!;
  };
  let cursor = 0;
  function check() {
    const view = s.view();
    const all = s.blocks.join(" ");
    widths.forEach((width, i) => {
      const start = indexes[i](view.offset);
      expect(cols(view.text, start, width, view.typed.length)).toBe(
        cols(all, 0, width, cursor),
      );
    });
  }
  for (; cursor < 1200; cursor++) {
    check();
    const view = s.view();
    s.press(view.text[view.typed.length], cursor);
  }
  indexes[1] = lineIndex(s, widths[1]);
  for (; cursor > 0; cursor--) {
    check();
    s.press("Backspace", 2500 - cursor);
  }
  check();
});
