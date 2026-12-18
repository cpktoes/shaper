---
phase: quick-261218-gxm
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - lib/geometry/maker-default-rockers.ts
  - lib/geometry/maker-default-rockers.test.ts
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
autonomous: true
requirements:
  - GXM-01-customize-bends-the-makers-standard
  - GXM-02-set-aside-words-name-the-alternate
  - GXM-03-old-natural-keeps-its-label
  - GXM-04-order-code-names-the-base-rocker
  - GXM-05-saved-boards-and-blanks-unchanged
  - GXM-06-makers-curve-offer-kept
  - GXM-07-stale-comments
  - GXM-08-docs-and-guide-checked
  - GXM-09-scoped-gate

estimate:
  tokens: 22000
  raw_tokens: 22000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "On every Arctic Foam blank in the maker's table, Customize Rocker bends the maker's standard rocker (HG9 on 5'8\" SB, 7'0\" SB, 7'4\" SB; MO6 on 6'0\" SB, 6'1\" SBP, 6'4\" SBM, 6'8\" SBM), and that choice is read from the table, not from where the rocker happens to sit in the list (the founder's ruling 2026-12-18, D-10 re-read as 'bend the maker's natural')"
    - "A 5'8\" SB board on HG9 opens Customize Rocker on HG9 with nothing set aside: no note, the header ends ' · HG9'"
    - "A 5'8\" SB board on the old Natural (or on Lost Driver, MO6 or TP) opens Customize Rocker on HG9 and the note says `Bends HG9, Arctic Foam's standard rocker. Natural is set aside.` (or the alternate's own name); a 6'0\" SB board on COLE66 reads `Bends MO6, Arctic Foam's standard rocker. COLE66 is set aside.`"
    - "Every blank outside the table behaves exactly as before: a US Blanks plug board still reads `Bends the Natural rocker. R-Fish is set aside.`, a Natural board still has no note, and 7'8\" SB (HG9 by the closest-to-print rule, not the maker's word) keeps the D-22 words"
    - "The old Natural file on 5'8\" SB keeps the label `Natural` in the rocker row, on the BLANK button and on the order form"
    - "A bent board names its base rocker before the bend wherever a blank is named: the BLANK button, the phone's ROCKER tile, the DATASHEET, the Customize Rocker header and the order form print `Arctic Foam 5'8\" SB HG9 -1/4\"N18\"`; an old bend on 5'8\" SB's Natural prints `Arctic Foam 5'8\" SB Natural -1/4\"N18\"`; a US Blanks bend prints exactly as before, `US Blanks 9'4\"B -1/4\"N18\"`"
    - "A board or saved blank built on 5'8\" SB's old Natural, with or without a bend, reopens and redraws exactly as it was saved, because it carries its own copy of the rocker it was bent from; nothing on it moves unless the shaper presses a Customize Rocker button"
    - "A saved custom blank bent on the old Natural and one bent on HG9 with the same note are two different saved blanks: neither is merged into the other or dropped when the list is read back, and every saved blank bent on a Natural keeps its star"
    - "The maker's-curve offer on an old printed-stations board still offers the blank's default entry (HG9 on 5'8\" SB)"
  artifacts:
    - path: lib/geometry/maker-default-rockers.ts
      provides: "MAKER_DEFAULT_ROCKERS (the seven Arctic rows, moved here verbatim), makerStandardRocker, isMakerStandardRocker — pure data, no imports beyond a type"
    - path: lib/geometry/blank-rockers.ts
      provides: "naturalEntryFor reading the maker's table first; customizeSwapFor — the entry Customize Rocker moves a board onto, or null"
    - path: lib/geometry/custom-rocker-text.ts
      provides: "makerStandardSetAsideNote, setAsideNoteFor, setAsideRockerText"
    - path: lib/geometry/custom-rocker.ts
      provides: "rockerBaseWord; blankDisplayLines naming the base rocker before a bend; blankStarIdentity keyed on the copy's own rocker name"
    - path: e2e/blank-rockers.spec.ts
      provides: "the 5'8\" SB Customize Rocker walk in a real browser"
  key_links:
    - from: components/rocker/blank-picker.tsx BlankPickerHost
      to: lib/geometry/blank-rockers.ts customizeSwapFor
      via: "naturalCopy handed to CustomizeRockerSection is customizeSwapFor(board copy, catalogue)"
    - from: lib/geometry/blank-rockers.ts naturalEntryFor
      to: lib/geometry/maker-default-rockers.ts makerStandardRocker
      via: "the table names the bend base; the Natural, then entry 0, only when it does not"
    - from: lib/blanks/shape3d/maker-defaults.ts
      to: lib/geometry/maker-default-rockers.ts
      via: "the generator's table is the same object the app reads (import + re-export), so the default a blank opens on and the rocker Customize bends can never disagree"
    - from: components/print-sheets/order-form-words.ts blankLineText
      to: lib/geometry/custom-rocker.ts blankDisplayLines
      via: "the order form's Blank line names the base rocker before the bend"
---

