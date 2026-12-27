# Phase 28: Saved-Board Limits That Never Take a Board Away — SPEC

**Written:** 2026-12-27 (planning, from ROADMAP § Phase 28, REQUIREMENTS.md and 28-CONTEXT.md D-01..D-12)
**Requirements:** LIMIT-01, LIMIT-02, LIMIT-03

**Design contract:** the founder was asked on 2026-12-27 whether he wanted a UI-SPEC first and chose "Plan from the pictures", for this phase only. The drawn examples he picked in the discussion, written down in 28-CONTEXT.md D-01..D-11, stand in for it, with two looks already live as the pattern: the sign-in strip (`components/auth/sign-in-banner.tsx`) and the lock window (`components/locks/`). The `ui.plan-gate` and `ui.safety-gate` checks will keep reporting a missing UI-SPEC; this approval is why planning and the build go on. He sees every new surface and every new word at the look.

## Requirements

- **LIMIT-01:** FAIR saves up to 3 boards, all public; GOOD up to 25, of which up to 5 private; EPIC up to 100, private by default. The numbers live in `LIMITS` in the tier table and nowhere else. (D-05, D-06, D-07, D-10.)
- **LIMIT-02:** A shaper at the limit is told plainly why a new board won't save and how to make room (the pricing page, or delete a board), and keeps the work. The server refuses on every path that makes a board: first save, Duplicate, Open as a Copy, Import my designs, Open as a Board. (D-01, D-02, D-03, D-07, D-09, D-10.)
- **LIMIT-03:** Dropping a tier or cancelling never deletes, hides or publishes a board. Boards over the number open, edit, autosave, rename, print at the tier's level and can be deleted; private boards stay private; only new boards are blocked. (D-04, D-08, D-11, D-12.)
- **ROADMAP criterion 4:** an account holding 100 boards opens the home page and its Board Rack on a phone without a long wait, measured on a production build against a number set in the plan.

## Constraint on all of them

With the switch off or at `interim`, every screen, word, save and import is exactly what it is today.

## Out of scope

Checkout, trials and granted tiers (29); whether a founder's older boards use up spaces (30); the terms (31); more than 100 boards (RACK-01).

## Edge Coverage

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| to be filled by planning research | all | unresolved | placeholder |

## Prohibitions

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| to be filled by planning research | all | unresolved | placeholder |
