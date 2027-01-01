import { rows } from "../keyLayout";
export { rows };
const lines = [
  "the lake is still and the sky turns pink above the pines",
  "soft clouds drift across the hills as morning light fills the valley",
  "a quiet path leads through the forest to the edge of the water",
  "follow the river past the old stone bridge and into the summer breeze",
  "we watch the last stars fade while birds sing in the tall trees",
];
export const bank = (
  lines.join(" ") +
  " sad ask dad lad fall salad flask add all fad lads alas falls pass lass dusk sun rain red reed tree run cat dog pot top stop nest ten net tin sit sat set rat art car fast star far farm calm warm soft key type word jump quick fox brown lazy zebra zip zoom quiz jazz box ice nice day play moon night snow blue green rock sand sea air wind road cloud book hand smile time train east west up down in out on off go no so do it at an as is"
).split(" ");
export type KeyDrill = {
  keys: string;
  strategy: "words" | "custom" | "weak" | "spacing";
};

export function validKeys(keys: string) {
  return /^[a-z]+$/.test(keys);
}

function shuffle<T>(items: T[], random = Math.random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export const defaultKeys = "asdfjkl";
export const alphabet = rows.join("");

export function randomKeys() {
  return shuffle([...alphabet])
    .slice(0, 5 + Math.floor(Math.random() * 6))
    .join("");
}

// Keep the familiar opening on first load. Subsequent blocks vary by sentence.
export function timeBlock(previous?: string) {
  if (!previous) return lines.join(" ");
  const next = shuffle([...lines]);
  if (previous.startsWith(next[0])) next.push(next.shift()!);
  return next.join(" ");
}

// Allocate whole rounds before shuffling so frequency differs by at most one.
// In a mixed drill, give uncovered letters the first slots of the first round.
export function letterGroups(
  keys: string[],
  count: number,
  missing: Set<string>,
  size = 4,
  random = Math.random,
) {
  const letters = [
    ...shuffle([...missing], random),
    ...shuffle(keys.filter((key) => !missing.has(key)), random),
  ];
  const width = Math.max(size, Math.ceil(missing.size / count));
  const bag = shuffle(
    Array.from(
      { length: count * width },
      (_, i) => letters[i % letters.length],
    ), random,
  );
  return Array.from({ length: count }, (_, i) =>
    bag.slice(i * width, (i + 1) * width).join(""),
  );
}

function customGroups(keys: string[], count: number) {
  const missing = new Set(keys);
  const pool = shuffle(
    [...new Set(bank)].filter((word) =>
      [...word].every((letter) => missing.has(letter)),
    ),
  );
  const groups: string[] = [];

  // Pick words covering the most new letters, with random tie-breaking.
  while (missing.size && pool.length && groups.length < count) {
    let best = -1;
    let score = 0;
    for (const [i, word] of pool.entries()) {
      const coverage = [...new Set(word)].filter((c) => missing.has(c)).length;
      if (coverage > score) {
        best = i;
        score = coverage;
      }
    }
    // Reserve the last slot if no single word covers the remainder.
    if (best < 0 || (groups.length + 1 === count && score < missing.size))
      break;
    const [word] = pool.splice(best, 1);
    groups.push(word);
    for (const c of word) missing.delete(c);
  }
  const reserved = Math.ceil(missing.size / 4);
  groups.push(...pool.slice(0, Math.max(0, count - groups.length - reserved)));
  if (groups.length < count) {
    groups.push(...letterGroups(keys, count - groups.length, missing));
  }
  return groups;
}

function joinGroups(groups: string[], random = Math.random) {
  shuffle(groups, random);
  if (groups.length < 2 || groups.every(group => group === groups[0])) return groups.join(" ");
  // Small alphabets have few distinct groups. Avoid repeats while alternatives remain.
  for (let i = 1; i < groups.length; i++) {
    if (groups[i] !== groups[i - 1]) continue;
    let j = i + 1;
    while (j < Math.min(groups.length, i + 16) && groups[j] === groups[i]) j++;
    if (j === groups.length || groups[j] === groups[i]) continue;
    [groups[i], groups[j]] = [groups[j], groups[i]];
  }
  return groups.join(" ");
}

export function passage(
  mode: string,
  count: number,
  keys: string,
  strategy: KeyDrill["strategy"] = "custom",
  random = Math.random,
) {
  if (!Number.isSafeInteger(count) || count < 1)
    throw new RangeError("Invalid drill length");
  if (mode === "Time") return timeBlock();
  if (mode === "Keys") {
    if (!validKeys(keys)) throw new RangeError("Select at least one letter");
    const letters = [...new Set(keys)];
    if (strategy === "spacing") {
      const short = [...new Set(bank.filter(word => word.length <= 2 &&
        [...word].every(c => keys.includes(c))))];
      if (!short.length) return letterGroups(letters, count, new Set(), 2, random).join(" ");
      const words: string[] = [];
      while (words.length < count) {
        shuffle(short, random);
        if (short.length > 1 && words.at(-1) === short[0]) short.push(short.shift()!);
        words.push(...short);
      }
      return words.slice(0, count).join(" ");
    }
    if (strategy === "weak") return weakGroups(letters, count, random);
    return joinGroups(customGroups(letters, count), random);
  }
  return Array.from(
    { length: count },
    () => bank[Math.floor(Math.random() * bank.length)],
  ).join(" ");
}

// Spend a balanced letter budget on complete words first, then distribute
// the remaining characters across drills. Even a single key always terminates.
function weakGroups(letters: string[], count: number, random: () => number) {
  const width = Math.max(4, Math.ceil(letters.length / count));
  const budget = new Map(letters.map(c => [c, 0]));
  const order = shuffle(letters.slice(), random);
  for (let i = 0; i < width * count; i++) {
    const c = order[i % order.length];
    budget.set(c, (budget.get(c) ?? 0) + 1);
  }
  const groups: string[] = [];
  const candidates = [...new Set(bank.filter(w => w.length === width))];
  for (const word of shuffle(candidates, random)) {
    const used = new Map<string, number>();
    for (const c of word) used.set(c, (used.get(c) ?? 0) + 1);
    if ([...used].some(([c, n]) => n > (budget.get(c) ?? 0))) continue;
    for (const [c, n] of used) budget.set(c, (budget.get(c) ?? 0) - n);
    groups.push(word);
  }
  const rest = shuffle([...budget].flatMap(([c, n]) => Array<string>(n).fill(c)), random);
  for (let i = 0; i < rest.length; i += width) groups.push(rest.slice(i, i + width).join(""));
  return joinGroups(groups, random);
}
