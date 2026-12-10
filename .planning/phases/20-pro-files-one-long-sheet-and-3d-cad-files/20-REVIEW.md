---
phase: 20-pro-files-one-long-sheet-and-3d-cad-files
reviewed: 2026-12-10T04:52:45Z
depth: standard
files_reviewed: 27
files_reviewed_list:
  - components/3d/cad-files.worker.ts
  - components/3d/export-cnc.ts
  - components/3d/three-d-controls.tsx
  - components/3d/three-d-copy.ts
  - components/3d/three-d-screen.tsx
  - components/3d/use-cad-files.ts
  - components/brand-provider.tsx
  - components/download.ts
  - components/print-sheets/drawings/mark-block.ts
  - components/print-sheets/drawings/wordmark.ts
  - components/print-sheets/order-form-layout.ts
  - components/print-sheets/rail-full-size-sheet.ts
  - components/rails/view-full-sized-dialog.tsx
  - components/setup/board-file-download.ts
  - components/template/build-long-sheet-pdf.ts
  - components/template/build-overview-pdf.ts
  - components/template/build-strip-pdf.ts
  - components/template/build-template-pdf.ts
  - components/template/draw-mark-block.ts
  - components/template/export-preview-dialog.tsx
  - lib/export/cad-files.ts
  - lib/export/cnc-files.ts
  - lib/export/dxf.ts
  - lib/export/step.ts
  - lib/geometry/print-mark.ts
  - lib/geometry/template.ts
  - lib/site/shaper-qr.ts
findings:
  critical: 0
  warning: 4
  info: 6
  total: 10
status: issues_found
---

# Phase 20: Code Review Report

**Reviewed:** 2026-12-10T04:52:45Z
**Depth:** standard
**Files Reviewed:** 27
**Status:** issues_found

## Summary

Reviewed `git diff 33583f11..HEAD`, everything from the live site's main to the go-live branch `premium-branding`. That covers Phase 20 (One Long Sheet, the STEP solid, the 3D .dxf, and the `proFiles` gate) and quick 261209-keo (the Shaper Assistant mark on every printed template and on the rail page).

**What was run:**
- `tsc --noEmit` is clean.
- `eslint` on the main changed files is clean.
- The lighter suites pass: `cad-files`, `pro-files-source`, `shaper-qr`, `print-mark` and `units-isolation` (94 tests).
- A scratch script wrote the STEP for all 21 winged fixture boards. None of the files contains a `NaN` or an `Infinity`. The script measured the smallest gap between knots along the board on each one (WR-02).

**What holds up against the brief:**
- **Rule 1:** the new placement maths is in `lib/geometry/print-mark.ts` and `template.ts`, it is pure, and it has tests.
- **Rule 2:** no stray 25.4 or other conversion factor was added anywhere. Every point-to-millimetre step goes through `inchesToMm`, and the units-isolation walk includes the long sheet.
- **Safari's rule:**
  - The STEP and .dxf buttons call `download()` synchronously on bytes that were made ahead of the tap.
  - The long sheet is built and saved in the same synchronous handler. Helvetica is built in, and jsPDF's PNG decode is synchronous.
- **The CAD files:**
  - The writers carry no unit conversion.
  - The board's name reaches the STEP text only through a sanitiser.
  - Every file name goes through `boardFileStem`.

**Key concerns:**
1. **The premium gate only stops someone who uses the buttons as intended (WR-01).** It is not the server-enforced guarantee D-15 describes.
2. **A square wing step puts two knots 0.000025 mm apart (WR-02).** That is 40 times smaller than the 0.001 mm tolerance the file itself declares, and Fusion 360 has only been tried on boards without wings.
3. **The long sheet's Download PDF never re-checks `proFiles` (WR-03).**
4. **When the background worker fails, both files are rebuilt automatically on the page's own thread (WR-04).**

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: The premium gate stops a shaper pressing a button, not a determined one. D-15's "never receives a way to make the file" does not hold

**File:** `components/3d/use-cad-files.ts:82,95`, `components/template/export-preview-dialog.tsx:316`, `components/template/build-long-sheet-pdf.ts:24-75`, `components/brand-provider.tsx:231`, `lib/export/pro-files-source.test.ts:85-94`

