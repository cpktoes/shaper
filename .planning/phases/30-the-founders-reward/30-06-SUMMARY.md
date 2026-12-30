---
phase: 30-the-founders-reward
plan: 06
subsystem: billing
status: partial   # Tasks 1 and 2 of 3 are built. Task 3 (the seller's name and address) waits for a fresh executor, who sets this to complete.
tags: [early-users, half-price, agreement-window, terms-of-service, billing, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-02: the early user's first purchase and its words (early-copy.ts), the stand-in's early choices, asEarlyUser"
  - phase: 30-the-founders-reward
    provides: "plan 30-04: the move up at the right price (moveUpOfferOf, the words-changed answer with why and halfPriceEndedAt), every-door.test.ts"
  - phase: 30-the-founders-reward
    provides: "plan 30-05: what was in the base this plan started from"
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "the agreement window, the stored words and their version, 29-WORDS.md and the test that holds the code to it"
provides:
  - "lib/legal/documents.ts: termsEffectiveDay(markdown) and isTermsDay, the day on the Terms page's Effective date line"
  - "lib/legal/read-document.ts: readTermsDay(), the server's one read of that day (cached per request), null when it cannot be read"
  - "lib/billing/billing-copy.ts: the terms line in both windows' words (TermsLine, termsLineOf, termsLineText, TERMS_LINE_ROUTE); agreementWords(lookupKey, termsDay), agreementText, agreementWordsVersion(termsDay) in place of the constant; moveUpWords/moveUpText/moveUpWordsVersion take the day; agreementClosedWords for a window that sells nothing; the new words beside the box"
  - "lib/billing/early-copy.ts: termsDay required on EarlyAgreementInput and EarlyMoveUpInput"
  - "lib/billing/checkout.ts and move-up.ts: the day is handed in by the server, and the outcome no-terms-day stops a sale before any yes is stored"
  - "app/actions/billing.ts: every action that builds words reads the day on the server first; no action gained a parameter"
  - "app/layout.tsx and components/billing/agreement-window.tsx: the window is handed the day as a short text; the Terms link opens a new tab; a closed window (title, try again, Cancel) when there is no day"
  - "e2e/helpers/terms.ts: termsDay(), the browser suite's read of the real Terms file"
  - "e2e/early-window.spec.ts: every early user's window walked on a computer, an iPhone and an Android phone, with pictures"
affects: [30-06 Task 3, 30-07, 30-08, 30-09, 31]

actuals:
  tokens: 78877   # chars/4 over the whole diff from the base commit to the last task commit (315,509 characters, 28 files)
  tasks: 2        # of 3: Task 3 waits for a fresh executor
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A date that is evidence is typed once, in the page it belongs to, and read by the server wherever the words are built. The browser is handed the day as a short text and never the page."
    - "If a fact the words need cannot be read, nothing is sold: the press answers try again, no yes is stored and no page of Stripe's is opened."
    - "A link inside a window that must stay open is written after the box in the page and drawn above it, so a keyboard's first stop stays the box."
    - "A tap area on a phone is a fixed 44 dots centred on the words, never so many dots added above and below: two phones draw the same words at two heights."
    - "A browser test that opens a second page first makes sure the dev server has built that page, so the first page does not load itself again under the test."

key-files:
  created:
    - e2e/early-window.spec.ts
    - e2e/helpers/terms.ts
  modified:
    - lib/legal/documents.ts
    - lib/legal/documents.test.ts
    - lib/legal/read-document.ts
    - lib/legal/wiring.test.ts
    - next.config.ts
    - lib/billing/billing-copy.ts
    - lib/billing/billing-copy.test.ts
    - lib/billing/early-copy.ts
    - lib/billing/early-copy.test.ts
    - lib/billing/checkout.ts
    - lib/billing/checkout.test.ts
    - lib/billing/move-up.ts
    - lib/billing/move-up.test.ts
    - lib/billing/billing-stand-in.ts
    - lib/billing/billing-stand-in.test.ts
    - lib/billing/purchase-path.test.ts
    - lib/billing/every-door.test.ts
    - app/actions/billing.ts
    - app/layout.tsx
    - components/billing/agreement-window.tsx
    - components/billing/phase29-words.test.ts
    - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md
    - e2e/billing.spec.ts
    - e2e/move-up.spec.ts
    - e2e/pricing.spec.ts
    - e2e/early-user.spec.ts

key-decisions:
  - "The Terms' day is read from the Terms page's own Effective date line and is part of the stored words and their version, so a yes always names the Terms it was given under. Changing that line changes every version on purpose."
  - "With no readable day nothing is sold, at the first purchase and at the move up alike, under a new outcome of its own (no-terms-day) that the buyer sees as try again."
  - "The Terms link is drawn above the box and written after it in the page, so the pinned rule that a keyboard's first stop is the box stays true without touching the pinned test."
  - "The link's tap area on a phone is a fixed 44 dots. The first version added 12 dots above and below the words, which came to 42 on an Android phone, and the browser test caught it."
  - "A pinned test outside this plan (components/billing/stripe-tab.test.ts) now fails, because it forbids any new tab from the window and D-17 asks for one. It was not edited. It is the first thing under Deviations below."

requirements-completed: []   # FOUND-02 and FOUND-03 are this plan's, and close when Task 3 is built

coverage:
  - id: D1
    description: "Both windows, for every buyer, carry the line that names the Terms and their day, read from the Terms page; the line is in the stored words and their version"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/billing-copy.test.ts, lib/billing/early-copy.test.ts, lib/legal/documents.test.ts"
        status: pass
      - kind: unit
        ref: "components/billing/phase29-words.test.ts (the code against 29-WORDS.md, line for line)"
        status: pass
      - kind: e2e
        ref: "e2e/billing.spec.ts, e2e/move-up.spec.ts, e2e/pricing.spec.ts, e2e/early-user.spec.ts (desktop; billing and move-up on iphone and android too)"
        status: pass
    human_judgment: false
  - id: D2
    description: "If the day cannot be read nothing is sold: try again, no yes stored, no page of Stripe's opened"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/checkout.test.ts, lib/billing/move-up.test.ts, lib/billing/every-door.test.ts, lib/billing/purchase-path.test.ts"
        status: pass
      - kind: unit
        ref: "lib/legal/wiring.test.ts (the closed window has no box and no button to pay; the Terms file is packed with every server route)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The words Terms of Service are a link that opens the Terms in a new tab and leaves the window open, the box ticked and the page where it was"
    requirement: FOUND-02
    verification:
      - kind: e2e
        ref: "e2e/early-window.spec.ts#w7 (desktop, iphone, android)"
        status: pass
      - kind: unit
        ref: "components/billing/stripe-tab.test.ts#buying a plan and moving up stay in the one tab"
        status: fail
    human_judgment: true
    rationale: "The browser tests pass on all three screens. One pinned unit test outside this plan forbids any new tab from the window and so fails; whether it is narrowed is the orchestrator's or the founder's call (see Deviations)."
  - id: D4
    description: "The new words beside the box, in both windows (D-18)"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/billing-copy.test.ts, components/billing/phase29-words.test.ts"
        status: pass
    human_judgment: true
    rationale: "The second sentence of the words beside the box is proposed for the founder to mark up (29-WORDS.md, Words worth a second look)."
  - id: D5
    description: "An early user sees the right window in every state, and a window left open across the end of the 60 days cannot buy at the old price"
    requirement: FOUND-03
    verification:
      - kind: e2e
        ref: "e2e/early-window.spec.ts#w1 to w6 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D6
    description: "On a phone, upright and on its side, each window opens at its first line with the plan and its price in sight"
    requirement: FOUND-03
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts#b8 and e2e/move-up.spec.ts#m12 (unchanged, iphone and android); e2e/early-window.spec.ts#w8"
        status: pass
    human_judgment: true
    rationale: "The founder accepts the look from the pictures listed below."
  - id: D7
    description: "The seller's name and address in both windows (D-19)"
    verification: []
    human_judgment: true
    rationale: "Task 3. Not built here: it waits for a fresh executor."

metrics:
  duration: about 1 hour 45 minutes by the start mark, across one dropped connection
  completed: 2026-12-29
---

# Phase 30 Plan 06: Every Buyer Agrees to the Terms by Their Date, and Every Early User's Window Is Walked Summary

**Task 3 waits for a fresh executor.** This summary covers Tasks 1 and 2 only. Task 3 (the seller's name and address in both windows, D-19, with `lib/seller-server.ts`, `lib/billing/seller-line.ts`, `e2e/seller-line.spec.ts`, `playwright.config.ts` and the go-live to-do) has not been started, and nothing of it is in the tree. Whoever builds it finishes this file and sets its status to complete.

**One unit test is red and was left red on purpose.** `components/billing/stripe-tab.test.ts`, "buying a plan and moving up stay in the one tab", forbids the word `_blank` anywhere in the window's file. The plan asks for the Terms link to open in a new tab (D-17), which is that word. The test is pinned, is not in this plan's files, and guards the purchase, so it was not edited. See the first entry under Deviations for the one-line change that would settle it.

**One line:** both windows a shaper sees before Stripe's payment page now carry "Our Terms of Service, dated [the Terms page's own day], apply to your plan", with the Terms a link that opens beside the window, and new words beside the box about a plan that renews; the day is typed once, in the Terms page, and nothing is sold if it cannot be read; and every window an early user can meet is opened, pressed and pictured on a computer, an iPhone and an Android phone.

## What a shaper gets

- **The Terms are named in the window, by their date.** Before paying for a first plan and before moving up, every buyer (early user or not) reads one more line: Our Terms of Service, dated October 6, 2026, apply to your plan. The date is the one on the Terms page.
- **The Terms open beside the window.** The words Terms of Service are a link. It opens the Terms in a new tab, and the window is still there, with its box still ticked, when the shaper comes back.
- **The box says what is agreed.** Beside the box: "I agree that my plan renews until I cancel, and I ask for it to start now." In the move-up window the plan is named.
- **An early user sees the right window every time.** Either plan, by the month or the year; in the free month, with the line that says they are charged today and the free month ends today, and after it, without that line; moving up at half price inside the 60 days, and at the usual price after them with the sentence that says why.
- **A window left open across the end of the 60 days cannot buy at the old price.** The press is answered with the usual price's words, unticked, and a sentence that names the last day half price could be started. No payment page opens until the shaper has read the new price and ticked again.

## What the founder gets

- **A yes always names the Terms it was given under.** The line is part of the words stored with each yes, and of their version. When the Terms' date changes, the version changes, on purpose.
- **One place to change the date.** It is the Effective date line of `content/legal/terms.md` and nowhere else. No code, test or picture script types it.
- **Nothing is sold without it.** If that line cannot be read as a date, both windows say try again in place of the box and the server refuses before any yes is stored.
- **Phase 29's words page is up to date.** `29-WORDS.md` was written again from the code and still holds it line for line. Two numbered notes under "Words worth a second look" say what changed and that the second sentence beside the box is his to mark up.

## What was built

### Task 1: every buyer agrees to the Terms by their date, and to a plan that renews (commit e6d3e937)

The day is read from the Terms page's text by `termsEffectiveDay` and by the server through `readTermsDay`, once per request. Every billing action that builds words reads it first, after it knows who is asking, and hands it to the code that makes the words; no action takes anything new from a browser. The root layout hands the window the day as a short text, so no file a browser loads takes in the Terms page. The Terms file is packed with every server route (`next.config.ts`), because the words are built wherever a shaper presses Choose.

The words of both windows gained the terms line and the new sentence beside the box. Their version is now worked out with the day in it, so the old constant became a function of the day. Checkout and the move up refuse with a new outcome, `no-terms-day`, when there is no day, and the window draws a closed form of itself (its title, the try-again line and Cancel).

### Task 2: the Terms link in a new tab, and every early user's window on three screens (commit 87815aa5)

The middle of the terms line is a link to the Terms page: new tab, cut loose from this page, underlined in the app's link colour. It is drawn above the box and written after it in the page, so a keyboard reaches the box first, as it always has, and the link next; the box is described by the line the link is in. On a phone its tap area is 44 dots tall without moving a line or taking any of the box's row.

`e2e/early-window.spec.ts` is new: eight walks (w1 to w8) and nine picture tests (p1 to p9). The billing and move-up browser tests also check where the link goes. The two pinned tests about a phone's first line, b8 and m12, are unchanged in what they expect.

## Checks run

All under `IS_WEBPACK_TEST=1`, port 3293, one browser run at a time, one worker.

**After Task 1, before its commit**

- Unit: `lib/legal lib/billing components/billing/phase29-words.test.ts components/entitlements-provider-source.test.ts lib/entitlements/server-trust.test.ts lib/entitlements/names-source.test.ts`: 33 files, 3,039 tests passed.
- `npx tsc --noEmit`: clean. `npm run lint`: no errors (three warnings in files this plan did not touch).
- Browser, computer: `billing`, `move-up`, `pricing`, `early-user`: 51 passed, 2 skipped (both skips are older: a phones-only test and a pictures test that runs only when asked).

**After Task 2's last change to the window, before its commit** (every run below is from after that change; earlier runs are not counted)

- Browser, `e2e/early-window.spec.ts`: computer 17 passed; iPhone 17 passed; Android 17 passed.
- Browser, computer, `early-user`, `billing`, `move-up`, `pricing`: 51 passed, 2 skipped (the same two).
- Browser, `billing` and `move-up`: iPhone 32 passed; Android 32 passed.
- Unit, the plan's three files and two more that read the window: 5 files, 248 tests passed.
- `npx tsc --noEmit`: clean. `npm run lint`: no errors (the same three warnings).

**After Task 2's commit, a wider look**

- Unit: `lib/legal lib/billing components/billing components/locks/locks-source.test.ts lib/entitlements lib/units-isolation.test.ts components/entitlements-provider-source.test.ts`: 53 files, 4,603 passed, **1 failed** (`components/billing/stripe-tab.test.ts`, see Deviations).
- Unit, ten more files that walk the app's code: 325 passed.

Not run, as the plan and the brief say: the whole unit suite, the whole browser suite, `npm run build`, `npm run test:e2e:prod`, and anything that needs the database, a key or Stripe.

## Task Commits

1. `e6d3e937` feat(30-06): every buyer agrees to the Terms by their date, and to a plan that renews
2. `87815aa5` feat(30-06): the Terms open in a new tab from the window, and every early user's window is walked on three screens

## Decisions Made

- The day is part of the stored words, so a change of the Terms' date is a change of version. The pinned version in `billing-copy.test.ts` is pinned for a made-up day, so no test types the real one.
- No day, no sale, under its own outcome. Reusing an existing outcome would have told a shaper something untrue (that the words changed, or that a plan was missing).
- Link after the box in the page, above it on the screen. The other order would have needed b8's keyboard line changed.
- The first-line check for an early user's window lives in the new spec (w8) and not in `billing.spec.ts`, where the early choices are not set up.

## Deviations from Plan

### Not fixed: one pinned unit test now disagrees with the plan

**1. [Finding, left for the orchestrator] `components/billing/stripe-tab.test.ts` forbids any new tab from the window**

- **Found during:** a wider unit run after Task 2's commit.
- **What it is:** the test "buying a plan and moving up stay in the one tab" (quick 261229-1a8, written this morning) reads the window's file and fails on the text `stripe-tab`, `window.open` or `_blank`. It is there so that a purchase never leaves the tab it was started in. The Terms link carries `target="_blank"`, as D-17 and this plan ask, so the test fails. The purchase itself still stays in the one tab: the window opens nothing with a script and does not use the Stripe-tab helper.
- **Why it was not changed:** the test is pinned, is not in this plan's files, and guards the purchase. The brief says such a test goes here as a finding. Hiding the word from the test (moving it to another file, or naming the tab something else) would have passed it while defeating it, and was not done.
- **What would settle it:** narrow the test so it still forbids the Stripe-tab helper and any scripted tab, and allows exactly one link, to the Terms. The change, not applied, is written out at `/private/tmp/claude-501/s/331965065238/scratchpad/proposed-stripe-tab-test-change.txt`. It was checked against today's window: one link, one `_blank`, on the Terms link.
- **Until then:** the unit suite has one red test.

### Auto-fixed Issues

**2. [Rule 1 - Bug] The Terms link's tap area was 42 dots on an Android phone**

- **Found during:** Task 2, the first Android run of the new spec (w7).
- **Issue:** the tap area was the words plus 12 dots above and below, which is 44 on an iPhone and 42 on an Android phone, whose line of the same words is two dots shorter.
- **Fix:** a fixed 44-dot area centred on the words, the way the footer's links do it. Every browser run was then run again.
- **Files modified:** components/billing/agreement-window.tsx
- **Commit:** 87815aa5

**3. [Rule 1 - Bug, in the test] The page loaded itself again under the Terms link test**

- **Found during:** Task 2, the first computer run of the new spec (w7).
- **Issue:** the dev server built the Terms page for the first time when the new tab asked for it, and told the open plans page to load again, which closed the window. This is the dev server, not the app.
- **Fix:** the test first makes sure the Terms page is built and switches live reload off, the house way, and then proves with a mark on the page that it was never loaded again.
- **Files modified:** e2e/early-window.spec.ts
- **Commit:** 87815aa5

**4. [Rule 3 - Blocking] Four lint warnings of my own**

- **Found during:** Task 1. Unused names in two tests; the comparisons were rewritten. **Commit:** e6d3e937

### Other differences from the plan, said plainly

- The browser port is 3293, as the orchestrator ruled, not the plan's 3306.
- `no-terms-day` is a new outcome in checkout and in the move up. The plan named the behaviour, not the word.
- `moveUpOfferOf` takes the day as its third argument, before the time zone. `billingStandInCheckout` now requires the offer's version.
- Names beyond the plan's: `agreementClosedWords`, `agreementTextOf`, `termsLineOf`, `termsLineText`, `TERMS_LINE_ROUTE`, `isTermsDay`, and the window's `ClosedContent`.
- `lib/billing/early-copy.ts` now imports the legal pages' names, and the test that lists its imports was updated in the open.
- The test in `early-copy.test.ts` that said no sentence carries a date now allows the one date in the terms line, in the open, with the reason beside it.
- `lib/billing/stripe-isolation.test.ts` is in the plan's list and needed no change.
- The status of this file is `partial`, not `complete`, because one task of three is not built.
- Nothing was added to `.planning/WINDOWS.md`: it is shared with the plan running beside this one. The red test above belongs there if the orchestrator keeps that ledger.

## TDD Gate Compliance

Task 1's code was written before its tests, so there is no separate failing-test commit. To prove the tests bite, the finished code was broken five ways, one at a time, and restored each time: the every-route key removed from `next.config.ts` (1 test failed), the day dropped from the terms line (15), checkout's refusal without a day changed (41), the move up's check of the day removed (15), and the end-of-word rule taken out of the day reader (2). The full set passed again after each restore. Task 2's new spec failed twice before it passed, for the two reasons under Auto-fixed Issues.

## Issues Encountered

- The connection dropped once during Task 2. The worktree was as it had been left; every check was run again after the last change to the code, and no earlier result is counted above.

## Known Stubs

None. The seller's line is not a stub: it is Task 3 and is not in the tree.

## Seen on the way, not changed (not this plan's files, or not this plan's call)

- When the 60 days end under an open window, the window shows the usual price but the card on the plans page behind it still shows half price until the page is read again. It is in the picture `early-price-changed-under-the-open-window`. The pricing files are plan 30-07's.
- In that same case, on a phone held sideways, the sentence that says the price changed is in sight and the new price is above it, a scroll away. The sentence tells the shaper to read the new price, and the box is unticked.
- If a window was opened under yesterday's Terms date and the 60 days also ended, the answer says the words changed, not the price. The new words are still shown unticked, so nobody is charged more than was shown.
- Changing the Effective date line of the Terms changes every version, on purpose, and `29-WORDS.md` must then be written again (`WRITE_PHASE29_WORDS=1` with the words test). A line holding a placeholder, such as Phase 31's draft `[NOTICE DAY]`, gives no day: nothing is sold, and the tests that read the real file fail, until a real day is there.
- The closed window (no day) cannot be shown in a browser test, since the server reads the real file. It is held by a source test in `lib/legal/wiring.test.ts`.
- An iPhone's pictures show the page behind the window sharp, and the other two show it blurred. That is how the test browser draws it and is the same before this plan.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: file read on every route | next.config.ts, lib/legal/read-document.ts | The Terms file is now packed with every server route and read wherever words are built. It is a public page's own text, read by a fixed path, with nothing from a browser in the path. |
| threat_flag: link out of a payment window | components/billing/agreement-window.tsx | One link opens a new tab. It goes to the app's own Terms page and carries `noopener noreferrer`, so the new tab cannot reach back into the window. |

## The pictures

Ninety pictures, every one looked at. They are in `/private/tmp/claude-501/s/331965065238/scratchpad/look-30/`. Each run also writes them under its own output folder, `test-results/<the test's folder>/windows/`, which the next run wipes, so the copies above are the ones to open. To take them again: `LOOK_SHOTS=<a folder> IS_WEBPACK_TEST=1 PW_PORT=3293 npx playwright test e2e/early-window.spec.ts --project=<desktop, iphone or android> --workers=1`.

Each window has ten pictures. The file name is the window's name below, then one of these endings:

- `-light-computer-desktop.png`, `-dark-computer-desktop.png`
- `-light-upright-iphone.png`, `-dark-upright-iphone.png`, `-light-sideways-iphone.png`, `-dark-sideways-iphone.png`
- `-light-upright-android.png`, `-dark-upright-android.png`, `-light-sideways-android.png`, `-dark-sideways-android.png`

The nine windows:

1. `early-free-month-start-paying-good-by-the-month`: an early user in the free month starts the GOOD plan by the month. $3 a month, half the usual $6; the line that they are charged today and the free month ends today; the terms line and the new words beside the box.
2. `early-free-month-epic-by-the-year`: the same shaper, the EPIC plan by the year. $60 a year, half the usual $120.
3. `early-after-free-month-good-by-the-month`: an early user after the free month, the GOOD plan by the month. Half price, and no line about a free month.
4. `early-after-free-month-epic-by-the-year`: the same, the EPIC plan by the year.
5. `early-move-up-at-half-price`: an early user on the GOOD plan moves up inside the 60 days. From the renewal day the EPIC plan is $7.50 a month, half the usual $15; the box names the EPIC plan.
6. `early-move-up-after-the-60-days`: the same move after the 60 days. The sentence that half price could be started until Dec 18, 2026, then $15 a month.
7. `early-price-changed-under-the-open-window`: a window opened at half price and pressed after the 60 days ended. The usual price's words, the box unticked, and under it the sentence that the day has passed and to read the new price.
8. `not-early-good-by-the-month`: anybody else, the GOOD plan by the month at $6, with the same terms line and words beside the box.
9. `not-early-move-up`: anybody else moving up, at $15 a month.

What the pictures show, by screen:

- **Computer:** each window whole, the terms line six dots under the last sentence with Terms of Service bold and underlined, the box and both buttons in sight, light and dark both readable.
- **Android phone, upright:** each window whole on the screen, down to both buttons.
- **iPhone, upright:** each window opens at its title with the plan and its price in sight. The longer ones run past the bottom of the screen and scroll: the two free-month windows show down to the box, the two move-up windows down to the terms line or the box.
- **Either phone on its side:** each window opens at its title with the plan and its price in sight and scrolls for the rest. The price-changed picture is taken where the press left it, at the box and the sentence under it.

## Notes for Task 3's executor

- In `components/billing/agreement-window.tsx` the terms line and the box are two children of one `flex-col-reverse` block: written box first, drawn terms line first. Anything drawn between them has to be written between them. Anything drawn above the terms line and outside the stored words (the seller's line) belongs above that block, not inside the description that holds the stored sentences.
- The stored text is the title, the lines, the terms line as text and the words beside the box, joined by new lines. The seller's line must stay out of it and out of the version (D-19).
- `e2e/early-window.spec.ts` has the helpers for opening every window (`openFirstPlan`, `openMoveUp`, `asEarlyUser`, `billingStandIn`) and the picture tests; the pictures will want taking again once the seller's line is in the window.
- b8 and m12 must stay unchanged in what they expect. On an upright iPhone the free-month windows already run past the screen; a line as large as the price will push the box further down.
- Settle the red test above first, with the orchestrator, or it will be red in your runs too.

## User Setup Required

None for these two tasks.

## Next Phase Readiness

- Task 3 can start from this tree. Nothing here touched Stripe, the database or any setting.
- Phase 31's Terms page must carry a real date on its Effective date line before it is merged, or nothing is sold and the tests that read the file fail.

## Self-Check: PASSED

- Found: `e2e/early-window.spec.ts`, `e2e/helpers/terms.ts`, `components/billing/agreement-window.tsx`, `lib/legal/read-document.ts`, `lib/billing/billing-copy.ts`.
- Found: commits `e6d3e937` and `87815aa5`.
- Found: 90 pictures in the folder named above.
- Not passed, and said above: one pinned unit test outside this plan is red.
