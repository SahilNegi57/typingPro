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
    (el) =>
      el.textContent!.trim() === name || el.getAttribute("aria-label") === name,
  );
  if (!b) throw new Error("Missing button " + name);
  return b;
}
function click(name: string) {
  act(() => button(name).click());
}
function type(keys: string[]) {
  for (const key of keys) {
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key }));
    });
  }
}
function finishTimed(keys: string[]) {
  type(keys);
  vi.mocked(performance.now).mockReturnValue(61000);
  act(() => {
    vi.advanceTimersByTime(80);
  });
  expect(document.querySelector(".report")).toBeTruthy();
}

it("keeps the active keys after Clear, Escape and Restart and rejects empty results", () => {
  click("Keys");
  click("Start · 7 selected");
  const original = text();
  click("Keys 25");
  click("Clear All");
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
  click("Clear All");
  act(() =>
    document.querySelector<HTMLButtonElement>("aside .row button")!.click(),
  );
  click("Start · 1 selected");
  click("Keys 25");
  act(() =>
    document
      .querySelector<HTMLButtonElement>("aside .row button:nth-child(2)")!
      .click(),
  );
  act(() => document.querySelector("aside")!.click());
  click("Restart");
  expect(text()).toMatch(/^q+( q+){24}$/);
});

it("discards edits on close and reopens with the last applied configuration", () => {
  click("Keys");
  click("Clear All");
  act(() =>
    document
      .querySelector<HTMLButtonElement>("aside article > button")!
      .click(),
  );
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
  act(() =>
    document
      .querySelector<HTMLButtonElement>("aside button:last-child")!
      .click(),
  );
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
  expect(report).toMatchObject({
    hits: 3,
    errors: 1,
    accuracy: 67,
    weak: ["h"],
  });
  expect(JSON.parse(localStorage.getItem("tp:days")!)).toHaveLength(1);
});

function keyEvent(kind: "keydown" | "keyup", key: string, code: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent(kind, { key, code }));
  });
}
const cap = (key: string) =>
  document.querySelector('.board [aria-label="' + key + '"]')!;
const cursor = () =>
  document.querySelectorAll(".copy .right, .copy .wrong").length;
const metrics = () => document.querySelector(".metrics")!.textContent!;
const reports = () => JSON.parse(localStorage.getItem("tp:reports") ?? "[]");

it("tracks physical keydown, separate releases and blur with simultaneous right and wrong presses", () => {
  expect(document.querySelector(".board .expected")).toBeNull();
  keyEvent("keydown", "t", "KeyT");
  keyEvent("keydown", "a", "KeyQ");
  expect(cap("t").matches(".pressed.correct")).toBe(true);
  expect(cap("q").matches(".pressed.incorrect")).toBe(true);
  expect(cap("h").matches(".pressed")).toBe(false);
  keyEvent("keyup", "t", "KeyT");
  expect(cap("t").matches(".pressed")).toBe(false);
  expect(cap("q").matches(".pressed")).toBe(true);
  act(() => {
    window.dispatchEvent(new Event("blur"));
  });
  expect(document.querySelector(".pressed")).toBeNull();
  type(["Backspace", "h", "e", " "]);
  expect(cap("Backspace").matches(".pressed")).toBe(true);
  expect(cap("Space").matches(".pressed.correct")).toBe(true);
  keyEvent("keyup", " ", "Space");
  keyEvent("keyup", "Backspace", "Backspace");
  type([" "]);
  expect(cap("Space").matches(".pressed.incorrect")).toBe(true);
  expect(cap("Backspace").matches(".pressed")).toBe(false);
});

it("updates Learning and Both feedback without resetting the session", () => {
  click("Layout");
  click("Learning");
  click("Close");
  expect(cap("t").matches(".expected")).toBe(true);
  type(["x"]);
  expect(cap("h").matches(".expected")).toBe(true);
  expect(document.querySelector(".pressed")).toBeNull();
  click("Layout");
  click("Both");
  click("Close");
  type(["h"]);
  expect(cap("h").matches(".pressed.correct")).toBe(true);
  expect(cap("e").matches(".expected")).toBe(true);
  expect(cursor()).toBe(2);
  expect(metrics()).toContain("50%");
  expect(JSON.parse(localStorage.getItem("tp:settings")!).feedback).toBe(
    "Both",
  );
});

