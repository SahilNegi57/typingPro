import { read, record, save } from "../storage";
export const initialOptions = {
  behavior: "Normal" as "Normal" | "Strict" | "Relaxed",
  ignoreCase: false,
  ignorePunctuation: false,
  backspace: true,
  metrics: true,
  progress: true,
  notifications: true,
  achievements: true,
  sound: false,
  auto: true,
  summary: true,
  quiet: false,
};
export type Options = typeof initialOptions;
export function preferences() {
  const raw = read("studyOptions");
  const result = { ...initialOptions };
  if (record(raw))
    for (const k of Object.keys(result) as (keyof Options)[]) {
      const v = raw[k];
      if (k === "behavior") {
        if (v === "Normal" || v === "Strict" || v === "Relaxed") result[k] = v;
      } else if (typeof v === "boolean") result[k] = v;
    }
  return result;
}
export function storeOptions(o: Options) {
  save("studyOptions", o);
}
export const ignoreMarks = (o: Options) =>
  o.behavior === "Relaxed" && o.ignorePunctuation;
