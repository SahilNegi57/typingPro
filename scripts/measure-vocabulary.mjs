// Run from the project root with node scripts/measure-vocabulary.mjs
import { Script } from "node:vm";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const result = await build({
  configFile: false,
  logLevel: "silent",
  build: {
    write: false,
    target: "es2022",
    lib: { entry: "src/engine/index.ts", name: "TypingContent", formats: ["iife"] },
  },
});
const code = result[0].output[0].code;
const script = new Script(`(() => { ${code}\nreturn TypingContent; })()`);
const { banks, metadata, inspectVocabulary } = script.runInThisContext();
const report = inspectVocabulary(banks);
console.log(JSON.stringify(report, null, 2));
if (report.issues.length) process.exitCode = 1;

// Warm medians exclude file I/O, compilation and the build. Each evaluation
// recreates the word arrays and metadata indexes. Never run this in Practice.
function median(run) {
  const timings = [];
  for (let i = 0; i < 25; i++) {
    const start = performance.now();
    run();
    if (i >= 4) timings.push(performance.now() - start);
  }
  return timings.sort((a, b) => a - b)[10];
}
const queries = ["home", "algorithm", "walk", "we're", "absent-word", "compiler"];
let hits = 0;
console.log({
  node: process.version,
  isolatedBytes: Buffer.byteLength(code),
  isolatedGzipBytes: gzipSync(code).length,
  initializationMs: median(() => script.runInThisContext()),
  validationMs: median(() => inspectVocabulary(banks)),
  metadata100kMs: median(() => {
    for (let i = 0; i < 100000; i++) {
      if (metadata(queries[i % queries.length])) hits++;
    }
  }),
  hits,
});
