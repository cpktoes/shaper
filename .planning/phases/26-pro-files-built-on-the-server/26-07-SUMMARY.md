---
phase: 26-pro-files-built-on-the-server
plan: 07
subsystem: pro-files
status: complete
tags: [pro-files, step, dxf, brd, long-sheet, import-graph, source-test, production-build, playwright, vitest]

requires:
  - phase: 26-pro-files-built-on-the-server
    plan: 02
    provides: "lib/export/brd-read-client.ts and lib/export/brd-notes.ts (the reader and the notes, each free of the writer); the server's builders under lib/pro-files/; the digest fixture and its script"
  - phase: 26-pro-files-built-on-the-server
    plan: 04
    provides: "the Print Template window's long sheet asked of the server (no builder import left in the dialog)"
  - phase: 26-pro-files-built-on-the-server
    plan: 05
    provides: "the 3D page's three export buttons asked of the server; use-cad-files.ts and its worker left unused"
provides:
  - "lib/export/pro-files-source.test.ts: a walk of the browser's whole import graph. SERVER_ONLY_BUILDERS (no browser file may reach them) and STAYS_IN_THE_BROWSER (the walk must reach them), the two lists a later phase edits"
  - "lib/export/brd-write-preview.ts: brdFileWithPreview, the writer and the preview together, for the tests and the digest script"
  - "lib/export/brd-preview.ts and lib/export/brd-read.ts no longer have the board-file writer behind them"
  - "components/3d/export-cnc.ts holds saveBrdExport alone"
  - "e2e/prod/pro-files-chunks.spec.ts: BUILDER_MARKERS, the built files searched for each builder's own text"
  - "e2e/prod/pro-file-route.spec.ts: a signed-out visitor's .brd through a production build, byte for byte the writer's"
affects: [26-08, 26-09]

actuals:
  tokens: 14200   # chars/4 over the added lines of the whole diff (56,788 characters)
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A source rule about what the browser carries is a walk of the import graph from every file marked for the browser and every worker, by every kind of road (import, export from, import(), require(), new URL(…, import.meta.url)), not a look at one file's own imports"
    - "A walk is held honest three ways: a list of modules it MUST reach, a count of where it starts, and the same walk started from the server shown to find the builders"
    - "A road the walk cannot read (a computed import, a worker from an unwritten address) fails the suite; it never passes as no road"
    - "A built-file search holds each marker to two things: found on the server side (so the search can see it), found nowhere on the browser side"

key-files:
  created:
    - lib/export/brd-write-preview.ts
    - e2e/prod/pro-files-chunks.spec.ts
  modified:
    - components/3d/export-cnc.ts
    - lib/export/brd-preview.ts
    - lib/export/brd-read.ts
    - lib/export/brd-preview.test.ts
    - lib/export/brd-split.test.ts
    - lib/export/pro-files-source.test.ts
    - lib/export/cad-files.ts
    - scripts/extract-phase26-file-digests.ts
    - e2e/prod/pro-file-route.spec.ts
  deleted:
    - components/3d/use-cad-files.ts
    - components/3d/cad-files.worker.ts

key-decisions:
  - "The walk does not follow a file of Server Actions (\"use server\") past the file itself: a page that imports one gets only the actions' addresses, and the framework keeps the file's code on the server. A builder that was itself marked that way would still be reported."
  - "Roots are every file whose first statement is the browser directive, wherever it sits, and every worker. All 189 found today are under app/ and components/."
  - "The long sheet's marker in the built-file search is a property name (shopSlot), not a caption: the builder writes no words of its own, its captions live in lib/geometry/template.ts, which the free prints load too."
  - "lib/export/brd-preview.ts takes only the reader's types from lib/export/brd-read-client.ts. Once brdFileWithPreview moved out, the preview's file calls no reader at all."

requirements-completed: [SRV-01]  # copied from the plan. This plan closes SRV-01's second success criterion (the free app no longer carries the code). The founder's Preview and real-device checks (D-14, D-18) are still to come in 26-09.

