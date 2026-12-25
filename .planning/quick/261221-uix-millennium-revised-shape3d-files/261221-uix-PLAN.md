---
phase: quick-261221-uix
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - lib/blanks/shape3d/match-millennium.ts
  - lib/blanks/shape3d/match-millennium.test.ts
  - lib/blanks/shape3d/new-blanks.ts
  - lib/blanks/shape3d/new-blanks.test.ts
  - lib/blanks/shipped-catalog.ts
  - scripts/generate-shape3d-blanks.ts
  - db/seed/blanks/shape3d-blanks.generated.json
  - db/seed/blanks/shape3d-review.md
  - lib/blanks/__fixtures__/shape3d-oracle.json
  - lib/blanks/__fixtures__/shape3d-thinning-oracle.json
  - lib/blanks/shape3d-generated.test.ts
  - lib/blanks/shipped-catalog.test.ts
  - lib/db/blanks.test.ts
  - e2e/desktop-baseline.spec.ts
  - e2e/desktop-baseline.spec.ts-snapshots/rocker-desktop-desktop-darwin.png
autonomous: true
requirements:
  - UIX-01-name-rule-reads-millenniums-own-naming
  - UIX-02-file-set-swapped-blank-by-blank
  - UIX-03-four-new-millennium-blanks
  - UIX-04-generator-run-nothing-else-moved
  - UIX-05-review-report-asks
  - UIX-06-pins-moved-with-reasons
  - UIX-07-scoped-gate-and-founder-summary

estimate:
  tokens: 100000
  raw_tokens: 100000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "A shaper who picks any of the 19 replaced Millennium blanks on Pick a Blank, ROCKER or DATASHEET sees the newer file's length, litres and six-inch stations (D-01): the guns thicker (10'3\"G, 10'7\"G, 9'3\"G, 9'7\"G), the 6'3\"DG thinner, close to its print, and litres from the file on 6'1\"DG, 7'5\"HS, 8'4\"CB and 9'9\"Y, which had none"
    - "Millennium 6'11\"P reads its print again (D-02): about 23 3/4\" wide and 69.7 L, from the older file that matches the print. Like every Millennium blank, it has no rocker name and no rocker chooser"
    - "Millennium 6'11\"F is byte-for-byte what it was (D-03). The July 2026 file never keys to it"
    - "Four new Millennium blanks, 6'0\"CB, 6'9\"F, 8'5\"HS and 8'5\"HT, appear on Pick a Blank with figures from their files, no catalogue page and no store link, like US Blanks 7'3\"AX (D-04)"
    - "Millennium 6'1\"B is drawn from its first file. 11'9\"P (no file) and 9'5\"P (held: its newer file has the same fault, D-05) keep their printed stations and the 'From the printed catalog' note"
    - "Nothing else moved: every US Blanks, Arctic Foam and Marko Foam entry, and the 39 Millennium blanks whose file did not change, is byte-for-byte what was committed. The four preset boards are unchanged"
    - "The review report drops the 6'1\"B ask. Its no-volume asks fall from 8 to 4. It keeps the 9'5\"P and 11'9\"P asks, lists the four new blanks, and gains two questions for Millennium (the 6'9\"F; the January 2026 6'11\"P file). It names no file and no designer"
    - "The Millennium folder holds exactly one file per blank (64). The 20 replaced files sit in Millennium-superseded/, moved, never deleted. The Downloads folder is untouched, and nothing under 3D_blank_files is staged or committed"
  artifacts:
    - path: lib/blanks/shape3d/match-millennium.ts
      provides: "millenniumKey reads an optional MILL<mould> prefix and the endings (P), PLUG and a mould note before a year. It still throws on (Rev 1), WS, CLASSIC and anything else"
    - path: lib/blanks/shape3d/new-blanks.ts
      provides: "NEW_BLANK_LINKS lists eleven blanks: the seven plus Millennium Foam 6'0\"CB, 6'9\"F, 8'5\"HS and 8'5\"HT, each null"
    - path: scripts/generate-shape3d-blanks.ts
      provides: "MAKER_QUESTIONS: the two Millennium questions written into the asks. This is the only generator change"
    - path: db/seed/blanks/shape3d-blanks.generated.json
      provides: "the overlay: 205 file-backed blanks (Millennium 63)"
    - path: db/seed/blanks/shape3d-review.md
      provides: "the regenerated review report with the two new questions"
  key_links:
    - from: scripts/generate-shape3d-blanks.ts MAKERS (Millennium row, unchanged)
      to: lib/blanks/shape3d/match-millennium.ts millenniumKey
      via: "the Millennium row's key(); the new names key through the same call"
    - from: scripts/generate-shape3d-blanks.ts (isNewBlank check, unchanged)
      to: lib/blanks/shape3d/new-blanks.ts NEW_BLANK_LINKS
      via: "a file whose blank is not in the catalogue ships only if NEW_BLANK_LINKS names it. Otherwise the run stops (Phase 22 D-13)"
    - from: db/seed/blanks/shape3d-blanks.generated.json
      to: lib/blanks/shipped-catalog.ts readShippedCatalog (code unchanged) -> scripts/seed-blanks.ts
      via: "the overlay reader adds the four new Millennium blanks after Millennium's last CSV row; the founder's seed upserts them"
---

