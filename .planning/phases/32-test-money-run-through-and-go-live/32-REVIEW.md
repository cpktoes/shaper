---
phase: 32-test-money-run-through-and-go-live
reviewed: 2026-12-30T23:45:00Z
depth: deep
files_reviewed: 21
files_reviewed_list:
  - lib/billing/checkout.ts
  - lib/billing/sync.ts
  - lib/billing/plan-state.ts
  - lib/billing/first-payment.ts
  - lib/billing/early-copy.ts
  - lib/billing/early-user-copy.ts
  - lib/billing/move-up.ts
  - lib/billing/plan-change.ts
  - lib/billing/plan-view.ts
  - lib/billing/return-path.ts
  - lib/billing/dev-forward.ts
  - lib/billing/stripe-catalog.ts
  - lib/billing/catalog-key-file.ts
  - lib/billing/billing-stand-in.ts
  - lib/entitlements/reader.ts
  - lib/contact/plan-notice.ts
  - lib/db/account-deletion.ts
  - lib/clerk-webhook.ts
  - components/billing/agreement-window.tsx
  - components/billing/plan-return.tsx
  - scripts/stripe-catalog.ts
  - scripts/stripe-dev.ts
findings:
  critical: 0
  warning: 1
  info: 3
  total: 4
status: issues_found
---

# Phase 32: Payment review

**Reviewed:** 2026-12-30, the diff 58dc551e..839fd8e6 over the payment files, tests left out at first
**Read beside it, unchanged:** lib/billing/stripe-client.ts, end-plan.ts, webhook.ts, server-deps.ts, app/actions/billing.ts (refreshMyPlan), app/actions/account.ts (deleteMyAccount)
**Run:** `npx vitest run` on epic-paid-when-bought, sync, checkout and return-path tests, one worker: 657 of 657 passed. No request to Stripe, no server, no build, no env file read.

## Summary

No road was found by which a shaper is charged twice by the app's own doing, charged after agreeing to "you pay nothing today", given EPIC without a paid bill, or loses a GOOD plan to an EPIC plan that was not paid. **The sitting can go ahead as the code stands.** One warning is about a sentence, not money. Three notes follow, and a list of what only the sitting can show.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: After paying for EPIC over a waiting GOOD plan, the note can say "You pay nothing until then"