it("expands the passage and keeps input working when the keyboard is hidden, including on reload", async () => {
  type(["t"]);
  click("Hide keyboard");
  expect(document.querySelector(".copy.expanded")).toBeTruthy();
  expect(document.querySelector(".board")).toBeNull();
  type(["h"]);
  expect(cursor()).toBe(2);
  expect(JSON.parse(localStorage.getItem("tp:settings")!).keyboard).toBe(false);
  act(() => root.unmount());
  vi.resetModules();
  await act(async () => {
    await import("../src/main");
  });
  expect(document.querySelector(".board")).toBeNull();
  click("Show keyboard");
  expect(document.querySelector(".board")).toBeTruthy();
});

it("hides all controls except Exit in Text Only and preserves timing, position and scoring", () => {
  type(["t"]);
  click("Text Only");
  expect(document.querySelector("header, footer, .board, .metrics")).toBeNull();
  expect(document.querySelectorAll("button")).toHaveLength(1);
  type(["x"]);
  vi.mocked(performance.now).mockReturnValue(6000);
  act(() => {
    vi.advanceTimersByTime(80);
  });
  type(["Escape"]);
  expect(cursor()).toBe(2);
  expect(metrics()).toContain("00:55");
  expect(metrics()).toContain("50%");
  click("Text Only");
  click("Exit Text Only");
  expect(cursor()).toBe(2);
  finishTimed(["e"]);
  expect(reports()[0]).toMatchObject({ hits: 3, errors: 1, duration: 60000 });
});

it("selects, clears, resets and edits every preset before starting a custom exercise", () => {
  click("Keys");
  const selected = () =>
    [...document.querySelectorAll("aside .row .on")]
      .map((b) => b.textContent)
      .join("");
  click("Select All");
  expect(button("Start · 26 selected").disabled).toBe(false);
  click("Clear All");
  expect(selected()).toBe("");
  expect(button("Start · 0 selected").disabled).toBe(true);
  click("Random");
  expect(selected().length).toBeGreaterThan(0);
  for (const [preset, keys] of Object.entries({
    Reset: "asdfjkl",
    "Top Row": "qwertyuiop",
    "Bottom Row": "zxcvbnm",
    "Left Hand": "qwertasdfgzxcvb",
    "Right Hand": "yuiophjklnm",
    "Home Row": "asdfghjkl",
  })) {
    click(preset);
    expect(selected()).toBe(keys);
  }
  act(() =>
    document.querySelector<HTMLButtonElement>("aside .row button")!.click(),
  );
  click("10 groups");
  click("Start · 10 selected");
  expect(text().split(" ")).toHaveLength(10);
  expect(new Set(text().replaceAll(" ", ""))).toEqual(new Set("qasdfghjkl"));
});

function setTime(minutes: string, seconds: string) {
  const inputs =
    document.querySelectorAll<HTMLInputElement>(".custom-time input");
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;
  [minutes, seconds].forEach((value, index) => {
    act(() => {
      setter.call(inputs[index], value);
      inputs[index].dispatchEvent(new Event("input", { bubbles: true }));
    });
  });
}

it("rejects invalid custom time, isolates inputs, and stops at the precise deadline", () => {
  click("Time 1 min");
  click("Custom");
  for (const [minutes, seconds] of [
    ["", "2"],
    ["1", ""],
    ["-1", "1"],
    ["0", "-1"],
    ["0", "0"],
    ["x", "0"],
    ["1.5", "0"],
    ["0", "60"],
    ["60", "1"],
    ["61", "0"],
  ]) {
    setTime(minutes, seconds);
    expect(button("Start").disabled).toBe(true);
  }
  setTime("60", "0");
  expect(button("Start").disabled).toBe(false);
  setTime("0", "2");
  act(() => {
    document
      .querySelector("input")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "2", bubbles: true }));
  });
  expect(cursor()).toBe(0);
  click("Start");
  expect(metrics()).toContain("00:02");
  type([text()[0]]);
  vi.mocked(performance.now).mockReturnValue(3001);
  type(["x"]);
  act(() => {
    vi.advanceTimersByTime(80);
  });
  expect(reports()[0]).toMatchObject({
    hits: 1,
    duration: 2000,
    accuracy: 100,
  });
});

it("does not create analytics for empty Unlimited sessions, Backspace or shortcuts", () => {
  click("Time 1 min");
  click("Unlimited");
  type(["Backspace"]);
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "r", ctrlKey: true }),
    );
  });
  expect(button("Finish").disabled).toBe(true);
  click("Finish");
  expect(cursor()).toBe(0);
  for (const key of ["reports", "history", "days"])
    expect(localStorage.getItem("tp:" + key)).toBeNull();
});

