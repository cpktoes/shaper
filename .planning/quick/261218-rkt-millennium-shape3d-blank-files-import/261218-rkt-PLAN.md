---
phase: quick-261218-rkt
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - lib/blanks/shape3d/match-millennium.ts
  - lib/blanks/shape3d/match-millennium.test.ts
  - scripts/generate-shape3d-blanks.ts
  - lib/blanks/shape3d/review-report.ts
  - lib/blanks/shape3d/review-report.test.ts
  - db/seed/blanks/shape3d-blanks.generated.json
  - db/seed/blanks/shape3d-review.md
  - lib/blanks/__fixtures__/shape3d-oracle.json
  - lib/blanks/__fixtures__/shape3d-thinning-oracle.json
  - lib/blanks/shape3d-generated.test.ts
  - lib/blanks/shipped-catalog.test.ts
  - lib/geometry/tip-below-center.test.ts
  - e2e/tip-below-center.spec.ts
  - e2e/desktop-baseline.spec.ts-snapshots/rocker-desktop-desktop-darwin.png
autonomous: false
requirements:
  - RKT-01-founder-answers-before-the-run
  - RKT-02-millennium-name-rule-and-newest-revision
  - RKT-03-generator-reads-millennium-others-byte-identical
  - RKT-04-review-report-millennium-and-litres-moves
  - RKT-05-pins-moved-with-reasons
  - RKT-06-browser-tests-on-the-stand-in
  - RKT-07-scoped-gate-and-founder-summary

estimate:
  tokens: 120000
  raw_tokens: 120000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "A shaper who picks any Millennium Foam blank that has a maker's file (58 of 61 with the recommended answers) sees Millennium's own curve, per D-05/D-06/D-07: the card's length is the file's flat length (Millennium's printed Tip To Tip), the litres are the file's own Volume (printed litres for the 8 older files with none), a station every 6 inches with no dash, no 'From the printed catalog' note, and the real outline in the blank seen from above (D-16)"
    - "Millennium Foam 6'1\"B and 11'9\"P (no file yet) and 9'5\"P (held, as US Blanks 10'6\"AX is under D-19) read exactly their printed stations and carry the 'From the printed catalog' note (D-15)"
    - "No Millennium card has a rocker chooser and no Millennium blank carries a rocker name: each blank has exactly one file, it is the blank's Natural, and nothing extra prints on the BLANK button, DATASHEET or order form (D-09, D-12)"
    - "Every US Blanks, Arctic Foam and Marko Foam blank is figure-for-figure unchanged: with the Millennium entries taken out, the generated file and both oracle fixtures are byte-for-byte what was committed before"
    - "The review report names Millennium's matches, the held 9'5\"P, the 8 printed-litres-kept blanks, its length moves, every quarter-inch disagreement and a new Litres moves section, and asks Millennium for 6'1\"B and 11'9\"P, a corrected 9'5\"P and 8 re-saved older files. It names no file and no designer (D-02, D-14, D-17)"
    - "A later run over a folder that has gained Millennium files picks them up by name with no code change (6'1\"B and 11'9\"P key already). If a newer revision of a blank's file arrives, it wins and the older one is listed as skipped (D-14). A file ending the rule does not know stops the generator loudly"
    - "Every browser test still passes with no maker's file on the machine. The tip-below-centre test stands on a blank whose line comes from the shipped catalogue"
  artifacts:
    - path: lib/blanks/shape3d/match-millennium.ts
      provides: "millenniumKey (a file name's catalogue code to the catalogue name, plus its revision), millenniumRevisionRank, keepNewestRevisions. Pure, no fs/DB/React"
    - path: lib/blanks/shape3d/match-millennium.test.ts
      provides: "every Millennium catalogue code keys to its own name; the revision markers; newest wins; unknown endings throw"
    - path: scripts/generate-shape3d-blanks.ts
      provides: "Millennium Foam as the fourth maker, the held 9'5\"P, newest-revision rule, Millennium in the totals line, Litres moves rows"
    - path: db/seed/blanks/shape3d-blanks.generated.json
      provides: "the overlay with Millennium's file-backed blanks inserted between Marko Foam and US Blanks; nothing else changed"
    - path: db/seed/blanks/shape3d-review.md
      provides: "the regenerated review report"
  key_links:
    - from: scripts/generate-shape3d-blanks.ts MAKERS
      to: lib/blanks/shape3d/match-millennium.ts millenniumKey
      via: "a fourth MAKERS row, folder Millennium, vendor Millennium Foam, rockerName always null"
    - from: scripts/generate-shape3d-blanks.ts group loop
      to: lib/blanks/shape3d/match-millennium.ts keepNewestRevisions
      via: "runs on every group; a no-op wherever no variant carries a revision (all US Blanks, Arctic, Marko groups)"
    - from: db/seed/blanks/shape3d-blanks.generated.json
      to: lib/blanks/shipped-catalog.ts readShippedCatalog (UNCHANGED)
      via: "the overlay reader lays each Millennium entry over its CSV row; readSeedCatalog stays untouched"
---

## Ask the founder first (the executor STOPS at Task 1 until these are answered)

Everything below was measured at plan time from Millennium's 59 files, by scripts run over the files themselves.
Blanks are named the way the catalogue names them. No file name appears here.

