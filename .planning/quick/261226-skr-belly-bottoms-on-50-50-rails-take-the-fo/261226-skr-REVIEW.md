---
phase: 261226-skr (with 261226-svh)
reviewed: 2026-12-27T07:51:18Z
depth: deep
range: d9154372..HEAD (branch turn-on-pro), .planning excluded
files_reviewed: 61
files_reviewed_list:
  - components/bottom/bottom-controls.tsx
  - components/bottom/bottom-copy.test.ts
  - components/bottom/bottom-copy.ts
  - components/bottom/bottom-editor.tsx
  - components/bottom/bottom-section.tsx
  - components/design/design-store.tsx
  - components/locks/phase27-words.test.ts
  - components/noted-mark.tsx
  - components/print-sheets/__fixtures__/order-form-inputs.ts
  - components/print-sheets/drawings/rail-section.test.ts
  - components/print-sheets/drawings/rail-section.ts
  - components/print-sheets/order-form-page-2.test.ts
  - components/rails/rail-band-editor.tsx
  - components/rails/rail-controls.tsx
  - components/rails/rail-plot-frame.ts
  - components/rails/rail-section-plot.test.ts
  - components/rails/rail-section-plot.tsx
  - components/setup/board-rack.tsx
  - components/setup/rack-caption.tsx
  - components/setup/rack-card-menu.tsx
  - components/setup/rack-config.test.ts
  - components/setup/rack-config.ts
  - components/setup/rack-lock-source.test.ts
  - e2e/board-file.spec.ts
  - e2e/board-rack-phone.spec.ts
  - e2e/board-rack.spec.ts
  - e2e/locks-account.spec.ts
  - e2e/locks-never-strip.spec.ts
  - e2e/locks-phone.spec.ts
  - e2e/shop-make-public.spec.ts
  - e2e/shop-mark-on-pages.spec.ts
  - e2e/shop-unhide.spec.ts
  - e2e/symmetrical-belly.spec.ts
  - e2e/tier-picker.spec.ts
  - lib/geometry/__fixtures__/phase17-channel-litres-today.json
  - lib/geometry/__fixtures__/symmetrical-lift-before.json
  - lib/geometry/__fixtures__/symmetrical-lift-boards.ts
  - lib/geometry/bottom-rail-roll.test.ts
  - lib/geometry/bottom.test.ts
  - lib/geometry/bottom.ts
  - lib/geometry/design.test.ts
  - lib/geometry/design.ts
  - lib/geometry/imported-readout.ts
  - lib/geometry/phase17-channel-litres.test.ts
  - lib/geometry/rail-bands.ts
  - lib/geometry/rail-bottom.test.ts
  - lib/geometry/rail-bottom.ts
  - lib/geometry/rail-lift.test.ts
  - lib/geometry/rail-lift.ts
  - lib/geometry/symmetrical-lift.test.ts
  - lib/geometry/volume.test.ts
  - lib/geometry/volume.ts
  - lib/models/belly-rail-report.test.ts
  - lib/models/belly-rail-report.ts
  - lib/pro-files/__fixtures__/browser-file-digests.json
  - lib/pro-files/__fixtures__/symmetrical-lift-file-digests.ts
  - lib/pro-files/symmetrical-lift-files.test.ts
  - lib/shop/shop-copy.ts
  - lib/shop/shop-source.test.ts
  - scripts/check-saved-boards.ts
  - scripts/extract-symmetrical-lift-before.ts
findings:
  critical: 1
  warning: 2
  info: 7
  total: 10
status: issues_found
---

# Quick 261226-skr and 261226-svh: Code Review Report

**Reviewed:** 2026-12-27T07:51:18Z
**Depth:** deep
**Files Reviewed:** 61 (everything in `git diff d9154372..HEAD -- . ':!.planning'`)
**Status:** issues_found

## Summary

Two quick tasks were reviewed before the push: the belly on 50/50 (Symmetrical) rails that now takes its foam off once
(261226-skr), and the Board Rack menu's words for private and public boards (261226-svh).

**The board maths held up.** I could not make a board that should stay the same move, could not make the litres, the 3D
rings and RAILS' finished rail disagree by more than they already do on a flat board, and could not produce a NaN, a
negative thickness or a line that runs backwards, on thin boards, pin, swallow and diamond tails, wings, eight channels,
domed decks and the sliders pushed to their ends. BOTTOM's note was never untrue on 240 boards. The two remade fixtures
moved only the boards that should have moved. The rack menu never offers a press the server refuses.

