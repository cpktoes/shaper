---
phase: 26-pro-files-built-on-the-server
plan: 02
subsystem: pro-files
status: complete
tags: [pro-files, step, dxf, brd, design-surface, route-handler, streaming, vitest, playwright]

requires:
  - phase: 26-pro-files-built-on-the-server
    plan: 01
    provides: "POST /api/pro-files and its ordered steps (serveProFile), the ProFile and ProFileBuilder shapes, the one naming rule (proFileName), the streamed answer, the digest fixture and the script that writes it"
  - phase: 20-premium-branding
    provides: "cadStep and cadDxf, the STEP and 3D .dxf writers, used on the server unchanged"
  - phase: 16-3d-board-and-cnc-export
    provides: "brdFile, the board-file writer, used on the server unchanged"
provides:
  - "lib/export/design-surface.ts: designSurface(fields), the one chain from a board's settings to its surface, used by the route and the Community Board Shop"
  - "lib/pro-files/cad-files.ts: stepFile(fields, stamp), dxfFile(fields) and stepStamp(nowMs)"
  - "lib/pro-files/brd-file.ts: brdProFile(fields) and BRD_MIME"
  - "lib/export/brd-read-client.ts (readBrdText, BrdRead, BrdReadKnot) and lib/export/brd-notes.ts (brdBottomStations, brdFileBottom, brdLeavesChannelsOut, brdTailWrittenSquare): the two parts of the board-file code the page keeps, each free of the writer"
  - "the route's builders list now holds all four kinds: long-sheet, step, dxf, brd"
  - "lib/pro-files/__fixtures__/browser-file-digests.json gains step (19), dxf (19) and brd (84): what the browser's own way made, recorded before that way is removed"
affects: [26-05, 26-07, 26-09]

actuals:
  tokens: 23200   # chars/4 over the hand-written diff (about 92,900 characters); the digest fixture is left out
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "One pure chain (designSurface) from a board's settings to its surface; every server-made file and the Shop's wire board start from it"
    - "A builder under lib/pro-files/ is a thin file: the shared chain, then the browser's own writer called exactly as the page called it, then a ProFile"
    - "A file's bytes are held to the browser's by a digest recorded from a separately written road (the design store written out memo by memo, then the page's own call)"
    - "A part of a module the browser must keep is moved to a small file of its own and handed on from the old one with export … from, so no importer changes; a source test walks the imports to prove the small file never reaches the writer"

key-files:
  created:
    - lib/export/design-surface.ts
    - lib/export/design-surface.test.ts
    - lib/export/brd-read-client.ts
    - lib/export/brd-notes.ts
    - lib/export/brd-split.test.ts
    - lib/pro-files/cad-files.ts
    - lib/pro-files/brd-file.ts
    - lib/pro-files/bytes-identity.test.ts
    - lib/pro-files/whole-file.test.ts
    - e2e/pro-file-kinds.spec.ts
  modified:
    - app/api/pro-files/route.ts
    - lib/export/brd.ts
    - lib/shop/shop-wire.ts
    - lib/shop/shop-source.test.ts
    - scripts/extract-phase26-file-digests.ts
    - lib/pro-files/__fixtures__/browser-file-digests.json

key-decisions:
  - "ProFileBuilders and serveProFile are unchanged: plan 26-01's builder input already carries nowMs, so the STEP's time needed no widening. lib/pro-files/serve.ts and serve.test.ts were not touched."
  - "A server-made STEP is stamped with the time of the request (stepStamp: UTC, to the second). It differs from the file the browser saved in that one header line and nothing else."
  - "The Shop's source rule (no Shop file imports lib/export) now allows exactly one file, the shared chain, from exactly one Shop file, and checks the chain imports only lib/geometry"
  - "The byte-identity test reads the recorded STEP time from the record itself (each row's stamp) and does not import the script"
  - "The largest board in the tests is hand-set (no blank): the research's own largest case"