<objective>
The founder ruled on 2026-12-18 that the maker's own default rockers "act as the new natural for these blanks".
Arctic told him their Natural files are too flat, and that HG9 and MO6 are what Arctic ships as standard. Quick
261218-fe8 (live today as main 94b9599f) made those rockers lead in Pick a Blank. This plan finishes the job
in Customize Rocker, its words, and the blank's printed name. Nothing is regenerated and no saved board moves.

What it does, in shaper's terms:
1. **Customize Rocker bends Arctic's standard rocker.** On every blank in the maker's table it bends the standard
   rocker, whatever rocker the board sits on. On 5'8" SB that is HG9, not the old Natural file. The table decides
   this. Today the three no-Natural blanks get MO6 only because MO6 happens to be listed first. (D-10 now reads
   "a bend starts from the blank's natural rocker, and on these blanks that is the maker's standard". D-22
   stands for any blank outside the table that has no Natural file.)
2. **The popup says what it bends and what it sets aside.**
   - Example: `Bends HG9, Arctic Foam's standard rocker. Natural is set aside.`
   - When the board already carries a bend on the rocker being set aside, the note names that bend too:
     `Natural -1/4"N18" is set aside.`
   - The footer and the reset link keep D-22's approved words (`Use the HG9`, `↺ HG9`).
3. **The order code names the rocker the bend is on.** A bent board's rocker line reads `HG9 -1/4"N18"`, the same
   way the maker would take the order. It appears on the BLANK button, the ROCKER tile, the DATASHEET, the
   popup's header and the order form. An old board bent on 5'8" SB's Natural reads `Natural -1/4"N18"`, so Arctic
   is never sent their standard for a board drawn on the old file. US Blanks lines do not change.

**Label decision — the old Natural on 5'8" SB keeps the name `Natural`.** Why:
- (a) Picking it stores a copy with no rocker name, the same copy a Natural pick has always stored. Every saved
  board on it reads "Natural" on its BLANK button and its order form today. A rename would make the order form
  print a name Arctic does not use.
- (b) A display-only rename ("Natural (old)") would mean a special case keyed on the maker's table inside the
  one helper that names every blank. The order form would then print words that are not the maker's order code.
- (c) The new note already tells the shaper which rocker is standard: "Bends HG9, Arctic Foam's standard rocker.
  Natural is set aside."

The saved-board mapping is untouched either way: the Natural pill still reads back as rocker name null.

**How a bend records its base (requirement 3 of the brief).** The base is explicit, not implied. A board stores
`blank.copy`, the whole rocker entry it was picked or bent on, by value (D-20), beside `blank.rocker`, the bend. A
saved custom blank stores `{ copy, rocker }` the same way. `prepareBoardBlank` bends the copy the board carries,
never the catalogue's current lead. So a bend saved on 5'8" SB's old Natural redraws exactly as saved. Task 1
proves this with a unit test on the real shipped 5'8" SB record. No migration or old-spec repair is needed.

**One more decision (identity of a saved custom blank).**
- The key behind a saved custom blank's star, and behind the "never save the same blank twice" check, gains the
  copy's own rocker name. Without it, an old Natural bend and a new HG9 bend with the same note on 5'8" SB would
  count as one blank: the second save would be silently skipped, and on read-back one would be dropped.
- Keys of blanks bent on a Natural do not change, so every US Blanks custom blank and every old 5'8" SB Natural
  bend keeps its star.
- Cost: custom blanks bent on a named Arctic rocker since Phase 22 went live (2026-12-15) re-key. Their star
  shows off until tapped again. The saved blank itself stays in the list. The SUMMARY says so plainly.

Out of scope, by the brief or by these rulings:
- No catalogue regeneration. The table's rows and the generator's choice do not change; do NOT run
  `scripts/generate-shape3d-blanks.ts`.
- No database change.
- The GUIDE is untouched; 18-GUIDE-WORDS.md is held line for line. The Customize Rocker card's tag
  `Natural rocker` means "no bend ordered", which under the ruling is true of an unbent HG9 board. Its bent tag is
  the setting's own value, the bend. Its sentences speak of "the natural rocker" generically. None of it is wrong.
- CLAUDE.md has no sentence about "the Natural" that this changes. Its Rule 2 example `US Blanks 9'4"B -1/4"N18"`
  stays true.
- The .brd import's blank suggestion already bends each blank's entry 0 (the standard on these blanks); its
  words are left alone.
- The maker's-curve offer already offers the default entry (requirement 4). Task 1's tests keep it pinned.

Purpose: a shaper who orders an Arctic blank gets the rocker Arctic actually ships, bent the way they drew it, and
the sheet they hand Arctic names both.
Output: the table available to the app, the bend-base rule, the popup's words, the order-code line, the tests,
and 261218-gxm-SUMMARY.md.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@.planning/STATE.md
@.planning/quick/261218-fe8-arctic-foam-default-rockers-by-the-maker/261218-fe8-SUMMARY.md
@lib/blanks/shape3d/maker-defaults.ts
@lib/geometry/blank-rockers.ts
@lib/geometry/custom-rocker-text.ts
@components/rocker/customize-rocker-dialog.tsx

