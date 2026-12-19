---
phase: quick-261218-rkt
plan: 01
status: complete
subsystem: blank catalogue (makers' Shape3D files)
tags: [blanks, shape3d, millennium-foam, generator, review-report]
requires:
  - Phase 22's generator, overlay reader and `blanks` table columns (migration 0020, live)
provides:
  - Millennium Foam as the fourth maker read from its own design files (58 of 61 blanks)
  - a Litres moves section in the review report
  - the newest-revision rule for a re-issued file (D-14)
affects:
  - Pick a Blank, ROCKER's blank list, DATASHEET and the order form for every Millennium Foam blank
tech-stack:
  added: []
  patterns:
    - a maker's file-name rule as its own pure, tested module (match-millennium.ts, like match-arctic.ts)
key-files:
  created:
    - lib/blanks/shape3d/match-millennium.ts
    - lib/blanks/shape3d/match-millennium.test.ts
  modified:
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
decisions:
  - "Millennium Foam 9'5\"P held on its printed stations: its file's outline is 1 7/8\" narrower than the width the same file states (the founder, 2026-12-18; as US Blanks 10'6\"AX, D-19)"
  - "All twelve Millennium files that read very differently from the 2024 printed catalogue ship, and every difference is listed in the review report for Millennium (the founder, 2026-12-18; D-05)"
  - "Millennium litres come from each file's own volume, the printed litres only for the 8 older files with none (the founder, 2026-12-18; D-06)"
metrics:
  completed: 2026-12-18
  tasks: 3
actuals:
  tokens: 6108     # chars/4 over the hand-written changes; the generated files add ~262,000 more
  tasks: 3
  commits: 3
---

# Quick 261218-rkt: Millennium Foam's own design files join the blank catalogue

**58 of Millennium Foam's 61 blanks are now drawn from Millennium's own Shape3D design files, the same way US
Blanks, Arctic Foam and Marko Foam have been since Phase 22. Not one figure moved on any other maker's blank.**

## The founder's three answers (2026-12-18)

1. **Q1, the 9'5"P: hold it.** Its file draws an outline 1 7/8" (4.75 cm) narrower than the width the same file
   states, and 2" narrower than the print at the centre. It keeps its printed stations, as US Blanks 10'6"AX does
   (D-19). The review report asks Millennium for a corrected file.
2. **Q2, the twelve files that read very differently from the 2024 print: ship them all** (D-05: the file wins).
   Every station that differs by more than 1/4" is listed in the review report to raise with Millennium. Nothing
   else was held.
3. **Q3, Millennium's litres: use each file's own volume** (D-06), as for the other makers. The 8 older files that
   state no volume keep the printed litres. No Millennium-only rule was added.

## What a shaper now sees on a Millennium blank

- **Pick a Blank and ROCKER** quote Millennium's own length (the file's flat length, which matches Millennium's
  printed "Tip To Tip"), the file's own litres, and a station every six inches instead of seven printed ones.
- **The blank seen from above** draws its real outline, not straight runs between printed widths.
- **The "From the printed catalog" note is gone** from the 58 blanks with a file.
- **No rocker chooser and no rocker name.** Each Millennium blank has exactly one file, and it is the blank's
  Natural, so nothing extra appears on the BLANK button, DATASHEET or order form.
