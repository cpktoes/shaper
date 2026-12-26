---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 15
subsystem: ui
tags: [sign-in, pricing, save-box, private-boards, community-shop, entitlements]
requires:
  - phase: 27-13
    provides: the pricing page as it stands
  - phase: 27-14
    provides: the rack's rule for which plans have a private count, and which boards are private
provides:
  - "See plans and pricing" under the sign-in card, wherever it opens, once charging has started (D-30)
  - The save box's line for the plan with a counted private allowance, with the number used (D-31)
  - The save box's line for the plan whose boards start private (D-32)
  - "`standInClerk` for the browser tests: Clerk loaded, with nobody or a pretend shaper signed in"
affects: [28, 29, sign-in-dialog, board-name-prompt]
actuals:
  tokens: 18400
  tasks: 2
  commits: 3
tech-stack:
  added: []
  patterns:
    - "A read that must never delay a save is a GET address with fetch, not a Server Action: Next.js sends a page's Server Actions one at a time"
key-files:
  created:
    - app/api/private-boards/route.ts
    - components/setup/use-private-count.ts
    - lib/private-boards-route.test.ts
    - components/auth/sign-in-dialog.test.ts
    - e2e/helpers/clerk.ts
    - e2e/sign-in-pricing-link.spec.ts
    - e2e/save-box-lines.spec.ts
  modified:
    - components/auth/sign-in-dialog.tsx
    - components/auth/sign-up-consent.tsx
    - components/locks/plan-lock-dialog.tsx
    - components/locks/print-account-dialog.tsx
    - components/setup/board-name-prompt.tsx
    - components/setup/rack-config.ts
    - lib/pricing/pricing-copy.ts
    - lib/shop/shop-copy.ts
    - lib/db/queries.ts
    - lib/rack-stand-in-server.ts
key-decisions:
  - "The private count is read from /api/private-boards, not a Server Action, so Save never waits behind it"
  - "One rule, countedPrivateAllowance, decides which plans have a private count, for the rack's heading and the save box alike"
  - "The save box keeps room for its longest sentence from the start, so it does not move when the number lands"
requirements-completed: [TIER-04, TIER-05, BILL-01, BILL-07]
coverage:
  - id: D1
    description: "A visitor gets from the sign-in card to the prices in one press, with nothing left over the page and the open board as it was; no such line until charging starts"
    requirement: BILL-01
    verification:
      - kind: unit
        ref: "components/auth/sign-in-dialog.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/sign-in-pricing-link.spec.ts#sp1 to sp9"
        status: pass
    human_judgment: true
    rationale: "Clerk's real form is not in the test suite; the founder sees how far the line sits down his phone's card"
  - id: D2
    description: "GOOD's save box says how many boards may be private and how many are, and saving never waits for the number"
    requirement: BILL-07
    verification:
      - kind: unit
        ref: "lib/shop/save-box-lead.test.ts; lib/private-boards-route.test.ts; components/setup/rack-config.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/save-box-lines.spec.ts#sb1 to sb4"
        status: pass
    human_judgment: false
  - id: D3
    description: "EPIC's save box says its boards are saved private and can be made public; FAIR, nothing picked and interim read as before"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/save-box-lines.spec.ts#sb5 to sb7"
        status: pass
    human_judgment: false
completed: 2026-12-26
status: complete
---

# Phase 27 Plan 15: The pricing link on the sign-in card, and the save box plan by plan Summary

**The sign-in card now leads to the prices in one press, GOOD's save box says how many boards can be private and how many are, and EPIC's says its boards are saved private.**

## What a shaper sees

- **The sign-in card** has "See plans and pricing" under its terms line, wherever it opens. A press closes the card and every window under it and shows the pricing page. Back brings the open board as it was, with its unsaved change and its undo steps.
- **GOOD's save box**: "Saved boards join the Community Board Shop. You can make 5 private from your rack, and you've used 2." With none it reads "and you've used none yet". Over the allowance it says the number as it is. The number lands a moment after the box opens and the box does not move. If it is slow or can't be read, the line stops after "from your rack." and Save works as usual.
- **EPIC's save box**: "On the EPIC plan, all boards are saved private, but you can choose to make them public." It used to say nothing.
- **How the Shop works** follows both lines. FAIR's line, and the line for a plan that can't be read, are unchanged.
- **Until charging starts**, the card and the box read exactly as before.