**The one thing to fix before the founder runs the production check** is in the check itself, not in the board: the
report's last line, the one he has been told must read 0, reads 0 when boards were skipped. A board that cannot be opened,
or whose litres cannot be worked out under the new rule, is left out of that count and mentioned only in a clause on the
first line. I reproduced it. Two warnings follow from the same place: that last count compares the new code with itself,
so it cannot show a board that reads differently from the live site, and the tests pin the new numbers only loosely.

Nothing in the source was changed, nothing was committed, no database was touched and no browser test or build was run.
Every run was a single small `tsx` script under the scratchpad.

### What was reproduced and what was only reasoned

| Finding | How it was established |
|---|---|
| CR-01 | Reproduced (scratch run of `bellyRailReportLines`, output quoted below) |
| WR-01 | Reasoned from the code path; supported by a run (four boards out of reach read the identical litres under both settings) |
| WR-02 | Reasoned from the tests' own text; not run |
| IN-01 | Reproduced (fixture diffed against its copy at d9154372, and against the 937-board record) |
| IN-02 | Reproduced (litres with and without the cut) |
| IN-03 | Reasoned from the code |
| IN-04 | Reproduced (measured 0.000 to 0.044 mm) |
| IN-05 | Read in the test |
| IN-06 | Read in the code |
| IN-07 | Reasoned from the code and the server action |

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01 (BLOCKER): the report's last line says 0 when boards were skipped

**File:** `lib/models/belly-rail-report.ts:79-94` and `:114`; `scripts/check-saved-boards.ts:271-283`, `:432-436`;
test `lib/models/belly-rail-report.test.ts:132-143`

**Issue:** `--belly-rail-report` ends with `boards with no lift or no Symmetrical rail that moved: N`, and the script's
header says of it "anything but 0 is a fault: stop the go-live". Three kinds of board are dropped before that count is
taken, each by a silent `continue`:

1. a row that did not open (`if (!fields) continue;`, line 80);
2. a board whose litres come out as NaN or Infinity under either rule (line 84);
3. a board whose maths throws inside the report (the `catch`, lines 91-93).

None of them can ever add to the count, so the line reads 0 however many there are. They appear only as
`, d did not open` in the middle of the first line. Case 2 is the worst one: a board whose litres become NaN under the
**new** rule is exactly the failure this check exists to catch, and it does not throw, so the script's own open check
(`summarizeDesign(parsed)` at line 276) passes it, there is no `boards that do not open:` line and the exit code stays 0.
The report also never changes the exit code by design (line 431).

**Checked case (reproduced).** `bellyRailReportLines` fed three rows: a flat Shortboard whose length is NaN, a flat
Shortboard whose rails are missing (the maths throws), and a good flat Shortboard:

```
belly-rail report: 3 saved boards; 1 open, 2 did not open; 0 with a cut that lifts a Symmetrical rail; 0 whose litres move
largest move: none
boards with no lift or no Symmetrical rail that moved: 0
```

Fed two rows that both failed to open, the last line is still `...that moved: 0`. A belly on 50/50 rails whose litres are
NaN is not listed either: `0 with a cut that lifts a Symmetrical rail`. The module's own test at lines 132-143 feeds a
null row and a NaN row and checks only the first line, so it records this behaviour without questioning it.

I found no real board that fails this way (see "Checked and sound" below), so this is a hole in the check, not a known
bad board. It still has to be closed before the check is relied on: its whole job is to be believed.

**Fix:** make the last line unable to read clean when anything was left out, and treat "worked under one rule and not the
other" as a move:

```ts
let unchecked = 0;
for (const { id, fields } of rows) {
  if (!fields) { unchecked++; continue; }
  let before: number, after: number;
  try {
    before = summarizeDesignWith(fields, { ...LIVE_DESIGN_RULES, hardEdge: LIFTS_ADDED_FADE }).volumeLitres;
    after = summarizeDesign(fields).volumeLitres;
  } catch { unchecked++; continue; }
  if (!Number.isFinite(before) || !Number.isFinite(after)) {
    // finite under one rule only is the worst kind of move, never a board to skip
    if (Number.isFinite(before) !== Number.isFinite(after)) movedButShouldNot++;
    unchecked++;
    continue;
  }
  ...
}
...
`boards with no lift or no Symmetrical rail that moved: ${movedButShouldNot}` +
  (unchecked > 0 ? `; ${unchecked} could not be checked: stop the go-live` : ""),
```

