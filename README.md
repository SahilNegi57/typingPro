# hillType · Alpine Focus
Open dist/index.html in Chrome for offline desktop practice. Start by typing the displayed text. Opening settings or exercise options pauses the clock. After closing the panel, start typing or choose Resume to continue.

## Development and release builds

Install Node 22 and run `npm ci`. Both production outputs are standalone HTML files.

| Command | Study | Output |
| --- | --- | --- |
| `npm run dev` | Full workspace | Local Vite server |
| `npm run build` | Coming Soon | `dist/index.html` |
| `npm run build:study` | Full workspace | `dist-study/index.html` (internal only) |

`studyEnabled` in `vite.config.js` selects the `#study-mode` module, navigation
badge and PDF worker handling at build time. Only the dev server and explicit
`study` mode enable the workspace. The public `#study` link opens the notice.
Saved settings and URL parameters cannot enable the editor.

For a future public Study release, set `studyEnabled` to `true` in the Vite
config, update the release tests and verify both offline outputs. Keep the
output directory selection separate. The [Pages workflow](.github/workflows/deploy.yml)
runs on pushes to `main` and manual dispatch. It builds with `npm run build`
and uploads only `dist/`. Keep `dist-study/` private.

## Public search and sharing

The homepage is the only public document. Vite copies the sitemap, mountain
favicon and social preview from `public/` into the build. Publish the entire
`dist/` directory. For offline practice, the HTML file alone is sufficient.

When moving to a custom domain, replace the absolute homepage URL (including
the trailing slash) throughout `index.html` and `public/sitemap.xml`. Match the
hosting path in Vite's `base` setting. The single-file plugin makes the built
favicon link relative. Verify the new Search Console property and submit its
sitemap after publishing. Keep existing verification tags for active owners.

## Application structure

- src/main.tsx connects the practice screens, settings and history.
- src/Keyboard.tsx handles physical input and virtual key feedback.
- src/session.ts tracks practice, timing and the visible passage window.
- src/Passage.tsx and src/PracticeOptions.tsx render the passage and drill controls.
- src/practice.ts handles balanced letter groups, targeted drills and recorded mechanical key samples.
- src/training/ contains the content, practice rules, generator, toolbar, settings, automatic control visibility and character analytics.
- src/style.css styles the layout and uses the generated lake.png scenery.

Accuracy counts correct attempts including spaces divided by all character attempts. Backspace removes a character but preserves the attempt. WPM uses remaining correct characters divided by five and elapsed minutes with a one-second minimum. Settings, practice choices and appearance profiles use LocalStorage when available. File moves or different browser origins may separate saved data.

## v0.2
For a v0.1 upgrade, stop Vite, back up your original folder, and copy the new src folder and index.html into your existing project. No dependencies changed. Start with npm run dev and use the same browser and local URL to retain preferences. Choose Sound → Mechanical for original pitch. Other sounds use pitch variations. See src/audio/LICENSE.txt.

## Practice Mode 2.0

Start typing immediately. The first Common Words warm-up begins with the familiar lake passage. Choose a preset in **Duration**, **Content** or **Difficulty** to apply it immediately. **Keys**, pangram choices and custom rules have an Apply button. Custom rules include a live preview. Changing the exercise asks before discarding an active attempt. Escape or clicking outside keeps the original exercise.

