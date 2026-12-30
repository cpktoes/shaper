---
phase: 30-the-founders-reward
plan: 10
subsystem: billing
status: complete
tags: [early-users, half-price, payment-windows, pricing, your-plan, words, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-06 (Tasks 1 and 2): the early user's payment windows, built from the normal window's own words"
  - phase: 30-the-founders-reward
    provides: "plan 30-07: the early user's sentences on the pricing page, on Your plan and on the free month's strip"
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "the payment windows, their stored text and versions, Your plan's sentences, and the words page held to the code"
provides:
  - "lib/billing/billing-copy.ts: the windows' sentences as named parts (priceWords, renewsWords, moveUpRenewalWords), three lines a window, and Your plan's shorter sentences"
  - "lib/billing/billing-copy.ts: KEPT_BOARDS_WORDS is now \"You keep every board.\", with KEPT_BOARDS_EITHER_WAY_WORDS for a card that can still be fixed"
  - "lib/billing/early-copy.ts: the early user's windows put together from those named parts, never by searching a sentence for a price"
  - "lib/pricing/pricing-copy.ts and lib/billing/early-user-copy.ts: the pricing page's, Your plan's and the strip's shorter sentences"
  - "components/account/your-data-copy.ts: the Delete my account box ends with one plain refund sentence"
  - "The words pages of Phases 27, 28 and 29, written again from the code"
affects: [30-06, 30-08, 30-09, 31]

actuals:
  tokens: 40900   # chars/4 over the diff from the base commit to the last task commit (163,467 characters, 24 files)
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A window's sentences are named parts of the normal window. The early user's window takes those parts by name and by place, and sells nothing if a part is not what it expects."
    - "No sentence about a refund may be read as more money back than was paid."

key-files:
  created: []
  modified:
    - lib/billing/billing-copy.ts
    - lib/billing/early-copy.ts
    - lib/billing/early-user-copy.ts
    - lib/pricing/pricing-copy.ts
    - components/account/your-data-copy.ts
    - components/pricing/pricing-view.tsx
    - components/billing/phase29-words.test.ts
    - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md

key-decisions:
  - "An early user's extra sentence in a move up at half price is its own line straight after the renewal line, the same way the other two extra lines are their own lines."
  - "The free-month sentence is typed once, on the pricing card, and Your plan reads it from there."
  - "Every sentence about a plan ending still says the boards are kept. A card that can still be fixed says it with \"either way\", from one shared stem."
  - "Above the pricing cards an early user with nothing paid reads one sentence, in the free month and after it. The free month's own day is on the lower card."

patterns-established:
  - "Early words by name or by part: earlyAgreementWords and earlyMoveUpWords check each normal line against the named part that makes it, and return nothing when it differs."

requirements-completed: [FOUND-02, FOUND-03]

coverage:
  - id: D1
    description: "Every payment window says it in about half the words, word for word as the founder's plan gives them, by the month and by the year"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/billing-copy.test.ts, lib/billing/early-copy.test.ts (each window's whole text pinned)"
        status: pass
      - kind: e2e
        ref: "e2e/early-window.spec.ts, e2e/billing.spec.ts, e2e/move-up.spec.ts on desktop, iphone and android"
        status: pass
    human_judgment: false
  - id: D2
    description: "The free-month window is stored in 82 words where it was 169 (48.5%), and every window fits an upright phone with nothing to scroll"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/early-copy.test.ts#the free-month window is stored in at most six tenths of the words it had before the founder cut it (D-23)"
        status: pass
      - kind: e2e
        ref: "e2e/early-window.spec.ts picture tests on iphone and android (no scroll, box and both buttons in view)"
        status: pass
    human_judgment: false
  - id: D3
    description: "No sentence about a refund reads as more money back than was paid, the Delete my account box included"
    verification:
      - kind: unit
        ref: "components/account/your-data-copy.test.ts, lib/billing/billing-copy.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/your-data-plan.spec.ts on desktop"
        status: pass
    human_judgment: false
  - id: D4
    description: "The pricing page, Your plan and the free month's strip say it in the founder's shorter sentences"
    requirement: FOUND-03
    verification:
      - kind: unit
        ref: "lib/pricing/pricing-copy.test.ts, lib/billing/early-user-copy.test.ts, lib/billing/billing-copy.test.ts, components/billing/phase29-words.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/pricing-early.spec.ts, e2e/your-plan-early.spec.ts, e2e/early-user-strip.spec.ts on desktop, iphone and android; pricing, your-plan, card-failed-strip, early-free-month-ends, early-user, move-up on desktop"
        status: pass
    human_judgment: false
  - id: D5
    description: "How the shorter words read to a shaper on the real screens"
    verification: []
    human_judgment: true
    rationale: "Whether the words feel right is the founder's call. The orchestrator takes the pictures of the joined branch."

duration: 1h 40m
completed: 2026-12-29
---

# Phase 30 Plan 10: The Payment Windows in About Half the Words Summary

**Every window a shaper reads before Stripe's page now says it in about half the words, and the pricing page, Your plan and the free month's strip were cut the same way. Only sentences changed: what is charged, sold, stored and kept is exactly what it was.**

## Performance

- **Duration:** about 1h 40m (an internet drop in the middle cost nothing: every check finished and nothing had to be done again)
- **Tasks:** 2 (the plan's own, and Task 2 added by the orchestrator while the plan ran)
- **Commits:** 2
- **Files changed:** 24

## What a shaper now reads

### The payment windows (Task 1)

Word counts are of the text that is stored with the shaper's yes (title, lines, Terms line, the words beside the box), split at spaces. They are the same for both plans and for a month and a year.

| Window | Words before | Words now | Now as a share |
|---|---|---|---|
| First plan, anybody | 120 | 61 | 50.8% |
| First plan, early user in the free month | 169 | 82 | 48.5% |
| First plan, early user after the free month | 159 | 73 | 45.9% |
| Moving up, anybody | 182 | 87 | 47.8% |
| Moving up, early user at half price | 194 | 99 | 51.0% |
| Moving up, early user after the 60 days | 208 | 97 | 46.6% |
| Under a window whose price changed while open (shown, not stored) | 33 | 21 | 63.6% |

The plan asked for the free-month window at 60% or less: it is 48.5%.

Each window, whole, as it is stored (the Terms day is read from the Terms of Service, today October 6, 2026):

**First plan, anybody (GOOD, by the month)**

> Start your GOOD plan
> $6 a month, plus tax where it applies.
> Renews every month until you cancel. Cancel any time in Your plan.
> Full refund within 14 days of your first payment. Email support@shaperassistant.com.
> Our Terms of Service, dated October 6, 2026, apply.
> I agree that my plan renews until I cancel, and I ask for it to start now.

**First plan, early user in the free month (GOOD, by the month)**

> Start your GOOD plan
> $3 a month, plus tax where it applies. Half the usual $6, for as long as your plan keeps running.
> You pay today, and your free month ends today.
> Renews every month until you cancel. Cancel any time in Your plan.
> Full refund within 14 days of your first payment. Email support@shaperassistant.com.
> Our Terms of Service, dated October 6, 2026, apply.
> I agree that my plan renews until I cancel, and I ask for it to start now.

**First plan, early user after the free month (GOOD, by the year)**

> Start your GOOD plan
> $24 a year, plus tax where it applies. Half the usual $48, for as long as your plan keeps running.
> Renews every year until you cancel. Cancel any time in Your plan.
> Full refund within 14 days of your first payment. Email support@shaperassistant.com.
> Our Terms of Service, dated October 6, 2026, apply.
> I agree that my plan renews until I cancel, and I ask for it to start now.

**Moving up, anybody (by the month)**

> Move up to the EPIC plan
> You pay the difference today, plus tax where it applies. Stripe's next page shows the exact amount.
> From Jan 18, 2027 it is $15 a month, plus tax where it applies. Renews every month until you cancel. Cancel any time in Your plan.
> Full refund within 14 days of your first payment. Email support@shaperassistant.com.
> Our Terms of Service, dated October 6, 2026, apply.
> I agree that my EPIC plan renews until I cancel, and I ask for it to start now.

**Moving up, early user at half price (by the month)**

> Move up to the EPIC plan
> You pay the difference today, plus tax where it applies. Stripe's next page shows the exact amount.
> From Jan 18, 2027 it is $7.50 a month, plus tax where it applies. Renews every month until you cancel. Cancel any time in Your plan.
> Half the usual $15, for as long as your plan keeps running.
> Full refund within 14 days of your first payment. Email support@shaperassistant.com.
> Our Terms of Service, dated October 6, 2026, apply.
> I agree that my EPIC plan renews until I cancel, and I ask for it to start now.

**Moving up, early user after the 60 days (by the year)**

> Move up to the EPIC plan
> You pay the difference today, plus tax where it applies. Stripe's next page shows the exact amount.
> The last day for half price was Dec 18, 2026.
> From Jan 18, 2027 it is $120 a year, plus tax where it applies. Renews every year until you cancel. Cancel any time in Your plan.
> Full refund within 14 days of your first payment. Email support@shaperassistant.com.
> Our Terms of Service, dated October 6, 2026, apply.
> I agree that my EPIC plan renews until I cancel, and I ask for it to start now.

**Under a window whose price changed while it was open**

> The last day for half price was Dec 18, 2026. Read the new price, then tick the box to go on.

Titles, the words beside the box and both buttons are as they were. What the windows no longer say (30 days' notice of a price change, keeping a cancelled plan to the end of the time paid for, more refund where the law gives more, a restarted plan's price, a move up that does not go through) is in the Terms of Service and was not added back. A unit test holds that none of it is in a window, and that the Terms still promise notice of a price change.

**The refund never reads as more than was paid** (the founder, 2026-12-29, added while the plan ran). The Delete my account box now ends: "Ask within 14 days of your first payment for a full refund." A search of `app`, `components`, `lib`, `e2e` and `scripts` for "gives you more" and "or more where the law" finds nothing.

### On a phone

- **Held upright (iPhone, 664 dots of page):** every window shows whole, with its box and both buttons, and nothing to scroll. The tallest is the early user's move up at half price at 446 dots, so about 218 dots are spare for the seller's lines. The same holds on the Android phone. The picture tests now check this on every upright window (no scroll, and the box and both buttons in view), where before they only took the picture.
- **Held sideways (844 by 340, a window 289 dots tall):** every window still scrolls, by 31 dots (first plan, anybody) up to 117 dots (early user's move up at half price). So the sideways checks that a long window scrolls and opens at its first line still hold and none was loosened. The longest window is now the early user's move up at half price, not the free-month window, so that check walks both.

### The pricing page, Your plan and the strip (Task 2)

Every sentence is the orchestrator's Task 2 list, word for word. In short:

- **Pricing page:** "Design any board for free. Paid plans add full-size templates and CNC files." One sentence above the cards for an early user with nothing paid, in the free month and after it: "You're an early user. Start either plan by Feb 16, 2027 for half price." On the lower plan at half price: "You're an early user. Move up to the EPIC plan by Feb 16, 2027 for half price." On the cards: "Half price. Usually $6 a month." and "Free through Jan 18, 2027. No card needed." The promises: "Drop a plan and every board stays as it is. You just can't add more past your limit." and "Take one month, print your template, then drop back to the FAIR plan."
- **Your plan, early user:** "Free through Jan 18, 2027. No card needed.", "Start the GOOD or EPIC plan by Feb 16, 2027 for half price.", "Half price for as long as your plan keeps running." "Your free month ended on Dec 19, 2026." is as it was, followed by "You keep every board."
- **Your plan, anybody:** "Renews on Jan 18, 2027."; "Move up to the EPIC plan any time. You pay only the difference."; "Your plan is cancelled. Its last day is Jan 18, 2027, then you're on the FAIR plan. You keep every board."; "Changed your mind? Press Billing History, then reactivate your plan on Stripe's page."; "Your last payment didn't go through. Fix it by Jan 18, 2027 to keep your GOOD plan. You keep every board either way."; "Your GOOD plan has stopped because the payment didn't go through. Pay what you owe to get it back. You keep every board."; "Your GOOD plan has ended. You're on the FAIR plan. You keep every board."; "Your EPIC plan is a gift from Shaper Assistant. Nothing to pay."; "To change your card, press Update Card, open your plan, then press Change payment method."; "To fix it, press Update Card, open your plan, then press Change payment method. That also pays what you owe."; "Pay Now opens the unpaid bill. Update Card changes your card."
- **The strip in the free month's last week:** "Your free GOOD plan runs through Dec 31, 2026. Keep it for $3 a month."

## Task Commits

1. **Task 1: the payment windows in about half the words** - `e2998b70` (feat)
2. **Task 2: the pricing page and Your plan in fewer words** - `0867ce05` (feat)

## How it was built

- `lib/billing/billing-copy.ts` now builds each window from named parts: `priceWords`, `renewsWords`, the refund sentence, and for a move up `moveUpRenewalWords`. A window has three lines and the Terms line.
- `lib/billing/early-copy.ts` takes the normal window's lines by place and checks each against the named part that makes it. If the first line is not the usual price, or the move up's renewal line is not the one for the usual price, it returns nothing and nothing is sold. No sentence is searched for a price any more. Every guard on the price and the day is kept.
- The window versions are worked out from the text, so each changed by itself. The one pinned version in the tests was updated on purpose.
- Removed because nothing uses them: `PRICE_NOTICE_DAYS`, `CANCEL_WORDS`, `MOVE_FROM`, `REST_OF`, the early copy's `price`, `moveUpHalf`, `moveUpLate` and `keepingIt`, the pricing copy's `aboveFreeMonth`, and `ON_STRIPES_PAGE` (replaced by the shorter part both card sentences share).

## Checks

- **Unit, Task 1:** `lib/billing lib/legal components/billing components/account lib/entitlements/names-source.test.ts lib/contact`: 40 files, 3,286 tests, all passed.
- **Unit, Task 2 (the task's own list):** 45 files, 3,372 tests, all passed. Run once more with `lib/legal` after the last edit: 50 files, 3,441 tests, all passed.
- **Type check:** clean. **Lint:** no errors (three warnings in two files this plan did not touch).
- **Browser, Task 1:** `early-window` 17 passed on each of desktop, iphone and android; `billing` 16 passed on each of the three; `move-up` 16 passed on each of the three; on desktop `early-user` 5 passed, `pricing` 14 passed with 2 skipped (as before), `your-data-plan` 10 passed.
- **Browser, Task 2:** `pricing-early` 8, `your-plan-early` 7 and `early-user-strip` 6 passed on each of desktop, iphone and android; on desktop `pricing` 14 passed with 2 skipped, `your-plan` 26, `card-failed-strip` 10, `early-free-month-ends` 3, `early-user` 5 and `move-up` 16 passed.
- No run failed or had to be repeated.

## Deviations from Plan

### Added by the orchestrator while the plan ran

**1. The refund sentence in the Delete my account box.** `components/account/your-data-copy.ts` and its test joined the plan's list, with three rows and line 53 of `29-WORDS.md`. In Task 1's commit.

**2. Task 2,** the pricing page's and Your plan's sentences, as its own commit.

### Files outside the lists, each the smallest change

**3. `lib/legal/documents.test.ts`** (Task 1). It quoted the Terms line's old ending, "apply to your plan."; now "apply."

**4. `components/pricing/pricing-view.tsx`** (Task 2). The line above the cards used a separate sentence in the free month. Task 2 gives one sentence for both, so the page now uses it in both and the old sentence is removed.

**5. `27-WORDS.md`, `28-WORDS.md` and `components/limits/phase28-words.test.ts`** (Task 2). Both pages are held to the code row for row, and they quote the pricing page's line under the title and its two promises. They were written again from the code. On Phase 28's page the third promise's "Before this phase" column is now typed as it stood, since it can no longer be worked out from today's sentence, and its note says "shortened in Phase 30". Two lines of Phase 27's hand-written list that described the old endings were brought up to date.

### Readings and choices

**6. "Straight after it", in a move up at half price.** The plan puts "Half the usual $15, for as long as your plan keeps running." straight after line 2. It is its own line after line 2, the same way the other two extra lines are their own lines. The other reading would put it inside line 2, between the price and "Renews every month". Say so if that was meant: it is a one-line change.

**7. A second kept-boards constant.** The card-failed sentence ends "You keep every board either way.", so `KEPT_BOARDS_EITHER_WAY_WORDS` stands beside `KEPT_BOARDS_WORDS`, both from one stem. The checks that every sentence about a plan ending says the boards are kept accept either and are otherwise as strict.

**8. Three checks changed because the founder's words changed, none loosened to pass.**
- "Each ending sentence names the FAIR plan" is now held on the three that still do (cancelled, ended with a name, ended without). The card-failed and stopped sentences no longer name it, by Task 2's words.
- "No sentence about Pay Now says it changes the card": the new second sentence says "Update Card changes your card." The rule is now held on the Pay Now sentence alone, and the other must open with the Update Card button's own name.
- "The half-price line says early users": it no longer does. The words "early user" are now held at the head of both sentences above the cards.

**9. No separate failing-test commit.** The plan marks its task test-first and also says one task, one commit. The tests were written with the words and each commit holds both.

**10. Files on the plan's list that needed no change:** `lib/billing/portal.test.ts`, `lib/billing/purchase-path.test.ts`, `lib/billing/billing-stand-in.test.ts`, `scripts/stripe-test-checkout.ts`, `e2e/pricing.spec.ts`, `e2e/early-user.spec.ts`. None quotes an old sentence: they read the words from the code.

**None of the seller's files was needed or touched.** `components/billing/agreement-window.tsx` calls `EARLY_COPY.priceChanged(day)`, and that name and its one argument were kept so it did not have to change.

## Where a shared sentence changed that Task 2 did not name

- `components/pricing/pricing-view.tsx`: the one sentence above the cards (item 4).
- `27-WORDS.md` and `28-WORDS.md`: the pricing page's line under the title and its promises (item 5).
- "Free through Jan 18, 2027. No card needed." is now one sentence, typed on the pricing card and read by Your plan.
- "You keep every board." also follows "Your free month ended on ..." on Your plan, as Task 2 says, and is the line `e2e/early-free-month-ends.spec.ts` and `e2e/your-plan-early.spec.ts` read from the code.

## Sentences left because the new one would be untrue

None. Three things the shorter sentences no longer say, by the founder's words, for him to know:

- A card that failed and a plan that has stopped no longer say the account is, or will be, on the FAIR plan.
- "You pay only the difference." no longer says "for the rest of the time you have paid for".
- Above the pricing cards, the free month's last day is no longer said. The lower card says it.

## Not changed, for the orchestrator

- Phase 31's drafts quote the old kept-boards sentence, "Every board you've saved is kept.": `launch-email/launch-email.txt` (and its `.html`), `launch-email/notice-only.txt` and `words/notice-draft.txt`. Phase 31's folder was not this plan's to touch.
- Earlier plans and summaries of this phase (30-02, 30-07) quote old sentences as history and were left.
- `STATE.md`, `ROADMAP.md` and `REQUIREMENTS.md` were not touched.

## Known Stubs

None.

## User Setup Required

None. No database, key or service was used.

## Next Phase Readiness

- The seller's lines (30-06 Task 3) join a window that has about 218 dots to spare on an upright iPhone. Held sideways every window already scrolls, so the seller's lines only add to the scroll.
- The windows' versions changed with their words. Nothing stored before is rewritten: a yes already given keeps the text and version it was given under.

## Self-Check: PASSED

- Both commits are in the branch's history: `e2998b70`, `0867ce05`.
- Every file named above exists, and `git status` shows nothing left over but this summary.
- No process started by this plan is still running.
