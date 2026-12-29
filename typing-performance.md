# Practice typing performance

## What caused the slowdown

Chrome applied two blurred text shadows to the native underline on every wrong character. The cost of repainting the passage rose as visible errors accumulated. Holding Backspace stayed slow after the falling characters disappeared.

With the drop budget already in place, successive four-second wrong-key runs at 40 keys/s produced 25 and 30 frame intervals with the original error styling. Removing the underline alone produced 235 intervals. Removing only its inherited text shadows produced 238. Drawing the 1px line as a background produced 239 and kept the glyph shadows. The fix uses that background and preserves a native underline in forced-colors mode.

Every wrong key also measured the caret, created an animated span and scheduled a timeout. Across the two matched wrong-key runs, slot reads fell from 600 to 78 and their combined measured time fell from 918.4ms to 6.5ms. Chrome reported 1,243 layouts before and 723 after. These counts include normal browser layouts.

## Changes

- Score each key immediately. Sample only decorative drops during bursts, spacing held-key drops by at least 180ms while others are active. Cap overlapping drops at eight. Release slots on animation completion, cancellation or timeout.
- Snap the caret on repeats, quick bursts and row changes. Retain 45ms single-step motion in either direction and 145ms line transitions.
- Reuse unchanged virtual-key feedback and memoize the header and Practice controls. Keep current callbacks available after a session change. The existing passage window and session scoring formulas stay intact.

## How to read the measurements

The tests used a local single-file production build in headless desktop Chrome 159.0.8154.113, software rendering, an 1100 × 800 window, unlimited Common Words practice and live errors enabled. The matched comparison uses the same eight scenarios in order with the virtual keyboard hidden. Exercise text is randomized. The separate keyboard-on run verified the keyboard's visibility in the DOM.

Each held sequence starts with a keydown and continues with repeat events using one physical code. Correct sequences supply the next expected character, including spaces. Wrong sequences supply 9. Normal, rapid and mixed runs use individual presses. The harness compares the session's hit count, errors, typed length, visible completed characters, pointer parent and expected character after every key. A correct tap follows each release immediately.

DOM and frame columns show median / P95 / P99 in milliseconds. DOM time runs from synthetic keydown dispatch through the React update at the microtask checkpoint. It excludes OS input queues and display latency. Frame times use requestAnimationFrame intervals. FPS is the interval count divided by their total duration. Intervals over 25ms indicate missed frame opportunities on a 60Hz display. Long tasks use Chrome's 50ms threshold. Next key measures the immediate post-release tap through its DOM update.

Elements are document element counts at start / sampled peak / after 1.05s of cleanup. Passage window changes affect the totals. Heap figures use forced garbage collection between scenarios and show initial / highest sampled / final MiB. The session intentionally retains input events for scoring and review. React counts cover root commits including clock ticks. The harness did not collect individual component render counts. Browser instrumentation adds overhead. These results cannot guarantee smoothness on physical devices.

## Summary

| Series | Inputs | DOM ms | Frame ms | FPS | React commits | Peak drops | Peak timeouts | Peak pending frames | Heap MiB | Mismatches |
|---|---:|---|---|---:|---:|---:|---:|---:|---|---:|
| Baseline | 1533 | 2.6 / 6.3 / 9.2 | 16.7 / 133.3 / 200 | 32.79 | 1797 | 57 | 58 | 2 | 3.31 / 5.74 / 4.84 | 0 |
| Optimized, matched | 1533 | 1.3 / 3 / 4.7 | 16.7 / 16.7 / 16.8 | 59.81 | 1795 | 8 | 9 | 2 | 3.29 / 5.92 / 4.64 | 0 |
| All 24 held-key runs | 8400 | 1.2 / 2.6 / 4.2 | 16.7 / 16.7 / 16.8 | 59.95 | 8527 | 5 | 6 | 2 | 4.21 / 7.64 / 5.38 | 0 |
| Keyboard shown | 1533 | 1.1 / 2.4 / 3.4 | 16.7 / 16.7 / 16.8 | 59.93 | 1799 | 8 | 9 | 2 | 3.31 / 5.6 / 4.67 | 0 |

During the 24 held-key runs, the first quarter of each run combined measured 1.2 / 2.7 / 4.7 ms for DOM updates. The final quarters measured 1.2 / 2.5 / 3.8 ms. The post-release tap measured 1.8 / 4.3 / 5.2 ms. The highest number of drops remaining after cleanup was 0. After cleanup the harness recorded a maximum of one pending timeout and 0 pending animation frames. The measurement harness itself uses one timeout and one frame callback while sampling.