## Locked rulings (the founder, 2026-12-21) and where each is built

The brief, `261221-uix-BRIEF.md` in this folder, carries every measured figure and every file name. Read it first.
D-01..D-06 below are THIS task's rulings. Phase 22's rulings are always written "Phase 22 D-nn" so the two sets
never blur.

| Ruling | What it says | Built in |
|---|---|---|
| D-01 | Blank by blank, the newer file (by file date) wins; a newer repo file stays | Task 1 step 5 (date guard, the swap) |
| D-02 | 6'11"P takes the Sep 2022 PLUG file; PLUG is the blank's Natural, never a rocker name | Task 1 (swap; PLUG keys as Natural), Task 2 (D-02 test) |
| D-03 | 6'11"F keeps the repo's April 2026 file; the July 2026 file is a 6'9" board | Task 1 (not swapped; the July file keys 6'9"F; the proof shows 6'11"F unchanged) |
| D-04 | Four new blanks ship as file-only blanks, NEW_BLANK_LINKS 7 → 11, its "seven" follows | Task 1 steps 1–3 |
| D-05 | 9'5"P stays held; the newer file goes in the folder; HELD_BLANKS unchanged | Task 1 (swap), Task 2 (pins) |
| D-06 | The CLASSIC file is an older save of the 8'10"M, not copied | Task 1 (not copied; CLASSIC still throws), Task 3 (said in the SUMMARY) |

Brief items 1–7 map to: 1 → Task 1 steps 1–2. 2 → Task 1 step 6 (0 older revisions). 3 → Task 1 step 3 and Task 2.
4 → Task 2. 5 → Task 1 steps 7–8. 6 → Tasks 2–3. 7 → Task 3's SUMMARY. Nothing is deferred.

## The naming choice (brief item 1): keep Millennium's own names

The copied files keep Millennium's names, for example a mould prefix such as `MILL52-` before the code. They are
not renamed to the old scheme. Three reasons:
- the next delivery will come in this naming, and a file whose name matches its delivery copy can be checked by md5;
- renaming 25 files by hand is 25 chances to mistype a code;
- the rule learns the prefix once.

Ranks, and why:
- A plain name, `(DE)`, `(P)` and `PLUG` all rank 0. Each says what a file is, not how new it is. Two files of one
  blank tied at the top are held for the founder by the existing held-for-a-name rule, as Phase 22 D-14 ruled.
- `(RV)` ranks 1, and `(RVn)` ranks 1 + n.
- A year ranks as itself. A bracketed catalogue code before a year, `(611F) 2026`, is a mould note: it ranks as
  the year and never keys the blank. The leading code keys it, so that file is the 6'9"F (D-03).
- `(Rev 1)`, `WS` and `CLASSIC` still throw. They sit only on files that are not copied: byte-identical duplicates
  and an older save. Each needs the founder's word before it may key anything. `WS` would otherwise make the
  5'2"WS file key a 5'2"DE that does not exist, and `CLASSIC` would give the 8'10"M a second file (D-06). If a
  whole folder were ever dropped in, the run would stop loudly, naming only the ending.

D-02 does not rest on these ranks. A Task 2 test checks the shipped 6'11"P against its print.

<objective>
Millennium's revised Shape3D delivery replaces the older files blank by blank. It also gives the 6'1"B its first
file and adds four Millennium blanks the 2024 catalogue does not list. The name rule learns Millennium's own
naming. The folder is swapped to one file per blank (64). The generator, unchanged in Task 1, regenerates the
overlay, the two oracle fixtures and the report. A proof shows that only the intended Millennium blanks moved. Task
2 adds the two Millennium questions to the report and moves the pins that counted the old catalogue. Task 3 runs
the browser gate and writes the SUMMARY in plain English, with the founder's seed steps.

What a shaper sees: 19 Millennium blanks read their newer files. The 6'11"P reads its print again. The 6'1"B is
drawn from its file. Four new Millennium blanks are on Pick a Blank. No other blank moves.

Output: the extended name rule and its tests; NEW_BLANK_LINKS at eleven; the swapped (git-ignored) folder; the
regenerated generated files; two report questions; the moved pins; the gate; and
`261221-uix-SUMMARY.md`.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@/Users/kontoes/Code/shaper/CLAUDE.md
@/Users/kontoes/Code/shaper/.planning/quick/261221-uix-millennium-revised-shape3d-files/261221-uix-BRIEF.md
@/Users/kontoes/Code/shaper/.planning/quick/261218-rkt-millennium-shape3d-blank-files-import/261218-rkt-SUMMARY.md
@/Users/kontoes/Code/shaper/lib/blanks/shape3d/match-millennium.ts
@/Users/kontoes/Code/shaper/lib/blanks/shape3d/match-millennium.test.ts
@/Users/kontoes/Code/shaper/lib/blanks/shape3d/new-blanks.ts
@/Users/kontoes/Code/shaper/scripts/generate-shape3d-blanks.ts

