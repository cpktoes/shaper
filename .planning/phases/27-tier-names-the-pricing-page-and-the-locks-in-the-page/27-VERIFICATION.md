---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
verified: 2026-12-27T01:25:34Z
status: passed
score: 31/31 must-haves verified
behavior_unverified: 0
overrides_applied: 0
gates_pending: [] # All in on 2026-12-26; see "Final gates".
re_verification:
  previous_status: human_needed
  previous_score: 9/9
  previous_verified: 2026-12-26T04:16:31Z
  scope: "Gap plans 27-13 to 27-16, decisions D-25 to D-34, the second review's fixes, and a regression check of the first 9 truths"
  gaps_closed: []
  gaps_remaining: []
  regressions: []
human_verification_closed: "All nine items of the first report, and the founder's tenth, passed in 27-UAT.md (10 of 10)."
after_push_checks: # Only the live site, signed in, can show these. Not blockers.
  - test: "Signed in, save a new board and give it a name. Then save another new board and, before it reads Saved, open a different board."
    expected: "The first reads Saved and stands first on the rack, once. In the second case the board on screen stays unsaved and keeps its own name, and the one just saved is on the rack. (30b17cfc)"
  - test: "With a saved board open on the computer, make it private (or public) on your phone, then change something on the computer."
    expected: "Once it reads Saved, the mark beside Save matches what the rack says. (a8f1ee49)"
---

# Phase 27: Tier Names, the Pricing Page and the Locks in the Page -- Verification Report

**Phase goal:** The founder names the tiers from a mocked-up pricing page, and every screen gives each tier exactly what it includes, every lock naming the tier that unlocks it and leading to the pricing page, all behind the switch until go-live.
**Verified:** 2026-12-27T01:25:34Z (branch `turn-on-pro`, HEAD c7a8a562, phase started at 4d83a140)
**Status:** passed
**Re-verification:** Yes, after gap plans 27-13 to 27-16 and the second review's fixes

The code holds. I found no gap. This rests on reading the code; the browser tests named below are for the orchestrator's gates, and a failure there reopens the row it proves.

**Final gates (2026-12-26):**

- At 9e43d8c2 (every line of app code that ships): type check clean; lint 0 errors, 3 warnings; unit 19,620 passed, 2 skipped;
  production build suite 87 passed, 9 skipped, 0 failed.
- The seven specs the review fixes touch, at 9e43d8c2: desktop 78 passed, iPhone 67, Android 55; none failed.
- The 28 specs plans 13-16 touch: desktop and iPhone at 926ec745 (468 passed, 7 failed), Android and the desktop Safari print
  spec at 9e43d8c2 / c7a8a562 (183 passed, 3 failed). The final code was not run through desktop and iPhone again whole.
- Every failure was rerun and passes. Two tests had waits too short for a page being built for the first time (c7a8a562 lengthens
  them, and changes nothing they check); the three on Android came in the run during which the Mac's battery ran flat and it slept
  (18:45 to 18:51), and pass with it held awake.
- **Live 2026-12-26 as main d9154372.** Signed out, on a computer, iPad and iPhone size: all eight design screens open, no padlock or
  Pricing link anywhere, /pricing not found, the order form's foot reads Made with www.ShaperAssistant.com. The two signed-in
  checks (after_push_checks above) passed by the founder's hand the same evening: "the live site all checks out (no ipad)". An upright
  iPad with a saved board open has not been looked at.
- Not run again: the full browser suite, last run whole at 8e8973eb before plans 13-16.

## Re-verification: plans 27-13 to 27-16 and the review fixes

