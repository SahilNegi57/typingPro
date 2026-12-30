# W1 Practice content foundation

For current production integration, see the [W2-B implementation and verification report](W2-B.md).
The W1 measurements and architecture below describe the original foundation.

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