## Task Commits

1. **Task 1: the pricing link on the sign-in card** - `29a12eff`
2. **A test that had to allow for the taller card** - `af6d10ef`
3. **Task 2: the save box's lines** - `24ae513b`

## Deviations from Plan

**1. The count is read from its own address, `/api/private-boards`, not from `app/design/actions.ts`.**
The plan named that file, but it also says saving is never held up by the count. Next.js sends a page's Server Actions one at a time, so a slow count asked for there would have kept Save waiting behind it. A plain read runs beside the save. The address takes nothing from the browser: it answers only for the signed-in shaper, `null` for anyone else and on any failure, and is never cached. `app/design/actions.ts` is untouched. This is one new public address, so the security check should look at it.

**2. [Rule 1 - test premise] `e2e/locks-tracer.spec.ts` t12 was changed.**
The card is one line taller, so on a computer it now covers the top edge of the small "Printing is free with an account" window, where the test pressed the dimmed ground. It now presses above the card in that case. The app's behaviour there is the same. The plan hoped the existing specs would pass unedited; that holds for every spec that runs with the switch off or at interim, and t12 plays a visitor after charging starts.

**3. Files outside the plan's list**, each a small change:
- `components/locks/plan-lock-dialog.tsx`, `components/locks/print-account-dialog.tsx`: close themselves when the card's link is pressed.
- `components/auth/sign-up-consent.tsx`: its link style is shared.
- `components/setup/rack-config.ts` and its test: the rack's rule for which plans have a count is now one shared function.
- `components/setup/use-private-count.ts`: asks for the number while the box is open.
- `lib/rack-stand-in-server.ts` and `lib/models/rack-stand-in.test.ts`: the test suite's practice rack answers the count too.
- `e2e/locks-account.spec.ts`, `e2e/shop-make-public.spec.ts`: comments only. They said the save box could not be opened in a browser test; it now can.

**4. Eight places open the card, not nine.** The Board Rack has no opener of its own; its padlock opens the shared lock window, which is tested.

## Worth knowing

- **On a small phone the line is below the card's fold.** With a stand-in the size of Clerk's form (480 tall), an iPhone's card has to be scrolled to reach it. Clerk's real form may be shorter or taller. It is on the walk page for the founder to judge.
- **The two counts can differ in one case.** A stored board too damaged to open is left off the rack but is counted for the save box.
- **A visitor who presses Save, follows the link and then signs in** still has that save carried on, even from the pricing page. The card has always worked that way when closed.

## Tests

- Unit: 138 files, 4,396 tests passed across the folders touched and the source checks that read them. The folders closest to the change were run again at the end: 1,647 passed. Type check and lint are clean.
- Browser, new: `save-box-lines` passed on the computer (8) and on both phones (16). `sign-in-pricing-link` passed on the computer (12, with 2 phone-only skipped) and on both phones (28).
- Browser, existing: on the computer, `locks-account`, `locks-tracer`, `interim`, `shop-preview` and `sign-in-pricing-link` together gave 63 passed, 2 skipped and 1 failed: t12, above. My first fix to it failed on Android, because a tap 6 dots from the card was taken as meant for the card; the second passed twice on all three.
- Then `locks-account`, `shop-make-public` and part of `shop-preview` on all three: 72 passed, 6 skipped. `locks-phone` on both phones: 56 passed, 2 skipped. `locks-paper` p10: 3 passed.
- In the browser tests a Save is sent and refused, because the server has no signed-in account there. That it is sent while the count is still out is proven; a save landing on a real account beside a slow count was not played.
- The count was not run against a real database. Its test checks the exact filter it asks with and plays two shapers' boards.
- Not run: `npm test` in full, the whole browser suite, the production-build specs, and the rest of `locks-tracer` on the phones beyond t5, t6 and t12.
- Pictures were looked at in the Daylight theme only: the card on the computer and an iPhone, and the box for GOOD and EPIC. Nothing is a stub.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: new address | app/api/private-boards/route.ts | A GET that tells a signed-in shaper how many of their own boards are private. Takes no input, answers null to anyone else, never cached. |

## Self-Check: PASSED
