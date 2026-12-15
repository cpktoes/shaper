# Phase 22: High-Res Blanks from the Makers' Shape3D Files - Context

**Gathered:** 2026-12-14
**Status:** Ready for planning

<domain>
## Phase Boundary

The blank catalogue's rocker, deck and outline curves come from the makers' own Shape3D design files — US Blanks (82
files), Marko (31) and Arctic (97) now, Millennium when its files arrive — so ROCKER's blank, the blank seen from above,
Customize Rocker and the fit maths read the true curve along the whole length instead of straight runs between the
catalogue's printed stations every 6 or 12 inches. A maker's plug rockers become a rocker chooser on the blank. The
files themselves stay on the founder's machine: `db/seed/blanks/3D_blank_files/` is git-ignored, a script reads it and
writes one generated file the app ships, and nothing from inside a file but the curve's figures ever leaves it.

Out of scope: the payment work (v1.7 Turn on Pro follows this phase); any change to the Pick a Blank cards' catalogue
links; exporting or showing a maker's file in any form; Millennium's files (a later run of the same script, no new
decisions).

</domain>

<decisions>
## Implementation Decisions

### The founder's standing rulings (2026-12-14, before the discussion)
- **D-01:** The originals stay out of git: only a file the app generates from them is committed, with the script that
  rebuilds it. — **Reversibility:** one-way — the makers' files are theirs; once pushed to a public repository they
  cannot be unpublished.
- **D-02:** The 3D files are never shared: never served, never downloadable, never written into any export (.brd, STEP,
  DXF), never shown as a file. The generated file carries only the curve figures the catalogue needs — no file bytes,
  licence strings or names from inside the files. — **Reversibility:** one-way — same reason as D-01.
- **D-03:** The Pick a Blank cards' catalogue links keep going to each maker's own PDF or web page (quick 261114-vwo's
  `catalog_url`); nothing changes there.
- **D-04:** The two Arctic PDFs and any file whose name says OLD (`94_Gun OLDNAT`, `99_Gun OLDNAT`, `106_Gun OLDNAT`)
  are skipped. All three Marko 10'2 M files are protected Shape3D files with no readable curves and are skipped too
  (research 2026-12-14 found three, not one); that blank keeps its printed stations and the report says so.

### What the file's figures replace
- **D-05:** For a blank with a maker's file, the file's figures are what the app quotes everywhere: the DATASHEET's
  blank rows, the Pick a Blank card, the BLANK button, Customize Rocker's stations. The October 2026 hand corrections
  of the printed figures are superseded for those blanks. (His pick: "The file's figures everywhere".)
- **D-06:** The file's headline wins too: length, widest width, thickest point and the tip rockers come from the file's
  curves. **Litres are the file's own Volume figure** (Shape3D's, in decilitres, divided to litres — it matches the
  printed litres to a mean ratio of 0.998), not an estimate of the app's own: the app has no blank-litres formula and
  the best one tried is only within ±4%. The 17 older (version 8) files carry no Volume and keep the printed litres,
  flagged in D-14's report. (The founder, 2026-12-14, on the research's question.) **Length is the file's plan length**,
  even though US Blanks prints the developed length and file-backed US blanks read about 0.7" shorter; the report lists
  every blank that moves in or out of "long enough" (his pick: "Use the file's length").
- **D-07:** A file-backed blank lists stations every 6 inches for every maker — tail, 6, 12, 18 … to the centre and
  the same from the nose, as US Blanks print — whatever its maker printed. A blank without a file keeps exactly the
  stations its maker printed.
- **D-08:** A saved board keeps its blank by value (Phase 11), so nothing moves under it. When a shaper opens a board
  whose blank now has a file, ROCKER shows one quiet line under the blank card beside Customize Rocker — "This blank's
  maker's curve is now available" with a Use it button; the board changes only on that tap, and the line is gone once
  taken or when the blank is swapped. Never in the drawing. (His pick: "A one-line offer on ROCKER"; placement his
  pick of the recommended spot.)

### Plug rockers and variants
- **D-09:** One catalogue blank carries a rocker chooser: Natural plus the maker's plug rockers (MO6, HG9, R-Fish,
  TIF, Lost Driver, Retro 2021 …), each the maker's own curve under the maker's own name. **Natural is always listed
  first and is always the default.** (His words: "A, but always default to NAT first".) The catalogue stays the same
  size: Arctic's 34 blanks stay 34 cards. — **Reversibility:** costly — a board stores which rocker it carries; changing
  the model later means a migration of saved boards' blank copies.
