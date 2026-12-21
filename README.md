# TypingPRo · Alpine Glass
Open dist/index.html in Chrome for offline desktop practice. Start by typing the displayed text. Escape closes settings or exits Text Only. Opening settings leaves the timer running. Changing drills restarts the test.

For development install Node 22 and run npm ci followed by npm run dev. Run npm run build to regenerate the standalone HTML.

- src/main.tsx connects the practice screens, settings and history.
- src/Keyboard.tsx handles physical input and virtual key feedback.
- src/session.ts tracks practice, timing and the visible passage window.
- src/Passage.tsx and src/PracticeOptions.tsx render the passage and drill controls.
- src/practice.ts generates drills and plays recorded mechanical key samples.
- src/style.css styles the layout and uses the generated lake.png scenery.

Accuracy counts correct attempts including spaces divided by all character attempts. Backspace removes a character but preserves the attempt. WPM uses remaining correct characters divided by five and elapsed minutes with a one-second minimum. Settings, the last 30 scores and appearance profiles use browser-local storage when available. File moves or different browser origins may separate saved data.

## v0.2
For a v0.1 upgrade, stop Vite, back up your original folder, and copy the new src folder and index.html into your existing project. No dependencies changed. Start with npm run dev and use the same browser and local URL to retain preferences. Choose Sound → Mechanical for original pitch. Other sounds use pitch variations. See src/audio/LICENSE.txt.

## Practice controls

- Time offers 30 seconds, 60 seconds, 3 minutes, 5 minutes, Custom and Unlimited. For Custom, fill in both fields with whole numbers. Enter 0 for an unused field. The total can range from 1 second to 60 minutes.
- Words supports up to 500 words. Keys offers 10, 25, 50, 100 or 250 groups, plus the same timing options as Time. Edit any preset and choose Start to apply it. Reset restores the original seven letters. Closing the panel discards changes.
- Unlimited displays elapsed time. Choose Finish after typing to view results.
- Restart replays the same passage. Refresh generates another passage with the same settings. With a single letter, every group can be identical.
- Layout offers Reactive feedback for physical presses, Learning for the next expected key, and Both. Use the keyboard icon in the toolbar to show or hide the keyboard. Text Only hides controls and statistics until you press Escape or use the exit button. These changes keep your position.

The report tracks missed target keys including corrected errors. Average intervals include pauses and measure time since the preceding press including backspace. No time is assigned to the first press. Graph rates count correct attempts in each interval, while overall speed counts retained correct characters. Daily streaks start with v0.2 and count local calendar days with finished tests. Old scores lack key data. Progress stores the latest 30 full reports locally.
