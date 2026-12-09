---
phase: 20-pro-files-one-long-sheet-and-3d-cad-files
plan: 04
subsystem: printouts (Print Template window)
tags: [long-sheet, premium, download, dynamic-import, playwright]
status: complete
requires:
  - phase: 20-01
    provides: "components/download.ts (download, PDF_MIME); useBrand().proFiles; lib/export/pro-files-source.test.ts"
  - phase: 20-03
    provides: "buildLongSheetPdf / longSheetFileName; computeLongSheetLayout and the long sheet's words in lib/geometry/template.ts"
provides:
  - "The Print Template window's fourth card, Full Sized Template - One Long Sheet: its locked look, its one-page preview, Download PDF in the tap"
  - "e2e/long-sheet.spec.ts — free / premium / unreadable / Metric / 12'0\" / quoted name / failed fetch / locked board, on three profiles, the PDF read back"
  - "e2e/prod/long-sheet-locked.spec.ts — the stand-in is dead for the card on a production build"
affects: [20-05]
tech-stack:
  added: []
  patterns:
    - "A premium builder fetched by import() in an effect keyed on proFiles && open, held in a ref, so the tap calls it synchronously"
key-files:
  created:
    - e2e/long-sheet.spec.ts
    - e2e/prod/long-sheet-locked.spec.ts
    - .planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/pictures/20-04-*.png (eight)
    - .planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/pictures/20-04-pictures-source.tar.gz
  modified:
    - components/template/export-preview-dialog.tsx
    - e2e/board-lock-screens.spec.ts
key-decisions:
  - "A press of Download PDF after the builder failed to arrive fetches it again but does not save: the save must happen inside the tap and the code is not in hand then; once it arrives the button reads Download PDF again and the next tap saves"
  - "The fetch failure line shows only while the long sheet is picked (derived from the fetch's state), so it never sits under another card"
  - "Every card carries data-export-card={its value}, not only the fourth"
  - "The saved PDF's own title is its file name without .pdf, as every printout's is"
  - "The founder (2026-12-09): with the One Long Sheet picked the window's opening line is just 'Choose what to print.'; the Save-as-PDF tip stays on the three cards that open the print window"
metrics:
  duration: "about 75 minutes to the checkpoint (12:10 to 13:25 local, 2026-12-09), most of it waiting on browser runs under heavy machine load"
  completed: 2026-12-09
actuals:
  tokens: 8400    # chars/4 over the added lines of the dialog and the three specs (33,477 chars)
  tasks: 3        # Task 3, the founder's look: approved with one wording change
  commits: 8      # the card, the tests, the pictures, the SUMMARY, the wording, its test, the re-taken pictures, this update
requirements-completed: [R1, R4]
---

# Phase 20 Plan 04: The One Long Sheet in the Print Template window Summary

**The Print Template window has a fourth card, last, "Full Sized Template - One Long Sheet": a premium shaper picks it, sees one tall page in the preview, and Download PDF saves the board's long sheet in one tap; everyone else sees it greyed with "One long sheet for a plotter is a premium feature." and their page never fetches the code that draws it.**

## What changes for the shaper

