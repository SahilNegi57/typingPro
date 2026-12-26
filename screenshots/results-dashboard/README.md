# TypingPRo results dashboard

Chrome 159.0.8154.113 on Windows, headless at normal zoom and device scale factor 1. The screenshots compare a separate build of the starting source with the regenerated production file. Both runs replayed the same 60-second Common Words session using a seeded passage, simulated key events and an accelerated clock in an isolated profile. Both produced 45 WPM, 95% accuracy and 13 errors in 240 attempts. Practice details remained collapsed.

## Screenshots and measurements

Each pair shows the original and updated measurements in CSS pixels. The plot excludes the legend, time labels and interaction instructions. The header was fully visible at the top of every page. Horizontal overflow was zero throughout. The action column describes the updated dashboard.

| Viewport | Original | Updated | Document height | Vertical overflow | Card height | Plot height | All actions visible |
|---|---|---|---:|---:|---:|---:|---|
| 1280 × 600 | [Before](before-1280x600.png) · [Full page](before-1280x600-full.png) | [After](after-1280x600.png) | 624 → 600 | 24 → 0 | 561 → 533 | 150 → 160 | Yes |
| 1366 × 650 | [Before](before-1366x650.png) | [After](after-1366x650.png) | 650 → 650 | 0 → 0 | 570 → 555 | 150 → 168 | Yes |
| 1366 × 768 | [Before](before-1366x768.png) | [After](after-1366x768.png) | 768 → 768 | 0 → 0 | 698 → 637 | 250 → 215 | Yes |
| 1440 × 800 | [Before](before-1440x800.png) | [After](after-1440x800.png) | 800 → 800 | 0 → 0 | 728 → 660 | 274 → 228 | Yes |
| 1536 × 730 | [Before](before-1536x730.png) | [After](after-1536x730.png) | 730 → 730 | 0 → 0 | 662 → 611 | 221 → 200 | Yes |
| 1920 × 826 | [Before](before-1920x826.png) | [After](after-1920x826.png) | 826 → 826 | 0 → 0 | 753 → 678 | 294 → 238 | Yes |
| 1920 × 1080 | [Before](before-1920x1080.png) | [After](after-1920x1080.png) | 1080 → 1080 | 0 → 0 | 994 → 819 | 432 → 320 | Yes |
| 768 × 1024 | [Before](before-768x1024.png) · [Full page](before-768x1024-full.png) | [After](after-768x1024.png) · [Full page](after-768x1024-full.png) | 1143 → 1024 | 119 → 0 | 1059 → 911 | 238 → 220 | Yes |
| 390 × 844 | [Before](before-390x844.png) · [Full page](before-390x844-full.png) | [After](after-390x844.png) · [Full page](after-390x844-full.png) | 1225 → 1198 | 381 → 354 | 1147 → 1120 | 182 → 186 | After scrolling |
| 360 × 640 | [Before](before-360x640.png) · [Full page](before-360x640-full.png) | [After](after-360x640.png) · [Full page](after-360x640-full.png) | 1333 → 1179 | 693 → 539 | 1255 → 1101 | 182 → 160 | After scrolling |

The [original measurements](before.json) and [updated measurements](after.json) include the complete chart area (`rhythm`), the bottom edge of the action row (`actionBottom`) and the document scroll position (`y`). Visibility checks use the bounding rectangles of the header and each action button at scroll position zero. Both phone sizes also passed the action visibility check after scrolling to the bottom.

## Tooltip screenshots

[Alpine Glass](tooltip-peak.png) · [Midnight](tooltip-midnight.png) · [Dusk](tooltip-dusk.png) · [Mobile left edge](tooltip-mobile-left.png) · [Mobile right edge](tooltip-mobile-right.png)

## Interaction checks

- Checked placement above and below triggers near all four viewport edges, focus, Escape, emulated touch, outside dismissal and reduced motion.
- Resized between 1366 × 768, 390 × 844 and 1920 × 826. The chart retained all 13 errors, the midpoint selected second 30 and the final WPM marker stayed within 0.02 CSS pixels of the SVG endpoint.
- Checked the legend, keyboard timeline and error navigation, missed key expansion, key breakdown, score explanations and practice details.
- Completed timed, word-count, Selected Keys, Sentences, Mixed Practice and Pages sessions. Confirmed the passage resumed at the same character. Checked zero errors and an accelerated unlimited session with 175 errors over 3,882 seconds.
- At 1280 × 600 with a 200% root font size and expanded Mixed Practice details, the page scrolled vertically and every action remained reachable.

The viewport matrix uses Chrome's desktop rendering engine with CSS viewport overrides. Touch events were emulated. Physical devices, assistive technology and other browser engines were outside this run.