**File:** `app/actions/billing.ts:675-677`, `components/billing/plan-return.tsx:80-83`
**The road:** A shaper with a GOOD plan waiting for its first payment pays for EPIC and comes back from Stripe. The page asks the server for the plan up to five times and stops at the first answer that is a plan. If that first read of Stripe still lists the EPIC plan as unfinished (`incomplete`), the GOOD plan governs, the answer is "GOOD, first payment on (day)", and the note reads "Your GOOD plan starts (day). You pay nothing until then." They have just paid $7.50 or $60. The EPIC plan still opens a moment later by Stripe's message and the GOOD plan is still ended, so the money and the plan are right; only the sentence is wrong. The same sentence comes back if the account has used up its reads of Stripe for the hour and the stored copy answers (`storedPlan`).
**How likely:** Low. Stripe sends the browser back only after the payment has gone through, and by then its list should say `active` with a paid bill. Whether it always does can only be seen in the sitting (C's step 5 on the walk sheet: read the note).
**Fix:** In `refreshMyPlan`, when the read of Stripe holds a plan above the standing's tier that is unfinished or has no paid bill, answer `try-again` in place of the lower plan. The page then asks again, and at worst ends on "still checking", never on a sentence about paying nothing. `syncFromStripe` already has the list; one more field on its answer carries it.

## Info

### IN-01: Paying on two Stripe pages leaves three plans, and then no read ends the GOOD plan

**File:** `lib/billing/checkout.ts:548-613`, `lib/billing/sync.ts:239`
**The road:** Two tabs, both pressing for EPIC over a waiting GOOD plan. Pressed one after the other this is safe: the second press closes the first page, and a page at the bank's check is cancelled with it (seen in 29-SANDBOX: "checkout expired ... nothing was charged"). The one gap is as old as Phase 29: tab 1's payment goes through in the second or two between tab 2's look at the plans (line 548) and tab 2's new page being made, and the shaper then pays again on tab 2's page. That is two paid EPIC plans. New with this phase: with three plans the read ends nothing (line 239), so the GOOD plan is charged as well at the free month's end. The founder gets the two-plans note, but it does not name that day.
**Fix:** Not needed for the sitting. Later: after the new page is made, list the plans once more and close the new page if a plan above the waiting one is now there; and let the GOOD plan give way whenever every other counted plan is a paid EPIC plan, not only when there is exactly one.

### IN-02: The live catalogue run trusts the id that was typed, so the name on screen is the last check

**File:** `scripts/stripe-catalog.ts:520-526`
**The road:** A live run needs `--account`, and stops before any write when the key belongs to another account. It never replaces a live price (a difference stops the run with nothing changed), never prints the key, takes it only from the one-line file outside the project, and says "is deleted" only after the file is gone. One road is left to a person: if the key AND the id are both copied from the wrong live dashboard (another business's Stripe), the two agree and the run writes there. The account's name is printed first, but nothing waits for it to be read.
**Fix:** Keep the look (`--check`) as a separate step on the go-live page and have him read the name aloud before the run. After the look, the live id could be typed into the code as the only one a live run accepts. Also worth one line on the page: the key is still on the clipboard after the file is deleted; copy something else.

### IN-03: `localSittingOpen` stays shut on Vercel as long as Vercel says where it is

**File:** `lib/billing/return-path.ts:79-81, 101`
**The answer to the question asked:** No, not on the live site and not on a Preview. It opens only when `SHAPER_LOCAL_SITTING` is exactly `1` AND `VERCEL_ENV` is missing, empty or `development`. Vercel sets `VERCEL_ENV` to `production` or `preview` on every deployment while the project's "expose system environment variables" box is ticked, and the live key rule (`keyPlace`, stripe-client.ts:51) already depends on that same word: with it missing, no live payment could start at all. Both settings are read while the server runs, not written in by the build. If it ever did open, all it allows is a way back to `http://localhost` for a request that itself claims to come from localhost, which no browser on the site sends. Nothing to change.

## What was walked and held

- **EPIC never opens unpaid.** The server sends Stripe no later payment day for EPIC (`first-payment.ts:66`, `checkout.ts:368`), and a tier only goes up on a bill read as `paid` (`plan-state.ts:387`). An EPIC plan that is unfinished, refused, open or unread stores nothing above what was held.
- **GOOD is ended only after EPIC is paid.** Exactly two finished plans, EPIC `active` with a bill read as `paid`, GOOD still before its first payment with nothing paid (`sync.ts:237-249`). A refused card, a page backed out of, a bank's check half done each leave GOOD as it was.
- **The unfinished try that is closed.** Closed only by closing its Stripe page, never by cancelling the plan; the plans are then read again, and anything but "gone" ends the press ("unfinished" or "you have a plan"). A try that was paid that second shows as a paid plan on the second read and nothing new is made.
- **Late, doubled or out-of-order messages.** Every message leads to a fresh read of Stripe, stored only if newer. Ending the GOOD plan twice is harmless and is judged by the list, not by the request.
- **Refund or dispute of the EPIC bill in the free month.** That EPIC plan is ended at once; the shaper is back on the free month, the GOOD plan that gave way stays gone and is never charged.
- **Cancel.** A paid EPIC plan runs to the end of what was paid. The "you won't be charged" line can now only be said of a GOOD plan.
- **The free month ending in the middle, and the last two hours.** A window opened earlier is answered with the words for the moment of the press, unticked. Inside the last two hours EPIC is not sold over a waiting GOOD plan. An EPIC page made just before can be paid for at most 31 minutes, which leaves about 89 minutes for a read to end the GOOD plan. The one known road to both being charged is the one 32-10-SUMMARY already names (Stripe refusing to end the GOOD plan until its payment day), with the founder's note and the 500 retry.
- **Renewals.** The 14 days for a failed card, a yearly plan, a buyer who is not an early user and a move up from a paid GOOD plan run through code this phase did not change: the new paid-bill test (`hasPaidBill`) is asked in one place only, the giving-way rule.
- **The words.** GOOD in the free month: "You pay nothing today" and Stripe is sent the free month's end. EPIC in the free month: "You pay today, and the EPIC plan opens right away" and Stripe is sent no later day. Over a waiting GOOD plan, one sentence more, and the server sells on it only when Stripe's own list agrees. The version is the mark of the text itself, so no old yes is ever taken.
- **Account deletion.** Both new tables are in the one all-or-nothing delete. Plans are ended first: a waiting GOOD plan is cancelled and never charged, a paid EPIC plan is cancelled at once with no refund, open Stripe pages are closed.

## Only the sitting can show

1. Whether Stripe makes a $0 bill marked `paid` for a waiting GOOD plan (walk sheet question 1). If it does, EPIC is never sold over that plan ("you already have a plan"); nothing is charged wrongly, but stop as the sheet says.
2. What Stripe holds after a refused card and after its page is backed out of, beside a waiting GOOD plan, and that the next press opens a new page.
3. That the EPIC bill reads `paid` on the first read after coming back (WR-01's note is the thing to look at).
4. That closing a page at the bank's check charges nothing when a GOOD plan waits beside it (seen once in Phase 29 without one).
5. Sitting two: for about an hour after the free month ends, the GOOD plan's first bill is a draft. In that hour Your plan offers the usual move up (pay the difference today, the GOOD bill follows within the hour). Not changed by this phase; watch the two amounts add up to the EPIC half price.
6. Before the sitting: a new build for `--built` (any older one refuses payments), and migration 0025 on the development copy, or the Delete Account step ends the plan and then fails to delete.

---

_Reviewed: 2026-12-30T23:45:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
