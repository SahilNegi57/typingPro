// @vitest-environment jsdom
import { act } from "react";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let root: Root;
vi.mock("react-dom/client", async (importOriginal) => {
  const dom = await importOriginal<typeof import("react-dom/client")>();
  return { createRoot: (el: HTMLElement) => (root = dom.createRoot(el)) };
});

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", async () => new Response());
  vi.stubGlobal("scrollTo", vi.fn());
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  vi.spyOn(performance, "now").mockReturnValue(1000);
  localStorage.clear();
  document.body.innerHTML = '<div id="root"></div>';
  await act(async () => {
    await import("../src/main");
  });
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const text = () => document.querySelector(".copy")!.textContent!;
function button(name: string) {
  const b = [...document.querySelectorAll("button")].find(
    el => el.textContent!.trim() === name || el.getAttribute("aria-label") === name,
  );
  if (!b) throw new Error("Missing button " + name);
  return b;
}
function click(name: string) {
  act(() => button(name).click());
}
function type(keys: string[]) {
  for (const key of keys) {
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key })); });
  }
}
function finishTimed(keys: string[]) {
  type(keys);
  vi.mocked(performance.now).mockReturnValue(61000);
  act(() => { vi.advanceTimersByTime(80); });
  expect(document.querySelector(".report")).toBeTruthy();
}

it("keeps the active keys after Clear, Escape and Restart and rejects empty results", () => {
  click("Keys");
  click("Start · 7 selected");
  const original = text();
  click("Keys 25");
  click("Clear");
  expect(button("Start · 0 selected").disabled).toBe(true);
  type(["Escape"]);
  expect(text()).toBe(original);
  click("Restart");
  const restarted = text();
  type(Array(24).fill(" "));
  for (const key of ["reports", "history", "days"]) {
    expect(localStorage.getItem("tp:" + key)).toBeNull();
  }
  expect(document.querySelector(".report")).toBeNull();
  expect(new Set(restarted.replaceAll(" ", ""))).toEqual(new Set("asdfjkl"));
});

it("cancels a non-empty edit when the backdrop closes", () => {
  click("Keys");
  click("Clear");
  act(() => document.querySelector<HTMLButtonElement>("aside .row button")!.click());
  click("Start · 1 selected");
  click("Keys 25");
  act(() => document.querySelector<HTMLButtonElement>("aside .row button:nth-child(2)")!.click());
  act(() => document.querySelector("aside")!.click());
  click("Restart");
  expect(text()).toMatch(/^q+( q+){24}$/);
});

it("discards edits on close and reopens with the last applied configuration", () => {
  click("Keys");
  click("Clear");
  act(() => document.querySelector<HTMLButtonElement>("aside article > button")!.click());
  click("Keys");
  expect(button("Start · 7 selected").disabled).toBe(false);
  expect(document.querySelectorAll("aside .row .on")).toHaveLength(7);
});

it("trains all five missed targets evenly from the automatic report", () => {
  // The timed passage begins with 'the la'.
  finishTimed([..."!!! !!"]);
  click("Practise weak keys");
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const key of "thela") expect(text().split(key).length - 1).toBe(20);
    click("Restart");
  }
});

it("trains space-only mistakes with short real words and frequent boundaries", () => {
  finishTimed([..."the!"]);
  click("Practise weak keys");
  for (let i = 0; i < 2; i++) {
    expect(text()).toMatch(/^[a-z]{1,2}( [a-z]{1,2}){24}$/);
    expect(text().split(" ")).toContain("in");
    click("Restart");
  }
});

it("uses the same balanced exercise when training from a historical report", () => {
  finishTimed([..."!!!!!!"]);
  click("New test ↵");
  click("Progress");
  act(() => document.querySelector<HTMLButtonElement>("aside button:last-child")!.click());
  click("Practise weak keys");
  click("Start · 5 selected");
  for (const key of "thela") expect(text().split(key).length - 1).toBe(20);
});

it("records a completed valid custom exercise and keeps the selection on Enter", () => {
  click("Keys");
  click("Start · 7 selected");
  const original = text();
  type([...original.slice(0, -1)]);
  vi.mocked(performance.now).mockReturnValue(61000);
  type([original.at(-1)!]);
  const [report] = JSON.parse(localStorage.getItem("tp:reports")!);
  expect(report).toMatchObject({
    mode: "Keys · 25",
    wpm: Math.round(original.length / 5),
    hits: original.length,
    accuracy: 100,
    weak: [],
  });
  type(["Enter"]);
  expect(new Set(text().replaceAll(" ", ""))).toEqual(new Set("asdfjkl"));
});

it("preserves scoring, target attribution and the daily record for a valid test", () => {
  finishTimed(["t", "x", "Backspace", "h"]);
  const [report] = JSON.parse(localStorage.getItem("tp:reports")!);
  expect(report).toMatchObject({ hits: 3, errors: 1, accuracy: 67, weak: ["h"] });
  expect(JSON.parse(localStorage.getItem("tp:days")!)).toHaveLength(1);
});
