---
phase: 20-pro-files-one-long-sheet-and-3d-cad-files
plan: 01
subsystem: export
tags: [step, ap214, b-spline, web-worker, premium, playwright]

requires:
  - phase: 16-3d-board
    provides: "buildBoardSurface — the drawn surface every file is written from; the 3D page's EXPORT section"
  - phase: 19-premium-branding
    provides: "the server's brand hand-off (premium / unreadable / locked) and the dev-only brand stand-in"
provides:
  - "lib/export/step.ts — writeStep / readStep / pchipControl / STEP_SCHEMA: the board as one closed STEP AP214 solid"
  - "lib/export/cad-files.ts — cadStep(surface, boardName) → { name, data, sectionCount }"
  - "components/download.ts — the one shared download(), PDF_MIME, STEP_MIME, DXF_MIME"
  - "useBrand().proFiles — the client's one premium-files gate"
  - "components/3d/cad-files.worker.ts + use-cad-files.ts — the build-ahead worker and its hook (page fallback by import())"
  - "Export STEP File on the 3D page, its status line and its locked state"
  - "lib/export/pro-files-source.test.ts — no free page imports a builder; no conversion in the writers"
affects: [20-02, 20-04, 20-05]

actuals:
  tokens: 24000
  tasks: 3
  commits: 6

tech-stack:
  added: []
  patterns:
    - "Premium file built ahead in a module Worker keyed on the surface; the tap only hands cached bytes to download()"
    - "Derived hook state (answer keyed on the build object) instead of setState in an effect body"
    - "Source test resolves every static import to a repository path and forbids the builders outside import()"

key-files:
  created:
    - lib/export/step.ts
    - lib/export/step.test.ts
    - lib/export/cad-files.ts
    - lib/export/cad-files.test.ts
    - lib/export/pro-files-source.test.ts
    - components/download.ts
    - components/3d/cad-files.worker.ts
    - components/3d/use-cad-files.ts
    - e2e/pro-files.spec.ts
  modified:
    - components/3d/export-cnc.ts
    - components/setup/board-file-download.ts
    - components/brand-provider.tsx
    - components/3d/three-d-copy.ts
    - components/3d/three-d-controls.tsx
    - components/3d/three-d-screen.tsx
    - e2e/prod/brand-stand-in.spec.ts

key-decisions:
  - "A row's repeated slots are spread with every distinct point pinned (first/last at the row's ends, others at their run's middle) instead of the prototype's even arc-length spread, so the solid passes through every drawn point (D-04) — re-proven in OpenCascade on all twelve boards"
  - "The fit along the board uses the stations exactly as the file writes its knots (six decimals), so the file is self-consistent to the last decimal"
  - "readStep evaluates every B-spline surface at its knots (surfaceRows) to prove D-04, rather than looking ring points up among control points (interior ring points are not control points of a double-knot pchip)"
  - "The CAD block and the .brd block share one gap-2 wrapper so the new button sits 8 px under the .brd's note, not the panel's 20 px section gap; ExportSection's body is untouched"

patterns-established:
  - "A premium builder is reached only through its worker or import(); pro-files-source.test.ts pins it for 20-02 and 20-04"

requirements-completed: [R3, R4]

coverage:
  - id: D1
    description: "One closed STEP solid of the drawn board, through every ring, in millimetres, on twelve fixture boards"
    requirement: R3
    verification:
      - kind: unit
        ref: "lib/export/step.test.ts"
        status: pass
      - kind: other
        ref: "OpenCascade 8.0 (cadquery-ocp, research venv) proto/check_step.py on all twelve files: valid, closed, one solid"
        status: pass
    human_judgment: false
  - id: D2
    description: "Export STEP File: Preparing… then one tap saves {stem}.step, done line quotes the file's own count; iPhone, Android, computer"
    requirement: R3
    verification:
      - kind: e2e
        ref: "e2e/pro-files.spec.ts (18/18 across iphone, android, desktop)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Free / signed-out page: button aria-disabled with the premium line, no worker or writer requested; unreadable brand stays unlocked"
    requirement: R4
    verification:
      - kind: e2e
        ref: "e2e/pro-files.spec.ts#free"
        status: pass
      - kind: unit
        ref: "lib/export/pro-files-source.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The stand-in is dead in a production build: Export STEP File stays locked"
    requirement: R4
    verification:
      - kind: e2e
        ref: "e2e/prod/brand-stand-in.spec.ts (listed, 3 cases; run by the orchestrator at the merge)"
        status: unknown
    human_judgment: false
  - id: D5
    description: "The founder's look at the six pictures (Task 4)"
    verification: []
    human_judgment: true
    rationale: "Blocking founder checkpoint: how the button reads and sits is his call"

