---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
verified: 2026-12-26T04:16:31Z
status: human_needed
score: 9/9 must-haves verified
behavior_unverified: 0
overrides_applied: 0
gates_pending: [] # All three run at 8e8973eb on 2026-12-25/26; see "Gates run by the orchestrator".
human_verification:
  - test: "Walk 27-WALK.md on the computer as FAIR, GOOD, EPIC and as a visitor."
    expected: "Padlocks appear where the list says and nowhere else; each small window names the right plan and price; See Plans shows the pricing page and the board is as it was."
    why_human: "Look, wording and feel."
  - test: "Sign in for real from inside the two small windows (the lock window's 'Sign in', and Sign In and Sign Up on 'Printing is free with an account')."
    expected: "Both windows close, nothing prints or opens by itself, the next press of Print prints, and the board is unchanged. Decide whether one shared card is clear enough for Sign Up."
    why_human: "No test can sign in with a real account."
  - test: "Walk the same places on your iPhone, upright and held sideways."
    expected: "Every small window fits, both its buttons are in thumb reach, nothing slides sideways and no button has moved to make room for a padlock."
    why_human: "Real device."
  - test: "Look at the pricing page in all four themes, and at Open as a Board and Open as a Copy in Slate and Phosphor."
    expected: "The three bands are the colours you picked; both buttons stand out with readable letters, and look as before in Daylight and Chalk."
    why_human: "How it looks."
  - test: "Signed in, press Save on a new board as FAIR, GOOD and EPIC; then as FAIR export and import your designs on Your data."
    expected: "FAIR reads that private boards come with GOOD, GOOD that one can be made private from the rack, EPIC no line. Export and import work with no padlock."
    why_human: "Needs a real account; the browser suite has none."
  - test: "Print one order form as FAIR and one as GOOD, and one as EPIC with your own logo."
    expected: "FAIR's foot reads 'Designed with Shaper Assistant' clear of the page title; GOOD's has the address alone; EPIC's reads 'Made with'."
    why_human: "Paper."
  - test: "With 'As the live site is today' and 'As the live site will be until charging starts': look for padlocks and the Pricing link; type a Deck Skin in App Default Settings and press Back."
    expected: "No padlock, no small window, no Pricing link. The settings close and the typed number is kept."
    why_human: "Your confirmation that shapers will see nothing but the two button colours and the settings closing."
  - test: "Run the two Stripe test-mode commands in 27-WALK.md."
    expected: "Products renamed to Shaper Assistant Plan: GOOD and Plan: EPIC; 'catalogue as expected'; no livemode true."
    why_human: "Only you run them."
  - test: "Mark up 27-WORDS.md: four wording questions."
    expected: "W-3 is settled (D-24, the Shop choice is hidden while a plan can't be read). What is left is the wording questions."
    why_human: "Your call on wording and design."
---

# Phase 27: Tier Names, the Pricing Page and the Locks in the Page -- Verification Report

**Phase goal:** The founder names the tiers from a mocked-up pricing page, and every screen gives each tier exactly what it includes, every lock naming the tier that unlocks it and leading to the pricing page, all behind the switch until go-live.
**Verified:** 2026-12-26T04:16:31Z (branch `turn-on-pro`, HEAD 2da0fa96, phase started at 4d83a140)
**Status:** human_needed
**Re-verification:** No, first verification

I found no gap that stops the goal. What is left is the founder's own walk, and the three gates the orchestrator runs.

## Goal achievement

### Observable truths

