// @vitest-environment jsdom
import { act } from "react";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let root: Root;
vi.mock("react-dom/client", async (importOriginal) => {
  const dom = await importOriginal<typeof import("react-dom/client")>();
  return { createRoot: (el: HTMLElement) => (root = dom.createRoot(el)) };
});

// Scoring and missed-key assertions use "The lake" as a fixed typing target.
// The production landing shuffles all scenes. Exercise that separately below.
async function mountLakeFixture() {
  const random = vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await act(async () => { await import("../src/main"); });
  } finally {
    random.mockRestore();
  }
}

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", async () => new Response());
  vi.stubGlobal("scrollTo", vi.fn());
  vi.useFakeTimers({
    toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"],
  });
  vi.spyOn(performance, "now").mockReturnValue(1000);
  localStorage.clear();
  sessionStorage.clear();
  document.body.innerHTML = '<div id="root"></div>';
  await mountLakeFixture();
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const text = () => document.querySelector(".copy")!.textContent!;
function button(name: string) {
  const b = [
    ...document.querySelectorAll<HTMLButtonElement>(
      document.querySelector("aside .setup-panel,aside .preferences-panel")
        ? "aside button"
        : "button",
    ),
  ].find(
    (el) =>
      el.textContent!.trim() === name || el.getAttribute("aria-label") === name,
  );
  if (!b) throw new Error("Missing button " + name);
  return b;
}
function click(name: string) {
  act(() => button(name).click());
}
function toggleKeyboard() {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", code: "KeyK", altKey: true }),
    );
  });
}
function preference(title: string) {
  const label = [...document.querySelectorAll("aside label")].find((l) =>
    l.textContent?.includes(title),
  )!;
  return label.querySelector("input")!;
}
function openKeys() {
  click("Keys");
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
  openKeys();
  click("Reset");
  click("Key Drills");
  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "7 of 26 letters selected",
  );
  click("Apply");
  click("Duration");
  click("25 groups");
  const original = text();
  openKeys();
  click("Clear All");
  expect(button("Apply").disabled).toBe(true);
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
  openKeys();
  click("Clear All");
  act(() =>
    document.querySelector<HTMLButtonElement>("aside .row button")!.click(),
  );
  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "1 of 26 letters selected",
  );
  click("Key Drills");
  click("Apply");
  click("Duration");
  click("25 groups");
  openKeys();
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
  openKeys();
  click("Clear All");
  act(() =>
    document
      .querySelector<HTMLButtonElement>("aside article [aria-label=Close]")!
      .click(),
  );
  openKeys();
  expect(button("Apply").disabled).toBe(false);
  expect(document.querySelectorAll("aside .row .on")).toHaveLength(26);
});

it("trains all five missed targets evenly from the automatic report", () => {
  // The timed passage begins with 'The la'.
  finishTimed([..."!!! !!"]);
  click("Practise Missed Keys");
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const key of "thela") expect(text().split(key).length - 1).toBe(20);
    click("Restart");
  }
});

it("trains space-only mistakes with short real words and frequent boundaries", () => {
  finishTimed([..."The!"]);
  click("Practise Missed Keys");
  for (let i = 0; i < 2; i++) {
    expect(text()).toMatch(/^[a-z]{1,2}( [a-z]{1,2}){24}$/);
    expect(text().split(" ")).toContain("in");
    click("Restart");
  }
});

it("uses the same balanced exercise when training from a historical report", () => {
  finishTimed([..."!!!!!!"]);
  click("New Test");
  click("Progress");
  act(() =>
    document
      .querySelector<HTMLButtonElement>("aside button:last-child")!
      .click(),
  );
  click("Practise Missed Keys");
  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "5 of 26 letters selected",
  );
  click("Apply");
  for (const key of "thela") expect(text().split(key).length - 1).toBe(20);
});

it("records a completed valid custom exercise and keeps the selection on Enter", () => {
  openKeys();
  click("Reset");
  click("Key Drills");
  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "7 of 26 letters selected",
  );
  click("Apply");
  click("Duration");
  click("25 groups");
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
  finishTimed(["T", "x", "Backspace", "h"]);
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
const liveErrors = () =>
  Number(document.querySelector(".metrics .error-count b")!.textContent);

it("counts character errors immediately and keeps them after Backspace and corrections", () => {
  const counter = document.querySelector(".metrics .error-count")!;
  expect(counter.previousElementSibling?.textContent).toContain("Accuracy");
  expect(counter.textContent).toBe("0 Errors");
  expect(counter.querySelector(".has-errors")).toBeNull();
  type(["Shift", "Enter", "Tab", "ArrowLeft", "Backspace", "T"]);
  expect(liveErrors()).toBe(0);
  keyEvent("keydown", " ", "Space");
  expect(liveErrors()).toBe(1);
  expect(counter.querySelector(".has-errors")).toBeTruthy();
  keyEvent("keyup", " ", "Space");
  type(["Backspace"]);
  expect(liveErrors()).toBe(1);
  type(["h", "e"]);
  expect(liveErrors()).toBe(1);
  type(["x"]); // A letter where a space was expected.
  expect(liveErrors()).toBe(2);
  type(["Backspace", " "]);
  expect(liveErrors()).toBe(2);
  expect(metrics()).toContain("67%");
  expect(document.querySelector('[aria-hidden="true"] .error-count')).toBeTruthy();
  type(["!", "Escape"]);
  const errors = liveErrors();
  expect(errors).toBe(3);
  finishTimed([]);
  expect(reports()[0]).toMatchObject({ errors, hits: 7 });
});

it("resets accumulated errors on restart, refresh and changing drills", () => {
  for (const action of ["Restart", "Generate new exercise"]) {
    type(["!", "!"]);
    expect(liveErrors()).toBe(2);

    click(action);
    expect(liveErrors()).toBe(0);
  }
  type(["!"]);
  vi.spyOn(window, "confirm").mockReturnValue(true);
  click("Duration");

  click("10 words");

  expect(liveErrors()).toBe(0);
  type(["!"]);
  expect(liveErrors()).toBe(1);
  openKeys();

  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "26 of 26 letters selected",
  );
  click("Apply");
  expect(liveErrors()).toBe(0);
  type(["!", "Backspace", ...text().slice(0, -1)]);
  expect(liveErrors()).toBe(1);
  type(["!"]);
  expect(reports()[0].errors).toBe(2);
  click("New Test");
  expect(liveErrors()).toBe(0);
});

it.each(["Time", "Keys"])(
  "matches the final Unlimited %s report after rapid mistakes",
  (mode) => {
    if (mode === "Keys") {
      openKeys();

      expect(document.querySelector(".setup-end small")?.textContent).toContain(
        "26 of 26 letters selected",
      );
      click("Apply");
    }
    click("Duration");
    click("Unlimited");

    act(() => {
      for (let i = 0; i < 10; i++)
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "!" }));
    });
    const errors = liveErrors();
    expect(errors).toBe(10);
    click("Finish");
    expect(reports()[0]).toMatchObject({ errors, hits: 10, accuracy: 0 });
    expect(document.querySelector(".summary")!.textContent).toContain(
      "10 / 10",
    );
  },
);

it("tracks physical keydown, separate releases and blur with simultaneous right and wrong presses", () => {
  toggleKeyboard();
  expect(cap("t").matches(".expected")).toBe(true);
  keyEvent("keydown", "T", "KeyT");
  keyEvent("keydown", "a", "KeyQ");
  expect(cap("t").matches(".pressed.correct")).toBe(true);
  expect(cap("q").matches(".pressed.incorrect")).toBe(true);
  expect(cap("h").matches(".pressed")).toBe(false);
  keyEvent("keyup", "T", "KeyT");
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
  toggleKeyboard();
  click("Settings");
  click("Keyboard");
  click("Learning");
  click("Close");
  expect(cap("t").matches(".expected")).toBe(true);
  type(["x"]);
  expect(cap("h").matches(".expected")).toBe(true);
  expect(document.querySelector(".pressed")).toBeNull();
  click("Settings");
  click("Keyboard");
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

it("retains the passage and keeps input working when the keyboard is hidden, including on reload", async () => {
  toggleKeyboard();
  type(["t"]);
  toggleKeyboard();
  expect(document.querySelector(".copy")).toBeTruthy();
  expect(document.querySelector(".keyboard-slot[inert] .board")).toBeTruthy();
  type(["h"]);
  expect(cursor()).toBe(2);
  expect(JSON.parse(localStorage.getItem("tp:settings")!).keyboard).toBe(false);
  act(() => root.unmount());
  vi.resetModules();
  await mountLakeFixture();
  expect(document.querySelector(".keyboard-slot[inert] .board")).toBeTruthy();
  toggleKeyboard();
  expect(
    document.querySelector(".keyboard-slot:not([inert]) .board"),
  ).toBeTruthy();
});

it("keeps Resume and Finish accessible after settings and preserves timing, position and scoring", () => {
  type(["T"]);
  pointer();
  click("Settings");
  click("Close");
  for (const name of ["Resume", "Finish", "Restart"])
    expect(button(name).closest("[inert]")).toBeNull();
  type(["x"]);
  vi.mocked(performance.now).mockReturnValue(6000);
  act(() => {
    vi.advanceTimersByTime(80);
  });
  type(["Escape"]);
  expect(cursor()).toBe(2);
  expect(metrics()).toContain("00:25");
  expect(metrics()).toContain("50%");
  expect(cursor()).toBe(2);
  finishTimed(["e"]);
  expect(reports()[0]).toMatchObject({ hits: 3, errors: 1, duration: 30000 });
});

it("selects, clears, resets and edits every preset before starting a custom exercise", () => {
  openKeys();
  const selected = () =>
    [...document.querySelectorAll("aside .row .on")]
      .map((b) => b.textContent)
      .join("");
  click("Select All");
  expect(button("Apply").disabled).toBe(false);
  click("Clear All");
  expect(selected()).toBe("");
  expect(button("Apply").disabled).toBe(true);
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

  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "10 of 26 letters selected",
  );
  click("Key Drills");
  click("Apply");
  click("Duration");
  click("10 groups");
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
  click("Duration");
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
    expect(button("Apply").disabled).toBe(true);
  }
  setTime("60", "0");
  expect(button("Apply").disabled).toBe(false);
  setTime("0", "2");
  act(() => {
    document
      .querySelector("input")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "2", bubbles: true }));
  });
  expect(cursor()).toBe(0);
  click("Apply");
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
  click("Duration");
  click("Unlimited");

  type(["Backspace"]);
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "r", ctrlKey: true }),
    );
  });
  expect(() => button("Finish")).toThrow("Missing button Finish");
  expect(cursor()).toBe(0);
  for (const key of ["reports", "history", "days"])
    expect(localStorage.getItem("tp:" + key)).toBeNull();
});

it("finishes Unlimited with live stats and the normal results dashboard", () => {
  click("Duration");
  click("Unlimited");

  type([...text().slice(0, 5)]);
  vi.mocked(performance.now).mockReturnValue(6000);
  act(() => {
    vi.advanceTimersByTime(80);
  });
  expect(metrics()).toContain("00:05 Elapsed time");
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
    openKeys();
    click("Bottom Row");
  click("Key Drills");

    expect(document.querySelector(".setup-end small")?.textContent).toContain(
      "7 of 26 letters selected",
    );
    click("Apply");
    if (duration === "Unlimited") click("Duration");
    click(duration === "Unlimited" ? duration : "30 seconds");
    const original = text();
    type(["!", "x"]);
    click("Restart");
    expect(text()).toBe(original);
    expect(cursor()).toBe(0);
    expect(metrics()).toContain("100%");
    expect(metrics()).toContain("0 WPM");

    click("Generate new exercise");
    expect(text()).not.toBe(original);
    if (duration === "Unlimited")
      expect(button("Duration").textContent).toBe("Unlimited");
    else expect(button("30 seconds").getAttribute("aria-pressed")).toBe("true");
    expect(button("Keys").textContent).toBe("7 Keys");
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

  click("Generate new exercise");
  expect(text()).not.toBe(first);
});

it("applies custom timing to a key selection and cancels later changes to both", () => {
  openKeys();
  click("Top Row");

  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "10 of 26 letters selected",
  );
  click("Apply");
  click("Duration");
  click("Custom time");
  setTime("1", "15");
  click("Apply");
  const first = text();
  type([first[0]]);
  openKeys();
  click("Bottom Row");
  click("Cancel");
  click("Duration");
  click("Custom count");
  click("Close");

  expect(cursor()).toBe(1);
  expect(metrics()).toContain("01:15");

  click("Generate new exercise");
  expect(button("Duration").textContent).toContain("01:15");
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
  await mountLakeFixture();
  expect(document.querySelector(".keyboard-slot[inert] .board")).toBeTruthy();
  type(["t"]);
  click("Profiles");
  click("Old");
  expect(cursor()).toBe(1);
  expect(
    document.querySelector(".keyboard-slot:not([inert]) .board"),
  ).toBeTruthy();
  expect(JSON.parse(localStorage.getItem("tp:settings")!)).toMatchObject({
    ...old,
    sound: "Mechanical",
    muted: true,
    keyboard: true,
    feedback: "Both",
  });
  click("Progress");
  expect(document.querySelector("aside")!.textContent).toContain(
    "Previous score",
  );
});

it("scores a batch of keydowns without dropping input and restores controls on timeout", () => {
  act(() => {
    for (const key of "The lake")
      window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  });
  expect(cursor()).toBe(8);
  vi.mocked(performance.now).mockReturnValue(61000);
  act(() => {
    vi.advanceTimersByTime(80);
  });
  expect(document.querySelector(".report")).toBeTruthy();
  expect(document.querySelector("footer")).toBeTruthy();
  expect(reports()[0]).toMatchObject({ hits: 8, errors: 0, duration: 30000 });
});

