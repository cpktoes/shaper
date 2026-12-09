---
phase: 20-pro-files-one-long-sheet-and-3d-cad-files
plan: 02
subsystem: export
tags: [dxf, r12, 3dface, mesh, web-worker, premium, playwright]

requires:
  - phase: 16-3d-board
    provides: "the R12 wireframe writer (writeDxf), the CNC zip's polylines, buildBoardSurface"
  - phase: 20-01
    provides: "cadStep, the CAD worker and useCadFiles, CadExportSection with the STEP button, download() and DXF_MIME, proFiles"
provides:
  - "lib/export/__fixtures__/phase20-wireframe-digests.json — the zip's wireframe .dxf for twelve boards, fingerprinted before the mesh"
  - "lib/export/dxf.ts — DxfFace / DxfFaceRead, writeDxf(polylines, faces = []), readDxf(...).faces"
  - "lib/export/cnc-files.ts — CNC_LAYERS.mesh, wireframePolylines(surface)"
  - "lib/export/cad-files.ts — CadDxfFile, cadDxf, CadFiles, cadFiles"
  - "the Worker builds both files in one message; Export 3D .dxf File, its line, and the locked pair"
affects: [20-04, 20-05]

actuals:
  tokens: 21000
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Golden-first pin: fingerprint the old writer's bytes in their own commit, a script that refuses to re-run, then change the writer"
    - "One polyline list (wireframePolylines) shared by two files, so the wireframe cannot differ between them"

key-files:
  created:
    - scripts/extract-phase20-wireframe-digests.ts
    - lib/export/__fixtures__/phase20-wireframe-digests.json
    - lib/export/dxf.test.ts
  modified:
    - lib/export/dxf.ts
    - lib/export/cnc-files.ts
    - lib/export/cad-files.ts
    - lib/export/cad-files.test.ts
    - components/3d/cad-files.worker.ts
    - components/3d/use-cad-files.ts
    - components/3d/three-d-copy.ts
    - components/3d/three-d-controls.tsx
    - components/3d/three-d-screen.tsx
    - e2e/pro-files.spec.ts
    - e2e/prod/brand-stand-in.spec.ts
    - e2e/prod/phone-controls-clear-undo.spec.ts

key-decisions:
  - "The pin records twelve boards (the STEP tests' own list, 4'0\" and 12'0\" included), not the eleven the plan names; each record keeps its fixture label and length so the test rebuilds exactly the board recorded"
  - "The rolled-vee channel board is compared with its true flat sibling (the same Fish with the same Rolled Vee and no channels), because the Rolled Vee alone takes about 1,650 faces off the plain Fish"
  - "Both CAD buttons are written out in full in CadExportSection (one shared label rule, one shared status-line class, one shared done-line splitter) rather than one generic button component, so each carries its own test hook and aria-describedby in plain sight"

patterns-established:
  - "A done line split on \\u0000 by one helper (CadDoneLine) for every CAD file"

requirements-completed: [R2, R4]

coverage:
  - id: D1
    description: "The zip's wireframe .dxf unmoved by a byte (twelve digests), and a byte prefix of the 3D .dxf"
    requirement: R2
    verification:
      - kind: unit
        ref: "lib/export/dxf.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "The 3D .dxf reads back: millimetres, exactly the four curve layers plus MESH, one face per screen triangle on its own vertices, slices the litres' stations; swallow, channels, wings, 4'0\" and 12'0\""
    requirement: R2
    verification:
      - kind: unit
        ref: "lib/export/dxf.test.ts, lib/export/cad-files.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Export 3D .dxf File saves {stem}-3d.dxf on iPhone, Android and computer; its done line quotes the file's own counts; the STEP's line stays"
    requirement: R2
    verification:
      - kind: e2e
        ref: "e2e/pro-files.spec.ts (18/18 across iphone, android, desktop)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Free / signed-out: both buttons aria-disabled, one premium line, no status lines, no builder fetched; production build keeps the pair locked"
    requirement: R4
    verification:
      - kind: e2e
        ref: "e2e/pro-files.spec.ts#free"
        status: pass
      - kind: e2e
        ref: "e2e/prod/brand-stand-in.spec.ts, e2e/prod/phone-controls-clear-undo.spec.ts (listed; the orchestrator runs them against a production build at the merge)"
        status: unknown
    human_judgment: false
  - id: D5
    description: "The founder's look at the six pictures, and his word on the .dxf in Fusion 360"
    verification: []
    human_judgment: true
    rationale: "Blocking founder checkpoint (Task 3)"