- **D-10:** Customize Rocker always bends the Natural rocker, never a picked plug. A plug rocker is a finished choice;
  a bend starts from Natural. (His pick: "Always the Natural".)
- **D-11:** The chooser lives inside Pick a Blank, on the blank's card, so the plug is picked with the blank; ROCKER's
  blank card then shows the picked rocker's name. (His pick: "Inside Pick a Blank".)
- **D-12:** A picked plug rocker's name prints with the blank's name on the order form's blank line (`Arctic Foam 6'4"
  MF R-Fish`), on the BLANK button and on the DATASHEET's blank row. The Pick a Blank cards and the Shop keep the plain
  blank name. Natural prints nothing extra, as today.

### Unmatched blanks and files
- **D-13:** A maker's file with no blank in the catalogue becomes a new catalogue blank, named from the file. Research
  (2026-12-14) corrected the list: seven new blanks in all — three US Blanks (`7'3"AX`, `8'1"EAX`, `8'6"EAX`), one
  Arctic (`7'8" SB`) and three Marko (`9'0" Gun`, `12'0" Gun`, the wake-surf Thick); the five Marko SUP files match the
  existing MK-SUP-STD blanks and fix four of them that were unpickable for a missing thickness. A new blank's catalogue
  link points at the maker's store page for the model where one exists, else none; names and links are listed in the
  report for the founder's eye.
- **D-14:** The build writes a review report into the repo, like the October audit's, listing every station where the
  file and the printed catalogue disagree by more than a quarter inch, so the founder can raise it with the maker; the
  file still wins (D-05). Where one blank has two files (`64_SBM_MO7` and `64_SBM_MO7_1`; a dated `… 2022` beside an
  undated one), the newest by the date inside the file wins and the report says so.
- **D-15:** A blank with no file (19 US Blanks, mostly EPS and SUP; all of Millennium until its files arrive) keeps its
  printed stations and its card carries a small note, "From the printed catalogue", so a shaper knows the curve between
  stations is the app's. Nothing is sorted by it. (His pick over "alike" and "file-backed first".)

### What a shaper sees
- **D-16:** The blank seen from above (ROCKER's TOP VIEW tab and the corner drawing on a computer) draws the maker's
  real outline from the file, nose and tail included, with the board's outline laid on it. A blank with no file keeps
  today's parabola-from-the-tip drawing.
- **D-17:** No names from the files: nothing on screen says who designed a blank (the files' Author fields) or that a
  file exists. Only the curve's figures leave a file (D-02). **Exception, the founder 2026-12-14:** a plug rocker whose
  maker's model name carries a shaper's surname (three Arctic plugs) is listed under that name — it is the product's
  name as the maker sells it, like the blank's own name, not a credit read from inside the file.

### Research rulings (the founder, 2026-12-14, after 22-RESEARCH.md)
- **D-18:** For the 8 Arctic blanks that have plug files but no Natural file, the file whose rocker lies closest to the
  printed rocker stands first in the chooser as the default, under its own name; no entry called Natural on that blank.
  (His pick over keeping the printed stations as Natural.)
- **D-19:** US Blanks `10'6"AX`, whose file's outline is 9.4 cm narrower than its own header and the print, stays on its
  printed stations and is listed in the report (the research's recommendation, taken as Claude's discretion).
