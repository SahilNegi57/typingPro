// Run after npm run build. Use --review to reproduce the reading sample.
import { build } from "vite";
import { Script } from "node:vm";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const result = await build({
  configFile: false, logLevel: "silent",
  plugins: [{
    name: "prose-measurements",
    transform(code, id) {
      if (id.endsWith("/scripts/selection-metrics.ts"))
        return code + `
          export { generator } from "../src/training/generate";
          export { standard } from "../src/training/model";
          export { validProse, catalog } from "../src/engine/prose";
        `;
    },
  }],
  build: { write: false, target: "es2022",
    lib: { entry: "scripts/selection-metrics.ts", name: "Practice", formats: ["iife"] } },
});
const code = result[0].output[0].code;
const { generator, standard, seeded, validProse, catalog } =
  new Script(`(() => { ${code}\nreturn Practice; })()`).runInThisContext();
const html = readFileSync("dist/index.html");
console.log({ node: process.version, bytes: html.length, gzip: gzipSync(html).length });

for (const difficulty of ["Easy", "Intermediate"]) {
  const setup = { ...standard, difficulty };
  const rng = seeded(20270101);
  const start = performance.now();
  const draw = generator(setup, undefined, rng);
  draw(50);
  const initMs = performance.now() - start;
  const lengths = [10, 25, 50, 100, 250, 500, 17, 34, 73, 50];
  const unique = new Set(), openings = new Set(), exercises = new Set();
  const latency = [], lines = [], samples = new Set();
  let words = 0, commas = 0, periods = 0, unsupported = 0, incomplete = 0;
  let wrongCount = 0, localRepeats = 0, typical = 0;
  const recent = [];
  for (let i = 0; i < 1000; i++) {
    const n = lengths[i % lengths.length];
    const t = performance.now();
    const text = draw(n);
    latency.push(performance.now() - t);
    exercises.add(text);
    const tokens = text.split(" ");
    if (tokens.length !== n) wrongCount++;
    if (!validProse(text, difficulty)) unsupported++;
    if (!/[.!?]$/.test(text)) incomplete++;
    words += tokens.length;
    typical += tokens.filter(w => /^[a-z]{3,8}$/i.test(w.replace(/[^a-z]/gi, ""))).length;
    commas += text.split(",").length - 1;
    periods += text.split(".").length - 1;
    for (const s of text.split(/(?<=[.!?]) /)) {
      unique.add(s);
      if (recent.includes(s)) localRepeats++;
      recent.push(s);
      if (recent.length > 10) recent.shift();
      lines.push(s);
      openings.add(s.toLowerCase().replace(/[,!?.]/g, "").split(" ").slice(0, 3).join(" "));
    }
    if (n === 50 && samples.size < 50) {
      samples.add(tokens.slice(0, 25).join(" "));
      if (samples.size < 50) samples.add(tokens.slice(25).join(" "));
    }
  }
  latency.sort((a, b) => a - b);
  const round = n => Number(n.toFixed(3));
  console.log({ difficulty, words, uniqueExercises: exercises.size, sentences: lines.length,
    unique: unique.size, repeatedPct: round(100 * (1 - unique.size / lines.length)),
    lastTenRepeatPct: round(100 * localRepeats / lines.length), openingTriples: openings.size,
    meanLength: round(words / lines.length), wordsPerComma: round(words / commas),
    wordsPerPeriod: round(words / periods), typicalPct: round(100 * typical / words),
    unsupported, incomplete, wrongCount, initMs: round(initMs),
    medianMs: round(latency[500]), p95Ms: round(latency[949]),
    pools: catalog(difficulty).pools.map(p => p.length) });
  if (process.argv.includes("--review")) {
    [...samples].forEach((s, i) => console.log(i + 1, s));
  }
}