### Plan 27-13: the order form's foot and the pricing row

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 10 | Every page of every order form ends "Made with www.ShaperAssistant.com · Page N of M", for everyone, in every state of the switch | VERIFIED | `components/print-sheets/order-form-words.ts:88`; `order-form-page-2.ts:156-200` draws the credit with no condition; all four page builders call `pageMarkItems`. `use-order-form-sheet-input.ts` no longer asks about a plan |
| 11 | Each page carries one link, the address, and every title prints clear of the line | VERIFIED | One `link:` in `pageMarkItems`; `order-form-foot.test.ts:116-145` builds real pages and measures them (unit gate) |
| 12 | The Order form row reads tick, tick, "Your Brand" | VERIFIED | `lib/pricing/pricing-model.ts:205-206`; `pricing-copy.ts:137` |
| 13 | FAIR's card reads "Overview Sheet and order form"; GOOD's has no order form bullet | VERIFIED | `pricing-copy.ts:63`; `order-form-clean` is gone from `PRICING_BULLETS` |
| 14 | Nothing asks for the clean order form, and "Designed with Shaper Assistant" is printed nowhere | VERIFIED | No match for either in `app`, `components`, `lib` or `e2e`. `order-form-clean` is out of `tier-table.ts` and `enforcement.ts` |

### Plan 27-14: the private mark and the count

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 15 | On the rack a private saved board has an outlined tag: crossed-out globe and PRIVATE | VERIFIED | `lib/shop/shop-mark.ts` `rackShopMark`; `components/shop/shop-mark.tsx` (`tag="always"`); `rack-caption.tsx:175`; browser tests pm10, pm14 |
| 16 | The design screens show the crossed-out globe, with the word in the computer's top row where there is room | VERIFIED | `pageShopMark`; `site-nav.tsx` (`tag="wide"`, from 1120 wide); phone bar and tab band icon only; pm2, pm3c |
| 17 | A public board keeps its globe, a hidden one its crossed eye, an unsaved one shows nothing | VERIFIED | `pageShopMark` returns null with no `modelId` or no known state; `rack-caption.tsx:175` draws only for a saved board |
| 18 | The tag changes the moment the board is made private or public from the rack | VERIFIED | `board-rack.tsx` `handleTogglePublic` sets the choice first and puts both the rack and the open board back on failure; pm4, pm5, pm17 to pm19 |
| 19 | GOOD's heading line says how many private boards are used, and it moves with the tick | VERIFIED | `rack-config.ts:64-98`; `board-rack.tsx:434-439`, `:694`; `shop-make-public.spec.ts` mp8 |
| 20 | No count for FAIR or EPIC, a visitor, off, interim, or an unreadable plan | VERIFIED | `countedPrivateAllowance` returns null for a visitor, an unread plan, no saved-board limit (off and interim), zero, or an allowance equal to the limit |
| 21 | No page slides sideways and no control moves off screen | VERIFIED | Widths are held by the measured rules in `site-nav.tsx` and `phone-top-bar.tsx`; `shop-mark-on-pages.spec.ts`; the founder's iPhone walk (UAT 3) |

### Plan 27-15: the pricing link and the save box

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 22 | Once charging has started, every sign-in card carries "See plans and pricing", and a press leaves no pop-up over the pricing page | VERIFIED | `sign-in-dialog.tsx:105-124`, gated on `live`. Every opener uses this one card; the two lock windows pass `onSeePricing`. `sign-in-pricing-link.spec.ts` sp1 to sp7; UAT 10 |
| 23 | GOOD's box says how many private boards and how many are used, counted by the server | VERIFIED | `app/api/private-boards/route.ts` (session's own id, takes nothing from the request); `lib/db/queries.ts` `countPrivateBoards`; `shop-copy.ts` `leadAllowance` |
| 24 | A slow or failed count stops the line short and never holds Save back | VERIFIED | `use-private-count.ts` is a plain read, not a Server Action, dropped on close; Save does not wait on it; sb3, sb4 |
| 25 | EPIC's box says all boards are saved private, then How the Shop works | VERIFIED | `shop-copy.ts` `leadStartsPrivate` and `saveBoxLead`; `board-name-prompt.tsx`; sb5 |
| 26 | With the switch off or at interim, the card and the box read as before | VERIFIED | The link returns null unless `live`. `saveBoxLead` returns today's line, or none for a private-by-default account, before any other rule; no allowance, so nothing is fetched |

