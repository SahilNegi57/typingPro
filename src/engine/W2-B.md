# W2-B selection and repetition verification

## Integration

| Production exercise | Source and behavior |
| --- | --- |
| Beginner Common Words | All 1,000 W1 Beginner words, lowercase and at most five letters |
| Selected Keys with Real Words | W1 weights over words containing only selected letters, subject to the existing minimum of three matches |
| Mixed Practice | W1 for isolated words only. Existing sentence, numeric and symbol slots stay intact |
| Easy and Intermediate Common Words | W2-A scenes and endings with randomized openings and bounded passage history |
| Advanced and Expert Common Words | W2-A reports, findings, code snippets, tokens and dates |
| Sentences, quotes, tongue twisters and random pangrams | Existing wording and difficulty bands, with shuffled decks and cooldowns |
| Custom | Legacy Everyday and Challenging vocabulary with user-defined lengths, rates, capitalization and punctuation. Early repeats use a one-word exclusion |
| Pinned pangrams, number formats, symbols, key groups, weak and spacing drills | Existing specialized generators |
| Setup-free compatibility calls | Legacy `passage` and `timeBlock` in `practice.ts` remain available |

The five target rows, in Beginner through Expert order, are 100/0/0/0/0,
40/60/0/0/0, 25/35/40/0/0, 15/20/35/30/0 and 10/15/25/20/30.
Each draw samples the cumulative weight of currently available banks,
so missing or temporarily exhausted banks receive no probability. A random
swap with the last available item and a pop implement one Fisher–Yates step.
Each bank cycles through its ready words before reusing released words.

The shared FIFO holds up to 20 canonical words across blocks. The effective
limit is at most the pool size minus one. Case formatting follows selection.
A singleton repeats by necessity. An empty selector fails before drawing.
The existing sparse-key UI offers Key Drills. A new Shuffle of a small pool
excludes the previous opening instead of forcing the same rotation.
Restart replays the existing blocks and seeds continuation from the recent
queue. The 16-entry least-recently-used cache contains immutable eligibility
results keyed by difficulty, canonical letters and relevant Custom rules.
Exercise decks are private.

Passage selection draws without replacement and avoids the five most recent
entries where size permits. A new exercise with the same content and
difficulty copies the current draw history. Preview or cancellation cannot
advance the active session. This history covers generated blocks, including
lookahead, so an unseen passage can be consumed by Shuffle. Previous
exercises are not linked together or written to browser storage.

## Reproduce the measurements

Run `node --expose-gc scripts/measure-selection.mjs` from the repository
root. The script uses an in-memory Vite build, seed 20261231, Node v24.15.0
and the actual generator. The [500-word review](W2-B-review.md) records
pre-edit samples and the quality changes. The final banks still have
1,000 / 2,000 / 3,000 / 2,000 / 1,000 unique words. The offline HTML
includes [source and license information](SOURCES.md).

## One million isolated word selections

At each level, 2,000 consecutive blocks of 50 were drawn twice. The first run
used all eligible W1 vocabulary through the selector. The second used the
production Real Words path with all 26 letters selected. That restriction
excludes 61 contractions and hyphenated entries from Intermediate upward.
Identical seeds produced the same bank counts in both runs. The five bank
columns below are actual counts out of 100,000 for each run.

| Level | B | E | I | A | X | Unique all / letters | Mean length all / letters |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Beginner | 100000 | 0 | 0 | 0 | 0 | 1000 / 1000 | 4.138 / 4.138 |
| Easy | 39957 | 60043 | 0 | 0 | 0 | 3000 / 3000 | 5.514 / 5.514 |
| Intermediate | 24998 | 35056 | 39946 | 0 | 0 | 6000 / 5939 | 6.308 / 6.318 |
| Advanced | 15077 | 19936 | 34914 | 30073 | 0 | 8000 / 7939 | 7.797 / 7.806 |
| Expert | 9973 | 15025 | 25010 | 19919 | 30073 | 9000 / 8939 | 8.000 / 8.006 |

Every run reached A–Z and every eligible word. Each had zero adjacent
duplicates, zero repeats within the previous 20 words (0%), zero forbidden
characters and zero invalid selections. These results concern pools larger
than the window. The tests cover tiny alphabets and Custom exceptions separately.