async function reload() {
  act(() => root.unmount());
  vi.resetModules();
  await mountLakeFixture();
}

it("starts fresh on Easy with immediate input and the new-user preferences", () => {
  expect(button("Difficulty").textContent).toBe("Easy");
  expect(button("Content").textContent).toBe("Common Words");
  expect(button("Keys").textContent).toBe("All Keys");
  expect(button("30 seconds").getAttribute("aria-pressed")).toBe("true");
  expect(document.querySelector(".keyboard-slot[inert] .board")).toBeTruthy();
  expect(text()).toMatch(/^The lake .*\. After breakfast, /);
  type(["T"]);
  expect(cursor()).toBe(1);
  expect(liveErrors()).toBe(0);
  toggleKeyboard();
  expect(JSON.parse(localStorage.getItem("tp:settings")!).feedback).toBe("Both");
});

it("loads a different natural Easy opening on another fresh visit", async () => {
  const first = text();
  act(() => root.unmount());
  vi.resetModules();
  const random = vi.spyOn(Math, "random").mockReturnValue(0.5);
  try {
    await act(async () => { await import("../src/main"); });
  } finally {
    random.mockRestore();
  }
  expect(button("Difficulty").textContent).toBe("Easy");
  expect(text().split(".")[0]).not.toBe(first.split(".")[0]);
  expect(text()).toMatch(/^[A-Z][A-Za-z ,.]+/);
  type([text()[0]]);
  expect(cursor()).toBe(1);
  expect(liveErrors()).toBe(0);
});

it.each(["Beginner", "Intermediate", "Expert"])("lands on Easy despite saved %s practice", async difficulty => {
  const saved = JSON.stringify({
    mode: "Time", seconds: 137, keys: "asdf", setup: { difficulty, content: "Numbers" },
  });
  localStorage.setItem("tp:practice", saved);
  const preferences = JSON.stringify({
    keyboard: true, feedback: "Learning", theme: "Dusk", font: "Courier New",
    muted: true, volume: 35, contrast: "High", caret: "Block", size: 36,
  });
  localStorage.setItem("tp:settings", preferences);
  await reload();
  expect(localStorage.getItem("tp:practice")).toBe(saved);
  expect(localStorage.getItem("tp:settings")).toBe(preferences);
  expect(button("Difficulty").textContent).toBe("Easy");
  expect(button("Content").textContent).toBe("Common Words");
  expect(button("Keys").textContent).toBe("All Keys");
  expect(metrics()).toContain("02:17");
  expect(document.querySelector(".training.Dusk .practice-start-tip:not(.hide)")).toBeTruthy();
  expect(document.querySelector("aside, .keyboard-fold[inert]")).toBeNull();
  expect(cap("t").matches(".expected")).toBe(true);
  keyEvent("keydown", "T", "KeyT");
  expect(cursor()).toBe(1);
  expect(liveErrors()).toBe(0);
  expect(cap("t").matches(".pressed")).toBe(false);
  expect(cap("h").matches(".expected")).toBe(true);
  toggleKeyboard();
  expect(JSON.parse(localStorage.getItem("tp:settings")!)).toMatchObject({
    ...JSON.parse(preferences), keyboard: false,
  });
});

it("previews levels without changing the passage and keeps the chosen level for the visit", async () => {
  const original = text();
  expect(button("Difficulty").textContent).toBe("Easy");
  expect(button("30 seconds").getAttribute("aria-pressed")).toBe("true");
  click("Difficulty");
  expect(button("Easy").getAttribute("aria-pressed")).toBe("true");
  expect(button("Easy").textContent).toContain("Simple sentences with capitals, commas and periods.");
  act(() => button("Beginner").dispatchEvent(new MouseEvent("pointerover", { bubbles: true })));
  expect(document.querySelector(".level-example span")?.textContent).toMatch(/^[a-z ]+$/);
  act(() => button("Expert").focus());
  expect(document.querySelector(".level-example")?.textContent).toContain("Expert");
  expect(text()).toBe(original);
  click("Expert");
  expect(document.querySelector("aside")).toBeNull();
  expect(document.activeElement).toBe(document.querySelector(".copy"));
  const chosen = text();
  expect(chosen).toMatch(/[=+*?]/);
  click("Restart");
  expect(text()).toBe(chosen);
  click("Generate new exercise");
  expect(text()).not.toBe(chosen);
  const shuffled = text();
  click("Settings");
  click("Close");
  await openPages();
  click("Back to home");
  expect(text()).toBe(shuffled);
  expect(button("Difficulty").textContent).toBe("Expert");
  type([shuffled[0]]);
  pointer();
  click("Pause");
  click("Resume");
  expect(button("Difficulty").textContent).toBe("Expert");
  expect(cursor()).toBe(1);
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  click("Difficulty");
  click("Beginner");
  expect(confirm).toHaveBeenCalledOnce();
  click("Close");
  expect(text().startsWith(shuffled)).toBe(true);
  expect(cursor()).toBe(1);
  expect(button("Difficulty").textContent).toBe("Expert");
  await reload();
  expect(button("Difficulty").textContent).toBe("Easy");
  expect(cursor()).toBe(0);
});

// Reload always lands on Common Words. Explicitly recall the saved setup
// through the existing profile UI to check drill and prompt persistence.
async function reloadSavedExercise() {
  const stored = localStorage.getItem("tp:practice");
  click("Profiles");
  vi.spyOn(window, "prompt").mockReturnValue("Saved exercise");
  click("Save current settings");
  click("Close");
  await reload();
  expect(button("Difficulty").textContent).toBe("Easy");
  expect(button("Content").textContent).toBe("Common Words");
  expect(button("Keys").textContent).toBe("All Keys");
  expect(localStorage.getItem("tp:practice")).toBe(stored);
  click("Profiles");
  click("Saved exercise");
}

it("restores a balanced missed-letter drill after reload without restoring the cursor", async () => {
  finishTimed([..."!!! !!"]);
  click("Practise Missed Keys");
  type(["!"]);
  await reloadSavedExercise();
  expect(cursor()).toBe(0);
  expect(liveErrors()).toBe(0);
  expect(text()).toMatch(/^[thela]{4}( [thela]{4}){24}$/);
  for (const key of "thela") expect(text().split(key).length - 1).toBe(20);
});

it("restores spacing practice until a custom key selection replaces it", async () => {
  finishTimed([..."The!"]);
  click("Practise Missed Keys");
  await reloadSavedExercise();
  expect(text()).toMatch(/^[a-z]{1,2}( [a-z]{1,2}){24}$/);
  openKeys();
  click("Bottom Row");
  click("Key Drills");
  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "7 of 26 letters selected",
  );
  click("Apply");
  await reloadSavedExercise();
  expect(new Set(text().replaceAll(" ", ""))).toEqual(new Set("zxcvbnm"));
});

it("restores drill choices independently of live input", async () => {
  openKeys();
  click("Bottom Row");
  click("Key Drills");

  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "7 of 26 letters selected",
  );
  click("Apply");
  click("Duration");
  click("100 groups");
  click("Settings");
  click("Keyboard");
  click("Both");
  click("Show keyboard");
  click("Close");
  type(["a"]);
  await reloadSavedExercise();
  expect(cursor()).toBe(0);
  expect(button("Duration").textContent).toContain("100 groups");
  expect(new Set(text().replaceAll(" ", ""))).toEqual(new Set("zxcvbnm"));
  expect(document.querySelector(".expected")).toBeTruthy();
  click("Duration");

  setTime("2", "17");
  click("Apply");
  await reloadSavedExercise();
  expect(metrics()).toContain("02:17");
  click("Duration");
  click("Custom count");
  expect(
    document.querySelector<HTMLInputElement>(".count-entry input")!.value,
  ).toBe("100");
});
function checkAppearanceDefaults() {
  const copy = document.querySelector<HTMLElement>(".training .copy")!;
  expect(copy.style.fontSize).toBe("");
  expect(copy.style.fontFamily).toContain("Consolas");
  expect(copy.style.fontFamily).toContain("Liberation Mono");
  expect(copy.style.lineHeight).toBe("1.72");
  expect(copy.dataset.caret).toBe("Bar");
  expect(document.querySelector<HTMLElement>("main")!.style.getPropertyValue("--dim")).toBe("0");
}

const oldBook = {
  font: "Serif", size: 25, line: 1.85, letter: 0, word: 0,
  width: "Comfortable", gap: 18, weight: 400,
};

it.each([
  { reading: oldBook },
  { font: "Consolas", size: 30, responsiveSize: true, line: 172, reading: oldBook },
  { font: "Consolas", size: 30, responsiveSize: true, line: 172,
    reading: { ...oldBook, preset: "Reading", responsive: false } },
  { font: "Serif", size: 25, responsiveSize: false, line: 185, letter: 0, word: 0,
    reading: { preset: "Custom", width: "Comfortable", custom: oldBook } },
])("keeps the Practice defaults when loading old Pages settings %#", async (legacy) => {
  const stored = JSON.stringify({ ...legacy, volume: 23 });
  localStorage.setItem("tp:settings", stored);
  await reload();
  checkAppearanceDefaults();
  expect(localStorage.getItem("tp:settings")).toBe(stored);
  await openPages();
  const reader = document.querySelector<HTMLElement>(".pg-reader")!;
  expect(reader.style.fontFamily).toContain("Consolas");
  expect(reader.style.fontSize).toBe("");
  expect(reader.style.lineHeight).toBe("1.72");
  click("Toggle keyboard");
  expect(JSON.parse(localStorage.getItem("tp:settings")!)).toMatchObject({
    font: "Consolas", responsiveSize: true, line: 172, volume: 23,
  });
  await reload();
  checkAppearanceDefaults();
});

it("preserves an explicit Reading preset across reloads and Auto Adjust changes", async () => {
  await openPages();
  click("Reading settings");
  click("Reading");
  click("Close");
  await reload();
  const copy = document.querySelector<HTMLElement>(".copy")!;
  expect(copy.style.fontFamily).toContain("Georgia");
  expect(copy.style.fontSize).toBe("25px");
  click("Settings");
  click("Appearance");
  act(() => preference("Automatic text size").click());
  expect(copy.style.fontFamily).toContain("Georgia");
  expect(copy.style.fontSize).toBe("");
  click("Advanced");
  click("Reset practice settings");
  click("Close");
  checkAppearanceDefaults();
  await reload();
  checkAppearanceDefaults();
});

