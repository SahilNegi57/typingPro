// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { bindEdits, deviceType, NativeTyping } from "../src/NativeTyping";
import { Session } from "../src/session";
import { PageSession } from "../src/pages/engine";
import { passages } from "../src/pages/passages";
import { readingDefaults } from "../src/pages/model";

let dispose = () => {};
afterEach(() => {
  dispose();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

function setup(press = vi.fn<(key: string) => void>()) {
  const field = document.body.appendChild(document.createElement("textarea"));
  dispose = bindEdits(field, press);
  field.focus();
  const edit = (inputType: string, data: string | null = null, isComposing = false) => {
    const init = { inputType, data, isComposing, bubbles: true, cancelable: true };
    if (field.dispatchEvent(new InputEvent("beforeinput", init)))
      field.dispatchEvent(new InputEvent("input", init));
  };
  const ime = (type: string, data = "") => field.dispatchEvent(new CompositionEvent(type, { data }));
  return { field, press, edit, ime };
}

it("keeps narrow mouse windows and hybrid laptops out of phone mode", () => {
  expect(deviceType(false, 360, 640, 360, 640)).toBe("desktop");
  expect(deviceType(true, 360, 640, 1366, 768)).toBe("tablet");
  expect(deviceType(true, 768, 420, 768, 1024)).toBe("tablet");
  expect(deviceType(true, 915, 180, 915, 412)).toBe("phone");
});

it("scores committed input once even with keydown, beforeinput and composition echo", () => {
  const { field, edit, ime, press } = setup();
  field.dispatchEvent(new KeyboardEvent("keydown", { key: "x", bubbles: true }));
  edit("insertText", "x");
  ime("compositionstart");
  edit("insertCompositionText", "e", true);
  edit("insertCompositionText", "é", true);
  expect(press).toHaveBeenCalledTimes(1);
  ime("compositionend", "é");
  edit("insertFromComposition", "é");
  edit("insertText", "é");
  expect(press.mock.calls.flat()).toEqual(["x", "é", "é"]);
});

it("drains multi-character edits and restores the deletion anchor", () => {
  const { field, edit, press } = setup();
  const text = "A 1!'“?”".repeat(50);
  edit("insertText", text);
  for (let i = 0; i < text.length; i++) {
    field.value = "";
    edit("deleteContentBackward");
    expect(field.selectionStart).toBe(1);
  }
  expect(press.mock.calls.flat()).toEqual([...text, ...Array(text.length).fill("Backspace")]);
});

it("rejects marked assistance, paste and drop but accepts a replaced symbol and value-only input", () => {
  const { field, edit, press } = setup();
  for (const type of ["insertFromPaste", "insertFromDrop", "insertReplacementText", "insertFromDictation"])
    edit(type, "automatic word");
  edit("insertReplacementText", "’");
  field.value += "ab";
  field.dispatchEvent(new Event("input"));
  expect(press.mock.calls.flat()).toEqual(["’", "a", "b"]);
});

it.each([true, false])("starts Practice on the first commit only, correct=%s", correct => {
  const session = new Session({ mode: "Time", seconds: 30 });
  const { ime, edit, field } = setup(vi.fn(key => session.type(key, 3000)));
  field.blur();
  field.focus();
  ime("compositionstart");
  ime("compositionend");
  edit("deleteContentBackward");
  expect(session.events).toHaveLength(0);
  edit("insertText", correct ? session.blocks[0][0] : "#");
  expect(session.events).toMatchObject([{ ok: correct, ms: 0 }]);
  expect(session.expired(32999)).toBe(false);
  expect(session.expired(33000)).toBe(true);
});

it("lets Pages handle paragraph traversal and reverse deletion", () => {
  const session = new PageSession({ ...passages[0], content: "A\nBC" },
    { ...readingDefaults, enter: true, backspace: true }, "Unlimited");
  const { edit } = setup(vi.fn(key => session.type(key, 3000)));
  edit("insertText", "A");
  edit("insertLineBreak");
  edit("insertText", "B");
  expect(session.position).toBe(3);
  edit("deleteContentBackward");
  edit("deleteContentBackward");
  expect(session.expected).toBe("Enter");
  edit("insertParagraph");
  expect(session.position).toBe(2);
  expect(session.errors).toBe(0);
});

it("ignores unfocused events and releases listeners on unmount", () => {
  const { field, edit, press } = setup();
  field.blur();
  edit("insertText", "a");
  field.focus();
  dispose();
  edit("insertText", "b");
  expect(press).not.toHaveBeenCalled();
});

it("focuses only on tap, follows the visual viewport and restores without reopening", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const viewport = Object.assign(new EventTarget(), { height: 760, offsetTop: 0, scale: 1 });
  vi.stubGlobal("visualViewport", viewport);
  let frame: FrameRequestCallback;
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => { frame = f; return 1; });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  const press = vi.fn();
  act(() => root.render(<main><div className="copy" /><span className="practice-start-tip" />
    <input /><NativeTyping press={press} restore={vi.fn()} /></main>));
  dispose = () => act(() => root.unmount());
  const field = document.querySelector("textarea")!;
  const main = document.querySelector("main")!;
  expect(document.activeElement).not.toBe(field);
  document.querySelector("span")!.click();
  expect(document.activeElement).toBe(field);
  viewport.height = 320;
  viewport.dispatchEvent(new Event("resize"));
  frame!(0);
  expect(main.hasAttribute("data-compact")).toBe(true);
  viewport.height = 760;
  viewport.dispatchEvent(new Event("resize"));
  frame!(1);
  expect(document.activeElement).not.toBe(field);
  expect(main.hasAttribute("data-compact")).toBe(false);
  document.querySelector<HTMLElement>(".copy")!.click();
  expect(document.activeElement).toBe(field);
  const search = document.querySelector("input")!;
  search.focus();
  search.dispatchEvent(new InputEvent("input", { bubbles: true, data: "test" }));
  expect(document.activeElement).toBe(search);
  expect(press).not.toHaveBeenCalled();
});
