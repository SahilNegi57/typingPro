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
