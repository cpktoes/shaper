---
phase: 32-test-money-run-through-and-go-live
plan: 10
subsystem: billing
status: complete
tags: [early-users, free-month, epic, first-payment, change-of-plan, words, walk-sheet, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plans 30-11 to 30-13: a plan bought in the free month waits for its first payment; the top plan bought over a lower plan not yet charged; the pretend shapers"
provides:
  - "Only the GOOD plan can wait for a first payment. The EPIC plan is charged the day it is bought, in the free month too, and opens only on a paid bill."
  - "A waiting GOOD plan gives way to an EPIC plan only once the EPIC plan is in force with a bill known to be paid."
  - "lib/billing/first-payment.ts: firstPaymentLaterAt(tier, freeMonthEnds, now) and freeMonthEndAhead(freeMonthEnds, now); lib/billing/plan-state.ts: WAITING_TIER, hasPaidBill"
  - "The window's line EARLY_COPY.payTodayOpens, Your plan's EARLY_USER_COPY.yourPlan.moveUpPaysToday, and the pretend shaper early-paid-epic (was early-waiting-epic)"
affects: [32-02, 32-05, 32-06, 32-07, 32-08, 32-09]

actuals:
  tokens: 84000   # chars/4 over the diff from the base commit to the last task commit (335,908 characters, 54 files)
  tasks: 4
  commits: 6   # one failing-test commit, four task commits and this summary

tech-stack:
  added: []
  patterns:
    - "Which plan may wait for a first payment is one constant (WAITING_TIER, the plan the free month gives). The rule, the stored facts, the reader, the checkout and the window all ask it."
    - "A plan is ended to make way for another only when the other is in force AND its bill is read back as paid. An unread, open or missing bill ends nothing."

key-files:
  created:
    - lib/billing/epic-paid-when-bought.test.ts
  modified:
    - lib/billing/first-payment.ts
    - lib/billing/plan-state.ts
    - lib/billing/sync.ts
    - lib/billing/checkout.ts
    - lib/billing/early-copy.ts
    - lib/billing/early-user-copy.ts
    - lib/billing/plan-change.ts
    - lib/billing/billing-stand-in.ts
    - lib/entitlements/reader.ts
    - lib/contact/plan-notice.ts
    - lib/faq/faq-copy.ts
    - content/legal/drafts/terms.md
    - components/billing/agreement-window.tsx
    - .planning/phases/30-the-founders-reward/30-WALK.md
    - .planning/phases/30-the-founders-reward/30-WORDS.md
    - .planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/31-WORDS.md
    - .planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md

decisions:
  - "In the free month's last two hours the EPIC plan is not offered over a waiting GOOD plan: the GOOD plan's own payment is minutes away, and after it the usual move up (pay the difference) applies."
  - "The words in the last two hours are unchanged for both plans: 'You pay today, and your free month ends today.'"
  - "An EPIC plan that was bought under the old rule and is still waiting (practice copy only) is never made the reason to end a GOOD plan, and a new read stores no plan for it until its bill is paid."
  - "The walk sheet gains a sixth test account, F, for 'cancelled before the first payment is never charged', and sitting one grows to about 25 minutes."
---

# Phase 32 Plan 10: EPIC is paid for when it is bought

An early user who buys the EPIC plan in the free month now pays half price that day, and the EPIC plan opens when that payment goes through, never before. The GOOD plan keeps its rule: bought in the free month, nothing is charged until the free month ends. (Founder's ruling of 2026-12-30, 32-CONTEXT D-14.)

## What a shaper sees

**A shaper with a GOOD plan bought in the free month and not yet charged, pressing for the EPIC plan:**

1. Your plan, above the button: "Move up to the EPIC plan and you pay today. It opens right away." The button: "Move Up to EPIC Plan". (The pricing page's EPIC button leads to the same window.)
2. The window: "Start your EPIC plan", the half price, then "You pay today, and the EPIC plan opens right away." and "This takes the place of your GOOD plan. Nothing was charged for it.", then the usual renew, refund, Terms and copy-by-email lines. Beside the box: "I agree that my plan renews until I cancel, and I ask for it to start now."
3. Stripe's page: the half price due today ($7.50 a month or $60 a year).
4. Back in the app: "You're on the EPIC plan." Your plan shows the EPIC plan, renewing a month or a year from that day. The GOOD plan is ended by the app's next read of Stripe, and only after it has read the EPIC plan's bill as paid.

**If they close Stripe's page halfway:** nothing changed. The GOOD plan is as it was, still waiting for its first payment, and nothing was charged. They can press again.

**If the card is refused:** Stripe keeps them on its page to try another card. If they leave, the EPIC plan is not theirs, the GOOD plan is as it was, and nothing was charged. The next press closes the unfinished try and opens a new payment page. If Stripe has not finished closing it, they read: "Your last payment wasn't finished, so you weren't charged. Stripe is still closing it. Please try again in a few minutes."

**If they cancel the EPIC plan inside the free month:** they keep the EPIC plan to the end of the month or year they paid for, which is always after the free month, then go to the FAIR plan. Your plan says what it says for any cancelled plan. It never says "you won't be charged", because they were.

**If the EPIC plan is refunded and ended inside the free month:** they are back on the free month (the GOOD plan, free) until it ends, then on the FAIR plan. The GOOD plan that gave way is gone and nothing is ever charged for it. They can buy either plan again at half price inside the 60 days.

**A shaper who agreed to the old window ("You pay nothing today...") and presses after this ships:** the server sends back the new words, unticked, with "These terms have changed since this page was opened. Read them again, then tick the box to go on." Nothing is sold on the old yes.

## Every new or changed sentence

| Where | Now reads |
|---|---|
| EPIC window, free month | "You pay today, and the EPIC plan opens right away." |
| EPIC window over a waiting GOOD plan | the line above, then "This takes the place of your GOOD plan. Nothing was charged for it." (unchanged) |
| Your plan, above Move Up, GOOD plan not yet charged | "Move up to the EPIC plan and you pay today. It opens right away." |
| Note on the way back, EPIC plan | "You're on the EPIC plan." (every buyer's note; "Your EPIC plan is open. Your first payment is ..." is gone) |
| FAQ answer 6 | "In your free month, you pay for the EPIC plan the day you move up, and nothing is charged for the GOOD plan." |
| FAQ answer 8 | "Buy the GOOD plan during your free month and nothing is charged before your free month ends, unless you buy in its last two hours. Cancel before that first payment and you're never charged. Buy the EPIC plan and you pay that day, and it opens right away." |
| Terms, Early users (the draft for go-live) | "If you buy the GOOD plan during your free month, nothing is charged before your free month ends, unless you buy in its last two hours. Then you pay when you buy. If you cancel before that first payment, you're never charged. If you buy the EPIC plan during your free month, or move up to it, you pay when you buy, and the EPIC plan opens when your payment goes through. A GOOD plan that was waiting for its first payment ends then, and nothing is charged for it." |
| Founder's note, GOOD plan could not be ended | "A shaper bought the EPIC plan in their free month and paid for it. Their GOOD plan could not be ended. It will be charged on (when). End the GOOD plan in Stripe before then." |

The pricing page's cards and buttons ("Keep GOOD Plan", "Get EPIC Plan Now") did not change. 29-WORDS.md needed no change: none of its sentences is about the free month.

## How the money path holds

- **EPIC never opens unpaid (T-32-90).** The server sends Stripe no later payment day for the EPIC plan, so Stripe charges at the purchase. An EPIC plan with no bill, an open bill or an unread bill opens nothing and is stored as no plan, in every status.
- **Never both, never GOOD lost to an unpaid EPIC (T-32-91).** No press ends a plan. The read of Stripe ends the GOOD plan only when exactly two plans count (unfinished tries are not counted), the EPIC plan is `active`, and its bill is read back as `paid`. If Stripe refuses to end the GOOD plan, the message from Stripe is answered 500 so it comes again, and the founder gets the note above.
- **Never charged after reading "you pay nothing today" (T-32-92).** The words' version is the mark of their text. The server takes a yes only on its own offer's version.
- **The browser decides nothing.** The plan, the free month's end and the waiting GOOD plan are read from the server's record.

**One road to a double charge remains, as before this plan:** if Stripe keeps refusing to end the GOOD plan until the free month ends, the GOOD plan is charged too. The app retries on every message and the founder's note names the day. The go-live page's step 10 says to end it by hand before then.

## Deviations from Plan

**1. [Rule 2 - Missing safeguard] A refused EPIC card beside a waiting GOOD plan locked the shaper out**
- **Found during:** Task 1. A refused card leaves an unfinished plan at Stripe. The old check closed an unfinished try only when it was the account's only plan, so with a waiting GOOD plan beside it every later press was told "you already have a plan".
- **Fix:** the unfinished try is closed (its checkout expired) when the only other plan is the one waiting GOOD plan; a slow close reads the "wasn't finished" line.
- **Files:** lib/billing/checkout.ts, tests in lib/billing/epic-paid-when-bought.test.ts. **Commit:** 3663b360

**2. The walk sheet has six accounts and sitting one is about 25 minutes (plan: near 20)**
- C's EPIC plan is now paid, so "cancelled before the first payment is never charged" needed a GOOD plan of its own. A, D and E are each needed as they are for sitting two, so a sixth account, F, does it.
- C's step also backs out of Stripe's page once and has a card refused once (4000 0000 0000 0002), because real Stripe has never been seen doing either beside a waiting GOOD plan. **Founder's choice:** strike those two lines of step 5 to save about two minutes.

**3. Files beyond the plan's list**
- lib/entitlements/reader.ts (a first payment is ahead only for the GOOD plan), lib/contact/plan-notice.ts (the founder's note), the tests of every file touched, eight browser specs, and lib/billing/epic-paid-when-bought.test.ts (new, 163 tests).
- Listed in the plan and not changed: 29-WORDS.md (nothing to change), lib/billing/move-up.ts and plan-view.ts changed only a helper's name.

**4. The pretend shaper `early-waiting-epic` is now `early-paid-epic`** (the EPIC plan by the year, bought in the free month and paid for that day), in the stand-in, its tests and every spec. Two picture names in e2e/phase30-pictures.spec.ts follow.

**5. Commit order.** The Phase 30 words-page test named a removed sentence between the Task 1 and Task 2 commits, and the browser specs between Task 1 and Task 3. Everything is green at the last commit.

**6. Commit trailer.** common32.md asks for "Claude Opus 5.6"; this plan was built by Fable, so the trailer says "Claude Fable 5.2", as the session's own rule requires.

## Left for the founder's sitting (cannot be known from the code)

- What Stripe holds after a refused card, and after its page is backed out of, beside a waiting GOOD plan (step 5 of 30-WALK.md, and the agent's read-back after `walked one`).
- That Stripe marks the EPIC plan's bill `paid` on the read that follows the purchase. If the bill ever reads unpaid while the plan is `active`, the GOOD plan stays and the EPIC plan stays shut until a later message shows it paid: slow, never wrong.

## Checks

| Check | Exit | Result |
|---|---|---|
| New tests before the change (`epic-paid-when-bought.test.ts`) | 1 | 57 failed, 106 passed: failing for the right reason |
| `npx tsc --noEmit` | 0 | no errors |
| `npm run lint` | 0 | no errors; 3 warnings, all in files this plan did not touch |
| `npx vitest run` over the plan's list plus lib/contact and lib/early-user-server.test.ts, `--maxWorkers=2` | 1, then 0 | 6,471 of 6,472 passed. One test in lib/entitlements/early-users-plan.test.ts hit its 5-second limit while the Mac's load was near 300; run again alone, its file passed 216 of 216 |
| Browser, desktop: early-window, early-user, early-first-payment, your-plan-early | 0 | 44 passed, none skipped (run before 3 PM Pacific) |
| Browser, desktop: pricing-early, early-user-strip, early-free-month-ends, move-up, billing, your-plan, pricing, faq | 0 | 98 passed, 4 skipped |
| Browser, iphone: early-window, early-user, early-first-payment, your-plan-early, move-up | 0 | 53 passed, 7 skipped |
| Browser, android: the same five | 0 | 53 passed, 7 skipped |

**Rows that skip themselves from 3 PM Pacific on December 30 until 3 PM Pacific on December 31** (no free month ends on December 31 by the world clock): early-window w1b, w1e and picture p4, and pricing-early pe1b. The three early-window rows passed on desktop, because that run finished before 3 PM; they skipped on both phones. pe1b skipped on desktop and was not run on a phone. Run these four again after 3 PM Pacific on December 31.

The other skips are by design: early-first-payment's four rows run on desktop only, and faq f6, pricing p8 and p12 run on a phone only.

**Pictures**, desktop and phone width, in `/private/tmp/claude-501/s/331965065238/scratchpad/look-32-10/`: `epic-window-free-month-*`, `epic-window-over-waiting-good-*`, `pricing-free-month-*`. Two were looked at (the window over a waiting GOOD plan on the phone, the plain window on desktop): each line whole, nothing cut off.

The suite's own server could not start inside Playwright's two minutes on this Mac today, so the same server was started by hand on port 3294 with the suite's own stand-in settings, used for every run, and stopped at the end.

## Self-Check: PASSED

- Found: lib/billing/epic-paid-when-bought.test.ts, 30-WALK.md, 30-WORDS.md, 31-WORDS.md, the six pictures.
- Found commits: c2e08789 (failing tests), 3663b360 (the rule and the money path), c225b317 (the words), cc88c119 (the browser tests), 41b80e84 (the walk sheet and the go-live page).
- No file still names the removed sentences or the old pretend shaper.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.
