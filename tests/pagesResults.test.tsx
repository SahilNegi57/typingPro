// @vitest-environment jsdom
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { PagesMode } from "../src/pages/PagesMode";
import { empty } from "../src/pages/storage";
import { PageSession, type Limit } from "../src/pages/engine";
import { readingDefaults } from "../src/pages/model";
import { passages } from "../src/pages/passages";

vi.mock("../src/pages/passages", () => ({
  passages: [
    { id: "a", title: "Alpha", content: "A\nB", category: "Nature", difficulty: "Beginner" },
    { id: "b", title: "Beta", content: "CD", category: "Nature", difficulty: "Beginner" },
    { id: "c", title: "Gamma", content: "EF", category: "Nature", difficulty: "Advanced" },
    { id: "d", title: "Delta", content: "GH", category: "Science", difficulty: "Beginner" },
  ],
}));

let root: Root;
const add = vi.fn();
const practice = vi.fn();
const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const action = (label: string) => [...document.querySelectorAll("button")].find(
  b => b.textContent?.trim() === label || b.getAttribute("aria-label") === label,
)!;
const click = async (label: string) => act(async () => action(label).click());
const title = () => find(".pg-name h1")?.textContent;
const key = (key: string, options: KeyboardEventInit = {}) =>
  document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", {
    key, bubbles: true, cancelable: true, ...options,
  }));
async function press(value: string, options?: KeyboardEventInit) {
  await act(async () => { key(value, options); });
}
const advance = async (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });

