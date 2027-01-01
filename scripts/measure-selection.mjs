// node --expose-gc scripts/measure-selection.mjs
import { build } from "vite";
import { Script } from "node:vm";
import { strict as assert } from "node:assert";

// Use Vite's real TypeScript and asset transforms. No production entry imports
// the measurement helpers. Use an in-memory entry to avoid writing to dist.
const result = await build({
  configFile: false,
  logLevel: "silent",
  plugins: [{
    name: "practice-measurements",
    transform(code, id) {
      if (id.endsWith("/scripts/selection-metrics.ts"))
        return code + `
          export * from "../src/engine/selection";
          export { difficulties } from "../src/engine/types";
          export { generator } from "../src/training/generate";
          export { standard } from "../src/training/model";
          export { Session } from "../src/session";
        `;
    },
  }],
  build: {
    write: false,
    target: "es2022",
    lib: { entry: "scripts/selection-metrics.ts", name: "Practice", formats: ["iife"] },
  },
});
const code = result[0].output[0].code;
const {
  generator, standard, Session, difficulties, seeded, alphabet, measureScenes,
  eligible, clearPoolCache, wordSelector, measureSelections,
} = new Script(`(() => { ${code}\nreturn Practice; })()`).runInThisContext();
const drill = { strategy: "words", keys: alphabet };
const setup = { ...standard, difficulty: "Expert", content: "Selected Keys" };
const findings = { node: process.version, selections: {}, scenes: {}, examples: {}, times: {} };
for (const difficulty of difficulties) {
  const restricted = () => generator({ ...setup, difficulty }, drill, seeded());
  const next = wordSelector(eligible(difficulty), seeded());
  findings.selections[difficulty] = {
    unrestricted: measureSelections(n => Array.from({ length: n }, next).join(" "), false),
    letters: measureSelections(restricted(), true),
  };
  findings.examples[difficulty] = restricted()(10);
}
const original = Math.random;
try {
  for (const difficulty of ["Easy", "Intermediate"]) {
    const common = { ...standard, difficulty };
    const draw = generator(common, undefined, seeded());
    let session;
    Math.random = seeded();
    findings.scenes[difficulty] = {
      continuous: measureScenes(() => draw(50), 240),
      shuffle: measureScenes(() => {
        session = new Session({ mode: "Words", setup: common, count: 25 }, session);
        return session.blocks[0];
      }, 480),
      example: draw(25),
    };
  }
} finally {
  Math.random = original;
}

function timed(n) {
  const start = performance.now();
  const draw = generator(setup, drill, seeded());
  const blocks = n === 10000
    ? Array.from({ length: 200 }, () => draw(50))
    : [draw(n)];
  const elapsed = performance.now() - start;
  assert.equal(blocks.join(" ").split(" ").length, n);
  return elapsed;
}
function stats(samples) {
  samples.sort((a, b) => a - b);
  const at = p => +samples[Math.ceil(samples.length * p) - 1].toFixed(4);
  return { median: at(0.5), p95: at(0.95) };
}
for (const n of [25, 50, 100, 250, 500, 1000, 10000]) {
  const cold = [], warm = [];
  for (let i = 0; i < 51; i++) {
    clearPoolCache();
    cold.push(timed(n));
    warm.push(timed(n));
  }
  findings.times[n] = { cold: stats(cold), warm: stats(warm) };
}
const cached = eligible("Expert", alphabet);
findings.cacheHits = Array.from({ length: 1000 }, () =>
  eligible("Expert", alphabet.split("").reverse().join("")) === cached,
).filter(Boolean).length;

function heap() {
  global.gc();
  return process.memoryUsage().heapUsed;
}
if (global.gc) {
  const baseline = heap();
  const recent = [];
  const draw = wordSelector(cached, seeded(), recent);
  for (let i = 0; i < 10000; i++) draw();
  const after10k = heap();
  for (let i = 0; i < 90000; i++) draw();
  const after100k = heap();
  draw();
  const memory = { after10k, after100k, baseline, recent: recent.length };
  Math.random = seeded();
  const session = new Session({ mode: "Keys", seconds: null, setup, drill });
  Math.random = original;
  for (let block = 0; block < 200; block++) {
    for (const key of session.blocks[block] + " ") session.press(key, 0);
    if (block === 19 || block === 199) {
      memory[(block + 1) * 50] = {
        heap: heap(), blocks: session.blocks.length, hits: session.events.length,
        characters: session.blocks.reduce((n, b) => n + b.length, 0),
      };
    }
  }
  findings.memory = memory;
}
console.log(JSON.stringify(findings, null, 2));
