---
created: 2026-12-10
title: On a locked board's 3D page, a second tap on Room doesn't switch it back off
area: 3d
severity: minor
files:
  - components/3d/three-d-show-buttons.tsx
  - e2e/board-lock-screens.spec.ts
source: found by the browser suite at Phase 20's gates (x-3d), 2026-12-09; already on the live site before Phase 20 (A/B on main 33583f11)
resolves_phase:
---

`e2e/board-lock-screens.spec.ts` x-3d fails on iPhone, Android and desktop. When a board is locked, the 3D corner's Room
switch (the 5th lock-exempt button) turns on with one tap but doesn't turn off with the next: expected aria-pressed
"true", received "false" at line 1027. It fails the same way on the live code from before Phase 20. Find why the second
tap doesn't flip Room back while locked, fix it, and get x-3d green on all three profiles.
