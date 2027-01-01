# Offline Practice engine

See the [W3-C through W6 report](W6.md) for measurements, samples, known
limitations and verification. The [audit output](W6-audit.json) is development
data and is excluded from the single-file application.

## Generation pipeline

1. `training/model.ts` defines formats and settings. `training/generate.ts`
   validates a setup and builds a reusable stream with injectable randomness.
   Fixed rounds return a whole item. Counted draws use space-delimited groups.
2. `selection.ts` filters the [W1 banks](SOURCES.md) for words and drills,
   with W2 weights and a 16-entry pool cache. `drills.ts` handles explicit
   key sets. They take precedence over ordinary difficulty formatting.
   The generator checks each final character against the selected keys.
3. `prose/clauses.ts` applies [reviewed forms and relationships](grammar/README.md).
   `prose/threads.ts` and `prose/situations.ts` keep compatible events together.
   `prose/index.ts` builds one lazy length index per prose level, assembles
   complete scenes and validates the result. `reports.ts` pairs professional
   or technical examples with related details. Specialized rounds use
   `training/content.ts`, `training/passages.ts` and `training/quotes.ts`.
4. `training/history.ts` owns per-configuration bags and recent draws.
   Prose checks up to 16 candidates, considering the last 23 scenes, six
   scenes of sentences and openings, four recent topics, and adjacent word
   and punctuation patterns. A small pool can relax these preferences.
5. `session.ts` requests content at setup and block boundaries. A timed
   prose draw of 50 words uses two 25-word scenes. Longer counts can mix
   lengths. Restart, scoring and backtracking use retained prompts and hits.
   The generator has no React, audio, storage or network dependency.

## Common Words

| Level | Policy |
| --- | --- |
| Beginner | Shuffled familiar lowercase words of up to five letters. Sentence rounds use simple lowercase lines. |
| Easy (default) | Everyday scenes with capitals, commas and periods. No apostrophes, digits or questions. |
| Intermediate | Conversational scenes with contractions and occasional questions and exclamations. |
| Advanced | Fictional professional and academic reports with dates, quantities, prices and punctuation. |
| Expert | JavaScript fragments, explanations and sample logs with related identifiers. |
| Custom | Existing vocabulary, length, case, repeat, number, mark and symbol controls. |

## Extending and checking content

- Keep word provenance in [SOURCES.md](SOURCES.md) and preserve the bundled
  credit. Keep quotation wording and attribution together. Existing Shakespeare
  excerpts cite the public-domain Hurst edition in `training/quotes.ts`.
- Check every crossing of clauses in a situation for tense, reference and
  sequence. Keep a scene within 30 words. Preserve the topic order for
  earlier scenes in `legacyTopics`. Add an explicit grammar row for new
  inflections or compatible actions. Review rendered samples as well as tests.
- Check report arithmetic, group counts and code syntax. Use reserved example
  domains. The application never evaluates practice text.
- Run `npx vitest run`, `npx tsc --noEmit`, `npm run build` and
  `git diff --check`. After building, run `node scripts/audit-engine.mjs`
  for seeded checks and examples. See [W6](W6.md) for individual benchmarks.

## Historical W1 foundation

The following sections describe the original implementation. See also
[W2-B](W2-B.md) and [W3-B](prose/W3-B.md) for intermediate baselines.

## Existing pipeline at v0.4.0

- `training/content.ts` supplied 1,798 distinct passage words. Of these, 773
  have at most five letters. The 33 technical terms in `training/generate.ts`
  added 30 distinct words. Custom Challenging has 110 slots for 109 distinct
  words because "circuit" appears twice. That weighting remains unchanged.
  `practice.ts` has five opening lines and a drill bank of 159 slots for
  142 words. The merged selected-key pool has 1,874 distinct words.
- The generator uses per-exercise Fisher–Yates bags and an injectable random
  function defaulting to Math.random. Bag boundaries check previous text.
  Custom repeat permits direct draws. Some duplicate blocks get up to three
  retries. Legacy drills have their own Math.random shuffles.
- Word pools use length bands (up to five, four through seven, unrestricted,
  then six or more including technical words). Common Words uses lowercase
  Beginner draws, Easy phrases and lowercased sentences, conversational
  Intermediate lines, then date/time prompts or code and log snippets.
  Count slicing can cut a sentence short. Difficulty therefore cannot be
  replaced by a single word-bank lookup.
