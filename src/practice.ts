export * from "./engine/drills";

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
