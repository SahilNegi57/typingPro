import { readingDefaults, settings as readingSettings } from "./pages/model";
import { useState } from "react";
import { defaultKeys, validKeys, type KeyDrill } from "./practice";
import { feedbackModes, type Feedback } from "./Keyboard";
import type { Exercise } from "./session";
import { list, read, record, save } from "./storage";

export const defaults = {
  reading: readingDefaults,
  theme: "Alpine Glass",
  sound: "Mechanical",
  volume: 70,
  keyboard: true,
  feedback: "Reactive" as Feedback,
  size: 36,
  dim: 25,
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
  return {
    reading: readingSettings(v.reading),
    theme: choice(
      v.theme,
      ["Alpine Glass", "Midnight", "Dusk"],
      defaults.theme,
    ),
    sound: choice(
      v.sound,
      ["Mechanical", "Creamy", "Silent", "Thock", "Clicky"],
      defaults.sound,
    ),
    feedback: choice(v.feedback, feedbackModes, defaults.feedback),
    volume: number(v.volume, 0, 100, 70),
    size: number(v.size, 22, 52, 36),
    dim: number(v.dim, 0, 90, 25),
    keyboard: typeof v.keyboard === "boolean" ? v.keyboard : true,
    stats: typeof v.stats === "boolean" ? v.stats : true,
  };
}

export const groupCounts = [10, 25, 50, 100, 250];
export const wordCounts = [...groupCounts, 500];
const initial = {
  mode: "Time" as Exercise["mode"],
  keys: defaultKeys,
  strategy: "custom" as KeyDrill["strategy"],
  groups: 25,
  words: 25,
  seconds: 60 as number | null,
  keySeconds: 60 as number | null,
  lastKeyTime: 60,
  timedKeys: false,
  textOnly: false,
};
type Practice = typeof initial;

function loadPractice(): Practice {
  const v = read("practice");
  if (!record(v)) return initial;
  const seconds = (s: unknown) =>
    s === null ||
    (typeof s === "number" && Number.isInteger(s) && s > 0 && s <= 3600)
      ? s
      : 60;
  return {
    mode: v.mode === "Keys" || v.mode === "Words" ? v.mode : "Time",
    strategy:
      v.strategy === "weak" || v.strategy === "spacing" ? v.strategy : "custom",
    keys:
      typeof v.keys === "string" && validKeys(v.keys)
        ? [...new Set(v.keys)].join("")
        : defaultKeys,
    groups: groupCounts.find((n) => n === v.groups) ?? 25,
    words: wordCounts.find((n) => n === v.words) ?? 25,
    seconds: seconds(v.seconds),
    keySeconds: seconds(v.keySeconds),
    lastKeyTime: seconds(v.keySeconds) ?? seconds(v.lastKeyTime) ?? 60,
    timedKeys: v.timedKeys === true,
    textOnly: v.textOnly === true,
  };
}

export function exercise(p: Practice, mode = p.mode): Exercise {
  if (mode === "Time") return { mode, seconds: p.seconds };
  if (mode === "Words") return { mode, count: p.words };
  const drill = { keys: p.keys, strategy: p.strategy };
  return p.timedKeys
    ? { mode, drill, seconds: p.keySeconds }
    : { mode, drill, count: p.groups };
}

// Hydration is read-only. Only explicit edits write settings, never cursor, hits or elapsed time.
export function usePreferences() {
  const [p, update] = useState(() => settings(read("settings")));
  const [practice, change] = useState(loadPractice);
  const [profiles, setProfiles] = useState(() =>
    list("profiles").flatMap((v) =>
      record(v) && typeof v.name === "string" && record(v.p)
        ? [{ name: v.name, p: settings(v.p) }]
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
    const next = { ...practice, mode: config.mode };
    if (config.mode === "Time") next.seconds = config.seconds;
    if (config.mode === "Words") next.words = config.count;
    if (config.mode === "Keys") {
      next.keys = config.drill.keys;
      next.strategy = config.drill.strategy;
      next.timedKeys = "seconds" in config;
      if ("seconds" in config) {
        next.keySeconds = config.seconds;
        if (config.seconds !== null) next.lastKeyTime = config.seconds;
      } else next.groups = config.count;
    }
    persist(next);
  }
  function saveProfile(name: string) {
    const next = [{ name, p }, ...profiles.filter((v) => v.name !== name)];
    setProfiles(next);
    if (!save("profiles", next)) warn(true);
  }
  return {
    p,
    set,
    profiles,
    saveProfile,
    practice,
    remember,
    warning,
    setTextOnly: (textOnly: boolean) => persist({ ...practice, textOnly }),
    resetPreferences: () => {
      set(defaults);
      persist(initial);
    },
  };
}
