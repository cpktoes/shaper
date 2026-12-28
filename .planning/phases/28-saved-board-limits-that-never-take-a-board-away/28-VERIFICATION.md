---
phase: 28-saved-board-limits-that-never-take-a-board-away
verified: 2026-12-28T06:30:00Z
status: passed
human_walk: "2026-12-28, the founder, computer and phone: 28-UAT.md, 6 of 6"
score: 4/4 success criteria verified
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 3/4
  gaps_closed:
    - "Import my designs says that deleting boards from the rack makes room, with See Plans where a plan stands above (98bafb4b, 4cedeeb4)"
  gaps_remaining: []
human_verification:
  - test: "Walk 28-WALK.md: FAIR at and over the number (computer)"
    expected: "Heading, strip, window before the name box, Save as a File, over-number line, nothing taken away"
    why_human: "Signed in against real records; no test has a signed-in account"
  - test: "Walk 28-WALK.md: GOOD and EPIC (computer)"
    expected: "Private count, private window, the two ask-first boxes, a confirmed copy, 90 and 100 boards"
    why_human: "A confirmed duplicate and real visibility changes need the database"
  - test: "Walk 28-WALK.md: Import my designs, signed in"
    expected: "Tick list, name box, See Plans closing the account window"
    why_human: "Clerk's account panel cannot be driven by the tests"
  - test: "Walk 28-WALK.md: phone, upright and sideways, with a 100-board rack"
    expected: "Easy to reach; the wait feels all right"
    why_human: "Speed was measured on an emulated phone only"
  - test: "Walk 28-WALK.md: plan unreadable, interim view, switching plans, late answers"
    expected: "No limit claimed; interim looks as today; nothing changes on a plan switch"
    why_human: "Signed-in behaviour"
  - test: "Read 28-WORDS.md and tick 'Things to decide' (includes Vercel preview protection)"
    expected: "Words approved or marked up; previews confirmed to require a Vercel sign-in"
    why_human: "The founder's wording and a dashboard setting"
---

# Phase 28: Saved-Board Limits That Never Take a Board Away - Verification Report

**Phase Goal:** Each tier saves up to its number of boards and private boards, checked on the server wherever a board is made, and dropping a tier or cancelling never deletes, hides or publishes a board, behind the switch until go-live.
**Verified:** 2026-12-27 (Pacific), at HEAD 2da6c75d against 06c197c3
**Status:** passed (the one gap is closed, and the founder walked it on 2026-12-28: 28-UAT.md, 6 of 6)
**Re-verification:** 2026-12-28, by the orchestrator, of the one gap only

## Success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | FAIR 3 all public; GOOD 25 with 5 private; EPIC 100, private by default | VERIFIED | Numbers only in `lib/entitlements/tier-table.ts:92-96`. Rule `lib/entitlements/board-limits.ts:56-77`. Statements `lib/db/board-writes.ts:68-101` (owner lock, insert only under the number), `:132-145` (go private). Save `app/design/actions.ts:261-330`, copy `:510-545`, Make Private `:700-730`, Import `app/actions/account.ts:284-362`. Race proof on the development database: 28-04-SUMMARY (orchestrator's run) |
| 2 | Told why and how to make room on every path; server refuses when the page is bypassed | VERIFIED (was partial) | Server refusal: verified on every path; no action takes a count, plan or visibility from the page. Save and both Opens-as-a-new-board: `components/design/design-store.tsx:2163-2180`, window `components/limits/board-limit-window.tsx:93-137`, words `components/limits/limit-copy.ts:88-101`. Duplicate: `components/setup/board-rack.tsx:450-458`, `limit-copy.ts:114-127`. Import: the count line says to delete boards from the rack, with See Plans (98bafb4b) |
| 3 | After a drop every board opens, edits and prints; private stays private; nothing deleted, hidden or published | VERIFIED | Update paths ask no limit (`app/design/actions.ts:335-372` save over; rename, lock, delete name no part of it). The only new writes are inserts and `guardedGoPrivate`, which writes `isPublic: false` at the owner's press. `lib/db/board-limits-source.test.ts` lists every write site. No print file was changed for limits |
| 4 | 100 boards open the home page and rack on a phone without a long wait, measured | VERIFIED | Server sends each board's numbers (`lib/models/rack-models.ts:152-168`), page works out art only (`components/setup/use-rack-boards.ts`). 28-06-SUMMARY, orchestrator's run: 100 boards 1.2 s after 3 (limit 2.0 s), longest freeze 0.43 s (limit 1.0 s), emulated phone |

**Score:** 4/4 verified.

## Gap (closed)