beforeAll(async () => {
  vi.stubGlobal("fetch", async () => new Response());
  await import("../src/pages/PagesMode");
});
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("scrollTo", () => {});
  vi.useFakeTimers({ toFake: ["performance", "setInterval", "clearInterval"] });
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(find("#root"));
});
afterEach(async () => {
  await act(async () => root.unmount());
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

async function mount(limit: Limit = "Complete passage", shelf = empty()) {
  const { PagesMode } = await import("../src/pages/PagesMode");
  const { defaults } = await import("../src/usePreferences");
  localStorage.setItem("tp:pages-shelf", JSON.stringify({ ...shelf, limit }));
  const props = {
    active: true, blocked: false, p: { ...defaults, muted: true }, set: vi.fn(),
    archive: { add, reports: [], days: [] } as unknown as ComponentProps<typeof PagesMode>["archive"],
    practice, study: vi.fn(), progress: vi.fn(), open: vi.fn(), train: vi.fn(),
  };
  const render = (changes = {}) => act(async () => root.render(<PagesMode {...props} {...changes} />));
  await render();
  return render;
}

async function complete() {
  await press("A");
  await press("Enter");
  expect(title()).toBe("Alpha");
  await press("B");
  expect(find(".page-report b").textContent).toBe("Alpha");
}

it("waits for the first character after a timed result and records each attempt once", async () => {
  await mount(1);
  await press("A");
  await advance(1100);
  expect(add).toHaveBeenCalledTimes(1);
  expect(add.mock.calls[0][0]).toMatchObject({ hits: 1, errors: 0, duration: 1000 });
  const save = vi.spyOn(Storage.prototype, "setItem");
  await press("Enter", { repeat: true });
  expect(find(".report")).toBeTruthy();
  await act(async () => { key("Enter"); key("Enter"); });
  expect(save.mock.calls.filter(([key]) => key === "tp:pages-shelf")).toHaveLength(1);
  expect(document.activeElement).toBe(find(".pg-reader"));
  const next = title();
  expect(next).not.toBe("Alpha");
  expect((find('[aria-label="Timer"]') as HTMLSelectElement).value).toBe("1");
  await press("Enter", { repeat: true });
  await advance(2000);
  expect(title()).toBe(next);
  expect(add).toHaveBeenCalledTimes(1);
  await press(passages.find(p => p.title === next)!.content[0]);
  await advance(1100);
  expect(add).toHaveBeenCalledTimes(2);
  expect(add.mock.calls[1][0]).toMatchObject({ hits: 1, errors: 0, duration: 1000 });
  expect(add.mock.calls[1][1]).not.toBe(add.mock.calls[0][1]);
  const shelf = JSON.parse(localStorage.getItem("tp:pages-shelf")!);
  expect(shelf.bookmarks.a.startAt).toBe(1);
});

it("uses the library selection for both Enter and New passage after full completion", async () => {
  await mount();
  await click("Passage library");
  for (const [name, value] of [["Category", "Nature"], ["Difficulty", "Beginner"]]) {
    const select = find('select[aria-label="' + name + '"]') as HTMLSelectElement;
    await act(async () => {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  await click("Open");
  await complete();
  expect(add.mock.calls[0][0]).toMatchObject({ hits: 3, errors: 0 });
  expect(document.getElementById(action("New passage").getAttribute("aria-describedby")!)?.textContent)
    .toContain("(Enter)");
  await press("Enter");
  expect(title()).toBe("Beta");
  await press("C");
  await press("D");
  expect(add).toHaveBeenCalledTimes(2);
  expect(add.mock.calls[1][0]).toMatchObject({ hits: 2, errors: 0 });
  await click("New passage");
  expect(title()).toBe("Alpha");
});

it("leaves controls, dialogs, IME, hidden results, navigation and Retry alone", async () => {
  const render = await mount();
  await complete();
  await press("Enter", { isComposing: true });
  await press("Enter", { keyCode: 229 });
  await press("Enter", { ctrlKey: true });
  await press("Enter", { shiftKey: true });
  for (const tag of ["button", "input", "textarea", "select", "div"]) {
    const el = document.createElement(tag);
    if (tag === "div") el.setAttribute("contenteditable", "true");
    document.body.append(el);
    el.focus();
    expect(document.activeElement).toBe(el);
    await press("Enter");
    el.remove();
  }
  await click("How Scores Work");
  (document.activeElement as HTMLElement).blur();
  await press("Enter");
  expect(find("dialog[open]")).toBeTruthy();
  await click("Close details");
  await render({ blocked: true });
  await press("Enter");
  await render({ active: false });
  await press("Enter");
  await render();
  expect(find(".report")).toBeTruthy();
  await click("Practice");
  expect(practice).toHaveBeenCalledOnce();
  await click("Restart passage");
  expect(title()).toBe("Alpha");
  expect(add).toHaveBeenCalledOnce();
});

it("leaves unfinished bookmarks intact when there is no other eligible passage", async () => {
  const shelf = empty();
  for (const p of passages.slice(1)) {
    const saved = new PageSession(p, readingDefaults, 60);
    saved.type(p.content[0], 0);
    shelf.bookmarks[p.id] = saved.snapshot(10);
  }
  await mount("Complete passage", shelf);
  await complete();
  await press("Enter");
  expect(title()).toBe("Alpha");
  expect(JSON.parse(localStorage.getItem("tp:pages-shelf")!).bookmarks).toEqual(shelf.bookmarks);
  expect(add).toHaveBeenCalledOnce();
});

it("keeps the current timer and typing rules at a saved continuation position", async () => {
  const shelf = empty();
  const saved = new PageSession(passages[1], { ...readingDefaults, stop: true }, 60, 1);
  shelf.bookmarks.b = saved.snapshot(0);
  shelf.recent = ["a", "c", "d"];
  await mount(1, shelf);
  await press("A");
  await advance(1100);
  await press("Enter");
  expect(title()).toBe("Beta");
  expect(find(".pg-caret").textContent).toBe("D");
  expect((find('[aria-label="Timer"]') as HTMLSelectElement).value).toBe("1");
  await press("x");
  expect(add.mock.calls[1][0]).toMatchObject({ hits: 1, errors: 1, mode: "Pages · 1 sec" });
});

it("keeps toolbar shuffle inside the chosen library pool and exposes the results shortcut", async () => {
  await mount();
  await click("Passage library");
  for (const [name, value] of [["Category", "Nature"], ["Difficulty", "Beginner"]]) {
    const select = find('select[aria-label="' + name + '"]') as HTMLSelectElement;
    await act(async () => {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  await click("Open");
  await click("New passage");
  expect(title()).toBe("Beta");
  await press("C");
  await press("D");
  expect(action("New passage").getAttribute("aria-keyshortcuts")).toBe("Enter");
  await press("Enter", { repeat: true });
  expect(add).toHaveBeenCalledOnce();
  await press("Enter");
  expect(title()).toBe("Alpha");
});

it("retains one input per key across layout changes and workspace suspension", async () => {
  const render = await mount();
  await press("A");
  await press("Enter");
  const { defaults } = await import("../src/usePreferences");
  for (const keyboard of [true, false, true]) {
    await render({ p: { ...defaults, keyboard, muted: true } });
    window.dispatchEvent(new Event("resize"));
    expect(find(".pg-caret").textContent).toBe("B");
  }
  await render({ active: false });
  await render();
  await press("B");
  expect(add).toHaveBeenCalledOnce();
  expect(add.mock.calls[0][0]).toMatchObject({ hits: 3, errors: 0 });
});

it("keeps all normalization defaults collapsed and actions outside the scroll region", async () => {
  await mount();
  await click("+ Paste text");
  const editor = find(".pg-editor");
  expect(editor.querySelector("details")!.open).toBe(false);
  expect(editor.querySelectorAll("details input:checked")).toHaveLength(5);
  expect(editor.querySelector(".pg-fields-scroll .pg-end")).toBeNull();
  const input = editor.querySelector("textarea")!;
  for (const value of [" \n\t", "word ".repeat(10000)]) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(action("Start practice").disabled).toBe(!value.trim());
  }
  expect(editor.textContent).toContain("10000 words");
  input.focus();
  await press("Escape");
  expect(find(".pg-editor")).toBeNull();
});
