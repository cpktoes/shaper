---
phase: quick-261226-skr-and-quick-261226-svh
verified: 2026-12-27T07:39:25Z
status: human_needed
score: 20/21 must-haves verified
behavior_unverified: 0
overrides_applied: 0
range: d9154372..bbdbdceb
human_verification:
  - test: "Run the belly-rail report on production (read only) before the push: CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-saved-boards.ts --belly-rail-report"
    expected: "A list of boards whose litres move that the founder approves; the last line says 0"
    why_human: "D-04: only the founder may read production"
  - test: "Look at the RAILS before and after pictures and the two order-form pages (pictures/rails-sheet.png)"
    expected: "The thick line runs smoothly from the belly into the rail, and the tuck marks on the dashed line read as marks made before the cut"
    why_human: "Whether the drawing reads right to a shaper"
  - test: "Read the note under Depth on BOTTOM: 'Your Symmetrical rail already rolls deeper than this cut, so it takes no foam off.'"
    expected: "He keeps the words or changes them"
    why_human: "Draft words, his to approve"
  - test: "Look at the rack menu pictures, or open a board's menu on a phone"
    expected: "Each row on one line at 360 wide, the two-line GOOD row comfortable, grey 'Board is public' plainly not a button"
    why_human: "Layout and feel; the browser checks exist but were not re-run here"
---

# Quick 261226-skr (50/50 bellies) and 261226-svh (rack menu words): Verification

**Verdict:** both do what the founder ruled. No blocking gap in the code. Not ready to push until his production report, his
looks, and the go-live gate are done.

**Status:** human_needed. First verification.

"skr" is the belly task, "svh" the rack menu task.

