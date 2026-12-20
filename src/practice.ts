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
export function passage(mode: string, count: number, keys: string) {
  if (mode === "Time") return Array(20).fill(lines.join(" ")).join(" ");
  const pool =
    mode === "Keys"
      ? [...new Set(bank.filter((w) => [...w].every((c) => keys.includes(c))))]
      : bank;
  const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];
  return Array.from({ length: count }, () =>
    pool.length
      ? pick(pool)
      : Array.from({ length: 4 }, () => pick([...keys])).join(""),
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