patterns-established:
  - "designSurface is not a server-only file: the browser may load it (the Shop's worker does). The writers behind it are what must leave the browser in 26-05."

requirements-completed: [SRV-01]  # copied from the plan. SRV-01 is still not finished: the server now makes all four files, but the 3D page still makes its own in the browser until 26-05 moves its buttons over and removes the browser's builders.

coverage:
  - id: D1
    description: "One chain turns a board's settings into its surface; on all 151 fixture boards it equals the 3D page's own, to the last bit; the Shop uses it"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/export/design-surface.test.ts; lib/shop/shop-wire.test.ts (unedited); lib/shop/shop-source.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "The server's STEP and 3D .dxf are the browser's files to the byte (19 boards each); its .brd is the 3D page's Export to the byte (84 boards)"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/pro-files/bytes-identity.test.ts against lib/pro-files/__fixtures__/browser-file-digests.json"
        status: pass
    human_judgment: false
  - id: D3
    description: "A 12'0\" by 31\" board with every bottom cut and eight channels: its STEP and 3D .dxf, each over 4.5 MB, come back whole through the route's stream with no Content-Length"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/pro-files/whole-file.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/pro-file-kinds.spec.ts (desktop, webpack dev server)"
        status: pass
    human_judgment: false
  - id: D4
    description: "With the switch off a signed-out visitor gets the .brd; the STEP, the 3D .dxf and the long sheet each answer 401 with err:signin (D-07)"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/pro-file-kinds.spec.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "The reader and the notes live apart from the board-file writer, and the writer still hands out every name it did"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/export/brd-split.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "Vercel streams an answer past 4.5 MB"
    requirement: SRV-01
    verification:
      - kind: backstop
        ref: "the founder's Preview look on a 12'0\" board (D-18), end of phase"
        status: pending
    human_judgment: true
---

# Phase 26 Plan 02: The STEP file, the 3D .dxf and the .brd, made on the server

**The server can now make all four Pro files. Export STEP File, Export 3D .dxf File and Export .brd File join the One Long Sheet behind the one route, each made from the board the page sends, and each is the same file the browser makes today: checked byte for byte on 19 boards for the STEP and the 3D .dxf, and on 84 boards for the .brd.**

## Read this first

