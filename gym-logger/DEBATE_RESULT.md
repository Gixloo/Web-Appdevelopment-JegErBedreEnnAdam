# Redesign decision (debate tournament)

**Problem.** The owner wants a large redesign of RepGrade that is not a total rewrite. It must look and feel clearly newer, be faster to use mid-workout and stand out from Hevy, Strong and Lyfta. It also has to ship in low-risk steps to live users without touching their data, sync or offline use.

## Phase 1: what the redesign is
- 10 proposals came in. 8 of them were the same idea (Cluster A): a reskin built on the design tokens, a nav of 4 tabs or fewer with Start/Resume always reachable, and a focused one-thumb workout mode.
- Two genuinely different ideas challenged it: **Logbook**, a brutalist printed-ledger look, and **Barbell Spine**, a horizontal timeline of plate-shaped sessions.
- Logbook and Spine both said they were compatible, so they merged. In the final, Cluster A and the merged idea also proposed the same hybrid.
- Three judges then voted between the hybrid and the plain version (modern layered dark surfaces with a lime accent). The hybrid won **3-0**. Every judge said the plain version looks too much like Hevy and Strong.

**Winner:**
- **Look:** a "printed training logbook" in black and white. Big Space Grotesk/monospace numerals, hairline dividers instead of cards and shadows, last session's numbers in pencil grey, and **one** accent colour used only for PRs and done sets.
- **Nav:** 4 tabs or fewer, plus a persistent Start/Resume session bar that works like a music mini-player.
- **Workout:** a focused one-thumb mode with big set rows, values prefilled from last time, a sticky rest timer and 1 tap per set. Every gesture also has a labelled button.
- **Barbell Spine** last, as a strip on Progress and on share cards, which gives a recognisable visual for TikTok.
- Data, sync and routes are untouched.

## Phase 2: how to build it
- 6 plans came in. Three of them (incremental, minimal diff and new primitives) were the same sequence of small PRs and merged into one.
- **Incremental beat Big-bang 2-0.** Each step ships, is tested and can be reverted on its own. One big release can only be rolled back as a whole.
- **Test-first beat Feature-flagged 2-0.** Two UIs side by side, with every test run twice, is too much for a solo owner.
- The final pair was compatible (test-first is the incremental plan with safety nets first), so they merged.

## Final plan
1. **Safety net.** Add Playwright screenshot baselines for Home, Workout (rest timer running), History, Progress and Profile, in light and dark, at 390 px. Use a seeded local database, a frozen clock and wait for fonts to load. Add e2e checks for today's nav and the Start/Resume flow.
2. **Tokens (PR 1).** In `src/index.css`, add `--color-pencil`, `--color-rule` (hairline) and a tabular/monospace number font, and drop shadows and the body gradient. Keep the existing `--color-*` names as aliases so every screen restyles at once. Update the baselines on purpose.
3. **Accent (PR 2).** Keep the user's chosen colour in the profile (synced), but use it only for PRs and done sets. Nav, buttons and focus rings become ink. The White swatch needs a non-colour marker such as a filled glyph. Check contrast for every swatch in light and dark.
4. **Hairlines (PR 3).** In `ui.tsx` and `widgets.tsx`, cards become hairline sections and previous values turn pencil grey.
5. **Nav (PR 4).** Move the centre Start button in `BottomNav.tsx` into a `SessionBar` above the 4 tabs. Reuse `getActiveWorkout`, `useNow` and `openStartSheet`, and keep the labels "Start økt" / "Fortsett økt". The social/history tab swap stays. Write the tests first.
6. **Workout (PR 5).** `SetRow.tsx`, `ExerciseCard.tsx` and `restTimer.tsx` get big rows, prefilled ghost values, 1-tap complete and a sticky timer, with component tests written first. Optionally put it behind a local flag for a week.
7. **Barbell Spine (PR 6).** A pure `spineData(sessions)` function with unit tests, an SVG component on Progress, then the share card.
8. **Each PR:** lint, Prettier, component tests and e2e. It ships through the update banner and rolls back with a git revert. None of the steps change data.

## Dissent worth remembering
- **Merging history, progress and level into one "Book" tab** (the Logbook proposal) was rejected. It would remove the quick "what did I bench last time?" lookups and amount to a rewrite.
- **A monochrome, stark look can read as dated** rather than deliberate if the typography isn't disciplined.
- **Users who picked an accent colour** may be annoyed that it now only shows on PRs.
- **Screenshot tests can be flaky** because of fonts, timing and the 3D demos. Mask the dynamic parts.
- **Gestures need visible buttons** for accessibility.

Full transcript: `.debate/live.md`.
