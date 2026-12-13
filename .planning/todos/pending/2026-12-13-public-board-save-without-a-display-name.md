---
created: 2026-12-13
title: A public board's save path should refuse an account with no display name, not only the Pick a display name box
area: community-board-shop
severity: minor
files:
  - app/design/actions.ts
  - lib/db/shop-writes.ts
  - app/actions/display-name.ts
source: the Phase 21 verifier, 2026-12-13 (21-VERIFICATION.md, notes): the display name is enforced by the dialog only; a crafted or raced save could put a public board in the Shop with no maker, and its card would then omit "Shaped by"
resolves_phase:
---

Phase 21 (D-36..D-40) makes the display name required and unique, and every signed-in shaper is asked for one by the
Pick a display name box before anything else. The box is the only gate: `saveModel` and the Make public path never check
that the account has a name. A save sent around the box (a stale tab, a raced request, a hand-made call) could put a
public board in the Shop with no maker, and the Shop card would draw without its "Shaped by" line.

Close the gap on the server: a save or a Make public that would put a board in the Shop refuses when the account has no
display name, answering a reason the browser can show (open the box). Pin it in `lib/db/ownership.test.ts`'s walk or a
unit test beside the action. Nothing changes for a shaper who has a name, which after the box is everyone.