### Plan 27-16: the names

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 27 | Nothing a shaper meets says "Photo Guide", "Full Sized" or "full-sized" | VERIFIED | In shipped source the only matches are a file name, a component name and a test id |
| 28 | The Camera reads "Trace a Photo" on its button, menu and spoken name | VERIFIED | `components/outline/photo-guide-copy.ts:8-9`; `lock-copy.ts:70` |
| 29 | "Full-Size Template", "View Full-Size", "full-size rail" | VERIFIED | `rail-band-editor.tsx:407`; `lock-copy.ts:74,82`; `pricing-copy.ts` |
| 30 | Nothing but words changes | VERIFIED | No file renamed, no feature id or test id changed by this plan. One desktop reference picture was re-recorded, for the line under TEMPLATE BUILDER (27-16-SUMMARY) |

### D-25 to D-34

| Decision | Status | Evidence |
|----------|--------|----------|
| D-25 Import's button matches Export's | HOLDS (truth 31) | `import-designs-view.tsx:94` uses `accentButton`; its test holds it. Cancel and Keep my account stay outlined |
| D-26 one foot | HOLDS | Truths 10, 11 |
| D-27 pricing row and cards | HOLDS | Truths 12 to 14 |
| D-28 private mark | HOLDS | Truths 15 to 18 |
| D-29 count on the rack | HOLDS | Truths 19, 20 |
| D-30 link on the sign-in card | HOLDS | Truth 22 |
| D-31 GOOD's save box | HOLDS | Truths 23, 24 |
| D-32 EPIC's save box | HOLDS | Truth 25 |
| D-33 four wordings | HOLDS | Truths 27 to 29. The logo window's words were left alone; EPIC's private cell reads "All" by rule, since 100 of 100 |
| D-34 walk sheet decisions stand | HOLDS | Nothing to build |

### The second review's fixes

| Fix | Commit | Judgment |
|-----|--------|----------|
| CR-01: every save says where the board stands | `a8f1ee49` | Holds. `app/design/actions.ts` returns `shop` from the row the update wrote; `design-store.tsx` takes it, keeping what it knew if there is none; a browser copy without `shopSeen` that says private is not believed. The server half is tested by running it; the store half by source tests only (after-push check 2) |
| CR-02: a failed choice goes back on the open board too | `f1c940f5` | Holds. Both failure paths and Unhide's call `setOpenBoardShop(model.id, model.shop)`; pm17 to pm19 |
| WR-01: "private" only where the server said so | `4dd14aa7` | Holds. No `shop:` in the store writes a literal "private" |
| A first save's answer lands only on its own board | `30b17cfc` | Holds on reading. See below |
| A late answer changes only its own board | `8b58ebf8` | Holds on reading. See below |

**`30b17cfc`, traced through `design-store.tsx`.**
- A counter moves in exactly the four places that replace the whole board (`applyPreset`, `applyModel`, `applyBoardFile`, the restore on load). The only other callers of the first three are `setup-screen.tsx` and `shop-boards.tsx`.
- The answer is checked against the counter before anything is marked, asked or thrown. A late failure is logged only.
- A second press joins only for the same board, and an older save finishing does not clear a newer one's holder.
- An edit made between press and answer leaves the board unsaved, so autosave sends it. An ordinary first save reads Saved as before.
- What is written to the database is unchanged.

**`8b58ebf8`.**
- Both setters now name their board and compare with a ref refreshed after every commit. All callers pass the id.
- No caller opens a board and sets its lock or mark in the same tick, so the ref being one commit behind cannot drop a real change.
- `performSave` ignores an answer or a failure for a board that is no longer open, and still clears "save in flight", so the next board's autosave is not stuck.

Neither touches who may write, what is written, or the locked-board refusal.

### The first 9 truths, checked again

