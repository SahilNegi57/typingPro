import { difficulties, type Difficulty } from "./types";
import { vocabulary, technical } from "./vocabulary/legacy";
import { banks } from "./vocabulary";

export const weights: Record<Difficulty, readonly number[]> = {
  Beginner: [100, 0, 0, 0, 0],
  Easy: [40, 60, 0, 0, 0],
  Intermediate: [25, 35, 40, 0, 0],
  Advanced: [15, 20, 35, 30, 0],
  Expert: [10, 15, 25, 20, 30],
};

export interface Pool {
  readonly weight: number;
  readonly words: readonly string[];
}

const cache = new Map<string, readonly Pool[]>();
export const cacheLimit = 16;

// Only these two Custom settings affect the underlying word pool.
export interface CustomPool {
  vocabulary: string;
  length: string;
}

const challenging =
  "axis byte code core data disk echo edge flux grid hash heap host icon idle iris item java lens link load loop mass mode node path peak port rate risk scan slot task unit user view wave wire zone abstract analogy argument assess balance channel circuit command concept context control convert culture design develop digital dynamic economy element engine feature formula history improve inspect insight install logic method pattern process project quality science service signal system theory"
    .split(" ")
    .concat(technical);
export function wordPool(r: CustomPool) {
  return (r.vocabulary === "Challenging" ? challenging : vocabulary).filter(
    (w) => {
      const n = w.length;
      return r.length === "Short"
        ? n <= 4
        : r.length === "Medium"
          ? n >= 5 && n <= 7
          : r.length === "Long"
            ? n >= 8
            : true;
    },
  );
}
export function eligible(level: Difficulty | "Custom", keys?: string, custom?: CustomPool) {
  const letters = keys === undefined ? undefined : [...new Set(keys)].sort().join("");
  const id = JSON.stringify([level, letters, custom?.vocabulary, custom?.length]);
  const previous = cache.get(id);
  if (previous) {
    cache.delete(id);
    cache.set(id, previous);
    return previous;
  }
  const pools: Pool[] = [];
  const allowed = letters === undefined ? null : new Set(letters);
  function add(words: readonly string[], weight: number) {
    if (!weight) return;
    const matches = allowed ? words.filter(word => {
      for (const letter of word) if (!allowed.has(letter)) return false;
      return true;
    }) : words;
    if (matches.length) pools.push(Object.freeze({ weight, words: Object.freeze(matches) }));
  }
  if (level === "Custom") {
    if (!custom) throw Error("Missing Custom word rules");
    add([...new Set(wordPool(custom))], 100);
  } else {
    difficulties.forEach((name, i) => add(banks[name], weights[level][i]));
  }
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
  cache.set(id, Object.freeze(pools));
  return pools;
}

export function clearPoolCache() {
  cache.clear();
}

// Each exercise owns its decks. Every canonical word belongs to one deck.
// Draw without replacement and recycle only after
// the global recent window releases a word, even at cycle boundaries.
export function wordSelector(
  pools: readonly Pool[],
  random: () => number = Math.random,
  recent: string[] = [],
  allowEarlyRepeats = false,
  previousOpening = "",
) {
  const size = pools.reduce((n, pool) => n + pool.words.length, 0);
  if (!size) throw new RangeError("No eligible words");
  const limit = Math.min(allowEarlyRepeats ? 1 : 20, size - 1);
  type Deck = { weight: number; ready: string[]; recycled: string[] };
  const decks: Deck[] = [];
  const blocked: Deck[] = [];
  const prior = recent.splice(0);
  // A new shuffle of a tiny pool would otherwise replay the exact same
  // rotation forever. Restart and continuous draws retain the full window.
  if (previousOpening && limit) {
    if (size <= 21) prior.length = 0;
    prior.push(previousOpening);
  }
  const excluded = new Set(limit ? prior.slice(-limit).map(word => word.toLowerCase()) : []);
  const owners = new Map<string, Deck>();
  for (const { weight, words } of pools) {
    const deck: Deck = { weight, ready: [], recycled: [] };
    deck.ready = !excluded.size ? words.slice() : words.filter(word => {
      if (!excluded.has(word)) return true;
      owners.set(word, deck);
      return false;
    });
    decks.push(deck);
  }
  if (limit) {
    for (const word of excluded) {
      const owner = owners.get(word);
      if (owner) {
        blocked.push(owner);
        recent.push(word);
      }
    }
  }
  return () => {
    let total = 0;
    for (const deck of decks) {
      if (!deck.ready.length && deck.recycled.length)
        [deck.ready, deck.recycled] = [deck.recycled, deck.ready];
      if (deck.ready.length) total += deck.weight;
    }
    let ticket = random() * total;
    for (const deck of decks) {
      const words = deck.ready;
      if (!words.length) continue;
      ticket -= deck.weight;
      if (ticket >= 0) continue;
      // One lazy Fisher–Yates step. No retries even with a constant RNG.
      const index = Math.floor(random() * words.length);
      const word = words[index];
      words[index] = words[words.length - 1];
      words.pop();
      recent.push(word);
      blocked.push(deck);
      if (recent.length > limit) {
        const released = blocked.shift()!;
        (allowEarlyRepeats ? released.ready : released.recycled).push(recent.shift()!);
      }
      return word;
    }
    throw new RangeError("Invalid random draw or pool weights");
  };
}
