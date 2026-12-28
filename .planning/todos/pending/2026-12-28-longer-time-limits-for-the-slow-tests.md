---
created: 2026-12-28
title: Longer time limits for the tests a busy Mac fails
area: tests
files:
  - e2e/board-name-band.spec.ts:167
  - e2e/shop-mark-on-pages.spec.ts:226
  - e2e/undo-redo.spec.ts:253
  - e2e/blank-makers.spec.ts:240
  - e2e/rocker-blanks.spec.ts:122
  - e2e/step-nav.spec.ts:312
  - e2e/tip-below-center.spec.ts:35
  - e2e/brd-fit-preview.spec.ts:603
  - e2e/fit-defaults.spec.ts:268
  - lib/geometry/rail-lift.test.ts
---

## Problem

Phase 28's closing run failed these on time, not on what they check. Seven browser walks need more than 30 s and passed twice with 120 s. The rail-lift "beside a concave" test needs more than Vitest's 5 s when the Mac is busy.

`brd-fit-preview` b10 holds the blank suggestions to 5 s, which only a production build meets on the iPhone engine (2.8 s; the test server takes about 12 s, before Phase 28 as after it).

`fit-defaults` on Android found the Done button off the screen twice on a busy Mac, then passed 6 of 6. Not explained.

## Solution

Give the seven walks and the rail-lift test their own limits. Move b10's five-second promise to `e2e/prod/`, and keep the rest of b10 where it is. Look at whether the settings window's own opening focus can undo the test's scroll.
