# hillType R2 verification

Tested the public single-file build on Windows in headless Chrome, starting from a clean feature/pages-refinement at d36b834. All 805 existing tests and eight new tests passed.

## Findings and changes

- At 1280 × 640 the paste action ended at y=689.7. At 375 × 812 it ended at 817.5, outside the dialog. The editor now scrolls its fields separately, tracks the visual viewport, and keeps both actions in a fixed footer within the dialog. The five original normalization switches are in a collapsed disclosure. Statistics reuse the word count and only recalculate when text or rules change. Original text, title, optional device saving, tab storage and the existing Start practice label remain intact.
- The approved reader CSS disabled the old fade. The new reader uses existing paragraph gap markers to find whole lines at each settled edge, leaving the active line clear. Manual mode skips clipping. Touch and wheel input interrupt animation. The existing memoized runs, character indices, sizing and scroll easing remain. A trial adding paragraph wrappers raised the 10,000-word DOM count by 715 without a speed gain, so it was discarded.
- Toolbar shuffle and unlimited continuation previously lost library filters. They now keep the eligible pool. Random already preferred unseen entries in a 12-item recent history and then the least recent. The current passage is excluded from New when alternatives exist. A one-item pool can repeat. Results skip unfinished attempts and can start at compatible continuation offsets.
- Restored event and deletion arrays shared mutable storage with bookmarks. They are now copied. Idle pause uses the same expiry check as manual pause. Pages results show Enter ↵ and guard focused links and summaries alongside existing controls, dialogs and repeat protection.
- No changes to scoring, Practice code, fonts, appearance defaults, keyboard feedback, background, Study, release configuration, storage schema or metadata. Existing tests explicitly require manual font/preset choices to sync both ways. Pages-only edits and paste leave Practice typography alone. At 1280 × 720 both Practice measurements were Consolas 27.52 px, line height 47.3344 px, normal letter spacing, 0 px word spacing, 1024 × 142 px at y=306.016.

## Library

| Measure | Before | After |
|---|---:|---:|
| Passages / built-in categories | 35 / 7 | 45 / 10 |
| Beginner / Intermediate / Advanced | 10 / 14 / 11 | 13 / 18 / 14 |
| Min / mean / max words | 252 / 257.94 / 300 | 250 / 328.13 / 1,362 |
| Short 150–250 | 0 | 3 |
| Original 252–266 | 34 | 34 |
| Medium 300–500 | 1 | 4 |
| Long 600–1,000 | 0 | 2 |
| Extended 1,200–2,000 | 0 | 2 |

General English, Short Stories, Technology, Science, History, Nature and Personal Development retain five each. Travel and Geography adds three, Education four and Society and Communication three. All 35 originals are unchanged. The existing minimum of 250 words puts the new short entries at the upper boundary. No exact duplicates or substantial wording overlap surfaced. Maximum pairwise Jaccard similarity of lowercased four-word sequences was 0.59% both times. This measures wording, not thematic similarity.

| Passage | Level / words | Excerpt |
|---|---|---|
| The Red Bag | Beginner / 250 | “My aunt travels with one red bag.” |
| The Road Above the Road | Intermediate / 335 | “By the time we finished breakfast it had crossed the face of the hill four times.” |
| A Useful Handover | Advanced / 336 | “The difficulty lies in deciding what counts as a finished task.” |
| Where the River Turns | Intermediate / 644 | “We had followed a canal.” |
| Testing an Index | Advanced / 638 | “The tenant knows the circumstances in which the difficulty arose.” |
| The Voice in the Back Room | Intermediate / 1,362 | “When the woman from the museum came to collect my mother's sewing machine, she brought a sound recorder.” |
| A Map for the Afternoon | Advanced / 1,342 | “A flight of steps on the shorter route may make the longer one particularly important to some members of the group.” |

## Production performance

Consecutive measurements used the same headless Chrome configuration, GPU disabled, 1280 × 720, fresh profiles and offline file URLs. The baseline rebuild from Git matched the initial JS/CSS hashes. Each row used 135 synthetic keydowns, one per animation frame, including errors and repeated Backspace. Times include React updates and a forced geometry read, excluding display presentation and hardware latency. Pasted workloads used five-letter words with breaks every 14 words. Paste and initialization are separate single observations in ms. DOM counts matched before and after.