Add a test that the last line is not the clean one for a null row, a NaN row and a throwing row, and print a plain line
when the table holds no boards at all. Until that lands, the founder's reading rule has to be "the last line says 0 **and**
the first line has no `did not open`".

## Warnings

### WR-01 (WARNING): the "moved but shouldn't" count compares the new code with itself

**File:** `lib/models/belly-rail-report.ts:82-90`; `lib/geometry/volume.ts` (the one gate
`fit.lifts === "once" && liftsOffAt && symmetrical > 0` in `boardSectionsWith`)

**Issue:** "before" is the branch's own code run with `LIFTS_ADDED_FADE`, "after" the same code with the live rule. The
two differ in one field, `lifts`, and that field is read in exactly one place. For a board with no lift `liftsOffAt` is
never handed in, and for a board with no Symmetrical rail `symmetrical` is 0, so both runs take the identical path and
give the identical number by construction. The count can only become non-zero if the report's own reading of "has a lift"
and "has a Symmetrical rail" (raw `fields.bottom`, raw `fields.rails`, lines 33-53) disagrees with the maths' reading. It
can never show a saved board that reads differently from what the **live site** shows today, which is what "moved" means
to the founder. No test makes the count non-zero, so nothing proves it can.

What does prove "unchanged from before" is `lib/geometry/symmetrical-lift.test.ts:127-150` against the 937-board record,
which I confirmed was written before the maths changed (see below). But those are fixture boards, not his shapers' boards.

**Checked case.** Four Longboards with a 1/2" belly and Rolled Vee: ordinary rails; ordinary rails with a Hard Edge tail;
Symmetrical tail with Hard Edge on and the rest ordinary: all three read the same litres to the last digit under both
settings (74.183670, 74.341882, 74.341882). That is the tautology working as designed; it says nothing about main.

**Fix:** either say in the report's words what the line is ("of the boards the rule does not reach, N read differently
with the rule on and off"), or give the founder a real before and after: a flag that prints `short id: litres` for every
board, run once from a checkout of main and once from this branch against the same database, and compared. Add one test
that forces the count above 0 (a row the report classes as out of reach but that the maths reaches) so the line is known
to be alive.

### WR-02 (WARNING): the new numbers are pinned only loosely, so a later slip in the rule would pass

**File:** `lib/pro-files/symmetrical-lift-files.test.ts:31-35`; `lib/geometry/symmetrical-lift.test.ts:153-171`

**Issue:** for the boards the change reaches:

- the `.brd`, STEP and 3D `.dxf` are asserted only `not.toBe` the old digest. Any different file passes, including a
  broken one, and their order forms are not checked at all (the out-of-reach boards are checked byte for byte);
- the litres are asserted only "no less than before and no more than the same board with no lift". On the Longboard's
  3/8" belly that window runs from 71.91 to 73.57 L, with today's answer at 73.20 L.

The only exact pins of the new rule's output are six Longboard Rolled Vee boards with channels in
`phase17-channel-litres-today.json`, four long-sheet digests in `browser-file-digests.json`, and the Tri-Plane equalling
the flat board. No belly, no Fish, no Shortboard and no nose cut has its new litres recorded. A change to `LIFT_SANDING`
(how far the edge between the lift and the roll is sanded) would move every belly board's litres; the six channel boards
would catch it, but I could find no belly test that would. That last point is read from the tests, not run.

**Fix:** record the after-state once the founder has accepted the numbers: an "after" record beside
`symmetrical-lift-before.json` (litres and section digests for the boards in reach), and `toEqual` digests for the nine
in-reach boards' three files and their order forms. That turns "moved the right way" into "reads exactly this".

## Info

### IN-01: a fixture's provenance names a commit whose code does not make its numbers

**File:** `lib/geometry/__fixtures__/phase17-channel-litres-today.json:2`

**Issue:** the line says `commit 9db2d807`, which is the commit *before* the maths changed; the file was remade in a
working tree that already held the change. The numbers themselves are right (see the fixture checks below).
**Fix:** re-stamp it with the commit that carries the new rule, or have the script refuse to stamp a dirty tree.

