# RepGrade 2.0: review and plan for the next level

Status: plan for the owner. Builds on branch `claude/redesign-logbook` (steps 1–6 of `DEBATE_RESULT.md` are done).

## Review: what works

- **Workout rows feel like a log now.** Underlined fields, big numbers and last time's numbers in pencil grey are the strongest part of the redesign.
- **One colour, used sparingly.** The completed set and PRs stand out because nothing else competes with them.
- **Clear flow during a workout.** The "Ferdig" (Done) button, the "Til økta" (back to workout) bar and the rest timer make it obvious what's next.
- **The Spine is recognisable.** Plates on a bar don't look like Hevy, Strong or Lyfta, and the share card works as a TikTok image.

## Review: what's not good enough yet

1. **It's still "dark cards", not a logbook.** Nearly every screen is still a stack of rounded boxes with borders: Profile (4 stat tiles plus a list in a box), History (one box per workout), Level (a list in a box), Home (5 boxes on top of each other). The paper and hairline look only shows properly in the set rows.
2. **The colour rule is broken in several places:**
   - muscle dots and bars in teal, red, blue and yellow (History, Progress, workout)
   - a green logo in the app header
   - a filled green avatar circle on Profile
   - share cards with a **green gradient background**, which is the old look

   Together these make the app look less deliberate.
3. **The typography is flat.** Page titles are small (about 17 px) and look the same everywhere. Space Grotesk has a "1" with a flag and a curly "g", which looks odd in tables ("1 127,5 kg × 5"). There's no clear scale of headings, numbers and labels.
4. **The workout header is crowded.** Each exercise has a colour dot, name, "Nivå" (level) badge, 3D, info, plates icon and a ··· menu: seven elements on one line. The suggestion ("Du klarte målet sist…", you hit your goal last time) sits in its own box, and the ✓ buttons are grey boxes.
5. **The bottom of the screen gets cramped.** The rest timer, the "Ferdig" bar and the "Til økta" bar float as separate cards on top of the content and partly cover sets. Along with the big white "Start" circle in the menu, the bottom gets heavy.
6. **Home has no clear "page" of its own.** It's a scroll of separate widgets with no hierarchy (news card, week ring, next workout, routines, body map).
7. **Missing moments.** Completing a set, finishing a workout and leveling up have no distinctive feedback. A logbook has a natural one: the stamp.

## Plan

Each phase is a separate commit: screenshot baselines updated on purpose, e2e and unit tests green, and screenshots to you before the next phase starts. Nothing touches data, sync or routes.

### Phase 1: one colour, everywhere (half a day)
- **Muscle groups go grey:** muscle dots and bars become grey shades with names, and colour is kept only for "trained this week" in the body map.
- **Logo, avatar and badges:** the logo in the header becomes ink (white); the avatar becomes an ink circle with initials and a thin ring in your colour; the "Nivå" and "3D" badges become plain hairline labels.
- **Share cards in the logbook style:** black paper, hairlines, white numbers, and your colour only on PRs and the Spine. The green gradient goes.
- **Check:** a test that fails if the app's components use hard-coded colours other than the defined tokens.

### Phase 2: the ledger instead of boxes (1–2 days)
- **New primitives in `ui.tsx`:**
  - `Ledger`: a section with a title row, a hairline under it, and rows separated by faint rules, with no box around it.
  - `LedgerRow`: label on the left, number on the right, optional pencil note.
  - `Figure`: a big number with a small label, used in place of stat tiles.
- **Screens move over:**
  - **Profile:** stats as one row of four big numbers with thin dividers, then settings as a ledger.
  - **History:** months as headings, one row per workout with the date in the left margin like a diary, and PRs as small marks in your colour.
  - **Level:** lifts as ledger rows with a thin progress line, no box.
  - **Workout details:** each exercise as a section in the log, with sets as numbered lines.
- **Cards stay only for things that float:** sheets, toasts, the rest timer and the dock.

### Phase 3: type with a backbone (half a day to a day)
- **Numbers in a real monospace font:** for example IBM Plex Mono or JetBrains Mono through `@fontsource`, bundled in the app with no new service. That gives "logbook digits" without odd glyphs. Space Grotesk stays for headings.
- **A fixed type scale:** page titles 28 px with a date or context line above them, section headings 13 px uppercase with letter-spacing, figures 32–40 px, body text 15 px.
- **Numbers line up in columns** everywhere, using tabular digits.

### Phase 4: a calmer workout (1 day)
- **Exercise header:** name and a target line only. 3D, info and the plate calculator move into ···, and "Nivå" becomes a small mark after the name.
- **Suggestion:** written as a pencil line under the header ("Forslag: 100 kg · bruk", suggestion: 100 kg · use) instead of a box.
- **✓ becomes a round "stamp":** when you complete a set it fills in your colour with a short stamp animation plus haptics. The whole row gets a faint line in your colour.
- **Clock in the header:** elapsed time sits next to the workout name, replacing the "Tid" (time) tile, which frees up the top row.

### Phase 5: one dock at the bottom (1 day)
- **One dock:** the rest timer, the "Ferdig" bar and the "Til økta" bar become one, firmly attached to the menu and never floating over content.
  - It shows the next set and "Ferdig", or the pause countdown, or "Til økta".
  - The pause runs as a thin line across the top of the dock, with ±15 / Skip inside it.
- **Menu:** the floating white circle becomes a normal tab ("Start" / the running time) with the same weight as the others. The dock now carries the main action.
- **Page bottom spacing** follows the dock's height automatically, so nothing gets covered.

### Phase 6: Home as "Today's page" (1 day)
- **Top:** the date as the page title (for example "Mandag 2. mars") and the level as a line underneath.
- **Next workout:** one large block with the routine as a short list of exercises and last time's numbers, and "Start" as the only big button.
- **The week** as a thin strip of 7 days (stamped days in your colour), replacing the big ring.
- **Notices:** at most one, shown as a compact line, not a card.
- **Body map and routines** move further down, as quiet ledger sections.

### Phase 7: moments that look like RepGrade (1 day)
- **Workout summary:** a "stamp" in the logbook with the grade or level and PRs, which leads straight into the share card.
- **Spine:** the plates slide onto the bar when you open Progress, and the newest plate gets a short highlight.
- **Empty states** drawn in thin lines (an empty bar, an empty page) instead of generic text.

### Phase 8 (optional): "Paper" light theme (1 day)
- **Only if you want it:** a light variant with an off-white sheet, black ink and the same hairlines, as a setting under Design.
- **No extra work in components:** the tokens are already semantic, so only `index.css` gets a second set of values. Every screen still has to be checked in both themes.

## Order and time

| Phase | Effort | Visual effect |
|---|---|---|
| 1 One colour everywhere | ½ day | high (consistency) |
| 2 Ledger instead of boxes | 1–2 days | very high |
| 3 Typography | ½–1 day | high |
| 4 Calmer workout | 1 day | high (most-used screen) |
| 5 One dock | 1 day | medium–high |
| 6 Home as Today's page | 1 day | high |
| 7 Moments | 1 day | medium (delight, TikTok) |
| 8 Paper theme | 1 day | optional |

**Recommendation:** do 1–4 first, as one round with screenshots in between. That makes the app feel completely like a logbook. Then 5–7, and 8 only if you want it.

## Risks
- **e2e tests depend on Norwegian labels:** the accessible names stay the same. When something moves (for example 3D into ···), the e2e test is updated in the same commit.
- **A monospace font can feel cold:** test it on the workout screen first, before it's used everywhere.
- **Users who picked a colour see less of it:** the avatar ring and stamps give the colour a clearer role than before.
