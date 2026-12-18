---
phase: quick-261218-gxm
plan: 01
subsystem: Customize Rocker, the blank's printed name, saved custom blanks
tags: [blanks, arctic-foam, rocker, customize-rocker, order-form]
status: complete
requires: [quick 261218-fe8 (Arctic's own default rockers lead in Pick a Blank)]
provides: [the maker's standard rocker as the bend base, the popup's set-aside words, the order code naming the rocker a bend is on]
affects: [Customize Rocker, the BLANK button, the phone's ROCKER tile, the DATASHEET, the order form, saved custom blanks' stars]
tech-stack:
  added: []
  patterns: [one table of makers' standard rockers read by both the app and the catalogue generator]
key-files:
  created:
    - lib/geometry/maker-default-rockers.ts
    - lib/geometry/maker-default-rockers.test.ts
  modified:
    - lib/blanks/shape3d/maker-defaults.ts
    - lib/geometry/blank-rockers.ts
    - lib/geometry/blank-rockers.test.ts
    - components/rocker/blank-picker.tsx
    - lib/geometry/custom-rocker-text.ts
    - lib/geometry/custom-rocker-text.test.ts
    - components/rocker/customize-rocker-dialog.tsx
    - components/rocker/customize-rocker.tsx
    - components/design/design-store.tsx
    - lib/geometry/custom-rocker.ts
    - lib/geometry/custom-rocker.test.ts
    - lib/saved-blanks-preference.test.ts
    - components/rocker/rocker-datasheet.tsx
    - components/print-sheets/order-form-page-2.test.ts
    - e2e/blank-rockers.spec.ts
decisions:
  - "Customize Rocker bends the maker's standard rocker on every blank the maker named one for (the founder, 2026-12-18: \"these new defaults act as the new natural for these blanks\"); D-10 now reads \"a bend starts from the blank's natural rocker, and on these blanks that is the maker's standard\"; D-22 stands for blanks outside the table."
  - "The old Natural file on Arctic's 5'8\" SB keeps the name Natural."
  - "A bent board's rocker line names the rocker the bend is on (HG9 -1/4\"N18\"), on blanks whose maker named a standard; this supersedes Phase 22's rule E05 (the founder, 2026-12-18). US Blanks lines are unchanged."
  - "A saved custom blank's star key includes the copy's own rocker name when it has one; keys of blanks bent on a Natural do not change."
metrics:
  duration: "about 35 minutes (13:12 to 13:47 local), most of it the browser gate"
  completed: 2026-12-18
actuals:
  tokens: 12300    # chars/4 over the realized diff (about 49,000 changed characters)
  tasks: 3
  commits: 4
---

# Quick 261218-gxm: Arctic's standard rocker is the one Customize Rocker bends

**On the seven Arctic Foam blanks Arctic named a standard rocker for, Customize Rocker now bends HG9 or MO6, says
so in plain words, and the order form names the rocker before the bend (`Arctic Foam 5'8" SB HG9 -1/4"N18"`).**

The founder's ruling of 2026-12-18 was: "these new defaults act as the new natural for these blanks". Quick
261218-fe8 had already made Arctic's standard rockers the ones a blank opens on in Pick a Blank. This task makes
Customize Rocker, its words and the blank's printed name follow the same rule. No saved board moves, and nothing in
the blank catalogue or the database changed.

## What Customize Rocker bends now

| Arctic Foam blank | Customize Rocker bends | Before today |
|---|---|---|
| 5'8" SB | HG9 | the old Natural file |
| 6'0" SB | MO6 | MO6 (it happened to be listed first) |
| 6'1" SBP | MO6 | MO6 (its only rocker) |
| 6'4" SBM | MO6 | MO6 (listed first) |
| 6'8" SBM | MO6 | MO6 (listed first) |
| 7'0" SB | HG9 | HG9 (listed first) |
| 7'4" SB | HG9 | HG9 (listed first) |

Arctic's own list now decides this, not where a rocker happens to sit in the list. 5'8" SB is the one blank where a
shaper sees a difference.

Every other blank bends exactly what it bent before. That means the Natural, or the first-listed rocker where the
maker sent no Natural file. Arctic's 7'8" SB still bends HG9 under the old rule: HG9 leads there because it is
closest to the printed rocker, not because Arctic named it.

Arctic's list now lives in one place, and both the app and the catalogue builder read it. So the rocker a blank
opens on and the rocker Customize Rocker bends can never disagree.

## The popup's words

When the board sits on a different rocker from the one Customize bends, a note above the rows says what is bent and
what is set aside.

| Board | Note |
|---|---|
| 5'8" SB on the old Natural | `Bends HG9, Arctic Foam's standard rocker. Natural is set aside.` |
| 5'8" SB on Lost Driver | `Bends HG9, Arctic Foam's standard rocker. Lost Driver is set aside.` |
| 6'0" SB on COLE66 | `Bends MO6, Arctic Foam's standard rocker. COLE66 is set aside.` |
| 5'8" SB on an old bend of the Natural | `Bends HG9, Arctic Foam's standard rocker. Natural -1/4"N18" is set aside.` |
| US Blanks board on a plug (unchanged) | `Bends the Natural rocker. R-Fish is set aside.` |
| 5'8" SB already on HG9 | no note; the header ends ` · HG9` |

Before today, a 5'8" SB board on the old Natural got no note at all.

The footer and the reset link keep the words the founder approved on 2026-12-14: `Use the HG9` and `↺ HG9`.

When Customize is about to move a board onto another rocker, the footer no longer offers "Use and edit current
blank". That button would have moved the shaper's saved blank onto a different rocker, and a saved blank should
never change. "Use and save as a new blank" is still there, and it leaves the old saved blank as it was.

## The old Natural keeps its name

The old Natural file on Arctic's 5'8" SB is still called `Natural`, for three reasons:

1. Picking it stores the same copy a Natural pick has always stored, with no rocker name. Every saved board on it
   reads "Natural" on its BLANK button and on its order form today. A new name would make the order form print a
   word Arctic does not use.
2. A display-only name such as "Natural (old)" would need a special case inside the one helper that names every
   blank. The order form would then print words that are not the maker's order code.
3. The new note already tells the shaper which rocker is standard: "Bends HG9, Arctic Foam's standard rocker.
   Natural is set aside."

## How a bend remembers the rocker it is on

A board stores a full copy of the rocker it was picked or bent on, with the bend beside it. A saved custom blank
stores the same pair. When the board is drawn again, the bend is laid on the copy the board carries, never on
whichever rocker leads the catalogue today.

So a board bent on 5'8" SB's old Natural redraws exactly as it was saved. A unit test on the real shipped 5'8" SB
proves this. It sends a `-1/4"N18"` bend on the Natural through the same JSON a saved board goes through, and gets
the same tip rockers and the same blank back. The same bend laid on HG9 gives different tip rockers, so the test
would catch a bend drifting onto the new standard.

Customize Rocker offers HG9 to that board, but nothing moves until the shaper presses one of its buttons.

## The order code names the rocker the bend is on

On a blank whose maker named a standard rocker, a bent board's rocker line now names the rocker before the bend,
the way the maker takes the order. This shows on the BLANK button, the phone's ROCKER tile, the DATASHEET (its
rocker line and its "the blank as ordered" footnote), the Customize Rocker header and the order form.

| Board | Before | After |
|---|---|---|
| 5'8" SB on HG9, bent | `Arctic Foam 5'8" SB -1/4"N18" — centered` | `Arctic Foam 5'8" SB HG9 -1/4"N18" — centered` |
| 5'8" SB on the old Natural, bent | `Arctic Foam 5'8" SB -1/4"N18" — centered` | `Arctic Foam 5'8" SB Natural -1/4"N18" — centered` |
| US Blanks 9'4"B, bent | `US Blanks 9'4"B -1/4"N18" — centered` | unchanged |
| Any board, no bend | `... HG9` / `... Natural` / `... R-Fish` | unchanged |

Customize Rocker header, before and after:

- Before: `Arctic Foam 5'8" SB · -1/4"N18"`
- After: `Arctic Foam 5'8" SB · HG9 -1/4"N18"` (the note keeps its red and blue)

Arctic is now never sent their standard rocker for a board that was drawn on the old Natural. This supersedes Phase
22's rule E05, that the line never carries a rocker name and a bend together. That rule was cited in two test names
and one test comment. Those now say it was superseded by the founder's 2026-12-18 decision. The code comment on the
naming helper in `custom-rocker.ts` says the same.

Every blank and every bend base was checked on the order form: the founder's longest note,
`-1/4"N18" +1/8"T36" +1/8"T18"`, still prints whole on every one, with no "…".

## One side effect on saved custom blanks' stars

A saved custom blank's star now also remembers the rocker the blank was bent on. Without that, an old Natural bend
and a new HG9 bend with the same note on 5'8" SB would count as one blank: the second save would be silently
skipped, and one of the two would drop out of the list when it was read back. A test now proves both stay.

- Every custom blank bent on a Natural keeps its star. That covers every US Blanks custom blank and every old 5'8"
  SB Natural bend.
- **Custom blanks bent on a named Arctic rocker since Phase 22 went live (2026-12-15) will show their star off until
  the shaper taps it again.** The saved blank itself stays in the list, unchanged. The founder accepted this on
  2026-12-18.

## GUIDE and CLAUDE.md: no change

- The GUIDE is untouched. On the Customize Rocker card, "Natural rocker" means "no bend ordered", which is still true
  of an unbent HG9 board. The card's other sentences speak of "the natural rocker" in general. 18-GUIDE-WORDS.md
  is still held line for line by its test.
- CLAUDE.md has no sentence that this changes. Its Rule 2 example, `US Blanks 9'4"B -1/4"N18"`, is still exactly
  what prints.

## One question for the founder

The footer button still reads **`Use the HG9`** (the words he approved on 2026-12-14). Now that HG9 is Arctic's
standard rocker, would he rather it read **`Use HG9`**? Changing it is a one-word edit.

## Deviations from the plan

- **Browser test set-up.** The default board is 6'0", and a blank must be at least 2" longer than the board to be
  listed. So 5'8" SB never appears in Pick a Blank on the default board. The new browser test first shortens the
  board on TEMPLATE, using the Board Length slider, to 4" under the blank's shortest rocker, and then picks the
  blank. The plan did not mention this step.
- **Commits.** The plan marks each task as test-first. Each task's tests and code went into one commit, not a
  separate test commit followed by a code commit. The new tests were checked against the old behaviour by reasoning,
  not by a committed failing run. For example, the two-saved-blanks test would have dropped one blank under the old
  star key.
- **Doc comments.** The doc comments at the top of `blank-picker.tsx` and above `customize-rocker-dialog.tsx`'s
  footer were also brought up to date. They described the old rule.

## Gate

Every command was run from the main checkout. Each exit status was read on its own.

| Command | Exit | Result |
|---|---|---|
| `npx vitest run` (the touched unit tests and `lib/blanks`) | 0 | 31 files, 839 tests passed |
| `npm run lint` | 0 | 0 errors; the same 3 old warnings in two unrelated test files, none new |
| `npx tsc --noEmit` | 0 | clean |
| `npm test` | 1 | 16,718 passed, 2 skipped, 1 failed: a time limit under load (see below) |
| `npx vitest run lib/blanks/shape3d-generated.test.ts` (that file alone) | 0 | 15 of 15 passed |
| `PW_PORT=3142 npx playwright test e2e/rocker-custom.spec.ts e2e/blank-picker.spec.ts e2e/blank-rockers.spec.ts e2e/rocker-blanks.spec.ts --project=desktop --project=iphone` | 0 | 86 passed, 42 skipped (tests meant only for the other device), 0 failed, in 10.5 minutes |
| `npm run test:e2e:prod` | 0 | 57 passed, 3 skipped, 0 failed |

About the one failure in `npm test`: the catalogue file's "within 0.05 mm of the maker's curve" check ran out its
5-second limit while the whole suite was busy (it took 5.9 seconds). Run on its own, all 15 of that file's tests
pass. That test reads the catalogue, which this task did not change.

The catalogue is unchanged: `git diff --stat 94b9599f -- db/seed/blanks/` shows nothing.

## Production

This is a code-only change, so it deploys as usual. There is nothing to migrate, nothing to seed and no catalogue to
regenerate. `db/seed/blanks/` is unchanged since 94b9599f.

## Commits

- `185de4fa` feat: Customize Rocker bends Arctic's standard rocker on the blanks Arctic named
- `ccce320c` feat: Customize Rocker says it bends Arctic's standard rocker and what it sets aside
- `e616673d` feat: a bent Arctic board names the rocker its bend is on, the way Arctic takes the order
- `74589693` test: the order form's tests say Phase 22's rule E05 is superseded

Nothing is pushed.

## Self-Check: PASSED

- `lib/geometry/maker-default-rockers.ts` and its test: found.
- Commits 185de4fa, ccce320c, e616673d and 74589693: all found.