Both matched runs registered a cold-start long task on the first input (72ms before and 71ms after). No other long tasks occurred in those matched runs. The cause of that startup cost was not isolated.

A separate Chrome DevTools input check used a temporary repeated-letter fixture with the keyboard visible. It held A for 200 events over 10 seconds, Backspace for 150 over five seconds and 9 for 180 over six seconds. Chrome delivered 527 repeat events after the three initial keydowns. The final session recorded 384 scored characters including the setup key and three post-release taps, 180 errors and position 234. No drops remained after cleanup.

## Baseline with keyboard hidden

| Input | Keys/s | Seconds | DOM ms | Frame ms | FPS | Frames >25ms | Long tasks | Peak drops | Elements | Next key ms |
|---|---:|---:|---|---|---:|---:|---:|---:|---|---:|
| normal | 6 | 3 | 2.2 / 71.1 / 71.1 | 16.7 / 16.7 / 16.8 | 59.3 | 1 | 1 | 0 | 433 / 465 / 465 | 4.4 |
| rapid | 35 | 3 | 1.5 / 2.2 / 3.8 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 0 | 465 / 573 / 573 | 2.4 |
| mixed | 30 | 3 | 2.1 / 4.8 / 6.8 | 16.7 / 33.3 / 50 | 54.61 | 12 | 0 | 13 | 573 / 678 / 666 | 2.3 |
| correct | 60 | 5 | 2.1 / 5.2 / 7.6 | 16.7 / 33.4 / 66.6 | 51.17 | 30 | 0 | 0 | 666 / 716 / 707 | 4.2 |
| wrong | 60 | 5 | 3.9 / 7.7 / 9.7 | 50 / 183.3 / 316.7 | 13.82 | 47 | 0 | 57 | 707 / 779 / 622 | 3.5 |
| back | 30 | 4 | 2.6 / 3.9 / 4.4 | 33.4 / 399.9 / 566.7 | 10.66 | 25 | 0 | 0 | 622 / 712 / 630 | 2.2 |
| wrong | 30 | 10 | 3.8 / 7.4 / 10.4 | 133.3 / 216.67 / 266.7 | 7.1 | 71 | 0 | 28 | 630 / 752 / 674 | 2.2 |
| correct | 30 | 10 | 1.5 / 3.8 / 5 | 16.7 / 50 / 116.7 | 45.85 | 46 | 0 | 0 | 674 / 724 / 715 | 1.6 |

## Optimized with keyboard hidden