| # | Now | Note |
|---|-----|------|
| 1 names, prices, pricing page | Holds | Names and cents unchanged in `tier-table.ts` |
| 2 FAIR designs and prints | Holds, reworded | The foot now reads "Made with" (D-26), as ROADMAP criterion 2 says |
| 3 every lock names its plan and leads to pricing | Holds | `useLock` still asked in all seven screen files |
| 4 own file, `.brd` preview, account deletion free | Holds | `enforcement.ts` list of never-locked files unchanged |
| 5 page-only locks listed, nothing stripped | Holds | The list is now three (printing full size, photo tracing, opening a `.brd`), exactly what SRV-03 names |
| 6 off and interim unchanged | Holds, with more founder-ordered exceptions | See the list below |
| 7 no padlock on an unread plan | Holds | Also no count, and the save box names no plan |
| 8 no lock writes a board | Holds | The new code reads, or marks the screen |
| 9 the two buttons in the accent | Holds | Both still use `PRIMARY_CLASS` |

### Switch off or at interim

`lockOf` answers `padlock` only when `live`; `printNeedsAccount` needs `live`; the footer link and the sign-in card link return nothing unless `live`; `/pricing` answers not found unless `live`. Off and interim both set `live` false. So **no padlock, lock window, account window or Pricing link can show.**

These do change on the live site at the push, all asked for: the two button colours (D-22), the settings window closing on a page change, no Shop row while a plan can't be read (D-24), Import's color (D-25), the order form's foot (D-26), the private mark (D-28), "Trace a Photo" and "Full-Size" (D-33), and a slightly tighter top row below 1024 wide when a Shop mark draws. The save and rack fixes above also go live.

## Requirements

| ID | Judgment | File that proves it |
|----|----------|---------------------|
| TIER-01 three named plans | SATISFIED | `lib/entitlements/tier-table.ts` (`TIER_NAMES`, `TIER_PRICE_CENTS`) |
| TIER-02 every design screen free | SATISFIED | `lib/entitlements/tier-table.ts` (`FEATURES` holds no design screen) |
| TIER-03 free prints, account needed, one foot | SATISFIED | `components/print-sheets/order-form-page-2.ts`; `lib/entitlements/lock.ts` (`printNeedsAccount`) |
| TIER-04 GOOD's printing, photo, `.brd` | SATISFIED | `lib/entitlements/tier-table.ts`; `lib/entitlements/enforcement.ts`; `lib/pro-files/protocol.ts` |
| TIER-05 EPIC's files and branding | SATISFIED | `lib/entitlements/tier-table.ts`; `lib/entitlements/enforcement.ts` (server list) |
| TIER-06 own file, `.brd` preview, deletion never locked | SATISFIED | `lib/entitlements/enforcement.ts` (never-locked files) and its test |
| SRV-03 page-only locks listed, tested, never stripping | SATISFIED (W-2) | `lib/entitlements/enforcement.ts`; `e2e/locks-never-strip.spec.ts` |
| BILL-01 pricing page, monthly and yearly | SATISFIED (seen only with the switch on) | `app/pricing/page.tsx`; `lib/pricing/pricing-model.ts` |
| BILL-07 every lock names its plan and leads to pricing | SATISFIED | `components/locks/plan-lock-dialog.tsx`; `components/locks/lock-copy.ts` |

REQUIREMENTS.md still shows them as Pending, to be ticked when the phase is closed.

## Tests I ran this time

One at a time, one worker: `lib/models/open-board.test.ts` (38 passed), `lib/shop/public-board-needs-name.test.ts` (30 passed), `components/design/design-store.test.ts` (94 passed). No build, dev server or browser test. No unfinished-work markers in the files changed since the first report; no migration, package, test setting or `e2e/interim.spec.ts` change.

## Warnings and notes (none blocks)

