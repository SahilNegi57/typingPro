# TypingPRo · Alpine Glass
Open dist/index.html in Chrome for offline desktop practice. Start by typing the displayed text. Escape closes settings or exits focus. Opening settings leaves the timer running. Changing drills restarts the test.

For development install Node 22 and run npm ci followed by npm run dev. Run npm run build to regenerate the standalone HTML.

- src/main.tsx contains the React screens and keyboard handling.
- src/practice.ts generates drills and plays recorded mechanical key samples.
- src/style.css styles the layout and uses the generated lake.png scenery.

Accuracy counts correct attempts including spaces divided by all character attempts. Backspace removes a character but preserves the attempt. WPM uses remaining correct characters divided by five and elapsed minutes with a one-second minimum. Settings, the last 30 scores and appearance profiles use browser-local storage when available. File moves or different browser origins may separate saved data.

## v0.2
For a v0.1 upgrade, stop Vite, back up your original folder, and copy the new src folder and index.html into your existing project. No dependencies changed. Start with npm run dev and use the same browser and local URL to retain preferences. Choose Sound → Mechanical for original pitch. Other sounds use pitch variations. See src/audio/LICENSE.txt.

Time includes 15 and 30 seconds plus every minute from 1–10. Words supports up to 500. Keys runs separate 25-group drills. The report tracks missed target keys including corrected errors. Average intervals include pauses and measure time since the preceding press including backspace. No time is assigned to the first press. Graph rates count correct attempts in each interval, while overall speed counts retained correct characters. Daily streaks start with v0.2 and count local calendar days with finished tests. Old scores lack key data. Progress stores the latest 30 full reports locally.
