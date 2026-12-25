# Phase 27: Tier Names, the Pricing Page and the Locks in the Page — SPEC

**Written:** 2026-12-25 (planning, from ROADMAP § Phase 27, REQUIREMENTS.md and 27-CONTEXT.md D-01..D-12)
**Requirements:** TIER-01, TIER-02, TIER-03, TIER-04, TIER-05, TIER-06, SRV-03, BILL-01, BILL-07

**Design contract:** `.planning/sketches/029-pricing-page/` (approved by the founder 2026-12-25) stands in for a UI-SPEC.

## Requirements

- **TIER-01:** Three tiers named FAIR (its price reads "Free"), GOOD ($6 a month) and EPIC ($15 a month), always in capitals, each name set once beside the tier table. (D-01, D-02.)
- **TIER-02:** FAIR uses every design screen, every Advanced menu, every fin model, the 3D view and every GUIDE.
- **TIER-03:** With a free account, FAIR prints the Overview Sheet and the whole order form with a small "Designed with Shaper Assistant" line; a visitor sees every preview and is asked to make a free account at Print. (D-08, D-09, D-10, D-12.)
- **TIER-04:** GOOD also prints the Full Sized Template, the Paper Saver and RAILS' full-size rail, prints the order form without the line, traces over a photo, exports a `.brd` and opens one as a board. (D-08..D-10.)
- **TIER-05:** EPIC also gets the One Long Sheet, STEP, 3D `.dxf` and its own branding on the order form, the 3D bay's walls and in the Shop. (D-08, D-10.)
- **TIER-06:** On every tier a shaper still saves and opens the app's own board file, sees a `.brd` preview and deletes the account. (D-08.)
- **SRV-03:** The locks that can only live in the page are listed in one place, each tested, and none ever strips or changes a value in a board.
- **BILL-01:** Anyone can open the pricing page: three cards, a full table, Monthly / Yearly, the tax line. (D-03, D-04, D-05.)
- **BILL-07:** Every locked control says which tier unlocks it and leads to the pricing page. (D-06, D-07, D-11.)

## Constraint on all of them

With the switch off or at `interim`, every screen, printout and word is exactly what it is today.

## Out of scope

Saved-board and private-board limits (28); checkout, managing a plan, trials and granted tiers (29); the founders' reward (30); the terms, the billing FAQ and the heads-up to shapers (31); the belly + Symmetrical fix (its own quick task).

## Edge Coverage

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| (filled by the research) | BILL-07 | unresolved | placeholder |

## Prohibitions

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| (filled by the research) | SRV-03 | unresolved | placeholder |