- **D-20:** A plug rocker is a whole record (its own bottom, deck and outline — they differ by up to about 2"), stored
  per variant, not a rocker patch on the Natural; Natural first in every chooser (D-09).
- **D-21:** The presets' move to the file-backed blanks (all four captured preset blanks have files, which re-pins the
  Board Rack's litres and the Phase 14/16 goldens) is its own plan at the end of the phase, after a look.

- **D-22 (the founder at 22-05's look, 2026-12-14, amended the same hour):** On a blank with no Natural file (the
  seven Arctic blanks whose first rocker is the plug closest to the print: 6'0" SB, 6'1" SBP, 6'4" SBM, 6'8" SBM,
  7'0" SB, 7'4" SB, 7'8" SB), his first answer was "Bend the printed-catalog rocker." The executor then showed that the
  printed figures of those blanks are not in the app at all — a maker's file replaces a blank's printed length, litres
  and stations, so "the printed rocker" would have to be carried through the generator, the seed and the maths first.
  Shown that, he ruled: **"Bend the first-listed plug, worded truthfully"** — Customize bends the blank's default file
  entry and the note names what is bent and what is set aside (`Bends the R-64 Rocker. MO6 is set aside.`; on the
  default plug itself no note, the header names the plug). For the 7'8" SB, a new blank with one HG9 file and no
  printed row: "Bend its one file, and say so." Carrying the printed figures stays a later task (22-05's SUMMARY,
  "Found, not changed").
- **D-23 (same look):** The screens pass as pictured — the rocker buttons on the cards, the printed-catalog note, the
  offer line with USE IT, Customize on a plug opening on Natural, the BLANK button and the order form line. ("Looks right,
  build on.") A file-backed card draws a dot at every six-inch station (about twenty, where a printed card draws five);
  he saw it and did not object.
- **D-24 (same look):** The three plug names that carry a shaper's surname (Doyle Rocker, Yater, Marty05) are shown as
  the maker names them ("Show them"); the seven new blanks ship with no store link for now, to be added in a quick
  task when he has them ("Leave the links off for now"); the Arctic 8'0" SB file with no rocker name stays held.
- **D-25 (the founder at 22-06's look, 2026-12-15):** The Shortboard preset moves from the US Blanks 6'3"RP to the
  US Blanks 6'4"MB from its file ("Move it to the 6'4"MB") — the file's 6'3"RP is 75 1/2" long, 1/2" short of the
  2" spare length a 6'2" board asks for, so a fresh Shortboard opened with ROCKER's doesn't-fit warning. The
  6'4"MB is the app's nearest fitting US Blanks blank: 76 1/8", centred, 29.44 L.
- **D-26 (same look):** The Longboard preset sits 1/4" toward the nose on the file's 9'4"B ("Keep it 1/4" toward
  the nose") — centred, the blank is about 1/4" too narrow at the tail; where the app's own fit search lands it fits
  and reads 73.63 L. A captured preset value changed on his word.
- **D-27 (same look):** The presets' litres pass as tabled ("Passes, build on"): Fish 34.64 → 34.80 L, Mid-length
  49.40 → 49.82 L, Longboard 72.32 → 73.63 L; the ROCKER desktop baseline's only change is the blank count line.
  Every preset's blank must pass ROCKER's spare-length and centre checks, held by a test, so a preset can never again
  open with a doesn't-fit warning unnoticed.
- **D-28 (the founder after go-live, 2026-12-15):** COLE66, the plug Arctic's 6'0" SB leads with, is shown as the maker
  names it ("Show it as named"), like the three surname plug names under D-24 — a product name, not a credit.

### Claude's Discretion
- How the generated file is shaped and where it lives (beside the CSVs under `db/seed/blanks/`, a sibling of
  `preset-blanks.generated.json`), how many points per curve it stores (sampled stations at a fine step or the curve's
  own control points), and how the `blanks` table and a board's by-value blank copy carry the curve (a nullable column
  or a richer `stations` shape — an additive migration, production first per CLAUDE.md).
- Decoding Shape3D 8 and 9 (`.s3dx` / `.s3d`, XML, ISO-8859-1): `Otl`, `StrBot`, `StrDeck` as `Bezier3d` of degree 3
  with `Control_points` and `Tangents_1/2/m`; the two files with a stray byte on their comment line (US Blanks
  `10'0 BG`, Arctic `88_Gun NAT`); the two Marko 10'2 files with a `BoardInfo` block; Shape3D's own `Volume` unit.
- Matching a file to a catalogue blank by name (`USB 6'2 A` / `6'2 A Natural.s3dx` / `6'2"A`; Arctic `64_SBF_MO6`
  / `6'4" SBF`), with the report (D-14) listing every match, every new blank (D-13) and every skip (D-04).
- The sampling of the drawings and the fit maths from the curve, and the metric readings (CLAUDE.md Rule 2: dims in cm
  to one decimal, marks in whole mm — a station's rocker is a mark, a blank's length a dim).
- The exact words of the offer line (D-08), the printed-only note (D-15) and the chooser's labels (D-09) — drafted by
  the planner, shown to the founder in pictures before the build, as every phase has.

### Folded Todos
- **High-res blank curves from the makers' own Shape3D files** (`.planning/todos/pending/2026-12-14-high-res-blanks-from-the-makers-shape3d-files.md`):
  the whole of this phase — the inventory (208 files, 206 readable), the folder, D-01–D-04. Move it to completed when
  the phase closes.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The ask and the rulings
- `.planning/todos/pending/2026-12-14-high-res-blanks-from-the-makers-shape3d-files.md` — the founder's words, the
  file inventory, D-01–D-04.
- `.planning/ROADMAP.md` §Phase 22 — the goal sentence.

### The catalogue as it stands
- `lib/geometry/blank.ts` — `BlankRecord`, `BlankStation` (a null cell is not a station), `BoardBlank` (a board keeps
  its blank by value).
- `lib/blanks/catalog.ts`, `lib/blanks/csv.ts`, `lib/blanks/seed-files.ts` — the CSV reading, the one units
  boundary, the four files in order.
- `db/seed/blanks/*.csv` and `db/seed/blanks/review-decisions/README.md` — the printed catalogues and how the October
  audit recorded its decisions (the model for D-14's report).
- `scripts/seed-blanks.ts`, `scripts/generate-preset-blanks.ts`, `lib/blanks/preset-blanks.generated.json` — the
  seed, the preset picks and the one generated file that exists today.
- `lib/db/schema.ts` §`blanks`, §`userBlanks` — the table (stations as JSON, unique on vendor + name) and a saved
  custom blank (the base blank by value plus the rocker as ordered).
- `lib/geometry/blank-fit.ts` (`prepareBlank`, the pchip curves, the fit), `lib/geometry/blank-top-view.ts` (the
  parabola nose D-16 replaces), `lib/geometry/custom-rocker.ts` (`BlankRockerSpec`, `formatRockerNote` — the one
  place inches are shown to a Metric shaper), `lib/geometry/brd-blank-suggest.ts` (the .brd fit's blank suggestion).
- `components/rocker/blank-picker-dialog.tsx`, `blank-card.tsx`, `customize-rocker.tsx`, `board-on-blank.tsx` — Pick
  a Blank, the card, Customize Rocker, the ROCKER viewer.
- `.planning/quick/261016-mkb-*/` (custom rocker) and `.planning/quick/261015-ve9-*/` (Pick a Blank) — their
  SUMMARY files for the rulings those screens already carry.
- `.claude/skills/sketch-findings-shaper/` — the drawing grammar and the blank top view's round nose (sketch 012).

### The files (read on the founder's machine only, never committed)
- `db/seed/blanks/3D_blank_files/{USblanks,Marko,Arctic}/*.s3dx|*.s3d` — git-ignored; Shape3D 8 and 9 XML.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lib/blanks/catalog.ts` + `csv.ts`: the strict CSV reader and the one inch→mm boundary; the generated file's reader
  should sit beside them with the same strictness and the same single conversion.
- `lib/geometry/blank-fit.ts` `prepareBlank`: builds pchip curves from stations; a file-backed blank can feed it a
  dense station list, so every reader of `PreparedBlank` (the viewer, the fit, Customize Rocker, the top view, the
  .brd suggestion) follows without change — the cheapest route to D-05/D-07.
- `scripts/generate-preset-blanks.ts` and `preset-blanks.generated.json`: the pattern for a committed generated file
  with a "never hand-edit" note.
- `db/seed/blanks/review-decisions/` + `scripts/apply-blank-decisions.ts`: the October audit's review-file pattern
  for D-14's report.
- `lib/geometry/custom-rocker.ts` `BlankRockerSpec` and `user_blanks`: a saved blank already carries "a rocker as
  ordered" by value — the plug chooser (D-09) is a sibling notion, stored on the board's blank copy.

### Established Patterns
- Every length in mm with branded types; conversions only in `lib/geometry/units.ts` (Rule 2). Shape3D files are in
  centimetres — one conversion, at the reading boundary, like the CSVs' inches.
- A board keeps its blank by value; a catalogue change never moves a saved board (Phase 11 D-01) — D-08's offer line
  is the only path by which an older board takes the new curve.
- Additive migrations go to production BEFORE the deploy; the founder types `npm run db:migrate:prod` himself.
- Golden fixtures never hand-transcribed: `lib/geometry/__fixtures__/` — a file-backed blank's expected figures come
  from a script run over the files, with the fixture committed (the files are not).
- Playwright's stand-in catalogue (the seed CSVs when signed out) must keep working with no Shape3D file on the
  machine: the generated file is what tests read.

### Integration Points
- `db/seed/blanks/` → a new generated file beside the CSVs → `seed-files.ts` → `scripts/seed-blanks.ts` → the
  `blanks` table (additive) → `lib/db/blanks.ts` → Pick a Blank, ROCKER, the DATASHEET, the order form's blank line,
  the .brd suggestion, the preset generator.
- `components/rocker/blank-picker-dialog.tsx` → the chooser on the card (D-11); `blank-card.tsx` → the printed-only
  note (D-15) and the picked rocker's name (D-12); `customize-rocker.tsx` → the offer line (D-08) sits beside it.
- `components/print-sheets/` order form → the blank line with the plug's name (D-12).

</code_context>