it("shares manual typography in both directions and restores Auto Adjust from Pages", async () => {
  click("Settings");
  click("Appearance");
  act(() => preference("Automatic text size").click());
  for (const [label, value] of Object.entries({
    "Text size": 35, "Line spacing": 168, "Letter spacing": 1.25, "Word spacing": 7,
  })) {
    const input = preference(label);
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  click("Close");
  await openPages();
  const reader = document.querySelector<HTMLElement>(".pg-reader")!;
  expect(reader.style.fontSize).toBe("35px");
  expect(reader.style.lineHeight).toBe("1.68");
  expect(reader.style.letterSpacing).toBe("1.25px");
  expect(reader.style.wordSpacing).toBe("7px");
  click("Reading settings");
  const select = (value: string) => selectValue(
    [...document.querySelectorAll("dialog select")].find((s) => s.textContent?.includes(value))!,
    value,
  );
  const auto = [...document.querySelectorAll("dialog label")].find(
    (label) => label.textContent?.includes("Auto Adjust"),
  )!.querySelector("input")!;
  expect(auto.checked).toBe(false);
  act(() => auto.click());
  expect(reader.style.fontSize).toBe("");
  act(() => auto.click());
  expect(reader.style.fontSize).toBe("35px");
  select("Verdana");
  select("Underline");
  click("Close");
  click("Practice");
  const check = () => {
    const copy = document.querySelector<HTMLElement>(".training .copy")!;
    expect(copy.style.fontFamily).toContain("Verdana");
    expect(copy.dataset.caret).toBe("Underline");
    expect(copy.style.fontSize).toBe("35px");
    expect(copy.style.wordSpacing).toBe("7px");
  };
  check();
  await reload();
  check();
  await openPages();
  click("Reading settings");
  click("Reset to Defaults");
  click("Close");
  expect(document.querySelector<HTMLElement>(".pg-reader")!.style.fontSize).toBe("");
  click("Practice");
  checkAppearanceDefaults();
  await reload();
  checkAppearanceDefaults();
});

it("uses automatic sizing and the appearance defaults on first load, refresh and practice reset", async () => {
  checkAppearanceDefaults();
  await reload();
  checkAppearanceDefaults();
  expect(localStorage.getItem("tp:settings")).toBeNull();
  const saved = JSON.stringify({
    responsiveSize: false, size: 37, line: 195, dim: 42,
    font: "Courier New", caret: "Block",
  });
  localStorage.setItem("tp:settings", saved);
  await reload();
  expect(localStorage.getItem("tp:settings")).toBe(saved);
  click("Settings");
  click("Appearance");
  expect(preference("Automatic text size").checked).toBe(false);
  expect(preference("Text size").value).toBe("37");
  expect(preference("Line spacing").value).toBe("195");
  expect(preference("Dim background").value).toBe("42");
  click("Advanced");
  click("Reset practice settings");
  click("Close");
  checkAppearanceDefaults();
  await reload();
  checkAppearanceDefaults();
});

it("keeps legacy sizes and remembers the manual size when automatic sizing is toggled", async () => {
  localStorage.setItem("tp:settings", JSON.stringify({ size: 36 }));
  await reload();
  const size = () => document.querySelector<HTMLElement>(".copy")!.style.fontSize;
  expect(size()).toBe("36px");
  for (const expected of ["", "36px"]) {
    click("Settings");
    click("Appearance");
    act(() => preference("Automatic text size").click());
    await reload();
    expect(size()).toBe(expected);
  }
});

it("validates stored settings field by field without writing defaults during hydration", async () => {
  const saved = JSON.stringify({
    size: -4,
    theme: 22,
    volume: 0,
    sound: "Silent",
    keyboard: false,
  });
  localStorage.setItem("tp:settings", saved);
  localStorage.setItem(
    "tp:practice",
    JSON.stringify({ mode: "Keys", keys: "", groups: -1 }),
  );
  localStorage.setItem("tp:profiles", "{}");
  await reload();
  expect(localStorage.getItem("tp:settings")).toBe(saved);
  expect(button("Duration").textContent).toContain("25 words");
  expect(document.querySelector(".keyboard-slot[inert]")).toBeTruthy();
  expect(button("Unmute typing sounds").dataset.tip ?? button("Unmute typing sounds").title).toContain("Muted");
  expect(button("Theme").dataset.tip ?? button("Theme").title).toContain("Alpine Glass");
});

it("shows a dedicated empty dashboard and resumes the exact timed session", () => {
  type(["T", "h"]);
  const original = text();
  vi.mocked(performance.now).mockReturnValue(3000);
  click("Progress");
  expect(document.querySelector(".progress h1")?.textContent).toBe("Progress");
  expect(document.querySelector(".curve")).toBeNull();
  expect(document.querySelector(".summit button")).toBeNull();
  vi.mocked(performance.now).mockReturnValue(125000);
  act(() => {
    vi.advanceTimersByTime(500);
  });
  type(["z"]);
  click("Back to Practice");
  expect(text()).toBe(original);
  expect(cursor()).toBe(2);
  type(["e"]);
  expect(metrics()).toContain("00:28");
  expect(metrics()).toContain("100%");
  expect(reports()).toHaveLength(0);
});
it("shows a single point and opens the original report without creating another", () => {
  finishTimed(["T", "x"]);
  click("Progress");
  expect(document.querySelectorAll(".plot > .dot")).toHaveLength(1);
  expect(document.querySelector(".chart-tip")?.textContent).toContain(
    "50% accuracy",
  );
  expect(document.querySelectorAll(".history-records tbody tr")).toHaveLength(
    1,
  );
  act(() =>
    document.querySelector<HTMLElement>(".history-records tbody tr")!.click(),
  );
  expect(document.querySelector(".report")).toBeTruthy();
  click("Close");
  expect(reports()).toHaveLength(1);
});
it("starts a real targeted session from multiple heatmap keys", () => {
  click("Progress");
  click("Select Z");
  click("Select Q");
  click("Practise 2 keys");
  expect(new Set(text().replaceAll(" ", ""))).toEqual(new Set("zq"));
});
it("uses historical attempts to recommend and practise eligible letters", () => {
  openKeys();
  click("Clear All");
  act(() =>
    document.querySelector<HTMLButtonElement>("aside .row button")!.click(),
  );

  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "1 of 26 letters selected",
  );
  click("Key Drills");
  click("Apply");
  expect(button("30 seconds").getAttribute("aria-pressed")).toBe("true");
  finishTimed(Array(12).fill("!"));
  click("Progress");
  const heading = document.querySelector(".summit em")!.textContent!;
  expect(heading).toBe("Q");
  click("Practise These Keys");
  expect(new Set(text().replaceAll(" ", ""))).toEqual(
    new Set(heading.replace(/[^A-Z]/g, "").toLowerCase()),
  );
});

it("protects existing data on a quota failure and keeps the result available for export", async () => {
  const old = JSON.stringify(["Old score"]);
  localStorage.setItem("tp:history", old);
  await reload();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  finishTimed(["t"]);
  click("Progress");
  expect(document.querySelector(".notice")?.textContent).toContain(
    "could not be saved",
  );
  expect(document.querySelector(".history-records tbody tr")).toBeTruthy();
  expect(localStorage.getItem("tp:history")).toBe(old);
});

it("clears history only with confirmation and preserves preferences", async () => {
  toggleKeyboard();
  finishTimed(["t"]);
  click("Progress");
  const confirm = vi
    .spyOn(window, "confirm")
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true);
  click("Clear practice history");
  expect(reports()).toHaveLength(1);
  await act(async () => {
    button("Clear practice history").click();
  });
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(document.querySelector(".history-records tbody tr")).toBeNull();
  expect(reports()).toHaveLength(0);
  await reload();
  expect(document.querySelector(".keyboard-slot:not([inert])")).toBeTruthy();
  click("Progress");
  expect(document.querySelector(".history-records tbody tr")).toBeNull();
});

it("resets all saved choices without removing reports", async () => {
  openKeys();
  click("Select All");

  expect(document.querySelector(".setup-end small")?.textContent).toContain(
    "26 of 26 letters selected",
  );
  click("Apply");
  click("Duration");
  click("Unlimited");
  toggleKeyboard();
  type(["a"]);
  click("Finish");
  click("New Test");
  click("Progress");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  click("Reset preferences");
  await reload();
  checkAppearanceDefaults();
  expect(button("30 seconds").getAttribute("aria-pressed")).toBe("true");
  expect(document.querySelector(".keyboard-slot[inert]")).toBeTruthy();
  openKeys();
  expect(button("Apply")).toBeTruthy();
  click("Close");
  click("Progress");
  expect(document.querySelectorAll(".history-records tbody tr")).toHaveLength(
    1,
  );
});