<interfaces>
Facts the executor needs, read at plan time (2026-12-18, premium-branding at 94b9599f):

- The generated catalogue's blanks whose entry 0 carries a rocker name are all Arctic Foam:
  - 5'8" SB HG9, alternates Lost Driver, MO6, Natural, TP
  - 6'0" SB MO6, alternates COLE66, HG9
  - 6'1" SBP MO6, no alternates
  - 6'4" SBM MO6, alternates Banzaii, MO7, R-64 Rocker, R3
  - 6'8" SBM MO6, alternates HG9, MO7, R68 Rocker, ROR-10
  - 7'0" SB HG9, alternate FBC
  - 7'4" SB HG9, alternate T1
  - 7'8" SB HG9, no alternates. It is NOT in the maker's table: HG9 is there by the closest-to-print rule (D-18).

  So every no-Natural blank with two or more rockers is in the table. This is why the existing browser test "a
  blank with no Natural file bends its first-listed rocker" lands on a table blank and its expected words
  change.
- `naturalEntryFor(copy, catalogue)` has one caller, `BlankPickerHost` in `components/rocker/blank-picker.tsx`.
  That memo returns undefined early for any copy with no rocker name. This is why a board on 5'8" SB's old
  Natural would today bend the old Natural; Task 1 removes that early return.
- `applyCustomRocker(spec, naturalCopy)` in design-store.tsx already swaps any copy onto `naturalCopy` and bends
  it in one undo step, the swap landing an HG9 copy (with its rocker name) as readily as a Natural one. No logic
  change there; its doc comment is stale.
- `blankDisplayLines(copy, spec)` in custom-rocker.ts reads: the note when the bend is non-empty, else
  `copy.rockerName ?? "Natural"`. Its readers: BLANK button (blank-picker.tsx), blank-card.tsx,
  rocker-datasheet.tsx, screen-tiles.ts, blank-card-text.ts pill words (vendor "" and name ""),
  customize-rocker-dialog.tsx header. Through `blankDisplayName`: order-form-words.ts `blankLineText`,
  rocker-top-view, rocker-viewer, blank-browse, blank-reasons, custom-rocker-text `blankViewName`.
- `blankStarIdentity(copy, spec)` today returns `[vendor, name]` for no bend, else
  `[vendor, blankDisplayName(copy, spec)]`. Its users: `savedBlankIdentity` in lib/saved-blanks-preference.ts
  (dedupe on save and on read — `parseSavedBlanks` DROPS a repeat), blank-browse.ts starred flag,
  blank-picker-dialog.tsx star toggle, and customize-rocker-dialog.tsx.
- Tests that pin today's naming and change here:
  - custom-rocker.test.ts "lets a custom note win over a plug's name — the line never carries both (D-10, UI E05)"
  - blank-rockers.test.ts "bends the Natural wherever it stands (D-10)"
  - the order form's every-blank width test in order-form-page-2.test.ts, whose comment says a bend is always on
    the Natural
  - e2e/blank-rockers.spec.ts "Customize Rocker on a blank with no Natural file bends its first-listed rocker and
    says so"
- Test fixtures already in blank-rockers.test.ts: BEFORE_58/AFTER_58 (vendor "Arctic Foam", name `5'8" SB`, so
  the real table applies to them) and BEFORE_60/AFTER_60 (Arctic Foam `6'0" SB`). `readShippedCatalog()` (from
  `@/lib/blanks/shipped-catalog`) gives the real records with the generated overlay.
- e2e helpers to reuse:
  - e2e/helpers/blank-picker.ts: `fileBackedRockers`, `openBlankPicker`, `rockerOption`, `cardButton`,
    `openCustomizeRocker`, `customizePlugNote`, `blankRockerLine`, `pickBlankNamed` (shows the "Search blanks"
    searchbox pattern)
  - e2e/blank-rockers.spec.ts: `ROCKERS`, `cardFor`, `cardsOnPage`, `escapeRegExp`
  - The spec's own rule: never type a catalogue name or figure; read them from the generated file or the page.
- Words that stay as they are (D-22, approved by the founder 2026-12-14): `resetRockerLabel(name)` gives
  `↺ HG9`, and `bentRockerUseLabel(name)` gives `Use the HG9`.
