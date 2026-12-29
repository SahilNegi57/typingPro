import { readingDefaults, settings as readingSettings } from "./pages/model";
import { useState } from "react";
import { alphabet, validKeys, type KeyDrill } from "./practice";
import { feedbackModes, type Feedback } from "./Keyboard";
import type { Exercise } from "./session";
import { list, read, record, save } from "./storage";
import { loadSetup, standard } from "./training/model";
import { soundNames } from "./training/sounds";

export const contrastLevels = ["Off", "Automatic", "Low", "Medium", "High"];

export const defaults = {
  reading: readingDefaults,
  theme: "Alpine Glass",
  sound: "Mechanical",
  muted: false,
  volume: 70,
  keyboard: false,
  lettersOnly: false,
  feedback: "Both" as Feedback,
  instructions: true,
  confirmRestart: false,
  restartKey: "Tab",
  liveTimer: true,
  liveWpm: false,
  liveAccuracy: false,
  liveErrors: false,
  hideControls: true,
  hidePointer: true,
  timer: true,
  wpm: true,
  accuracy: true,
  errors: true,
  guidance: false,
  keycaps: "Classic",
  font: "Consolas",
  size: 30,
  responsiveSize: true,
  line: 172,
  upcoming: "#d2e3eb",
  correct: "#7af6d2",
  wrong: "#ff9898",
  caret: "Bar",
  background: "Theme",
  dim: 0,
  contrast: "Automatic",
  stats: true,
};

function settings(value: unknown) {
  const v = record(value) ? value : {};
  const number = (n: unknown, min: number, max: number, fallback: number) =>
    typeof n === "number" && Number.isInteger(n) && min <= n && n <= max
      ? n
      : fallback;
  function choice<T extends string>(
    x: unknown,
    options: readonly T[],
    fallback: T,
  ): T {
    return options.find((o) => o === x) ?? fallback;
  }
  const color = (x: unknown, fallback: string) =>
    typeof x === "string" && /^#[\da-f]{6}$/i.test(x) ? x : fallback;
  // Old builds used a Silent profile. Keep the other stored values intact.
  const legacySilent = v.sound === "Silent";
  // Profiles from before automatic sizing stored only a fixed pixel size.
  const savedSize = number(v.size, 22, 52, 0);
  return {
    instructions: v.instructions !== false,
    confirmRestart: v.confirmRestart === true,
    restartKey: choice(
      v.restartKey,
      ["Tab", "Enter", "Off"],
      defaults.restartKey,
    ),
    liveTimer: v.liveTimer !== false,
    liveWpm: v.liveWpm === true,
    liveAccuracy: v.liveAccuracy === true,
    liveErrors: v.liveErrors === true,
    hideControls: v.hideControls !== false,
    hidePointer: v.hidePointer !== false,
    timer: v.timer !== false,
    wpm: v.wpm !== false,
    accuracy: v.accuracy !== false,
    errors: v.errors !== false,
    guidance: v.guidance === true,
    keycaps: choice(v.keycaps, ["Classic", "Slate", "Frost"], defaults.keycaps),
    font: choice(
      v.font,
      ["Consolas", "Courier New", "monospace"],
      defaults.font,
    ),
    responsiveSize:
      typeof v.responsiveSize === "boolean"
        ? v.responsiveSize
        : !savedSize && defaults.responsiveSize,
    line: number(v.line, 145, 210, defaults.line),
    upcoming: color(v.upcoming, defaults.upcoming),
    correct: color(v.correct, defaults.correct),
    wrong: color(v.wrong, defaults.wrong),
    caret: choice(v.caret, ["Bar", "Underline", "Block"], defaults.caret),
    background: choice(
      v.background,
      ["Theme", "Lake", "Plain"],
      defaults.background,
    ),
    reading: readingSettings(v.reading),
    theme: choice(
      v.theme,
      ["Alpine Glass", "Midnight", "Dusk"],
      defaults.theme,
    ),
    sound: legacySilent
      ? defaults.sound
      : choice(v.sound, soundNames, defaults.sound),
    muted: typeof v.muted === "boolean" ? v.muted : legacySilent,
    feedback: choice(v.feedback, feedbackModes, defaults.feedback),
    volume: number(v.volume, 0, 100, 70),
    size: savedSize || defaults.size,
    dim: number(v.dim, 0, 90, defaults.dim),
    contrast: choice(v.contrast, contrastLevels, defaults.contrast),
    keyboard: typeof v.keyboard === "boolean"
      ? v.keyboard
      : record(v.reading) && v.reading.keyboard === true,
    lettersOnly: v.lettersOnly === true,
    stats: typeof v.stats === "boolean" ? v.stats : true,
  };
}

