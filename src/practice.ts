import { rows } from "./keyLayout";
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

function shuffle<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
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
) {
  const letters = [
    ...shuffle([...missing]),
    ...shuffle(keys.filter((key) => !missing.has(key))),
  ];
  const width = Math.max(size, Math.ceil(missing.size / count));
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

// A small shake marks a wrong letter. Reduced-motion users get no shake.
export function shake(element: Element | null) {
  if (
    !element ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  )
    return;
  element.classList.remove("typing-shake");
  void (element as HTMLElement).offsetWidth;
  element.classList.add("typing-shake");
  element.addEventListener(
    "animationend",
    () => element.classList.remove("typing-shake"),
    { once: true },
  );
}

// Only sample the decoration, never the input. Check the budget before
// measuring the slot, since a pending passage update can force layout.
let activeDrops = 0;
let lastDrop = -Infinity;
export function dropLetter(source: Element | null, key: string, repeat = false) {
  const now = performance.now();
  if (
    !source ||
    activeDrops >= 8 ||
    (activeDrops && now - lastDrop < (repeat ? 180 : activeDrops >= 4 ? 80 : 0)) ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  )
    return;
  const rect = source.getBoundingClientRect();
  if (!rect.width && !rect.height) return;
  const style = getComputedStyle(source);
  const ghost = document.createElement("span");
  ghost.className = "falling-letter";
  ghost.setAttribute("aria-hidden", "true");
  ghost.textContent = key === " " ? "␣" : key;
  ghost.style.left = rect.left + "px";
  ghost.style.top = rect.top + "px";
  ghost.style.width = rect.width + "px";
  ghost.style.height = rect.height + "px";
  ghost.style.fontFamily = style.fontFamily;
  ghost.style.fontSize = style.fontSize;
  ghost.style.fontWeight = style.fontWeight;
  ghost.style.color = style.getPropertyValue("--wrong").trim() || "#ff9898";
  ghost.style.setProperty(
    "--fall-spin",
    ((Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 22)).toFixed(1) +
      "deg",
  );
  ghost.style.setProperty(
    "--fall-drift",
    ((Math.random() - 0.5) * 0.5).toFixed(2) + "em",
  );
  document.body.appendChild(ghost);
  activeDrops++;
  lastDrop = now;
  let removed = false;
  const remove = () => {
    if (removed) return;
    removed = true;
    activeDrops--;
    clearTimeout(fallback);
    ghost.remove();
  };
  const fallback = setTimeout(remove, 900);
  ghost.addEventListener("animationend", remove, { once: true });
  ghost.addEventListener("animationcancel", remove, { once: true });
}

// A short low tone marks a wrong letter. It follows the chosen sound volume
// and stays silent with the Silent sound or at zero volume.
export function errorSound(sound: string, volume = 70) {
  if (sound === "Silent" || !volume || !window.AudioContext) return;
  ctx ??= new AudioContext({ latencyHint: "interactive" });
  if (ctx.state === "suspended") void ctx.resume();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(),
    gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(155, t);
  osc.frequency.exponentialRampToValueAtTime(98, t + 0.11);
  gain.gain.setValueAtTime((volume / 100) * 0.2, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.14);
}
