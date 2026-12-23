---
phase: 26-pro-files-built-on-the-server
plan: 05
subsystem: pro-files
status: complete
tags: [pro-files, 3d, step, dxf, brd, one-tap, two-tap, offline, rate-limit, playwright]

requires:
  - phase: 26-pro-files-built-on-the-server
    plan: 02
    provides: "the route's step, dxf and brd builders; lib/export/brd-read-client.ts (readBrdText) and lib/export/brd-notes.ts (the four note helpers)"
  - phase: 26-pro-files-built-on-the-server
    plan: 04
    provides: "components/pro-files/pro-file-delivery.ts (startProFile both ways, fetchProFile), components/pro-files/pro-file-copy.ts (PRO_FILE_COPY, proFileLine), e2e/helpers/pro-files.ts (useDelivery, holdRoute, answerRoute, routeRequestsOf, becomeNewVisitor)"
provides:
  - "The 3D page's Export STEP File and Export 3D .dxf File on startProFile: made by the server at the press, Preparing… on the pressed button alone, one tap or two"
  - "Export .brd File on fetchProFile: Making the file…, then the Board file preview drawn from the server's own bytes, Save .brd File saving those bytes"
  - "CadAvailability is locked | cant-build | ready; CadLineState and CadDxfLineState are idle | preparing | ready | done | note; ExportState gains working and note"
  - "e2e/pro-files.spec.ts rewritten (13 tests); e2e/three-d-export.spec.ts re-aimed (22 tests); x-3d a visitor of its own"
affects: [26-07, 26-09]

actuals:
  tokens: 11700   # chars/4 over the added lines of the whole diff (about 46,900 characters)
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "One hook (useServerCadFile) per CAD button: the tap's job and a held file in refs, a render-phase reset to idle on a new board, system or tier, and an effect cleanup that stops the wait and drops the file"
    - "An answer is used only if its own job is still the current one: a board change, losing the tier or leaving the page makes it stale"
    - "A browser test compares a saved .brd with the board-file writer's bytes for the very board the page posted (read from the route's request log)"

key-files:
  created: []
  modified:
    - components/3d/three-d-screen.tsx
    - components/3d/three-d-controls.tsx
    - components/3d/three-d-copy.ts
    - e2e/pro-files.spec.ts
    - e2e/three-d-export.spec.ts
    - e2e/board-lock-screens.spec.ts

key-decisions:
  - "Both CAD buttons share one hook, so startProFile( appears once in the screen's source, not twice"
  - "A change of units also stops a wait and drops a held file, beside a board change, its name, losing the tier and leaving the page"
  - "A CAD button's failed line is now a `note` (the failed words, the offline words, the cap's words or the premium line); the old `failed` kind is gone from CadLineState and CadDxfLineState"
  - "The .brd's preview counts its cross-sections from the file it reads (preview.slices.length), not from the server's cookie"
  - "The board-change test changes the board on the 3D page itself (Tail Rail Blends From), which proves the rule more directly than leaving and coming back; it then also leaves and comes back"

requirements-completed: [SRV-01]  # copied from the plan; SRV-01 is still in progress across the phase (26-07 removes the browser's builders)