export const groupCounts = [10, 25, 50, 100, 250, 500];
export const initial = {
  setup: standard,
  one: false,
  mode: "Time" as Exercise["mode"],
  keys: alphabet,
  strategy: "words" as KeyDrill["strategy"],
  groups: 25,
  words: 25,
  seconds: 30 as number | null,
  keySeconds: 30 as number | null,
  lastKeyTime: 30,
  timedKeys: false,
};
export type Practice = typeof initial;

export function loadPractice(v: unknown = read("practice")): Practice {
  if (!record(v)) return initial;
  const seconds = (s: unknown) =>
    s === null ||
    (typeof s === "number" && Number.isInteger(s) && s > 0 && s <= 3600)
      ? s
      : 30;
  return {
    setup: loadSetup(v.setup, v.mode === "Keys"),
    one: v.one === true,
    mode: v.mode === "Keys" || v.mode === "Words" ? v.mode : "Time",
    strategy:
      v.strategy === "weak" ||
      v.strategy === "spacing" ||
      v.strategy === "custom"
        ? v.strategy
        : v.mode === "Keys" && v.strategy !== "words"
          ? "custom"
          : "words",
    keys:
      typeof v.keys === "string" && validKeys(v.keys)
        ? [...new Set(v.keys)].join("")
        : alphabet,
    groups:
      typeof v.groups === "number" &&
      Number.isInteger(v.groups) &&
      v.groups >= 1 &&
      v.groups <= 10000
        ? v.groups
        : 25,
    words:
      typeof v.words === "number" &&
      Number.isInteger(v.words) &&
      v.words >= 1 &&
      v.words <= 10000
        ? v.words
        : 25,
    seconds: seconds(v.seconds),
    keySeconds: seconds(v.keySeconds),
    lastKeyTime: seconds(v.keySeconds) ?? seconds(v.lastKeyTime) ?? 30,
    timedKeys: v.timedKeys === true,
  };
}

export function exercise(p: Practice, mode = p.mode): Exercise {
  const { setup, one } = p;
  if (mode === "Time") return { mode, seconds: p.seconds, setup };
  if (mode === "Words") return { mode, count: one ? 1 : p.words, setup, one };
  const drill = { keys: p.keys, strategy: p.strategy };
  return p.timedKeys
    ? { mode, drill, seconds: p.keySeconds, setup }
    : { mode, drill, count: one ? 1 : p.groups, setup, one };
}

// Apply the landing choices once, without rewriting storage or changing
// the loader used when the user explicitly selects an existing profile.
function landingPractice(): Practice {
  const saved = loadPractice();
  const keys = saved.mode === "Keys";
  return {
    ...saved,
    setup: { ...saved.setup, content: standard.content, difficulty: standard.difficulty },
    mode: keys ? (saved.timedKeys ? "Time" : "Words") : saved.mode,
    seconds: keys && saved.timedKeys ? saved.keySeconds : saved.seconds,
    words: keys && !saved.timedKeys ? saved.groups : saved.words,
    keys: alphabet,
    strategy: "words",
  };
}

// Hydration is read-only. Only explicit edits write settings, never cursor, hits or elapsed time.
export function usePreferences() {
  const [p, update] = useState(() => settings(read("settings")));
  const [practice, change] = useState(landingPractice);
  const [profiles, setProfiles] = useState(() =>
    list("profiles").flatMap((v) =>
      record(v) && typeof v.name === "string" && record(v.p)
        ? [
            {
              name: v.name,
              p: settings(v.p),
              practice: record(v.practice)
                ? loadPractice(v.practice)
                : undefined,
            },
          ]
        : [],
    ),
  );
  const [warning, warn] = useState(false);
  function set(next: typeof defaults) {
    update(next);
    if (!save("settings", next)) warn(true);
  }
  function persist(next: Practice) {
    change(next);
    if (!save("practice", next)) warn(true);
  }
  function remember(config: Exercise) {
    const next = {
      ...practice,
      mode: config.mode,
      one: !!config.one,
      setup: config.setup ?? {
        ...standard,
        content:
          config.mode === "Keys"
            ? ("Selected Keys" as const)
            : ("Common Words" as const),
      },
    };
    if (config.mode === "Time") next.seconds = config.seconds;
    if (config.mode === "Words" && !config.one) next.words = config.count;
    if (config.mode === "Keys") {
      next.keys = config.drill.keys;
      next.strategy = config.drill.strategy;
      next.timedKeys = "seconds" in config;
      if ("seconds" in config) {
        next.keySeconds = config.seconds;
        if (config.seconds !== null) next.lastKeyTime = config.seconds;
      } else if (!config.one) next.groups = config.count;
    }
    persist(next);
  }
  function saveProfile(name: string) {
    const next = [
      { name, p, practice },
      ...profiles.filter((v) => v.name !== name),
    ];
    setProfiles(next);
    if (!save("profiles", next)) warn(true);
  }
  return {
    p,
    set,
    profiles,
    saveProfile,
    practice,
    persist,
    remember,
    warning,
    resetPreferences: () => {
      set(defaults);
      persist(initial);
    },
  };
}