Rows 1 to 5 are the roadmap's five success criteria; 6 to 9 are the rules the plans and rulings add.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Plans are FAIR, GOOD and EPIC, picked from sketch 029; the pricing page is built from the one tier table, monthly and yearly, $6/$48 and $15/$120, tax at checkout | VERIFIED | `lib/entitlements/tier-table.ts` holds names and cents once; `lib/pricing/pricing-model.ts` builds cards and table from it; `pricing-view.tsx` opens on Monthly with "save a third"; tax line in `pricing-copy.ts`; sketch 029 README records the founder's pick. Model, price and name-guard tests pass |
| 2 | FAIR uses every design screen and, with an account, prints the Overview Sheet and the whole order form with "Designed with Shaper Assistant" | VERIFIED | No lock call exists on ROCKER, BOTTOM, VOLUME, FINS or any GUIDE. Line: `use-order-form-sheet-input.ts` sets it only on a padlock answer; `order-form-words.ts` prints it. The four print handlers ask the account rule before opening a tab. Foot tests pass |
| 3 | GOOD and EPIC get what the criterion lists; every control a tier lacks says which plan has it and leads to the pricing page | VERIFIED | Locks wired in Print Template, RAILS View Full Sized, TEMPLATE's Camera, the three 3D exports, Open as a Board, Add Your Logo and the Rack's Make Private. Each has a spoken name with the plan and opens `plan-lock-dialog.tsx`, whose See Plans links to `/pricing`. Logo, bay and Shop stay server-enforced. One small difference on the rack row (W-1) |
| 4 | Every tier can save and open the app's own board file, see a `.brd` preview and delete the account | VERIFIED | Those files import no lock part (`enforcement.test.ts`, passed). The `.brd` preview is free; only Open as a Board is locked. Browser tests n4 and n5 press each control as FAIR (part of the pending browser gate) |
| 5 | Page-only locks are listed in one place, each tested; opening a board that uses a locked feature never changes or strips a value | VERIFIED | `lib/entitlements/enforcement.ts` names the four; its test (passed) fails if a gate goes or a feature is unplaced. No board-loading, store or geometry file changed in this phase. `e2e/locks-never-strip.spec.ts` n1 and n2 compare the stored board before and after (part of the pending browser gate) |
| 6 | With the switch off or at `interim`, nothing a shaper sees or prints changes, apart from D-22 and the settings window closing on a page change | VERIFIED | I read the diff of each changed screen; see the next section. Browser regression is the pending gate |
| 7 | A shaper whose plan could not be read sees no padlock and is never told they lack a plan (D-16) | VERIFIED | `lockOf` and `printNeedsAccount` answer open for an unreadable record (`lock.test.ts`, passed). I checked every place that asks about a plan: Print Template, 3D, YOUR BRAND, rack, save box, pricing page, order form. See W-3 and the note under Residuals |
| 8 | No lock ever writes to a board or strips a value | VERIFIED | Every locked press only opens a window. The padlocked Camera touches only its open/closed flag and leaves a traced photo alone. `locks-source.test.ts` (passed) holds the lock parts away from the board store, photo store, Server Actions and billing |
| 9 | Open as a Board and Open as a Copy draw in the accent colour (D-22) | VERIFIED | The `outline` look is removed from both (`brd-fit-dialog.tsx`, `shop-preview-dialog.tsx`); both use `PRIMARY_CLASS`. The look itself is yours to confirm |

**Score:** 9/9 verified (0 present but behaviour-unverified). Where a row says "pending browser gate", that proof is a test I did not run. If the gate fails on it, the row has to be reopened.

### What changes with the switch off or at interim

Read from the diff, screen by screen:

| What | Seen by a shaper? |
|------|-------------------|
| Open as a Board and Open as a Copy colour (D-22) | Yes, intended |
| App Default Settings closes when the page changes, after letting a half-typed field save (WR-01, `app-settings-provider.tsx`) | Yes, intended |
| `/pricing` now exists but answers as a page not found, with no footer link | No |
| Hidden test markers, the optional dimmed ground on dialogs, the sign-in card's new optional settings (all left out, so unchanged) | No |
| Plan names in the founder's own picker; Stripe product names (only after he runs the commands) | No |

I found nothing else. Print Template, RAILS, 3D, TEMPLATE's Camera, the rack, the save box, YOUR BRAND and the order form all take their old path when the switch is not on.

### Required artifacts and key links

The plans' listed files all exist and have real content (39 of 39 by the artifact check). The key-link tool reported some links as not found. I checked each by hand: the screens reach the lock rule through `useLock` and the rack reaches `rackShopRowOf` through its caption and menu, and one pattern was escaped twice in the plan file. All are wired.

The plan answer reaches the screens from the server: `app/layout.tsx` hands `resolveEntitlementsHandoff()` to `EntitlementsProvider`. The pricing page's figures come from the tier table, with nothing typed in the page.

### Tests I ran

16 unit test files, one worker: 620 tests, all passed (enforcement, lock, tier table, pricing model, price text, pricing words, names guard, order-form foot, lock source and words, the words page, save box, rack, photo lock and 3D lock source). No probes are declared. No build, dev server or browser test was run by me.

### Gates run by the orchestrator

| Gate | Result |
|------|--------|
| Full unit run | Passed at `8e8973eb`: 399 files, 19,590 passed, 2 skipped |
| Production build | Passed at `8e8973eb`: built, and its own browser tests 84 passed, 9 skipped |
| Whole browser suite | Run at `8e8973eb` in 19 parts, a fresh server for each: 3,213 passed, 1,838 skipped, 10 failed the first time. All 10 are explained below and none shows a fault from this phase. The browser proof that rows 5, 6 and others call "pending" is therefore in |