- **Premium:** Print Template (on TEMPLATE's toolbar, and on SUMMARY) now lists four cards. The new one is last:
  **Full Sized Template - One Long Sheet** — "True-size on one page, for a 24" roll. Downloads as a PDF for a print shop
  or plotter." (Metric: "… for a 610 mm roll. …"). Full Sized Template is still the card picked when the window opens.
- Pick the new card and three things change: the Letter / A4 buttons go away (the sheet is 23" wide whatever the home
  printer takes), the picture becomes one tall page marked `1` at the sheet's true proportions with "1 page — 23" wide,
  as long as the board." under it (Metric "584 mm"), and the accent button reads **Download PDF** with no printer on it.
  The window's opening line becomes just "Choose what to print." — its Save-as-PDF tip is only for the three cards
  that open the print window (the founder, 2026-12-09).
- One tap saves the file straight away — `Shortboard-long-sheet.pdf`, or `Fish 5'10-long-sheet.pdf` for a board called
  `Fish 5'10"` — and the window closes. The browser's own downloads list names the file. Nothing prints, no tab opens.
- For a moment after the window opens the button may read **Preparing…**, dimmed, while the sheet's code arrives
  (156–318 ms on the suite's development server, below). If the code ever fails to arrive the window says
  "Couldn't make the sheet — try again."; pressing Download PDF fetches it again, and the tap after that saves.
- **Free, signed out or lapsed:** the card is there, in its place, with its title greyed to half strength and the line
  "One long sheet for a plotter is a premium feature." at full strength. It cannot be picked; the keyboard still
  reaches it and a screen reader hears the title and the line. The page never fetches the sheet's code.
- A premium shaper whose logo happened not to load still gets the card. A locked board's long sheet still downloads.
- The other three cards, their pictures, Letter / A4 and Print work exactly as before.

## Time from opening the window to Download PDF being live

From the dialog appearing to the button reading Download PDF and enabled, on the suite's development server
(`PW_PORT=3104`, webpack), the Shortboard, this machine under heavy load from other runs:

| Profile | Run 1 (desktop only) | Run 2 (three profiles) |
|---------|---------------------:|-----------------------:|
| Computer (Chrome) | 251 ms | 318 ms |
| iPhone profile (WebKit) | — | 156 ms |
| Android profile (Chrome) | — | 195 ms |

The fetch starts when the window opens, so by the time a shaper has read the cards and picked the fourth one the code
is normally in hand. The iPhone profile is desktop WebKit emulating a phone, not a real iPhone; plan 20-05 has the
founder tap it on his own iPhone and its Home Screen app.

## Pictures (Task 3 — the founder's look)

All in `.planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/pictures/`:

| Picture | What to look at |
|---------|-----------------|
| `20-04-picker-premium-desktop.png` | Computer: four cards, the new one last and pressed, no paper row, one tall page `1`, its caption, Download PDF with no printer icon |
| `20-04-picker-premium-iphone.png` | iPhone profile, whole screen, the window scrolled to its end: the pressed card, the tall page, the caption, Download PDF |
| `20-04-picker-premium-android.png` | Android profile, whole screen: the same, all four cards showing |
| `20-04-picker-premium-metric-desktop.png` | Metric: "… for a 610 mm roll …" on the card, "1 page — 584 mm wide, as long as the board." |
| `20-04-picker-premium-12ft-desktop.png` | A 12'0" Longboard: a narrower, taller page (44 × 280 px against the Shortboard's 56 × 177) |
| `20-04-picker-preparing-desktop.png` | The sheet's code held back: the button reads Preparing…, dimmed |
| `20-04-picker-free-desktop.png` | Free: the fourth card's title greyed, its premium line at full strength, Full Sized Template still pressed, Letter / A4 and Print still there |
| `20-04-picker-free-iphone.png` | Free, iPhone profile: the same, the window scrolled so all four cards and the paper row show |
| `20-04-pictures-source.tar.gz` | The scratch picture script that took them |

The computer pictures are the dialog alone in a 1280 × 1000 window, so the whole dialog shows without its own scroll;
at the suite's 1280 × 800 it scrolls as it always has. The phone pictures are whole screens.

**The PDF the Download PDF button actually saved** (6'2" Shortboard, Imperial, desktop profile), left in scratch for the
founder: `/private/tmp/claude-501/s/624570773938/scratchpad/plan-20-04/pdf/Shortboard-long-sheet.pdf` — one page,
`/MediaBox [0 0 1656 5384.69]` (23" × 74.8", i.e. 584.2 × 1899.6 mm), title `Shortboard-long-sheet`, 20,274 bytes.

## D-25 (the square inside the outline)

Nothing in this plan describes or tests where the measurement square sits: the picker's preview is one plain numbered
page (UI-SPEC § 14), and the e2e reads back only the page count, the page's width and its height. The sheet itself is
20-03's merged builder, drawn unchanged, so the square is inside the outline under the name block as the founder ruled
(D-25) in the saved PDF above. No change was needed here for D-25.

## Tasks

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | The fourth card, the tall preview, the download in the tap and the lock | 1ed4dfe4 | components/template/export-preview-dialog.tsx |
| 2 | The browser proof on three profiles, the lock spec's fourth card, the production proof | a1c88ab0 | e2e/long-sheet.spec.ts, e2e/board-lock-screens.spec.ts, e2e/prod/long-sheet-locked.spec.ts |
| 3 | Pictures for the founder's look (checkpoint) | 8028e542 | pictures/20-04-*.png, pictures/20-04-pictures-source.tar.gz |
| 3a | His wording: "Choose what to print." with the long sheet picked | 4122a833 | components/template/export-preview-dialog.tsx |
| 3b | Both readings checked in the browser | 5622aa61 | e2e/long-sheet.spec.ts |
| 3c | Premium pictures re-taken with the new line | 858a5518 | pictures/20-04-*.png, pictures/20-04-pictures-source.tar.gz |

## Verification

- `npx next typegen && npx tsc --noEmit` — exit 0. `npm run lint` — 0 errors (the one old warning in
  `lib/db/import-designs-action.test.ts`, not this plan's).
- `vitest run lib/export/pro-files-source.test.ts components/print-sheets/print-paths.test.ts lib/units-isolation.test.ts`
  — 53 passed (the dialog reaches the builder only through `import()`; no `print()` on the long sheet's path).
- `npm test` (whole suite) under a load average of 55–167: 15,552 passed, 11 failed in 9 files this plan does not touch,
  every one a time limit. Those 9 files re-run with `--testTimeout=180000`: 3,083 passed and 2 failed, both wall-clock
  speed limits in `lib/geometry/brd-fit.test.ts` ("finishes the Longboard well inside a second": 1,146 ms). Run alone at
  a load average of 11: 165 of 165 passed. The machine's load, not a defect (20-03 saw the same file do the same).
- `PW_PORT=3104 IS_WEBPACK_TEST=1 npx playwright test e2e/long-sheet.spec.ts` — 8 of 8 on desktop alone, then 24 of 24
  across iphone, android and desktop in the combined run below.
- `PW_PORT=3104 IS_WEBPACK_TEST=1 npx playwright test e2e/long-sheet.spec.ts e2e/board-lock-screens.spec.ts` — 64 passed,
  20 skipped (the lock spec's own per-project skips), 6 failed, all in `board-lock-screens.spec.ts`:
  - **x-3d on all three profiles** (the 3D page's Room switch not flipping back): **pre-existing.** The same four
    tests on an untouched copy of the base (`git archive ec5c5a34`, its own dev server on 3104) failed x-3d on all three
    profiles the same way. The 3D page does not hold the Print Template window, and this plan changed nothing it loads.
    Out of scope; recorded here for the orchestrator.
  - look-bottom and look-rails (iPhone) and x-template (Android): timeouts reaching a screen or opening a board from the
    rack, before the Print Template window is opened. On the base copy all three passed; re-run alone on this branch
    once the load fell, x-template, look-bottom and look-rails passed on all three profiles (9 of 9). Load flakes.
- `git diff -U0 -- e2e/board-lock-screens.spec.ts | grep -c '^-[^-]'` — 0 (nothing removed); `Full Sized Template(?! - )`
  still present once.
- `npx playwright test --config playwright.prod.config.ts --list e2e/prod/long-sheet-locked.spec.ts` — one case per
  project (3). Running it against a production build is the orchestrator's at the merge.
- Acceptance greps on the dialog: `import("./build-long-sheet-pdf")` 2 (the fetch, and the `typeof import(...)` type);
  static import of the builder 0; `data-long-sheet-preview` 1; `proFiles` 9; no `LONG_SHEET_ROLL_WIDTH_MM` / `rollWidth`
  on a code line; the template words/layout names 10; no typed `24` / `23` / `610` / `584` on a code line; `PrinterIcon`
  2 as before (the import and the one use, rendered only for the three printouts); no new `@media`, `max-shell`,
  `coarse` or `max-height` (the one hit is an old comment).

## Deviations from Plan

### Grep counts that read differently from the plan's

**1. `data-export-card="long-sheet"` appears 0 times as a literal; every card carries `data-export-card={card.value}`**
- The plan wanted the literal once. The four cards are one list rendered by one loop, so the hook is written once as
  `data-export-card={card.value}` and every card gets one (`overview`, `full`, `strip`, `long-sheet`). The rule the grep
  stood for — exactly one long-sheet card and no width chooser — is proven in the browser: `e2e/long-sheet.spec.ts`
  counts four buttons in `What to print`, exactly one `[data-export-card="long-sheet"]`, and one group left in the
  dialog with the card picked.

**2. `PDF_MIME` appears twice (the import line and the one use), not once.** One use.

### Behaviour

**3. [Rule 1 — the plan's two lines disagreed] A retry press fetches; the next tap saves.**
- The SPEC edge says the next press "retries the import"; one must-have line adds "and, on success, downloads".
  Saving after the fetch had been awaited would break the plan's own prohibition (nothing awaited between the tap and
  the save — Safari blocks it). So the retry press fetches the code, the button reads Preparing… then Download PDF, and
  the next tap saves. The e2e proves exactly that sequence ("a builder that fails to arrive says so, and the next
  press fetches it again").

**4. The fetch-failure line is shown only while the long sheet is picked.** The fetch starts when the window opens,
before the shaper picks anything; a failure then must not sit under Full Sized Template. The line is derived from the
fetch's state and the picked card, and a failure while drawing the sheet sets it directly; picking any card clears it
(proven in the same e2e).

**5. The saved PDF's title is set to its file name without `.pdf`** (`Shortboard-long-sheet`), as UI-SPEC § 4 says and as
every printout's is through `print-pdf.ts`. One line in the dialog's tap; the builder is unchanged.

**6. The 12'0" and named boards are kept in the browser's storage before the page loads** (20-01's `keepBoard` idiom)
rather than typed through TEMPLATE's controls — the same store, less flaky. The locked board is the practice rack's own
lock steps, as 20-01 did.

### Environment

**7. The worktree had no `node_modules`;** linked to the main checkout's (ignored by `/node_modules`), as 20-01 and 20-03 did.

**Total deviations:** 1 rule-1 fix of a contradiction, 4 minor, 2 grep-count differences. No scope added.

## Known Stubs

None.

## Threat Flags

None. No new endpoint, auth path or file access. The board's name reaches only the file name, through `boardFileStem`
(T-20-01); `proFiles` comes from the server's hand-off alone (T-20-03); the three printouts' path is untouched (T-20-05).

## Founder's look: Approved

2026-12-09 — the founder, on the eight pictures and the saved PDF: **"and choose what to print sounds good. approved."**

**The wording change he asked for** (the orchestrator's reading of his answer): with the One Long Sheet picked, the Print
Template window's opening line reads exactly **"Choose what to print."** — the Save-as-PDF tip does not apply, because
that card saves a file itself and never opens a print window. **The tip is kept on the other three cards**: with
Overview Sheet, Full Sized Template or Paper Saver picked the line still reads "Choose what to print. To keep a file,
pick Save as PDF in the print window.", because those still open the browser's print window. This amends UI-SPEC's
"Dialog title, description — Unchanged" row for the fourth card.

- `4122a833` — the line follows the picked card (`PRINT_INTRO` / `LONG_SHEET_INTRO` in the dialog, beside its other
  strings).
- `5622aa61` — `e2e/long-sheet.spec.ts` checks both readings: the full line for a free visitor and with Full Sized
  Template picked, the short line with the long sheet picked (and the full one gone), and the full line back after
  switching to Full Sized Template. 24 of 24 on iphone, android and desktop. The first case on the iPhone profile
  timed out once waiting for the page to come alive on a cold server, and passed alone on the re-run. Download PDF
  went live 173 ms (computer), 164 ms (iPhone profile) and 196 ms (Android) after the window opened.
- `858a5518` — the premium desktop, Android, Metric, 12'0" and Preparing… pictures re-taken with the new line. The
  iPhone picture came out byte-identical: it is scrolled to Download PDF, so the opening line sits above the top of
  its screen. The free pictures are unchanged (a free visitor's line never changes). The source archive is refreshed.

## Self-Check: PASSED

- FOUND: e2e/long-sheet.spec.ts, e2e/prod/long-sheet-locked.spec.ts, the eight `pictures/20-04-*.png`,
  `pictures/20-04-pictures-source.tar.gz`; the saved PDF in scratch.
- FOUND commits: 1ed4dfe4, a1c88ab0, 8028e542, fe3b3e2a, 4122a833, 5622aa61, 858a5518.
- `git status --porcelain e2e .planning | grep -E '\.(ts|js|cjs|mjs)$'` prints nothing (the picture script was removed
  from `e2e/` after its run and lives only in the archive). STATE.md, ROADMAP.md and REQUIREMENTS.md untouched.