**Issue:** D-15 and the brief say a free account's page "never receives a way to make the file, not just a disabled button." What was built is narrower: a free page never *runs* the builders. Three things in the code show the difference.

1. **The free page's own JavaScript points at the premium code:**
   - `new URL("./cad-files.worker.ts", import.meta.url)` and `import("@/lib/export/cad-files")` in `use-cad-files.ts`.
   - `import("./build-long-sheet-pdf")` in the dialog.

   The bundler turns each of these into a public `/_next/static/chunks/...` address. That address is in every visitor's bundle, premium or free, and anyone can fetch it.
2. **The long sheet's "premium" module is about 100 lines of glue.** Everything it calls is exported from modules a free page already loads statically:
   - `computeLongSheetLayout`, `longSheetSquareBlockPlacement` and `longSheetShopLines` (`lib/geometry/template.ts`).
   - `drawOutlineCurve`, `drawMarks`, `drawScaleSquare` and `drawNameBlock` (`build-template-pdf.ts`, all newly exported).
   - `markBlockPlacement` (`print-mark.ts`).

   Likewise, the 3D .dxf's face writer is `writeDxf`'s new `faces` parameter plus `CNC_LAYERS.mesh`. Both live in `dxf.ts` and `cnc-files.ts`, which `export-cnc.ts` imports statically, so whether they reach a free page depends on tree-shaking.
3. **`proFiles` is a client-side boolean on a React context** (`handoff.kind !== "locked"`). Flipping it in React DevTools unlocks the card and both buttons, and they then work normally.

`pro-files-source.test.ts` only checks that nothing imports the three builder modules *statically*. That is weaker than what its own docblock says it guarantees.

No money depends on this today, because billing is M5. That is the only reason this is a WARNING and not a BLOCKER, and it should be settled before M5 makes premium a paid tier.

**Fix:** Choose one of these explicitly and record it:
- **(a) Accept the gate as a UI gate.** Then reword D-15, the `pro-files-source.test.ts` docblock and the comments in `use-cad-files.ts` and `export-preview-dialog.tsx` to say "a free page never loads or runs the builders", not "never receives a way to make the file". Add a pre-M5 to-do to revisit.
- **(b) Enforce it.** Make the files on the server behind `isPremiumClaims`, for example in a route handler that rebuilds the surface from the saved board. This would amend D-19 and needs a new plan.

### WR-02: A square wing step puts two knots 0.000025 mm apart, below the STEP file's own 0.001 mm tolerance. No winged board has been through the Fusion 360 check

**File:** `lib/export/step.ts:283-299` (patches), `step.ts:347` (`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-03)…)`); the cause is upstream in `lib/geometry/board-surface.ts` (`WING_HAIR_MM = inchesToMm(1e-6)` rings either side of a square step)

**Issue:** The surface puts two rings a hair either side of a square wing step, 2.54e-5 mm apart. The writer:
- uses every ring as a knot along the board;
- breaks a patch only where the topology changes, which a wing step does not;
- rounds the knots to 6 decimals.

Measured on the fixtures (`wing|fish|square`, `wing|midlength|square`, `wing|longboard|square`), the smallest gap between knots along the board is **0.000025 mm**. The same file declares 0.001 mm as the size below which two points count as the same point. So every surface strip there has a span 40 times narrower than that tolerance, with a near-vertical sideways slope across it. A CAD kernel may merge the two knots, which leaves a single knot of multiplicity 4 and a break in the surface. It may report a sliver face, or refuse the solid.

The D-02 and D-22 acceptance runs covered a Shortboard, a Fish, a Shortboard with four channels and a 12'0" Longboard: none of them winged. OpenCascade accepting the file in the tests does not show that Fusion 360 (Parasolid) will. D-04 requires that "the wings" come through true.

**Fix:**
1. Before go-live, have the founder open a square-wing STEP in Fusion 360 (for example `wing|longboard|square`, or a TEMPLATE board with a square wing) and run Inspect › Check / Compute on it.
2. If Fusion flags it, change the writer so the hair rings never become knots:
   - **Either** treat the square step as a topology break: end one patch at the inner hair ring and start the next at the outer one, with the step's sideways wall as its own face between them.
   - **Or** drop one of the two hair rings from the STEP's knot list and let the patch boundary carry the step.

   ```ts
   // in the patch loop: break wherever two neighbouring stations are closer than the file's tolerance
   const STEP_LINEAR_TOL_MM = 1e-3;
   if (spanSig(i) !== spanSig(i - 1) || rings[i + 1].station - rings[i].station < STEP_LINEAR_TOL_MM) { … }
   ```