duration: 2h40min (including a network outage and two long browser runs under load)
completed: 2026-12-09
status: complete
---

# Phase 20 Plan 02: The 3D .dxf Summary

**A premium shaper's 3D page now has a second CAD button, Export 3D .dxf File: the curves Shape3D and every CNC shop
already read (outline, deck and bottom lines, every slice) followed by every triangle the screen draws as a mesh, in
millimetres — made in the same background build as the STEP, saved by one tap, and locked with the STEP for a free
shaper.**

## What changes for the shaper

- **Premium:** under Export STEP File there is now **Export 3D .dxf File**, the same quieter outline button. Both read
  **Preparing…** for a moment while the two files are made together in the background, then both go live. Each tap
  saves its own file at once, with no preview, and the line under that button says what was saved, for example:
  "Downloaded **Shortboard-3d.dxf**. The curves, 50 slices and 84,446 faces, in millimetres." The STEP's own line stays
  where it was, so after saving both a shaper sees two lines and two file names.
- **What is in the .dxf:** four layers of curves, exactly as the 3D zip has always written them (OUTLINE, PROFILE-DECK,
  PROFILE-BOTTOM and SLICES), and a fifth layer, MESH, holding the whole board as triangles: the swallow's notch, the
  wings and every BOTTOM cut, channel walls included. No fins, no fin boxes, no stringer. Nothing under the button says
  anything was left out, because nothing was.
- **The file name** is the board's name plus `-3d.dxf` (`Fish 5'10"` saves as `Fish 5'10-3d.dxf`; a board with no
  name saves as `Untitled Board-3d.dxf`).
- **Free, signed out, or lapsed:** both buttons are drawn greyed (labels at half strength, borders full) with one line
  under the pair: "CAD files are a premium feature." Pressing does nothing; the page never loads the code that makes
  the files.
- **A locked board** still saves both files: saving changes nothing on the board.
- **Nothing else moves:** the 3D zip's own .dxf is the same file to the last byte (proven against fingerprints taken
  before this plan changed the writer), and Export .brd File, its notes and its preview are untouched.

## Numbers for the founder

**The 12'0" board's 3D .dxf (D-20):** **25,402,713 bytes (25.4 MB, 24.2 MiB)**, **141,006 faces**, 50 slices.

| Board | Size | Faces | Slices |
|-------|-----:|------:|-------:|
| Shortboard 4'0" | 11.6 MB | 63,438 | 50 |
| Fish | 14.5 MB | 79,604 | 49 |
| Shortboard | 15.3 MB | 84,446 | 50 |
| Shortboard, 4 channels | 15.4 MB | 84,646 | 50 |
| Midlength | 17.3 MB | 95,768 | 49 |
| Longboard | 20.2 MB | 111,918 | 50 |
| Longboard 12'0" | 25.4 MB | 141,006 | 50 |

The writer alone, in Node on this heavily loaded machine: 0.7 s (4'0") to 1.7 s (Longboard). In the browser the STEP
and the .dxf are made in the one background message; the time from the board's first frame to both buttons going live,
on the suite's development server under load: Shortboard 1.3 s on the computer, 4.1 s Android profile, 5.4 s iPhone
profile; 12'0" 5.8 s computer, 2.9 s Android, 22.5 s iPhone profile (WebKit emulating a phone on a busy machine, not a
real iPhone — the go-live plan has the founder tap it on his own).

## Sample files for Fusion 360 (not in the repo)

