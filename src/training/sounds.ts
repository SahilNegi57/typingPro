// Profiles use the existing Holy Panda recordings. Silencing is a separate preference.
export const soundProfiles = [
  { name: "Mechanical", about: "Original Holy Panda recordings." },
  { name: "Creamy", about: "Soft, rounded click." },
  { name: "Thock", about: "Deep, low-pitched press." },
  { name: "Clicky", about: "Sharp, high snap." },
] as const;

export const soundNames = soundProfiles.map((p) => p.name);

// The audio engine already treats "Silent" as "make no sound".
export function audible(p: { sound: string; muted?: boolean }) {
  return p.muted ? "Silent" : p.sound;
}