- **Content** offers Common Words, Sentences, Pangrams, Famous Quotes, Tongue Twisters, Numbers, Symbols and Mixed Practice. Choose any category to leave targeted practice.
- **Keys** includes row, hand, random and individual selections. When real words run out, letter groups use the selected alphabet. Missed-letter drills balance letters across groups. Space-only practice uses short words.
- **Pangrams** contain A through Z. Choose a starting line or draw one at random. Repeat and sequence practice can run continuously or use a limit. Each correct letter counts once regardless of case, even if subsequently erased. Misses never complete letters. Open Practice details in the results dashboard to check alphabet coverage for letter exercises.
- **Difficulty** ranges from Beginner through Expert. Choose Custom for advanced controls. Complete literary prompts keep their wording and case. Presets favour shorter or longer prompts, Custom includes all lengths and a pinned pangram overrides length preferences. Numbers and Symbols use dedicated formats and group sizes.
- **Custom** word exercises reserve positions two and four of each four-group cycle for optional numbers and symbols. Unused slots remain words. Capitalization and punctuation apply per remaining word. In custom Sentences the rates apply per sentence, with case applied to the opening word and codes printed on signs or labels. Rates are probabilities per eligible position. Zero skips it and 100% always uses it. Formatted numbers carry their own separators, percent and currency signs. Select Integers alone for digits without those marks.
- **Duration** offers 15, 30, 60 and 120 seconds directly. The sliders button opens custom timers from 1 second through 60 minutes, counts from 1 through 10,000, One round and Unlimited. Counts use whole rounds for sentences, quotations, tongue twisters and pangrams. One round is one complete prompt or ten word or key groups. Separating spaces between prompts count as input. Finish ends any attempt early once typing has started.
- **Restart** replays the same exercise. Tab restarts only while the typing area has focus. Use Escape or Shift+Tab to leave it. In **Settings → General → Typing Behaviour**, choose Enter or Off instead, or require the correct character to advance. **Generate new exercise** (shuffle icon) draws fresh content with the same rules. Pinned lines and single-character pools may repeat. Strict input counts mistakes but holds the cursor until the expected key is pressed.
- **Settings → Keyboard** offers a full keyboard or compact letters, Reactive feedback for presses, Learning for the next key and Both. Shift applies to the next virtual character. Caps toggles letter case. The full board uses US QWERTY positions. Physical input follows the character supplied by the browser.
- **While typing**, the time or exercise progress appears above the passage. In **Settings > Appearance > During typing**, choose which live metrics to show and whether to hide controls and the pointer. Move the pointer, tap the screen, or press Escape or Shift+Tab in Practice to reveal controls without pausing. Typing hides them again. After nine seconds of inactivity, Practice pauses and shows the controls. Your next character resumes the clock and counts toward the exercise.
- **Alt + K** toggles the keyboard in the current view. The keyboard icon on the toolbar does the same. Pause, Resume and Finish appear during practice. The keyboard stays visible while typing if you enabled it. New users start with the keyboard hidden. Saved visibility and text sizes still apply. Choose automatic text size in Appearance for responsive sizing.
- **Profiles** saved in Practice include the current setup and appearance. Older appearance-only profiles still work. Practice choices persist across refreshes, while the live attempt starts fresh. Reset preferences in Progress keeps history and profiles.

### Offline content and scoring