coverage:
  - id: D1
    description: "STEP and 3D .dxf save in one tap with Preparing… on the pressed button alone, the done line with the server's counts"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/pro-files.spec.ts (one tap), desktop, iphone, android"
        status: pass
    human_judgment: false
  - id: D2
    description: "The two-tap way: Preparing…, then Save STEP File / Save 3D .dxf File, the second press saves; a board change or leaving drops the held file"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/pro-files.spec.ts (two taps; a board change drops a held file)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Nothing is built or asked for before a press, nor on a board change; each tap posts exactly the four fields"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/pro-files.spec.ts (free; never before the tap; one tap), e2e/three-d-export.spec.ts test 15"
        status: pass
    human_judgment: false
  - id: D4
    description: "Export .brd File: Making the file…, a preview drawn from the server's bytes, Save saves those bytes, which are the writer's own for the posted board; Cancel, Escape, outside save nothing"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/three-d-export.spec.ts tests 1-19 and the three phone layouts"
        status: pass
    human_judgment: false
  - id: D5
    description: "A 12'0\" Longboard's STEP (21.0 MB) and 3D .dxf (25.4 MB) save whole through the page"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/pro-files.spec.ts (12'0\" Longboard), desktop, iphone, android"
        status: pass
    human_judgment: false
  - id: D6
    description: "No connection and the cap read plainly on all three buttons; a failure reads the failed line and the next press tries again"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/pro-files.spec.ts (failure, offline, cap); e2e/three-d-export.spec.ts tests 6, 17, 18"
        status: pass
    human_judgment: false
  - id: D7
    description: "One tap on a real iPhone (Safari and the Home Screen app)"
    requirement: SRV-01
    verification:
      - kind: backstop
        ref: "the founder's real-device check (D-14), plan 26-09's checklist"
        status: pending
    human_judgment: true
---

# Phase 26 Plan 05: The 3D page's three export buttons, made by the server

**The 3D page no longer makes any file itself. Export STEP File and Export 3D .dxf File each ask the server for their file when pressed, and nothing before: the pressed button reads "Preparing…", then the file saves with today's done line. Export .brd File asks the server too; its line reads "Making the file…", and the Board file preview opens drawn from the file the server made, which Save .brd File then saves.**

## Read this first

- **What a shaper sees.** On the 3D page, both CAD buttons are live the moment the page opens (no more "Preparing…" while a background build runs). Press Export STEP File: that button alone reads "Preparing…" for a moment, the file saves, and the line under it reads as it always has ("Downloaded Shortboard.step. One solid from 210 cross-sections, in millimetres."). Export .brd File reads "Making the file…" under the button for a moment, then the same Board file preview opens.
- **What stopped.** The page used to build both CAD files in the background every time the board changed (about 44 MB of work per change that most shapers never used). It no longer does: nothing is built or asked for until a button is pressed.
- **When nothing saves**, the line under the pressed button says why: "Needs a connection, try again when you're online.", "You've made a lot of files in the last hour, try again in 12 minutes.", the premium line, or the old "Couldn't make the file — try again.". Pressing again is the retry.
- **Nothing touched production.** No push, no merge, no deploy, no database command. Nothing under `lib/`, `app/api/` or `components/pro-files/` changed, nor `package.json` or the lockfile.
- **Still to come (26-07):** the old background builder (`components/3d/use-cad-files.ts`, `components/3d/cad-files.worker.ts`) is left in place, unused. The screen still imports `saveBrdExport` from `components/3d/export-cnc.ts` and the preview's two functions from `lib/export/brd-preview.ts`, and both of those files still import the board-file writer, so the writer is still within the page's reach until 26-07 splits them.

## Words

No new words. Every line a shaper reads is an existing one: `THREE_D_COPY.exportPreparing` ("Preparing…"), `THREE_D_COPY.exportWorking` ("Making the file…", shown for the first time), `THREE_D_COPY.exportFailed`, `THREE_D_COPY.exportCadLocked`, the done lines, and 26-04's `PRO_FILE_COPY.offline`, `cap(minutes)`, `saveStep` and `saveDxf`.

**Left open for the founder:** a "sign in" or "not on your plan" refusal reads, under a CAD button, the premium line `CAD files are a premium feature.` (the plan's choice of locked words). Under Export .brd File it reads the failed words, because a .brd is no one's premium file until charging starts (D-07). A shaper only sees either if the server and the page disagree.

## Accomplishments

- **No build ahead (D-01).** The screen no longer calls `useCadFiles`. `cadAvailability` is `locked`, `cant-build` or `ready`, read from the tier exactly as before.
- **Each CAD button on its own.** One hook per button (`useServerCadFile` in `three-d-screen.tsx`): the press calls `startProFile` inside the tap with the button's kind, the units on screen and the store's `designSnapshotFields`. `saved` shows the done line with `proFileName` and the server's counts; `ready` holds the file and the button reads its Save label, the next press saves it inside that tap; anything else reads `proFileLine` with the 3D page's own failed and locked words.
- **Stale answers dropped.** A new board (its name included), a change of units, losing the tier, or leaving the page stops a wait, drops a held file and puts both buttons back to idle. The press and the Save both re-check the tier first.
- **Export .brd File on the server (D-03).** The press calls `fetchProFile` with an abort signal. The bytes are unlocked (`unscrambleBrd`), read (`readBrdText`) and laid out (`brdPreview`, `brdPreviewProfile`), the same two calls `brdFileWithPreview` makes. The side profile's input and the three notes are worked out from the board on screen at the tap. A board change or leaving the page aborts the fetch and closes any open preview unsaved; a file whose text cannot be read ends in the failed line and is logged once.
- **The controls.** Labels are the export label, "Preparing…" or the Save label; a button is disabled while the board can't be drawn or while its own file is made; a `note` line is in the failed ink. No data attribute was added or renamed; `data-three-d-step-status` and `data-three-d-dxf-status` now read `idle`, `preparing`, `ready`, `done` or `note`, and `data-three-d-export-status` also reads `working` and `note`.

## Test results

| Gate | Result |
| --- | --- |
| `npx next typegen` | `✓ Types generated successfully` |
| `npx tsc --noEmit` | exit 0 (after each task and after the specs) |
| `npm run lint` | exit 0, `0 errors, 3 warnings` (all three in test files this plan did not touch) |
| `npx vitest run components lib/export/pro-files-source.test.ts` (Task 1) | 103 files passed; 3200 passed, 2 skipped |
| `npx vitest run components lib/export` (Task 2) | 118 files passed; 3867 passed, 2 skipped |
| `npx vitest run lib/pro-files` (Task 3) | 10 files, 354 passed |
| `e2e/pro-files.spec.ts --project=desktop` | 13 passed |
| `e2e/three-d-export.spec.ts --project=desktop` | 19 passed, 3 skipped (the three phone-layout tests skip themselves on a computer) |
| `e2e/pro-files.spec.ts e2e/three-d-export.spec.ts --project=iphone --project=android` | `EXIT 0`, 58 passed, 12 skipped (five desktop-only tests and one other phone's layout, per phone) |
| `e2e/board-lock-screens.spec.ts --project=desktop -g "x-3d"` | 1 passed |
| `e2e/three-d-bay.spec.ts e2e/outline-ghost.spec.ts e2e/account-your-data-theme.spec.ts e2e/pro-file-kinds.spec.ts --project=desktop` | 57 passed, 4 skipped, 2 failed; both failures passed alone (below) |
| `npm test` | `EXIT 0`; `Test Files  377 passed (377)`; `Tests  18800 passed \| 2 skipped (18802)` |

Every browser run used `IS_WEBPACK_TEST=1 PW_PORT=3145`. No test was deleted or newly skipped. No `-snapshots` folder changed.

**The two neighbouring failures, re-run alone.** Two executors were working on this machine at once.
- `three-d-bay.spec.ts` test 11 (Walk Around: the switch moves nothing) read one more drawn frame than expected (`3` for `2`). Re-run alone it passed, and the whole Walk Around group then passed twice over (`--repeat-each=2`, 14 passed). Nothing in it presses an export button.
- `outline-ghost.spec.ts` (e) waited 5 s for the home screen's board cards. Re-run alone it passed. It never opens the 3D page.

Neither file names a CAD button's label or line (checked by search), so the plan's stop-and-report case did not arise.

**What the 12'0" board measured** (dev server, each project): the STEP was 21,010,158 bytes, and from the press to its done line (the file saved and read back) took about 2.5 s; the 3D .dxf was 25,441,674 bytes. The eight-channel Fish: STEP 15,683,961 bytes, 3D .dxf 14,467,123 bytes. So the page's 45 s wait for an answer to begin (`PRO_FILE_TIMEOUT_MS`) is ample here.

### Test counts

| Spec | Before | After |
| --- | --- | --- |
| `e2e/pro-files.spec.ts` | 7 | 13 |
| `e2e/three-d-export.spec.ts` | 17 (14 + 3 phone layouts) | 22 (19 + 3 phone layouts) |

The plan counted nine and twenty; the files held seven and seventeen `test(` calls at the base commit.

### `e2e/three-d-export.spec.ts`: tests whose steps changed

- **Every test:** each is now its own visitor (`becomeNewVisitor`), and the shared `openPreview` waits up to two minutes for the server's file before the preview is looked for. That touches tests 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14 and the three phone-layout tests; their own steps and comparisons are unchanged.
- **4.** Also reads the route's request log and compares the first saved file byte for byte with `brdProFile` for the board the page posted.
- **6.** Re-aimed: the route answers a failure (500, `err:fail`): the failed line in warning ink, no preview, Export live again. Then the original Save failure (the browser refusing the file's address): the failed line, and the console now says "could not be saved". Then the retry saves the whole file.
- **15 (new).** "Making the file…" while the route is held, the button disabled, no preview; then the preview, an empty line, the four posted fields, and the writer's bytes.
- **16 (new).** A signed-out visitor with no plan exports and saves a .brd and sees its preview (D-07); the CAD pair stays greyed with its one line; the writer's bytes.
- **17 (new).** No connection: the offline line at once, nothing asked; online again, Export saves.
- **18 (new, desktop).** The cap: 12 minutes, then 1 minute with the two-tap switch on; no preview opens.
- **19 (new, desktop).** The board changes while the server works: the line goes back to empty, the late answer is dropped and no preview opens; the next press saves.

### `e2e/pro-files.spec.ts`, rewritten

Free (and a press on a greyed button asks nothing); never before the tap (open, change the board on TEMPLATE, come back); one tap (Preparing… on the pressed button alone, the four posted fields, both files with their done lines); two taps (both files); a board change drops a held file (changed on the 3D page itself, then leaving and coming back); a safe file name; a brand that failed to load (both files now saved, not just the buttons checked); a locked board; the 12'0" Longboard (both files over 4.5 MB); the eight-channel Fish (both files); a failure then a retry; no connection on both buttons; the cap both ways.

## Task Commits

1. **Task 1: Export STEP File and Export 3D .dxf File are made by the server when pressed** - `5fcca0c0` (feat)
2. **Task 2: Export .brd File asks the server, and its preview is drawn from the server's file** - `979e6cda` (feat)
3. **Task 3: the 3D page's three exports proven to come from the server** - `c63d8dd6` (test)

## Deviations from Plan

### Differences from the plan's wording

1. **`grep -c "startProFile(" components/3d/three-d-screen.tsx` prints 1, not 2.** Both CAD buttons use one hook, `useServerCadFile(kind, …)`, which calls `startProFile` once for whichever kind it is given. Both buttons are on `startProFile`; a second copy of the same code to satisfy the count would have been worse.
2. **`CadLineState` and `CadDxfLineState` lost `failed`** as they gained `preparing`, `ready` and `note`: every failure is now a `note` carrying its words. `ExportState` keeps `failed` (an unreadable file, a Save that throws) beside the new `working` and `note`.
3. **A change of units also drops a wait or a held file**, beside the plan's board change, name change and leaving: a file is always what the shaper is looking at. Losing the tier does too, as on TEMPLATE.
4. **The controls' new `ExportState` values went in with Task 1's commit**, since the file was edited once; the screen started using them in Task 2.
5. **`e2e/helpers/pro-files.ts` is unchanged**: 26-04's helpers covered everything.
6. **The .brd save's console line** now reads "The board file could not be saved:" (it said "made" for a failure that happens at the save).

### Followed what was built where it differs from the plan

- `fetchProFile(request, signal)` (26-04's form) is what the .brd uses, with an abort signal so a board change or leaving the page stops the fetch.
- `components/3d/export-cnc.ts` and `lib/export/brd-preview.ts` were not edited (the plan forbids it); the page still imports `saveBrdExport` and the preview's two functions through them. 26-02 noted the split is needed; it is 26-07's.

## For later plans

- **26-07:** the screen no longer imports `use-cad-files`, `makeBrdExport`, `lib/export/brd` or anything that builds a CAD file. What still reaches the writer from the page: `saveBrdExport` in `components/3d/export-cnc.ts` (which imports `brdFileWithPreview` and `cncZip`) and `lib/export/brd-preview.ts` (which imports `brdFile`). `scripts/extract-phase26-file-digests.ts` imports `makeBrdExport`.
- **26-09:** the founder's real-iPhone check covers the 3D page's two CAD buttons too.

## Known Stubs

None.

## Threat Flags

None. Everything here is in the plan's threat model: the CAD buttons drawn from the server's answer and re-checked at each press and Save, the server deciding again (T-26-30); nothing asked before a press, read from the route's request log across a load and a board change (T-26-32); late answers and held files dropped on a board change, saved .brd bytes compared with the writer's (T-26-33); unreadable .brd bytes end in the failed line (T-26-34); exactly four fields posted, never the logo, read from a posted body (T-26-02); no package installed (T-26-SC).

## Self-Check: PASSED

- Every file under key-files exists on disk.
- Commits `5fcca0c0`, `979e6cda` and `c63d8dd6` are in `git log`.
- `git status --short -- lib app/api components/pro-files package.json package-lock.json .planning/STATE.md .planning/ROADMAP.md .planning/REQUIREMENTS.md` prints nothing; no commit deleted a file.