3. Whichever way it is fixed, add a `step.test.ts` assertion that no knot gap is under the declared uncertainty.

### WR-03: The long sheet's Download PDF works whenever the card is picked, without re-checking `proFiles`

**Status: FIXED** in `4215f20a` (browser proof in `4d3ffacc`). The long sheet counts as picked only while `proFiles` is true, Download PDF returns before saving when it is false, and a picked long sheet goes back to Full Sized Template through a render-phase reset. Pinned by `lib/export/pro-files-source.test.ts` and by `e2e/long-sheet.spec.ts` (premium turns off while the sheet is picked).

**File:** `components/template/export-preview-dialog.tsx:465-482, 486, 541-552`

**Issue:** Whether the card is locked is decided when the cards are drawn: `artifactCards(system, proFiles)` and `pickArtifact` ignoring a locked card. Downloading is not tied to that:
- `longSheetPicked = artifact === "long-sheet"` never reads `proFiles`.
- `handleDownloadLongSheet` never checks it either.
- `artifact` is component state that survives a change in `proFiles`.

`proFiles` is the server's handoff prop. It flips to `false` when the layout re-renders with a locked handoff, for example after signing out or a lapse. If a premium shaper picked One Long Sheet, the picker now shows the card locked, but the footer still offers **Download PDF**. The builder is already cached in `longSheetModule.current`, so the press saves the file.

On the 3D page this case is handled: `cadAvailability` becomes `"locked"` and the click handlers check it. The two premium surfaces disagree.

**Fix:**
```tsx
const longSheetPicked = artifact === "long-sheet" && proFiles;
// …and in handleDownloadLongSheet:
if (!proFiles) return;
```
Also send `artifact` back to `"full"` when `proFiles` turns false, using the dialog's existing render-phase reset pattern.

### WR-04: When the background worker fails, both 40 MB files are rebuilt on the page's own thread without the shaper asking

**Status: FIXED** in `331c4b60`. The page-thread fallback runs only where a Worker cannot be constructed; `onerror`, `onmessageerror` and a `postMessage` throw now finish as the existing failed state, and the next tap's `retry()` starts a fresh worker. Pinned by `lib/export/pro-files-source.test.ts`.

**File:** `components/3d/use-cad-files.ts:119-128`

**Issue:** If the worker fails (`onerror`, `onmessageerror`, or a `postMessage` throw), `onPage()` runs straight away: it imports the writers and calls `cadFiles()` on the page's own thread.
- On a phone that is the 1.5–3 s build D-19 measured, plus about 40 MB of strings and arrays, all while the 3D scene is running.
- The usual reasons a worker dies are running out of memory, or a chunk that failed to load after a deploy. The first is exactly the case where a second attempt on the page is most likely to freeze or crash the tab.
- It happens on page load with no tap, so the shaper sees the 3D page lock up with no idea why.

The fallback makes sense where a module worker cannot be *constructed* at all (lines 93-104). It is not a sensible answer to a worker that started and then failed.

**Fix:** Keep the fallback on the page's thread only for the case where the Worker cannot be constructed. On `onerror`, `onmessageerror` or a `postMessage` throw, call `finish({ kind: "failed" })`. The failed line then appears and the next tap's `retry()` starts a fresh worker.
```ts
worker.onerror = (event) => { event.preventDefault(); release(); console.error("CAD worker failed"); finish({ kind: "failed" }); };
worker.onmessageerror = () => { release(); finish({ kind: "failed" }); };
```

## Info

### IN-01: The CAD buttons' done line stays when it no longer fits the board, including on a board that can't be drawn

**File:** `components/3d/three-d-screen.tsx:544-575`, `components/3d/three-d-controls.tsx:466-476,490-503`

**Issue:** `stepResult` and `dxfResult` are never reset. The line is drawn whenever the section isn't locked, so it stays in two situations:
- **After the board changes:** "Downloaded Fish.step. One solid from 212 cross-sections…" stays under buttons that now read `Preparing…` for a different board.
- **When the board can't be drawn:** the buttons are disabled, and the line still sits under them beside the `.brd`'s "nothing to export" line.