it("supports keyboard chart inspection, sorting, pagination and exact timer comparison", async () => {
  finishTimed(["t", "h"]);
  const example = reports()[0];
  const data = Array.from({ length: 12 }, (_, i) => ({
    ...example,
    id: String(i),
    timestamp: example.timestamp - i * 10000,
    wpm: 100 - i,
    mode: i < 6 ? "1 min" : "30 sec",
    duration: i < 6 ? 60000 : 30000,
  }));
  localStorage.removeItem("tp:archive");
  localStorage.setItem("tp:reports", JSON.stringify(data.reverse()));
  await reload();
  click("Progress");
  expect(document.querySelectorAll(".history-records tbody tr")).toHaveLength(
    10,
  );
  const slider = document.querySelector<HTMLElement>(".chart-input")!;
  act(() => slider.focus());
  expect(slider.getAttribute("aria-valuetext")).toContain("100 WPM");
  act(() => {
    slider.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Home", bubbles: true }),
    );
  });
  expect(slider.getAttribute("aria-valuetext")).toContain("89 WPM");
  click("Next");
  expect(document.querySelectorAll(".history-records tbody tr")).toHaveLength(
    2,
  );
  act(() =>
    document
      .querySelector<HTMLButtonElement>(
        ".history-records th:nth-child(5) button",
      )!
      .click(),
  );
  expect(
    document.querySelector(".history-records td:nth-child(5)")?.textContent,
  ).toBe("89");
  act(() => {
    const select = document.querySelector<HTMLSelectElement>(
      '[aria-label="Compare timed durations"]',
    )!;
    select.value = "60000";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(document.querySelectorAll(".history-records tbody tr")).toHaveLength(
    6,
  );
  expect(document.querySelectorAll(".plot > .dot")).toHaveLength(6);
});

it("shows real missed keys, sorts and filters key details, and restores focus after Escape", () => {
  finishTimed(["!", "h", "e", "!", "!", "a", "!", "e", " "]);
  expect(document.querySelector(".report table")).toBeNull();
  click("View key breakdown");
  const dialog = document.querySelector("dialog")!;
  expect(dialog.open).toBe(true);
  click("Detailed Table");
  const rows = () => [...dialog.querySelectorAll("tbody tr")];
  const sort = (column: number) =>
    act(() =>
      dialog.querySelectorAll<HTMLButtonElement>("th button")[column].click(),
    );
  expect(rows().length).toBeGreaterThan(4);
  sort(1);
  expect(rows()[0].cells[2].textContent).toBe("2");
  sort(4);
  expect(rows()[0].cells[5].textContent).toContain("0%");
  sort(3);
  expect(rows()[0].cells[4].textContent).toBe("1");
  sort(5);
  expect(rows()[0].cells[6].textContent).toContain("ms");
  act(() =>
    dialog.querySelector<HTMLInputElement>("input[type=checkbox]")!.click(),
  );
  expect(rows()).toHaveLength(4);
  const search = dialog.querySelector<HTMLInputElement>("input[type=search]")!;
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(search, "space");
    search.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(rows()).toHaveLength(1);
  expect(rows()[0].cells[1].textContent).toBe("Space");
  act(() => {
    search.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
  });
  expect(document.querySelector("dialog")).toBeNull();
  expect(document.activeElement).toBe(button("View key breakdown"));
  click("T missed once");
  expect(
    document.querySelector("dialog tbody td:nth-child(2)")?.textContent,
  ).toBe("T");
  click("Close details");
  click("How Scores Work");
  expect(document.querySelector("dialog")?.textContent).toContain(
    "standard deviation",
  );
  click("Close details");
});

it("describes all eight scores without native titles and dismisses help without restarting", () => {
  finishTimed(["t", "!", "e"]);
  const metrics = document.querySelectorAll<HTMLElement>(
    ".report .result-metric",
  );
  expect(metrics).toHaveLength(8);
  expect(document.querySelector(".results-page [title]")).toBeNull();
  expect(
    document.querySelector<HTMLDetailsElement>(".training-details")?.open,
  ).toBe(false);
  for (const metric of metrics) {
    const tip = document.getElementById(
      metric.getAttribute("aria-describedby")!,
    )!;
    expect(tip.getAttribute("role")).toBe("tooltip");
    expect(tip.hidden).toBe(true);
    act(() => metric.focus());
    expect(tip.hidden).toBe(false);
    if (metric.textContent?.includes("Peak burst"))
      expect(tip.textContent).toContain("single full second");
    act(() => {
      metric.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(tip.hidden).toBe(true);
    expect(document.activeElement).toBe(metric);
  }
  expect(document.querySelector(".new-test")).toBeTruthy();
});

it("shows only one score hint when switching from keyboard to mouse", () => {
  finishTimed(["t", "!"]);
  const [first, second] = document.querySelectorAll<HTMLElement>(
    ".summary .result-metric",
  );
  const visible = () => document.querySelectorAll(".result-hint:not([hidden])");
  act(() => first.focus());
  expect(visible()).toHaveLength(1);
  act(() => {
    second.dispatchEvent(new MouseEvent("pointerover", { bubbles: true }));
  });
  expect(visible()).toHaveLength(1);
  expect(visible()[0].id).toBe(second.getAttribute("aria-describedby"));
  act(() => {
    second.dispatchEvent(new MouseEvent("pointerout", { bubbles: true }));
  });
  expect(visible()).toHaveLength(0);
});

it("keeps tapped score help open until a second tap or outside press", () => {
  finishTimed(["t", "h"]);
  const metric = document.querySelector<HTMLElement>(
    ".summary .result-metric",
  )!;
  const tip = document.getElementById(
    metric.getAttribute("aria-describedby")!,
  )!;
  const tap = (target: Element) =>
    act(() => {
      const event = new Event("pointerdown", { bubbles: true });
      Object.defineProperty(event, "pointerType", { value: "touch" });
      target.dispatchEvent(event);
    });
  tap(metric);
  expect(tip.hidden).toBe(false);
  tap(metric);
  expect(tip.hidden).toBe(true);
  tap(metric);
  tap(document.body);
  expect(tip.hidden).toBe(true);
});

it("shows the correct interval and cumulative errors during keyboard inspection", () => {
  type(["!", "!"]);
  vi.mocked(performance.now).mockReturnValue(2400);
  finishTimed(["!"]);
  const plot = document.querySelector<HTMLElement>(".rhythm-plot")!;
  const press = (key: string) =>
    act(() => {
      plot.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    });
  const tip = () => document.querySelector(".rhythm-tooltip")!.textContent!;
  press("Home");
  expect(tip()).toContain("Second 1 / 30");
  expect(tip()).toContain("Missed keysT, H");
  expect(tip()).toContain("Interval errors2");
  press("ArrowRight");
  expect(tip()).toContain("Interval errors1");
  expect(tip()).toContain("Total errors3");
  expect(tip()).toContain("Missed keyE");
  press("End");
  expect(tip()).toContain("Raw · 3s0");
  press("Escape");
  expect(document.querySelector(".rhythm-tooltip")).toBeNull();
  expect(document.querySelector(".report")).toBeTruthy();
});

it("restarts the exact completed exercise and creates a new test with the same limit", () => {
  const original = text();
  finishTimed(["T", "h", "e"]);
  expect(document.querySelector(".perfect")?.textContent).toContain(
    "No missed keys",
  );
  expect(document.querySelector(".result-actions")!.textContent).not.toContain(
    "Practise Missed Keys",
  );
  click("Restart");
  expect(text()).toBe(original);
  expect(cursor()).toBe(0);
  expect(metrics()).toContain("00:30");
  vi.mocked(performance.now).mockReturnValue(1000);
  finishTimed(["t"]);
  click("New Test");
  expect(text()).not.toBe(original);
  expect(metrics()).toContain("00:30");
});

it("renders older historical results without inventing cumulative data", async () => {
  finishTimed(["t", "h", "x"]);
  const [old] = reports();
  delete old.rhythm;
  localStorage.setItem("tp:reports", JSON.stringify([old]));
  localStorage.removeItem("tp:archive");
  await reload();
  click("Progress");
  act(() =>
    document
      .querySelector<HTMLButtonElement>(".history-records tbody button")!
      .click(),
  );
  expect(document.querySelector(".rhythm-help")!.textContent).toContain(
    "Earlier report",
  );
  expect(document.querySelector(".rhythm-key")!.textContent).not.toContain(
    "Raw",
  );
  expect(document.querySelectorAll(".error-cross")).toHaveLength(0);
  expect(document.querySelector(".summary")!.textContent).toContain(
    "Consistency—",
  );
  click("View key breakdown");
  expect(document.querySelectorAll("dialog tbody tr")).toHaveLength(3);
  click("Close details");
  click("Close");
  expect(document.querySelector(".progress")).toBeTruthy();
});
it("keeps separate duration drafts and discards key changes on cancel", () => {
  type(["t"]);
  const original = text();
  openKeys();
  click("Top Row");
  expect(document.querySelector(".custom-time")).toBeNull();

  expect(document.querySelectorAll(".keys-panel .row .on")).toHaveLength(10);
  click("Clear All");
  expect(button("Apply").disabled).toBe(true);
  click("Cancel");
  expect(text()).toBe(original);
  expect(cursor()).toBe(1);
  click("Duration");
  click("Custom time");
  setTime("1", "14");
  click("Custom count");
  expect(document.querySelector(".custom-time")).toBeNull();
  click("Custom time");
  expect(
    [...document.querySelectorAll<HTMLInputElement>(".custom-time input")].map(
      (i) => i.value,
    ),
  ).toEqual(["1", "14"]);
  click("Close");
  expect(cursor()).toBe(1);
  openKeys();
  expect(document.querySelectorAll(".keys-panel .row .on")).toHaveLength(26);
});
it("groups repeated errors and toggles individual graph series without hiding everything", () => {
  finishTimed(["!", "Backspace", "!", "!"]);
  const marks = document.querySelectorAll(".error-cross");
  expect(marks).toHaveLength(1);
  expect(marks[0].textContent).toContain("3");
  const plot = document.querySelector(".rhythm-plot")!;
  function down() {
    act(() => {
      plot.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      );
    });
  }
  down();
  const tip = () => document.querySelector(".rhythm-tooltip")!.textContent!;
  expect(tip()).toContain("T × 2");
  expect(tip()).toContain("H × 1");
  click("Raw · 3s");
  down();
  expect(tip()).not.toContain("Raw");
  click("WPM");
  down();
  expect(tip()).not.toContain("WPM");
  click("Errors");
  expect(document.querySelector(".error-cross")).toBeTruthy();
  click("WPM");
  click("Errors");
  expect(document.querySelector(".error-cross")).toBeNull();
});
it("shares session selections across key views and starts a drill without another report", () => {
  finishTimed(["!", "!", "e", " "]);
  click("View key breakdown");
  expect(document.querySelector(".key-summary")?.textContent).toContain(
    "Needs 10",
  );
  click("Select missed keys");
  click("Keyboard Heatmap");
  const heat = (k: string) =>
    document.querySelector<HTMLButtonElement>(
      '.session-board [aria-label="' + k + '"]',
    )!;
  expect(heat("T").getAttribute("aria-pressed")).toBe("true");
  act(() => heat("E").click());
  expect(
    document.querySelector(".session-board + div + p")?.textContent,
  ).toContain("100% accuracy");
  click("Detailed Table");
  expect(document.querySelectorAll("tbody input:checked")).toHaveLength(3);
  click("Clear selection");
  expect(button("Practise selected keys").disabled).toBe(true);
  act(() =>
    document
      .querySelector<HTMLInputElement>('input[aria-label="Select H"]')!
      .click(),
  );
  click("Keyboard Heatmap");
  expect(heat("H").getAttribute("aria-pressed")).toBe("true");
  act(() => heat("T").click());
  click("Practise selected keys");
  expect(new Set(text().replaceAll(" ", ""))).toEqual(new Set("th"));
  expect(JSON.parse(localStorage.getItem("tp:archive")!).reports).toHaveLength(
    1,
  );
});
it("retains the last custom key timer after starting unlimited and reloading", async () => {
  openKeys();
  click("Apply");
  click("Duration");
  setTime("1", "23");
  click("Apply");
  click("Duration");
  click("Unlimited");
  await reload();
  click("Duration");
  click("Custom time");

  expect(
    [...document.querySelectorAll<HTMLInputElement>(".custom-time input")].map(
      (i) => i.value,
    ),
  ).toEqual(["1", "23"]);
});
it("starts a spacing drill from the session heatmap and keeps a perfect chart visible", () => {
  finishTimed([..."The "]);
  click("Raw · 3s");
  click("WPM");
  expect(button("WPM").getAttribute("aria-pressed")).toBe("true");
  click("View key breakdown");
  click("Keyboard Heatmap");
  click("Space");
  click("Practise selected keys");
  expect(text()).toMatch(/^[a-z]{1,2}( [a-z]{1,2}){24}$/);
});
async function openPages() {
  await act(async () => button("Pages").click());
  expect(document.querySelector(".pg-caret")?.textContent).toBeTruthy();
}
it("protects active input during content changes and excludes the setup pause", () => {
  type(["t", "h"]);
  vi.mocked(performance.now).mockReturnValue(3000);
  click("Content");
  expect(document.querySelector(".sample")).toBeNull();

  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  vi.mocked(performance.now).mockReturnValue(71000);
  act(() => {
    vi.advanceTimersByTime(200);
  });
  click("Sentences");
  expect(confirm).toHaveBeenCalledOnce();
  expect(cursor()).toBe(2);
  expect(localStorage.getItem("tp:practice")).toBeNull();
  click("Close");
  type(["e"]);
  expect(cursor()).toBe(3);
  expect(metrics()).toContain("00:28");
  click("Content");
  confirm.mockReturnValue(true);
  click("Sentences");
  expect(button("Content").textContent).toBe("Sentences");

  expect(cursor()).toBe(0);
  expect(reports()).toHaveLength(0);
});
it("keeps one-round pangrams, verifies coverage and stores capital accuracy", async () => {
  click("Content");
  click("Pangrams");
  expect(button("Choose a sentence").textContent).toContain("The quick brown fox");
  click("Apply");
  click("Duration");
  click("One round");
  await reloadSavedExercise();
  expect(text()).toBe("The quick brown fox jumps over the lazy dog.");
  expect(document.querySelector(".coverage")).toBeNull();
  type(["t"]);
  expect(liveErrors()).toBe(1);
  toggleKeyboard();
  type(["Backspace"]);
  click("Shift");
  click("t");
  expect(document.querySelector(".coverage")).toBeNull();
  toggleKeyboard();
  toggleKeyboard();
  type(["h", "Escape"]);
  expect(cursor()).toBe(2);
  type([...text().slice(2)]);
  expect(reports()[0].practice).toMatchObject({
    length: "One round",
    complete: true,
    covered: "abcdefghijklmnopqrstuvwxyz",
    capitals: { total: 2, bad: 1 },
  });
  expect(document.querySelector(".training-details")?.textContent).toContain(
    "26/26",
  );
  click("Restart");
  expect(document.querySelector(".coverage")).toBeNull();
});
it("shows shifted symbols, distinguishes physical feedback and practises only missed symbols", () => {
  click("Content");
  click("Symbols");

  toggleKeyboard();
  keyEvent("keydown", "Shift", "ShiftLeft");
  expect(cap("1").textContent).toBe("!");
  keyEvent("keydown", "!", "Digit1");
  expect(cap("1").matches(".pressed")).toBe(true);
  keyEvent("keyup", "!", "Digit1");
  keyEvent("keyup", "Shift", "ShiftLeft");
  expect(cap("1").textContent).toBe("1");
  type(["x", "x"]);
  click("Finish");
  const weak = reports()[0].weak;
  click("Practise missed symbols");
  expect([...text()].every((c) => c === " " || weak.includes(c))).toBe(true);
  expect(document.querySelector(".coverage")).toBeNull();
});
it("saves practice choices in new profiles and restores custom frequencies without restoring input", async () => {
  click("Difficulty");
  click("Custom");
  expect(document.querySelector(".rules-body input[type=range]")).toBeNull();
  click("Numbers");
  click("Apply");
  click("Profiles");
  vi.spyOn(window, "prompt").mockReturnValue("Training");
  click("Save current settings");
  click("Close");
  click("Difficulty");
  click("Easy");

  await reload();
  click("Profiles");
  click("Training");
  expect(button("Difficulty").textContent).toContain("Custom");
  expect(text().split(" ")[1]).toMatch(/^\d+$/);
  expect(
    JSON.parse(localStorage.getItem("tp:practice")!).setup.rules.numberRate,
  ).toBe(100);
  expect(cursor()).toBe(0);
});
it("applies a custom group count and a real manual finish without inventing an eligible record", () => {
  click("Content");
  click("Numbers");

  click("Duration");
  click("Custom count");

  const field = document.querySelector<HTMLInputElement>(".chips input")!;
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(field, "13");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  click("Apply");
  expect(text().split(" ")).toHaveLength(13);
  type([...text().slice(0, 5)]);
  click("Finish");
  expect(reports()[0].practice.complete).toBe(false);
  expect(document.querySelector(".training-details")?.textContent).toContain(
    "Number accuracy 100%",
  );
  click("Change difficulty");
  click("Advanced");

  expect(button("Difficulty").textContent).toContain("Advanced");
  expect(reports()).toHaveLength(1);
});
it("recovers the tab checkpoint if the last Pages write was interrupted", async () => {
  await openPages();
  type(["T", "h"]);
  act(() => {
    window.dispatchEvent(new Event("pagehide"));
  });
  expect(sessionStorage.getItem("tp:pages-pending")).toBeTruthy();
  localStorage.removeItem("tp:pages-shelf");
  await reload();
  await openPages();
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  expect(button("Resume")).toBeTruthy();
  expect(sessionStorage.getItem("tp:pages-pending")).toBeNull();
});
it("keeps a single Pages timer and Finish available through pause and resume", async () => {
  await openPages();
  type(["T", "h"]);
  vi.mocked(performance.now).mockReturnValue(4000);
  click("Pause");
  const strip = document.querySelector(".pg-strip")!;
  expect(strip.querySelectorAll(".pg-stats")).toHaveLength(1);
  expect(strip.querySelector(".time b")?.textContent).toBe("00:57");
  expect(strip.contains(button("Resume"))).toBe(true);
  expect(strip.contains(button("Finish"))).toBe(true);
  vi.mocked(performance.now).mockReturnValue(9000);
  click("Resume");
  type(["e", " "]);
  expect(strip.contains(button("Pause"))).toBe(true);
  click("Finish");
  expect(document.querySelector(".report .rhythm-plot")).toBeTruthy();
  expect(reports()[0]).toMatchObject({ duration: 3000, hits: 4, errors: 0 });
});

it("returns Space to the passage after dismissing a pointer-opened picker", async () => {
  await openPages();
  type(["T", "h", "e"]);
  const reader = document.querySelector<HTMLElement>(".pg-reader")!;
  const trigger = document.querySelector<HTMLButtonElement>(".pg-top-title")!;
  act(() => {
    reader.focus();
    trigger.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    trigger.focus();
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
  });
  dispatch(document.activeElement!, "Escape");
  expect(document.activeElement).toBe(reader);
  dispatch(reader, " ", { code: "Space" });
  expect(reader.querySelector(".pg-caret")?.textContent).toBe("l");
  expect(document.querySelector(".pg-stats .bad")).toBeNull();
});

it("switches from the Pages title and resumes a recent passage at its bookmark", async () => {
  await openPages();
  const trigger = document.querySelector<HTMLButtonElement>(".pg-top-title")!;
  const first = trigger.textContent;
  type(["T", "h"]);
  act(() => trigger.click());
  const current = document.querySelector<HTMLElement>(".pg-quick [aria-current]")!;
  expect(document.activeElement).toBe(current);
  dispatch(current, "ArrowDown");
  expect(document.activeElement).not.toBe(current);
  dispatch(document.activeElement!, "Escape");
  expect(document.activeElement).toBe(trigger);
  expect(document.querySelector(".pg-quick")).toBeNull();
  type(["e", "Backspace"]);
  act(() => trigger.click());
  const next = document.querySelector<HTMLButtonElement>(
    '.pg-quick [aria-label="Same category"] button',
  )!;
  act(() => next.click());
  expect(trigger.textContent).not.toBe(first);
  act(() => trigger.click());
  const recent = document.querySelectorAll<HTMLButtonElement>(
    '.pg-quick [aria-label="Recent"] button',
  );
  act(() => [...recent].find((item) => item.textContent === first)!.click());
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  expect(button("Resume")).toBeTruthy();
});

it("keeps the Pages keyboard in the top toolbar and preserves input and elapsed time", async () => {
  await openPages();
  const toggle = button("Toggle keyboard");
  const reader = document.querySelector(".pg-reader");
  expect(toggle.closest(".pg-top-tools")).toBeTruthy();
  expect(toggle.previousElementSibling?.getAttribute("aria-label")).toBe("Restart");
  expect(toggle.nextElementSibling?.getAttribute("aria-label")).toBe("Sounds");
  expect(toggle.title).toBe("Show keyboard");
  const fold = document.querySelector(".pg-keyboard.keyboard-fold");
  expect(fold).toBeTruthy();
  expect(document.querySelector(".pg-keyboard[inert]")).toBe(fold);
  type(["T"]);
  vi.mocked(performance.now).mockReturnValue(4000);
  toggleKeyboard();
  expect(toggle.title).toBe("Hide keyboard");
  expect(document.querySelector(".pg-keyboard.keyboard-fold")).toBe(fold);
  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(document.querySelector(".pg-keyboard[inert]")).toBeNull();
  type(["h"]);
  click("Toggle keyboard");
  expect(document.activeElement).toBe(reader);
  type(["e"]);
  expect(reader?.querySelector(".pg-caret")?.textContent).toBe(" ");
  expect(JSON.parse(localStorage.getItem("tp:settings")!).keyboard).toBe(false);
  toggleKeyboard();
  vi.mocked(performance.now).mockReturnValue(61000);
  act(() => { vi.advanceTimersByTime(200); });
  expect(reports()[0]).toMatchObject({ hits: 3, errors: 0, duration: 60000 });
  click("Continue passage");
  expect(document.querySelector(".pg-caret")?.textContent).toBe(" ");
  expect(button("Toggle keyboard").title).toBe("Hide keyboard");
});

it("shares keyboard visibility, modifiers, guidance and feedback across Pages and Practice", async () => {
  click("Settings");
  click("Keyboard");
  click("Show keyboard");
  act(() => preference("Finger colours").click());
  click("Close");
  await openPages();
  expect(button("Toggle keyboard").getAttribute("aria-pressed")).toBe("true");
  expect(cap("t").matches(".expected")).toBe(true);
  expect(cap("Enter")).toBeTruthy();
  expect(document.querySelector(".finger-guide")?.textContent).toContain("Shift + T");
  keyEvent("keydown", "T", "KeyT");
  expect(cap("t").matches(".pressed.correct")).toBe(true);
  expect(cap("h").matches(".expected")).toBe(true);
  keyEvent("keyup", "T", "KeyT");
  click("Open reading settings");
  click("Reactive");
  click("Close");
  click("Back to home");
  expect(document.querySelector(".keyboard-fold[inert]")).toBeNull();
  expect(document.querySelector(".board .expected")).toBeNull();
  await reload();
  expect(document.querySelector(".board .expected")).toBeNull();
  click("Settings");
  click("Advanced");
  click("Reset practice settings");
  click("Close");
  toggleKeyboard();
  expect(cap("t").matches(".expected")).toBe(true);
  expect(JSON.parse(localStorage.getItem("tp:settings")!).feedback).toBe("Both");
});

it("persists shared keyboard visibility across passages and reloads", async () => {
  await openPages();
  click("Toggle keyboard");
  click("New passage");
  expect(button("Toggle keyboard").title).toBe("Hide keyboard");
  await reload();
  await openPages();
  expect(button("Toggle keyboard").title).toBe("Hide keyboard");
  toggleKeyboard();
  await reload();
  await openPages();
  expect(button("Toggle keyboard").title).toBe("Show keyboard");
});

it("restores Both through the Pages reset and keeps the selection after refresh", async () => {
  await openPages();
  click("Open reading settings");
  click("Learning");
  expect(button("Learning").getAttribute("aria-pressed")).toBe("true");
  click("Reset to Defaults");
  expect(button("Both").getAttribute("aria-pressed")).toBe("true");
  click("Close");
  await reload();
  toggleKeyboard();
  keyEvent("keydown", "T", "KeyT");
  expect(cap("t").matches(".pressed.correct")).toBe(true);
  expect(cap("h").matches(".expected")).toBe(true);
});

it("pauses both practice screens independently, persists reading changes and recovers Pages after reload", async () => {
  type(["t"]);
  await openPages();
  type(["T", "x", "Backspace", "h"]);
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  const keyboard = document.querySelector(".pg .board")!;
  const stats = document.querySelector(".pg-stats")!;
  click("Toggle keyboard");
  expect(keyboard.closest("[inert]")).toBeNull();
  expect(stats.closest("[inert]")).toBeTruthy();
  expect(keyboard.closest("[inert]")).toBeNull();
  type(["Escape"]);
  expect(document.querySelector(".pg-stats")).toBe(stats);
  expect(document.querySelector(".pg .board")).toBe(keyboard);
  expect(stats.closest("[inert]")).toBeNull();
  expect(keyboard.closest("[inert]")).toBeNull();
  click("Practice");
  expect(cursor()).toBe(1);
  await openPages();
  expect(button("Resume")).toBeTruthy();
  await reload();
  await openPages();
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  expect(document.querySelector(".pg .board")).toBeTruthy();
  expect(document.querySelector(".pg-stats .bad")?.textContent).toBe("1");
  click("Resume");
  vi.mocked(performance.now).mockReturnValue(61000);
  act(() => {
    vi.advanceTimersByTime(200);
  });
  expect(document.querySelector(".page-report")?.textContent).toContain(
    "The Last Ferry",
  );
  expect(document.querySelector(".result-meta span")?.textContent).toBe(
    "Pages · 60 sec",
  );
  expect(document.querySelector(".result-actions .new-test")).toBe(
    button("Continue passage"),
  );
  click("Continue passage");
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  expect(document.querySelector(".pg-stats .bad")).toBeNull();
  await reload();
  await openPages();
  expect(document.querySelector(".pg-stats b")?.textContent).toBe("01:00");
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  type(["e"]);
  expect(document.querySelector(".pg-caret")?.textContent).toBe(" ");
  expect(JSON.parse(localStorage.getItem("tp:archive")!).reports).toHaveLength(
    1,
  );
});
it("keeps private pasted text in this tab, prevents scored paste and saves only one completed Pages report", async () => {
  await openPages();
  click("Duration");
  click("Complete passage");
  click("Paste text");
  const el = document.querySelector("textarea")!;
  const content = "A.\nB!";
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(el, content);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  click("Start practice");
  const paste = new Event("paste", { bubbles: true, cancelable: true });
  document.querySelector(".pg-reader")!.dispatchEvent(paste);
  expect(paste.defaultPrevented).toBe(true);
  expect(document.querySelector(".pg-caret")?.textContent).toBe("A");
  type(["A", ".", "Enter", "B", "!"]);
  const summary = document.querySelector(".page-report")!.textContent;
  expect(summary).toContain("100% of characters");
  expect(summary).not.toContain("Custom Text · Custom");
  expect(document.querySelector(".result-actions .new-test")).toBe(
    button("New passage"),
  );
  expect(
    JSON.parse(sessionStorage.getItem("tp:pages-tab")!).custom[0].content,
  ).toBe(content);
  expect(
    JSON.parse(localStorage.getItem("tp:pages-shelf")!).custom,
  ).toHaveLength(0);
  const history = JSON.parse(localStorage.getItem("tp:archive")!);
  expect(history.reports).toHaveLength(1);
  expect(history.reports[0].pages[0]).not.toHaveProperty("content");
  click("Pages");
  click("Favourite My passage");
  const privateShelf = JSON.parse(sessionStorage.getItem("tp:pages-tab")!);
  const id = privateShelf.custom[0].id;
  expect(privateShelf.activity[id]).toMatchObject({
    percent: 100,
    remaining: 0,
  });
  expect(privateShelf.favourites).toEqual([id]);
  const publicShelf = JSON.parse(localStorage.getItem("tp:pages-shelf")!);
  expect(publicShelf.activity[id]).toBeUndefined();
  expect(publicShelf.favourites).toEqual([]);
  click("Close");
  click("Restart passage");
  expect(document.querySelector(".pg-caret")?.textContent).toBe("A");
});
it("saves, renames and deletes custom material with confirmation and keeps drafts out of history", async () => {
  await openPages();
  click("Paste text");
  function enter(selector: string, value: string) {
    const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      selector,
    )!;
    act(() => {
      Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(el),
        "value",
      )!.set!.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  enter("textarea", "One short paragraph.");
  enter(".pg-title", "My notes");
  act(() =>
    document.querySelector<HTMLInputElement>(".pg-body p input")!.click(),
  );
  click("Start practice");
  type(["O", "n"]);
  await reload();
  await openPages();
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  click("Passage library");
  click("Edit or rename My notes");
  enter(".pg-title", "Work notes");
  click("Save and practise");
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  click("Passage library");
  vi.stubGlobal(
    "confirm",
    vi.fn(() => false),
  );
  click("Delete Work notes");
  expect(button("Delete Work notes")).toBeTruthy();
  vi.stubGlobal(
    "confirm",
    vi.fn(() => true),
  );
  click("Delete Work notes");
  expect(
    JSON.parse(localStorage.getItem("tp:pages-shelf")!).custom,
  ).toHaveLength(0);
  expect(reports()).toHaveLength(0);
});

const active = () => document.querySelector("main.training")!;
const pointer = () =>
  act(() => {
    window.dispatchEvent(new Event("pointerdown"));
  });
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

it("fades on accepted input and reveals on movement or Tab without pausing", () => {
  const stage = document.querySelector(".copy");
  const tip = document.querySelector(".practice-start-tip");
  expect(document.querySelector(".type-hint")?.textContent).toBe("");
  expect(tip?.textContent).toBe("Start Typing!");
  expect(tip?.classList.contains("hide")).toBe(false);
  expect(document.querySelector(".keyboard-slot[inert]")).toBeTruthy();
  const move = (clientX: number) => act(() => {
    window.dispatchEvent(new MouseEvent("pointermove", { clientX }));
  });
  move(20);
  type(["Backspace", "Shift"]);
  expect(active().matches(".quiet")).toBe(false);
  expect(document.querySelector(".top-nav[inert], .practice-bar[inert]")).toBeNull();
  type(["t"]);
  expect(tip?.classList.contains("hide")).toBe(true);
  expect(document.querySelector(".type-hint")?.textContent).toBe("");
  expect(active().matches(".quiet")).toBe(true);
  expect(document.querySelector(".practice-bar[inert]")).toBeTruthy();
  expect(document.querySelector(".stat-slot[inert]")).toBeNull();
  expect(document.querySelector('.stat-slot[aria-hidden="true"]')).toBeTruthy();
  expect(document.querySelector(".minimal-progress")?.textContent).toBe("00:30");
  advance(400);
  expect(active().matches(".cursor-hidden")).toBe(true);
  move(23);
  move(19);
  expect(active().matches(".quiet")).toBe(true);
  move(34);
  expect(active().matches(".quiet,.cursor-hidden")).toBe(false);
  type(["h", "Tab"]);
  expect(active().matches(".quiet")).toBe(false);
  type(["e"]);
  advance(1450);
  type([" "]);
  advance(500);
  expect(active().matches(".quiet")).toBe(true);
  vi.mocked(performance.now).mockReturnValue(4000);
  advance(1300);
  expect(active().matches(".quiet.cursor-hidden")).toBe(true);
  expect(document.querySelector(".minimal-progress")?.textContent).toBe("00:27");
  expect(metrics()).toContain("00:27");
  expect(cursor()).toBe(4);
  expect(document.querySelector(".copy")).toBe(stage);
  expect(document.querySelector(".caret")?.textContent).toBe("l");
});

it("accepts a wrong first character once, keeps the keyboard and reveals on touch", () => {
  toggleKeyboard();
  type(["!"]);
  expect(active().matches(".quiet")).toBe(true);
  expect(cursor()).toBe(1);
  expect(liveErrors()).toBe(1);
  pointer();
  expect(active().matches(".quiet")).toBe(false);
  type(["h"]);
  expect(active().matches(".quiet")).toBe(true);
  type(["Escape"]);
  expect(active().matches(".quiet")).toBe(false);
  expect(document.querySelector(".keyboard-slot[inert]")).toBeNull();
  expect(cursor()).toBe(2);
  click("Settings");
  type(["Escape"]);
  expect(document.querySelector("aside")).toBeNull();
  expect(cursor()).toBe(2);
});

it("loads legacy Text Only read-only, retaining keyboard and fixed size preferences", async () => {
  const old = JSON.stringify({ textOnly: true, mode: "Time", seconds: 30 });
  localStorage.setItem("tp:practice", old);
  localStorage.setItem(
    "tp:settings",
    JSON.stringify({ keyboard: true, size: 36, automaticFocus: false, focusKeyboard: false }),
  );
  await reload();
  expect(localStorage.getItem("tp:practice")).toBe(old);
  expect(active().matches(".quiet")).toBe(false);
  expect(document.querySelector(".stat-slot[inert]")).toBeNull();
  expect(document.querySelector<HTMLElement>(".copy")?.style.fontSize).toBe(
    "36px",
  );
  type(["t"]);
  expect(active().matches(".quiet")).toBe(true);
  expect(document.querySelector(".keyboard-slot[inert]")).toBeNull();
  type(["Escape"]);
  expect(cursor()).toBe(1);
  expect(document.querySelector(".keyboard-slot[inert]")).toBeNull();
  expect(metrics()).toContain("00:30");
  await reload();
  expect(active().matches(".quiet")).toBe(false);
});

it("persists keyboard guidance, metrics and appearance", async () => {
  click("Settings");
  expect(document.querySelector("aside")?.textContent).not.toMatch(/focus mode|automatic focus/i);
  click("Keyboard");
  click("Show keyboard");
  act(() => preference("Finger colours").click());
  click("Statistics");
  act(() => preference("WPM").click());
  click("Appearance");
  click("Dusk");
  click("Close");
  await reload();
  type(["t"]);
  expect(active().matches(".Dusk.quiet")).toBe(true);
  expect(document.querySelector(".finger-guide")?.textContent).toContain(
    "Right index finger",
  );
  expect(metrics()).not.toContain("WPM");
  expect(cursor()).toBe(1);
});

it("preserves typing through pause, cancelling Keys, resume and repeated keyboard toggles", () => {
  type(["t", "h"]);
  pointer();

  click("Pause");
  vi.mocked(performance.now).mockReturnValue(71000);
  click("Keys");
  click("Home Row");
  type(["Escape", "e"]);
  advance(160);
  expect(cursor()).toBe(3);
  pointer();
  click("Pause");
  click("Resume");
  for (let n = 0; n < 6; n++) toggleKeyboard();
  type([" "]);
  expect(cursor()).toBe(4);
  expect(metrics()).toContain("00:30");
  expect(reports()).toHaveLength(0);
});

it("opens the original dashboard once on counted completion even in a batch of key events", () => {
  click("Duration");

  click("10 words");

  const words = text();
  expect(words.split(" ")).toHaveLength(10);
  type([words[0]]);
  expect(document.querySelector(".minimal-progress")?.textContent).toBe("0 / 10");
  vi.mocked(performance.now).mockReturnValue(4000);
  act(() => {
    for (const key of words.slice(1) + "zzz")
      window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  });
  advance(5000);
  expect(reports()).toHaveLength(1);
  expect(reports()[0].hits).toBe(words.length);
  expect(
    document.querySelector(".training,.quiet,.cursor-hidden"),
  ).toBeNull();
  expect(document.querySelector(".report [role=slider]")).toBeTruthy();
  expect(document.querySelector(".report")!.textContent).toContain(
    "How Scores Work",
  );
});

it("picks a level, selected keys and duration through the compact controls", () => {
  click("Difficulty");
  expect(document.querySelectorAll(".levels button")).toHaveLength(6);
  click("Intermediate");
  expect(document.querySelector(".sample")).toBeNull();

  click("Keys");
  click("Left Hand");
  click("Apply");
  click("30 seconds");

  expect(button("Difficulty").textContent).toBe("Intermediate");
  expect(button("30 seconds").getAttribute("aria-pressed")).toBe("true");
  expect(text()).toMatch(/^[qwertasdfgzxcvb ]+$/i);
  type([text()[0]]);
  advance(400);
  vi.mocked(performance.now).mockReturnValue(31000);
  advance(2000);
  expect(document.querySelector(".report")).toBeTruthy();
  expect(document.querySelector(".quiet,.cursor-hidden")).toBeNull();
  expect(reports()).toHaveLength(1);
});

it.each([
  ["Duration", "Custom time", /Sentences|Intermediate|Home Row/],
  ["Content", "Common Words", /30 sec|Beginner|Home Row|Selected Keys/],
  ["Difficulty", "Intermediate", /30 sec|Sentences|Home Row/],
  [
    "Keys",
    "Home Row",
    /30 sec|Unlimited|Beginner|Common Words|One round|Groups/,
  ],
] as const)(
  "isolates the %s menu and restores its trigger on Escape",
  (name, option, excluded) => {
    const trigger = button(name);
    trigger.focus();
    click(name);
    const panel = document.querySelector(".setup")!;
    expect(panel.textContent).toContain(option);
    expect(panel.textContent).not.toMatch(excluded);
    expect(
      panel.querySelector(".setup-tabs,.sample,input[type=checkbox]"),
    ).toBeNull();
    expect(panel.querySelectorAll(".row button")).toHaveLength(
      name === "Keys" ? 26 : 0,
    );
    type(["Escape"]);
    expect(document.activeElement).toBe(trigger);
    expect(document.querySelector("aside")).toBeNull();
  },
);

it("changes just the selected dimension and returns to content from targeted practice", () => {
  click("Duration");
  click("25 words");
  click("Difficulty");
  click("Easy");
  expect(document.querySelector("aside")).toBeNull();
  click("Keys");
  click("Home Row");
  click("Apply");
  expect(button("Keys").textContent).toBe("9 Keys");
  expect(button("Keys").getAttribute("aria-pressed")).toBe("true");
  expect(button("Duration").textContent).toBe("25 groups");
  click("30 seconds");
  expect(button("Difficulty").textContent).toBe("Easy");
  expect(text()).toMatch(/^[asdfghjkl ]+$/i);
  click("Content");
  click("Sentences");
  expect(button("30 seconds").getAttribute("aria-pressed")).toBe("true");
  expect(button("Content").textContent).toBe("Sentences");
  expect(button("Keys").getAttribute("aria-pressed")).toBe("false");
  click("Keys");
  expect(document.querySelectorAll(".key-editor .on")).toHaveLength(9);
  click("Clear All");
  expect(document.querySelector("[role=alert]")?.textContent).toContain(
    "letter",
  );
  click("Cancel");
  expect(button("Content").textContent).toBe("Sentences");
});

it("keeps the keyboard toggle separate from key drills across reloads", async () => {
  type(["t", "h"]);
  const original = text();
  pointer();
  click("Show keyboard");
  expect(button("Hide keyboard").getAttribute("aria-pressed")).toBe("true");
  expect(text()).toBe(original);
  expect(cursor()).toBe(2);
  expect(button("Keys").textContent).toBe("All Keys");
  await reload();
  expect(button("Hide keyboard").getAttribute("aria-label")).toBe("Hide keyboard");
  click("Hide keyboard");
  await reload();
  expect(button("Show keyboard").getAttribute("aria-label")).toBe("Show keyboard");
});

function dispatch(el: Element, key: string, options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...options,
  });
  act(() => {
    el.dispatchEvent(event);
  });
  return event.defaultPrevented;
}
function selectValue(field: HTMLSelectElement, value: string) {
  act(() => {
    field.value = value;
    field.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

it("restarts on plain Tab only inside the focused passage and allows leaving by Escape", () => {
  const copy = document.querySelector<HTMLElement>(".copy")!;
  const original = text();
  copy.focus();
  type(["t", "!"]);
  expect(dispatch(copy, "Tab", { shiftKey: true })).toBe(false);
  expect(dispatch(copy, "Tab", { ctrlKey: true })).toBe(false);
  expect(cursor()).toBe(2);
  expect(dispatch(copy, "Tab")).toBe(true);
  expect(text()).toBe(original);
  expect(cursor()).toBe(0);
  expect(liveErrors()).toBe(0);
  type(["t"]);
  dispatch(copy, "Escape");
  expect(document.activeElement).toBe(button("Duration"));
  expect(dispatch(button("Duration"), "Tab")).toBe(false);
  click("Duration");
  click("Custom time");
  const field = document.querySelector<HTMLInputElement>(".custom-time input")!;
  field.focus();
  expect(dispatch(field, "Tab")).toBe(false);
  expect(cursor()).toBe(1);
  type(["Escape"]);
  expect(reports()).toHaveLength(0);
});

it("syncs Enter and disabled quick restart with the restart tooltip and stored setting", async () => {
  click("Settings");
  click("Quick restart");
  act(() => [...document.querySelectorAll<HTMLElement>("aside [role=option]")].find(o => o.textContent?.trim() === "Enter")!.click());
  click("Close");
  await reload();
  const copy = document.querySelector<HTMLElement>(".copy")!;
  expect(button("Restart").dataset.tip).toContain("Enter");
  copy.focus();
  type(["t"]);
  expect(dispatch(copy, "Tab")).toBe(false);
  expect(cursor()).toBe(1);
  expect(dispatch(copy, "Enter")).toBe(true);
  expect(cursor()).toBe(0);
  click("Settings");
  click("Quick restart");
  act(() => [...document.querySelectorAll<HTMLElement>("aside [role=option]")].find(o => o.textContent?.trim() === "Off")!.click());
  click("Close");
  expect(button("Restart").dataset.tip).toBe("Restart exercise");
  copy.focus();
  type(["t"]);
  expect(dispatch(copy, "Tab")).toBe(false);
  expect(cursor()).toBe(1);
});

it("protects a started attempt from a changed limit and cancelled strict rules", () => {
  type(["t"]);
  const old = text();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  click("60 seconds");
  expect(button("30 seconds").getAttribute("aria-pressed")).toBe("true");
  click("Settings");
  act(() => preference("Require the correct").click());
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(cursor()).toBe(1);
  expect(text()).toBe(old);
  confirm.mockReturnValue(true);
  act(() => preference("Require the correct").click());
  type(["!"]);
  expect(cursor()).toBe(0);
  expect(liveErrors()).toBe(1);
  expect(reports()).toHaveLength(0);
});

it("ignores held Space repeats, records fresh extra spaces and restores missed spaces on undo", async () => {
  await openPages();
  const reader = document.querySelector<HTMLElement>(".pg-reader")!;
  reader.focus();
  type([..."The"]);
  expect(reader.querySelector(".pg-caret.pg-space")?.textContent).toBe(" ");
  expect(dispatch(reader, " ")).toBe(true);
  expect(dispatch(reader, " ", { repeat: true })).toBe(true);
  expect(reader.querySelector(".pg-caret")?.textContent).toBe("l");
  expect(document.querySelector(".pg-stats .bad")).toBeNull();
  dispatch(reader, " ");
  expect(reader.querySelector(".pg-wrong")?.textContent).toBe("l");
  type(["Backspace", "Backspace", "x"]);
  expect(reader.querySelector(".pg-wrong.pg-space")?.textContent).toBe(" ");
  type(["Backspace", " ", "l"]);
  expect(reader.querySelector(".pg-caret")?.textContent).toBe("a");
  click("Finish");
  expect(reports()[0]).toMatchObject({ hits: 8, errors: 2, accuracy: 75 });
});

it("preserves the target, progress and scoring across preset changes, indicators and focus", async () => {
  await openPages();
  const reader = document.querySelector<HTMLElement>(".pg-reader")!;
  const original = reader.textContent;
  expect(reader.style.fontFamily).toContain("Consolas");
  expect(reader.matches(".current-space")).toBe(true);
  type([..."The"]);
  click("Reading settings");
  click("Reading");
  expect(reader.style.fontFamily).toContain("Georgia");
  expect(reader.style.wordSpacing).toMatch(/^0/);
  click("Typing");
  expect(reader.style.wordSpacing).not.toMatch(/^0px$/);
  const field = [...document.querySelectorAll("dialog select")].find((s) =>
    s.textContent?.includes("All spaces"),
  )!;
  selectValue(field, "All spaces");
  expect(reader.querySelectorAll(".pg-space").length).toBeGreaterThan(10);
  expect(button("Custom").getAttribute("aria-pressed")).toBe("true");
  click("Reading");
  click("Custom");
  expect(field.value).toBe("All spaces");
  click("Close");
  click("Resume");
  expect(reader.textContent).toBe(original);
  click("Toggle keyboard");
  expect(document.activeElement).toBe(reader);
  type([" ", "l", "Escape", "a"]);
  expect(document.querySelector(".pg.quiet .pg-strip[inert]")).toBeTruthy();
  expect(document.querySelector(".pg-reader")).toBe(reader);
  expect(reader.querySelector(".pg-caret")?.textContent).toBe("s");
  expect(document.querySelector(".pg-keyboard[inert]")).toBeNull();
  expect(reports()).toHaveLength(0);
  await reload();
  await openPages();
  expect(document.querySelector(".pg-reader.all-spaces")).toBeTruthy();
  click("Resume");
  click("Finish");
  expect(reports()[0]).toMatchObject({ hits: 6, errors: 0, accuracy: 100 });
});

it("keeps wrapped spaces as single targets and realigns the caret when backing across a line", async () => {
  await openPages();
  const reader = document.querySelector<HTMLElement>(".pg-reader")!;
  // jsdom doesn't lay out glyphs. Simulate a wrap immediately after "The ".
  const original = reader.textContent;
  const top = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "offsetTop",
  )!;
  const left = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "offsetLeft",
  )!;
  Object.defineProperties(HTMLElement.prototype, {
    offsetTop: {
      configurable: true,
      get() {
        return this.matches(".pg-caret") && this.textContent === "l" ? 64 : 10;
      },
    },
    offsetLeft: {
      configurable: true,
      get() {
        return this.matches(".pg-space") ? 58 : 4;
      },
    },
  });
  try {
    type([..."The"]);
    const pointer = reader.querySelector<HTMLElement>(".pg-pointer")!;
    expect(pointer.style.transform).toBe("translate(58px, 10px)");
    type([" "]);
    expect(pointer.style.transform).toBe("translate(4px, 64px)");
    type(["Backspace"]);
    expect(pointer.style.transform).toBe("translate(58px, 10px)");
    type([" "]);
    expect(reader.querySelector(".pg-caret")?.textContent).toBe("l");
    expect(reader.textContent).toBe(original);
  } finally {
    Object.defineProperties(HTMLElement.prototype, {
      offsetTop: top,
      offsetLeft: left,
    });
  }
  click("Finish");
  expect(reports()[0]).toMatchObject({ hits: 5, errors: 0, accuracy: 100 });
});

it("keeps the active Pages clock and position when a saved profile contains legacy Focus metrics", async () => {
  localStorage.setItem(
    "tp:settings",
    JSON.stringify({
      reading: { font: "Verdana", size: 23, word: 4, focusStats: true },
    }),
  );
  await reload();
  await openPages();
  const reader = document.querySelector<HTMLElement>(".pg-reader")!;
  expect(reader.style.fontFamily).toContain("Verdana");
  expect(reader.style.wordSpacing).toBe("4px");
  type(["T", "x", "Backspace", "h"]);
  vi.mocked(performance.now).mockReturnValue(3000);
  expect(document.querySelector('.pg.quiet .pg-live[data-timer-only="false"] .time')).toBeTruthy();
  expect(document.querySelector(".pg-progress-slot[inert]")).toBeNull();
  type(["e", " "]);
  vi.mocked(performance.now).mockReturnValue(6000);
  pointer();
  expect(document.querySelector(".pg-stats b")?.textContent).toBe("00:55");
  expect(reader.querySelector(".pg-caret")?.textContent).toBe("l");
  expect(reader.style.fontSize).toBe("23px");
  click("Finish");
  expect(reports()[0]).toMatchObject({ hits: 5, errors: 1, duration: 5000 });
});

it("shares navigation, theme, sound and volume across sections and reloads without resetting progress", async () => {
  function checkHeader(section: string) {
    const nav = document.querySelector(".top-nav")!;
    expect(nav.querySelector("strong")?.textContent).toBe("hillType");
    expect(
      [...nav.querySelectorAll("button")].map((b) => {
        const name = b.getAttribute("aria-label") ?? b.textContent;
        return /^(Mute|Unmute) typing sounds$/.test(name ?? "")
          ? "Sound toggle"
          : name;
      }),
    ).toEqual([
      "Practice",
      "Pages",
      "Study",
      "Progress",
      "Theme",
      "Sound toggle",
      "Sound settings",
      "Profiles",
    ]);
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe(
      section,
    );
  }
  checkHeader("Practice");
  type(["t"]);
  pointer();
  click("Theme");
  click("Dusk");
  click("Close");
  click("Study");
  checkHeader("Study");
  expect(document.querySelector("main.study.Dusk")).toBeTruthy();
  click("Practice");
  expect(cursor()).toBe(1);
  await openPages();
  checkHeader("Pages");
  expect(document.querySelector("main.pg.Dusk")).toBeTruthy();
  expect(document.querySelector(".pg-actions button")).toBe(
    button("Paste text"),
  );
  expect(button("Reading settings").closest(".pg-actions")).toBeTruthy();
  expect(document.querySelector(".pg-hint")?.textContent).toBe(
    "Start typing to begin.",
  );
  expect(document.querySelector(".finish")).toBeNull();
  click("Sound settings");
  expect(
    document.querySelector("article.sound-popover")?.textContent,
  ).toContain("Keyboard sound");
  click("Mute typing sounds");
  const slider = preference("Volume");
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(slider, "27");
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  });
  click("Close sound settings");
  type(["T"]);
  expect(document.querySelector(".pg-hint")?.textContent).toBe("");
  click("Theme");
  click("Midnight");
  click("Close");
  expect(document.querySelector(".pg-caret")?.textContent).toBe("h");
  click("Practice");
  checkHeader("Practice");
  expect(cursor()).toBe(1);
  const checkPrefs = () => {
    expect(button("Theme").dataset.tip ?? button("Theme").title).toContain("Midnight");
    expect(button("Unmute typing sounds").dataset.tip ?? button("Unmute typing sounds").title).toContain(
      "Muted · Mechanical · 27%",
    );
  };
  checkPrefs();
  await reload();
  checkPrefs();
  await openPages();
  checkPrefs();
  expect(document.querySelector(".pg-caret")?.textContent).toBe("h");
});

