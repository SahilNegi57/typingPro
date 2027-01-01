import { difficulties, type Difficulty, type Vocabulary } from "./types";

function counters() {
  return {
    unique: 0,
    average: 0,
    min: 0,
    max: 0,
    letters: "",
    lengths: {} as Record<number, number>,
    duplicates: 0,
    invalid: 0,
  };
}
type Stats = ReturnType<typeof counters>;
type Location = { level: Difficulty; index: number };

function record(stats: Stats, word: string) {
  stats.unique++;
  stats.average += word.length;
  stats.min = Math.min(stats.min || word.length, word.length);
  stats.max = Math.max(stats.max, word.length);
  stats.lengths[word.length] = (stats.lengths[word.length] ?? 0) + 1;
  for (const letter of word) {
    if (letter >= "a" && letter <= "z" && !stats.letters.includes(letter))
      stats.letters += letter;
  }
}

function finish(stats: Stats) {
  if (stats.unique) stats.average /= stats.unique;
  stats.letters = [...stats.letters].sort().join("");
}

// ASCII target characters match Practice. Recognize common contractions only.
// Don't silently replace curly quotes or remove invisible characters.
const contraction = /^(?:(?:is|are|was|were|do|does|did|ca|could|wo|would|should|have|has|had|must|need|might)n't|i'm|(?:we|you|they)'re|(?:i|we|you|they|could|would|should|might|must)'ve|(?:i|we|you|they|he|she|it|that|there|who)'(?:d|ll)|(?:let|he|she|it|that|there|here|what|who|where|how|when|why)'s)$/;

function problem(word: string) {
  if (!word) return "empty";
  if (/\p{Cf}|\p{Cc}|\p{M}|[^\S ]/u.test(word)) return "invisible";
  if (word.trim() !== word) return "edge whitespace";
  if (word.includes(" ")) return "multiple words";
  if (/\d/.test(word)) return "numeric";
  if (/[^\x20-\x7e]/.test(word)) return "non-ASCII or encoding error";
  if (/[^a-z'-]/.test(word)) return "unsupported character";
  if (word.includes("'")) return contraction.test(word) ? undefined : "broken contraction";
  if (!/^[a-z]+(?:-[a-z]+)*$/.test(word)) return "broken hyphenation";
}

// Counts, lengths and coverage describe valid unique entries only. The first
// level owns a repeated word. Report every later occurrence with both locations.
export function inspectVocabulary(source: Vocabulary) {
  const total = counters();
  const levels = {} as Record<Difficulty, Stats>;
  const issues: (Location & { word: string; reason: string; first?: Location })[] = [];
  const seen = new Map<string, Location>();
  for (const level of difficulties) {
    const stats = levels[level] = counters();
    source[level].forEach((word, index) => {
      const key = word.replace(/[A-Z]/g, (c) => c.toLowerCase());
      const reason = problem(key);
      if (reason) {
        issues.push({ level, index, word, reason });
        stats.invalid++;
        total.invalid++;
        return;
      }
      const first = seen.get(key);
      if (first) {
        const exact = word === source[first.level][first.index];
        issues.push({ level, index, word, first, reason: exact ? "duplicate" : "case duplicate" });
        stats.duplicates++;
        total.duplicates++;
        return;
      }
      seen.set(key, { level, index });
      record(stats, key);
      record(total, key);
    });
    finish(stats);
  }
  finish(total);
  return { total, levels, issues };
}