- **Lengths read shorter.** Millennium prints its length measured along the curved bottom; the app quotes the
  flat length, so 56 blanks read a little shorter (a median of about 3/4"). For 54 of them, a board exactly 2"
  shorter than the printed length no longer fits. On the default 6'0" board, 6'0"DE and 6'1"DG leave the list.
- **Litres read higher on 16 blanks** by more than 5%, the most on the 6'11"F (+18.6%) and 6'11"P (+20.1%). Those are
  the figures Shape3D computes for the very curve the app draws. All 16 are in the report's new "Litres moves"
  section.

## The three Millennium blanks that keep their printed stations

| Blank | Why | What the report asks Millennium for |
|---|---|---|
| 6'1"B (catalogue page 21) | No file came yet | A design file |
| 11'9"P (catalogue page 73) | No file came yet | A design file |
| 9'5"P | Held (Q1): its file's outline is 1 7/8" narrower than its own stated width | A corrected file |

All three read exactly as printed and keep the "From the printed catalog" note. When files for 6'1"B and 11'9"P
arrive, the next run of the generator picks them up by name with no code change; a test proves both names key.

## The generator's totals line (verbatim, identical on both runs)

```
files 267, matched 193 blanks, new 7, file-backed 200 (US 80 / Arctic 34 / Marko 28 / Millennium 58), 255 variants, held 2 blank + 1 for a name, skipped 3 OLD + 3 protected + 0 older revisions, duplicates 3, printed litres kept 26, length moves 180, disagreements 838, litres moves 21
```

That is exactly the plan's expected line, figure for figure.

## Proof that no other maker's blank moved

| File | Before | After |
|---|---|---|
| db/seed/blanks/shape3d-blanks.generated.json | 4b6b711b6ec06dea8479b8b21bf8f2447c81ab10 | 685fb410e5073ff63fb4af970e28d758f23a957b |
| lib/blanks/__fixtures__/shape3d-oracle.json | 162e7ec55db570830e255f2527a1357ba415c462 | 2f7eba71751e57fa4a5df90d8884650746bc5a3a |
| lib/blanks/__fixtures__/shape3d-thinning-oracle.json | 53c9a9abab4537d10a9a2b96e5f066ff3ed04859 | 75525425b4db9f8f9c92c2f7a71473a164e58be0 |
| db/seed/blanks/shape3d-review.md | e68a5c324ff7afdd4dcd0b08a076076c63b9d5cf | 15d05bc93bf0936f055e8b0f0ff2b5ee7da395d3 |

The "before" figures matched the plan's, so nothing had moved since planning. Every changed byte is explained:

- **The generated file:** taking the 58 Millennium Foam blanks back out and writing it the generator's way gives
  the committed file back byte for byte. The Millennium blanks sit between Marko Foam and US Blanks (A to Z by
  maker).
- **The two test fixtures:** each gained only Millennium Foam entries (58 in the oracle, 3 in the thinning oracle:
  the first, last and longest blank, 10'2"P, 9'9"Y and 12'2"P). With those taken out, each is byte for byte what
  was committed.
- **The review report:** the new date, the new totals line, Millennium's rows in every section, the new Litres
  moves section and the Skipped section's longer preface. Its "To ask the makers for" list fell from 122 rows to
  72: the 61 "no files from this maker yet" rows for Millennium became 11 real asks (2 missing files, 1 corrected
  file, 8 re-saves of older files with no volume).
- A second run wrote the same four files byte for byte. The preset generator, run after, left
  `lib/blanks/preset-blanks.generated.json` unchanged: the four preset boards still stand on US Blanks.

The report names no file and no designer. A check for "author", "license" and the design-file extension finds
nothing in it.

## Download size

| | Plain | Compressed (gzip) |
|---|---|---|
| The generated file, before | 744,507 bytes | 191,738 bytes |
| The generated file, after | 960,164 bytes | 252,047 bytes |
| The whole catalogue Pick a Blank receives (230 blanks), after | 1,042,929 bytes | 265,229 bytes |

About 60 KB more compressed, as the plan measured. No split, as the plan decided.

## Tests that counted the old catalogue, and why each moved

| Test | Was | Now | Why |
|---|---|---|---|
| shape3d-generated: file-backed blanks | 142 (US 80, Arctic 34, Marko 28) | 200 (+ Millennium 58) | Millennium's files joined; the founder's answers hold only 9'5"P |
| shape3d-generated: thinning oracle | 3 makers, 9 entries | 4 makers, 12 entries | Millennium adds its first, last and longest blank |
| shipped-catalog: blanks left without a file | 88 | 30 (US 24, Arctic 0, Marko 3, Millennium 3) | 58 Millennium blanks now have files |
| tip-below-center (browser): the blank it stands on | Millennium 6'11"F, 1/4" line | Arctic Foam 6'8" F, 3/16" line | Drawn from Millennium's file, the 6'11"F no longer drops its tail on that thin board |

New tests: the Millennium name rule (15 cases, every catalogue code with every ending), the 9'5"P is held, 6'1"B
and 11'9"P stay as printed, no Millennium blank has a rocker chooser or name, the three printed-only Millennium
blanks equal their catalogue records exactly, the Litres moves section and the longer Skipped preface, and a unit
test that reads the Arctic 6'8" F's 3/16" line (4 mm in Metric) through the app's own maths on the catalogue the
app shows, so the browser test's blank is checked rather than assumed. The printed-catalogue test of the 6'11"F
was left alone: the print did not change.

## Gate

The machine was shared throughout: another project's browser suite, and later a browser suite from another
shaper worktree, kept the load average between about 20 and 180. Every red below is a time limit, and each passed
when run again alone.

| Command | Exit | Result |
|---|---|---|
| Generator, first run | 0 | Totals exactly as the plan expected |
| Byte-identity check (Millennium taken out) | 0 | Generated file and both fixtures identical to the committed ones |
| Generator, second run | 0 | Same four files, byte for byte |
| Preset generator, then `git diff --exit-code` on the preset file | 0 | Unchanged |
| `npm test` (full unit suite) | 1 | 16,743 passed, 2 skipped, 1 failed: `blank-fit.test.ts` "a 1" center … runs out of foam" over its 5 s limit (7.5 s under load). It reads the printed catalogue, which this task does not change |
| that one test, alone | 0 | Passed in 1.0 s |
| `npm run lint` | 0 | 3 warnings, all in files this task did not touch |
| `npx tsc --noEmit` | 0 | Clean |
| Scoped browser specs (blank-rockers, rocker-blanks, blank-picker, rocker-custom, tip-below-center, blank-makers, blank-catalog-link), desktop + iPhone, `PW_PORT=3151` | 1 | 104 passed, 42 skipped (one-project tests), 2 failed on the 30 s test limit |
| blank-picker "Length and Nose rocker ranges", desktop, alone | 0 | Passed (23 s) |
| tip-below-center, iPhone, alone | 1 | Over 30 s twice while the load average stood near 20 to 50 |
| tip-below-center, iPhone and desktop, 150 s limit | 0 | iPhone 39.3 s, desktop 22.1 s |
| The test as it stood before this task (Millennium 6'11"F) on the old catalogue, iPhone, 150 s limit | 0 | 39.4 s under the same load, so the overrun is the machine's, not this change |
| tip-below-center, iPhone, normal limit, last try | 0 | Passed (26.5 s) |
| `e2e/desktop-baseline.spec.ts`, desktop | 1 | 5 passed. TEMPLATE, the first picture on a cold server, differed by 4,104 pixels. ROCKER's picture is unchanged |
| TEMPLATE picture, alone | 0 | Passed. No picture was re-recorded |
| `npm run test:e2e:prod` | 0 | 57 passed, 3 skipped |

A node measurement backs up the table: checking every blank against the thin test board takes the same time on
the old and new catalogues (about 1.4 to 1.5 s a pass on this loaded machine). Millennium's curves do not make
ROCKER's list slower to work out.

## Deviations from Plan

1. **[Process] Task 2 was committed in two steps**, the failing name-rule test first (232f3727), then the rule, the
   generator and the regenerated files (230554a5), as the task was marked test-first. Task 3 is one commit
   (836b88c7).
2. **[Process] ROCKER's desktop picture was not re-recorded.** The plan allowed for it if the blank list showed in it.
   It did not change, so `e2e/desktop-baseline.spec.ts-snapshots/rocker-desktop-desktop-darwin.png` is untouched.
3. **[Process] The full-suite time-out in `blank-fit.test.ts` was not given a longer limit.** The plan allows that
   for a sweep that slowed. This sweep reads the printed catalogue, which this task does not change, and runs in
   1.0 s alone. It ran long only because the machine was loaded.
4. **[Process] Commit trailers** read `Co-Authored-By: Claude Sonnet 5.5`, as the orchestrator's brief asked. The plan
   text said Opus 5.5.
5. **[Note] The before-shasums saved to the scratchpad failed to write** because of how the shell split the file
   list. The before-state had already been checked against the plan's four figures at the start, and it is the
   committed copy, which the identity check read straight from git.

No auto-fixes to the app were needed. No app code, component, database reader or migration was touched.

## Production steps (the founder's; nothing was pushed, migrated or seeded)

No migration is needed: the `blanks` table already has every column (migration 0020, live since 2026-12-15).

1. **Push and let Vercel deploy.** No app code changed, so the order is safe either way. Until the seed runs, the
   live site keeps reading the database's current rows.
2. **Write your connection file** from the production branch's connection details in Neon's console, as before.
3. Run `SEED_ENV_FILE=<file> npx --no-install tsx scripts/seed-blanks.ts`, then the same command with `--check`.
   Expect **"file-backed: 200 of 230 carry curves"** (it read 142 of 230 before) and **"matching the shipped
   catalogue exactly: 230 of 230"**.
4. **Delete the file.**

## Known Stubs

None.

## Self-Check: PASSED

- Files found: match-millennium.ts and its test, the generator, the generated file, the review report.
- Commits found: 232f3727, 230554a5, 836b88c7.
- No maker's file is staged, committed or named (`git status --porcelain | grep -c 3D_blank_files` read 0 before
  every commit). No file name or designer name appears in the report, the commit messages or this summary.
- Unrelated work left untouched: marketing/README.md, brand/inter/dtf-shirt/, marketing/email/.
