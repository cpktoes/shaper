# Phase 28: Saved-Board Limits That Never Take a Board Away — SPEC

**Written:** 2026-12-27 (planning, from ROADMAP § Phase 28, REQUIREMENTS.md and 28-CONTEXT.md D-01..D-22 and 28-RESEARCH.md)
**Requirements:** LIMIT-01, LIMIT-02, LIMIT-03

**Design contract:** the founder was asked on 2026-12-27 whether he wanted a UI-SPEC first and chose "Plan from the pictures", for this phase only. The drawn examples he picked in the discussion, written down in 28-CONTEXT.md D-01..D-11, stand in for it, with two looks already live as the pattern: the sign-in strip (`components/auth/sign-in-banner.tsx`) and the lock window (`components/locks/`). The `ui.plan-gate` and `ui.safety-gate` checks will keep reporting a missing UI-SPEC; this approval is why planning and the build go on. He sees every new surface and every new word at the look.

## Requirements

- **LIMIT-01:** FAIR saves up to 3 boards, all public; GOOD up to 25, of which up to 5 private; EPIC up to 100, private by default. The numbers live in `LIMITS` in the tier table and nowhere else. (D-05, D-06, D-07, D-10, D-16, D-18.)
- **LIMIT-02:** A shaper at the limit is told plainly why a new board won't save and how to make room (the pricing page, or delete a board), and keeps the work. The server refuses on every path that makes a board: first save, Duplicate, Open as a Copy, Import my designs, Open as a Board. (D-01, D-02, D-03, D-07, D-09, D-10, D-13, D-14, D-17, D-18, D-21.)
- **LIMIT-03:** Dropping a tier or cancelling never deletes, hides or publishes a board. Boards over the number open, edit, autosave, rename, print at the tier's level and can be deleted; private boards stay private; only new boards are blocked. (D-04, D-08, D-11, D-12, D-15, D-20.)
- **ROADMAP criterion 4:** an account holding 100 boards opens the home page and its Board Rack on a phone without a long wait, measured on a production build: drawn no more than 2.0 s after a 3-board account is, longest freeze under 1.0 s, on the emulated phone in 28-RESEARCH.md § H. (D-19.)

## Constraint on all of them

With the switch off or at `interim`, every screen, word, save and import is exactly what it is today.

## Out of scope

Checkout, trials and granted tiers (29); whether a founder's older boards use up spaces (30); the terms (31); more than 100 boards (RACK-01).

## Edge Coverage

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Boundary: one under, at, over each cap | LIMIT-01 | resolved | Table in finding C; unit tests |
| Two devices or tabs saving at once | LIMIT-01 | resolved | Per-owner lock in the batch; proof is the development script (not yet run) |
| Two devices making a board private at once | LIMIT-01 | resolved | Same lock around the guarded update |
| Hidden board, hidden and private | LIMIT-01 | resolved | Counts as saved; counts as private |
| Switch off, interim, Preview | all | resolved | Today's statements; no request, strip or new words |
| Record unreadable | LIMIT-01, LIMIT-02 | resolved | Writes throw; nothing claimed (`limitsInForce` null) |
| Signed out at a full rack, then signs in | LIMIT-02 | resolved | Server refuses with its own numbers |
| Stale count in another tab | LIMIT-02 | resolved | Server decides; words may lag until re-asked |
| First save's answer lost, pressed again | LIMIT-02 | dismissed | Pre-existing second row; nothing lost; rack shows it |
| Refusal arrives after another board took the screen | LIMIT-02 | resolved | Dropped, as other late answers are |
| Import: more than fit, copies, over 100 entries, half-finished | LIMIT-02 | resolved | Tick list; guard per row; left-out list |
| Import: unshowable name, no private room | LIMIT-02 | resolved | Left out and named; name box on the row |
| Every board locked at the limit | LIMIT-02 | resolved | Unlock from the menu, then delete |
| Over the number: strip, window, name box, heading wording | LIMIT-03 | resolved | Never "12 of 3" or "board 4 of 3" |
| Over the number: "print as before" | LIMIT-03 | resolved | "open, edit and save as before" (D-15) |
| Duplicate of a private board publishes a copy | LIMIT-03 | resolved | Asks first on GOOD and FAIR (D-13) |
| Never-saved board on the rack and the heading count | LIMIT-02 | resolved | Saved boards only (D-16) |
| 100 boards on a phone | Criterion 4 | resolved | Measured; fix 1 meets the proposed number in the scratch build |
| EPIC private cap lowered below its saved cap | LIMIT-01 | dismissed | Not reachable with today's table |
| Rack known full, Save pressed on an unnamed board | LIMIT-02 | resolved | Window at once, count asked afresh first (D-14) |
| Count looks full but a board was deleted elsewhere | LIMIT-02 | resolved | The fresh count finds room and the name box opens (D-14) |
| Import: two or more new boards that all fit | LIMIT-02 | resolved | The tick list with every board ticked (D-22); one new board that fits is as today |

## Prohibitions

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| A plan change must not delete, hide, publish or write any board | LIMIT-03 | resolved | No such code today; source test lists every write site on `models` |
| The page must not supply a count, cap, tier or visibility that decides | LIMIT-01 | resolved | No parameter; `server-trust.test.ts`; action tests |
| No path may leave an account over a cap by creating or making private | LIMIT-01 | resolved | Guarded writes under lock; exact-SQL test and race script |
| Save over, rename, lock and delete must not be limit-checked | LIMIT-03 | resolved | Source test (D-04) |
| An unreadable plan must not be refused for a limit or shown one | LIMIT-02 | resolved | Unit and unreadable walk |
| Off and interim must not change any screen, word, save or import | all | resolved | Null-limit branch is today's code; `live-today` and `live-interim` walks |
| A board must not be made public because private room is used up | LIMIT-03 | resolved | Import and toggle refuse instead; unit tests |
| A refused copy must not raise the original's copy count | LIMIT-02 | resolved | Conditional bump; SQL test |
| A refusal must not change or discard the board on screen | LIMIT-02 | resolved | Store state untouched; walk |
| The page must not say "12 of 3" or "board 4 of 3" | LIMIT-03 | resolved | Wording function tests |
| Import and board-file files must not use lock parts | LIMIT-02 | resolved | Existing `enforcement.test.ts` |
| A private board must not be copied into the Shop without saying so | LIMIT-03 | resolved | D-13; browser walk on GOOD and FAIR |