| Words | Before median / P95 / P99 ms | After median / P95 / P99 ms | FPS before → after | Mean frame ms before → after | Paste / init ms before → after | Elements |
|---|---|---|---|---|---|---:|
| Built-in 300 | 4.0 / 6.3 / 10.2 | 3.6 / 6.1 / 13.4 | 57.0 → 57.4 | 17.5 → 17.4 | Already open | 391 |
| 250 | 5.1 / 8.7 / 10.9 | 4.4 / 6.8 / 8.1 | 59.6 → 59.1 | 16.8 → 16.9 | 2.7 / 29.5 → 2.3 / 16.0 | 413 |
| 1,000 | 4.7 / 7.2 / 8.1 | 4.1 / 7.3 / 9.4 | 60.0 → 59.6 | 16.7 → 16.8 | 2.1 / 22.2 → 2.0 / 28.5 | 575 |
| 2,000 | 4.1 / 5.9 / 9.9 | 5.1 / 8.3 / 10.7 | 60.0 → 59.1 | 16.7 → 16.9 | 3.2 / 31.6 → 2.3 / 37.2 | 788 |
| 5,000 | 5.0 / 6.7 / 10.0 | 5.4 / 7.0 / 9.1 | 60.0 → 60.0 | 16.7 → 16.7 | 4.4 / 45.7 → 5.7 / 52.7 | 1,433 |
| 10,000 | 8.2 / 11.5 / 18.7 | 7.6 / 11.6 / 15.7 | 56.3 → 56.3 | 17.8 → 17.8 | 10.1 / 107.9 → 9.3 / 106.8 | 2,504 |

One long task on the built-in and zero during the pasted typing samples on each build. At 10,000 words post-GC JS heap changed from 6,140 to 6,041 KiB before and 6,192 to 6,098 KiB after. Four restart, shuffle, paste and library cycles held at 521 listeners with 2,660–2,678 nodes after GC. These are short samples, insufficient to establish long-term memory stability.

A separate burst test processed 405 events in 135 frames with 60 Backspaces, alternating and consecutive errors, and paragraph changes. Every size ended at character 285 with zero sampled caret visibility misses and under 0.5 px settled horizontal error. At 10,000 words the first baseline reached 54 FPS and the first final run 35.4 FPS. Consecutive repeats yielded 35.1 and 33.5 FPS before, 33.6 and 38.2 after. Forcing three independent layouts per frame remains below refresh rate on this host. No speedup is claimed.

## Browser checks and evidence

- Checked 1920 × 1080, 1536 × 864, 1366 × 768, 1280 × 720, 1280 × 640, 768 × 1024 and 375 × 812. Initial and active readers with keyboard shown and hidden, library and both paste states had no measured horizontal overflow. At 1280 × 640 the action ended at y=600 collapsed and 609.8 expanded. At 375 × 812 it ended at 746.3 and 776.6. At 375 × 380 it remained visible at 357.6. Tab reached the title and Escape dismissed the editor.
- Reduced-motion typing on The Voice in the Back Room kept character 680 through all sizes and 12 rapid keyboard toggles. Pause, resume, 20 further characters and reload restored 700. Results showed 138 of 1,362 words and 10%. Mobile results actions fit within 375 px. Enter followed by repeat opened one fresh passage. A separate 60-second run reached timed results. Automated tests verify single recording, duplicate input guards, early completion, restoration and a simulated 11,000-word run.
- Chrome reported browser window states fullscreen then normal at 800 × 600 and 1078 × 702. Both kept the expected second character, as did 1.25× emulated page scaling. The document Fullscreen API request was denied. Alpine Glass, Dusk and Midnight loaded. No separate light theme is offered.
- All checks used desktop Chrome with emulated sizes and synthetic input. No physical mobile IME, native zoom controls, other browser engines or multi-hour browser soak were tested. Mobile keyboard pressure was simulated by reducing the viewport. The app's pre-existing shared explicit typography settings remain shared.

| View | Baseline | R2 |
|---|---|---|
| Desktop paste | [Before](screenshots/r2/before-1280-paste.png) | [After](screenshots/r2/after-1280-paste.png) |
| Mobile paste | [Before](screenshots/r2/before-375-paste.png) | [After](screenshots/r2/after-375-paste.png) |
| Desktop reader | [Before](screenshots/r2/before-1280-reader.png) | [After](screenshots/r2/after-1280-reader.png) |
| Mobile reader | [Before](screenshots/r2/before-375-reader.png) | [After](screenshots/r2/after-375-reader.png) |
| Typing | [Before](screenshots/r2/before-active.png) | [After](screenshots/r2/after-active.png) |
| Practice | [Before](screenshots/r2/before-practice.png) | [After](screenshots/r2/after-practice.png) |

Additional captures show [expanded options](screenshots/r2/after-expanded.png), [reduced viewport](screenshots/r2/after-compact.png) and [results](screenshots/r2/after-results.png).

## Build and Git

- npx vitest run passed 813 tests in 20 files. npx tsc --noEmit, npm run build, npm run build:study and git diff --check passed. Git reported line-ending warnings only.
- Public HTML grew from 4,845,684 to 4,879,078 bytes (+33,394, 0.69%). Vite gzip grew from 2,465.08 to 2,475.99 kB (+10.91 kB). Study HTML built at 6,675.53 kB. The public build ran directly from disk.
- Modified src/pages/PagesMode.tsx, Panels.tsx, Reader.tsx, engine.ts, model.ts, pages.css, passages.ts, src/results/ResultsDashboard.tsx, tests/pages.test.ts, tests/pagesResults.test.tsx and tests/session.test.ts. Added R2-report.md and 15 PNG captures under screenshots/r2. Browser harnesses and a comparison build were temporary and outside the repository.
- No dependency or version changes, manual production edits, branch changes, staging, commits, merges, tags, pushes or deployments.