duration: 55min
completed: 2026-12-09
status: complete
---

# Phase 20 Plan 01: The STEP tracer Summary

**A premium shaper's 3D page now has Export STEP File: the board as one closed, smooth B-spline solid of the bare foam in millimetres, made in a background worker while the button reads Preparing…, saved by one tap — and a free shaper sees it greyed with "CAD files are a premium feature." and never loads the code.**

## What changes for the shaper

- **Premium:** on the 3D page, under Export .brd File, there is a new, quieter button: **Export STEP File**. When the
  page opens it reads **Preparing…** for about a second while the file is made in the background, then it goes live.
  One tap saves `{board name}.step` straight away — no preview — and the line under it reads, for example,
  "Downloaded **Shortboard.step**. One solid from 210 cross-sections, in millimetres."
- The file is one smooth solid that CAD programs (Fusion 360, Rhino, SolidWorks) open: the bare shaped foam, no fins,
  no fin boxes. It is the board exactly as the screen draws it — the swallow's notch, the wings and every bottom cut,
  channels included — so nothing under the button says anything was left out (unlike the .brd, which squares a swallow
  and leaves channels out).
- **Free, signed out, or lapsed:** the same button is drawn greyed (its label at half strength, its border full), with
  one line under it: "CAD files are a premium feature." Pressing it does nothing; the keyboard still reaches it and a
  screen reader hears the line.
- A paying shaper whose logo happened not to load still gets the file. A locked board can still be saved as a STEP —
  saving a file changes nothing on the board.
- Nothing else on the page moves: Export .brd File, its notes, its preview and its file are exactly as before.

## Numbers for the founder

**File size (D-20):** the 12'0" Longboard's STEP is **20,798,532 bytes (19.8 MB)**, 350 cross-sections, 7 faces.
The other boards: Shortboard 12.3 MB, Fish 11.8 MB, Longboard 9'0" 16.4 MB, Midlength 14.1 MB, Shortboard 4'0" 9.1 MB.

**How long the background build takes** (from the page starting the worker to the button going live, as the browser
sees it, on the suite's development server, this machine under heavy load from other suites):

| Profile | 6'0"-class Shortboard | 12'0" Longboard |
|---------|----------------------:|----------------:|
| Computer (Chrome) | 980 ms | 1,021 ms |
| iPhone profile (WebKit) | 759 ms | 1,512 ms |
| Android profile (Chrome) | 962 ms | 864 ms |

The iPhone profile is desktop WebKit emulating a phone, not a real iPhone; the go-live plan (20-05) has the founder tap
the 12'0" board on his own iPhone. The writer alone, in Node on this loaded machine: 12'0" 1.8 s (the research measured
0.5 s on a quiet machine); the browser numbers are lower because the board's surface is already built and the worker
starts before the 3D picture's first frame.

## Performance

