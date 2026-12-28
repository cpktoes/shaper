---
phase: 28-saved-board-limits-that-never-take-a-board-away
verified: 2026-12-28T06:30:00Z
status: gaps_found
score: 3/4 success criteria verified (criterion 2 partial)
behavior_unverified: 0
overrides_applied: 0
gaps:
  - truth: "SC2: a shaper at the limit is told plainly why and how to make room (upgrade on the pricing page, or delete a board), on every path, Import my designs included"
    status: partial
    reason: "Import my designs says how much room the plan has and links See Plans, but no sentence on that path ever says that deleting a board makes room. On the EPIC plan, which has no plan above it, no way to make room is said at all. Save, Duplicate, Open as a Copy and Open as a Board all say both ways."
    artifacts:
      - path: "components/account/your-data-copy.ts"
        issue: "Lines 84-86 (count line), 98 (row word 'No room left.'), 126 ('No room left on your plan:') never mention deleting a board"
      - path: "components/account/import-designs-view.tsx"
        issue: "Lines 425-450 draw the count line with See Plans only, and nothing when there is no plan above"
    missing:
      - "One sentence on the Import section, shown when the file holds more than fits, saying that deleting a board on the rack makes room (with See Plans where there is a plan above)"
      - "Its row in 28-WORDS.md and the word test that holds it"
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
**Status:** gaps_found (one narrow wording gap; otherwise only the founder's walk remains)
**Re-verification:** No

## Success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | FAIR 3 all public; GOOD 25 with 5 private; EPIC 100, private by default | VERIFIED | Numbers only in `lib/entitlements/tier-table.ts:92-96`. Rule `lib/entitlements/board-limits.ts:56-77`. Statements `lib/db/board-writes.ts:68-101` (owner lock, insert only under the number), `:132-145` (go private). Save `app/design/actions.ts:261-330`, copy `:510-545`, Make Private `:700-730`, Import `app/actions/account.ts:284-362`. Race proof on the development database: 28-04-SUMMARY (orchestrator's run) |
| 2 | Told why and how to make room on every path; server refuses when the page is bypassed | PARTIAL | Server refusal: verified on every path; no action takes a count, plan or visibility from the page. Save and both Opens-as-a-new-board: `components/design/design-store.tsx:2163-2180`, window `components/limits/board-limit-window.tsx:93-137`, words `components/limits/limit-copy.ts:88-101`. Duplicate: `components/setup/board-rack.tsx:450-458`, `limit-copy.ts:114-127`. Import: room and See Plans only, never "delete a board" (see Gap) |
| 3 | After a drop every board opens, edits and prints; private stays private; nothing deleted, hidden or published | VERIFIED | Update paths ask no limit (`app/design/actions.ts:335-372` save over; rename, lock, delete name no part of it). The only new writes are inserts and `guardedGoPrivate`, which writes `isPublic: false` at the owner's press. `lib/db/board-limits-source.test.ts` lists every write site. No print file was changed for limits |
| 4 | 100 boards open the home page and rack on a phone without a long wait, measured | VERIFIED | Server sends each board's numbers (`lib/models/rack-models.ts:152-168`), page works out art only (`components/setup/use-rack-boards.ts`). 28-06-SUMMARY, orchestrator's run: 100 boards 1.2 s after 3 (limit 2.0 s), longest freeze 0.43 s (limit 1.0 s), emulated phone |

**Score:** 3/4 verified, 1 partial.

## Gap

Import my designs is the one path that does not say deleting a board makes room. The shaper reads "The FAIR plan has room for 1. See Plans", "No room left." and "No room left on your plan:". On EPIC they read "no room left" with no way forward. D-09 does not ask for the sentence, and the founder's picture of the import list is not in the repo, so this may be what he picked. If so, accept it with:

```yaml
overrides:
  - must_have: "SC2: a shaper at the limit is told plainly why and how to make room (upgrade on the pricing page, or delete a board), on every path, Import my designs included"
    reason: "The import list follows the founder's picture (D-09): the room there is and See Plans are enough"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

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
| Full browser suite (orchestrator's) | pending, not passed |

The production run predates two later source changes: the log lines in `app/design/actions.ts` and one sentence in `components/limits/limit-copy.ts`. No probes are declared.

## Requirements

| Requirement | Status |
|---|---|
| LIMIT-01 | Satisfied |
| LIMIT-02 | Satisfied except the Import "delete a board" sentence |
| LIMIT-03 | Satisfied |

## Worth telling the founder (not gaps)

- With charging on, Import's "add as copies" puts a copy of a private board in the Shop on FAIR and GOOD without saying so. Import has added boards as public since before this phase, and D-13 covers Duplicate only (`app/actions/account.ts:322`).
- No limit applies on Vercel preview copies, which read the real boards. His walk list asks him to check they need a Vercel sign-in.

## Human verification

The founder has not walked the phase. His items are grouped in the frontmatter and written out in `28-WALK.md`.

---

_Verifier: Claude (gsd-verifier)_