### IN-02: no note means "not checked" for some cuts, not "this takes foam"

**File:** `lib/geometry/design.ts:245-263`; `components/bottom/bottom-controls.tsx:391`

**Issue:** the note is asked only of a vee or a belly. Two neighbours go unsaid:

- a nose concave's **Rail Roll** (and a Spiral Vee's Vee Lift) that a 50/50 rail already rolls deeper than. Checked: the
  Longboard with a Teardrop nose concave reads the same litres with a 1/4" Rail Roll as with none, and the slider moves
  with no word. The 02-SUMMARY lists this as an idea not built;
- a cut that takes a hair. Checked: a belly with a 4" Off Stringer panel takes 0.000011 to 0.000287 L on the Longboard and
  under 0.0000005 L on the Fish and Midlength, which reads `0.00 L` on DATA, and shows no note because the rule is strict.

The note is never *untrue* (see below); it is only silent in these cases.
**Fix:** when the note is next touched, ask the same question of the Rail Roll control, and consider naming a cut whose
take rounds to 0.00 L.

### IN-03: the note can trail a drag by a moment

**File:** `components/bottom/bottom-editor.tsx:91-103`; `components/bottom/bottom-controls.tsx:391`

**Issue:** the note is worked out on deferred copies of the board, while the Depth it sits under is live. Dragging from a
depth that takes nothing to one that takes foam, the note can stay up for a frame or two. It is cleared at once at Depth 0
and on a cut of another kind, because that gate reads the live value. Reasoned, not seen.
**Fix:** none needed for go-live; hide the note while the deferred board is behind the live one if it is ever noticed.

### IN-04: beside a concave, the marks and the finished rail use two slightly different maps

**File:** `lib/geometry/rail-bottom.ts` (`railPointOnBottom`, `finishedRailLiftedOnce`)

**Issue:** on a Symmetrical section with a lift and a concave together, the marks are carried by the concave's share of
the board's thickness while the finished rail follows the litres' rule from the rail's outermost point. Measured
difference between RAILS' rail and the litres' ring: 0.000 to 0.044 mm across every board I tried, and never more than the
same board's flat-bottom difference. The test at `symmetrical-lift.test.ts:559` allows 0.05 mm.
**Fix:** none; noted so the 0.05 mm allowance is understood as real, not slack.

### IN-05: one assertion was loosened to a comparison that barely tests

**File:** `lib/geometry/bottom-rail-roll.test.ts:415-421`

**Issue:** for the Longboard the test "the litres fall with a roll" now accepts `<=`, so it passes whether the roll takes
foam, takes none, or is ignored entirely. The loosening is correct for the new rule; it just no longer says which.
**Fix:** assert what is true now: equal to the flat litres at 1/8" and 1/4" if that is the rule's answer, or strictly less
from the depth at which the roll passes the rail's own.

### IN-06: one attribute now marks two opposite rows

**File:** `components/setup/rack-card-menu.tsx:207`, `:221`

**Issue:** `data-rack-make-public` is on the row that reads "Board is public - Make private" as well as on the two that
make a board public. Shapers never see it; a later test or script that looks for it to "make a board public" would press
Make private. `e2e/shop-make-public.spec.ts:298` already leans on it for the count under either wording.
**Fix:** rename it to something neutral (`data-rack-shop-row`) or give the private-bound row its own.

### IN-07: the count can read past the allowance, and the row still works there

**File:** `components/setup/rack-config.ts:85-98`; `components/setup/board-rack.tsx:436-441`; `app/design/actions.ts:498-543`

**Issue:** on GOOD with five private boards, a sixth board's row still reads "Board is public - Make private" over
"5 of 5 private boards used", the press succeeds and the line then reads "6 of 5". This matches the ruling in the svh
CONTEXT (nothing enforces the five until Phase 28) and the menu offers nothing the server refuses, so it is consistent.
It is listed so that it is a known look at go-live and not a surprise.
**Fix:** none now; Phase 28 owns it.

## Checked and sound (no finding)

**Boards that must not change do not.** There is one gate for the new rule, and only `designCrossSectionInput` builds
the samplers it reads. Checked three ways: (a) a sample of 41 of the 937 recorded boards against today's code: all 22
out of reach read their recorded litres, cross-section digest, blend ends and all three RAILS sections exactly; none of the
19 in reach reads less than before; (b) a Hard Edge tail ignores its Symmetrical tick in the litres and on RAILS
(74.341882 L either way); (c) the record itself, `symmetrical-lift-before.json`, is untouched since commit 9db2d807, the
commit before the maths changed, and its 49 channel boards equal the old `phase17-channel-litres-today.json` at d9154372
to 17 digits.