The `.brd` line keeps its done line in the same way, but there a new export replaces it inside the tap. These buttons are rebuilt in the background, so the old count and file name stay visible next to a different board.

**Fix:** Reset both result states to idle whenever the CAD build changes, for example by keying them on `cad.state` leaving `"ready"`, or by storing the build they belong to. Hide the lines when `availability === "cant-build"`.

### IN-02: `print-mark.ts` copies the QR's size instead of importing it

**File:** `lib/geometry/print-mark.ts:40-41`

**Issue:** `QR_SQUARES = 25` and `QR_QUIET_SQUARES = 4` duplicate `SHAPER_QR_SIZE` and `SHAPER_QR_QUIET_MODULES` in `lib/site/shaper-qr.ts`. Those exported constants are used only by tests. If the code is ever regenerated at version 3 (29 squares), the drawing code would draw 29 rows of squares in a box sized for 25, so the squares would run into the logo.

**Fix:** Import `SHAPER_QR_SIZE` and `SHAPER_QR_QUIET_MODULES`, or use `SHAPER_QR_ROWS.length`, in `print-mark.ts`.

### IN-03: `cncFiles` now works out the outline, the profile lines and the slices twice

**File:** `lib/export/cnc-files.ts:79-91`

**Issue:** `cncFiles` still calls `boardFileOutlineLoop`, `boardProfileLines` and `boardSlices` for the text files, and `wireframePolylines(surface)` calls all three again. The files come out the same, but the two lists can now drift apart if one call site changes and the other doesn't.

**Fix:** Have `wireframePolylines` take the three pieces as arguments, with a small wrapper that builds them from the surface, and give `cncFiles` the pieces it already has.

### IN-04: The file content types are not the registered ones

**File:** `components/download.ts:29-30`

**Issue:** `STEP_MIME = "application/step"` and `DXF_MIME = "application/dxf"`. The IANA-registered types are `model/step` and `image/vnd.dxf`. Desktop browsers go by the `download` name, but some Android download managers and iOS's Files hand-off go by the type.

**Fix:** Use `model/step` and `image/vnd.dxf`, or `application/octet-stream` as the `.brd` does, so no platform tries to preview the file.

### IN-05: The STEP header's time and file name are not the file's

**File:** `lib/export/step.ts:39,368`

**Issue:**
- **Time:** every file the 3D page saves says it was written at `2026-12-09T00:00:00`. The fixed time makes the bytes repeatable for the tests, but production passes no `stamp`.
- **Name:** `FILE_NAME('${safe}.step'…)` uses the sanitised product name, while the file is saved under the `boardFileStem` name. For example, `Fish 5'10"` becomes `Fish 510.step` inside the file and `Fish 5'10.step` on disk.

**Fix:** In `cadFiles`, pass the real time when called from the worker, and keep the fixed default for tests. Optionally pass the saved file name through the same sanitiser.

### IN-06: The 0.25 mm minimum for a QR square is only enforced by tests

**File:** `lib/geometry/template.ts:74`, `lib/geometry/print-mark.ts:362-377`

**Issue:** `OVERVIEW_MARK_MIN_QR_MODULE_MM` is exported from production code, but nothing in production reads it. `footMarkRect` clamps the scale only to `[0, 1]`. The rail-page sweep covers every thickness up to the 5" maximum, so nothing breaks today. But if the room left under the rail ever shrinks (a taller key, a new heading row), the code would quietly print a QR code nobody can scan, or none at all at scale 0, and only the sweep would catch it.

**Fix:** In `footMarkRect`, put a floor under the scale so a square is never under the minimum, accepting a little overrun into the margin, or leave the mark off with a flag. Otherwise move the constant next to the tests that use it.

---

_Reviewed: 2026-12-10T04:52:45Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Founder's dispositions (2026-12-10)

- WR-01: shipped as is; the files move to the server before M5 (20-CONTEXT D-26 and the to-do).
- WR-02: a square-wing Fish joins the founder's Fusion 360 check before the push (D-27).
- IN-01 … IN-06: not fixed for this release.