it("finishes Unlimited with live stats and the normal results dashboard", () => {
  click("Time 1 min");
  click("Unlimited");
  type([...text().slice(0, 5)]);
  vi.mocked(performance.now).mockReturnValue(6000);
  act(() => {
    vi.advanceTimersByTime(80);
  });
  expect(metrics()).toContain("00:05 elapsed");
  expect(metrics()).toContain("12 WPM");
  expect(metrics()).toContain("100%");
  click("Finish");
  expect(document.querySelector(".report")).toBeTruthy();
  expect(reports()[0]).toMatchObject({
    hits: 5,
    wpm: 12,
    duration: 5000,
    mode: "Unlimited",
  });
});

it.each(["30 sec", "Unlimited"])(
  "uses only the selected keys in %s and preserves the drill on refresh",
  (duration) => {
    click("Keys");
    click("Bottom Row");
    click(duration);
    click("Start · 7 selected");
    const original = text();
    type(["!", "x"]);
    click("Restart");
    expect(text()).toBe(original);
    expect(cursor()).toBe(0);
    expect(metrics()).toContain("100%");
    expect(metrics()).toContain("0 WPM");
    click("Refresh");
    expect(text()).not.toBe(original);
    expect(button("Keys " + duration)).toBeTruthy();
    expect(new Set(text().replaceAll(" ", ""))).toEqual(new Set("zxcvbnm"));
    type([text()[0]]);
    vi.mocked(performance.now).mockReturnValue(32000);
    act(() => {
      vi.advanceTimersByTime(80);
    });
    if (duration === "Unlimited") click("Finish");
    expect(reports()[0]).toMatchObject({ hits: 1, mode: "Keys · " + duration });
  },
);

it("restarts the exact timed passage and refreshes with a different opening", () => {
  const first = text();
  type(["t", "x"]);
  click("Restart");
  expect(text()).toBe(first);
  expect(cursor()).toBe(0);
  click("Refresh");
  expect(text()).not.toBe(first);
});

it("applies custom timing to a key selection and cancels later changes to both", () => {
  click("Keys");
  click("Top Row");
  click("Custom");
  setTime("1", "15");
  click("Start · 10 selected");
  const first = text();
  type([first[0]]);
  click("Keys 01:15");
  click("Bottom Row");
  click("250 groups");
  click("Close");
  expect(cursor()).toBe(1);
  expect(metrics()).toContain("01:15");
  click("Refresh");
  expect(button("Keys 01:15")).toBeTruthy();
  expect(new Set(text().replaceAll(" ", ""))).toEqual(new Set("qwertyuiop"));
  type([text()[0]]);
  vi.mocked(performance.now).mockReturnValue(76000);
  act(() => {
    vi.advanceTimersByTime(80);
  });
  expect(reports()[0]).toMatchObject({
    duration: 75000,
    hits: 1,
    accuracy: 100,
  });
});

it("loads existing settings and older profiles without losing progress or history", async () => {
  act(() => root.unmount());
  const old = {
    keyboard: false,
    volume: 32,
    theme: "Midnight",
    sound: "Silent",
  };
  localStorage.setItem("tp:settings", JSON.stringify(old));
  localStorage.setItem(
    "tp:profiles",
    JSON.stringify([{ name: "Old", p: { ...old, keyboard: true } }]),
  );
  localStorage.setItem("tp:history", JSON.stringify(["Previous score"]));
  vi.resetModules();
  await act(async () => {
    await import("../src/main");
  });
  expect(document.querySelector(".board")).toBeNull();
  type(["t"]);
  click("Profiles");
  click("Old");
  expect(cursor()).toBe(1);
  expect(document.querySelector(".board")).toBeTruthy();
  expect(JSON.parse(localStorage.getItem("tp:settings")!)).toMatchObject({
    ...old,
    keyboard: true,
    feedback: "Reactive",
  });
  click("Progress");
  expect(document.querySelector("aside")!.textContent).toContain(
    "Previous score",
  );
});

it("scores a batch of keydowns without dropping input and exits Text Only on timeout", () => {
  click("Text Only");
  act(() => {
    for (const key of "the lake")
      window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  });
  expect(cursor()).toBe(8);
  vi.mocked(performance.now).mockReturnValue(61000);
  act(() => {
    vi.advanceTimersByTime(80);
  });
  expect(document.querySelector(".report")).toBeTruthy();
  expect(document.querySelector("footer")).toBeTruthy();
  expect(reports()[0]).toMatchObject({ hits: 8, errors: 0, duration: 60000 });
});
