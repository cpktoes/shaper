---
created: 2026-12-25
title: A way to play "your plan could not be read" in a browser test
area: testing
severity: minor
files:
  - lib/entitlements-server.ts
  - e2e/helpers/plan.ts
  - e2e/locks-account.spec.ts
  - e2e/locks-template.spec.ts
source: Phase 27 code review, IN-05 (27-REVIEW.md). Set aside to Phase 28, which reads the same record to count boards.
resolves_phase: 28
---

# A way to play "your plan could not be read" in a browser test

When the app cannot read a shaper's record for a moment, it must never tell them they lack a plan (27-CONTEXT D-16): no
padlock, no plan named. The rule itself (`lockOf`) is tested, but the screens around it are held only by tests that match
the source text. One of those pinned a fault for a while (WR-02, the One Long Sheet's "try again" that never tried).

Add a sixth stand-in beside the dev picker's five, never in a production build, that makes the server report the record as
unreadable for this browser. Then walk the screens once as that shaper: no padlock anywhere, YOUR BRAND's line, the save
box, the One Long Sheet, the rack's Shop row. Phase 28's board cap needs the same state, so build it there.

**Closed 2026-12-28:** built in Phase 28 (its SUMMARY files) and walked by the founder.
