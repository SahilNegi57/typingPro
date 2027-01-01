// @vitest-environment jsdom
import { act } from "react";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { isStudyLink } from "../src/studyLinks";

// The rest of the suite runs the real dev entry, including studyUI.test.ts.
vi.mock("#study-mode", () => import("../src/StudyPreview"));

beforeAll(async () => {
  vi.stubGlobal("__STUDY_ENABLED__", false);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async () => new Response());
  localStorage.setItem("study", "existing data");
  sessionStorage.setItem("studyDocument", "original");
  history.replaceState({ document: "old" }, "", "/?mode=study#/study/document/1");
  document.title = "hillType – Free Typing Test & Typing Practice";
  document.body.innerHTML = '<div id="root"></div>';
  await act(async () => { await import("../src/main"); });
});
afterAll(() => vi.unstubAllGlobals());

it("routes public document links to a keyboard-accessible notice without touching saved data", async () => {
  const notice = () => {
    expect(document.title).toBe("hillType — Study");
    expect(document.querySelector(".top-nav [aria-current] .soon-badge")?.textContent).toBe("Soon");
    expect(document.activeElement?.textContent).toBe("Study Mode");
    expect(document.querySelector(".study-notice")?.textContent).toContain("Coming Soon");
    expect(document.querySelector("input[type=file], textarea, .study-space, .st-reference")).toBeNull();
  };
  notice();
  await act(async () => document.querySelector<HTMLButtonElement>(".study-notice button")!.click());
  expect(isStudyLink()).toBe(false);
  expect(document.title).toBe("hillType – Free Typing Test & Typing Practice");
  expect(document.querySelector(".training .copy")).toBeTruthy();
  await act(async () => document.querySelector(".soon-badge")!.closest("button")!.click());
  notice();
  await act(async () => {
    history.replaceState(null, "", "#practice");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(document.querySelector(".training .copy")).toBeTruthy();
  await act(async () => {
    history.replaceState({ document: "old" }, "", "#study");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  notice();
  expect(localStorage.getItem("study")).toBe("existing data");
  expect(sessionStorage.getItem("studyDocument")).toBe("original");
});