const archivedReports = () =>
  JSON.parse(localStorage.getItem("tp:archive") ?? "{}").reports ?? [];
function finishTwice() {
  const finish = button("Finish");
  expect(finish.closest("[inert]")).toBeNull();
  expect(document.querySelectorAll("button.finish")).toHaveLength(1);
  expect(dispatch(finish, "Enter", { repeat: true })).toBe(true);
  act(() => {
    finish.click();
    finish.click();
  });
  advance(200);
  expect(document.querySelector(".report")).toBeTruthy();
  expect(document.querySelector(".finish")).toBeNull();
  expect(archivedReports()).toHaveLength(1);
}

it("keeps Unlimited Finish reachable during automatic focus and saves the attempt just once", () => {
  click("Duration");
  click("Unlimited");
  expect(document.querySelector(".finish")).toBeNull();
  type(["!", "Backspace", text()[0]]);
  expect(active().matches(".quiet")).toBe(true);
  expect(button("Restart").closest("[inert]")).toBeTruthy();
  vi.mocked(performance.now).mockReturnValue(4000);
  advance(100);
  expect(document.querySelector(".minimal-progress")?.textContent).toBe("00:03");
  pointer();
  finishTwice();
  expect(archivedReports()[0]).toMatchObject({
    hits: 2,
    errors: 1,
    duration: 3000,
    practice: { complete: false },
  });
  expect(document.querySelector(".report")?.textContent).toContain(
    "Session ended",
  );
});