coverage:
  - id: D1
    description: "No file a browser loads, and no worker, can reach the STEP writer, the 3D .dxf writers, the board-file writer, the long sheet's builder or anything under lib/pro-files/ but its shared words, by any kind of import"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/export/pro-files-source.test.ts (the walk: 189 starting files, 2 workers, 467 files reached)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The walk sees every kind of road: a direct import, two hops, a lazy import(), a worker by address, and a type-only import that passes; a road it cannot read is reported"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/export/pro-files-source.test.ts (twelve invented cases); the same test run on a copy of the tree as it stood before this plan failed with the real roads printed"
        status: pass
    human_judgment: false
  - id: D3
    description: "The free prints, the app's own board file, opening a .brd and the Shop's wire drawing stay in the browser, named one by one"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/export/pro-files-source.test.ts (STAYS_IN_THE_BROWSER, twelve modules)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The Board file preview and the forgiving reader no longer have the writer behind them; the preview still draws from a file's bytes and opening a .brd is unchanged"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/export/brd-split.test.ts; lib/export/brd-preview.test.ts (unchanged but for one import)"
        status: pass
      - kind: e2e
        ref: "e2e/three-d-export.spec.ts, e2e/brd-home-weight.spec.ts (desktop, webpack dev server)"
        status: pass
    human_judgment: false
  - id: D5
    description: "In a production build each builder's own text is in the server's files and in none of the browser's; no script the free 3D page or the free print window loads carries one"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/prod/pro-files-chunks.spec.ts (a webpack build and a Turbopack build)"
        status: pass
    human_judgment: false
  - id: D6
    description: "A production build hands a signed-out visitor a whole .brd, byte for byte the writer's, and refuses the same visitor a STEP"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/prod/pro-file-route.spec.ts (iphone, android, desktop)"
        status: pass
    human_judgment: false
---

# Phase 26 Plan 07: The code that makes a Pro file, taken out of the browser's reach

**The free app no longer carries the code that builds a STEP file, a 3D .dxf, a .brd or a One Long Sheet. Nothing a shaper's browser downloads can make one, whatever he does with the developer tools: the only way to a Pro file is to ask the server, which checks the account first. A test now walks every file the browser can load and fails, naming the path, if one of them could ever reach that code again.**

## Read this first

- **Nothing a shaper sees has changed.** Export .brd File still opens the Board file preview and saves the same file. The free prints (Full Sized Template, Overview Sheet, Paper Saver, the order form), Save board as file… and Open a board file… all still run in the browser, and the test names each one so a later change cannot forbid them by accident.
- **Two files are deleted and two page functions removed.** All four are listed under "What was deleted", each with why it is safe.
- **`exportForCnc` is gone, and CLAUDE.md's Layout note should say so when the phase closes.** Details under "For CLAUDE.md".
- **The walk found no module on the wrong side of either list.** One thing it showed about the tree before this plan is worth knowing; see "What the walk found".
- **Nothing touched production.** No push, no merge, no deploy, no database command. `npx --no-install vercel env run` was used three times, for the two production builds and the production browser runs only, and it worked each time.
- **Nothing under `lib/geometry/` or `lib/pro-files/` changed**, no package was added, and the recorded file digests did not change.

## Performance

- **Duration:** about 42 minutes
- **Started:** 2026-12-23T13:34:22Z
- **Completed:** 2026-12-23T14:16Z
- **Tasks:** 2 of 2
- **Files:** 2 created, 9 modified, 2 deleted

## What was deleted

| Path | What it was | Why it is safe |
| --- | --- | --- |
| `components/3d/use-cad-files.ts` (whole file) | The hook that built the STEP file and the 3D .dxf ahead, in the background, whenever a premium 3D page's board changed | Nothing imports it. Plan 26-05 moved both buttons to the server and left this file unused. A search of `app`, `components`, `lib`, `e2e` and `scripts` finds its name only in comments and in the test that now holds it gone. |
| `components/3d/cad-files.worker.ts` (whole file) | The background worker that hook started | Its one caller was the hook above. Nothing else names its address. |
| `makeBrdExport` in `components/3d/export-cnc.ts` (a function) | The page's own .brd maker | The 3D page asks the server for the file since 26-05. Its last caller was the digest script, which now calls what `makeBrdExport` called, with the same arguments, and wrote the same digests. |
| `exportForCnc` in `components/3d/export-cnc.ts` (a function) | The old "Export for CNC…" zip of the DXF, STL and text set | No button has called it since 2026-11-10. No test file existed for either page function alone, so no test was removed. |