## Observable truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | skr D-01: under a 50/50 rail the foam comes off once, the meeting edge sanded | VERIFIED | `lib/geometry/rail-lift.ts`, used by `volume.ts` for the ring and channel walls. Recomputed here on the live Longboard blank: 3/8" belly 71.98 to 73.28 L; flat 73.63 unchanged |
| 2 | skr D-02: every lift follows it (belly, vees, Spiral Vee, Tri-Plane, Rail Roll); concaves and channels as before | VERIFIED | Recomputed here: Rolled Belly Entry, Reverse Vee Nose, Panel Vee, Rolled Vee, Spiral Vee and a 1/4" Rail Roll all read differently under the new rule. The sixteen-board file test requires Rail Roll, Spiral Vee and Reverse Vee files to differ from the old ones |
| 3 | skr: the stock Longboard's Tri-Plane reads as the flat board at every Depth | VERIFIED | `symmetrical-lift.test.ts` (exact equality); 73.45 to 73.63 L recomputed |
| 4 | skr: 3D, .brd, STEP and 3D .dxf carry the same rail | VERIFIED | All build from `designCrossSectionInput`, which now hands in `liftsOffAt`; 3D ring compared point for point; file digests move only for boards in reach |
| 5 | skr: no lift, or no 50/50 rail, means identical to before | VERIFIED | 937-board record and 16 boards' files, written in commit 9db2d807 before the maths and not rewritten since (one-line change to the helper, none to the figures) |
| 6 | skr: Hard Edge tail never counts as 50/50; stringer unmoved; no lip; no jump along the board or with a slider | VERIFIED | `symmetrical-lift.test.ts` (underside walk, Depth sweeps, along-board bend), `rail-lift.test.ts` |
| 7 | skr D-04: the saved-boards report only reads and prints no personal details | VERIFIED | `lib/models/belly-rail-report.ts`: 8-character id, cuts, rails, litres. The script's one query is a select. Test feeds a secret board name and checks it never prints |
| 8 | skr D-03: RAILS, DATA, readout card, View Full-Size and printed form mark from the full board (3", 2", 5 3/8") | VERIFIED | `design.ts` `railsOnTheBottom` / `railBandsOnTheBottom`; the store passes `effectiveRails`; View Full-Size receives the same `bands`. `order-form-page-2.test.ts` checks the three readings as words. The printed Rail Band Instructions page shows an example rail, never the shaper's board, so it has nothing to change |
| 9 | skr: the thick Finished Rail is the rail the litres count | VERIFIED, with limits | See "Where RAILS and the litres still differ". The plot and the print draw from the path steps, which are the lifted ones |
| 10 | skr: the belly rises off the dashed flat bottom and ends at the tuck; marks stay on the flat bottom | VERIFIED | `railBottomDrawn`, used by both screen and paper; tests require an end on a band, the last mark or the rail edge on every record board |
| 11 | skr: ordinary rails, Hard Edge, concaves and channels drawn and marked as before | VERIFIED | Per-section digests against the record |
| 12 | skr D-02: the note shows only when the cut takes nothing, never at Depth 0, never without a 50/50 rail | VERIFIED | `cutsThatTakeNothing` (unit tests over all 32 Depths); `bottom-controls.tsx` also checks the live Depth; `bottom-editor.tsx` passes the list in |
| 13 | skr: BOTTOM's own drawings and figures unchanged | VERIFIED | Only the note and comments changed |
| 14 | skr: a domed deck with a belly is covered, taper taken from the full board | VERIFIED | Tests at Deck Profile 85% and 75%, 3/8" and 1/2"; pictured |
| 15 | svh D-01: "Board is private - Make public" / "Board is public - Make private", one press, no tick or globe | VERIFIED | `rackShopRowOf`, `rackShopRowWords`, `rack-card-menu.tsx`; `rack-config.test.ts` types the whole table in his words |
| 16 | svh D-01: without private boards a private board reads "... Make public…" and still opens the one-way box | VERIFIED | Same; `onMakePublic` unchanged |
| 17 | svh D-01: with nothing to press the menu still says "Board is public" (or private), words only | VERIFIED | A group label, not a menu item, with no handler (`rack-lock-source.test.ts`) |
| 18 | svh D-03: FAIR's padlocked row stays, in the new words, and changes nothing | VERIFIED | `onLockedPrivate` only; source test |
| 19 | svh D-02: GOOD's "n of 5 private boards used" under the row, nobody else | VERIFIED | One value from `board-rack.tsx`, the heading's own; `countedPrivateAllowance` gives nothing to the others |
| 20 | svh: a board the founder hid is unchanged | VERIFIED | Table tests; no press, hook or words added |
| 21 | svh: fits a 360-wide phone, rows at least 44 tall for a finger | UNCERTAIN | `locks-phone.spec.ts` ph7 and ph7b assert it and the summary says they pass; iPhone picture looks right. Not re-run here |

## Where RAILS and the litres still differ (truth 9)

The plan asked for 0.02 mm on vees and bellies and 0.05 mm beside a concave. The lift itself meets that. The test allows more in
three places, all stated in the 02 summary:

- narrow or unusual tails (pin 0.86 mm, winged 0.3 mm), where the flat board already differs by that much;
- with channels, within an inch of the rail's edge (up to 0.24 mm, the same without a lift);
- boards 1/2" to 3/4" thick where the foam ends before the rail (the end may sit up to 1/16" apart).

## Wiring and data flow

| From | To | Status |
|------|----|--------|
| `volume.ts` | `rail-lift.ts` `liftedUnderside` | WIRED |
| `rail-bottom.ts` | `rail-lift.ts` `liftedUnderside` (the plan named `liftOnce`; same rule, stated deviation) | WIRED |
| `design-store.tsx` | `railBandsOnTheBottom(..., effectiveRails)` | WIRED |
| `bottom-editor.tsx` | `cutsThatTakeNothing` to the note | WIRED |
| `belly-rail-report.ts` | the script's `--belly-rail-report`, fed the fully opened board | WIRED |
| `board-rack.tsx` | caption to menu `privateCount` | WIRED |

## Run here

One file at a time, one worker. All passed: `symmetrical-lift` 41, `rail-lift` 12, `symmetrical-lift-files` 18,
`belly-rail-report` 7, `rack-config` 44, `rack-lock-source` 13, `phase27-words` 6, `shop-source` 27, `order-form-page-2` 170,
`drawings/rail-section` 27, `rail-section-plot` 28. Headline litres recomputed with a scratch script. No `TBD`, `FIXME`, `XXX` or
`TODO` added.

Not run: browser tests, builds, the whole unit suite, the code review, any database command, the sample board files. So the
summaries' browser counts, import timings and "no sample file fits worse" are unconfirmed.

## Warnings for the go-live (not gaps in these tasks' rulings)

| Item | Why it matters |
|------|----------------|
| `brd-fit-preview` b10 failed on iPhone (suggestions slower than 5 s). The summary says it fails the same way without this work | Unconfirmed here; re-run on a quiet Mac before the push |
| Our own 50/50 Longboard with a belly, exported and reopened, now comes back with ordinary rails (5.04 to 5.15 mm miss, 2.2 to 4.0 s) | CONTEXT asked that the fit not get worse on the sample files; this is not one of them. To-do filed |
| The report prints short ids, but the script's older "boards that do not open" line prints whole board ids | Older behaviour; ids are not names or accounts |

## Only the founder can judge

The four items in `human_verification` above: the production report, the RAILS and printed drawings, the note's words, and the
menu on a phone.

---

_Verifier: Claude (gsd-verifier)_

## Go-live, 2026-12-27 (main 6344b1ab)

- **D-04, the live list:** the founder ran `--belly-rail-report` on production before the push. 590 saved boards, all open;
  51 with a cut that lifts a Symmetrical rail, 50 of them counted as moved, all upward: 10 by 1 L or more, 10 by half a litre to 1 L, the
  other 31 by less or not at all. The largest was +2.45 L on a 78.52 L board. The last line read "boards that moved but
  should not have: 0 — every saved board was checked". He saw the list with the before and after litres, then pushed.
- **Live check, signed out:** `e2e/symmetrical-belly.spec.ts` run against www.shaperassistant.com, 4 of 4 on each of the
  computer, iPhone and Android profiles; the new BOTTOM, GUIDE and rack-menu words are in the scripts the site serves.
- Not checked live by hand: the rack menu's new words on a signed-in account.