**The remade fixtures moved only what should move.** `phase17-channel-litres-today.json`: six of 49 entries changed, the
Longboard hard and soft Rolled Vee with 4, 6 and 8 channels (+0.0074 L each on the hard rail, +0.19 to +0.20 L on the
soft), the only channel boards with a lift under a Symmetrical rail. `browser-file-digests.json`: four long-sheet digests
changed, the same boards where the printed litres cross a tenth; no STEP, `.dxf` or `.brd` digest in that file belongs to
a board in reach, and none changed.

**The rule itself.** 400,000 random inputs to `liftedUnderside`: no NaN, never above the old rule's value, never below
the cut, never below the rail, and it never falls as the lift or the Symmetrical share rises. 200,000 continuity probes at
the outermost point, at a roll of nothing and at a lift of nothing: no jump. 40,000 rail runs with no concave: no lip.

**Litres, 3D rings and RAILS agree.** On the Longboard with every rail Symmetrical: the 3/8" belly; Bottom Tuck 3 pushed
both ways; single tuck; sharp bottom tuck; 30/70 and 70/30; tips scaled 0.6 and 1.4; a 75% dome; 4 ft and 12 ft boards;
boards 1/4", 3/8" and 1" thick with 1/2" lifts; pin, swallow and diamond tails; one, two and deep wings; a 12" wide 4 ft
board; all with up to eight channels. No NaN, no negative height, no underside above the deck, no line running backwards,
nothing thrown. RAILS' finished rail sat within 0.044 mm of the litres' ring everywhere, and never further than on the
same board with a flat bottom. Litres always rose or stayed equal against the old rule (the belly: 71.910 to 73.202 L).

**BOTTOM's note.** 240 boards (Longboard with all and centre-only Symmetrical rails; Fish, Shortboard and Midlength with
all; six vee and belly cuts at 1/64" to 1/2"; bellies with 4" and 6" Off Stringer), judged against the full litres with
the tail-roll term: the note showed on 47, never on a cut that took any foam, and no cut that took exactly nothing went
without it. No cut ever added foam.

**Units.** No conversion factor was added anywhere in the range; every new figure goes through `lib/geometry/units.ts`
or `formatBottomDepth`.

**The script is read-only and private.** One `select` of id, owner and snapshot; no insert, update, delete or raw SQL
anywhere in the file; the owner column is read for `--rack-report` alone and never printed; no name column is selected;
the report prints the first eight characters of a board id, cut names, depths, rail names and litres.

**The rack menu.** Traced `rackShopRowOf` against `setModelPublic`: the two-way row appears only with private boards on
the plan, which is the server's own test for going private; the one-way row and going public are always allowed; the
padlocked row only opens the lock window and sends nothing; a plan that cannot be read shows the words alone on a private
or public board and never the one-way box; a hidden board shows no row except the founder's Unhide; the count appears only
for a signed-in shaper on a plan with a counted allowance, never when the plan is unread. The unit table covers all twelve
states with the words typed out. What I did not trace is how the plan's "has private boards" answer is worked out
for FAIR, GOOD and EPIC at each setting of the go-live switch: that code is outside this range, and the menu takes its
answer as given.

**Tests read for assertions that pass whatever the code does.** `rail-lift.test.ts`, `rail-bottom.test.ts`,
`rail-section-plot.test.ts`, `drawings/rail-section.test.ts`, `rack-config.test.ts`, `design.test.ts`,
`symmetrical-lift.test.ts`, `belly-rail-report.test.ts` and `e2e/symmetrical-belly.spec.ts` (read, not run). Apart from
CR-01's test, WR-02 and IN-05, their expected values come from the app's own maths, the record, or typed-out words.

## Not checked

- No browser test and no build was run, by instruction; the e2e specs were read only.
- The whole unit suite was not run by me (one was running on the machine); I ran scratch scripts only.
- The report was exercised on fixture boards, never on a database.
- `.planning` PLAN files were not read; CONTEXT, RESEARCH and both SUMMARY files were.

---

_Reviewed: 2026-12-27T07:51:18Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