- The person/task templates materialize 360 rows with five variants each.
  Fixed rounds draw from 70 quotes, 35 twisters and 28 pangrams. Presets
  use overlapping length-ranked halves. Pangrams also support direct and
  sequential selection. Custom rules govern vocabulary, length, repetition,
  number formats, case, marks and symbols. Label templates place custom
  punctuation. Capitalization can be initial, uppercase or alternating.
- Selected words must use only allowed lowercase letters and supply three
  matches. Higher levels prefer longer matches when feasible. Custom key
  groups balance shuffled letters. Weak-key practice prioritizes coverage,
  space practice uses short words, and targeted symbols use Custom rules.
  Legacy custom groups greedily cover new letters before falling back to
  letter groups. This path is distinct from the current setup generator.
- Session keeps a generator and cached blocks. Timed and unlimited streams
  extend ahead, usually 50 groups at a time. Null duration has no deadline.
  Restart copies generated blocks, including backtracking history for the
  prompt, with fresh typing state. Future unseen blocks are not seeded.
  Shuffle creates a new stream with the previous opening as a hint.
  The first Beginner timed block preserves "the lake". Exact target
  characters drive hit events, coverage, corrections and scoring. No
  generation or validation is needed per ordinary keystroke.
- Pages and Study own their text pipelines. They share timing helpers,
  feedback, focus, keyboard and metric components with Practice.
- Scaling risks identified by inspection include repeated selected-key
  filtering during validation and setup, fixed-library sorting on setup,
  eager sentence rows and per-exercise mapping, and retained unlimited
  blocks. These are potential costs, not profiled UI bottlenecks.

## Internal interface

Import from `src/engine`. Exact-level arrays are frozen and shared as
`banks.Easy`, etc. `wordsThrough("Advanced", predicate)` iterates easier
supporting levels too, in ascending order, without allocating a combined
array. For selected keys the predicate must test every character, including
any apostrophes and hyphens. W1 does not change production selection.

`metadata(word)` returns optional hints. Only reviewed roles and topics
are assigned. Expert terms and contractions use shared metadata objects.
Unknown roles are intentionally left unspecified. `inspectVocabulary(banks)`
returns per-level and total statistics, length histograms and indexed
diagnostics. It folds ASCII case for comparison only. Length includes typed
punctuation. Straight apostrophes are limited to supported contractions.
Unicode punctuation and invisible characters are reported without repair.

## Verification

| Bank | Unique | Mean | Range | Examples |
| --- | ---: | ---: | ---: | --- |
| Beginner | 1,000 | 4.14 | 1–5 | home, sun, book, green |
| Easy | 2,000 | 6.43 | 5–11 | garden, family, school, water |
| Intermediate | 3,000 | 7.56 | 3–12 | couldn't, beautiful, opportunity |
| Advanced | 2,000 | 10.81 | 8–18 | communication, architecture, responsibility |
| Expert | 1,000 | 8.56 | 3–17 | algorithm, asynchronous, synchronization |
| Total | 9,000 | 7.76 | 1–18 | All levels cover A–Z |

Zero duplicates and zero invalid entries. Run `node scripts/measure-vocabulary.mjs`
for the full per-length distributions, diagnostics and timing samples.
Node 24.15.0 warm medians across 21 runs after four warmups were 3.01 ms
for initialization, 26.97 ms for validation and 5.80 ms for 100,000 mixed
metadata lookups. This measures an isolated in-memory build, excluding
compilation and I/O. Browser startup and end-to-end latency were not measured.

| Artifact | Bytes | Gzip bytes |
| --- | ---: | ---: |
| Baseline HTML | 6,491,134 | 2,958,309 |
| W1 HTML | 6,491,134 | 2,958,327 |
| Isolated engine including validation and legacy data | 83,340 | 33,203 |

The production app imports only the shared legacy module. The isolated size
is not a prediction of incremental W2 bundle cost. Vitest passed 726 tests
across 12 files, including all 718 previous tests. TypeScript, single-file
build and whitespace checks passed.

## W2 recommendations

Review frequency-derived words in context, especially formality and regional
spelling. Validate learner difficulty and technical senses before using words
in sentences. Integrate one generation path at a time behind existing session
contracts. Cache eligible pools at setup boundaries, preserve restricted-key
fallbacks and test seeded restart and shuffle behavior. Carry the
[attribution](SOURCES.md) into any distributed build containing the new banks.
