// Run after npm run build. The reporting code is excluded from the application.
import { build } from "vite";
import { Script } from "node:vm";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const buildResult = await build({
  configFile: false, logLevel: "silent",
  plugins: [{
    name: "audit-engine",
    transform(code, id) {
      if (id.endsWith("/scripts/selection-metrics.ts")) return code + `
        export { standard, levels } from "../src/training/model";
        export { generator, keyError } from "../src/training/generate";
        export { catalog, validProse } from "../src/engine/prose";
        export { banks } from "../src/engine/vocabulary";
        export { topics } from "../src/engine/grammar/topics";
      `;
    },
  }],
  build: { write: false, target: "es2022",
    lib: { entry: "scripts/selection-metrics.ts", name: "Engine", formats: ["iife"] } },
});
const code = buildResult[0].output[0].code;
const script = new Script(`(() => { ${code}\nreturn Engine; })()`);
const { standard, levels, generator, seeded, catalog, validProse, banks, topics, keyError } = script.runInThisContext();
const html = readFileSync("dist/index.html");
const seeds = [20270101, 71237, 38111];
const result = { node: process.version, seeds, bytes: html.length, gzip: gzipSync(html).length };
const lexicon = new Set(Object.values(banks).flat());
const sizes = [10,25,50,75,100,150,250,500,17,34,73,50];
const round = n => +n.toFixed(3);
const sentences = text => text.split(/(?<=[.?!]) /);
const shape = text => sentences(text).map(s => s.at(-1) + Math.floor(s.split(" ").length / 4)
  + (s.includes(",") ? "c" : "")).join("");
const pct = (a, b) => round(100 * a / b);
const sample = {};
for (const difficulty of levels) {
  const setup = { ...standard, difficulty };
  const prose = ["Easy", "Intermediate"].includes(difficulty);
  const unique = new Set(), openings = new Set(), paragraphs = new Set(), vocab = new Set();
  const exercises = new Set(), shapes = new Set(), marks = {}, placement = {};
  const distribution = Object.fromEntries(topics.map(t => [t, 0]));
  let wrong = 0, incomplete = 0, unsupported = 0, nearby = 0, total = 0, chars = 0, capitals = 0, lineCount = 0;
  const examples = new Set();
  const times = [];
  for (const seed of seeds) {
    const draw = generator(setup, undefined, seeded(seed));
    const recent = [];
    for (let i = 0; i < 360; i++) {
      const n = sizes[i % sizes.length];
      const start = performance.now();
      const text = draw(n);
      times.push(performance.now() - start);
      const words = text.split(" ");
      exercises.add(text);
      if (n !== words.length) wrong++;
      if (!/^[!-~]+( [!-~]+)*$/.test(text) ||
        (difficulty === "Beginner" && !/^[a-z]{1,5}( [a-z]{1,5})*$/.test(text)) ||
        (prose && !validProse(text, difficulty))) unsupported++;
      if ((prose && !/[.?!]$/.test(text)) || (difficulty === "Advanced" && !text.endsWith("."))
          || (difficulty === "Expert" && !/([;}]|token: \S+)$/.test(text))) incomplete++;
      total += words.length;
      for (const w of words) {
        const base = w.toLowerCase().replace(/[^a-z'-]/g, "");
        if (base) vocab.add(base);
        chars += base.length;
      }
      capitals += (text.match(/[A-Z]/g) ?? []).length;
      for (const m of text.match(/[^a-zA-Z0-9 ]/g) ?? []) marks[m] = (marks[m] ?? 0) + 1;
      if (n === 25 || n === 50) {
        for (let j = 0; j < n; j += 25) {
          const p = words.slice(j, j + 25).join(" ");
          if (examples.size < (prose ? 50 : 6)) examples.add(p);
          if (!prose) continue;
          paragraphs.add(p);
          shapes.add(shape(p));
          const topic = catalog(difficulty).contexts.get(p);
          distribution[topic] = (distribution[topic] ?? 0) + 1;
          sentences(p).forEach((line, pos) => {
            if (line.endsWith("?")) placement[pos+1] = (placement[pos+1] ?? 0) + 1;
          });
        }
      }
      if (prose || difficulty === "Advanced") {
        for (const line of sentences(text)) {
          unique.add(line);
          lineCount++;
          openings.add(line.toLowerCase().replace(/[,.?!]/g, "").split(" ").slice(0,3).join(" "));
          if (recent.includes(line)) nearby++;
          recent.push(line);
          if (recent.length > 10) recent.shift();
        }
      }
    }
  }
  assert.equal(wrong + incomplete + unsupported, 0, difficulty);
  sample[difficulty] = [...examples];
  times.sort((a,b) => a-b);
  result[difficulty] = { requests: times.length, distinctExercises: exercises.size,
    total, meanLettersPerGroup: round(chars/total), vocabulary: vocab.size,
    bankWords: [...vocab].filter(w => lexicon.has(w)).length,
    uppercasePer100: pct(capitals,total), marks, wrong, unsupported, incomplete,
    median: round(times[540]), p95: round(times[1025]),
    ...(lineCount ? { sentences: lineCount, distinctSentences: unique.size,
      openingTriples: openings.size, globalRepeatPct: pct(lineCount-unique.size,lineCount),
      nearbyRepeatPct: pct(nearby,lineCount), meanSentence: round(total/lineCount),
      wordsPerComma: round(total/marks[","]), wordsPerPeriod: round(total/marks["."]) } : {}),
    ...(prose ? { questionPct: pct(marks["?"] ?? 0,lineCount), placement,
      available25: catalog(difficulty).pools[25].length, distinct25: paragraphs.size,
      shapes: shapes.size, distribution,
      reachableSentences: new Set(catalog(difficulty).pools.flat().flatMap(sentences)
        .map(s=>s.toLowerCase().replace(/[^a-z ]/g,""))).size } : {}),
  };
}
let checked = 0, sparse = 0;
for (const difficulty of levels) {
  for (const keys of ["abcdefghijklmnopqrstuvwxyz", "asdfghjkl", "qwertyuiop", "zxcvbnm",
    "qwertasdfgzxcvb", "yuiophjklnm", "qzx", "a", "thela", "asdf", ""]) {
    const setup = { ...standard, difficulty, content: "Selected Keys" };
    for (const strategy of ["custom", "weak", "spacing", "words"]) {
      const drill = { keys, strategy };
      if (keyError(setup, drill)) {
        assert.ok(!keys || strategy === "words");
        assert.throws(()=>generator(setup, drill));
        sparse++;
        continue;
      }
      const draw = generator(setup, drill, seeded(77));
      for (const n of [1, 2, 3, 5, 10, 15, 25, 50, 75, 100, 150, 250, 500, 1000, 10000]) {
        const text = draw(n);
        assert.equal(text.split(" ").length, n);
        assert.ok([...text].every(c=>c === " " || keys.includes(c)));
        checked++;
      }
    }
  }
}
result.keyboard = {checked, sparse, violations: 0};
console.log(JSON.stringify({result,sample},null,2));