- **W-1 and W-3** from the first report are fixed (`ea6d8cd5`; D-24, `9e17e3e3`).
- **W-2 stands.** "An account before printing" is held only by the page (`lib/entitlements/lock.ts`, `printNeedsAccount`) and is not on the page-only list. It is not a paid feature and gives nothing paid away.
- `CLAUDE.md` lines 165 and 176 still say "Full Sized Template". The plan listed the file; the agent left it for you. No shaper reads it.
- Three small late-answer faults that predate this phase are written up in `.planning/todos/pending/2026-12-26-late-answers-about-a-board-no-longer-open.md`.
- Phase 28 enforces the board limits the pricing page states; the switch should not be turned on before then.

## After the push

Not blockers. No automatic test can sign in, so these two are only shown by the live site. The first matters most: it is every shaper's save.

1. Signed in, save a new board and name it. Then save another and, before it reads Saved, open a different board. Each board keeps its own name and nothing is written over.
2. Make the board open on your computer private on your phone, then change something on the computer. Once it reads Saved, the mark matches the rack.

## First report (2026-12-26, HEAD 2da0fa96), kept as evidence

Rows 2, 5 and 6 have since changed as noted above (the foot, the three page-only locks, the live changes).

| # | Truth | Status | Evidence at the time |
|---|-------|--------|----------------------|
| 1 | Plans are FAIR, GOOD and EPIC, picked from sketch 029; the pricing page is built from the one tier table, $6/$48 and $15/$120, tax at checkout | VERIFIED | `tier-table.ts` holds names and cents once; `pricing-model.ts` builds cards and table; sketch 029 README records the pick |
| 2 | FAIR uses every design screen and, with an account, prints the Overview Sheet and the whole order form | VERIFIED | No lock call on ROCKER, BOTTOM, VOLUME, FINS or any GUIDE; the print handlers ask the account rule before opening a tab |
| 3 | GOOD and EPIC get what the criterion lists; every lacking control says which plan has it and leads to pricing | VERIFIED | Locks wired in Print Template, RAILS, the Camera, the three 3D exports, Open as a Board, Add Your Logo and Make Private |
| 4 | Every tier can save and open the app's own board file, see a `.brd` preview and delete the account | VERIFIED | Those files import no lock part (`enforcement.test.ts`) |
| 5 | Page-only locks are listed and tested; opening a board never strips a value | VERIFIED | `enforcement.ts` and its test; `locks-never-strip.spec.ts` n1, n2 |
| 6 | Off and interim change nothing, apart from D-22 and the settings window closing | VERIFIED | Diff of each changed screen read |
| 7 | An unread plan shows no padlock (D-16) | VERIFIED | `lockOf`, `printNeedsAccount`, `lock.test.ts` |
| 8 | No lock writes to a board | VERIFIED | `locks-source.test.ts` |
| 9 | The two buttons draw in the accent (D-22) | VERIFIED | Both use `PRIMARY_CLASS` |

Artifacts: 39 of 39 listed files existed with real content; key links checked by hand where the tool missed them. 16 unit files, 620 tests passed.

**Gates the orchestrator ran at `8e8973eb` (before plans 13 to 16):** full unit run 19,590 passed, 2 skipped; production build passed, its browser tests 84 passed, 9 skipped; whole browser suite in 19 parts, 3,213 passed, 1,838 skipped, 10 failed the first time. Of those: five passed on the automatic retry (`rocker-blanks:466`, `rocker-planing:167` and `:198`, `touch-sizing:399`, `tip-below-center:35` Android); three ran past 30 s while pages were first built and passed 3 of 3 with a longer limit (`shop-mark-on-pages:223`, `undo-redo:253`, `step-nav:312`); two are known since Phase 26 and passed on the finished build (`brd-fit-preview:603`, `tip-below-center:35` iPhone).

**Fix noted then:** the One Long Sheet's "try again" for an unreadable plan is held by source tests only; no stand-in can make a record unreadable, left for Phase 28.

**The founder's checks:** the computer walk, the real sign-in from the small windows, the iPhone walk, the colours, the save box and export and import, the printed forms, the as-live-today look, the two Stripe test-mode commands and the words page all passed (`27-UAT.md`, 10 of 10).

---

_Verifier: Claude (gsd-verifier)_
