# hillType R3-A verification

Practice and Pages now accept native text edits after a tap on the passage or the **Tap to type** indicator. The initial page stays unfocused for text entry. Real Android and iOS keyboard testing remains outstanding.

## Implementation

The previous targets were focusable regions. They accepted hardware key events, but browsers had no editable field to activate. The keyboard toggle controlled hillType's guidance board.

The new shared, accessible textarea receives focus synchronously on click. It sits outside the passage regions, so their global composition handler skips it. The hardware handler already excludes textareas. Each edit follows the existing Practice or Pages handler into the original session engine. Focus, viewport changes and empty Backspace leave the timer alone.

- Beforeinput filters marked assistance and supplies fallback metadata. Input commits ordinary edits, including batches, line breaks and deletion. Composition updates stay provisional until compositionend. A matching same-turn final input is suppressed. A small reset buffer keeps Backspace available.
- Autocorrection, capitalization, spellcheck and completion are requested off. Paste, drop, marked dictation and multi-character replacement suggestions are excluded. Individual replacement symbols and committed text are accepted. An IME that reports a suggestion as plain typed text cannot be distinguished reliably. Such text can affect speed. Floating keyboards that report no viewport change can obscure content.
- Coarse primary input without hover plus a screen and viewport short side of at most 600 CSS pixels selects the phone layout. Tablets keep the desktop board option and get native entry with the board off. Phones hide the board without writing the saved preference. Narrow mouse windows keep desktop input.
- Phone styles group controls, align navigation and the Study badge, and preserve the existing typography. While the viewport shrinks, controls fold away and the reader follows the available height and offset. On very short Practice screens the active two lines take priority over stats. Dialogs and results release the typing field. The existing results dashboard fit the measured widths without a redesign.

## Verification

| Check | Final result |
| --- | --- |
| npx vitest run | 822 passed across 21 files, including the original 813 and 9 new tests |
| npx tsc --noEmit | Passed |
| npm run build | Passed. Offline HTML grew from 4,879,078 to 4,888,537 bytes, +9,459 bytes (+0.19%). Vite gzip grew from 2,475.99 to 2,478.68 kB |
| npm run build:study | Passed. HTML grew from 6,675,528 to 6,685,015 bytes |
| git diff --check | Passed with Windows line-ending warnings only |

**Desktop Chrome.** Initial captures preceded implementation. The random Practice draw differed on replay, so the retained pairs use an isolated rebuild of unchanged revision 6e7eb68 and the final offline build with the same deterministic draw, fresh profiles, Alpine defaults and reduced motion. All ten PNG pairs were byte-identical. [Original measurements](screenshots/r3a/original.json) and [final measurements](screenshots/r3a/final.json) matched, including font, size, line height, spacing and component rectangles.

| Viewport | Practice | Pages |
| --- | --- | --- |
| 1920x1080 | [Before](screenshots/r3a/original-practice1920x1080.png) · [After](screenshots/r3a/final-practice1920x1080.png) | [Before](screenshots/r3a/original-pages1920x1080.png) · [After](screenshots/r3a/final-pages1920x1080.png) |
| 1536x864 | [Before](screenshots/r3a/original-practice1536x864.png) · [After](screenshots/r3a/final-practice1536x864.png) | [Before](screenshots/r3a/original-pages1536x864.png) · [After](screenshots/r3a/final-pages1536x864.png) |
| 1366x768 | [Before](screenshots/r3a/original-practice1366x768.png) · [After](screenshots/r3a/final-practice1366x768.png) | [Before](screenshots/r3a/original-pages1366x768.png) · [After](screenshots/r3a/final-pages1366x768.png) |
| 1280x720 | [Before](screenshots/r3a/original-practice1280x720.png) · [After](screenshots/r3a/final-practice1280x720.png) | [Before](screenshots/r3a/original-pages1280x720.png) · [After](screenshots/r3a/final-pages1280x720.png) |
| 1280x640 | [Before](screenshots/r3a/original-practice1280x640.png) · [After](screenshots/r3a/final-practice1280x640.png) | [Before](screenshots/r3a/original-pages1280x640.png) · [After](screenshots/r3a/final-pages1280x640.png) |

