# TypingPRo · Alpine Glass
Open dist/index.html in Chrome for offline desktop practice. Start by typing the displayed text. Escape closes settings or exits Text Only. Opening settings leaves the timer running. Changing drills restarts the test.

For development install Node 22 and run npm ci followed by npm run dev. Run npm run build to regenerate the standalone HTML.

- src/main.tsx connects the practice screens, settings and history.
- src/Keyboard.tsx handles physical input and virtual key feedback.
- src/session.ts tracks practice, timing and the visible passage window.
- src/Passage.tsx and src/PracticeOptions.tsx render the passage and drill controls.
- src/practice.ts generates drills and plays recorded mechanical key samples.
- src/style.css styles the layout and uses the generated lake.png scenery.

Accuracy counts correct attempts including spaces divided by all character attempts. Backspace removes a character but preserves the attempt. WPM uses remaining correct characters divided by five and elapsed minutes with a one-second minimum. Settings, practice choices and appearance profiles use LocalStorage when available. File moves or different browser origins may separate saved data.

## v0.2
For a v0.1 upgrade, stop Vite, back up your original folder, and copy the new src folder and index.html into your existing project. No dependencies changed. Start with npm run dev and use the same browser and local URL to retain preferences. Choose Sound → Mechanical for original pitch. Other sounds use pitch variations. See src/audio/LICENSE.txt.

## Practice controls

- Time offers 30 seconds, 60 seconds, 3 minutes, 5 minutes, Custom and Unlimited. For Custom, fill in both fields with whole numbers. Enter 0 for an unused field. The total can range from 1 second to 60 minutes.
- Words supports up to 500 words. Keys offers 10, 25, 50, 100 or 250 groups, plus the same timing options as Time. Edit any preset and choose Start to apply it. Reset restores the original seven letters. Closing the panel discards changes.
- Unlimited displays elapsed time. Choose Finish after typing to view results.
- Restart replays the same passage. Refresh generates another passage with the same settings. With a single letter, every group can be identical.
- Layout offers Reactive feedback for physical presses, Learning for the next expected key, and Both. Use the keyboard icon in the toolbar to show or hide the keyboard. Text Only hides controls and statistics until you press Escape or use the exit button. These changes keep your position.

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
