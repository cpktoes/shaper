---
created: 2026-12-10
title: The locked-board 3D test still expected a three-step Room (a stale test, not an app bug)
area: 3d
severity: minor
files:
  - components/3d/three-d-show-buttons.tsx
  - e2e/board-lock-screens.spec.ts
source: found by the browser suite at Phase 20's gates (x-3d), 2026-12-09; already on the live site before Phase 20 (A/B on main 33583f11)
resolves_phase:
resolved: 2026-12-10 — a stale test, not an app bug
---

`e2e/board-lock-screens.spec.ts` x-3d fails on iPhone, Android and desktop. When a board is locked, the 3D corner's Room
switch (the 5th lock-exempt button) turns on with one tap but doesn't turn off with the next: expected aria-pressed
"true", received "false" at line 1027. It fails the same way on the live code from before Phase 20. Find why the second
tap doesn't flip Room back while locked, fix it, and get x-3d green on all three profiles.

## Resolved (2026-12-10)

It was not an app bug. On a locked board, the founder walked Room through all four steps: the accent room, the blue
room, no room with the logo, no room and no logo. The test still assumed the three steps from before 2026-12-08's
fourth. It also expected the .brd done line at the panel's foot, which is now above Phase 20's two CAD buttons. Both
expectations were brought up to date, and x-3d passes on iPhone, Android and desktop.