**Catalogue blanks with no file (the founder's word, 2026-12-18): they stay on their printed stations.**
- Millennium Foam **6'1"B**: catalogue page 21, printed 74" long, 51.77 L.
- Millennium Foam **11'9"P**: catalogue page 73, printed 142 1/2" long, 202.24 L.

Nothing breaks for a blank with no file. The generator reads only the files that are present. A blank with no file
keeps its CSV record exactly, gets the "From the printed catalog" note, and gets an "ask Millennium for the design
file" row in the review report. The name rule already turns these two blanks' catalogue codes into their names, so
when their files arrive, the next run picks them up with no code change. A test proves it.

**Q1 (blocking): hold the 9'5"P on its printed stations?** Its file's outline is 1 7/8" (4.75 cm) narrower than the
width the same file states for itself (24 5/8" stated, 22 3/4" drawn), and 2" narrower than the print at the centre.
That is exactly the US Blanks 10'6"AX case, which the founder held under D-19. It is the only Millennium file that
disagrees with itself. **Recommended: hold it.** "Ship it" cannot be built as-is: the app would show a blank 2"
narrower than both its own file and the print, and the oracle test (1.6 mm on width) fails. That answer means STOP
and ask which width is right.
Answer: HOLD the 9'5"P on its printed stations (the founder, 2026-12-18).

**Q2 (blocking): ship the files that read very differently from the 2024 printed catalogue (D-05: the file wins,
and every disagreement goes in the report for Millennium), or hold any of them on their printed stations?**

| Blank | What reads differently |
|---|---|
| 6'11"F | A 2026 revision. 83 1/16" long against a printed 81 1/8" tip to tip. 1/4" to 9/16" thicker all along. 83.9 L against 70.7 L (+19%). |
| 6'11"P | 1 3/8" wider at the centre (25 1/8" against 23 3/4"). 1 1/16" more nose rocker. 83.7 L against 69.7 L (+20%). Same rocker and thickness as the 6'11"F's 2026 file; only the tail outline differs. It looks like the 2026 6'11" with another tail, not the printed 6'11"P. |
| 8'5"B | Rocker much flatter: tail 1 1/2" against 2 15/16" printed, nose 5 1/8" against 6 1/8". Not a tipped file: rocking it does not close the gap. |
| 6'11"M | 1/2" more tail rocker and 1 1/8" more nose rocker than printed. Its Thick sister, 6'11"MT, matches the print. |
| 6'2"F | 1 7/16" to 2 5/8" wider than printed at 12" and 24" from each tip (printed 16 7/16" at T12, file 19"). |
| 6'4"CT | A 2026 revision. 1 7/16" to 1 9/16" wider at 12" and 24" from the tail, 15/16" wider at the centre. 52.6 L against 48.2 L. |
| 6'3"DG | 15% more litres (49.6 against 43.2 L), 5/16" to 1/2" thicker. The one tipped file (0.46°): rocked level, its rocker sits within 3/32" of the print. |
| 8'8"DG | 14% more litres (85.7 against 74.9 L), though 1/4" thinner at the centre. |
| 6'0"DE | A 2026 revision. 11% more litres; 9/16" less nose rocker. |
| 8'10"MT | A 2026 revision. 5/8" more tail rocker, 7/16" more nose rocker. |
| 6'4"P | The file is 1 1/2" longer than printed tip to tip (76" against 74 1/2"). |
| 6'2"DT | The file is 1" shorter than printed tip to tip (72 11/16" against 73 3/4"). |

**Recommended: ship them all** (D-05). Eight of the twelve are Millennium's own later revisions, so the 2024 print
is the older description. Every station over 1/4" goes in the report to raise with Millennium. To hold any of them,
name it, and it joins the 9'5"P on its printed stations.
Answer: SHIP ALL 12 under D-05 and list every disagreement in the review report (the founder, 2026-12-18). No Q2 holds.

**Q3 (blocking): Millennium's litres. Use the file's own volume (D-06), or keep the printed litres for Millennium?**
The 51 files that state a volume read a median 3.4% above the printed litres (US Blanks read 0.2% below). 16 of the
blanks shipping read more than 5% above, up to the 6'11"F/P's +19% and +20%. Even a file whose curve matches the
print closely (10'2"P: rocker within 1/32", widths within 1/16") reads 7.6% more, which suggests the catalogue
worked its litres out differently.
**Recommended: the file's volume (D-06).** The litres then belong to the very curve the app draws, and a new "Litres
moves" section in the report lists every blank of any maker over 5% (US Blanks 4, Arctic 1, Millennium 16).
"Printed litres for Millennium" is a one-line maker rule: the executor sets it only on that answer.
Answer: USE THE FILE'S OWN VOLUME (D-06); no Millennium-only printed-litres rule (the founder, 2026-12-18).

**For the founder's information (not blocking; the executor proceeds on these):**
- **What the file name endings mean.** "2026" is Millennium's revision dated 1 Jan 2026; the files say so
  themselves. "(RV)" and "(RV1)" are earlier revisions, from files saved in 2016–2020. "(DE)" is on one file only,
  the 5'2"WS, and its meaning is not in the file. That file matches the printed 5'2"WS closely (same length, rocker
  within 1/32"), so it ships as that blank. Every blank has exactly one file, so none of these endings is a plug
  rocker. Nothing of an ending is ever shown, and no Millennium blank gets a rocker chooser.
- **When Millennium sends another file for a blank that already has one**, the newer revision wins (the Phase 22
  rule, D-14): a year beats an (RV) ending, (RV1) beats (RV), and (RV) beats a plain name. The older file is listed
  under Skipped. Two files that cannot be ranked against each other are held for the founder, as today.
- **Length.** Millennium prints its length measured along the bottom; Shape3D's own developed length matches it to
  a median of 0.001". Its "Tip To Tip" is measured flat, and the file's flat length matches it to a median of
  0.000". The app quotes the file's flat length (D-06, as for US Blanks), so Millennium cards read a median 3/4"
  shorter. 54 of the 56 blanks that move no longer fit a board exactly 2" shorter than their printed length. On the
  default 6'0" board, 6'0"DE and 6'1"DG leave the list. Stations read better measured flat from each tip than along
  the bottom (121 width disagreements against 137), so the app's station rule needs no change for Millennium.
- **Tipped files.** Only the 6'3"DG is tipped (0.46°). The app re-tips no maker's file today (that proposal of
  2026-12-16 still waits for his word), so it ships as drawn and is listed in the report.
- **Download size.** Pick a Blank's catalogue grows from 215 KB to about 270 KB compressed. That passes Phase 22's
  "about 250 KB" line, which made splitting it a planner's call. The call is: no split now. The extra 55 KB is under
  half a second even on a slow phone connection, and Vercel caches it for an hour. Splitting would change how Pick a
  Blank loads and would need its own look.

<objective>
Millennium Foam's own Shape3D design files join the blank catalogue as the fourth maker, through the same Phase 22
pipeline that reads US Blanks, Arctic Foam and Marko Foam. With the recommended answers, 58 of Millennium's 61 blanks
gain the maker's own curve: 59 files, less the held 9'5"P. 6'1"B and 11'9"P have no file yet, and the 9'5"P is held.

What a shaper sees: a Millennium blank in Pick a Blank and on ROCKER now quotes Millennium's own length (tip to
tip), litres and a station every six inches, draws its real outline from above, and loses the "From the printed
catalog" note. No other maker's blank moves by a single figure.

Purpose: Millennium's blanks stop being drawn as straight runs between seven printed stations; the curve a shaper
fits a board into is the maker's own (Phase 22 D-05).
Output: a tested Millennium name rule; the generator extended; the regenerated overlay, oracle fixtures and review
report; moved test pins, each with its reason; the scoped gate; and a SUMMARY in plain English with the founder's
production steps.

Locked rulings honoured (Phase 22, 22-CONTEXT.md): D-01/D-02 (files never leave the folder), D-04 (OLD files
skipped; none here), D-05 (the file's figures everywhere), D-06 (the file's plan length and Volume ÷ 10, printed
litres for files without one), D-07 (six-inch stations), D-09/D-12 (Natural first, nothing extra printed), D-13 (a
file with no catalogue blank stops the run; none here), D-14 (report; newest duplicate wins), D-15 (printed-only
note), D-16 (real outline), D-17 (no names from files), D-19 (a file that contradicts itself is held), D-21 (the
presets do not move). The maker-default table (quick 261218-fe8/gxm) gets no Millennium row: Millennium has named
no standard rocker.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@/Users/kontoes/Code/shaper/CLAUDE.md
@/Users/kontoes/Code/shaper/.planning/STATE.md
@/Users/kontoes/Code/shaper/.planning/milestones/v1.6-phases/22-high-res-blanks-from-the-makers-shape3d-files/22-CONTEXT.md
@/Users/kontoes/Code/shaper/.planning/milestones/v1.6-phases/22-high-res-blanks-from-the-makers-shape3d-files/22-02-SUMMARY.md
@/Users/kontoes/Code/shaper/scripts/generate-shape3d-blanks.ts
@/Users/kontoes/Code/shaper/lib/blanks/shape3d/match-arctic.ts
@/Users/kontoes/Code/shaper/lib/blanks/shape3d/review-report.ts
@/Users/kontoes/Code/shaper/lib/blanks/shape3d-generated.test.ts

<hard_rules>
These are the founder's and the project's rules for this task. Break none of them.

1. MAKER FILES (D-01, D-02): never commit, copy, move, print, list or name any file under
   db/seed/blanks/3D_blank_files/. Never `ls`, `cat`, `head` or open anything in that folder; only the generator
   reads it. No source file name, and no text from any text tag inside a file, may appear in the repo, the review
   report, a commit message or the SUMMARY. The text tags include Author, License, Comment, Name, and also User and
   Variation, which Millennium's files carry. Test data in match-millennium.test.ts is BUILT from the catalogue's
   own codes (the CSV's catalog_slug column, e.g. a code plus an ending). It is never a copied list of the
   folder. If the generator throws, its message may carry a file name: never paste that message anywhere; describe
   it in your own words.
2. NO `cd`: run every command from the repository root /Users/kontoes/Code/shaper (the shell's default), with
   absolute paths, and use `git -C /Users/kontoes/Code/shaper`.
3. MAIN CHECKOUT ONLY, branch millennium-blanks, never a worktree: the git-ignored maker files exist only here.
   Do not push.
4. STAGING: stage files by name only. Unrelated uncommitted work sits in the tree (marketing/README.md,
   brand/inter/dtf-shirt/, marketing/email/): never stage, restore, stash or touch it. Never `git add -A`,
   `git add .` or `git commit -a`. Before every commit, `git -C /Users/kontoes/Code/shaper status --porcelain | grep -c 3D_blank_files`
   must print 0.
5. COMMITS: write messages with `git commit -F <scratchpad file>`, in plain English for a shaper, each ending with
   `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
6. PRODUCTION AND DATABASE: run no migration and no seed, development or production. No new migration is
   needed: the `blanks` table's curves, rocker_name and rockers columns exist (migration 0020, live). Never read,
   open, list or name any `.env*` file. The production seed is the founder's, written in the SUMMARY.
7. UNTOUCHABLE READERS: `readSeedCatalog` (lib/blanks/seed-files.ts) and `readShippedCatalog`
   (lib/blanks/shipped-catalog.ts) do not change. The CSV pins (223 / 219 pickable / 61 Millennium) and about 30
   golden users depend on the first. Millennium reaches the app only through the generated overlay.
   lib/db/, lib/geometry/blank-fit.ts and every component stay untouched.
8. RULE 1 (CLAUDE.md): match-millennium.ts is pure (no fs, DB, React or browser import) and fully unit-tested.
9. NO HAND EDITS of db/seed/blanks/shape3d-blanks.generated.json, db/seed/blanks/shape3d-review.md or
   lib/blanks/__fixtures__/shape3d-*.json: only the generator writes them. Scratch scripts (the byte-identity
   check) live in your session scratchpad, never in the repo and never under .planning.
10. ONE GENERATED ARTEFACT: the generated JSON stays the only generated catalogue file (beside the report and the
    two fixtures the generator already writes). No second generated file, and no list of the folder's files.
</hard_rules>

<interfaces>
What exists today. Read it; do not re-derive it.

scripts/generate-shape3d-blanks.ts
- `interface Keyed { name; rockerName: string | null; bare: boolean }`. `interface Maker { vendor; folder;
  key(fileName): Keyed | null; protectedBlank(fileName): string | null }`. `MAKERS` has three rows (US Blanks /
  USblanks, Arctic Foam / Arctic, Marko Foam / Marko).
- `HELD_BLANKS: { vendor; name; reason }[]` holds US Blanks 10'6"AX (D-19).
- `variantOf(scan, keyed, file, printedLitres)`: `volumeLitres` = file Volume ÷ 10, else `printedLitres`.
- The group loop (~line 353) ranks Natural-named first, drops identical curves (Duplicates), holds a second entry
  of the same rockerName for a name, runs `chooseMakerDefault`, and writes `blanks`, report rows, length moves (D-06)
  and quarter-inch disagreements (`stationOnFileMm`: T from the tail, N from the nose, C at the length's fraction).
- The totals line (~line 553) hard-codes `(US n / Arctic n / Marko n)`. The asks loop (~line 570) writes "no files
  from this maker have been received yet" for every catalogue blank of a maker NOT in MAKERS. That is all 61
  Millennium blanks today.
- The thinning oracle takes each maker's first, last and longest Natural blank. Millennium adds three:
  10'2"P, 9'9"Y and 12'2"P.
- `main()` runs on import. Never import the script from a test or a scratch file.

lib/blanks/shape3d/scan.ts: `isDesignFileName`, `isOldFileName`, `scanShape3d` (numbers only leave it; the
TEXT_TAG_BLOCK cut and the numeric-only header reads mean Millennium's User and Variation tags are never read; leave
scan.ts unchanged).

Millennium facts measured at plan time (all 59 files):
- 59 design files plus the folder's own hidden index file. 0 OLD, 0 protected, 0 unreadable. 49 Shape3D 9, 10
  Shape3D 8. 8 have no Volume: 6'10"M, 6'1"DG, 7'3"DG, 7'5"HS, 8'4"CB, 9'4"M, 9'5" and 9'9"Y.
- A file's name is the catalogue's code (the CSV's catalog_slug: `65DE`, `710DG`, `83`, `122P`), optionally a
  space and one ending: `(RV)`, `(RV1)`, `(DE)` or the year `2026`. Each code appears once, so no blank has two
  files. The code turns into the catalogue name as digits then letters. Two digits are feet and inches. Three
  digits starting with 1 are two digits of feet and one of inches (`102` → 10'2", `113` → 11'3", `122` → 12'2").
  Any other three digits are one digit of feet and two of inches (`510` → 5'10", `711` → 7'11"). The letters follow
  the inch mark with no space, as `5'10"F`; no letters gives `8'3"`. All 59 files and all 61 catalogue codes
  (6'1"B `61B` and 11'9"P `119P` included) key correctly by this rule.
</interfaces>
</context>

<tasks>

<task type="checkpoint:decision" gate="blocking">
  <name>Task 1: Read the founder's answers to Q1–Q3 before anything is built</name>
  <decision>Q1 (hold 9'5"P), Q2 (ship or hold the blanks that read very differently), Q3 (Millennium litres: the
  file's volume or the print). These are in the "Ask the founder first" section above.</decision>
  <context>The executor never decides these (the founder's instruction for this task). Each answer changes what
  ships: Q1 and Q2 change HELD_BLANKS, and Q3 decides whether a Millennium-only printed-litres rule exists. The
  orchestrator may have written the answers into the "Answer:" lines before spawning you. If all three are filled,
  record them in the SUMMARY's first section and continue. If any is blank, STOP: return the three questions exactly
  as written above, with their recommendations, and do nothing else. Precedent: D-19 (US Blanks 10'6"AX held), D-05,
  D-06.</context>
  <options>
    <option id="recommended">
      <name>Hold 9'5"P; ship every other file; the file's volume for litres</name>
      <pros>Follows D-19, D-05 and D-06 exactly as US Blanks, Arctic and Marko were treated; 58 Millennium blanks
      gain their maker's curve.</pros>
      <cons>Twelve Millennium cards read noticeably differently from the 2024 print (listed in the report).</cons>
    </option>
    <option id="hold-more">
      <name>Hold 9'5"P and the named blanks from Q2</name>
      <pros>Those blanks keep the printed figures until Millennium explains.</pros>
      <cons>They keep the straight-run curve between seven printed stations.</cons>
    </option>
    <option id="printed-litres">
      <name>As recommended, but keep Millennium's printed litres</name>
      <pros>Cards keep the catalogue's litres.</pros>
      <cons>The litres no longer belong to the curve drawn; a maker-specific exception to D-06.</cons>
    </option>
  </options>
  <resume-signal>Answers to Q1, Q2 and Q3 written in the plan (or "recommended" for all three)</resume-signal>
</task>

<task type="tracer" tdd="true">
  <name>Task 2: Millennium's files through the generator, end to end, with every other maker byte-identical</name>
  <files>lib/blanks/shape3d/match-millennium.ts, lib/blanks/shape3d/match-millennium.test.ts, scripts/generate-shape3d-blanks.ts, lib/blanks/shape3d/review-report.ts, lib/blanks/shape3d/review-report.test.ts (generator outputs: db/seed/blanks/shape3d-blanks.generated.json, db/seed/blanks/shape3d-review.md, lib/blanks/__fixtures__/shape3d-oracle.json, lib/blanks/__fixtures__/shape3d-thinning-oracle.json)</files>
  <read_first>scripts/generate-shape3d-blanks.ts (whole file), lib/blanks/shape3d/match-arctic.ts and its test (the pattern to follow), lib/blanks/shape3d/review-report.ts and its test, lib/blanks/catalog.ts (BLANK_ROCKER_NAME_RULE, isPickable), 22-02-SUMMARY.md (the report's no-file-name rule)</read_first>
  <behavior>
    - millenniumKey: every Millennium Foam record in readSeedCatalog(), its catalogSlug plus each Shape3D extension
      (the two `isDesignFileName` accepts), keys to that record's own name: 61 of 61, 6'1"B and 11'9"P included.
    - millenniumKey reads the code's ending: none, `(RV)`, `(RV1)`, `(DE)` and `2026` all key the same blank, with
      ranks 0, 1, 2, 0 and 2026. Built names only, e.g. a catalogue code with each ending.
    - millenniumKey answers null for a name that does not start with 2–3 digits, or whose inches would be 12 or
      more. It throws on an ending it does not know (e.g. `(One Off)`, `Rev 1`), naming the ending.
    - keepNewestRevisions: among entries of the same rockerName that all carry a revision, only the highest rank
      stays; equal top ranks all stay (the existing held-for-a-name rule then decides). Entries with no revision are
      returned untouched and in order, so a US Blanks, Arctic or Marko group passes through as it came.
    - renderReviewReport draws a "Litres moves" section with one row per litresMoves entry, the Skipped preface
      names older revisions, and an empty litresMoves draws "None.".
  </behavior>
  <action>
1. Create lib/blanks/shape3d/match-millennium.ts (pure; header comment in the house style of match-arctic.ts,
   saying only the NAME is read, never a file's contents, and citing D-02, D-14 and the catalogue's catalog_slug as
   the code). Export three things:
   - `millenniumKey(fileName): { key: string; revision: number } | null`. Strip any folder and the Shape3D
     extension, trim, match digits, capital letters, then an optional space and ending. Apply the feet/inches rule
     in <interfaces>, with inches 0–11 else null; four or more digits is null. key = feet, the foot mark, inches,
     the inch mark, then the letters with no space. The ending goes through `millenniumRevisionRank`.
   - `millenniumRevisionRank(ending): number`: "" → 0; `(RV)` → 1; `(RVn)` → 1 + n; `(DE)` → 0 (meaning unknown;
     the founder was told); a lone four-digit year from 1900 to 2099 → that year. Anything else throws
     `unknown Millennium file ending "<ending>" — add it to the revision rule`. The error carries only the ending,
     never the whole file name.
   - `keepNewestRevisions<T extends { rockerName: string | null; revision?: number }>(entries: readonly T[]): { kept: T[]; superseded: T[] }`,
     as the behavior block says. Keep the input order among kept entries.
   Write match-millennium.test.ts first (RED), covering every behavior bullet, then make it pass.
2. Extend scripts/generate-shape3d-blanks.ts. Change only what this list names:
   - `Keyed` and `Variant` gain an optional `revision?: number`; `variantOf` copies it from `keyed`.
   - A fourth MAKERS row: vendor "Millennium Foam", folder "Millennium". `key` returns
     `{ name: k.key, rockerName: null, bare: false, revision: k.revision }`; `protectedBlank` returns the key's name
     or null.
   - HELD_BLANKS gains each blank the founder holds in Task 1 (recommended: Millennium Foam 9'5"P, reason "the
     file's outline is 4.75 cm (1 7/8\") narrower than its own stated width and the print — as US Blanks 10'6\"AX
     (D-19); keeps its printed stations"), plus any Q2 holds with the reason "held at the founder's word,
     2026-12-18, until Millennium explains how the file differs from the print; keeps its printed stations".
   - In the group loop, before the existing sort, run keepNewestRevisions on group.variants. Each superseded entry
     adds a console line `SKIPPED <vendor> <name>: an older revision` and a report.skips row with the reason "an
     older revision of this blank's file; the newest revision the maker sent is read instead (D-14)". Count them in
     a new `olderRevisions` counter.
   - Litres moves (new): for a catalogue blank (group.record) whose default entry read its Volume from the file
     (`first.scan.header.volumeDl !== null`) and whose record has printed litres, push
     `{ vendor, name, printedLitres, fileLitres }` to `report.litresMoves` when |file ÷ printed − 1| > 0.05. Sort it
     like lengthMoves.
   - The totals line becomes
     `… file-backed N (US n / Arctic n / Marko n / Millennium n), … skipped n OLD + n protected + n older revisions, … disagreements n, litres moves n`.
   - Only if the founder answered Q3 "printed litres": the Millennium MAKERS row carries `printedLitres: true`, and
     `variantOf` then uses the printed litres for that maker. Otherwise add nothing for Q3.
   - Update the header comment's "(Millennium joins the same table when its files arrive)" to say Millennium Foam is
     read too (quick 261218-rkt).
3. lib/blanks/shape3d/review-report.ts:
   - Add `LitresMoveRow { vendor; name; printedLitres: number; fileLitres: number }` and
     `ReviewReport.litresMoves: LitresMoveRow[]`.
   - Render a "Litres moves" section straight after "Length moves", columns Blank | Printed | File | Moved. Moved
     reads e.g. `+13.17 L (+18.6%)`, litres to two places. Preface: "Every file-backed blank whose litres from its
     file (D-06: Shape3D's own volume) differ from the printed litres by more than 5%. The file's litres are the
     ones the app now shows."
   - Extend the Skipped preface to name older revisions of a re-issued file (D-14).
   - Update review-report.test.ts's fixture (litresMoves) and add cases for the new section and the preface.
4. Before the run, save a copy of `shasum` of the four outputs (the generated JSON, the report, both fixtures) to
   your scratchpad. The plan-time "before" shasums are 4b6b711b6ec06dea8479b8b21bf8f2447c81ab10 (generated JSON),
   162e7ec55db570830e255f2527a1357ba415c462 (oracle), 53c9a9abab4537d10a9a2b96e5f066ff3ed04859 (thinning oracle)
   and e68a5c324ff7afdd4dcd0b08a076076c63b9d5cf (report). Any other "before" means the tree moved since planning,
   so STOP. Then run
   `npx --no-install tsx --tsconfig ./tsconfig.json scripts/generate-shape3d-blanks.ts` from the repository root.
   If it throws, STOP and describe the failure in your own words (rule 1). Expected totals with the recommended
   answers, from the plan-time dry run:
   `files 267, matched 193 blanks, new 7, file-backed 200 (US 80 / Arctic 34 / Marko 28 / Millennium 58), 255 variants, held 2 blank + 1 for a name, skipped 3 OLD + 3 protected + 0 older revisions, duplicates 3, printed litres kept 26, length moves 180, disagreements 838, litres moves 21`.
   A count off by more than 2 means STOP and explain. Other answers move only the Millennium figures: each extra
   hold takes one blank and one variant from file-backed, and its own rows away.
5. Byte-identity proof (a scratch node script in your scratchpad, reading `git show HEAD:<path>` as "before"):
   - Generated JSON: the after-file re-serialised with every Millennium Foam blank removed, the way the generator
     writes it (compact JSON plus a newline), must equal the before text exactly.
   - Each fixture: the after-file with Millennium Foam variants removed, written the way the generator's `pretty()`
     writes it, must equal the before text exactly. Every added entry must be Millennium Foam: 58 in the oracle
     and 3 in the thinning oracle.
   Any mismatch means STOP: a US Blanks, Arctic or Marko entry moved.
6. Run the generator a second time. All four shasums must be identical to the first run. Then run
   `npx --no-install tsx --tsconfig ./tsconfig.json scripts/generate-preset-blanks.ts`;
   `git -C /Users/kontoes/Code/shaper diff --exit-code lib/blanks/preset-blanks.generated.json` must exit 0 (all
   four presets stay captured on US Blanks, D-21/D-27). Any diff means STOP.
7. Commit with a message for a shaper, e.g. "Millennium Foam's blanks now read Millennium's own curves". Commit
   match-millennium.ts and its test, the generator, review-report.ts and its test, and the four generator outputs.
  </action>
  <verify>
    <automated>npx vitest run lib/blanks/shape3d/match-millennium.test.ts lib/blanks/shape3d/review-report.test.ts lib/blanks/shape3d</automated>
    <automated>node -e 'const g=require("/Users/kontoes/Code/shaper/db/seed/blanks/shape3d-blanks.generated.json");const m=g.blanks.filter(b=>b.vendor==="Millennium Foam");if(m.length===0||m.some(b=>b.rockerName!==undefined||b.rockers))process.exit(1);console.log("millennium",m.length,"all",g.blanks.length)'</automated>
    <automated>test "$(grep -c -i -E 'author|license|\.s3d' /Users/kontoes/Code/shaper/db/seed/blanks/shape3d-review.md)" = 0</automated>
    <automated>test "$(git -C /Users/kontoes/Code/shaper status --porcelain | grep -c 3D_blank_files)" = 0</automated>
  </verify>
  <done>The generator's own totals line matches the expected line, or differs only as the founder's answers predict.
  With the recommended answers it prints "millennium 58 all 200" from the node check. With Millennium taken out, the
  generated JSON and both fixtures are byte-for-byte the committed files, so no US Blanks, Arctic or Marko figure
  moved. Two runs write the same bytes. The preset file is unchanged. The report names no file and no designer.
  Committed. Two tests outside lib/blanks/shape3d/ are expected red until Task 3, because they count the old
  catalogue: lib/blanks/shape3d-generated.test.ts (142) and lib/blanks/shipped-catalog.test.ts (88).</done>
</task>

<task type="auto">
  <name>Task 3: Move the pins that counted the old catalogue, keep the browser tests true, run the scoped gate, write the SUMMARY</name>
  <files>lib/blanks/shape3d-generated.test.ts, lib/blanks/shipped-catalog.test.ts, lib/geometry/tip-below-center.test.ts, e2e/tip-below-center.spec.ts, e2e/desktop-baseline.spec.ts-snapshots/rocker-desktop-desktop-darwin.png (only if it moves)</files>
  <read_first>lib/blanks/shape3d-generated.test.ts, lib/blanks/shipped-catalog.test.ts, lib/geometry/tip-below-center.test.ts, e2e/tip-below-center.spec.ts, e2e/helpers/blank-picker.ts (pickBlankNamed)</read_first>
  <action>
1. Pins. Each change carries a one-line comment giving the reason (quick 261218-rkt, the founder's answers):
   - shape3d-generated.test.ts: "holds 142 file-backed blanks" becomes 200 (US 80, Arctic 34, Marko 28,
     Millennium 58), with the distinct-name set size 200. The thinning oracle's makers become all four, and its
     length becomes 12. Add three tests:
     - Millennium Foam 9'5"P is held on its printed stations, in neither the generated file nor the oracle (as
       10'6"AX under D-19).
     - 6'1"B and 11'9"P have no file and are absent from the generated file (D-15; the founder 2026-12-18).
     - Every Millennium blank leads with its Natural and carries no rocker name and no rockers (D-09, D-12).
   - shipped-catalog.test.ts: "leaves exactly the 88 blanks without a file" becomes 30 (24 US Blanks, 3 Marko,
     3 Millennium). Add a check that Millennium 6'1"B, 11'9"P and 9'5"P are each their CSV record exactly.
   - Adjust the expected numbers to any other answer from Task 1 the same way.
2. Run `npm test`. Any other red is a pin that counted the old catalogue, or a whole-catalogue sweep that now runs
   longer. Fix a count pin only by deriving or re-counting, with the reason in a comment. A sweep that fails only on
   its time limit under the full suite gets `{ timeout: 30_000 }` after it passes alone (the precedent of
   f0a06b23), never an app change. Anything else means STOP and report.
3. The tip-below-centre browser test stood on Millennium Foam 6'11"F. Measured at plan time on the overlay, the
   6'11"F from its file no longer shows the line at all, while Arctic Foam 6'8" F (Natural, one rocker, its own
   file since Phase 22) reads "The tail would sit 3/16" below the board's center. …" on the same board. That board
   is the default 6'0", 1" centre, 1" tail tip, Pin tips to Deck.
   If 6'11"F shipped (Q2):
   - Add a test to lib/geometry/tip-below-center.test.ts that reads `readShippedCatalog()` and runs the same
     `fittingProfiles(board(1, "pinDeck", tips))` path. It asserts that Arctic Foam 6'8" F's imperial line is the
     3/16" sentence (and its metric line is what `tipBelowCenterLine` gives). This makes it the browser test's
     anchor, derived from the app's own maths. Leave the existing CSV-based 6'11"F case untouched: it pins the
     printed catalogue, which did not change.
   - Re-point e2e/tip-below-center.spec.ts to Arctic Foam 6'8" F and its 3/16" line, updating its header comment
     to say why.
   If 6'11"F was held, change neither file.
4. Browser gate, main checkout, Turbopack as `npm run test:e2e` runs it, with `PW_PORT=3151`. If Next refuses
   because another dev server holds this checkout, STOP and ask; never stop the founder's server. Run
   `e2e/blank-rockers.spec.ts e2e/rocker-blanks.spec.ts e2e/blank-picker.spec.ts e2e/rocker-custom.spec.ts e2e/tip-below-center.spec.ts e2e/blank-makers.spec.ts e2e/blank-catalog-link.spec.ts`
   with `--project=desktop --project=iphone`. Then run `e2e/desktop-baseline.spec.ts --project=desktop`. Read each
   exit status on its own.
   - If ROCKER's desktop picture fails, open its diff image. If the only change is the sidebar's blank list or count
     (6'0"DE and 6'1"DG leave the default board's list), re-record that one picture with `--update-snapshots`,
     re-run it green, and add a dated "RE-RECORDED 2026-12-18 (quick 261218-rkt)" note beside the spec's other
     re-record notes.
   - Any other difference means STOP.
   Then run `npm run test:e2e:prod`.
5. Run `npm run lint` and `npx tsc --noEmit`, both exit 0.
6. Commit the pins, the tip-below-centre pair and the picture if any, by name. Then write
   261218-rkt-SUMMARY.md in plain English for a shaper:
   - The founder's three answers.
   - What a shaper now sees on a Millennium blank.
   - The two catalogue blanks with no file (6'1"B page 21, 11'9"P page 73) and the held 9'5"P.
   - The generator's totals line verbatim.
   - The shasums before and after, with every changed byte explained: Millennium entries inserted between Marko Foam
     and US Blanks, the report's date and Millennium rows, and nothing else.
   - The payload measured on the new file, as compact and gzip bytes.
   - Every moved pin with its reason.
   - The gate table, one row per command, with its exit status.
   - The production steps, which are the founder's (CLAUDE.md, Database). No migration. Push and let Vercel
     deploy; the order is safe either way, since no app code changed. Then he writes his connection file and runs
     `SEED_ENV_FILE=<file> npx --no-install tsx scripts/seed-blanks.ts`, then the same with `--check`, expecting
     "file-backed: 200 of 230" (or as his answers make it) and 230 of 230 matching, and deletes the file.
   No file name and no designer name anywhere in the SUMMARY.
  </action>
  <verify>
    <automated>npm test</automated>
    <automated>npm run lint && npx tsc --noEmit</automated>
    <automated>PW_PORT=3151 npx playwright test e2e/blank-rockers.spec.ts e2e/rocker-blanks.spec.ts e2e/blank-picker.spec.ts e2e/rocker-custom.spec.ts e2e/tip-below-center.spec.ts e2e/blank-makers.spec.ts e2e/blank-catalog-link.spec.ts --project=desktop --project=iphone</automated>
    <automated>PW_PORT=3151 npx playwright test e2e/desktop-baseline.spec.ts --project=desktop</automated>
    <automated>npm run test:e2e:prod</automated>
  </verify>
  <done>Every unit suite, lint and type check is green. The touched browser specs pass on the desktop and the
  iPhone with no maker's file read: the stand-in reads the committed overlay. ROCKER's desktop picture is
  unchanged, or re-recorded for its blank list alone. The production build suite passes. Every moved pin says why.
  The SUMMARY is written for the founder, with his production steps.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| maker's files → generator | Millennium's Shape3D files (the maker's property, git-ignored) are read only on the founder's machine |
| generator → committed overlay and report | the only things that leave the folder: figures, catalogue names, a fixed set of words |
| overlay → shoppers' screens | the stand-in and, after the founder's seed, the `blanks` table serve these figures to every shaper |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-rkt-01 | Information disclosure | maker files, file names | high | mitigate | Folder stays git-ignored. Hard rule 1: never listed, copied or named. Test names built from catalogue codes. The report renders names and figures only. `git status --porcelain \| grep -c 3D_blank_files` = 0 before each commit. |
| T-rkt-02 | Information disclosure | designer names in Author/User/Variation tags | high | mitigate | scanShape3d returns numbers only. assertGeneratedStrings refuses any free text. The forbidden-keys test walks the committed file. The report check: `grep -c -i author\|license` = 0. |
| T-rkt-03 | Tampering (wrong figures) | a file that contradicts itself or the print | medium | mitigate | 9'5"P held (D-19 precedent). The founder rules on Q2 and Q3 before the run. The oracle tests hold every shipped variant to the file's own stated figures. |
| T-rkt-04 | Tampering (collateral) | US Blanks / Arctic / Marko entries | medium | mitigate | Byte-identity proof with Millennium removed. Preset file diff must be empty. `readSeedCatalog` and `readShippedCatalog` untouched. |
| T-rkt-05 | Tampering | production database | high | mitigate | The executor runs no seed or migration and opens no `.env*` file. The founder's seed and `--check` read-back are written in the SUMMARY. |
| T-rkt-06 | Denial of service | Pick a Blank payload ~270 KB gzip | low | accept | 55 KB more than today, cached an hour at Vercel's edge; measured and reported; splitting is a later look if a fifth maker arrives. |
</threat_model>

<verification>
- The generator's totals line, two runs, identical shasums; the byte-identity proof passes; the preset file is
  unchanged.
- `npm test`, `npm run lint` and `npx tsc --noEmit` all pass. The touched Playwright specs pass on the desktop and
  iPhone, the desktop baseline on the desktop, and `npm run test:e2e:prod`.
- No maker file name, text-tag content or designer name in any committed file, commit message or the SUMMARY.
</verification>

<success_criteria>
- With the recommended answers, 58 Millennium blanks are file-backed. 6'1"B, 11'9"P and 9'5"P stay printed-only.
  The catalogue is 230 blanks, 200 file-backed.
- With the Millennium entries removed, the overlay and both oracle fixtures are byte-for-byte what was committed
  before, so no other maker's blank moved.
- The review report shows Millennium's rows and the new Litres moves section, and names no file.
- The generator stays re-runnable over a folder that gains files: new files of catalogue blanks match by name, and
  a newer revision wins.
</success_criteria>

<output>
Create `/Users/kontoes/Code/shaper/.planning/quick/261218-rkt-millennium-shape3d-blank-files-import/261218-rkt-SUMMARY.md` when done
</output>
