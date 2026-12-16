---
phase: 22-high-res-blanks-from-the-makers-shape3d-files
plan: 05
subsystem: blanks
tags: [plug-rockers, blank-picker, customize-rocker, curve-offer, pictures]

requires:
  - phase: 22
    plan: 04
    provides: rockerEntries, entryRecord, defaultEntry, naturalEntryFor, curveOfferFor, applyCustomRocker(spec, naturalCopy?), blankDisplayLines naming a plug
provides:
  - components/rocker/blank-rocker-chooser.tsx — a card's row of rocker buttons (radiogroup, arrows/Home/End, 44-dot touch box)
  - components/rocker/blank-curve-offer.tsx — the maker's-curve offer line with Use It
  - the printed-catalog note on a card whose blank has no maker's file
  - Customize Rocker on a plug board bending the Natural (or, on a no-Natural blank, its first-listed file) and naming what is set aside
  - lib/geometry/blank-card-text.ts — PRINTED_CATALOG_NOTE, rockerChooserLabel, rockerOptionLabel, CURVE_OFFER_WORDS
  - lib/geometry/custom-rocker-text.ts — plugSetAsideNote, bendSetAsideNote, resetRockerLabel, bentRockerUseLabel
affects: [22-06, 22-07]

actuals:
  tokens: 22100    # chars/4 over the realized code diff (88,517 chars across 19 files)
  tasks: 4
  commits: 7

tech-stack:
  added: []
  patterns:
    - "A card's chosen rocker is popup state keyed by the card; the card redraws from entryRecord(record, index), cached per record and index, its verdict cached per fit context"
    - "Words a shaper reads live in lib/geometry text modules; the components only call them"

key-files:
  created:
    - components/rocker/blank-rocker-chooser.tsx
    - components/rocker/blank-curve-offer.tsx
  modified:
    - components/rocker/blank-card.tsx
    - components/rocker/blank-picker-dialog.tsx
    - components/rocker/blank-picker.tsx
    - components/rocker/customize-rocker.tsx
    - components/rocker/customize-rocker-dialog.tsx
    - components/rocker/custom-rocker-rows.tsx
    - components/rocker/custom-rocker-drawing.tsx
    - components/design/board-lock-scope.test.ts
    - lib/geometry/blank-browse.ts
    - lib/geometry/blank-browse.test.ts
    - lib/geometry/blank-card-text.ts
    - lib/geometry/blank-card-text.test.ts
    - lib/geometry/custom-rocker-text.ts
    - lib/geometry/custom-rocker-text.test.ts
    - e2e/blank-rockers.spec.ts
    - e2e/helpers/blank-picker.ts
    - e2e/rocker-custom.spec.ts

key-decisions:
  - "Phase 22 / 22-05: on a blank whose maker sent no Natural file (D-18), Customize Rocker bends the first-listed file and every line names it — the founder, 2026-12-14: \"Bend the first-listed plug, worded truthfully\"; the 7'8\" SB: \"Bend its one file, and say so\""
  - "Phase 22 / 22-05: the printed catalogue's figures of a no-Natural blank are not in the app (mergedRecord lays the file's figures over the CSV's), so \"bend the printed rocker\" was not built; recorded under Found, not changed"

requirements-completed: [D-08, D-09, D-10, D-12, D-18]

duration: 3h 40min
completed: 2026-12-15
status: complete
---

# Phase 22 Plan 05: A blank's rockers on its card, the maker's-curve offer, and Customize on a plug — Summary

**Pick a Blank cards now offer each maker's rockers as a row of buttons that redraw the card in place. A blank with no maker's file says "From the printed catalog". A board saved before its blank's file arrived is offered the maker's curve with one Use It. Customize Rocker never bends a plug: it bends the Natural, or on a blank whose maker sent no Natural the first-listed file, and says which and what is set aside.**

## What a shaper gets

