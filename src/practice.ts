const lines = [
  "the lake is still and the sky turns pink above the pines",
  "soft clouds drift across the hills as morning light fills the valley",
  "a quiet path leads through the forest to the edge of the water",
  "follow the river past the old stone bridge and into the summer breeze",
  "we watch the last stars fade while birds sing in the tall trees",
];
const bank = (
  lines.join(" ") +
  " sad ask dad lad fall salad flask add all fad lads alas falls pass lass dusk sun rain red reed tree run cat dog pot top stop nest ten net tin sit sat set rat art car fast star far farm calm warm soft key type word jump quick fox brown lazy zebra zip zoom quiz jazz box ice nice day play moon night snow blue green rock sand sea air wind road cloud book hand smile time train east west up down in out on off go no so do it at an as is"
).split(" ");
export type KeyDrill = {
  keys: string;
  strategy: "custom" | "weak" | "spacing";
};

export function validKeys(keys: string) {
  return /^[a-z]+$/.test(keys);
}

function shuffle<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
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
function letterGroups(keys: string[], count: number, missing: Set<string>) {
  const letters = [
    ...shuffle([...missing]),
    ...shuffle(keys.filter((key) => !missing.has(key))),
  ];
  const width = Math.max(4, Math.ceil(missing.size / count));
  const bag = shuffle(
    Array.from(
      { length: count * width },
      (_, i) => letters[i % letters.length],
    ),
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

function joinGroups(groups: string[]) {
  shuffle(groups);
  // Small alphabets have few distinct groups. Avoid repeats while alternatives remain.
  for (let i = 1; i < groups.length; i++) {
    if (groups[i] !== groups[i - 1]) continue;
    let j = i + 1;
    while (j < groups.length && groups[j] === groups[i]) j++;
    if (j === groups.length) break;
    [groups[i], groups[j]] = [groups[j], groups[i]];
  }
  return groups.join(" ");
}

export function passage(
  mode: string,
  count: number,
  keys: string,
  strategy: KeyDrill["strategy"] = "custom",
) {
  if (!Number.isSafeInteger(count) || count < 1)
    throw new RangeError("Invalid drill length");
  if (mode === "Time") return timeBlock();
  if (mode === "Keys") {
    if (!validKeys(keys)) throw new RangeError("Select at least one letter");
    if (strategy === "spacing") {
      const short = [...new Set(bank.filter((word) => word.length <= 2))];
      const words: string[] = [];
      while (words.length < count) words.push(...shuffle(short));
      return joinGroups(words.slice(0, count));
    }
    const letters = [...new Set(keys)];
    const groups =
      strategy === "weak"
        ? letterGroups(letters, count, new Set(letters))
        : customGroups(letters, count);
    return joinGroups(groups);
  }
  return Array.from(
    { length: count },
    () => bank[Math.floor(Math.random() * bank.length)],
  ).join(" ");
}
const files = import.meta.glob("./audio/*.wav", {
  eager: true,
  import: "default",
}) as Record<string, string>;
const samples: Record<string, Promise<ArrayBuffer>> = {};
for (const [key, url] of Object.entries(files))
  samples[key] = fetch(url).then((r) => r.arrayBuffer());
let ctx: AudioContext;
const buffers = new Map<string, Promise<AudioBuffer>>();
export async function click(sound: string, key = "a", volume = 70) {
  if (sound === "Silent" || !volume || !window.AudioContext) return;
  ctx ??= new AudioContext({ latencyHint: "interactive" });
  if (ctx.state === "suspended") void ctx.resume();
  const id =
    key === " "
      ? "space"
      : key === "Backspace"
        ? "delete"
        : /^[a-z]$/i.test(key)
          ? key.toLowerCase()
          : "a";
  const path = "./audio/" + id + ".wav";
  if (!buffers.has(path))
    buffers.set(
      path,
      samples[path].then((buf) => ctx.decodeAudioData(buf)),
    );
  const src = ctx.createBufferSource(),
    gain = ctx.createGain();
  src.buffer = await buffers.get(path)!;
  src.playbackRate.value =
    sound === "Thock"
      ? 0.72
      : sound === "Clicky"
        ? 1.32
        : sound === "Creamy"
          ? 0.9
          : 1;
  gain.gain.value = volume / 100;
  src.connect(gain).connect(ctx.destination);
  src.start();
}