it.each(["Time", "10 words", "10 groups"])(
  "finishes a partial %s exercise while paused, counting only active time",
  (limit) => {
    if (limit === "10 groups") {
      openKeys();
      click("Apply");
    }
    if (limit !== "Time") {
      click("Duration");
      click(limit);
    }
    const original = text();
    type([original[0]]);
    pointer();
    vi.mocked(performance.now).mockReturnValue(3500);
    click("Pause");
    expect(button("Resume").closest("[inert]")).toBeNull();
    vi.mocked(performance.now).mockReturnValue(9000);
    click("Resume");
    type([original[1], "Escape"]);
    pointer();
    expect(reports()).toHaveLength(0);
    vi.mocked(performance.now).mockReturnValue(10000);
    click("Pause");
    type(["Shift", "ArrowRight"]);
    expect(button("Resume")).toBeTruthy();
    vi.mocked(performance.now).mockReturnValue(90000);
    finishTwice();
    expect(archivedReports()[0]).toMatchObject({
      hits: 2,
      errors: 0,
      duration: 3500,
      practice: { complete: false },
    });
  },
);

it("lets Escape reveal Finish without ending the short attempt", () => {
  type(["t", "Escape"]);
  expect(cursor()).toBe(1);
  expect(archivedReports()).toHaveLength(0);
  expect(button("Finish").closest("[inert]")).toBeNull();
  finishTwice();
  expect(archivedReports()[0]).toMatchObject({
    hits: 1,
    duration: 0,
    practice: { complete: false },
  });
});