<hard_rules>
1. MAKER FILES: only the generator ever opens a design file. The executor copies, moves, lists names, counts and
   md5s files, and nothing else. Never `cat`, `head`, `strings`, `xxd`, `grep` or otherwise read or print a design
   file's contents. Never print, commit or write any text from inside a file, above all an Author or License string
   (Phase 22 D-17). Nothing under db/seed/blanks/3D_blank_files/ is ever staged or committed. The review report
   names no file and no designer. Test names are BUILT from catalogue codes (the CSV's catalog_slug) and
   `MILL<n>` parts, never copied from a folder listing. The generator's error messages can carry a file name: never
   paste one into a commit, the report or the SUMMARY; describe it in your own words.
2. THE DOWNLOADS FOLDER `/Users/kontoes/Downloads/MILL S3D FILES REV 07.01.26/` IS READ-ONLY: copy from it with
   `cp -p -n` only. Never move, rename or change anything in it.
3. REPLACED REPO FILES ARE MOVED, NEVER DELETED: `mv -n` into
   `/Users/kontoes/Code/shaper/db/seed/blanks/3D_blank_files/Millennium-superseded/`. That folder is git-ignored
   (`.gitignore`: `/db/seed/blanks/3D_blank_files/`). The generator reads only `path.join(FILES_DIR, maker.folder)`
   for its four MAKERS folders, without recursion, so it never reads the superseded folder (confirmed at plan time).
4. NO `cd`: run every command from the repository root /Users/kontoes/Code/shaper (the shell's default), with
   absolute paths, and use `git -C /Users/kontoes/Code/shaper`. Work in the MAIN checkout on branch
   millennium-blanks, never a worktree, because the maker files exist only here. Do not push.
5. STAGING: stage files by name only. The founder's own uncommitted work (marketing/README.md,
   brand/inter/dtf-shirt/, marketing/email/) is never staged, restored, stashed or touched. Never `git add -A`,
   `git add .` or `git commit -a`. Before every commit,
   `git -C /Users/kontoes/Code/shaper status --porcelain | grep -c 3D_blank_files` must print 0.
6. COMMITS: write each message with `git commit -F <file in your session scratchpad>`, in plain English for a
   shaper, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
7. PRODUCTION AND DATABASE: run no migration and no seed, development or production. Never read, open, list or name
   any `.env*` file. The production seed belongs to the founder and goes in the SUMMARY.
8. READERS: `readSeedCatalog` and `readShippedCatalog` keep their code. The one allowed edit in
   lib/blanks/shipped-catalog.ts is its header comment's "seven" (Task 1). lib/db/ code, lib/geometry/ and every
   component stay untouched. lib/db/blanks.test.ts changes only its count pin and comments.
9. RULE 1 (CLAUDE.md): match-millennium.ts stays pure (no fs, DB, React or browser import) and fully unit-tested.
   Expected counts and figures are read from the generator's run or derived in a test, never hand-typed into a
   committed test.
10. NO HAND EDITS of the generated JSON, the report or the two lib/blanks/__fixtures__/shape3d-*.json files: only
    the generator writes them. Scratch scripts live in your session scratchpad, never in the repo or under .planning.
</hard_rules>

<interfaces>
Measured at plan time. Do not re-derive.

- Branch millennium-blanks at origin/main 2c8946e9, plus this plan's docs commit. The "before" shasums:
  generated JSON 685fb410e5073ff63fb4af970e28d758f23a957b; review report 15d05bc93bf0936f055e8b0f0ff2b5ee7da395d3;
  oracle 2f7eba71751e57fa4a5df90d8884650746bc5a3a; thinning oracle 75525425b4db9f8f9c92c2f7a71473a164e58be0;
  lib/blanks/preset-blanks.generated.json ab6871ed7e231d1e47655955a853aabecf113972.
- The repo's Millennium folder holds 59 design files; the superseded folder does not exist yet. Every file name the
  brief's swap tables give exists, in the repo and in Downloads (checked at plan time).
- `millenniumKey(fileName)` matches the trimmed stem with `^(\d+)([A-Z]*)(.*)$` and sends the trimmed rest to
  `millenniumRevisionRank`, which throws `unknown Millennium file ending "<ending>" — add it to the revision rule`.
  `keepNewestRevisions` is unchanged.
- The generator's MAKERS Millennium row: rockerName always null, revision from the key. HELD_BLANKS already holds
  Millennium 9'5"P. A file whose blank is not in the catalogue throws unless `isNewBlank` names it. The asks loop:
  a "design file" ask for a pickable catalogue blank neither shipped nor held; a "re-saved" ask per
  printed-litres-kept row; a "catalogue page and store link" ask per new blank; `ask()` de-duplicates by text.
  `main()` runs on import: never import the script from a test or a scratch file.
- New blank names are absent from millennium_foam_stations.csv (checked). The CSV's 6'11"P: C width 23.75", 69.7 L,
  printed length 83.5" along the bottom. The 6'1"B: 74.0", 51.77 L, page 21.
- Count pins (Task 2): shape3d-generated.test.ts ("holds 200 file-backed blanks", "leaves 6'1"B and 11'9"P out",
  "ships the seven new blanks", line 56 comment); shipped-catalog.test.ts (230 at line 37, 30 and [24, 0, 3, 3] at
  lines 64–67, the 6'1"B/11'9"P/9'5"P record check at 73, "seven" at 35, 85, 119); lib/db/blanks.test.ts (230 at
  line 61, comments at 59–60 and 161). catalog.test.ts and catalog-link.test.ts read the CSV only, so they do not
  move.
- scripts/seed-blanks.ts: a plain run is one `INSERT … ON CONFLICT (vendor, name) DO UPDATE`. It adds the four new
  rows and updates every changed row; without `--prune` it never removes anything, and no blank leaves the
  catalogue here, so `--prune` is not needed.
</interfaces>
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Millennium's revised files through the name rule and the generator, end to end, with proof that only the intended blanks moved</name>
  <files>lib/blanks/shape3d/match-millennium.ts, lib/blanks/shape3d/match-millennium.test.ts, lib/blanks/shape3d/new-blanks.ts, lib/blanks/shape3d/new-blanks.test.ts, lib/blanks/shipped-catalog.ts (header comment only); git-ignored, never committed: db/seed/blanks/3D_blank_files/Millennium/ and db/seed/blanks/3D_blank_files/Millennium-superseded/; generator outputs: db/seed/blanks/shape3d-blanks.generated.json, db/seed/blanks/shape3d-review.md, lib/blanks/__fixtures__/shape3d-oracle.json, lib/blanks/__fixtures__/shape3d-thinning-oracle.json</files>
  <read_first>the brief (whole), lib/blanks/shape3d/match-millennium.ts and its test, lib/blanks/shape3d/new-blanks.ts and its test, scripts/generate-shape3d-blanks.ts lines 290–380 and 550–620 (read only — Task 1 does not change it)</read_first>
  <behavior>
    - For every Millennium catalogue record, every known ending and both Shape3D extensions, `MILL7-<slug><ending>`,
      `MILL54-<slug><ending>` and `MILL54 <slug><ending>` (the mould prefix, then a hyphen or a space) key to the
      same blank and rank as the name without the prefix.
    - The ending `(P)` with no space before it (`<slug>(P)`), ` (P)` and ` PLUG` key the blank with rank 0, PLUG
      as the blank's Natural (D-02). ` (<the 6'11"F's slug>) 2026` keys the LEADING code's blank with rank 2026, so
      `69F (611F) 2026.s3dx` keys 6'9"F, never 6'11"F (D-03).
    - The codes `60CB`, `69F`, `85HS` and `85HT`, with and without a mould prefix, key exactly the four Millennium
      Foam names in NEW_BLANK_LINKS (D-04). The test reads those names from NEW_BLANK_LINKS; it does not type them a
      second time.
    - `millenniumRevisionRank`: `(P)` → 0 and `PLUG` → 0. `(611F) 2026` → 2026. Throws, naming only the ending, on
      `(Rev 1)`, `WS`, `CLASSIC`, `(611F)` alone, `(611F) (RV)`, `(611F) 2100`, `Plug`, and every case the existing
      throw list holds.
    - `millenniumKey` answers null for `MILL-65DE.s3dx`, `MILL765DE.s3dx` and `MILLX-65DE.s3dx`. A WS or CLASSIC
      ending on any built code throws, and the message contains neither the code nor `.s3d` (D-06).
    - new-blanks.test.ts lists exactly eleven keys: the seven plus `Millennium Foam|6'0"CB`, `Millennium Foam|6'9"F`,
      `Millennium Foam|8'5"HS` and `Millennium Foam|8'5"HT`. None of them is in the printed catalogues.
  </behavior>
  <action>
1. RED. Extend match-millennium.test.ts with every behavior bullet. Grow the ENDINGS table with `(P)` (no leading
   space), ` (P)`, ` PLUG` and the mould-note-plus-year ending; the year ending is built from the 6'11"F's own slug.
   Add a prefix loop over `MILL7-`, `MILL54-` and `MILL54 `. Import NEW_BLANK_LINKS for the new-blank check. Update
   new-blanks.test.ts to the eleven keys and rename its describe and it titles from "seven" to "eleven". Run
   `npx vitest run lib/blanks/shape3d/match-millennium.test.ts lib/blanks/shape3d/new-blanks.test.ts`: it must
   fail. Commit those two test files alone ("Tests first: Millennium's own file names and four new Millennium
   blanks").
2. GREEN, match-millennium.ts. Implement the naming choice above (Millennium's own names kept):
   - Change the stem match to allow an optional leading `MILL`, digits, then one hyphen or space before the code.
   - `millenniumRevisionRank` gains `(P)` and `PLUG` → 0. It also gains a mould note: a bracketed catalogue code
     (2–3 digits and capital letters) and one space before a year of 1900–2099 ranks as that year. A note before
     anything else throws.
   - Everything else still throws with the same message.
   - Rewrite the header comment. It should say: Millennium's own naming (the mould prefix, quick 261221-uix);
     what each new ending means and why it ranks as it does (D-02, D-03); and that `(Rev 1)`, `WS` and `CLASSIC`
     stay loud on purpose, with the reason for each (D-06 for CLASSIC).
   - Keep the module pure.
3. new-blanks.ts. Add the four Millennium Foam entries, each `null` (D-04: no catalogue page, no store link yet).
   In the three doc comments, "seven" becomes "eleven", and the header lists four Millennium Foam models.
   lib/blanks/shipped-catalog.ts: in its header comment only, "one of the seven new blanks (D-13)" becomes "one of
   the new blanks `NEW_BLANK_LINKS` lists (Phase 22 D-13)". `git diff` on that file must show comment lines only.
   Run `npx vitest run lib/blanks/shape3d`: all green.
4. Before-state. `shasum` the five files in <interfaces>. All five must match the plan-time figures; any other
   means the tree moved since planning, so STOP. Save the figures to your scratchpad.
5. The swap (D-01, D-02, D-03, D-05, D-06). Let R be
   /Users/kontoes/Code/shaper/db/seed/blanks/3D_blank_files/Millennium and D the Downloads folder. Take the
   names from the brief's tables, paired row by row.
   a. Date guard. For each of the 19 D-01 pairs ("Replace" table, all rows but 6'11"P), the Downloads file's
      modification time (`stat -f %m`) must be later than the repo file's. For the 6'11"P pair it must be earlier
      (D-02). Any other result means STOP, reporting which blank.
   b. Count the files in D (64) and save the count.
   c. `mkdir -p` R's sibling Millennium-superseded. `mv -n` the 20 repo files of the Replace table's "Repo file
      now" column into it. 9'5"P is included (D-05); 611F 2026 and the six other "Keep" files are not (D-01, D-03).
   d. `cp -p -n` from D into R: the 20 "New file" names; the 6'1"B's first file; and the four D-04 files. `-p`
      keeps each file's date, because D-01 rulings are made by date. Copy nothing else: not the 32 byte-identical
      duplicates, not the six older files, not the CLASSIC file (D-06).
   e. Checks. Each of the 25 copies has the same `md5 -q` as its source. R holds exactly 64 `.s3dx`/`.s3d`
      files. Millennium-superseded holds 20. D still holds 64. `git status --porcelain | grep -c 3D_blank_files`
      prints 0. Any miss means STOP. If you STOP after this point, leave the folders as they are and report; do
      not roll back without the orchestrator's word.
6. Run `npx --no-install tsx --tsconfig ./tsconfig.json scripts/generate-shape3d-blanks.ts` from the repository
   root. Task 1 does not change the generator. If it throws, STOP and describe the failure in your own words (hard
   rule 1). Every figure below is derived at plan time and must match exactly:
   `files 272, matched 194 blanks, new 11, file-backed 205 (US 80 / Arctic 34 / Marko 28 / Millennium 63), 260 variants, held 2 blank + 1 for a name, skipped 3 OLD + 3 protected + 0 older revisions, duplicates 3, printed litres kept 22`.
   Length moves, disagreements and litres moves are read from the run; record them. The report's headings must read:
   - To ask the makers for (71), with 10 Millennium rows: 11'9"P design file, 9'5"P corrected file, four re-saves
     (6'10"M, 7'3"DG, 9'4"M, 9'5"), and four new-blank page-and-link asks. No 6'1"B row.
   - New blanks (11), Matches (266), Skipped (6), Held (3), Duplicates (3), Printed litres kept (22).
   A mismatch means STOP and explain.
7. Proof that only the intended blanks moved. Write a scratch node script in your scratchpad. It reads "before"
   with `git -C /Users/kontoes/Code/shaper show HEAD:<path>` (HEAD still holds the old outputs) and "after" from
   disk:
   - Every non-Millennium entry, in the generated JSON's blanks and in each fixture's variants, is identical text
     (JSON.stringify per entry, in the same order). Re-serialising "before" the generator's way (compact JSON plus
     a newline for the generated file; pretty() for the fixtures) gives back the before text exactly.
   - Millennium entries in the generated JSON and the oracle:
     - CHANGED is exactly the 19 shipped blanks of the Replace table (every row but 9'5"P).
     - ADDED is exactly 6'1"B, 6'0"CB, 6'9"F, 8'5"HS and 8'5"HT.
     - REMOVED is none.
     - The other 39 are identical text, 6'11"F among them (D-03).
   - The thinning oracle keeps 12 entries. Its Millennium entries are still 10'2"P, 9'9"Y and 12'2"P. 10'2"P and
     9'9"Y are CHANGED and 12'2"P is identical.
   - Spot check from the oracle's file-stated figures, to the brief's two places, as a guard against a mis-copied
     file:
     - litres: 6'11"P 69.74, 6'1"B 51.77, 6'0"CB 36.03, 6'9"F 74.16, 8'5"HS 87.70, 8'5"HT 93.64;
     - 6'11"P width within 0.02" of 23.75";
     - no Millennium entry carries a rockerName or rockers.
   Any mismatch means STOP: something other than the intended files moved.
8. Run the generator a second time. The four outputs' shasums must equal the first run's. Then run
   `npx --no-install tsx --tsconfig ./tsconfig.json scripts/generate-preset-blanks.ts`;
   `git -C /Users/kontoes/Code/shaper diff --exit-code lib/blanks/preset-blanks.generated.json` must exit 0 (the
   preset boards stand on US Blanks). Any diff means STOP.
9. Commit, by name: match-millennium.ts, new-blanks.ts, shipped-catalog.ts and the four generator outputs. Use a
   shaper's message, for example "Millennium's revised design files: 19 blanks updated, the 6'1"B drawn from its
   file, four new Millennium blanks". The message names blanks, never files.
  </action>
  <verify>
    <automated>npx vitest run lib/blanks/shape3d</automated>
    <automated>node -e 'const g=require("/Users/kontoes/Code/shaper/db/seed/blanks/shape3d-blanks.generated.json");const m=g.blanks.filter(b=>b.vendor==="Millennium Foam");const n=["6\u00270\"CB","6\u00279\"F","8\u00275\"HS","8\u00275\"HT","6\u00271\"B"];if(m.length!==63||g.blanks.length!==205||m.some(b=>b.rockerName!==undefined||b.rockers)||!n.every(x=>m.some(b=>b.name===x))||m.some(b=>b.name==="9\u00275\"P"||b.name==="11\u00279\"P"))process.exit(1);console.log("millennium",m.length,"all",g.blanks.length)'</automated>
    <automated>test "$(grep -c -i -E 'author|license|\.s3d|MILL[0-9]' /Users/kontoes/Code/shaper/db/seed/blanks/shape3d-review.md)" = 0</automated>
    <automated>test "$(ls /Users/kontoes/Code/shaper/db/seed/blanks/3D_blank_files/Millennium | grep -c -E '\.s3dx?$')" = 64 && test "$(ls /Users/kontoes/Code/shaper/db/seed/blanks/3D_blank_files/Millennium-superseded | grep -c -E '\.s3dx?$')" = 20</automated>
    <automated>test "$(git -C /Users/kontoes/Code/shaper status --porcelain | grep -c 3D_blank_files)" = 0</automated>
  </verify>
  <done>The name rule keys Millennium's own naming and is fully tested. NEW_BLANK_LINKS lists eleven. The folder
  holds one file per blank (64), the 20 replaced files are in Millennium-superseded/, and the Downloads folder is
  unchanged. The generator's totals line matches every plan-time figure, with 0 older revisions. The proof shows
  exactly 19 Millennium blanks changed and 5 added, 6'11"F identical, and every other maker byte-identical. Two runs
  write the same bytes and the preset file is unchanged. Committed as two commits, test first. Three tests outside
  lib/blanks/shape3d/ are expected red until Task 2, because they count the old catalogue:
  lib/blanks/shape3d-generated.test.ts, lib/blanks/shipped-catalog.test.ts and lib/db/blanks.test.ts.</done>
</task>

<task type="auto">
  <name>Task 2: The two Millennium questions in the review report, and the pins that counted the old catalogue</name>
  <files>scripts/generate-shape3d-blanks.ts, db/seed/blanks/shape3d-review.md (regenerated), lib/blanks/shape3d-generated.test.ts, lib/blanks/shipped-catalog.test.ts, lib/db/blanks.test.ts</files>
  <read_first>scripts/generate-shape3d-blanks.ts lines 148–162 (HELD_BLANKS) and 619–664 (the asks), lib/blanks/shape3d-generated.test.ts lines 1–70 and 195–310, lib/blanks/shipped-catalog.test.ts lines 1–125, lib/db/blanks.test.ts lines 50–70 and 155–165</read_first>
  <action>
1. In scripts/generate-shape3d-blanks.ts, beside HELD_BLANKS, add `MAKER_QUESTIONS: { vendor; name; ask }[]`,
   commented as the founder's rulings of 2026-12-21 (quick 261221-uix). It holds two rows, in the report's own
   "what — why" style:
   - Millennium Foam 6'9"F (D-03, D-04): "what this blank is — its file's name also carries the 6'11"F's mould,
     yet it reads as a 6'9" board, so the app lists it as a blank of its own and the 6'11"F keeps its April 2026
     file".
   - Millennium Foam 6'11"P (D-02): "a current file — the January 2026 file received for this blank reads as the
     6'11"F (its width, thickness and litres), so the app uses the older file that matches the print".
   After the new-blanks ask loop, push each row through `ask()`. First check that `shipped` holds the blank, and
   throw `<vendor> <name>: a question for a blank that did not ship — update MAKER_QUESTIONS` if it does not, so a
   stale question can never linger. Change nothing else in the generator.
2. Run the generator once. The generated JSON and both fixtures must keep Task 1's shasums. The report's diff must
   be exactly: the two new rows in "To ask the makers for", whose heading goes from (71) to (73), and nothing else.
   If the date changed overnight, the date line changes too; say so. Re-run the report check: `author`, `license`,
   `.s3d` and `MILL` followed by a digit all count 0.
3. Pins. Each change carries a one-line comment giving its reason (quick 261221-uix, the founder's rulings of
   2026-12-21). Every count comes from Task 1's run, not from this plan:
   - shape3d-generated.test.ts:
     - "holds 200 file-backed blanks" becomes 205 (Millennium 63; the distinct-name set 205).
     - "leaves 6'1"B and 11'9"P … out" becomes 11'9"P alone.
     - Add "draws Millennium Foam 6'1"B from its first file": it is in GENERATED and in ORACLE, with no rocker name.
     - Add the D-02 test, "ships Millennium Foam 6'11"P from the file that agrees with its print". The ORACLE entry's
       widthMm is within `inchesToMm(0.25)` of the CSV record's C-station width. Its volumeLitres is within 5% of
       the CSV record's litres. This is derived, not typed, and it would fail on the January 2026 file.
     - "ships the seven new blanks" becomes "eleven", and the line-56 comment follows.
     - The thinning-oracle test stays (4 makers, 12 entries).
   - shipped-catalog.test.ts:
     - 230 becomes 234, and the title's "seven new blanks … 230" becomes "eleven new blanks … 234".
     - "exactly the 30 blanks without a file" becomes 29, with `[24, 0, 3, 2]`.
     - The record check becomes "Millennium Foam 11'9"P (no file yet) and 9'5"P (held)" (drop 6'1"B).
     - The comments and titles at lines 85 and 119 say "one of the new blanks".
   - lib/db/blanks.test.ts: 230 becomes 234. The comment at lines 59–60 lists the four Millennium blanks too, and
     the comment at line 161 says 234.
4. Run `npm test`. Any other red is either a pin that counted the old catalogue or a whole-catalogue sweep that
   now runs longer.
   - Fix a count pin only by deriving or re-counting it, with the reason in a comment.
   - A sweep that fails only on its time limit under the full suite, but passes alone, may get
     `{ timeout: 30_000 }` (the precedent is f0a06b23). Run it alone first; a sweep that reads only the printed CSV
     is left as it is (the 261218-rkt precedent).
   - Anything else means STOP and report.
5. Run `npm run lint` and `npx tsc --noEmit`; both exit 0. Commit, by name: the generator, the report and the three
   test files. Message, for example: "Two questions for Millennium in the review report; tests now count 234
   blanks, 205 drawn from makers' files".
  </action>
  <verify>
    <automated>npm test</automated>
    <automated>npm run lint && npx tsc --noEmit</automated>
    <automated>test "$(grep -c -i -E 'author|license|\.s3d|MILL[0-9]' /Users/kontoes/Code/shaper/db/seed/blanks/shape3d-review.md)" = 0 && grep -q 'To ask the makers for (73)' /Users/kontoes/Code/shaper/db/seed/blanks/shape3d-review.md</automated>
  </verify>
  <done>The report carries the two Millennium questions, and its only change from Task 1 is those two rows. The JSON
  and both fixtures are byte-identical to Task 1's. Every pin that counted the old catalogue has moved, each with its
  reason, and D-02 is guarded by a test derived from the print. `npm test`, lint and the type check are green.
  Committed.</done>
</task>

<task type="auto">
  <name>Task 3: The scoped browser gate, and the SUMMARY in plain English with the founder's seed steps</name>
  <files>e2e/desktop-baseline.spec.ts and e2e/desktop-baseline.spec.ts-snapshots/rocker-desktop-desktop-darwin.png (only if ROCKER's picture moves for its blank list alone); .planning/quick/261221-uix-millennium-revised-shape3d-files/261221-uix-SUMMARY.md</files>
  <read_first>.planning/quick/261218-rkt-millennium-shape3d-blank-files-import/261218-rkt-SUMMARY.md (its gate table and production steps are the model)</read_first>
  <action>
1. Browser gate, in the main checkout, with `PW_PORT=3151`.
   - If Next refuses because another dev server holds this checkout, STOP and ask. Never stop the founder's server.
   - Run `e2e/blank-rockers.spec.ts e2e/rocker-blanks.spec.ts e2e/blank-picker.spec.ts e2e/rocker-custom.spec.ts e2e/tip-below-center.spec.ts e2e/blank-makers.spec.ts e2e/blank-catalog-link.spec.ts`
     with `--project=desktop --project=iphone`, then `e2e/desktop-baseline.spec.ts --project=desktop`, then
     `npm run test:e2e:prod`. Read each exit status in its own call.
   - A red that is only a 30 s limit on a loaded machine is re-run alone. tip-below-center on the iPhone is the
     known one. Record both runs.
   - If ROCKER's desktop picture fails, open its diff image. If the only change is the blank list or its count,
     re-record that one picture with `--update-snapshots`, re-run it green, and add a dated note beside the
     spec's other re-record notes: "RE-RECORDED 2026-12-21 (quick 261221-uix)". Commit both by name. Any other
     difference means STOP.
2. Measure for the SUMMARY:
   - Get the shipped totals from a tsx scratch script run from the repo root with `--tsconfig ./tsconfig.json`,
     importing readShippedCatalog and isPickable: the total, the count per maker, and how many are pickable. The
     founder's seed --check must print these.
   - Measure the generated file's plain and gzip bytes, before (HEAD at the start of Task 1) and after.
   - Build a before → after table for the 20 changed Millennium blanks (19 replaced plus the 6'1"B) and the 4 new
     ones. Take length, width, thickness and litres from the oracle's file-stated figures, and convert with
     `mmToInches` and `formatInchesFraction` from lib/geometry/units.ts. Never use a raw 25.4.
3. Write `261221-uix-SUMMARY.md` in this folder, for the founder (a shaper, not a developer). Lead with what he sees
   on Pick a Blank, ROCKER and DATASHEET, then cover:
   - the founder's rulings D-01..D-05 and the orchestrator's reading D-06: the CLASSIC file is an older save of the
     8'10"M, not copied;
   - the table from step 2, in words a shaper uses: the guns thicker, the 6'3"DG thinner and close to its print, the
     6'11"P back to its print, litres from the file where an older file had none, and the 6'1"B drawn from its
     file;
   - the four new blanks, each with no catalogue page or store link yet;
   - what stays printed: 11'9"P has no file; 9'5"P is held, because its newer file has the same fault;
   - the 6'11"F kept on its April 2026 file, and the July file shipped as the 6'9"F;
   - the naming choice in two sentences (Millennium's own names kept; three endings stop the run on purpose);
   - the folder state: 64 files, one per blank; 20 superseded files kept; Downloads untouched;
   - the generator's totals line verbatim, before and after;
   - the shasums before and after, with every changed byte explained;
   - the report's two new questions;
   - every moved pin with its reason;
   - the gate table, one row per command, with its exit status;
   - the production steps.
   The production steps are the founder's (CLAUDE.md, Database):
   - No migration; the 0020 columns exist.
   - Push and let Vercel deploy. The order is safe either way, because the live app reads the database and no app
     code it runs changed.
   - He writes his connection file and runs `SEED_ENV_FILE=<file> npx --no-install tsx scripts/seed-blanks.ts`. A
     plain run adds the four new rows and updates the changed ones. It removes nothing, and no `--prune` is needed
     because no blank leaves the catalogue.
   - He runs the same with `--check`. Expect "file-backed: 205 of 234 carry curves", the blanks line with the per-maker
     counts from step 2, and "matching the shipped catalogue exactly: 234 of 234".
   - He deletes the file.
   The SUMMARY quotes no Author or License text and names no designer. Leave committing it to the orchestrator.
  </action>
  <verify>
    <automated>PW_PORT=3151 npx playwright test e2e/blank-rockers.spec.ts e2e/rocker-blanks.spec.ts e2e/blank-picker.spec.ts e2e/rocker-custom.spec.ts e2e/tip-below-center.spec.ts e2e/blank-makers.spec.ts e2e/blank-catalog-link.spec.ts --project=desktop --project=iphone</automated>
    <automated>PW_PORT=3151 npx playwright test e2e/desktop-baseline.spec.ts --project=desktop</automated>
    <automated>npm run test:e2e:prod</automated>
    <automated>test -f /Users/kontoes/Code/shaper/.planning/quick/261221-uix-millennium-revised-shape3d-files/261221-uix-SUMMARY.md</automated>
  </verify>
  <done>The touched browser specs pass on the desktop and the iPhone, reading the committed overlay. Any red is a
  time limit, shown green when run alone. ROCKER's picture is unchanged, or re-recorded for its blank list alone.
  The production-build suite passes. The SUMMARY is written for the founder, with the seed steps and the counts he
  should see.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Downloads delivery → repo maker folder | the maker's files are copied in on the founder's machine; the folder is git-ignored |
| maker folder → generator → committed overlay and report | only figures, catalogue names and fixed words leave |
| overlay → shoppers' screens | the stand-in now, and after the founder's seed the `blanks` table, serve these figures |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-uix-01 | Information disclosure | maker files, Author/License text | high | mitigate | Hard rule 1: never read a file's contents; nothing under 3D_blank_files staged (`grep -c` = 0 before each commit); scanShape3d returns numbers only; report check for author/license/.s3d/MILL-digit = 0 |
| T-uix-02 | Tampering (wrong file shipped) | the 25 copies | medium | mitigate | Date guard per pair (D-01, D-02 reversed); md5 copy check; 64/20/64 file counts; the oracle spot check of six blanks' litres and the 6'11"P's width; the Task 2 D-02 test against the print |
| T-uix-03 | Tampering (collateral) | other makers and the 39 unchanged Millennium blanks | medium | mitigate | Per-entry byte-identity proof with exact CHANGED/ADDED sets; second run identical; preset file diff empty; readers' code untouched |
| T-uix-04 | Repudiation / loss | replaced repo files, the Downloads folder | medium | mitigate | `mv -n` into Millennium-superseded (never deleted); `cp -p -n` from a read-only source; counts before and after |
| T-uix-05 | Tampering | production database | high | mitigate | No seed or migration by the executor; no `.env*` file opened; the founder's seed and `--check` in the SUMMARY |
| T-uix-06 | Tampering | the founder's uncommitted work | low | mitigate | Stage by name only; never `-A`, `.`, `-a`, stash or restore |
| T-uix-07 | Denial of service | a future whole-folder drop | low | accept | Unknown endings (Rev 1, WS, CLASSIC) stop the run loudly, naming only the ending; nothing ships silently wrong |
</threat_model>

<verification>
- Task 1's totals line matches every plan-time figure. The proof gives CHANGED = the 19, ADDED = the 5, 6'11"F
  identical and other makers identical. Two runs are identical and the preset file is unchanged.
- Task 2's report diff is exactly the two new asks. `npm test`, `npm run lint` and `npx tsc --noEmit` are green.
- The scoped Playwright specs (desktop and iPhone), the desktop baseline and `npm run test:e2e:prod` pass.
- No maker file is staged, and no Author/License text or designer name is in any committed file, commit message or
  the SUMMARY.
</verification>

<success_criteria>
- 205 file-backed blanks (Millennium 63) in a 234-blank catalogue. Millennium 11'9"P and 9'5"P stay printed-only.
- With Millennium removed, the overlay and both fixtures are byte-for-byte what was committed. Within Millennium,
  exactly the 19 replaced blanks changed and the 5 added are new.
- The review report asks Millennium the two new questions, drops the 6'1"B ask, keeps 4 re-save asks, and names no
  file.
- The Millennium folder holds one file per blank, with the replaced files kept beside it, and the generator keys
  Millennium's own naming.
</success_criteria>

<output>
Create `/Users/kontoes/Code/shaper/.planning/quick/261221-uix-millennium-revised-shape3d-files/261221-uix-SUMMARY.md` when done
</output>