The ten browser tests that failed the first time:

| Test | What happened next |
|------|--------------------|
| `rocker-blanks:466`, `rocker-planing:167` and `:198` (desktop), `touch-sizing:399` (iPhone), `tip-below-center:35` (Android) | Passed on the automatic second try |
| `shop-mark-on-pages:223` (desktop), `undo-redo:253` (desktop), `step-nav:312` (iPhone) | Ran past the 30 s limit twice while the test server built each page for the first time. With a longer limit: 3 of 3 each, in as little as 8 s, 18 s and 13 s once the pages were built |
| `brd-fit-preview:603` b10 (iPhone) | Known since Phase 26. The suggestions take about 13 s on the test server against its 5 s check. On the finished build: about 3 s, passed 2 of 2 on iPhone and on desktop |
| `tip-below-center:35` (iPhone) | Known since Phase 26. About 2 minutes on the test server. On the finished build: about 11 s, passed 2 of 2 on iPhone and on desktop. The founder found no freeze on his own iPhone in Phase 26 |

An earlier full run was stopped and is not counted: its one long-lived test server grew to 8 GB and swamped the Mac.

### Requirements

| ID | What it asks | Result |
|----|--------------|--------|
| TIER-01 | Three plans named from the mock-up | SATISFIED |
| TIER-02 | Every design screen free | SATISFIED |
| TIER-03 | Free prints, account needed, small line | SATISFIED (a real sign-up is yours to try) |
| TIER-04 | GOOD's printing, photo, `.brd` | SATISFIED |
| TIER-05 | EPIC's files and branding | SATISFIED |
| TIER-06 | Own file, `.brd` preview, account deletion never locked | SATISFIED (a real export and import are yours to try) |
| SRV-03 | Page-only locks listed, tested, never stripping | SATISFIED (W-2) |
| BILL-01 | Pricing page, monthly and yearly | SATISFIED (visible only with the switch on, by design) |
| BILL-07 | Every lock names its plan and leads to pricing | SATISFIED (W-1 since fixed) |

No requirement mapped to this phase is missing from the plans. REQUIREMENTS.md still shows them as Pending, to be ticked when the phase is closed.

## Warnings (none blocks the goal)

- **W-1. FIXED the same day (`ea6d8cd5`): the row now shows "Make Private: GOOD" beside the menu, and `e2e/locks-account.spec.ts` a4 holds it.** As found: the rack's Make Private had no note under the mouse. `components/setup/rack-card-menu.tsx:197-206`. Every other padlocked control shows "name: PLAN" when the mouse rests on it (D-06). This menu row has the padlock, the spoken name and the window, but no note.
- **W-2. The "account before printing" rule is held only by the page and is not on the one list.** The rule is at `lib/entitlements/lock.ts:60`; the list at `lib/entitlements/enforcement.ts:39` has the four that SRV-03 names. It is tested, and it gives nothing paid away: a visitor who edits the page prints only what a free account prints. The security record notes the same (UF-1). Name it in the list, or accept it.
- **W-3. FIXED the same day on the founder's word (D-24, `9e17e3e3`): the menu has no Shop row while the plan can't be read.** As found: **a paying shaper whose plan can't be read for a moment can be told a board "can't be made private again."** `lib/shop/shop-copy.ts:97`, in the box that asks before a board goes in the Shop. No plan is named and no padlock shows, so D-16 holds as written, but the sentence may be untrue for them. Already item 1 under "For you to decide" in `27-WORDS.md`. Worth settling before charging starts.

### Residuals and notes

- The fix that makes the One Long Sheet's "try again" true for an unreadable plan (`export-preview-dialog.tsx:652`) is held by source tests only. It was walked once with a temporary fault, never with a real database failure. No stand-in can make a record unreadable; the review leaves that for Phase 28.
- The pricing page states the board limits (3, 25 and 100). Phase 28 is what enforces them, so the switch should not be turned on before then.
- No leftover to-do markers in any file the phase changed. No saved reference pictures, test settings, packages or `e2e/interim.spec.ts` changed.

## Human verification required

The full list, with what to expect, is in the header of this file, and `27-WALK.md` has it as a tick list. In short:

1. The computer walk as FAIR, GOOD, EPIC and a visitor.
2. A real sign-in from inside the small windows.
3. Your iPhone, upright and sideways.
4. How the pricing page's bands and the two buttons look.
5. The save box lines and a real export and import, signed in.
6. The foot of a printed order form for each plan.
7. The "As the live site" check.
8. The two Stripe test-mode commands.
9. Your marks on the words page.

---

_Verifier: Claude (gsd-verifier)_