it("records one full test when Finish races the deadline and ignores held Enter on results", () => {
  type(["t"]);
  pointer();
  vi.mocked(performance.now).mockReturnValue(61000);
  finishTwice();
  dispatch(document.body, "Enter", { repeat: true });
  expect(document.querySelector(".report")).toBeTruthy();
  expect(archivedReports()[0]).toMatchObject({
    duration: 30000,
    practice: { complete: true },
  });
});

it.each([true, false])(
  "continues the exact paragraph with fresh statistics after early Finish (Enter required %s)",
  async (enter) => {
    localStorage.setItem("tp:settings", JSON.stringify({ reading: { enter } }));
    await reload();
    await openPages();
    click("Duration");
    click("Unlimited");
    click("Paste text");
    const el = document.querySelector("textarea")!;
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      )!.set!.call(el, "A.\nB!");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    click("Start practice");
    type(["A", "."]);
    expect(!!document.querySelector(".pg-break")).toBe(enter);
    if (enter) {
      expect(document.querySelector(".pg-caret.pg-break")?.textContent).toBe(
        "↵",
      );
      type(["Enter"]);
    }
    expect(document.querySelector(".pg-caret")?.textContent).toBe("B");
    pointer();
    expect(button("Finish").closest("[inert]")).toBeNull();
    expect(archivedReports()).toHaveLength(0);
    vi.mocked(performance.now).mockReturnValue(3500);
    if (!enter) click("Pause");
    vi.mocked(performance.now).mockReturnValue(6000);
    finishTwice();
    expect(archivedReports()[0]).toMatchObject({
      hits: enter ? 3 : 2,
      errors: 0,
      duration: enter ? 5000 : 2500,
      pages: [{ finished: false, percent: 60, paragraphs: 1 }],
    });
    click("Continue passage");
    expect(document.querySelector(".pg-caret")?.textContent).toBe("B");
    expect(document.querySelector(".pg-stats b")?.textContent).toBe("00:00");
    expect(document.querySelector(".finish")).toBeNull();
    type(["B"]);
    click("Finish");
    expect(archivedReports()).toHaveLength(2);
    expect(archivedReports()[0]).toMatchObject({
      hits: 1,
      pages: [{ percent: 80 }],
    });
  },
);

it("protects an unfinished passage, restarts the same text, then chooses different material", async () => {
  await openPages();
  const title = () => document.querySelector(".pg-name h1")?.textContent;
  const first = title();
  type(["T", "x"]);
  const confirm = vi
    .spyOn(window, "confirm")
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true);
  click("Restart");
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  click("Restart");
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(title()).toBe(first);
  expect(document.querySelector(".pg-caret")?.textContent).toBe("T");
  expect(document.querySelector(".pg-stats .bad, button.finish")).toBeNull();
  click("New passage");
  expect(title()).not.toBe(first);
  expect(localStorage.getItem("tp:archive")).toBeNull();
});

it("defaults to real words, explains sparse selections and remembers explicit drills", async () => {
  expect(button("30 seconds").getAttribute("aria-pressed")).toBe("true");
  expect(button("Content").textContent).toBe("Common Words");
  expect(button("Keys").textContent).toBe("All Keys");
  openKeys();
  expect(button("Real Words").getAttribute("aria-pressed")).toBe("true");
  click("Bottom Row");
  expect(button("Apply").disabled).toBe(true);
  expect(document.querySelector("[role=alert]")?.textContent).toContain("Key Drills");
  click("Key Drills");
  click("Apply");
  await reloadSavedExercise();
  expect(text()).toMatch(/^[zxcvbnm ]+$/);
  openKeys();
  expect(button("Key Drills").getAttribute("aria-pressed")).toBe("true");
  click("Real Words");
  click("Home Row");
  click("Apply");
  await reloadSavedExercise();
  const original = text();
  click("Restart");
  expect(text()).toBe(original);
  click("Generate new exercise");
  expect(text()).toMatch(/^[asdfghjkl ]+$/);
  openKeys();
  expect(button("Real Words").getAttribute("aria-pressed")).toBe("true");
});

it("keeps the pangram picker open through dropdown Escape and saves the repeated sentence", async () => {
  click("Content");
  click("Pangrams");
  const trigger = button("Choose a sentence");
  click("Choose a sentence");
  dispatch(trigger,"Escape");
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  click("Choose a sentence");
  dispatch(trigger,"ArrowDown");
  dispatch(trigger,"Enter");
  const selected = trigger.textContent!.trim();
  expect(selected).not.toContain("quick brown");
  click("Repeat sentence");
  click("Apply");
  await reloadSavedExercise();
  expect(text().trim()).toBe(selected);
});

it("keeps the setup open across the idle deadline and restarts idle detection on return", () => {
  type(["t"]);
  click("Content");
  advance(9500);
  expect(document.querySelector(".setup")).toBeTruthy();
  click("Close");
  advance(9000);
  expect(document.querySelectorAll(".pause-hint")).toHaveLength(1);
  expect(document.querySelector(".pause-hint")?.textContent).toContain("Start typing to resume");
  type(["h"]);
  expect(cursor()).toBe(2);
});

it("does not let a Practice timeout dismiss a Pages panel", async () => {
  type(["t"]);
  await openPages();
  type(["T"]);
  click("Finish");
  click("Theme");
  expect(document.querySelector('article[aria-label="Theme"]')).toBeTruthy();
  advance(9500);
  expect(document.querySelector('article[aria-label="Theme"]')).toBeTruthy();
  click("Close");
  click("Practice");
  expect(document.querySelector(".practice-toast")).toBeNull();
  type(["h"]);
  expect(cursor()).toBe(2);
});

it("stops both Pages intervals on completion", async () => {
  const intervals = vi.spyOn(window, "setInterval");
  const clear = vi.spyOn(window, "clearInterval");
  await openPages();
  const ids = intervals.mock.calls.flatMap((args, i) =>
    args[1] === 100 || args[1] === 2000 ? [intervals.mock.results[i].value] : [],
  );
  expect(ids.length).toBeGreaterThanOrEqual(2);
  type(["T"]);
  click("Finish");
  for (const id of ids) expect(clear).toHaveBeenCalledWith(id);
});

it("ignores Backspace before the first Pages character without starting the idle timer", async () => {
  await openPages();
  type(["Backspace"]);
  advance(9500);
  expect(document.querySelector(".pg-auto-paused")).toBeNull();
});

it("releases the inactive keyboard handler when switching between Practice and Pages", async () => {
  const adds = vi.spyOn(window, "addEventListener");
  const removes = vi.spyOn(window, "removeEventListener");
  const keyboardCount = () => {
    const registered = adds.mock.calls.filter(([name]) => name === "keyup");
    const removed = removes.mock.calls.filter(([name]) => name === "keyup");
    return registered.length - removed.length;
  };
  for (let i = 0; i < 2; i++) {
    await openPages();
    expect(keyboardCount()).toBe(0);
    click("Back to home");
    expect(keyboardCount()).toBe(0);
  }
  type(["t"]);
  expect(cursor()).toBe(1);
});

it.each(["Practice", "Pages"])(
  "excludes a cancelled restart confirmation from %s active time",
  async (mode) => {
    if (mode === "Pages") await openPages();
    else {
      localStorage.setItem("tp:settings", JSON.stringify({ confirmRestart: true }));
      await reload();
    }
    type(["T"]);
    pointer();
    vi.mocked(performance.now).mockReturnValue(3000);
    const confirm = vi.spyOn(window, "confirm").mockImplementation(() => {
      vi.mocked(performance.now).mockReturnValue(45000);
      return false;
    });
    click("Restart");
    expect(confirm).toHaveBeenCalledOnce();
    expect(button("Resume")).toBeTruthy();
    type(["h"]);
    pointer();
    click("Finish");
    expect(archivedReports()[0]).toMatchObject({
      hits: 2,
      errors: 0,
      duration: 2000,
    });
  },
);

it("resumes Practice exactly once on correct, shifted wrong, Space, virtual and correction input", () => {
  toggleKeyboard();
  type(["T"]);
  vi.mocked(performance.now).mockReturnValue(3000);
  click("Pause");
  vi.mocked(performance.now).mockReturnValue(45000);
  dispatch(document.body, "h", { repeat: true });
  dispatch(document.body, "s", { ctrlKey: true });
  type(["Shift", "Escape", "Tab", "ArrowRight"]);
  expect(cursor()).toBe(1);
  expect(button("Resume")).toBeTruthy();
  type(["h"]);
  expect(cursor()).toBe(2);
  expect(metrics()).toContain("00:28");
  pointer();
  click("Pause");
  dispatch(document.body, "!", { shiftKey: true });
  expect(liveErrors()).toBe(1);
  expect(cursor()).toBe(3);
  pointer();
  click("Pause");
  type(["Backspace"]);
  expect(cursor()).toBe(2);
  pointer();
  click("Pause");
  act(() => (cap("e") as HTMLButtonElement).click());
  expect(cursor()).toBe(3);
  pointer();
  click("Pause");
  type([" ", "Escape"]);
  expect(cursor()).toBe(4);
  pointer();
  click("Finish");
  expect(archivedReports()[0]).toMatchObject({
    hits: 5,
    duration: 2000,
    errors: 1,
    accuracy: 80,
  });
  type(["a", "Backspace", " "]);
  expect(archivedReports()).toHaveLength(1);
  expect(document.querySelector(".copy")).toBeNull();
});

