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
| **Quick run command** | `npx vitest run lib/geometry/photo-guide.test.ts lib/photo-isolation.test.ts components/viewer/toolbar-button.test.ts components/design/board-lock-scope.test.ts lib/legal` |
| **Full suite command** | `npm run lint && npx tsc --noEmit && npm test`, then the scoped e2e below |
| **Estimated runtime** | about 90 seconds for the units; the scoped e2e takes several minutes |

---

## Sampling Rate

- **After every task commit:** the quick run command, plus `npx tsc --noEmit` and `npm run lint`.
- **After every plan wave:** `npm test`, plus the touched e2e specs on `desktop` and both phone projects once:
  - `e2e/photo-trace.spec.ts`
  - `e2e/viewer-toolbar.spec.ts`
  - `e2e/template-toolbar.spec.ts`
  - `e2e/outline-ghost.spec.ts`
  - `e2e/template-sideways-readings.spec.ts`
  - `e2e/touch-sizing.spec.ts`
  - `e2e/board-lock-screens.spec.ts`
- **Before `/gsd-verify-work`, all of these must be green:**
  - lint, tsc and `npm test`;
  - the TEMPLATE and outline specs;
  - the new spec on `desktop`, `iphone` and `android`;
  - `npm run test:e2e:prod`;
  - `e2e/desktop-baseline.spec.ts` with only `outline-desktop-desktop-darwin.png` re-recorded.
- **Max feedback latency:** 120 seconds for the per-task units.

---

## Per-Task Verification Map

The planner fills in task IDs. Every D-number in `23-CONTEXT.md` maps to a test in `23-RESEARCH.md`, under "Phase Requirements -> Test Map". The key rows:

| D | Behaviour | Test type | Command |
|---|-----------|-----------|---------|
| D-10, D-20 | Tip-to-tip similarity: nose→nose, tail→tail; pure scale, never mirrored; the inverse; null under the minimum pick distance; recomputed from the length | unit | `npx vitest run lib/geometry/photo-guide.test.ts` |
| D-12 | Crop band half-width is 0.2 × L, with gradient stops 0, .3, .7, 1 | unit | same |
| D-10, D-11 | The picked tips land on the outline's tips within 1 px at 1×, 4×, Wide View and Rotate | e2e | `npx playwright test e2e/photo-trace.spec.ts --project=desktop` |
| D-01, D-21 | The camera is leftmost and every other button stays in place; it has a 44-dot box on a coarse pointer | e2e | the updated toolbar specs and `touch-sizing.spec.ts` |
| D-02, D-03, D-17 | Menu order, the menu with no photo, the shooting line, the live length note, and the chip | e2e | `e2e/photo-trace.spec.ts` |
| D-04 to D-09 | Pick view: hints by pointer, markers, level lines, loupe, wording, Pick Again from the last marks, and Cancel | e2e (desktop, plus touch on `android`) | same |
| D-13 | Slate shows the photo unflipped | e2e | same |
| D-15 | The photo shows on VIEWER and on the WINGS close-up and whole-board view, and is absent elsewhere | e2e | same |
| D-16 | It survives a hop to ROCKER; it is gone after a reload, another board or Remove; the blob is revoked; localStorage is clean | e2e + unit | `e2e/photo-trace.spec.ts`, `lib/photo-isolation.test.ts` |
| D-18 | No save, export, print, Shop or server module imports the store; the snapshot, board file and open-board copy carry no `blob:`; `DesignSnapshotFields` is unchanged; no network request carries the photo | unit + e2e | `npx vitest run lib/photo-isolation.test.ts lib/models`, plus the spec |
| D-19 | The privacy paragraph is in place and no heading moved | unit | `npx vitest run lib/legal` |
| D-22 | The GUIDE words are unaffected | unit | `npx vitest run components/guide lib/geometry/guide-pages.test.ts` |
| (StrictMode) | The tracer works on a production build | e2e:prod | `npm run test:e2e:prod` |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `lib/geometry/photo-guide.ts` + `photo-guide.test.ts`
- [ ] `lib/photo-isolation.test.ts`: the leak walk, a check that each `apply*` calls the drop, and a pin on the key set
- [ ] `components/outline/photo-guide-store.ts`, with `useSyncExternalStore` and a null server snapshot
- [ ] Run the GUIDE tests once, to confirm a new viewer control needs no GUIDE card
- [ ] A small generator for the `e2e/fixtures/` test image: a made-up board, never a real photo

---

## Manual-Only Verifications

| Behavior | D | Why manual | Test instructions |
|----------|---|------------|-------------------|
| Pinch, zoom and the loupe feel on a real iPhone | D-05, D-07 | WebKit pinch cannot be driven from Playwright | The founder uploads one of his own product shots on his phone and picks both tips |
| A real iPhone photo (HEIC→JPEG, EXIF orientation) shows upright | D-10 | It needs a real camera file | Take a photo with the iPhone held upright and sideways; both must show upright in the pick view |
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