A separate normal-motion check at 1280 × 720 measured the same 280 ms board transition and dimensions in both builds (Practice 760 × 179, Pages 680 × 160). Alt+K, first character, Tab restart, Pages Backspace and narrow-window hardware input passed. Switching to phone emulation hid the enabled board and returning to desktop restored it.

**Chrome mobile emulation.** The Vite development server and public single-file build were exercised separately. The full production matrix covered 320 × 568, 360 × 640, 360 × 800, 375 × 812, 390 × 844, 393 × 873, 412 × 915, 430 × 932 and 768 × 1024, each in both orientations and both modes. All 36 cases focused the textarea on tap, had no horizontal page overflow at landing and kept the caret visible at 49% simulated height. Representative active captures use 390 × 380. These are viewport simulations with no keyboard overlay.

Chrome also exercised IME commit, hardware-style character and Backspace events, blocked edits, repeated errors, repeated opening and closing, pause and resume, 15-second expiry with input focused, new tests, restart, shuffle, settings, search, optional title, a 60,000-character custom passage, forward and reverse scrolling, results, Continue and New passage. The results page scrolled vertically at 320 and 390 pixels wide without horizontal overflow. WebKit was unavailable. No physical phone, Bluetooth keyboard or vendor IME was verified.

| Mobile captures | Additional views |
| --- | --- |
| [Practice](screenshots/r3a/phone-practice.png) | [Reduced height](screenshots/r3a/phone-practice-reduced.png) · [Small](screenshots/r3a/phone-practice-small.png) · [Landscape](screenshots/r3a/phone-practice-land.png) |
| [Pages](screenshots/r3a/phone-pages.png) | [Reduced height](screenshots/r3a/phone-pages-reduced.png) · [Small](screenshots/r3a/phone-pages-small.png) · [Landscape](screenshots/r3a/phone-pages-land.png) |
| [Library](screenshots/r3a/phone-library.png) | [Paste text](screenshots/r3a/phone-paste.png) · [Difficulty](screenshots/r3a/phone-difficulty.png) |
| [Results](screenshots/r3a/phone-results.png) | [Full dashboard](screenshots/r3a/phone-dashboard.png) |

## Android check before deployment

1. Connect the PC and phone to the same trusted Wi-Fi. In PowerShell run the following commands.

~~~powershell
Set-Location C:\Users\HP\Desktop\TypingPRo
npm run dev -- --host 0.0.0.0 --port 5173 --strictPort
~~~

2. If Windows prompts, allow Node on private networks only. Open Vite's **Network** URL in Chrome on the phone, including the trailing /typingPro/ path. For example, use http://192.168.1.20:5173/typingPro/ with the PC's actual Wi-Fi IPv4 address from ipconfig. Keep PowerShell open. The development build enables Study by design.
3. Check that no keyboard appears on load. Tap the badge, wait two seconds, and confirm the timer stays still. Enter one wrong letter, hold Backspace, then type capitals, spaces, quotes and numbers. Check that each edit counts once and that no second keyboard appears.
4. Dismiss with Android Back, tap the passage again, rotate, switch apps, return and resume. Check the active line, pause, restart and finish a 15-second test. Scroll to the results actions.
5. In Pages, type across a paragraph using Enter and Backspace. Check manual scrolling, reopening, Continue and New passage. Try library search, title and pasted text. Confirm form edits do not score. Repeat with Gboard and Samsung Keyboard or Samsung Internet if available.
6. Press Ctrl+C in PowerShell to stop the server. If the phone cannot connect, verify the private firewall rule and avoid guest Wi-Fi that isolates clients.

## Scope and Git

Modified src/main.tsx, src/Passage.tsx, src/pages/PagesMode.tsx and src/pages/Reader.tsx. Added src/NativeTyping.tsx, src/mobile.css, tests/mobile.test.tsx, this report and screenshots/r3a/. Browser scripts and the original comparison build remained outside the repository.

Branch feature/release-hardening stayed at 6e7eb68. No staging, commit, merge, switch, push, tag or deployment. No dependency, version, scoring, timing, passage, SEO, verification or Study flag changes. Both output directories were generated only by the build commands.
