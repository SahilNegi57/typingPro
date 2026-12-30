import { banks } from "../src/engine/vocabulary";
import { difficulties } from "../src/engine/types";

export const alphabet = "abcdefghijklmnopqrstuvwxyz";

export function seeded(seed = 20261231) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const owner = new Map<string, number>();
difficulties.forEach((level, i) => {
  for (const word of banks[level]) owner.set(word, i);
});

// Observe real generator output across block boundaries, independent of
// the selector's internal accounting.
export function measureSelections(draw: (count: number) => string, lettersOnly: boolean) {
  const unique = new Set<string>();
  const counts = difficulties.map(() => 0);
  const recent: string[] = [];
  const valid = lettersOnly ? /^[a-z]+$/ : /^[a-z]+(?:['-][a-z]+)*$/;
  let consecutive = 0, repeats = 0, forbidden = 0, invalid = 0, length = 0;
  for (let block = 0; block < 2000; block++) {
    const words = draw(50).split(" ");
    if (words.length !== 50) throw Error("Incorrect block length");
    for (const word of words) {
      const bank = owner.get(word);
      if (bank === undefined) invalid++;
      else counts[bank]++;
      if (!valid.test(word)) forbidden++;
      const key = word.toLowerCase();
      if (recent.at(-1) === key) consecutive++;
      if (recent.includes(key)) repeats++;
      recent.push(key);
      if (recent.length > 20) recent.shift();
      unique.add(key);
      length += word.length;
    }
  }
  const coverage = [...alphabet].filter(c => [...unique].some(w => w.includes(c))).join("");
  return { counts, unique: unique.size, consecutive, repeats, mean: length / 100000,
    coverage, forbidden, invalid };
}

export function measureScenes(draw: () => string, draws: number) {
  const unique = new Set<string>();
  const recent: string[] = [];
  let openings = 0, adjacent = 0, repeats = 0, cycles = 0, prior = "";
  const cycle = new Set<string>();
  for (let i = 0; i < draws; i++) {
    const block = draw().split(" ");
    if (block.length % 25) throw Error("Partial scene");
    for (let start = 0; start < block.length; start += 25) {
      const scene = block.slice(start, start + 25).join(" ");
      if (!start) {
        const opening = scene.split(".")[0];
        if (opening === prior) openings++;
        prior = opening;
      }
      if (scene === recent.at(-1)) adjacent++;
      if (recent.includes(scene)) repeats++;
      recent.push(scene);
      if (recent.length > 5) recent.shift();
      unique.add(scene);
      cycle.add(scene);
      if ((start / 25 + 1 + i * block.length / 25) % 24 === 0) {
        if (cycle.size === 24) cycles++;
        cycle.clear();
      }
    }
  }
  return { unique: unique.size, cycles, openings, adjacent, repeats };
}