The first pass found that Import my designs never said deleting a board makes room. 98bafb4b added the sentence to the count line, for EPIC too, and says over Import that the boards will be in the Shop. 4cedeeb4 says the same for a single board (D-25). The words are in `28-WORDS.md` and held by `components/limits/phase28-words.test.ts`. Seen on the iPhone engine 2026-12-28.

## Founder's rulings

All of D-01 to D-24 were checked against the code. None is missing or partly done.

| Ruling | Where | Status |
|---|---|---|
| D-01 strip | `components/design/rack-full-strip.tsx:45-117`, `app/design/layout.tsx:44`, `lib/models/banner-dismissal.ts:90` | done |
| D-02, D-03 window and file | `board-limit-window.tsx:84-131`, `limit-copy.ts:88-127` | done |
| D-04 never limit-checked | `app/design/actions.ts` update, rename, lock, delete | done |
| D-05, D-16 heading | `board-limits.ts:105-109`, `components/setup/rack-config.ts:84-109` | done |
| D-06 name box line | `components/setup/board-name-prompt.tsx:187-199`, `board-limit-provider.tsx:146-175` | done |
| D-07, D-08 private window and ask | `board-rack.tsx:609-631`, `limit-copy.ts:144-174` | done |
| D-09, D-21, D-22 tick list and name boxes | `components/account/import-designs-view.tsx`, `import-designs-section.tsx` | done |
| D-10 no private board past the room | `app/actions/account.ts:312-362`, `lib/account/import-designs.ts:325-362` | done |
| D-11, D-15, D-20 over the number | `limit-copy.ts:221-254`, `board-rack.tsx:967-990` | done |
| D-12 nothing written on a plan change | `lib/db/board-limits-source.test.ts` | done |
| D-13 ask before a public copy | `board-rack.tsx:424-428` | done |
| D-14 window before the name | `components/design/use-rack-full-check.ts:73-100`, `save-button.tsx:138-146`, `board-name-tab.tsx` | done |
| D-17 copy window buttons | `board-limit-window.tsx:112-131` | done |
| D-18 race closed, off and interim unchanged | `board-writes.ts`, `board-limits.ts:56-63` | done |
| D-19 speed | 28-06-SUMMARY | done (on record) |
| D-23 "plan" after a plan's name | `lock-copy.ts:122-199`, `shop-copy.ts:158-167`, `pricing-copy.ts:57-90`, `your-brand-copy.ts:49`, `limit-copy.ts:61-64` | done |
| D-24 "6 of 5" kept | `rack-config.ts:142-154` | done |

## Behaviour checks

| Check | Result |
|---|---|
| Vitest, 20 targeted files, one worker, run by this verifier | 806 of 806 passed |
| Debt markers added by the phase (TBD, FIXME, XXX, TODO, HACK) | none |
| Production-build browser run at 426cfcb6 (orchestrator's) | exit 0, 105 passed, 9 skipped by their own rules |
| Phase walks on desktop, iPhone and Android (28-11-SUMMARY) | on record |
| Production-build browser run on the finished code (orchestrator's) | exit 0, 105 passed, 9 skipped by their own rules |
| Full browser suite (orchestrator's), in parts on the test server | every test has passed, with one exception below |

No probes are declared.

The full suite's parts ran on different commits: desktop at 426cfcb6, the iPhone at d8e9efeb, Android at fbe4fd1f. The Import page's checks were run again after its wording changed (59 passed, 7 skipped).

- **The exception:** `brd-fit-preview` b10 on the iPhone wants the blank suggestions within 5 s of picking a board file. The test server takes 11.6 to 13.1 s when quiet. The code from before this phase (06c197c3) takes 12.1 to 15.6 s on the same server, and the finished code's production build takes 2.8 s and passes 3 of 3. So it is the test server's speed, older than this phase.
- **Time limits:** seven long walks (three on the desktop, four on the iPhone) ran past 30 s twice on a busy Mac and passed twice each with 120 s. So did the 500-board Import checks, which now have their own limit (5a12bf77). One rail-lift unit test ran past 5 s once and passed alone twice, 12 of 12.
- **Not explained:** `fit-defaults` on Android found App Default Settings' Done button off the screen twice, in a second run started beside the iPhone one. It passed in the main run and 6 of 6 alone.

## Requirements

| Requirement | Status |
|---|---|
| LIMIT-01 | Satisfied |
| LIMIT-02 | Satisfied |
| LIMIT-03 | Satisfied |

## Worth telling the founder (not gaps)

- Settled since: Import now says when the boards it adds will be in the Shop (D-25).
- No limit applies on Vercel preview copies, which read the real boards. His walk list asks him to check they need a Vercel sign-in.

## Human verification

The founder has not walked the phase. His items are grouped in the frontmatter and written out in `28-WALK.md`.

---

_Verifier: Claude (gsd-verifier)_