- **Rocker buttons on a card.** A blank that comes from its maker in more than one rocker (Natural, MO6, R-Fish, Noserider 2021 …) shows a row of buttons on its Pick a Blank card. The Natural is first and filled; on a blank with no Natural the closest file comes first.
  - Tapping one redraws that card for that rocker (drawing, figures, litres, the line under the name) without moving it in the list. Picking the card puts that rocker on the board.
  - The BLANK button, the DATASHEET, the phone's ROCKER tile and the order form's Blank line all name the plug.
  - The buttons work by keyboard (arrows, Home, End, Space; Enter never picks), stay live on a locked board because they only browse, and have a 44-dot touch box on a finger.
- **"From the printed catalog"** under the maker on a card whose blank has no maker's design file.
- **The maker's-curve offer.** A board saved before its blank's file arrived shows one quiet line under Customize Rocker: "This blank's maker's curve is now available." and **USE IT**.
  - The board changes only on that tap. It keeps its placement, cut and any bend, and Undo takes it back.
  - The line goes once the curve is taken or the blank is swapped or removed. USE IT is greyed out on a locked board.
- **Customize Rocker on a plug board.** On a board picked on R-Fish, Customize opens on the Natural (rows, floor and drawing are the Natural's) and says "Bends the Natural rocker. R-Fish is set aside."
  - Any Apply puts the board on the Natural and bends it, in one Undo step. Cancel keeps the plug.
  - With Show my board on, the board is laid in the rocker being bent.
- **A blank with no Natural file** (the founder's ruling below). Customize bends its first-listed file.
  - On a second rocker it says, for example, "Bends the R-64 Rocker. MO6 is set aside."
  - On the first-listed rocker itself there is no note, because nothing is set aside.
  - The header, the reset link and the footer button name what is bent: `· R-64 Rocker`, `↺ R-64 Rocker`, `Use the R-64 Rocker`. The 7'8" SB bends its one HG9 file and its header reads `· HG9`.

## The founder's answers (2026-12-14, after the pictures)

1. The look: **"Looks right, build on."**
2. A blank with no Natural file:
   - First: **"Bend the printed-catalog rocker."**
   - When the printed figures proved absent from the app: **"Bend the first-listed plug, worded truthfully."**
   - For the 7'8" SB: **"Bend its one file, and say so."**
3. The surname plug names (Doyle Rocker, Yater, Marty05): **"Show them."**
4. The new blanks' store links: **"Leave the links off for now."** The held 8'0" SB file stays held.

## Every new word a shaper reads

- `From the printed catalog`
- Rocker button labels are the rocker names (`Natural`, `R-Fish`, `MO6`, `Noserider 2021`, `Reverse Rocker`, `R-64 Rocker` …). The row's screen-reader name is `Rocker for {maker} {blank}`.
- `This blank's maker's curve is now available.` with `Use It` (drawn USE IT). Its screen-reader name is `Use the maker's curve for {maker} {blank}`.
- `Bends the Natural rocker. {plug} is set aside.`, and on a no-Natural blank `Bends the {first-listed}. {plug} is set aside.`
- On a no-Natural blank only: `↺ {first-listed}` and `Use the {first-listed}` in place of `↺ Natural rocker` and `Use the natural rocker`.
- Customize's header names the rocker being bent (`· Natural`, `· R-64 Rocker`).

## Pictures

All are in `.planning/phases/22-high-res-blanks-from-the-makers-shape3d-files/pictures/`, taken at 2× in Chromium (the iPhone ones emulated).

| Picture | What it shows |
|---|---|
| `22-05-chooser-{daylight,chalk,slate,phosphor}-desktop.png` | Arctic Foam 9'9" LB (four rockers, two rows, Natural filled) over 10'3" LB on Noserider 2021, redrawn for it |
| `22-05-chooser-{daylight,chalk,slate,phosphor}-iphone.png` | The same two cards on an upright iPhone, stacked (two card shots on the popup's own ground) |
| `22-05-chooser-{daylight,chalk,slate,phosphor}-sideways.png` | The whole sideways iPhone screen (844×390): 10'3" LB on Noserider 2021 with its rockers on two rows, beside 10'9" LB |
| `22-05-printed-note-desktop.png` | US Blanks 9'8"Y (from its file) beside 9'8" EPS reading "From the printed catalog" |
| `22-05-offer-line-desktop.png` | The BLANK button, Customize Rocker, the offer line with USE IT, Remove This Blank |
| `22-05-offer-line-iphone.png` | The same on an upright phone, under the pinned drawing |
| `22-05-customize-note-desktop.png` | Arctic Foam 6'4" MF on R-Fish: `· Natural`, "Bends the Natural rocker. R-Fish is set aside." |
| `22-05-customize-note-no-natural-desktop.png` | Arctic Foam 6'4" SBM on MO6: `· R-64 Rocker`, "Bends the R-64 Rocker. MO6 is set aside.", `↺ R-64 Rocker`, `Use the R-64 Rocker` |
| `22-05-blank-button-plug-desktop.png` | ROCKER on a computer with the BLANK button reading 6'4" MF / R-Fish |
| `22-05-order-form-blank-line.png` | The order form's `BLANK: Arctic Foam 9'9" LB Reverse Rocker — centered` |
| `22-05-pictures-source.tar.gz` | The two throwaway picture specs and the PIL stitcher |

## Commits

| Commit | What |
|---|---|
| c19151ad | Pick a Blank cards offer each maker's rockers as a row of buttons, and a printed-only blank says so |
| e6e73b2f | An older board is offered its blank's maker's curve, and Customize Rocker never bends a plug rocker |
| 7c015618 | Browser checks for the rocker buttons, the printed-catalog note, the offer and Customize on a plug |
| c56e27c5 | The founder's pictures |
| 4ab04067 | The Customize Rocker check knows a blank with no Natural file opens on its maker's closest rocker |
| 02b5d641 | On a blank with no Natural file, Customize Rocker bends its first-listed rocker and says so |
| 83dace9a | The picture of that popup |

## Gates

- `npx tsc --noEmit -p tsconfig.json` after `npx next typegen`: EXIT=0. While a test dev server is running, tsc reads half-written `.next/dev/types` and reports missing files; it is clean with none running.
- eslint on every touched file: EXIT=0.
- Scoped vitest (custom-rocker-text, blank-card-text, board-lock-scope): 85 passed.
- Whole vitest suite (`--testTimeout=120000`), final run: 16,622 passed, 1 failed, 2 skipped, EXIT=1.
  - The one failure was brd-fit's timing check: a reused fit took 652 ms against 605 ms for a fresh search, with equal fits. Rerun alone: 165/165 passed, EXIT=0.
  - The first full run, at load 300–700, failed 16 tests, all on time. They passed alone, with bottom-sheet-fit given one quiet run: 370/370, EXIT=0.
- `PW_PORT=3134 IS_WEBPACK_TEST=1 npx playwright test e2e/blank-rockers.spec.ts e2e/rocker-custom.spec.ts` on iphone, android and desktop: 41 passed, 31 skipped (per-device skips), EXIT=0.
  - blank-rockers ran its tracer, chooser, keys (desktop), printed note, offer, Customize on a plug, Customize on a no-Natural blank, locked board, and touch boxes (phones). All passed.
- rocker-custom.spec.ts on desktop alone, after the :543 fix: 11 passed, 4 skipped, EXIT=0.
- blank-picker, rocker-top-view, rocker-live-controls and rocker-custom on a quiet machine: 64 passed, 106 skipped, and 1 failed (rocker-custom:543, fixed in 4ab04067). Their earlier timeouts under load passed when rerun alone.

## Deviations from Plan

1. **[Rule 3] components/rocker/custom-rocker-drawing.tsx** (outside files_modified, a few lines): with Show my board on, the board is laid in the rocker being bent (`bent.record`), not the board's own copy. Otherwise a plug board's Customize drawing would show R-Fish while the rows read Natural. (e6e73b2f)
2. **[Rule 2] Lock inventory:** `blank-rocker-chooser.tsx` and `blank-curve-offer.tsx` were added to `LOCKABLE_FILES`. The chooser's buttons are `data-lock-exempt` (they only browse) and Use It is `disabled={locked}`.
3. **Spec name:** Task 2's verify line names `e2e/rocker-custom-rocker.spec.ts`, which does not exist. The real spec, `e2e/rocker-custom.spec.ts`, was run.
4. **Test robustness on the dev server:** `hideDevBadge` (the dev server's corner badge covered Cancel on phones), a 120 s per-test timeout, the tile's plug line read from `[data-tile-rocker]`, and the lock test faking a locked saved board in the stored copy.
5. **Pictures:**
   - Chromium with iPhone emulation, not WebKit.
   - The upright iPhone chooser is two card shots stacked.
   - Sideways is the whole screen, since one card is taller than a sideways phone.
   - The Customize-on-R-Fish picture uses the 6'4" MF, because the 6'2" MF is not in this board's list.
   - The iPhone offer crop starts under the pinned drawing, as the phone really draws it.
6. **Search finding** (listed under Found, not changed).
7. **The founder's ruling on no-Natural blanks** (added after the checkpoint, files granted by the coordinator):
   - `bendSetAsideNote`, `resetRockerLabel` and `bentRockerUseLabel` were added beside `plugSetAsideNote`, whose words are unchanged.
   - `custom-rocker-rows.tsx` takes an optional `bentRockerName`.
   - The dialog names what is bent in the note, the reset link and the footer button.
   - The footer helper is not called `useBentRockerLabel`, because the hooks lint rule reads a `use…` name as a React hook.
   - `applyCustomRocker` and its behaviour are unchanged.
8. **rocker-custom.spec.ts:543** (granted): the check that every maker's card reads "Natural" was already false at the base commit for 6'4" SBM and 6'8" SBM. It now reads each card's first rocker from the makers' file. (4ab04067)

## Found, not changed

- **Pick a Blank's search finds nothing for a maker and an inch-marked name typed together.** `Arctic Foam 6'2" MF` returns "No blanks match …". The maker alone, or the name alone, works. blank-rockers' tracer test passes only because its first file-backed blank happens to match. This is a quick task for the search matcher.
- **The printed catalogue's figures of a no-Natural blank are not in the app.** `mergedRecord` (`lib/blanks/shipped-catalog.ts`) lays the maker's file's length, litres and stations over the CSV's, and the database is seeded from the merged record. So "bend the printed rocker" would need those figures carried through the generator, the seed and the maths. The figures (CSV against the file the record now holds):

| Blank | Printed catalog | The record (first-listed file) |
|---|---|---|
| 6'0" SB | 72" · tail 2 1/16" · nose 4 7/16" · 42.24 L | COLE66: 71.40" · tail 2.25" · nose 5.00" · 40.71 L |
| 6'1" SBP | 73 3/4" · tail 1 15/16" · nose 5 1/4" · 38.27 L | MO6: 73.05" · tail 1.94" · nose 5.10" · 40.21 L |
| 6'4" SBM | 75 7/8" · tail 2 11/16" · nose 5 1/16" · 46.24 L | R-64 Rocker: 75.06" · tail 2.50" · nose 5.15" · 46.24 L |
| 6'8" SBM | 80" · tail 2 5/16" · nose 4 13/16" · 49.31 L | R68 Rocker: 79.22" · tail 2.50" · nose 5.15" · 49.31 L |
| 7'0" SB | 84" · tail 2 5/16" · nose 5 7/16" · 56.13 L | HG9: 83.13" · tail 2.64" · nose 5.89" · 55.44 L |
| 7'4" SB | 87 1/2" · tail 2 7/16" · nose 5 7/16" · 62.12 L | HG9: 86.96" · tail 3.18" · nose 5.79" · 61.51 L |
| 7'8" SB | no printed row (a new blank from the files) | HG9: 91.21" · tail 2.44" · nose 5.50" · 67.67 L |

- **Customize's drawing still says "Natural" on a no-Natural blank.** Its key reads "Natural dashed" and its under-foam figures are tagged `NAT`, though the dashed line there is the first-listed file. The ruling named the note, the header, the reset link and the footer button, and those are done. The key and tags are left for the founder's word.

## Known Stubs

None.

## Self-Check: PASSED

- The created files exist: `components/rocker/blank-rocker-chooser.tsx`, `components/rocker/blank-curve-offer.tsx`, and all 19 pictures plus the tarball.
- All seven commits are on the branch: c19151ad, e6e73b2f, 7c015618, c56e27c5, 4ab04067, 02b5d641, 83dace9a.