- `/private/tmp/claude-501/s/624570773938/scratchpad/plan-20-02/Shortboard-3d.dxf`
- `/private/tmp/claude-501/s/624570773938/scratchpad/plan-20-02/Longboard-12ft-3d.dxf`

## Performance

- **Duration:** about 2 h 40 min (a network outage mid-plan; two 7–30 minute browser runs)
- **Started:** 2026-12-09T10:20Z
- **Completed:** 2026-12-09T13:05Z
- **Tasks:** 2 of 3 (Task 3 is the founder's look, pending)
- **Files:** 3 created, 12 modified, plus 7 picture files

## Accomplishments

- The wireframe pinned first, in its own commit, by a script that now refuses to run again.
- `writeDxf` gained the R12 `3DFACE` (a triangle's fourth corner repeating its third), after the last polyline and
  before `ENDSEC`; with no faces it writes exactly what it wrote before. `readDxf` reads every face's layer and corners.
- `wireframePolylines` holds the four curve families once, for the zip and the 3D .dxf alike.
- `cadDxf` / `cadFiles`; the Worker and the page fallback build both files in one go and hand both buffers back.
- The second button, its line, and the locked pair with one line and `aria-describedby` on both buttons.
- Browser proof on three profiles: the .dxf downloaded and read back, its done line equal to the copy fed the file's
  own slice and face counts.

## Task Commits

1. **Task 1 (1): the wireframe pin** — `0dd65bce` (test)
2. **Task 1 (2)–(5): the mesh face, wireframePolylines, cadDxf/cadFiles, the tests** — `40eefd06` (feat)
3. **Task 2: Worker, hook, copy, controls, screen, browser and production specs** — `e113e317` (feat)
4. **Task 3 pictures** — `cac4dbd9` (docs)

## Pictures (Task 3, for the founder)

Under `.planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/pictures/`:

- `20-02-3d-cad-pair-premium-desktop.png` — the EXPORT section on a computer after saving both files, both done lines
- `20-02-3d-cad-pair-premium-iphone.png` — the whole iPhone-profile screen, scrolled to the buttons, both done lines
- `20-02-3d-cad-pair-premium-android.png` — the whole Android-profile screen, likewise
- `20-02-3d-cad-pair-preparing-desktop.png` — both buttons reading Preparing…, dimmed (the worker held back)
- `20-02-3d-cad-pair-free-desktop.png` — a free visitor: both labels greyed, borders full, one line under the pair
- `20-02-3d-cad-pair-free-iphone.png` — the same on the iPhone profile, the whole screen
- `20-02-pictures-source.tar.gz` — the scratch picture spec that made them

As in 20-01, the phone pictures are whole screens: the 3D drawing is pinned over the top of the panel on a phone.

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test as planned could not hold] The rolled-vee channel board's "flat sibling"**
- **Found during:** Task 1
- **Issue:** comparing `fish|hard|rolled-vee|8` (79,168 faces) with the plain Fish (79,604) fails: the Rolled Vee alone
  welds points and takes the plain Fish down to 77,956 faces; the channels then add 1,212.
- **Fix:** the test compares it with the same Fish, the same Rolled Vee, and no channels (built in the test from the
  fixture's own fields with `DEFAULT_BOTTOM.channels`), and asserts the two differ only in channels.
- **Committed in:** `40eefd06`

**2. [Minor] Twelve boards, not eleven.** The plan says "the eleven fixtures of `step.test.ts`"; that file lists twelve
(20-01 recorded the same). The pin holds all twelve, and the test checks `boards.length` is 12.

**3. [Minor] `grep -c "DXF_MIME" components/3d/three-d-screen.tsx` prints 2, not 1:** the import line and the one use,
exactly as `STEP_MIME` already appears. There is one call to `download(..., DXF_MIME)`.

**4. [Minor] `cncFiles` now builds the outline, profile and slices twice** (once for the text files, once inside
`wireframePolylines`). Byte-identical output; a few milliseconds on the zip path, which is not the hot one.

---

**Total deviations:** 1 auto-fixed (Rule 1), 3 minor. **Impact:** none on the files; the test now checks what the plan
meant.

## Issues Encountered

- The worktree had no `node_modules`; linked to the main checkout's (ignored), as 20-01 did.
- A network outage stopped the run mid-Task 1; resumed from the uncommitted work on disk.
- Under load, `brd.test.ts` and the new `cadFiles` case timed out at the 5 s default once; `cadFiles` now carries its
  own 180 s allowance, and `brd.test.ts` / `cnc-files.test.ts` / `step.test.ts` passed 150/150 re-run with
  `--testTimeout=180000`.
- Browser run: one failure, `e2e/three-d-export.spec.ts` test 12 on iPhone — the board's first frame did not arrive
  within its 30 s on a loaded machine (a file this plan does not touch; a free page, so no worker). It passed re-run
  alone. One picture (free, iPhone) timed out the same way and passed re-run alone.

## Verification

- `vitest run lib/export/dxf.test.ts -t Shortboard` — 17 passed (56 s under load)
- `vitest run lib/export/dxf.test.ts lib/export/cad-files.test.ts lib/export/pro-files-source.test.ts` — 54 passed
- `vitest run lib/export/brd.test.ts lib/export/cnc-files.test.ts lib/export/step.test.ts --testTimeout=180000` — 150 passed
- `vitest run lib/export/ components/brand/brand-source.test.ts` — 582 passed
- `npx next typegen && npx tsc --noEmit` — exit 0; `npm run lint` — 0 errors (the one pre-existing warning)
- `npx playwright test --config playwright.prod.config.ts --list` on the two prod specs — 15 cases listed
- `PW_PORT=3102 IS_WEBPACK_TEST=1 npx playwright test e2e/pro-files.spec.ts e2e/three-d-export.spec.ts` — 57 passed,
  11 skipped (three-d-export's own per-project skips), 1 load flake that passed alone; pro-files 18/18
- Extract script after the writer change — exits 1 with the never-re-run message
- `brd.ts`, `brd.test.ts`, `cnc-files.test.ts`, `xyz.ts`, `stl.ts`, `e2e/three-d-export.spec.ts` — unchanged
- `npm test` (the whole suite) was not run in this worktree; the orchestrator's gate covers it at the merge

## Threat Flags

None — no surface beyond the plan's register: names through `boardFileStem` with the fixed `-3d.dxf` suffix (T-20-01),
both buffers transferred from the same-origin worker (T-20-04), the wireframe pinned (T-20-05), `proFiles` unchanged
(T-20-03).

## Known Stubs

None.

## User Setup Required

None.

## Founder's look: Approved

2026-12-09. The founder approved the six pictures on the look card.

**Fusion 360 (D-07).** Fusion's Upload of `Longboard-12ft-3d.dxf` brought in the four curve layers (OUTLINE,
PROFILE-DECK, PROFILE-BOTTOM, SLICES) as sketches. It brought in no mesh. In his words: "The outline line, along the
string (rocker curve), and the slices came through. I did not see a surface mesh layer."

**The mesh is in the file.** A free web DXF viewer (InnerScene's Universal Viewer) opened `Shortboard-3d.dxf` and drew
the whole surface: "AutoCAD DXF (ascii) ... 84,446 entities". In his words: "Another free viewer shows the mesh."
So the `3DFACE` records are sound. Fusion's Upload simply does not import that kind of record.

**Still open.** The orchestrator hand-made a test copy with the same faces written as R12 polyface meshes (POLYLINE
flag 64, in blocks of at most 32,000 corners and 32,000 faces), outside the repo. The founder has not yet tried it in
Fusion. If Fusion reads it, switching `writeDxf`'s mesh to polyface blocks is a small follow-up. If not, the
3D .dxf's surface is for other CAD and CAM programs, and the STEP is the 3D file for Fusion. The go-live plan's Fusion
check settles which.

## Self-Check: PASSED

All created files exist; commits 0dd65bce, 40eefd06, e113e317, cac4dbd9 are on the branch.

---
*Phase: 20-pro-files-one-long-sheet-and-3d-cad-files*
*Plan 02 — 2026-12-09*