</interfaces>
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1 (tracer): on Arctic's 5'8" SB, Customize Rocker bends HG9 — the maker's table decides the bend base, end to end</name>
  <files>lib/geometry/maker-default-rockers.ts, lib/geometry/maker-default-rockers.test.ts, lib/blanks/shape3d/maker-defaults.ts, lib/geometry/blank-rockers.ts, lib/geometry/blank-rockers.test.ts, components/rocker/blank-picker.tsx, e2e/blank-rockers.spec.ts</files>
  <behavior>
    - makerStandardRocker("Arctic Foam", `5'8" SB`) is "HG9"; for `6'0" SB` it is "MO6"; for `8'0" SB`, `7'8" SB` and any US Blanks blank it is null
    - isMakerStandardRocker is true for an Arctic 5'8" SB copy named HG9 and false for the same blank named MO6, for its Natural (no rocker name), and for 7'8" SB on HG9
    - naturalEntryFor on AFTER_58 returns the HG9 entry for a board on HG9, on the Natural, and on Lost Driver
    - naturalEntryFor on a copy of AFTER_58 under an invented maker not in the table (or with an injected empty table) returns the Natural, wherever it stands
    - naturalEntryFor with a table naming a rocker the blank has no file of falls back to the Natural, else entry 0
    - On AFTER_60 the answer is MO6 both through the real table and with an empty table (D-22's first-listed rule) — the same rocker reached two ways
    - customizeSwapFor gives null for a 5'8" SB board on HG9; the HG9 entry for one on the Natural; the MO6 entry for a 6'0" SB board on COLE66; null for a Natural board on a blank outside the table; the Natural for a plug board on a blank outside the table; null for a blank the catalogue does not hold
    - Real shipped 5'8" SB, bend on its old Natural: a board blank { copy: that Natural entry, rocker: a nose bend of -1/4" from 18" } sent through JSON (as a saved board stores it) prepares exactly as before the trip — tip rockers and the prepared record identical
    - The same bend laid on the HG9 entry gives different tip rockers, which proves the bend rides on the copy the board carries, not on whichever rocker now leads
    - customizeSwapFor for that saved copy is the HG9 entry: Customize would offer HG9, and nothing moves until Apply
    - curveOfferFor on an old printed-stations 5'8" SB copy still offers HG9 (the existing test stays green)
  </behavior>
  <action>
**Per the founder's ruling of 2026-12-18 ("these new defaults act as the new natural for these blanks"; D-10 re-read as "bend the maker's natural", D-22 kept for blanks outside the table):**

1. **Create `lib/geometry/maker-default-rockers.ts`.**
   - Move `MAKER_DEFAULT_ROCKERS` into it verbatim: same seven Arctic Foam rows, same type, same one-line source
     comment (Arctic's word via the founder, 2026-12-18).
   - Add `makerStandardRocker(vendor: string, name: string, table = MAKER_DEFAULT_ROCKERS): string | null`, which
     returns the table's rocker name for that maker and blank, or null.
   - Add `isMakerStandardRocker(copy: Pick<BlankRecord, "vendor" | "name" | "rockerName">, table =
     MAKER_DEFAULT_ROCKERS): boolean`, true only when `copy.rockerName` is defined and equals
     `makerStandardRocker` for its maker and name.
   - Its only import is `import type { BlankRecord } from "./blank"` (Rule 1: pure, no React, browser or
     database).
   - The file's doc comment says, in plain English: this is the maker's own standard rocker. A newly picked blank
     opens on it, and Customize Rocker bends it. It lives in lib/geometry so the app and the catalogue generator
     read one object.

2. **In `lib/blanks/shape3d/maker-defaults.ts`,** replace the table's definition with an import from
   `@/lib/geometry/maker-default-rockers` plus a re-export of `MAKER_DEFAULT_ROCKERS`. Then
   `maker-defaults.test.ts`, `lib/blanks/shape3d-generated.test.ts` and `scripts/generate-shape3d-blanks.ts` keep
   their imports unchanged. `chooseMakerDefault`'s default `table` argument is the same object. Nothing about
   which rocker leads changes, so do NOT regenerate the catalogue and do NOT run the generator (it reads the
   makers' files).

3. **In `lib/geometry/blank-rockers.ts`:**
   - Give `naturalEntryFor` an optional third argument, `table = MAKER_DEFAULT_ROCKERS`. Its rule becomes:
     - First, the entry whose name equals `makerStandardRocker(record.vendor, record.name, table)` when the
       table names one and an entry carries that exact name.
     - Else the Natural (name null), wherever it stands.
     - Else entry 0 (D-22).
     - Still null when the catalogue does not hold the blank.
   - Rewrite its doc comment to that rule and cite the ruling.
   - Add an exported `customizeSwapFor(copy, catalogue, table?)`. It returns the entry Customize Rocker moves a
     board onto before bending (`naturalEntryFor`'s answer), or null when there is none or when its `rockerName`
     equals the copy's `rockerName`. Compare `undefined` with `undefined` as equal, so a Natural board on a
     Natural-led blank is null.
   - Update the file header's paragraph so it says Customize bends the maker's standard where the table names
     one.

4. **In `components/rocker/blank-picker.tsx` `BlankPickerHost`:**
   - The `naturalCopy` memo becomes `customizeSwapFor(copy, blanks)` (undefined when null, or when there is no
     copy or no catalogue). This removes the early return that skipped every copy with no rocker name, which is
     what kept a 5'8" SB Natural board bending the old Natural.
   - Update the import.
   - Rewrite the stale comment above the memo (one of the two the fe8 executor noted). In plain English: Customize
     Rocker bends the blank's natural rocker, which is the maker's standard where the maker has named one (HG9 on
     Arctic's 5'8" SB), else the Natural, else the first-listed rocker; nothing to swap when the board already
     sits on it.

5. **Unit tests.**
   - Write `lib/geometry/maker-default-rockers.test.ts` for the two lookups.
   - In `lib/geometry/blank-rockers.test.ts`, replace the "bends the Natural wherever it stands (D-10)" case with
     the `<behavior>` cases above, using the existing BEFORE_58/AFTER_58/AFTER_60 fixtures.
   - Make an off-table copy by spreading a fixture with an invented vendor such as "Test Foam".
   - Add a `customizeSwapFor` describe block.
   - Add the saved-bend proof on the real shipped 5'8" SB record:
     - Find it in `readShippedCatalog()` by vendor "Arctic Foam" and a Natural among its alternates. Do not type
       figures.
     - Get the Natural with `entryRecord` at the Natural's index from `rockerEntries`.
     - Build the spec with `normalizeSpec` at the Natural's length.
     - Compare with `prepareBoardBlank` and `orderedTipRockers` from `./custom-rocker`.
     - Name the test so a shaper can read it, e.g. "a bend saved on 5'8\" SB's old Natural redraws exactly as
       saved".

6. **Browser test.** Add one test to `e2e/blank-rockers.spec.ts`:
   "On Arctic's 5'8\" SB, Customize Rocker bends the maker's standard rocker".
   - Find the blank from `ROCKERS`: the one whose first entry is named and that has a Natural among its
     alternates. Use its vendor, name and first entry's name from the data, never typed.
   - Open Pick a Blank and fill the "Search blanks" searchbox with vendor and name. Pick its card on its default
     rocker.
   - Open Customize Rocker. Expect no plug note and a header ending ` · {standard}`. Cancel.
   - Reopen Pick a Blank, choose the `Natural` pill on that card and pick it. Expect the BLANK line `Natural`.
   - Open Customize Rocker. Expect the header to end ` · {standard}` (the popup opens on the standard).
   - Press `bentRockerUseLabel(standard)`. Expect the BLANK line to read the standard's name.
   - Don't assert the note's words here; Task 2 adds them.
  </action>
  <verify>
    <automated>npx vitest run lib/geometry/maker-default-rockers.test.ts lib/geometry/blank-rockers.test.ts lib/blanks/shape3d/maker-defaults.test.ts lib/blanks/shape3d-generated.test.ts && npx tsc --noEmit && PW_PORT=3142 npx playwright test e2e/blank-rockers.spec.ts --project=desktop -g "standard rocker"</automated>
  </verify>
  <done>
    - On 5'8" SB, a board on HG9 opens Customize Rocker on HG9 with nothing set aside.
    - A board on the old Natural opens Customize Rocker on HG9, and Use the HG9 puts it there.
    - The table is one object shared by the app and the generator.
    - `git diff --stat` shows `db/seed/blanks/shape3d-blanks.generated.json` untouched.
    - Committed (stage by name) as a plain-English commit, e.g. "Customize Rocker bends Arctic's standard rocker
      on the blanks Arctic named".
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: the popup's words — it names Arctic's standard rocker and what it sets aside, and never edits a saved blank across a swap</name>
  <files>lib/geometry/custom-rocker-text.ts, lib/geometry/custom-rocker-text.test.ts, components/rocker/customize-rocker-dialog.tsx, components/rocker/customize-rocker.tsx, components/design/design-store.tsx, e2e/blank-rockers.spec.ts</files>
  <behavior>
    - makerStandardSetAsideNote("HG9", "Arctic Foam", "Natural") is exactly `Bends HG9, Arctic Foam's standard rocker. Natural is set aside.`
    - setAsideNoteFor({ vendor: "Arctic Foam", name: `5'8" SB`, rockerName: "HG9" }, "Natural") gives the line above
    - setAsideNoteFor on Arctic 6'0" SB with rocker name MO6 and set-aside "COLE66" gives `Bends MO6, Arctic Foam's standard rocker. COLE66 is set aside.`
    - setAsideNoteFor with no rocker name (a Natural) gives exactly `Bends the Natural rocker. R-Fish is set aside.` (unchanged)
    - setAsideNoteFor on 7'8" SB named HG9 (outside the table) gives exactly `Bends the HG9. MO6 is set aside.` (the D-22 words, unchanged)
    - setAsideRockerText gives `Natural` for an unbent Natural copy, `COLE66` for an unbent COLE66 copy, and `Natural -1/4"N18"` for a Natural copy carrying that bend
    - plugSetAsideNote and bendSetAsideNote keep their existing outputs (existing tests stay green)
  </behavior>
  <action>
**Per the founder's ruling of 2026-12-18 (requirement 2 of the brief, D-10 re-read, D-22 kept):**

1. **In `lib/geometry/custom-rocker-text.ts`, add three exports.**
   - `makerStandardSetAsideNote(bent: string, maker: string, setAside: string)` returns
     `Bends {bent}, {maker}'s standard rocker. {setAside} is set aside.`
   - `setAsideNoteFor(bent: BlankIdentity, setAside: string)` is the one choice the popup makes:
     - no rocker name on the bent copy: `bendSetAsideNote(null, setAside)`
     - `isMakerStandardRocker(bent)`: `makerStandardSetAsideNote(bent.rockerName, bent.vendor, setAside)`
     - otherwise: `bendSetAsideNote(bent.rockerName, setAside)`
   - `setAsideRockerText(copy: BlankIdentity, spec?: BlankRockerSpec | null)` names what the board sits on now:
     `copy.rockerName ?? "Natural"`, followed by a space and `formatRockerNote(spec)` when that note is non-empty.
   - Keep `plugSetAsideNote`, `bendSetAsideNote`, `resetRockerLabel` and `bentRockerUseLabel` exactly as they
     are. Their words are the founder's approved D-22 words, and the reset link and footer keep them on the
     standard too (`↺ HG9`, `Use the HG9`).
   - Doc comments cite the ruling. Add the `<behavior>` cases to `custom-rocker-text.test.ts`.

2. **In `components/rocker/customize-rocker-dialog.tsx`:**
   - The set-aside text becomes `setAsideRockerText(blank.copy, blank.rocker)` when `plugNatural` is set.
     Today it is `blank.copy.rockerName`, which is undefined for a Natural board and so hid the note on a 5'8" SB
     Natural board.
   - The note line renders `setAsideNoteFor(copy, setAside)`, where `copy` is the bent copy.
   - Hide "Use and edit current blank" whenever `plugNatural` is set. Show it only when the board's own copy is
     the one being bent. Reason: that button would otherwise rewrite the shaper's saved blank onto a different
     rocker, and a saved blank must not change. Across a swap the only save is "Use and save as a new blank",
     which leaves the old saved blank as it was.
   - Rewrite the stale header doc paragraph (lines 38-46, the second comment the fe8 executor noted) and the
     inline comments that call `naturalCopy` "the catalogue's default entry" or "the Natural". Say instead: the
     blank's natural rocker, which is the maker's standard where the maker has named one; the board's rocker and
     its bend, if any, are set aside.

3. **Comments only:**
   - `components/rocker/customize-rocker.tsx`: the `CustomizeRockerSection` doc comment.
   - `components/design/design-store.tsx`: the `applyCustomRocker` interface doc comment near line 506. Say the
     swap may land a copy that carries the maker's standard rocker name (HG9), not only a Natural. No logic
     changes in either file.

4. **In `e2e/blank-rockers.spec.ts`:**
   - Extend Task 1's 5'8" SB test. On the Natural board, the plug note reads exactly
     `setAsideNoteFor({ vendor, name, rockerName: standard }, "Natural")`, with vendor and name from the data.
   - Update "Customize Rocker on a blank with no Natural file bends its first-listed rocker and says so". Its
     expected note becomes `setAsideNoteFor({ vendor, name, rockerName: first }, second)`.
   - In that test, when `makerStandardRocker(vendor, name)` equals `first`, also assert the note contains
     `standard rocker`. Every such blank in today's catalogue is one Arctic named.
   - Keep the test's other assertions; the reset link and footer words are unchanged.
   - Rename the test to say it bends the first-listed rocker, Arctic's standard where Arctic named one.
  </action>
  <verify>
    <automated>npx vitest run lib/geometry/custom-rocker-text.test.ts lib/geometry/blank-rockers.test.ts && npx tsc --noEmit && PW_PORT=3142 npx playwright test e2e/blank-rockers.spec.ts --project=desktop -g "Customize Rocker"</automated>
  </verify>
  <done>
    - On 5'8" SB the popup reads `Bends HG9, Arctic Foam's standard rocker. Natural is set aside.`
    - On 6'0" SB on COLE66 it reads `Bends MO6, Arctic Foam's standard rocker. COLE66 is set aside.`
    - A US Blanks plug board still reads `Bends the Natural rocker. R-Fish is set aside.`
    - Across a swap the footer offers no edit of the old saved blank.
    - Both stale comments are rewritten.
    - Committed by name with a plain-English message.
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: the order code names the rocker a bend is on, saved blanks stay apart, then the scoped gate and the summary</name>
  <files>lib/geometry/custom-rocker.ts, lib/geometry/custom-rocker.test.ts, lib/saved-blanks-preference.test.ts, components/rocker/customize-rocker-dialog.tsx, components/rocker/rocker-datasheet.tsx, components/print-sheets/order-form-page-2.test.ts, e2e/blank-rockers.spec.ts</files>
  <behavior>
    - rockerBaseWord({ vendor: "Arctic Foam", name: `5'8" SB`, rockerName: "HG9" }) is "HG9"; with no rocker name on that blank it is "Natural"; with no rocker name on a US Blanks blank it is null; with vendor "" and name "" and no rocker name (the pill's call) it is null
    - blankDisplayLines for Arctic 5'8" SB HG9 with a bend gives [`5'8" SB`, `HG9 {note}`]; for its Natural with the same bend [`5'8" SB`, `Natural {note}`]; for a US Blanks blank with the bend [name, note] exactly as before; with no bend every line is unchanged (`HG9`, `Natural`, `R-Fish`)
    - blankDisplayName(…, { vendor: true }) on the HG9 bend is `Arctic Foam 5'8" SB HG9 {note}`
    - blankStarIdentity with no bend is [vendor, name] for every copy (unchanged); with a bend on a copy with no rocker name it is [vendor, `{name} {note}`] — key for key what it was before, for US Blanks and for 5'8" SB's old Natural alike; with a bend on a copy named HG9 it is [vendor, `{name} HG9 {note}`]
    - Two saved blanks on 5'8" SB with the same note, one on the Natural and one on HG9, both read back from parseSavedBlanks (neither dropped), and withSavedBlank adds the second beside the first
    - The order form's Blank line for the HG9 bend is `Arctic Foam 5'8" SB HG9 {note} — centered`, and the founder's note `-1/4"N18" +1/8"T36" +1/8"T18"` prints whole (no ellipsis) on every blank's bend base and on each named-rocker blank's Natural
  </behavior>
  <action>
**Per the brief's requirement that the custom-rocker line and the order form print the maker's order code ("HG9 / MO6, then the bend"); this supersedes Phase 22's UI E05 rule that the line never carries both a rocker name and a note:**

1. **In `lib/geometry/custom-rocker.ts`:**
   - Add an exported `rockerBaseWord(copy: BlankIdentity): string | null`, the rocker a bend on this copy is
     ordered on:
     - `copy.rockerName` when there is one
     - else "Natural" when `makerStandardRocker(copy.vendor, copy.name)` is not null (on a blank whose maker named
       a standard rocker, the Natural is just one of its named rockers)
     - else null
   - Change `blankDisplayLines` so a non-empty note reads `{base} {note}` when `rockerBaseWord` is not null, else
     the note alone. The no-bend branch is unchanged.
   - Rewrite its doc comment: drop "the two never meet" and say why the base is named (the maker's order code).
   - Change `blankStarIdentity`:
     - no bend: `[vendor, name]`, unchanged
     - with a bend: `[vendor, "{name} {note}"]` when the copy has no rocker name, or
       `[vendor, "{name} {rockerName} {note}"]` when it has one
     - Deliberately do not use the table's "Natural" word here, so no saved blank bent on a Natural ever
       re-keys. Say so in its doc comment.
   - Replace the custom-rocker.test.ts case "lets a custom note win over a plug's name" with the `<behavior>`
     cases, and update "names a blank on two lines..." only where needed.
   - Add the parseSavedBlanks / withSavedBlank case to `lib/saved-blanks-preference.test.ts`.

2. **In `components/rocker/customize-rocker-dialog.tsx`'s header,** the bent branch draws
   `rockerBaseWord(copy)` and a space before the coloured note parts when it is not null. Example:
   `Arctic Foam 5'8" SB · HG9 -1/4"N18"`, the note keeping its red and blue. US Blanks headers are unchanged.

3. **In `components/rocker/rocker-datasheet.tsx`,** the custom footnote passes the blank's rocker line
   (`blankDisplayLines(blank.record, spec)[1]`) to `customRockerFootnote` in place of the bare note. It then reads
   "the blank as ordered (HG9 -1/4"N18")". On a US Blanks board the words are identical.

4. **In `components/print-sheets/order-form-page-2.test.ts`'s every-blank width test:**
   - Replace the "A bend is always on the Natural (D-10)" premise. Build the bases from every shipped record's
     bend base, using `naturalEntryFor(record, catalogue)` and its `blankDisplayName(..., { vendor: true })`
     prefix with `rockerBaseWord`.
   - Also include, on each blank whose maker named a standard, the Natural's line.
   - Keep the founder's note and the "no ellipsis" assertion.
   - Add one case asserting the exact HG9 bent Blank line through `blankLineText`.
   - If any blank would now print with an ellipsis, stop and report it rather than shortening the words. The
     names involved (HG9, MO6, Natural) are short, so none is expected.

5. **In `e2e/blank-rockers.spec.ts`,** extend the 5'8" SB test:
   - From the board on the standard, open Customize Rocker and move the "Nose rocker change" slider with
     ArrowRight until its value box changes.
   - Press "Use and save as a new blank".
   - Expect the BLANK line to start with `{standard} +` (a regexp built with `escapeRegExp`).

6. **Run the scoped gate from the main checkout** (`/Users/kontoes/Code/shaper`, branch premium-branding; never
   `cd` into a subfolder; use absolute paths):
   - `npm run lint`
   - `npx tsc --noEmit`
   - the touched unit tests, then `npm test`
   - `PW_PORT=3142 npx playwright test e2e/rocker-custom.spec.ts e2e/blank-picker.spec.ts e2e/blank-rockers.spec.ts e2e/rocker-blanks.spec.ts --project=desktop --project=iphone`
   - `npm run test:e2e:prod`

   Read each command's exit code in its own call. A load-timeout failure is rerun alone before it is called a
   real failure. Fix real failures inside this plan's files, or report them.

7. **Commit by name** (never `marketing/README.md`, `brand/inter/dtf-shirt/` or `marketing/email/`). End every
   commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Do not push.

8. **Write `.planning/quick/261218-gxm-maker-s-default-rocker-acts-as-the-blank/261218-gxm-SUMMARY.md`** in plain
   English for a shaper. It covers:
   - what Customize Rocker now bends on each of the seven blanks
   - the exact words of the note
   - the label decision (Natural kept, with the three reasons)
   - how a bend records its base, and the test that proves it
   - the order-code line before and after, with examples
   - the star cost: custom blanks bent on a named Arctic rocker since 2026-12-15 show their star off until
     re-tapped; nothing else re-keys
   - the GUIDE and CLAUDE.md check (no change, and why)
   - the words left for the founder to rule on: the footer still reads `Use the HG9`; say if he would rather
     `Use HG9`
   - the gate table with exit codes
   - production: a code-only change, so deploy as usual; nothing to migrate, nothing to seed, no catalogue
     regeneration
  </action>
  <verify>
    <automated>npx vitest run lib/geometry/custom-rocker.test.ts lib/saved-blanks-preference.test.ts components/print-sheets/order-form-page-2.test.ts lib/geometry/blank-browse.test.ts lib/geometry/screen-tiles.test.ts lib/geometry/blank-card-text.test.ts && npm run lint && npx tsc --noEmit && npm test && PW_PORT=3142 npx playwright test e2e/rocker-custom.spec.ts e2e/blank-picker.spec.ts e2e/blank-rockers.spec.ts e2e/rocker-blanks.spec.ts --project=desktop --project=iphone && npm run test:e2e:prod</automated>
  </verify>
  <done>
    - A bent board on 5'8" SB HG9 prints `Arctic Foam 5'8" SB HG9 -1/4"N18" — centered`.
    - An old Natural bend prints `... Natural -1/4"N18" ...`.
    - US Blanks lines are character for character unchanged.
    - Saved blanks on the Natural and on HG9 with the same note stay two blanks.
    - Every gate command exits 0.
    - The SUMMARY is written and committed with the code. Nothing is pushed.
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| catalogue rows → React text | Rocker names (HG9, MO6, Natural) come from the generator's allow-listed `rockerName` / plug names and reach the page as escaped React text, never as HTML |
| browser storage → saved blanks | A signed-out shaper's saved blanks are read back from localStorage through `parseSavedBlanks`' allow-list reader, which this plan only re-keys |
| maker's files → repository | The makers' Shape3D files under db/seed/blanks/3D_blank_files/ must never be read into, named in or committed with this work |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-gxm-01 | Information disclosure | commits, tests, SUMMARY | high | mitigate | No task opens, names or quotes a maker's file. No source filename and no Author/License/Comment tag text appears anywhere. The table moves verbatim (rocker names only), the generator is not run, and every e2e reads names from the committed generated JSON. |
| T-gxm-02 | Tampering | saved custom blanks (localStorage, account rows) | medium | mitigate | The identity change only adds the copy's own rocker name to the key. `parseSavedBlanks` keeps its allow-list reading. The new unit test proves two same-note blanks on different rockers both survive read-back. No stored row is rewritten. |
| T-gxm-03 | Tampering | a saved board's blank and bend | high | mitigate | The board's copy and bend are never rewritten on load; only an explicit Customize Rocker Apply swaps them, in one undo step. The JSON round-trip proof test pins that a saved Natural bend redraws exactly. "Use and edit current blank" is hidden across a swap, so a saved blank is never moved onto another rocker. |
| T-gxm-04 | Information disclosure | .env* files | medium | accept | No step reads, names or needs an environment file. `test:e2e:prod` builds locally and the executor never creates a `.env.production*` file. |
</threat_model>

<verification>
- Unit: `npx vitest run lib/geometry/maker-default-rockers.test.ts lib/geometry/blank-rockers.test.ts lib/geometry/custom-rocker-text.test.ts lib/geometry/custom-rocker.test.ts lib/saved-blanks-preference.test.ts components/print-sheets/order-form-page-2.test.ts lib/blanks` then `npm test`.
- Types and lint: `npx tsc --noEmit`, `npm run lint`. The 3 old warnings in two unrelated test files are acceptable; there must be no new ones.
- Browser: `PW_PORT=3142 npx playwright test e2e/rocker-custom.spec.ts e2e/blank-picker.spec.ts e2e/blank-rockers.spec.ts e2e/rocker-blanks.spec.ts --project=desktop --project=iphone`, then `npm run test:e2e:prod`.
- Catalogue untouched: `git -C /Users/kontoes/Code/shaper diff --stat 94b9599f -- db/seed/blanks/` shows no change.
</verification>

<success_criteria>
- On all seven Arctic blanks in the table, Customize Rocker bends HG9 or MO6, as the table says.
- On 5'8" SB a board on HG9 sets nothing aside, and a board on the old Natural is told
  `Bends HG9, Arctic Foam's standard rocker. Natural is set aside.`
- Every other blank behaves and reads exactly as before.
- The old Natural is still called Natural.
- A bent board's printed name carries its rocker before its bend (the maker's order code).
- No saved board or saved blank changes shape.
- The full scoped gate passes.
</success_criteria>

<output>
Create `.planning/quick/261218-gxm-maker-s-default-rocker-acts-as-the-blank/261218-gxm-SUMMARY.md` when done (Task 3, step 8).
</output>