The word bank is drawn from the application's original passage library. Sentence templates combine compatible subjects and actions. The bundled quotation library contains 70 excerpts from Shakespeare's plays, transcribed from the public-domain Hurst edition of [A Collection of Familiar Quotations](https://www.gutenberg.org/ebooks/16732). Each quotation identifies the play. No content is requested from the network during practice.

The existing LocalStorage keys retain previous settings. Reports add optional practice metadata to the existing IndexedDB records and JSON backups. Old reports remain available under Earlier practice with no inferred level. The session calendar and streak still cover all activity. Apply the Content, Difficulty and Practice length filters to compare specific exercises. Best comparisons require matching content, difficulty, limits and relevant rules. Incomplete and unlimited sessions do not earn these comparisons.

Expand Practice details for coverage, missed targets and character accuracy. Number accuracy measures digit targets. Capitalization measures uppercase targets. Punctuation used in Symbols also counts toward that exercise's symbol accuracy. A dash indicates no recorded attempts.

### Practice results

- Hover, tap or use the arrow keys on Typing rhythm to inspect an interval. The mint line shows cumulative WPM from retained correct characters. The dashed line counts all attempts over the last three seconds, or the time available at the start. The Raw WPM total covers the whole test.
- Red crosses mark mistakes, including those you corrected. View key breakdown lists the expected keys. Response times include pauses and measure the time since the preceding press, including Backspace. The first press has no response time. Opening Progress pauses the practice clock and excludes that pause from the measurements.
- Peak burst is the fastest full second of correct attempts, converted to WPM. Consistency is 100 divided by one plus the population standard deviation of those rates divided by their mean. Idle seconds count. A partial final second is excluded. Consistency needs two full seconds and a positive mean.
- Best correct streak counts consecutive correct attempts. Daily practice streak counts local calendar days with completed tests since v0.2. Comparisons use earlier matching tests in saved history. Older reports show their recorded interval rates when the detailed timeline is unavailable.

## Progress and local data

- Use the top filters to compare modes, test ranges and identical timed durations. Timed key sessions belong to both Timed and Custom keys. Unlimited key sessions belong to both Unlimited and Custom keys.
- The overview averages session WPM and weights accuracy by character attempts. Arrows compare equal groups of at least three tests at each end of the selected range. The calendar and streaks use all available local activity.
- Use the arrow keys on the chart to inspect individual sessions. Choose letters on the keyboard heatmap to create a targeted drill. Recommendations require at least ten attempts and a recorded error. Average intervals use the number of timing samples in each report.
- Detailed reports use IndexedDB without a 30-report cap. The app copies valid earlier reports, checks the saved copies, and keeps the LocalStorage originals. Earlier scores without reports remain available in Session history. A striped calendar day has an activity record without detailed results.
- Data management exports all available history. Export JSON before moving the HTML file, switching browsers or clearing site data. Import JSON merges backups by report ID and keeps settings and profiles intact. CSV is for spreadsheet analysis.
- Clear practice history removes reports, old scores and activity dates after confirmation. Reset preferences keeps saved profiles and history. Browser storage limits still apply. If the app cannot persist data, export a backup before closing the page.

## Pages

Choose **Pages** between Practice and Progress. The Library button in the toolbar opens a searchable library of 35 passages across seven categories. Star favourites, filter to the last seven days of practice, or sort by title, progress, difficulty or recency. The progress bar counts characters. A partial word still counts as a word left. Estimates use 40 words per minute. The first story, *The Last Ferry*, comes from the supplied Pages prototype.

- **Reading settings** offers Typing, Reading and Custom presets. Typing uses a monospaced font and highlights the next expected space. Choose Off, Current space only or All spaces. Word spacing changes the visual gap only. Holding Space does not type through the next word. Separate extra presses still count as mistakes.
- The passage progress bar stays visible while typing. Move the pointer or tap to reveal the controls and live metrics.
- Start typing to start the clock. Enter advances a paragraph. Lines wrap automatically. With the Enter requirement off, typing continues into the next paragraph automatically. Choose Reading settings to change text matching, corrections, normalization, type, spacing, visibility and scrolling. Profiles include reading preferences.
- Choose 30 seconds, 1, 2, 3 or 5 minutes, a custom time from 1 second to 60 minutes, Unlimited or Complete passage. Continue passage begins a new score at the stopping point. In Unlimited, Continue to next carries the current score into another passage. Finish opens the shared results dashboard.
- Escape pauses typing. Opening settings, leaving Pages or hiding the tab pauses the clock. Reopen Pages and start typing or choose Resume to continue. The library remembers unfinished passages independently. Restart discards the unfinished attempt after confirmation. Finish saves a report and offers Continue passage at the same position with fresh statistics.
- Paste text accepts plain text. The default keeps the original and bookmark in this tab's session storage. Browser session recovery may restore them. Check Save this passage to keep a local copy across visits. The library provides editing, renaming and deletion. Use a non-sensitive title. History includes titles, counts, per-key statistics and timed missed targets, which can reveal information about the text. It omits the original passage body.
- Progress → Pages shows active time, WPM, accuracy, completed passages, words typed, completion rates and category and difficulty summaries. Multi-passage sessions spanning categories or levels are grouped as Mixed. A word counts when its end is reached. Progress through an earlier part of a continued passage is excluded from the new word total.
- Pages keeps its library and bookmarks separately from history in IndexedDB (typingpro-pages), with local storage fallback when IndexedDB is absent. Changes are checkpointed every two seconds during typing and on pause. History backups do not include passage originals or unfinished bookmarks. Keep your own copy of important material and use the same browser and file location. Avoid simultaneous edits from multiple tabs.
