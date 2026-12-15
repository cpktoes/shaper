---
created: 2026-12-15
title: The iPhone board-file preview browser tests stall at "Reading the file…" under the webpack dev server only — and did so before Phase 22
area: testing
files:
  - e2e/brd-fit-preview.spec.ts
  - components/setup/open-board-file.tsx
  - lib/export/brd-fit.ts
---

## Problem

Fifteen of `e2e/brd-fit-preview.spec.ts`'s tests fail on the iPhone project only: after a .brd is picked, the
preview dialog (`[data-brd-fit]`) never appears within the test's 5-second wait, and the page stays on "Reading the
file…". Android and the computer pass the same tests. Found by Phase 22's presets executor (2026-12-15), then confirmed
alone on a quiet machine on the merged branch (b1, b6, b7, b9, b10, b13, b14, b15, b18, b23, b24, b31, b32, b33, b38).

**It is not Phase 22's.** At the phase's base commit da305a1a, in a temporary worktree with nothing else running,
b1 and b6 on the iPhone fail with the identical error ("element(s) not found" at `expect(dialog).toBeVisible()`,
spec line 166 / 365). So the stall predates the makers' curves and the larger catalogue. The last change to this
spec on the iPhone path was 593cc160 ("Open a board file… offers every file, so a .brd can be picked on an iPhone").

**It is webpack-only.** On the main checkout under Turbopack (`PW_PORT=3150 npx playwright test e2e/brd-fit-preview.spec.ts
--project=iphone -g "b1\. |b6\. "`, no `IS_WEBPACK_TEST`), the same two tests pass in 35 s (2026-12-15, branch
dd8da170). The stall only shows with `IS_WEBPACK_TEST=1` — the webpack dev server every executor worktree uses — which
is why executors in worktrees see it and the full suite on the main checkout (Turbopack) does not. So it is not a push
gate problem; it is a worktree-gate problem: an executor cannot prove the iPhone board-file tests from a worktree.

## Next step

Run b1 on the iPhone project alone with `--trace on` and read where the time goes: the file picker on emulated iOS
WebKit, the fit worker, or the dialog's open. Then fix, and rerun the whole spec on all three projects. Until it is
fixed, the iPhone project of this spec is not a push gate — note it in each gate file.
