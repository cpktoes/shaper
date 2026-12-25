# Phase 27: Tier Names, the Pricing Page and the Locks in the Page — SPEC

**Written:** 2026-12-25 (planning, from ROADMAP § Phase 27, REQUIREMENTS.md and 27-CONTEXT.md D-01..D-19 and 27-RESEARCH.md)
**Requirements:** TIER-01, TIER-02, TIER-03, TIER-04, TIER-05, TIER-06, SRV-03, BILL-01, BILL-07

**Design contract:** `.planning/sketches/029-pricing-page/` (approved by the founder 2026-12-25) stands in for a UI-SPEC. After wave 1 the `ui.safety-gate` check stopped the build for the missing UI-SPEC; the founder was asked and chose "Go on from the mock-up" (2026-12-25), for this phase only. The check will keep reporting a block after each wave; this approval is why the build goes on.

## Requirements

- **TIER-01:** Three tiers named FAIR (its price reads "Free"), GOOD ($6 a month) and EPIC ($15 a month), always in capitals, each name set once beside the tier table. (D-01, D-02.)
- **TIER-02:** FAIR uses every design screen, every Advanced menu, every fin model, the 3D view and every GUIDE.
- **TIER-03:** With a free account, FAIR prints the Overview Sheet and the whole order form with a small "Designed with Shaper Assistant" line; a visitor sees every preview and is asked to make a free account at Print. (D-08, D-09, D-10, D-12.)
- **TIER-04:** GOOD also prints the Full Sized Template, the Paper Saver and RAILS' full-size rail, prints the order form without the line, traces over a photo, exports a `.brd` and opens one as a board. (D-08..D-10.)
- **TIER-05:** EPIC also gets the One Long Sheet, STEP, 3D `.dxf` and its own branding on the order form, the 3D bay's walls and in the Shop. (D-08, D-10.)
- **TIER-06:** On every tier a shaper still saves and opens the app's own board file, sees a `.brd` preview and deletes the account. (D-08.)
- **SRV-03:** The locks that can only live in the page are listed in one place, each tested, and none ever strips or changes a value in a board.
- **BILL-01:** Anyone can open the pricing page: three cards, a full table, Monthly / Yearly, the tax line. (D-03, D-04, D-05.)
- **BILL-07:** Every locked control says which tier unlocks it and leads to the pricing page. (D-06, D-07, D-11, D-13, D-15, D-16.)

## Constraint on all of them

With the switch off or at `interim`, every screen, printout and word is exactly what it is today.

## Out of scope

Saved-board and private-board limits (28); checkout, managing a plan, trials and granted tiers (29); the founders' reward (30); the terms, the billing FAQ and the heads-up to shapers (31); the belly + Symmetrical fix (its own quick task).

## Edge Coverage

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Switch off / interim | all | resolved | `lockOf` never `padlock`; exhaustive unit test plus unchanged suite |
| Preview deployment | all | resolved | `switchMode` forces off |
| Unreadable record | TIER-03, TIER-04, BILL-07 | resolved | treated as open for drawing; server still refuses writes |
| Visitor vs free account | TIER-03 | resolved | `signedIn` on the handoff; paid lock is checked before the account rule |
| Sign-in while a window is open | BILL-07 | resolved | `router.refresh` updates the handoff, window closes, no auto print |
| Sign-out or lapse mid-visit | TIER-04, TIER-05 | resolved | photo kept on screen; server refusal shows tier wording; brand falls back |
| Window opened from inside a window | BILL-07 | resolved | nested in the opener's React tree; browser test on export, rail, `.brd` dialogs |
| Window opened from a menu | BILL-07 | resolved | dialog rendered outside the menu |
| Offline / Home Screen app | BILL-07, TIER-03 | resolved | state arrives with the page; See Plans offline fails like any navigation |
| Locked board (board lock) | BILL-07 | resolved | paid-lock buttons are `data-lock-exempt` |
| Metric | BILL-01, TIER-05 | resolved | widths through `formatMark`; foot unaffected |
| Phone 360-430, held sideways | BILL-07, BILL-01 | resolved | absolute badge, scrolling dialog, cards stack below the app's own 820 line and the table shrinks |
| Longest page titles, page 9 of 9 | TIER-03 | resolved | title fit rule with a no-overlap test |
| Both CAD features moved apart | BILL-07 | resolved | row and locks test one tier or split; recommend a lock per button |
| Feature moved in the table | BILL-01 | resolved | model built from a table argument; test moves one |
| `/pricing` while not live | BILL-01 | resolved | `notFound()`, metadata gated, e2e and prod spec |
| Empty state: visitor with no board | TIER-03 | resolved | locks do not depend on a board |
| Saved board with channels, wings, brand, private flag | SRV-03 | resolved | no lock writes to the board; never-strip test |
| Saved-board limits | TIER-01 | dismissed | Phase 28 |
| Real payment on Choose buttons | BILL-01 | dismissed | Phase 29 |

## Prohibitions

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| Must not change any screen, printout or word with the switch off or at interim | all | resolved | unit matrix, unchanged e2e, golden |
| Must not change or remove any value on a board because a feature is locked | SRV-03 | resolved | lock modules import no store setters (source test); e2e compares the stored open board before and after |
| Must not drop a traced photo from lock code | SRV-03, TIER-04 | resolved | `lib/photo-isolation.test.ts` |
| Must not lock the app's own board file, the `.brd` preview, Export my designs or account deletion | TIER-06 | resolved | e2e as FAIR with the switch on |
| Must not lock any design screen, Advanced menu, fin model, GUIDE or 3D view | TIER-02 | resolved | the table has no such id; e2e walk as FAIR |
| Must not tell a shaper whose record could not be read that they lack a plan | BILL-07 | resolved | unit test on `lockOf` |
| Must not send the shaper to the pricing page directly from a locked control | BILL-07 | resolved | e2e: press opens the window, URL unchanged |
| Must not grey a locked control or block its press when the switch is on | BILL-07 | resolved | e2e asserts no `aria-disabled` |
| Must not show the Pricing link or page when not live | BILL-01 | resolved | e2e and `e2e/prod` |
| Must not put the founders' prices in the page | BILL-01 | resolved | test that no client file imports `PRICES` |
| Must not write a tier name in lower or mixed case | TIER-01 | resolved | names are the stored capitals; test on copy files |
| Must not run the catalogue script or touch Stripe from an agent or the app | TIER-01 | resolved | founder's step |
