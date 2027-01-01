// node --expose-gc scripts/measure-grammar.mjs
import { buildSync } from "esbuild";
import { Script } from "node:vm";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

if (!global.gc) throw Error("Run with --expose-gc");
function bundle(entry, external = []) {
  return buildSync({ entryPoints: [entry], external, bundle: true, write: false,
    minify: true, format: "cjs", target: "es2022" }).outputFiles[0].text;
}
function compile(code) {
  return new Script("(function(module, require) {" + code + "\nreturn module.exports;})").runInThisContext();
}
// Reuse one instance of the W1/W2 dependencies for every measurement.
const engine = compile(bundle("src/engine/index.ts"))({}, () => { throw Error("unexpected import"); });
const code = bundle("src/engine/grammar/index.ts", ["../vocabulary", "../selection", "../types"]);
const load = compile(code);
function init() {
  return load({}, name => {
    if (!["../vocabulary", "../selection", "../types"].includes(name)) throw Error(name);
    return engine;
  });
}
const g = init();
const issues = g.inspectGrammar();
if (issues.length) throw Error(issues.join(", "));
const roles = Object.fromEntries(Object.entries(g.lemmas).map(([role, list]) =>
  [role, { lemmas: list.length, surfaces: g.entries.filter(e => e.role === role).length }]));
const surfaces = new Set(g.entries.map(e => e.word));
const bank = new Set(engine.wordsThrough("Expert"));
const times = [];
for (let i = 0; i < 25; i++) {
  const t = performance.now();
  init();
  if (i >= 4) times.push(performance.now() - t);
}
global.gc();
const start = process.memoryUsage().heapUsed;
const copies = Array.from({ length: 30 }, init);
global.gc();
const heapBytes = Math.round((process.memoryUsage().heapUsed - start) / copies.length);
const html = readFileSync("dist/index.html");
console.log({ node: process.version, roles, surfaces: surfaces.size,
  reused: [...surfaces].filter(w => bank.has(w)).length,
  pluralForms: Object.values(g.nouns).filter(Boolean).length,
  verbSlotsIncludingBase: Object.keys(g.verbs).length * 4 + 3,
  topics: g.topics.length, actions: g.actions.length, modifiers: g.modifiers.length,
  medianInitMs: times.sort((a, b) => a - b)[10], heapBytes,
  moduleBytes: Buffer.byteLength(code), moduleGzip: gzipSync(code).length,
  htmlBytes: html.length, htmlGzip: gzipSync(html).length });