- **Nothing a shaper sees has changed.** The 3D page still makes its own files in the browser. Its buttons move over to the server in plan 26-05; this plan built and proved what they will ask for.
- **Nothing touched production, and this plan used no database.** No push, no merge, no deploy.
- **Nothing under `lib/geometry/` changed**, and no package was added.
- **One thing is different in a server-made STEP file, on purpose (the plan's ruling):** the time written in its header. The browser wrote one fixed time into every STEP; the server writes the time of the request. A test shows that is the only line that differs.
- **One thing I changed that the plan said would not change:** a second file under `lib/shop/`, the Shop's source rule (`shop-source.test.ts`). The plan's own ruling (D-05) broke that rule, so the rule had to be amended. Details under Deviations.
- **Still unproven on this machine:** that Vercel itself lets a 25 MB file through. The route streams it with no length named, which is what Vercel's limits page asks for, but only the founder's Preview look on a 12'0" board (D-18) proves Vercel's side.

## Performance

- **Duration:** about 67 minutes
- **Started:** about 2026-12-23T11:08Z (not recorded at the first step; taken from the first command's time)
- **Completed:** 2026-12-23T12:15:17Z
- **Tasks:** 3 of 3
- **Files:** 10 created, 6 modified

## What each kind returns

The three things the plan asked this page to say.

**1. File names and counts.** Every name is the board's name made safe for any computer (`boardFileStem`) plus the kind's ending, and each equals `proFileName` for the kind, which is what the page's done line will read.

| Kind | File name | Content type | Counts in the answer's cookie |
| --- | --- | --- | --- |
| `step` | `<board>.step` | `application/step` | one: the solid's cross-sections (`ok:210`) |
| `dxf` | `<board>-3d.dxf` | `application/dxf` | two: the wireframe's slices, then the mesh's faces (`ok:50:84446`) |
| `brd` | `<board>.brd` | `application/octet-stream` | one: the file's cross-sections, not counting its two empty ends (`ok:20`) |
| `long-sheet` (26-01) | `<board>-long-sheet.pdf` | `application/pdf` | none (`ok`) |

The example figures are the test board `shortboard|asis|hard`'s own (the Shortboard as its card opened it when the test boards were recorded). `Fish 5'10"` saves as `Fish 5'10.step`, `Fish 5'10-3d.dxf` and `Fish 5'10.brd`. The writers' own names and `proFileName` agreed on every board, so the one naming rule from 26-01 is right as it stands.

**2. How many boards each kind's digests cover.**

| Kind | Boards | Which |
| --- | --- | --- |
| `step` | 19 | every eighth of the 151 fixture boards, in fixture order |
| `dxf` | 19 | the same 19 |
| `brd` | 84 | the same 19, plus every board with a swallow tail (38 of the 151) or a quad fin setup (37 of the 151) |
| `long-sheet` (26-01) | 163 sheets | unchanged; re-running the script wrote the same 163 digests |

All 19 + 19 + 84 matched on the first comparison. Neither road needed a correction and the fixture was never touched by hand.

Of the 84 .brd rows: 28 are boards with channels (left out of the file), 38 have a swallow (written as a square tail), 37 are quads (no fins written yet), 47 are not quads (a test reads one thruster's file back and finds its fins and fin system written, and one quad's and finds none), 13 have channels and a swallow together, and 8 have none of the three. The 84 rows hold 56 different files: several boards differ only in how many channels they have, and since the file leaves channels out those boards are, correctly, one and the same file.

**3. Changes to `ProFileBuilders`: none.** Plan 26-01 already hands every builder `{ fields, system, brandLogo, nowMs }`, so the STEP's time needed nothing new. `lib/pro-files/serve.ts` and `lib/pro-files/serve.test.ts` are untouched, and the order of the route's steps is exactly as 26-01 left it. The route's list is now:

```ts
builders: {
  "long-sheet": ({ fields, system, brandLogo }) => longSheetFile(fields, system, brandLogo),
  step: ({ fields, nowMs }) => stepFile(fields, stepStamp(nowMs)),
  dxf: ({ fields }) => dxfFile(fields),
  brd: ({ fields }) => brdProFile(fields),
},
```

## Accomplishments

- **One chain from a board to its surface.** `designSurface(fields)` in `lib/export/design-surface.ts` is the seven steps the Shop's wire drawing ran, lifted out unchanged and in the same order. It returns the outline, the side profile, the fins as FINS places them, the board the bottom is read against, the rails, and the surface. The Shop's wire drawing now calls it. On all 151 fixture boards its surface equals, to the last bit, a second copy of the chain written out in the test.
- **The STEP and the 3D .dxf on the server**, written by the very writers the browser uses, which were not edited.
- **The .brd on the server**, made as the 3D page's Export makes it: channels left out, the surface built a second time when that changes the bottom, sections standing where the bottom changes, fins written, a swallow written square.
- **The board-file code in three parts.** Reading a board file and the notes under the Export button each live in a small file of their own, so the page can keep doing both once it stops carrying the code that writes a file. `lib/export/brd.ts` still hands out all 26 values and 7 types it did before, so no other file changed, and nothing under `lib/geometry/` was edited.
- **Every kind seen through the route** on the dev server, the 25 MB files included.

## What plans 26-05 and 26-07 need: the names as built

- `lib/export/design-surface.ts` (pure; the browser may load it): `DesignSurfaceFields`, `DesignSurface` (`{ geometry, profile, placement, board, rails, surface }`), `designSurface(fields)`.
- `lib/pro-files/cad-files.ts` (server only): `stepFile(fields, stamp)`, `dxfFile(fields)`, and one name the plan did not list, `stepStamp(nowMs)`, which turns the request's time into the STEP header's (`2026-12-23T10:09:34`, UTC). `stepFile` refuses a stamp that is not a plain date and time.
- `lib/pro-files/brd-file.ts` (server only): `brdProFile(fields)`, and one name the plan did not list, `BRD_MIME` (`application/octet-stream`).
- `lib/export/brd-read-client.ts`: `readBrdText`, `BrdRead`, `BrdReadKnot`. It imports nothing at all.
- `lib/export/brd-notes.ts`: `brdBottomStations`, `brdFileBottom`, `brdLeavesChannelsOut`, `brdTailWrittenSquare`. It imports only from `lib/geometry/`.
- For 26-05's preview: the page draws it from the server's bytes with `brdPreview(readBrdText(unscrambleBrd(bytes)))`. Note that `lib/export/brd-scramble.ts` (the unlocking) is needed by the page too and still sits beside the writer; and `lib/export/brd-preview.ts` still imports the writer today (`brdFileWithPreview`), so 26-05 has that file to split.
- The digest fixture's `brd` rows also record the three notes the page worked out for each board (`swallowNote`, `channelsNote`, `quadNote`), which 26-05 can hold its own notes to.
- The digest script, `scripts/extract-phase26-file-digests.ts`, imports the page's own export function (`makeBrdExport` in `components/3d/export-cnc.ts`). When 26-05 removes that function the script can no longer run; that is expected, since its job is to record the browser's way before it goes. No test imports the script, so removing or trimming it breaks nothing.

## Test results

| Gate | Result |
| --- | --- |
| `npx vitest run lib/export/design-surface.test.ts lib/pro-files lib/shop lib/export/cad-files.test.ts` plus the three source guards (Task 1) | exit 0, 36 files, 749 tests |
| `npx vitest run lib/export lib/pro-files lib/models lib/geometry/brd-fins.test.ts lib/geometry/brd-bottom.test.ts lib/geometry/brd-fit.test.ts` (Task 2) | exit 0, 50 files, 2,046 tests, on its second run (see below) |
| `npx vitest run lib/pro-files lib/export/design-surface.test.ts` (Task 3) | exit 0, 10 files, 233 tests |
| `npx next typegen`, `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (three warnings, all in two files this plan did not touch) |
| `IS_WEBPACK_TEST=1 PW_PORT=3142 npx playwright test e2e/pro-file-kinds.spec.ts --project=desktop` | `EXIT 0`, 6 passed |
| `IS_WEBPACK_TEST=1 PW_PORT=3142 npx playwright test e2e/pro-file-route.spec.ts e2e/pro-files.spec.ts e2e/three-d-export.spec.ts --project=desktop` | `EXIT 0`, 25 passed, 3 skipped (three phone-only tests in `three-d-export.spec.ts` that skip themselves on a computer) |
| `npm test` | `EXIT 0`; `Test Files  374 passed (374)`; `Tests  18538 passed | 2 skipped (18540)` |

`git status --short -- lib/geometry package.json package-lock.json` prints nothing, after every task and at the end.

**The digest script**, run from the repository root with `npx --no-install tsx scripts/extract-phase26-file-digests.ts`. Its last line after Task 1:

```
wrote 163 long-sheet, 19 step and 19 dxf digests (151 boards) to lib/pro-files/__fixtures__/browser-file-digests.json
```

and after Task 2:

```
wrote 163 long-sheet, 19 step, 19 dxf and 84 brd digests (151 boards) to lib/pro-files/__fixtures__/browser-file-digests.json
```

### Two runs that did not pass the first time, and why

Three executors were working on this machine at once. Each time I looked, its load average read between 12 and 65.

- **Task 2's unit run failed once: 10 tests of 2,539.** Nine were five-second timeouts and one was a check that a fit finishes "well inside a second" (it took 1.14 s). I had also started a lint and a type check of my own beside it, which made the load worse. Eight of the ten were in six files this plan did not write (`brd.test.ts`, `cad-files.test.ts`, `brd-fit.test.ts`, `design-snapshot.test.ts`, `rack-stand-in.test.ts`, `surface-report.test.ts`). Run again one file at a time with nothing else of mine running, all six passed (668 tests). **The other two were in my own new test** (`bytes-identity.test.ts`): two tests that each build two board files had been left on the default five-second limit. That was a real fault in my test and not only the load, so I gave every test in that group a two-minute limit. The plan's exact command then passed (the row above).
- **One type check answered exit 2** with "file not found" for four generated files under `.next/dev/types/`. I had run it while my own Playwright dev server was running and rewriting those files. It said nothing about the code, so I did not count it. Run again with the server down, after `npx next typegen`, it answered exit 0.

## Task Commits

1. **Task 1: one chain from a board's settings to its surface, and the STEP and 3D .dxf made from it on the server** - `516fe7e2` (feat)
2. **Task 2: the .brd made on the server, and the two small pieces the page keeps** - `3a3b06ca` (feat)
3. **Task 3: every kind seen through the route in a browser run** - `1b106522` (test)

One commit per task, as the plan rules. Tasks 1 and 2 are marked test-first: the surface test and the split test were each written and seen to fail before the code they hold existed, but the plan's one-commit rule means there is no separate failing-test commit in the history.

## Decisions Made

- **The server's STEP carries the request's time.** `stepStamp(nowMs)` writes UTC to the second. Because that time goes inside a quoted string of the file, `stepFile` refuses anything that is not a plain date and time before a file is written.
- **The .brd builder builds the board's surface, then builds it again for a board with channels**, exactly as the page does and as the plan says. That costs a board with channels about an eighth of a second more than strictly needed. Kept, because it is the page's own road step for step.
- **The byte-identity test reads the STEP's recorded time from the record.** The plan pictured the test importing `DIGEST_STEP_STAMP` from the script. The script writes the fixture when it is loaded, and it imports the page's export code that 26-05 removes, so a test that imported it would rewrite the fixture on every run and break when that code goes. The script still exports the constant, writes it beside every STEP digest, and the test hands the server's builder that recorded value, so both sides use the same one.
- **The largest board is hand-set** (no blank): the research's own largest case, 12'0" by 31" with a Teardrop Nose Concave, an Early Double Concave, a Spiral Vee and eight channels. Its 3D .dxf is 26.0 MB (144,502 faces) and its STEP 24.7 MB (350 cross-sections).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The Shop's source rule forbade the very import the plan ordered**
- **Found during:** Task 1, the first run of `lib/shop`.
- **Issue:** `lib/shop/shop-source.test.ts` (Phase 21) has a rule, "no Shop file imports `lib/export`", whose purpose is that the Shop never reaches the CAD and board-file writers. The plan's ruling D-05 puts the shared chain at `lib/export/design-surface.ts` and has the Shop's wire drawing call it. The two cannot both hold. Moving the chain into `lib/geometry/` was not open to me (D-15: nothing there changes, and 26-05 and 26-07 read the planned path).
- **Fix:** the rule now allows exactly one file from `lib/export`, the shared chain, from exactly one Shop file, `lib/shop/shop-wire.ts`; and it gained a second check, that the chain itself imports from `lib/geometry/` and nowhere else, so no writer can be reached through it. The rule's purpose is kept and is now checked more directly than before.
- **What this contradicts:** Task 1's acceptance line "`git diff --stat HEAD~1 -- lib/shop` shows `shop-wire.ts` as the only file changed there". Two files changed there. The Shop's own wire test (`shop-wire.test.ts`) was not edited, as the plan requires.
- **Files modified:** lib/shop/shop-source.test.ts
- **Commit:** 516fe7e2

**2. [Rule 2 - Missing check] A STEP's time is checked before it is written into the file**
- **Found during:** Task 1.
- **Issue:** the writer puts the time between quotes in the file's header as it is given. The route only ever hands it the server's own clock, but nothing stopped a later caller from handing `stepFile` text with a quote in it.
- **Fix:** `stepFile` throws unless the time is a plain `YYYY-MM-DDTHH:MM:SS`. The writers themselves were not edited.
- **Files modified:** lib/pro-files/cad-files.ts (and a test row in bytes-identity.test.ts)
- **Commit:** 516fe7e2

**3. [Rule 1 - Bug] Two of my own tests had no time limit of their own**
- **Found during:** Task 2's unit run (above).
- **Fix:** every test in "the .brd builder" group has a two-minute limit.
- **Files modified:** lib/pro-files/bytes-identity.test.ts
- **Commit:** 3a3b06ca

### Other differences

- **`lib/pro-files/serve.ts` and `serve.test.ts` are in the plan's file list and were not changed.** The plan made that change conditional ("if `ProFileBuilders` cannot hand a builder the time"), and it can. That the route's answer carries a STEP's one count and a .dxf's two is tested in `whole-file.test.ts`, through `serveProFile` itself.
- **The plan's wording "`stepFile(fields, stamp)` ... a `ProFile`" matches what was built.** Where the plan and 26-01 could have differed (the builder's single object argument, `nowMs` as a function in the deps), I followed what 26-01 built, as ruled; nothing needed to bend.
- **The browser spec asks the route with its own small function** (a three-minute limit) and not the helper's `postProFile` (one minute), because the dev server compiles the route on the first ask and the largest board follows. The helper file was not edited.
- **`.planning/WINDOWS.md` was not touched:** this plan left no stub, no skipped test and no check it could not run. STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.

## What the evidence does and does not show

- **The files are the same files.** This is shown directly: digests of the browser's own road against the server's, for 19, 19 and 84 boards.
- **The Shop's wire drawing is unchanged.** This is shown indirectly, by two things: its own test passes with no edit, and the surface it now draws from equals the old chain's on all 151 fixture boards. I did not compare a wire drawing before and after, pixel for pixel.
- **A 25 MB file arrives whole** through the route's own code and through this machine's dev server. Not shown: Vercel's side (the founder's Preview look, D-18), and a production build (this plan ran no production-build spec; 26-01's proved the route loads there).
- **A signed-out visitor is counted per connection** (D-16) was proven in 26-01 and is not re-proven here; this plan shows only that their .brd is answered and their other three kinds are refused.
- **The browser run is the desktop project only**, as the plan says: it speaks to the route with no screen, so a phone project would send the same request.

## Issues Encountered

- The split test's own import walker stopped on a `.json` data file the first time it ran (a preset data file two steps from the writer). It now treats a data file that is really there as carrying no code, and still fails on a name that resolves to nothing.
- The first idea for the split test's "the walk can find the writer" case used `lib/export/brd-preview.ts`, which 26-05 will split. It uses the server's own builder instead, which will always reach the writer.

## Known Stubs

None.

## Threat Flags

None beyond the plan's own threat model. The three new kinds ride the existing route through 26-01's steps unchanged (T-26-01, T-26-06, T-26-16, T-26-17, T-26-07). One public page, the Shop, now runs the shared chain, which the plan's trust boundaries name.

## User Setup Required

None.

## Next Phase Readiness

- 26-05 can move the 3D page's three buttons to the route: every kind answers, with the names and counts above.
- 26-05 has the two small files it needs to keep reading a board file and writing its notes without the writer, and one more file to split (`lib/export/brd-preview.ts`).
- The founder's Preview look on a 12'0" board (D-18) is still the proof that Vercel lets the big files through.

## Self-Check: PASSED

- Every file under key-files exists on disk (checked by name).
- Commits `516fe7e2`, `3a3b06ca` and `1b106522` are in `git log`.
- `git status --short -- lib/geometry package.json package-lock.json` prints nothing; no commit deleted a file; STATE.md, ROADMAP.md and REQUIREMENTS.md are unchanged since the base commit.