- **Duration:** about 55 min
- **Started:** 2026-12-09T09:33Z (local 09:33)
- **Completed:** 2026-12-09T10:28Z
- **Tasks:** 3 of 4 (Task 4 is the founder's look, pending)
- **Files:** 9 created, 7 modified, plus 7 picture files

## Accomplishments

- `lib/export/step.ts`: the research's writer, kept whole but for two fixes (below), with a header in the house voice,
  `STEP_SCHEMA`, a fixed default stamp (same board → same bytes), the cross-section count in `FILE_DESCRIPTION`, and a
  reader grown to everything `StepRead` lists plus `surfaceRows` (every surface evaluated at its knots) and
  `danglingRefs`. One import: the board surface.
- Twelve fixture boards (the six Phase 16 presets/tails, two channel boards, two wings, 12'0" and 4'0") each read back as
  one `MANIFOLD_SOLID_BREP` on one `CLOSED_SHELL`, every edge used once each way, knots increasing, reals with a decimal
  point, millimetres, AP214, the file's count equal to `rings.length`, the control net inside the board's box, and every
  ring vertex on the solid within 1e-6 mm.
- Re-proven in OpenCascade 8.0 after the fixes (the research's own venv and `check_step.py`): all twelve valid, closed,
  one solid; tolerances 1e-7 mm (4.2e-4 / 4.5e-4 on the channel boards, as the research found); volumes equal to the
  research's to 0.001 L; lengths and widths equal to the app's.
- One shared `download()`; `proFiles` on `useBrand()`; the build-ahead worker and its hook with the page fallback; the
  button, its line and its locked look; the browser proof on three profiles; the source rules; the production case.

## Task Commits

1. **Task 1: the STEP writer and reader** — `81f2d03d` (feat)
2. **Task 2 (1): one shared download** — `980f6c7b` (refactor)
3. **Task 2 (2)–(6): proFiles, worker, hook, copy, controls, screen** — `5c268bc1` (feat)
4. **Task 3: e2e on three profiles, source test, production case** — `2460ea21` (test)
5. **Task 4 pictures** — `d87f826a` (docs)

## Pictures (Task 4, for the founder)

Under `.planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/pictures/`:

- `20-01-3d-step-premium-desktop.png` — the EXPORT section on a computer after a download, the done line showing
- `20-01-3d-step-premium-iphone.png` — the whole iPhone-profile screen, scrolled to the buttons, after a download
- `20-01-3d-step-premium-android.png` — the whole Android-profile screen, likewise
- `20-01-3d-step-preparing-desktop.png` — the button reading Preparing…, dimmed (the worker held back)
- `20-01-3d-step-free-desktop.png` — a free visitor: label greyed, border full, the premium line
- `20-01-3d-step-free-focused-desktop.png` — the same with keyboard focus: the ring at full strength
- `20-01-pictures-source.tar.gz` — the scratch picture spec that made them

The phone pictures are whole screens rather than crops: on a phone the 3D drawing is pinned over the top of the panel,
so a crop of the section alone came out with the drawing over the EXPORT heading.

## Decisions Made

See `key-decisions` above. The flag is `proFiles` (D-23); the hook derives its state from an answer keyed on the build
rather than setting state in the effect body; a failed build leaves the button live so a press retries.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The prototype's solid missed drawn points near the tail (D-04)**
- **Found during:** Task 1
- **Issue:** `regularRow` spread a whole row by arc length whenever any slot repeated. On the channel boards, rings in
  the tail roll have a deck row whose last two slots repeat; spreading the curved deck moved every point, so the solid
  missed the drawn deck by up to 0.53 mm. Separately, the knots were written rounded to six decimals but the fit used
  the unrounded stations, which put the Midlength's tail rings 1.1e-6 mm off.
- **Fix:** every distinct point stays pinned (the row's first and last at its ends, each other at the middle of its own
  run) and only repeated slots move, onto the straight piece to the next point — symmetric when a row is read backwards,
  so the two sides of a shared edge agree; and the fit uses the stations exactly as written.
- **Verification:** `step.test.ts` (every ring vertex within 1e-6 mm, twelve boards) and OpenCascade on all twelve
  files (valid, closed; the Fish's tip tolerance improved from 4.1e-7 to 1e-7).
- **Committed in:** `81f2d03d`

**2. [Rule 1 - Test as planned could not hold] D-04 proved by surface points, not control points**
- **Found during:** Task 1
- **Issue:** the plan's check looked each ring vertex up among the file's vertices/control points; with a double-knot
  pchip, interior ring points are not control points, so the check as written would fail on a correct file.
- **Fix:** `readStep` evaluates every B-spline surface at every pair of its knots (The NURBS Book A2.1–A2.2) and the
  test finds each ring vertex there within 1e-6 mm; a tip's vertex (its slots spread along the tip's straight edge) is
  found on the straight run between two such points.
- **Committed in:** `81f2d03d`

**3. [Minor] Fixture names and count.** Twelve fixture cases, not eleven (the plan's list counts twelve). The `Fish 5'10"`
browser case stores the name with the kept board rather than typing it on SUMMARY — the same store, less flaky. The
locked-board case drives the practice rack's own lock steps (copied from `board-lock-screens.spec.ts`), because a lock
only survives on a saved board.

**4. [Minor] The EXPORT wrapper.** `ThreeDControls` now wraps `ExportSection` and the new `CadExportSection` in one
`flex flex-col gap-2` so the STEP button sits under the .brd's note with the section's own spacing; the `ExportSection`
call is re-indented and its function body is untouched (`[data-three-d-export] [role='status']` still one element).

---

**Total deviations:** 2 auto-fixed (Rule 1), 2 minor. **Impact:** the fixes make D-04 true as stated; no scope added.

## Issues Encountered

- The worktree had no `node_modules`; linked to the main checkout's, as the sibling worktree does (ignored by `/node_modules`).
- Under load one picture run timed out waiting for the 3D first frame; it passed alone on the re-run.
- `npm run lint` shows one pre-existing warning in `lib/db/import-designs-action.test.ts` (not this plan's).

## Verification

- `vitest run lib/export/step.test.ts lib/export/cad-files.test.ts lib/export/cnc-files.test.ts lib/export/brd.test.ts` — 158 passed
- `vitest run components/brand/brand-source.test.ts components/setup/rack-source.test.ts lib/export/` — 625 passed
- `vitest run lib/export/pro-files-source.test.ts` — 7 passed
- `npm test` (whole suite, under load) — 15,453 passed, 2 failed on the 5 s default timeout in files this plan does not
  touch (`components/template/build-brd-overview-pdf.test.ts`, `lib/geometry/rack-art.test.ts`); both files re-run
  alone with `--testTimeout=180000`: 630 passed
- `npx next typegen && npx tsc --noEmit` — exit 0; `npm run lint` — 0 errors
- `PW_PORT=3101 IS_WEBPACK_TEST=1 npx playwright test e2e/pro-files.spec.ts e2e/three-d-export.spec.ts` — 58 passed,
  11 skipped (three-d-export's own per-project skips), exit 0; pro-files 18/18 on iphone, android, desktop
- `npx playwright test --config playwright.prod.config.ts --list e2e/prod/brand-stand-in.spec.ts` — three cases per
  project; running them against a production build is the orchestrator's at the merge
- `brd.ts`, `brd.test.ts`, `cnc-files.ts`, `cnc-files.test.ts`, `e2e/three-d-export.spec.ts`,
  `components/brand/brand-source.test.ts` — unchanged
- No change under `app/api`, `lib/db` or `drizzle`; nothing new reads a media query

## Threat Flags

None - no new attack surface beyond the plan's register: the worker is same-origin and receives only the surface and the
board's name (T-20-02/T-20-04); names are cut by `boardFileStem` and the STEP string filter (T-20-01); `proFiles` is
derived from the server's hand-off alone (T-20-03).

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

20-02 adds `cadDxf` / `cadFiles` beside `cadStep`, `dxf` beside `step` in the worker reply, a `.dxf` button in
`CadExportSection`, and moves the locked line under the pair. `pro-files-source.test.ts` already scans `lib/export/dxf.ts`.

## Founder's look: Approved

2026-12-09 — the founder answered "Approved" on the card (the six pictures and the build times; the Preparing… wait accepted). Four STEP files from this plan's writer (the 6'2" Shortboard, the Fish with its swallow, a Shortboard with four channels, the 12'0" Longboard) were sent to him the same day; his word: "All 4 open and look great in Fusion 360." D-22 is settled for the STEP: no parameter-space-curve gap plan is needed. Plan 20-05 still repeats the check on the live site's files. Merged into premium-branding as 7c113812.

Task 4 (blocking): the six pictures above, the timings, and his Fusion 360 word on the research samples if he has one.

## Self-Check: PASSED

All created files exist; commits 81f2d03d, 980f6c7b, 5c268bc1, 2460ea21, d87f826a are on the branch.

---
*Phase: 20-pro-files-one-long-sheet-and-3d-cad-files*
*Plan 01 — 2026-12-09*