No test of a writer in `lib/export/` was removed or edited. The writers themselves (`step.ts`, `dxf.ts`, `cad-files.ts`, `cnc-files.ts`, `stl.ts`, `xyz.ts`, `zip.ts`, `brd.ts`) all stay, with their tests, for the server. Both commits were checked for deletions afterwards: the first shows exactly the two files above, the second none.

## For CLAUDE.md

The Layout note says: "The DXF, STL and XYZ writers stay in `lib/export/`, tested and no longer offered." That sentence is still true, but the page function that zipped them, `exportForCnc`, is removed. While it stayed, every 3D page carried the 3D .dxf's writer, which is now a Pro file's code. Suggested wording when the phase closes:

> The DXF, STL and XYZ writers stay in `lib/export/`, tested and no longer offered; since Phase 26 no page can reach them (the page function that zipped them is gone), and if the zip ever comes back the server makes it like the other Pro files.

The same note could add one line on the rule itself: the STEP file, the 3D .dxf, the .brd and the One Long Sheet are made by the server (`app/api/pro-files/route.ts`), and `lib/export/pro-files-source.test.ts` holds every file a browser loads away from the code that writes them.

## What the walk found

**On the tree as it is now:** 189 starting files (every file marked for the browser; all are under `app/` and `components/`), 2 background workers (`components/setup/brd-look.worker.ts`, which opens a .brd from disk, and `components/shop/shop-wire.worker.ts`, the Shop's wire drawing), and 467 files reached out of 595 walked. Fifteen files of Server Actions are reached and not walked through. No road it met was unreadable. No builder is reached.

**No module is on the wrong side of a list.** Every module the plan called a builder is unreachable from the browser, and every module it said must stay is reached. Three things the lists do not name, for the record:

- `lib/export/brd-scramble.ts` (with `des.ts` and `md5.ts` behind it) is reached by the browser and is on neither list. That is right: the page needs it to unlock a board file before reading it (26-02 said so). It can lock as well as unlock, but locking is not writing a board; the writer is `brd.ts`.
- From `lib/pro-files/` the browser reaches `protocol.ts` and nothing else.
- `lib/export/brd-write-preview.ts` is described in the plan as "for the server and the tests only". As built, the server's route does not use it (it writes a board file with the writer itself). Its callers are `lib/export/brd-preview.test.ts` and the digest script.

**On the tree as it stood before this plan,** the same test, run on a scratch copy, failed and printed eight roads. Seven went through the old background worker to the CAD writers. The eighth is the one worth knowing:

```
components/setup/brd-look.worker.ts  —import→
    lib/export/brd-look.ts  —import→
    lib/export/brd-fit-preview.ts  —import→
    lib/export/brd-preview.ts  —import→
    lib/export/brd.ts
```

So until now, opening any .brd from disk on the home page also loaded the code that writes one, through the preview's file. It no longer does. That worker's download is smaller by the writer, and the phase research (section on the iPhone preview tests that stall under the webpack test server) had named exactly this split as worth doing; whether it helps those tests is for the full suite at the phase gate to show.

## The walk, as built

`lib/export/pro-files-source.test.ts`, first two describes. The two lists a later phase edits sit at the top of the file.

- **`SERVER_ONLY_BUILDERS`**: `lib/export/step`, `dxf`, `cad-files`, `cnc-files`, `stl`, `xyz`, `zip`, `brd`, `brd-write-preview`, and `components/template/build-long-sheet-pdf`. Beside it `SERVER_ONLY_FOLDERS` says every file under `lib/pro-files/` is server-only except `protocol`.
- **`STAYS_IN_THE_BROWSER`**: `components/template/build-template-pdf`, `build-overview-pdf`, `build-strip-pdf`, `build-brd-overview-pdf`, `components/print-sheets/sheet-pdf`, `lib/models/board-file`, `lib/export/brd-read`, `brd-read-client`, `brd-notes`, `brd-preview`, `design-surface`, `lib/pro-files/protocol`.
- **Roads followed:** `import … from`, `export … from`, a bare `import "…"`, a lazy `import("…")`, `require("…")`, and `new URL("…", import.meta.url)`. An import that brings in only types is not a road (the whole statement marked `type`, or every named piece marked so).
- **Never passed over:** a lazy import of a computed name, a worker started from an address not written out beside it, a `new URL(…, import.meta.url)` whose file is worked out at run time, and any import statement the strict reader does not recognise, each fail the suite. An import that names no file is an error.
- **Held honest:** more than fifty starting files and at least one worker; the twelve modules that must be reached; and the very same walk, started from `app/api/pro-files/route.ts`, shown to reach every named builder (all but `brd-write-preview`, which is shown to have the writer behind it).

The D-17 group (the CAD writers carry no conversion) and the six tests about the Print Template window's guards (WR-03) are kept word for word. The group about the old worker (WR-04) is replaced by tests that the two deleted files do not exist and that the page's Save for a board file imports only a type from `lib/export`.

`lib/export/brd-split.test.ts` gained a group: `brd-preview.ts` and `brd-read.ts`, followed to the end with type imports followed too, never reach `brd.ts`; the writer and the preview meet in `brd-write-preview.ts` alone.

## The four markers

`e2e/prod/pro-files-chunks.spec.ts`, `BUILDER_MARKERS`. Each was checked across `app/`, `components/` and `lib/` to sit in its builder's file and no other.

| Builder | Marker | What it is | Found in (webpack build) | Found in (Turbopack build) | Browser files holding it |
| --- | --- | --- | --- | --- | --- |
| The STEP writer | `MANIFOLD_SOLID_BREP` | The STEP entity that makes the board one solid | `.next/server/app/api/pro-files/route.js` | `.next/server/chunks/_0f5b7c5._.js` | 0 |
| The 3D .dxf writer | `$INSUNITS` | The DXF header variable that says millimetres | the same file | the same file | 0 |
| The board-file writer | `noseAngelWings` | A machine field of AkuShaper's format, in that program's own spelling | the same file | the same file | 0 |
| The long sheet's builder | `shopSlot` | The name of the slot the builder places its two shop lines in | the same file | the same file | 0 |

The webpack build's search read 124 server files and 103 browser files; the Turbopack build's, 289 and 91. In each, every marker was in exactly one server file and no browser file. The browser check (the free 3D page with its Board file preview opened, then the free Print Template window) fetched and searched every one of the app's scripts those pages loaded: 55 of 55 under webpack, 41 of 41 under Turbopack, on each of the three device profiles, and none carried a marker.

**Why the long sheet's marker is a name and not a caption.** The plan asked for a string the built code must keep. The long sheet's builder writes no words of its own: its captions live in `lib/geometry/template.ts`, which the free prints load too, so by the plan's own rule nothing there can be a marker. `shopSlot` is a property's name, which a minifier keeps, and no other file in the app uses it. The spec holds it to the same two checks as the others, so if a bundler ever did rename it, the test would fail on the server side and say the marker must be replaced.

## Test results

| Gate | Result |
| --- | --- |
| `npx next typegen` | `✓ Types generated successfully` |
| `npx tsc --noEmit` | exit 0 (after Task 1, and again after Task 2's specs) |
| `npm run lint` | exit 0, `0 errors, 3 warnings` (all three in two test files this plan did not touch) |
| `npx vitest run lib/export lib/pro-files components lib/models` (Task 1) | exit 0; 150 files passed; 5,033 passed, 2 skipped |
| `lib/export/pro-files-source.test.ts` alone | 43 passed (it held 17 before) |
| `npx --no-install tsx scripts/extract-phase26-file-digests.ts` | `wrote 163 long-sheet, 19 step, 19 dxf and 84 brd digests (151 boards) …`; `git diff --stat -- lib/pro-files/__fixtures__` printed nothing |
| `IS_WEBPACK_TEST=1 PW_PORT=3147 npx playwright test e2e/three-d-export.spec.ts e2e/pro-files.spec.ts e2e/long-sheet.spec.ts e2e/brd-home-weight.spec.ts --project=desktop` | `EXIT 0`; 48 passed, 3 skipped (the three phone-layout tests that skip themselves on a computer) |
| `IS_WEBPACK_TEST=1 PW_PROD_PORT=3197 npx --no-install vercel env run -- npm run test:e2e:prod` | `EXIT 0`; 78 passed, 9 skipped; both new specs ran on iphone, android and desktop |
| `npx --no-install vercel env run -- npx next build` (Turbopack), then the two new specs and `e2e/prod/three-d.spec.ts` against that build | build `EXIT 0`; 19 passed, 2 skipped, `EXIT 0` |
| `npm test` | `EXIT 0`; `Test Files  377 passed (377)`; `Tests  18833 passed | 2 skipped (18835)` |

`git status --short -- lib/geometry package.json package-lock.json` printed nothing after each task and at the end. Nothing listened on port 3147 or 3197 before or after each run. No test was deleted or newly skipped, nothing timed out, and nothing had to be run a second time.

## Task Commits

1. **Task 1: the builders taken out of the browser's reach, held by a walk of the whole import graph** - `3774b822` (feat)
2. **Task 2: the built app searched for the builders, and a real file through the production build's route** - `68680699` (test)

One commit per task, as the plan rules. Task 1 is marked test-first. Its failing state was seen, but not as a commit of its own: the finished test was run on a scratch copy of the tree as it stood at the base commit and failed seven tests, among them the walk with its eight roads printed (above), before it was run on the changed tree and passed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing check] A road the walk cannot read fails the suite**
- **Found during:** Task 1, writing the walk.
- **Issue:** the plan lists the roads to follow. A lazy import of a name worked out at run time, or a worker started from an address held in a variable, is none of them, and a walk that only follows what it can read would pass such a file as reaching nothing. That is the gap threat T-26-42 is about.
- **Fix:** every `import(`, `require(`, `new URL(…, import.meta.url)` and `new Worker(` in a walked file must be in the written-out form the walk follows, and every import statement must be one the strict reader recognises; anything else is reported with its file. Proven on invented files. The real tree has none.
- **Files modified:** lib/export/pro-files-source.test.ts
- **Commit:** 3774b822

**2. [Rule 1 - Bug] A doc comment named a deleted file as the writer's caller**
- **Found during:** Task 1.
- **Issue:** the header of `lib/export/cad-files.ts` said the 3D page's background worker calls it. That worker is deleted, and the comment would have sent the next reader looking for it.
- **Fix:** the comment now says the server calls it and no page does. Comment only; the D-17 test reads the file with comments stripped, and the digests did not change.
- **Files modified:** lib/export/cad-files.ts (not on the plan's file list)
- **Commit:** 3774b822

### Differences from the plan's wording

1. **`lib/export/brd-preview.ts` imports the reader's types, not `readBrdText`.** The plan says it "imports `readBrdText` and the reader's types" from `brd-read-client.ts`. Once `brdFileWithPreview` moved out, the preview's file calls no reader, so an import of `readBrdText` would have been unused. The plan's link (`brd-preview.ts` to `brd-read-client.ts`) holds through the types.
2. **`e2e/three-d-export.spec.ts` is on the plan's file list and was not changed.** It never imported `brdFileWithPreview`; it imports the preview's own functions, which did not move. It was run and passed.
3. **The walk does not go through a file of Server Actions.** The plan does not mention them. A page that imports one receives only addresses to call, and following the file's own imports would have counted server code as browser code, which could also have made a "must stay in the browser" module look reached when only the server reaches it. Fifteen such files are reached today; none leads anywhere near a builder either way. An invented case shows the rule, and shows that a builder marked that way would still be reported.
4. **Twelve invented cases, not five.** The plan's five are there. The others: a real name beside types, default and whole-module imports, `require`, the `lib/pro-files/` folder rule, Server Actions, unreadable roads, an import that names no file, and a test file or fixture never followed.
5. **A second production build, under Turbopack.** The plan asks for the production suite once, which under the worktree's switch is a webpack build. The live site is built by Turbopack, and the research had marked "Turbopack's built files can be searched this way" as an assumption, so the two new specs were also put to a Turbopack build. They passed. The worktree's `.next` folder (not in git) now holds that Turbopack build.
6. **The production .brd test sends the dev stand-in's cookie too**, because the spec's `beforeEach` adds it to every request. That cookie is dead in a production build, which is that spec's first test; the visitor is signed out either way.
7. **The old D-15 rule is replaced, not kept.** It allowed a premium page to reach the builders through a lazy import or the worker. Since Phase 26 nothing may, so the walk follows both.

## What the evidence does and does not show

- **No browser file can reach a builder.** Shown directly on the source (the walk) and on two production builds (the search). The walk reads source text with its own small parser, not the compiler's; what keeps it honest is listed under "The walk, as built". The built-file search is the independent check on it.
- **The built-file search covers what was built on this machine**, by webpack and by Turbopack. Vercel's own build of the founder's Preview is not searched by anything here.
- **The Board file preview and opening a .brd are unchanged.** Shown by `e2e/three-d-export.spec.ts` (19 desktop tests) and `e2e/brd-home-weight.spec.ts` on the desktop project only, and by the unit suites. The phone projects were not run in this plan; the code that changed for them is one moved function and two import lines.
- **A production build serves a real file.** Shown for the .brd, which needs no account. A production build cannot play a signed-in shaper, so the STEP file, the 3D .dxf and the long sheet (the 25 MB ones among them) are proven on the dev server and in the unit suite, and on Vercel by the founder's Preview look (D-18).

## Issues Encountered

- The linter refuses a variable named `module` (a Next.js rule). Four loop variables in the new test were renamed `name`.
- The session's scratch folder is shared. Before I started using a folder of my own in it, I wrote scratch files with plain names (`commit-task1.txt`, `pw-task1.log`, `head.ts`, `tail.ts`, `kept-describes.txt`, `walk.json`) and made and removed a scratch folder named `base`. `commit-task1.txt` was already there from an earlier run and is overwritten. Nothing in the repository was affected.

## Known Stubs

None. `.planning/WINDOWS.md` was not touched: this plan left no stub, no skipped test and no check it could not run.

## Threat Flags

None. Nothing here adds a way in: two files and two functions were removed, one function moved, and the rest is tests. The plan's own threats are each answered: T-26-40 (the walk, and the built files searched), T-26-41 (the writer cut out from behind the preview and the reader; `brd-split.test.ts`; type-only imports told apart), T-26-42 (the must-reach list, the root and worker counts, the walk from the route, unreadable roads reported, each marker found on the server side), T-26-43 (the free prints named in `STAYS_IN_THE_BROWSER`), T-26-SC (no install; `package.json` and the lockfile unchanged).

## User Setup Required

None.

## Next Phase Readiness

- SRV-01's second success criterion is met on the source and on a production build: the server refuses (26-01), and the free app no longer carries the code.
- For the phase gate: the full browser suite will show whether the iPhone Board file preview tests that stall under the webpack test server are helped by the home page's .brd worker no longer carrying the writer.
- For 26-09: the founder's Preview look on a 12'0" board (D-18) and his real-iPhone check (D-14) are still the proofs of Vercel's side and of one tap on a real phone.
- When the phase closes: CLAUDE.md's Layout note (above).

## Self-Check: PASSED

- Every file under key-files `created` and `modified` exists on disk; the two under `deleted` do not.
- Commits `3774b822` and `68680699` are in `git log`.
- `git diff --name-only 33572652 HEAD -- lib/geometry lib/pro-files package.json package-lock.json CLAUDE.md .planning/STATE.md .planning/ROADMAP.md .planning/REQUIREMENTS.md` prints nothing.