| Input | Keys/s | Seconds | DOM ms | Frame ms | FPS | Frames >25ms | Long tasks | Peak drops | Elements | Next key ms |
|---|---:|---:|---|---|---:|---:|---:|---:|---|---:|
| normal | 6 | 3 | 1.5 / 69.2 / 69.2 | 16.7 / 16.7 / 16.8 | 58.94 | 1 | 1 | 0 | 433 / 465 / 465 | 1.5 |
| rapid | 35 | 3 | 1.1 / 1.5 / 1.7 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 0 | 465 / 573 / 573 | 1.8 |
| mixed | 30 | 3 | 1.1 / 2.2 / 4 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 8 | 573 / 671 / 665 | 2.4 |
| correct | 60 | 5 | 1.4 / 4.1 / 6.1 | 16.7 / 16.7 / 16.8 | 59.6 | 2 | 0 | 0 | 665 / 716 / 701 | 2 |
| wrong | 60 | 5 | 1.4 / 3.5 / 5 | 16.7 / 16.7 / 16.8 | 59.8 | 1 | 0 | 5 | 701 / 727 / 612 | 4.3 |
| back | 30 | 4 | 1.3 / 2.3 / 3.2 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 0 | 612 / 723 / 622 | 1.9 |
| wrong | 30 | 10 | 1.3 / 2.2 / 2.8 | 16.7 / 16.7 / 16.8 | 59.9 | 1 | 0 | 4 | 622 / 737 / 600 | 2 |
| correct | 30 | 10 | 1.2 / 1.6 / 2.1 | 16.7 / 16.7 / 16.8 | 59.9 | 1 | 0 | 0 | 600 / 688 / 642 | 1.8 |
| correct | 30 | 5 | 1.2 / 1.7 / 1.8 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 0 | 642 / 728 / 728 | 2.1 |
| wrong | 30 | 5 | 1.4 / 2.6 / 3.2 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 4 | 728 / 742 / 618 | 1.7 |
| correct | 20 | 5 | 1.2 / 1.6 / 1.9 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 0 | 618 / 720 / 720 | 1.7 |
| wrong | 20 | 5 | 1.3 / 2.1 / 2.7 | 16.7 / 16.7 / 16.8 | 59.8 | 1 | 0 | 4 | 720 / 739 / 626 | 1.7 |
| correct | 10 | 5 | 1.2 / 1.8 / 2.1 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 0 | 626 / 661 / 610 | 1.6 |
| wrong | 10 | 5 | 1.6 / 2.8 / 3.4 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 4 | 610 / 665 / 661 | 2.5 |
| correct | 60 | 10 | 1 / 1.8 / 2.7 | 16.7 / 16.7 / 16.8 | 59.9 | 1 | 0 | 0 | 661 / 741 / 548 | 2.3 |
| wrong | 60 | 10 | 1.2 / 2.7 / 4.1 | 16.7 / 16.7 / 16.8 | 59.9 | 1 | 0 | 5 | 548 / 747 / 632 | 2.8 |
| correct | 20 | 10 | 1 / 1.7 / 1.9 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 0 | 632 / 742 / 567 | 1.6 |
| wrong | 20 | 10 | 1.2 / 2.2 / 2.5 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 4 | 567 / 712 / 708 | 1.5 |
| correct | 10 | 10 | 1.1 / 1.7 / 2.2 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 0 | 708 / 745 / 611 | 1.8 |
| wrong | 10 | 10 | 1.5 / 2.4 / 3.3 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 4 | 611 / 671 / 649 | 1.8 |
| correct | 60 | 20 | 1.3 / 2.4 / 3.2 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 0 | 649 / 744 / 618 | 1.9 |
| wrong | 60 | 20 | 1.2 / 3.8 / 5 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 5 | 618 / 721 / 658 | 2 |
| correct | 30 | 20 | 1 / 1.7 / 2.3 | 16.7 / 16.7 / 16.8 | 59.95 | 1 | 0 | 0 | 658 / 737 / 737 | 1.4 |
| wrong | 30 | 20 | 1.1 / 2.3 / 3.6 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 4 | 737 / 745 / 622 | 1.5 |
| correct | 20 | 20 | 1.1 / 1.6 / 2 | 16.7 / 16.8 / 16.8 | 59.9 | 1 | 0 | 0 | 622 / 731 / 693 | 1.8 |
| wrong | 20 | 20 | 1.3 / 2.3 / 3.2 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 4 | 693 / 738 / 643 | 2 |
| correct | 10 | 20 | 1.2 / 2 / 2.7 | 16.7 / 16.7 / 16.8 | 59.8 | 2 | 0 | 0 | 643 / 735 / 590 | 5.2 |
| wrong | 10 | 20 | 1.5 / 2.4 / 2.9 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 4 | 590 / 732 / 728 | 1.9 |
| back | 30 | 5 | 0.9 / 1.3 / 1.4 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 0 | 728 / 727 / 643 | 1.6 |

## Optimized with keyboard shown

| Input | Keys/s | Seconds | DOM ms | Frame ms | FPS | Frames >25ms | Long tasks | Peak drops | Elements | Next key ms |
|---|---:|---:|---|---|---:|---:|---:|---:|---|---:|
| normal | 6 | 3 | 1.7 / 19.4 / 19.4 | 16.7 / 16.8 / 33.2 | 58.95 | 2 | 0 | 0 | 433 / 465 / 465 | 2.4 |
| rapid | 35 | 3 | 1.2 / 2.2 / 3 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 0 | 465 / 573 / 573 | 3 |
| mixed | 30 | 3 | 1.8 / 4 / 4.8 | 16.7 / 16.8 / 16.8 | 60 | 0 | 0 | 8 | 573 / 672 / 666 | 4 |
| correct | 60 | 5 | 1.1 / 2.3 / 3 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 0 | 666 / 714 / 711 | 1.8 |
| wrong | 60 | 5 | 1.1 / 2.3 / 3 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 5 | 711 / 735 / 625 | 1.8 |
| back | 30 | 4 | 1.1 / 1.9 / 2.1 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 0 | 625 / 731 / 635 | 1.6 |
| wrong | 30 | 10 | 1.1 / 2.2 / 2.6 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 4 | 635 / 744 / 614 | 1.7 |
| correct | 30 | 10 | 1.1 / 2.2 / 3.5 | 16.7 / 16.7 / 16.8 | 60 | 0 | 0 | 0 | 614 / 744 / 658 | 1.6 |

