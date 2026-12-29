// @vitest-environment jsdom
import { act } from "react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

beforeAll(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", async () => new Response());
  vi.stubGlobal("scrollTo", () => {});
  document.body.innerHTML = '<div id="root"></div>';
  await act(async () => {
    await import("../src/main");
  });
});
afterEach(() => {
  for (const el of drops()) el.dispatchEvent(new Event("animationcancel"));
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => vi.unstubAllGlobals());

const caret = () => document.querySelector<HTMLElement>(".training .copy .caret")!;
const drops = () => [...document.querySelectorAll("body > .falling-letter")];
async function press(key: string, left: number, repeat = false) {
  const rect = vi.spyOn(caret(), "getBoundingClientRect").mockReturnValue(
    new DOMRect(left, 80, 16, 32),
  );
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, repeat, bubbles: true }));
  });
  return rect.mock.calls.length;
}

it("scores held keys immediately while sampling only the falling decoration", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const now = performance.now();
  const clock = vi.spyOn(performance, "now").mockReturnValue(now);
  for (let i = 0; i < 24; i++) {
    const slot = caret();
    const reads = await press("9", i * 16, i > 0);
    expect(reads).toBe(i === 0 ? 1 : 0);
    expect(slot.classList.contains("wrong")).toBe(true);
    expect(caret()).toBe(slot.nextElementSibling);
    if (i > 0) expect(caret().querySelector(".stepping")).toBeNull();
  }
  expect(document.querySelector(".error-count b")?.textContent).toBe("24");
  expect(drops()).toHaveLength(1);
  drops()[0].dispatchEvent(new Event("animationcancel"));
  expect(drops()).toHaveLength(0);
  clock.mockRestore();
  const slot = caret();
  await press("Backspace", 0);
  await press("Backspace", 0, true);
  expect(caret()).toBe(slot.previousElementSibling?.previousElementSibling);
  expect(document.querySelector(".error-count b")?.textContent).toBe("24");
});

it("bounds overlapping effects even when animation events arrive late", async () => {
  const { dropLetter } = await import("../src/practice");
  const start = performance.now();
  const clock = vi.spyOn(performance, "now");
  const slot = caret();
  const rect = vi.spyOn(slot, "getBoundingClientRect").mockReturnValue(
    new DOMRect(16, 80, 16, 32),
  );
  rect.mockClear();
  for (let i = 0; i < 50; i++) {
    clock.mockReturnValue(start + i * 100);
    dropLetter(slot, "9");
  }
  expect(drops()).toHaveLength(8);
  expect(rect).toHaveBeenCalledTimes(8);
  for (const el of drops()) el.dispatchEvent(new Event("animationend"));
  clock.mockRestore();
  expect(drops()).toHaveLength(0);
});

it("drops each incorrect Practice key from its own slot and respects reduced motion", async () => {
  await press(caret().textContent!, 0);
  expect(drops()).toHaveLength(0);
  const first = caret();
  const expected = first.textContent;
  const wrongKey = () => caret().textContent === "x" ? "y" : "x";
  const a = wrongKey();
  await press(a, 16);
  const b = wrongKey();
  await press(b, 32);
  expect(first.textContent).toBe(expected);
  expect(first.classList.contains("wrong")).toBe(true);
  expect(drops().map((el) => [el.textContent, (el as HTMLElement).style.left]))
    .toEqual([[a, "16px"], [b, "32px"]]);
  for (const el of drops()) el.dispatchEvent(new Event("animationend"));
  expect(drops()).toHaveLength(0);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  await press(wrongKey(), 48);
  expect(drops()).toHaveLength(0);
});