### Real Words examples

- **Beginner** `tub sits van exact sells bird lost hero came sleep`
- **Easy** `essay six van eyes sells hearts taught scores knitting smile`
- **Intermediate** `essay healthy wake eyes families excessive pragmatic morally knitting snow`
- **Advanced** `dependent height excess periods families disruption neutrality morally fitting so`
- **Expert** `contradictory suspected excited periods standard directed nucleic intermittent encountered so`

## Passage tests

Easy and Intermediate each produced 480 scenes in 240 continuous 50-word
blocks. Separately, each produced 480 successive 25-word exercises using
the session Shuffle path. In all four runs each of 20 complete cycles used
all 24 scenes. No consecutive openings matched. No scene repeated within
the preceding five, including at cycle boundaries.

- **Easy** Reading by the fire is my favorite way to spend a rainy day. Sometimes, I sit and read until it is time to make dinner.
- **Intermediate** It's your turn now, so take a nice deep breath. Are you ready to start? Everyone in the room is here to cheer you on!

## Timings and memory

Each row uses 51 paired measurements in milliseconds, including generator
setup and output creation for Expert Real Words with the full letter filter.
Cold clears the eligibility cache before each run. Warm reuses the cached
configuration. Neither includes page startup, module parsing or rendering.
The 10,000-word case uses 200 consecutive 50-word calls to one stream.

| Words | Cold median | Cold P95 | Warm median | Warm P95 |
| ---: | ---: | ---: | ---: | ---: |
| 25 | 4.825 | 6.791 | 1.217 | 2.369 |
| 50 | 5.049 | 8.172 | 1.230 | 2.197 |
| 100 | 5.028 | 6.635 | 1.254 | 2.293 |
| 250 | 4.934 | 7.727 | 1.318 | 2.120 |
| 500 | 4.952 | 7.408 | 1.476 | 2.277 |
| 1000 | 5.379 | 7.779 | 1.781 | 2.636 |
| 10000 | 12.091 | 21.321 | 7.342 | 13.451 |

All 1,000 lookups using the reversed alphabet returned the same cached
pool object. The isolated selector retained 20 recent entries. Post-GC
process heap was 29.15 MB after 10,000 draws and 28.93 MB after 100,000.
Small differences in process heap include GC noise.

The unlimited Session still retains the prompt blocks for Restart and
backtracking, the typed characters and hit events for scoring. After 1,000
words it held 22 blocks and 8,976 hits. After 10,000 it held 202 blocks
(90,545 prompt characters, including lookahead) and 89,827 hits. Post-GC process
heap grew from 29.73 MB to 35.93 MB across those checkpoints. The delta includes
the whole live session and cannot be attributed to prompt strings alone.
The bounded selector does not cap total session memory.

## Build and regression

| Single-file HTML | Bytes | Gzip bytes |
| --- | ---: | ---: |
| W2-A baseline | 6,500,851 | 2,963,066 |
| W2-B | 6,571,090 | 2,990,749 |
| Increase | 70,239 | 27,683 |

Vitest passed 747 tests across 13 files. TypeScript, the single-file
production build and Git whitespace checks passed. Chrome 159 opened the
local HTML at 1440 × 900 and 390 × 844. Each viewport passed Easy landing,
exact Restart, 10 Shuffles without consecutive matching openings and Expert
home-row restrictions. Sixty rapid correct characters followed by 40 held
incorrect keystrokes produced exactly 60 correct and 40 incorrect slots.
Forty Backspaces restored the position and preserved the error count.
The next correct key advanced normally. Falling-letter nodes peaked at
two per run and cleared within the 1.4-second check. These are headless
browser checks with synthetic keyboard events.

## Limits and W3 recommendations

Finite authored banks eventually repeat. Arbitrary counts can still clip
non-Easy passages. The selected-key filter may change which words are
available compared with the legacy drills. Keep W3 grammar selection separate
from isolated-word weights, test semantic coherence with human readers and
profile long-session event storage before changing replay or undo behavior.
No W3 grammar or storage changes are included here.
