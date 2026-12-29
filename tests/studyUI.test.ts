// @vitest-environment jsdom
import { act } from "react";
import { expect, it, beforeAll, afterAll, vi } from "vitest";
import { docxText } from "../src/study/docx";
import { docx } from "./studyFixtures.js";

const find = (selector: string) =>
  document.querySelector<HTMLElement>(selector)!;
async function click(name: string) {
  const btn = [...document.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === name,
  );
  expect(btn, name).toBeDefined();
  await act(async () => btn!.click());
}
async function type(selector: string, value: string) {
  const field = find(".study " + selector);
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(field),
    "value",
  )!.set!;
  await act(async () => {
    setter.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
function file(name: string, text: string) {
  return {
    name,
    size: text.length,
    arrayBuffer: async () => new TextEncoder().encode(text).buffer,
  };
}
async function select(...files: unknown[]) {
  const input = find(".study input[type=file]");
  Object.defineProperty(input, "files", { configurable: true, value: files });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

beforeAll(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async () => new Response());
  document.body.innerHTML = '<div id="root"></div>';
  await act(async () => {
    await import("../src/main");
  });
  await click("Study");
});
afterAll(() => vi.unstubAllGlobals());

it("uses the shared navigation and highlights Study", () => {
  expect(
    [...document.querySelectorAll(".top-nav nav button")].map(
      (b) => b.textContent,
    ),
  ).toEqual(["Practice", "Pages", "Study", "Progress"]);
  expect(find(".top-nav [aria-current]").textContent).toBe("Study");
});

it("extracts DOCX text, entities and paragraphs", () => {
  expect(docxText(docx())).toBe("First & second\n\nNext\nline");
});

it("rejects blank paste and recovers with multiline text", async () => {
  await click("Paste Text");
  const shortcut = new KeyboardEvent("keydown", {
    key: "k",
    code: "KeyK",
    altKey: true,
    bubbles: true,
    cancelable: true,
  });
  expect(find(".study textarea").dispatchEvent(shortcut)).toBe(true);
  await type("textarea", "  ");
  await click("Continue");
  expect(find(".study [role=alert]").textContent).toMatch(/Add some text/);
  await type("textarea", "One\nTwo");
  expect(find(".study-counts").textContent).toContain("2 words · 7 characters");
  await click("Continue");
  expect(find(".study pre").textContent).toBe("One\nTwo");
  await click("Remove");
});

it("keeps titled notes through tab changes and displays a safe preview", async () => {
  await click("Write Notes");
  await type("input[placeholder]", "Biology");
  await type("textarea", "<script>test</script>");
  await click("Practice");
  await click("Study");
  await click("Continue");
  expect(find(".study h1").textContent).toBe("Biology");
  expect(find(".study pre").textContent).toBe("<script>test</script>");
  expect(find(".study script")).toBeNull();
  await click("Remove");
});

it("handles multi-drop, successful drop, removal and repeated selection", async () => {
  const note = file("notes.txt", "Hello");
  for (const files of [[note, note], [note]]) {
    const event = Object.assign(
      new Event("drop", { bubbles: true, cancelable: true }),
      { dataTransfer: { files, types: ["Files"] } },
    );
    await act(async () => {
      find(".study-drop").dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    if (files.length === 2)
      expect(find(".study [role=alert]").textContent).toMatch(/one document/);
  }
  for (let i = 0; i < 2; i++) {
    expect(find(".study pre").textContent).toBe("Hello");
    await click("Remove");
    await select(note);
  }
  await click("Remove");
});

it("recovers from errors and ignores a superseded asynchronous read", async () => {
  await select(file("bad.pdf", "broken"));
  expect(find(".study [role=alert]").textContent).toMatch(/valid PDF/);
  const slow = Promise.withResolvers<ArrayBuffer>();
  await select({ name: "slow.txt", size: 3, arrayBuffer: () => slow.promise });
  expect(find(".study [role=status]")).toBeTruthy();
  await select(file("fast.txt", "Latest"));
  await act(async () => slow.resolve(new TextEncoder().encode("Old").buffer));
  expect(find(".study pre").textContent).toBe("Latest");
  await click("Remove");
});

it("keeps the previous document when replacement is cancelled", async () => {
  const original = "paragraph\n".repeat(100);
  await select(file("original.txt", original));
  expect(find(".study pre").textContent).toHaveLength(451);
  await click("Inspect text");
  expect(find(".study pre").textContent).toBe(original);
  const slow = Promise.withResolvers<ArrayBuffer>();
  await select({ name: "slow.txt", size: 3, arrayBuffer: () => slow.promise });
  await click("Cancel");
  await act(async () => slow.resolve(new TextEncoder().encode("New").buffer));
  await click("Back to input");
  await click("Return to document");
  expect(find(".study h1").textContent).toBe("original.txt");
  await click("Remove");
});

function key(key: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
}
function control(name: string) {
  act(() => find('.study button[aria-label="' + name + '"]').click());
}
async function sessions() {
  await select(file("sessions.txt", "ab cd ef"));
  const selectLength = find(
    ".study [aria-label='Session length']",
  ) as HTMLSelectElement;
  act(() => {
    selectLength.value = "Custom";
    selectLength.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await type("input[type=number]", "1");
}
async function discard() {
  const dialog = vi.spyOn(window, "confirm").mockReturnValue(true);
  await click("Remove");
  dialog.mockRestore();
}

it("types an uploaded file with corrections, pause, restart, automatic continuation and a final report", async () => {
  await sessions();
  await click("Start Typing");
  key("x");
  expect(find(".study .wrong").textContent).toBe("a");
  key("Backspace");
  expect(find(".study .caret").textContent).toBe("a");
  key("a");
  control("Pause");
  act(() =>
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "b", repeat: true }),
    ),
  );
  expect(find(".study .caret").textContent).toBe("b");
  control("Resume");
  const dialog = vi.spyOn(window, "confirm").mockReturnValue(true);
  control("Restart");
  dialog.mockRestore();
  expect(find(".study .caret").textContent).toBe("a");
  key("a");
  control("Pause");
  key("b");
  expect(find(".st-notice").textContent).toContain("Session 1/3 completed");
  expect(find(".study .caret").textContent).toBe("c");
  await click("Don’t show again");
  expect(find(".st-notice")).toBeNull();
  key("c");
  key("d");
  expect(find(".st-notice")).toBeNull();
  key("e");
  key("f");
  expect(find(".st-results h1").textContent).toBe("Document completed");
  expect(find(".st-progress").textContent).toBe("100%");
  await click("View Detailed Report");
  expect(find(".st-list").children.length).toBe(4);
  expect(localStorage.getItem("tp:studyOptions")).not.toContain("sessions.txt");
  await click("Return to Document");
  await discard();
});

function setting(label: string) {
  const el = [
    ...document.querySelectorAll<HTMLElement>(".st-options label"),
  ].find((x) => x.textContent === label)!;
  act(() => el.querySelector("input")!.click());
}
it("supports manual continuation, distraction-free override and notification restoration", async () => {
  localStorage.removeItem("tp:studyOptions");
  await sessions();
  control("Study settings");
  setting("Auto-continue");
  await click("Done");
  await click("Start Typing");
  key("a");
  key("b");
  expect(find(".st-results h1").textContent).toContain("Session 1/3");
  await click("Continue");
  control("Study settings");
  setting("Distraction-Free");
  await click("Done");
  key("c");
  key("d");
  expect(find(".st-notice")).toBeNull();
  expect(find(".study .caret").textContent).toBe("e");
  control("Return to Document");
  control("Study settings");
  setting("Distraction-Free");
  setting("Auto-continue");
  await click("Done");
  await discard();
  await sessions();
  await click("Start Typing");
  key("a");
  expect(find(".study.quiet .st-context")).toBeTruthy();
  key("b");
  expect(find(".st-notice")).toBeTruthy();
  control("Dismiss notification");
  key("c");
  key("d");
  expect(find(".st-notice")).toBeTruthy();
  control("Dismiss notification");
  expect(find(".st-notice")).toBeNull();
  control("Return to Document");
  await discard();
});

it("saves edits, preserves them across tabs and keeps the source unchanged", async () => {
  await select(file("chapter.txt", "One two three"));
  await click("Preview & Edit");
  await type("textarea", "One four three");
  await click("Practice");
  await click("Study");
  expect((find(".st-editor textarea") as HTMLTextAreaElement).value).toBe(
    "One four three",
  );
  await click("Save Changes");
  await click("Original");
  expect(find(".st-prepare pre").textContent).toBe("One two three");
  await click("Cleaned · edited");
  expect(find(".st-prepare pre").textContent).toBe("One four three");
  await click("Customize Cleaning");
  setting("Convert to lowercase");
  const cancel = vi.spyOn(window, "confirm").mockReturnValue(false);
  await click("Apply cleaning");
  expect(cancel).toHaveBeenCalledOnce();
  cancel.mockRestore();
  await click("Cancel");
  expect(find(".st-prepare pre").textContent).toBe("One four three");
  await discard();
});

it("leaves skipped sessions incomplete and resumes the first gap", async () => {
  await sessions();
  await click("Start Typing");
  key("a");
  await click("Session 1/3");
  await type("input[type=number]", "3");
  act(() => find(".st-list button").click());
  key("e");
  key("f");
  expect(find(".st-progress").textContent).toBe("50%");
  await click("Continue unfinished material");
  expect(find(".study .caret").textContent).toBe("b");
  key("b");
  key("c");
  key("d");
  expect(find(".st-progress").textContent).toBe("100%");
  await click("Return to Document");
  await discard();
});

it("keeps the caret through Study dialogs, view changes, IME and automatic control hiding, and stops accepting input on completion", async () => {
  localStorage.removeItem("tp:studyOptions");
  localStorage.removeItem("tp:settings");
  await select(file("note.txt", "a é!2z"));
  await click("Continuous");
  await click("Start Typing");
  const caret = () => find(".study .caret")?.textContent;
  const view = (value: string) => {
    const select = find(
      ".study [aria-label='Reference view']",
    ) as HTMLSelectElement;
    act(() => {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  key("a");
  control("Study settings");
  key("x");
  expect(caret()).toBe(" ");
  await click("Done");
  expect(document.activeElement).toBe(find(".st-typing-input"));
  key(" ");
  expect(caret()).toBe("é");
  await click("Continuous");
  key("x");
  act(() => find(".st-list button").click());
  expect(caret()).toBe("é");
  const input = find(".st-typing-input");
  act(() => {
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "e",
        isComposing: true,
        bubbles: true,
      }),
    );
    input.dispatchEvent(
      new CompositionEvent("compositionend", {
        data: "e\u0301",
        bubbles: true,
      }),
    );
    input.dispatchEvent(
      new InputEvent("input", {
        data: "é",
        inputType: "insertCompositionText",
        bubbles: true,
      }),
    );
  });
  expect(caret()).toBe("!");
  view("Split View");
  const fold = find(".study .keyboard-fold");
  expect(fold.hasAttribute("inert")).toBe(true);
  control("Show keyboard");
  expect(fold.hasAttribute("inert")).toBe(false);
  expect(find('.study .board [aria-label="1"]').matches(".expected")).toBe(true);
  control("Hide keyboard");
  expect(find(".study .keyboard-fold")).toBe(fold);
  expect(fold.hasAttribute("inert")).toBe(true);
  expect(caret()).toBe("!");
  expect(find(".study .pause-hint")).toBeNull();
  view("Reference View");
  key("!");
  expect(caret()).toBeUndefined();
  view("Typing Only");
  expect(caret()).toBe("!");
  expect(find(".study .pause-hint")).toBeTruthy();
  control("Show keyboard");
  control("Study settings");
  await click("Reactive");
  await click("Done");
  expect(document.querySelector(".study .board .expected")).toBeNull();
  view("Split View");
  expect(document.querySelector(".study .board .expected")).toBeNull();
  control("Study settings");
  await click("Both");
  await click("Done");
  expect(find('.study .board [aria-label="1"]').matches(".expected")).toBe(true);
  view("Typing Only");
  control("Hide keyboard");
  key("!");
  expect(find(".study.quiet .metrics")).toBeTruthy();
  act(() => {
    window.dispatchEvent(new Event("blur"));
  });
  expect(find(".study .pause-hint").textContent).toContain(
    "Start typing to resume",
  );
  key("2");
  expect(caret()).toBe("z");
  key("Escape");
  expect(find(".study .pause-hint")).toBeTruthy();
  control("Show keyboard");
  act(() => find('.study .board [aria-label="z"]').click());
  expect(find(".st-results h1").textContent).toBe("Document completed");
  key("a");
  expect(find(".st-typing")).toBeNull();
  expect(find(".st-progress").textContent).toBe("100%");
  await click("Return to Document");
  await discard();
});

it("keeps the editor draft intact while comparing additions and removals", async () => {
  await select(file("chapter.txt", "Campus hiring 2027"));
  await click("Preview & Edit");
  await type("textarea", "campus hiring");
  await click("Preview Changes");
  expect(find(".st-compare del").textContent).toBe("Campus");
  expect(find(".st-compare ins").textContent).toBe("campus");
  expect(find(".st-comparison [role=status]").textContent).toContain(
    "−3 removed · +1 added",
  );
  await click("Back to editing");
  expect((find(".st-editor textarea") as HTMLTextAreaElement).value).toBe(
    "campus hiring",
  );
  await click("Save Changes");
  await discard();
});