it("restores controls on idle pause and resumes with exactly the next character", () => {
  type(["T"]);
  vi.mocked(performance.now).mockReturnValue(10000);
  advance(9000);
  expect(document.querySelectorAll(".pause-hint")).toHaveLength(1);
  expect(document.querySelector(".quiet, .cursor-hidden, .practice-bar[inert], .top-nav[inert]")).toBeNull();
  vi.mocked(performance.now).mockReturnValue(60000);
  type(["h"]);
  expect(cursor()).toBe(2);
  expect(liveErrors()).toBe(0);
  expect(active().matches(".quiet")).toBe(true);
  expect(document.querySelector(".minimal-progress")?.textContent).toBe("00:21");
  pointer();
  click("Restart");
  expect(cursor()).toBe(0);
  expect(document.querySelector(".practice-start-tip:not(.hide)")).toBeTruthy();
  expect(active().matches(".quiet, .cursor-hidden")).toBe(false);
});

it("suspends on blur and hidden tabs and excludes both waits from the timed exercise", () => {
  act(() => {
    window.dispatchEvent(new Event("blur"));
  });
  expect(document.querySelector(".pause-hint")).toBeNull();
  type(["T"]);
  vi.mocked(performance.now).mockReturnValue(3000);
  act(() => {
    window.dispatchEvent(new Event("blur"));
  });
  vi.mocked(performance.now).mockReturnValue(40000);
  expect(button("Resume")).toBeTruthy();
  type(["h"]);
  vi.mocked(performance.now).mockReturnValue(41000);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  type(["e"]);
  expect(cursor()).toBe(2);
  hidden.mockReturnValue(false);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  vi.mocked(performance.now).mockReturnValue(92000);
  type(["e"]);
  expect(metrics()).toContain("00:27");
  pointer();
  click("Finish");
  expect(archivedReports()[0]).toMatchObject({
    duration: 3000,
    hits: 3,
    errors: 0,
    wpm: 12,
  });
});

it("resumes Pages on input after manual pause, Reading settings and focus loss", async () => {
  await openPages();
  type(["T"]);
  vi.mocked(performance.now).mockReturnValue(3000);
  click("Pause");
  type(["Enter", "Tab"]);
  expect(button("Resume")).toBeTruthy();
  vi.mocked(performance.now).mockReturnValue(30000);
  type(["h"]);
  expect(document.querySelector(".pg-caret")?.textContent).toBe("e");
  click("Reading settings");
  type(["X"]);
  click("Close");
  vi.mocked(performance.now).mockReturnValue(50000);
  type(["e"]);
  act(() => {
    window.dispatchEvent(new Event("blur"));
  });
  expect(document.querySelector(".pg .pause-hint")).toBeTruthy();
  vi.mocked(performance.now).mockReturnValue(75000);
  type([" ", "Escape"]);
  click("Finish");
  expect(archivedReports()[0]).toMatchObject({
    hits: 4,
    errors: 0,
    duration: 2000,
  });
});

it.each([15, 30, 60, 120])("selects, restores and completes the %i second preset", async seconds => {
  const name = seconds + " seconds";
  click(name);
  expect(document.querySelector("aside")).toBeNull();
  expect(button(name).getAttribute("aria-pressed")).toBe("true");
  await reload();
  expect(button(name).getAttribute("aria-pressed")).toBe("true");
  type([text()[0]]);
  const time = seconds >= 60 ? "0" + seconds / 60 + ":00" : "00:" + seconds;
  expect(document.querySelector(".minimal-progress")?.textContent).toBe(time);
  vi.mocked(performance.now).mockReturnValue(1000 + seconds * 1000);
  advance(80);
  expect(reports()[0]).toMatchObject({ duration: seconds * 1000, hits: 1 });
});

it.each([180, 300])("keeps legacy %i second selections editable in Custom", async seconds => {
  localStorage.setItem("tp:practice", JSON.stringify({ mode: "Time", seconds }));
  await reload();
  expect(button("Duration").textContent).toBe(seconds / 60 + " min");
  expect(button("Duration").getAttribute("aria-pressed")).toBe("true");
  click("Duration");
  expect(document.querySelector<HTMLInputElement>(".custom-time input")?.value).toBe(String(seconds / 60));
  setTime("", "");
  expect(button("Apply").disabled).toBe(true);
  click("Cancel");
  expect(button("Duration").textContent).toBe(seconds / 60 + " min");
});

it("protects the current attempt before changing a preset and accepts confirmation", () => {
  type(["t"]);
  pointer();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  click("30 seconds");
  expect(confirm).not.toHaveBeenCalled();
  click("15 seconds");
  expect(cursor()).toBe(1);
  expect(button("Resume")).toBeTruthy();
  confirm.mockReturnValue(true);
  click("120 seconds");
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(cursor()).toBe(0);
  expect(metrics()).toContain("02:00");
});

function duringTyping(...names: string[]) {
  pointer();
  click("Settings");
  click("Appearance");
  for (const name of names) act(() => preference(name).click());
  click("Close");
}

it("persists optional inline statistics independently of the full landing pill", async () => {
  const options = ["Show live WPM", "Show live accuracy", "Show live errors"];
  duringTyping(...options, "Hide mouse pointer");
  await reload();
  const inline = () => document.querySelector(".minimal-progress")!;
  expect(inline().getAttribute("aria-hidden")).toBe("true");
  expect(metrics()).toContain("100%");
  type(["!"]);
  expect(inline().getAttribute("aria-hidden")).toBe("false");
  expect(inline().textContent).toMatch(/00:30\d+ WPM0% Accuracy1 Errors/);
  expect(active().matches(".cursor-hidden")).toBe(false);
  duringTyping(...options, "Show timer/progress");
  type(["h"]);
  expect(inline().textContent).toBe("");
  expect(active().matches(".quiet")).toBe(true);
  expect(liveErrors()).toBe(1);
  duringTyping("Automatically hide controls", "Show live errors");
  type(["e"]);
  expect(active().matches(".quiet")).toBe(false);
  expect(inline().getAttribute("aria-hidden")).toBe("true");
  expect(document.querySelector(".practice-bar[inert]")).toBeNull();
  click("Settings");
  click("Advanced");
  click("Reset practice settings");
  click("Close");
  type([" "]);
  expect(active().matches(".quiet.cursor-hidden")).toBe(true);
  expect(inline().textContent).toBe("00:30");
  expect(cursor()).toBe(4);
});

it("reverses the shared keyboard fold without replacing it or consuming paused input", async () => {
  const board = document.querySelector(".keyboard-fold .board")!;
  type(["T"]);
  pointer();
  click("Pause");
  for (let i = 0; i < 7; i++) toggleKeyboard();
  expect(board.closest("[inert]")).toBeNull();
  expect(button("Resume")).toBeTruthy();
  type(["h"]);
  expect(cursor()).toBe(2);
  expect(liveErrors()).toBe(0);
  expect(document.querySelector(".keyboard-fold .board")).toBe(board);
  await reload();
  expect(document.querySelector(".keyboard-fold:not([inert]) .board")).toBeTruthy();
});

it("marks the expected character, active word and unresolved errors without changing text", () => {
  const initial = text();
  const letters = () => [...document.querySelectorAll(".passage-line > span")];
  expect(letters().slice(0, 5).map(c => c.className)).toEqual([
    "caret", "current-word", "current-word", "upcoming", "upcoming",
  ]);
  type(["T", "!", " "]);
  expect(letters().slice(0, 4).map(c => c.className)).toEqual([
    "right", "wrong", "wrong", "caret",
  ]);
  type(["Backspace", "Backspace", "h", "e", "x"]);
  expect(letters()[3].textContent).toBe(" ");
  expect(letters()[3].className).toBe("wrong");
  type(["Backspace", " "]);
  expect(document.querySelector(".wrong")).toBeNull();
  expect(document.querySelector(".caret .typing-pointer")).toBeTruthy();
  expect(cursor()).toBe(4);
  expect(text().startsWith(initial)).toBe(true);
  expect(liveErrors()).toBe(3);
  finishTimed([]);
  expect(reports()[0]).toMatchObject({ hits: 7, errors: 3 });
});

it("keeps one caret on the correct row through bursts, scroll and reverse wrap", () => {
  const lines = () => [...document.querySelectorAll(".passage-line")];
  const initial = text();
  const boundary = lines()[0].textContent!.length + lines()[1].textContent!.length;
  const track = document.querySelector<HTMLElement>(".passage-track")!;
  act(() => {
    for (const key of initial.slice(0, boundary))
      window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  });
  expect(cursor()).toBe(boundary);
  expect(liveErrors()).toBe(0);
  expect(document.querySelectorAll(".typing-pointer")).toHaveLength(1);
  expect(lines()[2].firstElementChild?.matches(".caret")).toBe(true);
  expect(track.style.transform).toContain("-1lh");
  type(["Backspace"]);
  expect(lines()[1].lastElementChild?.matches(".caret")).toBe(true);
  expect(track.style.transform).toContain("-0lh");
  type([initial[boundary - 1], initial[boundary]]);
  expect(cursor()).toBe(boundary + 1);
  expect(lines()[2].querySelector(".caret")?.textContent).toBe(initial[boundary + 1]);
});

it("keeps a single accessible restart target during approach, touch and control reveal", () => {
  toggleKeyboard();
  const initial = text();
  const logo = document.querySelector(".top-nav strong");
  type(["t", "x"]);
  const target = button("Restart exercise");
  expect(target.dataset.tip).toBe("Restart exercise (Tab)");
  expect(target.closest("[inert]")).toBeNull();
  expect(button("Restart").closest("[inert]")).toBeTruthy();
  expect(document.querySelector(".top-nav strong")).toBe(logo);
  vi.spyOn(target, "getBoundingClientRect").mockReturnValue(new DOMRect(480, 700, 46, 46));
  const move = (x: number, y: number) => act(() => {
    window.dispatchEvent(new MouseEvent("pointermove", { clientX: x, clientY: y }));
  });
  move(320, 520);
  move(450, 670);
  advance(300);
  expect(target.isConnected).toBe(true);
  move(503, 723);
  advance(500);
  expect(target.isConnected).toBe(true);
  act(() => target.dispatchEvent(new Event("pointerdown", { bubbles: true })));
  expect(target.isConnected).toBe(true);
  act(() => target.click());
  expect(cursor()).toBe(0);
  expect(liveErrors()).toBe(0);
  expect(metrics()).toContain("00:30");
  expect(text()).toBe(initial);
  expect(document.querySelector(".keyboard-fold:not([inert])")).toBeTruthy();
  expect(document.querySelector(".minimal-restart")).toBeNull();
  type(["t"]);
  pointer();
  expect(document.querySelector(".minimal-restart")).toBeNull();
  expect(button("Restart").closest("[inert]")).toBeNull();
  click("Restart");
  expect(text()).toBe(initial);
  expect(cursor()).toBe(0);
});

it.each(["Enter", "Off"])("uses the configured restart hint for %s", async restartKey => {
  localStorage.setItem("tp:settings", JSON.stringify({ restartKey }));
  await reload();
  type(["t"]);
  expect(button("Restart exercise").dataset.tip).toBe(
    restartKey === "Off" ? "Restart exercise" : "Restart exercise (Enter)",
  );
});

it("stores local contrast separately from global dimming and restores Automatic", async () => {
  localStorage.setItem("tp:settings", JSON.stringify({ dim: 17, contrast: "unknown" }));
  await reload();
  expect(active().getAttribute("data-contrast")).toBe("Automatic");
  click("Settings");
  click("Appearance");
  click("Typing area contrast");
  const high = [...document.querySelectorAll<HTMLElement>('[role=option]')].find(o => o.textContent === "High")!;
  act(() => high.click());
  click("Close");
  await reload();
  expect(active().getAttribute("data-contrast")).toBe("High");
  expect(JSON.parse(localStorage.getItem("tp:settings")!).dim).toBe(17);
  click("Settings");
  click("Advanced");
  click("Reset practice settings");
  click("Close");
  expect(active().getAttribute("data-contrast")).toBe("Automatic");
});

it("keeps the minimal and full clocks in sync across minute boundaries", async () => {
  const { sessionClock } = await import("../src/training/Shared");
  for (const [remaining, before, after] of [
    [600, "10:00", "09:59"], [60, "01:00", "00:59"],
    [10, "00:10", "00:09"], [1, "00:01", "00:00"],
  ] as const) {
    expect(sessionClock(remaining, 0)).toBe(before);
    expect(sessionClock(remaining, 1000)).toBe(after);
  }
});

it("isolates Pages layout edits and pasted targets from Practice typography", async () => {
  const before = document.querySelector<HTMLElement>(".copy")!.style.cssText;
  await openPages();
  click("Reading settings");
  const width = [...document.querySelectorAll("dialog select")].find(
    s => s.textContent?.includes("Narrow"),
  )!;
  selectValue(width, "Narrow");
  click("Close");
  click("Paste text");
  const input = document.querySelector("textarea")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, "Hi there");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  click("Start practice");
  type(["H"]);
  click("Practice");
  expect(document.querySelector<HTMLElement>(".copy")!.style.cssText).toBe(before);
  await reload();
  expect(document.querySelector<HTMLElement>(".copy")!.style.cssText).toBe(before);
});
