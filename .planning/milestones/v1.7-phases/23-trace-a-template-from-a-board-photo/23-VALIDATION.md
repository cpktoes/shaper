---
phase: 23
slug: trace-a-template-from-a-board-photo
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-18
---

# Phase 23 — Validation Strategy

> The per-phase validation contract: which tests run after each task and wave during execution. It comes from the Validation Architecture section of `23-RESEARCH.md`, which maps every D-number to its test.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4 (node environment) for the maths and source-contract tests; Playwright for the browser tests |
| **Config file** | `vitest.config.ts`, `playwright.config.ts`, `playwright.prod.config.ts` |
| **Quick run command** | `npx vitest run lib/geometry/photo-guide.test.ts lib/geometry/photo-guide-text.test.ts lib/photo components/outline lib/photo-isolation.test.ts components/viewer/toolbar-button.test.ts components/design/board-lock-scope.test.ts lib/units-isolation.test.ts lib/legal` |
| **Full suite command** | `npm run lint && npx tsc --noEmit && npm test`, then the scoped e2e below |
| **Estimated runtime** | about 90 seconds for the units; the scoped e2e takes several minutes |

---

## Sampling Rate

- **After every task commit:** the quick run command, plus `npx tsc --noEmit` and `npm run lint`.
- **Wave 2 (three plans in one checkout):** each executor's own gate is its own unit tests, lint and types for its own files, and its own browser spec; a red that is only a neighbour's is written in its SUMMARY and does not stop its commit. After the wave the orchestrator runs one merged gate, one command after another, and wave 3 starts only when it is green: `npm run lint`, `npx tsc --noEmit -p tsconfig.json`, `npm test`, then `npx playwright test e2e/photo-lifetime.spec.ts e2e/photo-pick.spec.ts e2e/photo-menu.spec.ts`.
- **After every plan wave:** `npm test`, plus the touched e2e specs on `desktop` and both phone projects once:
  - the photo specs that exist by that wave, run together as `npx playwright test e2e/photo-`: `photo-trace` (23-01), `photo-lifetime` (23-02), `photo-pick` (23-03), `photo-menu` (23-04), `photo-wings` and `photo-nowhere-else` (23-05)
  - `e2e/viewer-toolbar.spec.ts`
  - `e2e/template-toolbar.spec.ts`
  - `e2e/outline-ghost.spec.ts`
  - `e2e/template-sideways-readings.spec.ts`
  - `e2e/touch-sizing.spec.ts`
  - `e2e/board-lock-screens.spec.ts`
- **Before `/gsd-verify-work`, all of these must be green:**
  - lint, tsc and `npm test`;
  - the TEMPLATE and outline specs;
  - the six photo specs on `desktop`, `iphone` and `android`;
  - `npm run test:e2e:prod`;
  - `e2e/desktop-baseline.spec.ts` with only `outline-desktop-desktop-darwin.png` re-recorded.
- **Max feedback latency:** 120 seconds for the per-task units.

---

## Per-Task Verification Map

Task IDs filled in by the planner (2026-12-18): `23-01/T1` is plan 23-01, Task 1. Every D-number in `23-CONTEXT.md` maps to a test in `23-RESEARCH.md`, under "Phase Requirements -> Test Map". The key rows:

| D | Behaviour | Task | Test type | Command |
|---|-----------|------|-----------|---------|
| D-10, D-20 | Tip-to-tip similarity: nose→nose, tail→tail; pure scale, never mirrored; null under the minimum pick distance | 23-01/T1 | unit | `npx vitest run lib/geometry/photo-guide.test.ts` |
| D-20 | The inverse, the clamp, the fitted picture's box | 23-01/T2 | unit | same |
| D-12 | Crop band is 0.4 of the tip distance wide, centred on the stringer, with fade stops 0, .3, .7, 1 | 23-01/T2 (maths), 23-04/T3 (drawn) | unit + e2e | same, plus `npx playwright test e2e/photo-menu.spec.ts` |
| D-10, D-11 | The picked tips land on the outline's tips within 1 dot, upright and after Rotate | 23-01/T1 | e2e | `npx playwright test e2e/photo-trace.spec.ts` |
| D-10 | A JPEG stored on its side with an EXIF turn shows upright, by `createImageBitmap` and by the image-element fallback | 23-01/T1 | e2e (`desktop`, `iphone`) | `npx playwright test e2e/photo-trace.spec.ts --project=desktop --project=iphone` |
| D-11 | The same at 4×, in Wide View, in those together, after a length change, on both phones upright and sideways | 23-05/T2 | e2e | same |
| D-01, D-21 | The Camera is leftmost and every other button stays in place; it has a 44-dot box on a coarse pointer | 23-01/T1, 23-01/T3 | e2e | `e2e/photo-trace.spec.ts`, the updated toolbar specs and `touch-sizing.spec.ts` |
| D-01 | The dot shows while a picture is in | 23-04/T1 | e2e | `e2e/photo-menu.spec.ts` |
| D-02, D-17 | Menu order, the menu with no picture, the shooting line, the live length note | 23-01/T2 (the notes), 23-04/T1 (the whole menu) | unit + e2e | `lib/geometry/photo-guide-text.test.ts`, `e2e/photo-menu.spec.ts` |
| D-03 | The chip on VIEWER, and on WINGS | 23-04/T2, 23-05/T1 | e2e | `e2e/photo-menu.spec.ts`, `e2e/photo-wings.spec.ts` |
| D-04 | A chosen file opens the pick view; so does Pick the Tips Again | 23-01/T1 | e2e | `e2e/photo-trace.spec.ts` |
| D-04 to D-08 | Pick view: zoom and pan, hints by pointer, markers, level lines, stringer, loupe (never under ×6 of the fitted photo: ×6 at 1×, 2× and 3×, ×8 at 4×), wording | 23-03/T1, T2, T3 | unit + e2e (desktop, plus touch on `android`) | `components/outline/pick-tips-layout.test.ts`, `e2e/photo-pick.spec.ts` |
| D-09 | Cancel on a first pick discards the upload; Cancel otherwise keeps what was there; Pick Again starts from the last marks | 23-01/T1 (Cancel), 23-03/T3 (the marks) | e2e | `e2e/photo-trace.spec.ts`, `e2e/photo-pick.spec.ts` |
| D-13 | Slate shows the picture as it is | 23-04/T3 | e2e | `e2e/photo-menu.spec.ts` |
| D-14 | Works signed out, no lock look | 23-01/T1, 23-04/T1 | e2e | every photo spec runs signed out |
| D-15 | The picture shows on VIEWER and on the WINGS close-up and whole-board view, and nowhere else | 23-05/T1, 23-05/T3 | e2e | `e2e/photo-wings.spec.ts`, `e2e/photo-nowhere-else.spec.ts` |
| D-16 | It survives a hop to ROCKER; it is gone after a reload, another board or Remove; the blob is revoked; the storages are clean | 23-02/T1, 23-04/T1 (Remove) | e2e + unit | `e2e/photo-lifetime.spec.ts`, `components/outline/photo-guide-store.test.ts` |
| D-18 | No save, export, print, Shop or server module imports a photo module; the snapshot, board file and open-board copy carry no `blob:`; no network request carries the picture | 23-02/T2, 23-05/T3 | unit + e2e | `npx vitest run lib/photo-isolation.test.ts lib/models`, `e2e/photo-nowhere-else.spec.ts` |
| D-19 | The privacy paragraph is in place and no heading moved | 23-02/T3 | unit | `npx vitest run lib/legal` |
| D-22 | The GUIDE words are unaffected | 23-01/T1 (first run), 23-02/T3 (recorded) | unit | `npx vitest run components/guide lib/geometry/guide-pages.test.ts` |
| (StrictMode) | The path works on a production build | 23-05/T3 | e2e:prod | `npm run test:e2e:prod` |
| (the gate) | Every scoped suite's EXIT line, the review pictures, the founder's look | 23-06/T1, T2, T3 | gate + manual | `23-06-GATE.md` |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `lib/geometry/photo-guide.ts` + `photo-guide.test.ts` (23-01/T1, T2)
- [ ] `lib/photo-isolation.test.ts`: the leak walk, a check that each `apply*` calls the drop, and a scan of every saved shape's keys (23-02/T2)
- [ ] `components/outline/photo-guide-store.ts`, with `useSyncExternalStore` and a null server snapshot (23-01/T1)
- [ ] Run the GUIDE tests once, to confirm a new viewer control needs no GUIDE card (23-01/T1)
- [ ] A small generator for the test image, `madeUpBoardPhoto` in `e2e/helpers/photo.ts`: a made-up board drawn in the page at test time, never a real photo, and no picture file committed (23-01/T1)

---

## Manual-Only Verifications

| Behavior | D | Why manual | Test instructions |
|----------|---|------------|-------------------|
| Pinch, zoom and the loupe feel on a real iPhone | D-05, D-07 | WebKit pinch cannot be driven from Playwright | The founder uploads one of his own product shots on his phone and picks both tips |
| A real iPhone photo (HEIC→JPEG, EXIF orientation) shows upright | D-10 | The EXIF turn itself has an automated case in both engines; a real camera file (HEIC handed over as JPEG) does not | Take a photo with the iPhone held upright and sideways; both must show upright in the pick view |
| How long the photo lives feels right | D-16 | This is the founder's judgement | Move between pages, reload, open another board |
| The privacy sentence | D-19 | The founder's own words | He rewords the drafted sentence |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
