import { expect, it } from "vitest";
import config from "../vite.config.js";

it.each([
  ["serve", "development", true, "dist"],
  ["build", "production", false, "dist"],
  ["build", "staging", false, "dist"],
  ["build", "study", true, "dist-study"],
] as const)("selects one Study entry for %s in %s", (command, mode, enabled, dir) => {
  const options = config({ command, mode });
  expect(options.define.__STUDY_ENABLED__).toBe(enabled);
  expect(options.build.outDir).toBe(dir);
  expect(options.resolve.alias["#study-mode"].replaceAll("\\", "/")).toMatch(
    enabled ? /\/study\/StudyMode\.tsx$/ : /\/StudyPreview\.tsx$/,
  );
  expect(options.plugins[0].name).toBe(enabled ? "inline-worker-escapes" : "public-study-isolation");
});

it("rejects accidental public imports of Study code, styles and document dependencies", () => {
  const guard = config({ command: "build", mode: "production" }).plugins[0];
  const check = (id: string) =>
    guard.moduleParsed.call({ error: (message: string) => { throw Error(message); } }, { id });
  for (const id of [
    "/src/study/Workspace.tsx", "/src/study/study.css", "/src/study/pdf.worker.ts?worker&inline",
    "C:\\repo\\node_modules\\pdfjs-dist\\build\\pdf.min.mjs?raw", "/node_modules/fflate/esm/browser.js",
  ]) expect(() => check(id)).toThrow(/Study dependency/);
  expect(() => check("/src/StudyPreview.tsx")).not.toThrow();
});
