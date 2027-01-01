---
phase: 32-test-money-run-through-and-go-live
reviewed: 2027-01-01T10:06:26Z
depth: deep
files_reviewed: 12
files_reviewed_list:
  - lib/billing/sync.ts
  - lib/billing/checkout.ts
  - lib/billing/webhook.ts
  - lib/billing/plan-change.ts
  - lib/contact/plan-notice.ts
  - app/actions/billing.ts
  - app/api/webhooks/stripe/route.ts
  - components/billing/ask-for-plan.ts
  - components/billing/plan-return.tsx
  - components/pricing/plan-button.tsx
  - components/pricing/pricing-card.tsx
  - lib/pricing/pricing-copy.ts
findings:
  critical: 0
  warning: 0
  info: 2
  total: 2
status: issues_found
---

# Phase 32: the last payment review before charging starts

**Reviewed:** 2027-01-01, the diff 839fd8e6..HEAD over `lib/billing`, `app/actions/billing.ts`, `app/api`, `lib/contact` and `components/billing`: seven commits (f78c4512, 1a6df0a5, e7255dd5, ce131389, 3826e623, 610dd7db, f792cb35).
**Read beside it, unchanged:** `lib/billing/stripe-client.ts`, `plan-state.ts`, `end-plan.ts`, `server-deps.ts`, `move-up.ts` (where it sends the browser back), `plan-view.ts`, `billing-copy.ts`, `early-user-copy.ts`, `lib/entitlements/reader.ts`, `lib/db/billing-writes.ts`, and for the last commit `components/pricing/plan-button.tsx`, `pricing-card.tsx`, `lib/pricing/pricing-copy.ts`, `pricing-model.ts`.
**Run:** `npx vitest run lib/billing components/billing`, two workers: 35 files, 3,793 of 3,793 passed. Nothing was asked of Stripe, Neon, Clerk or Vercel. No build, no browser test, no settings file read.

## Summary

Nothing critical and nothing to fix before Monday. The seven commits add no request that charges, cancels or changes a plan: two of them make a read or a press stop where it used to write, one sends the founder a note, two change which sentence is shown, one asks the server three more times, and one changes the words on a button. Two notes follow. Neither is about money on a live account as it stands today.

**Was the longer asking (610dd7db) in the app that was walked?** Yes. 610dd7db is an ancestor of 6e8b929b, and so are the five before it. Only f792cb35 (the price on the Keep GOOD Plan button) came after the walked build. Between the walked build and now, the five payment folders differ by one test file.

## The four answers

### 1. Can anyone be charged twice, early, or a wrong amount because of these changes? No.

- No commit adds a request that makes a payment page, a plan or a customer, or changes a payment's day or a price. The one place a customer is made is as it was, and it now makes fewer: `lib/billing/checkout.ts:489-494` refuses before the swap at `:497-498`, and before any plan is listed, any yes is stored or any page is made (`:548` onward).
- The read's new refusal (`lib/billing/sync.ts:299-302`) comes before the one place a read ends a plan (`:310-335`) and before the write (`:351`), and only when Stripe's list is empty, so there is nothing for it to leave half done.
- Asking three more times (`components/billing/plan-return.tsx:235-247`) runs the same read, which can end a GOOD plan that gives way to a paid EPIC plan. That is the rule as reviewed at 839fd8e6, and ending it twice is harmless.
- The new button words sell nothing new: the press is the same `requestAgreement(tier, interval, "agree")` (`components/pricing/plan-button.tsx:222`), and the server still picks the price.
- The two tabs both paying for EPIC (IN-01) is untouched by these commits.

### 2. Can anyone get a paid plan without paying, or can a paying shaper lose theirs? No, with one case to rule out by a count before the switch.

- **A key of the wrong kind or of another Stripe account.** Stripe answers "no such customer", which `lib/billing/stripe-client.ts:124-133` turns into an empty list. Over a record whose plan is live (any of the five statuses, a failed card among them) the read now asks Stripe whether it knows the customer and stops when it doesn't (`lib/billing/sync.ts:299-302`): nothing written, nobody told, no plan ended. A press on Choose stops the same way (`lib/billing/checkout.ts:489-494`) and is answered "try again" (`app/actions/billing.ts:659-662`). Stripe's own message is answered 500 and comes again (`lib/billing/webhook.ts:416-423`). Your plan and the way back from paying both swallow the refusal and keep the stored plan (`app/actions/billing.ts:691-694`, `:753-765`).
- **A slow or erroring Stripe.** Only Stripe's own "does not exist" is read as missing (`lib/billing/stripe-client.ts:64-66`). A timeout, a refused key, a rate limit or a 500 is thrown from the list (`:131`) and from the question about the customer (`:141`), so the read and the press both stop with nothing written. Neither can end as "no plan" or as a new customer.
- **The swap that is still allowed.** A record with no live plan (never bought, ended, or ended unpaid with no tier stored) still gets a new customer when Stripe doesn't know the old one (`lib/billing/checkout.ts:495-498`). There is no plan on such a record to lose, and a payment that later arrives from the old customer now reaches the founder (`lib/billing/webhook.ts:382-396`).
- **A payment from a customer nobody here knows** unlocks nothing and writes nothing. It reads Stripe once, and sends one note with the customer's id and no name or email (`lib/billing/sync.ts:402-404`, `lib/contact/plan-notice.ts:314-342`).
- **A live key meeting a record from test money.** With no live plan on the record, the first press swaps the customer for a real one and nothing else happens. With a live plan on the record, the two refusals above keep that test-money plan in force until its stored paid time runs out (`lib/entitlements/reader.ts:192-210`), and the account cannot buy. Before these commits the first read would have emptied it. The live site has never held a key it may use and a Preview runs with plans off (`lib/entitlements/reader.ts:449`), so no such record should exist there. See IN-01 for the one count that proves it.
- **Known and written down already** (32-02-SUMMARY, 32-GO-LIVE): a customer deleted by hand at Stripe over a live plan is refused the same way, the plan runs out at its paid-for time, and that shaper can't buy again until the record is put right by hand. The rule on the go-live page covers it: cancel the plan, never delete the customer.

### 3. Can the page that keeps asking after payment loop forever, hammer the server, or show something untrue? No loop and no hammering. One sentence outlives what it says.

- **It ends.** Each round is a fixed list of waits walked once (`components/billing/ask-for-plan.ts:33-48`): five tries a second apart (`plan-return.tsx:65-69`), then three more at 10, 30 and 70 seconds (`ask-for-plan.ts:12`). The later round starts once, when the first ends on "not yet" (`plan-return.tsx:226-229`), and switches itself off when it ends (`:240`). The mark is read once per page load (`:190-198`) and cleared when the first round ends (`:222`), so nothing can start a second first round.
- **It stops when the app is left.** Both rounds are dropped with their timer taken back when the part goes away (`ask-for-plan.ts:20-31`, `plan-return.tsx:231`, `:246`).
- **It cannot hammer.** Eight reads for one return. A walk to another page during the first four seconds starts the five again, which needs the shaper to keep moving. Past 30 reads in ten minutes for one account on one server copy, Stripe is not asked at all (`app/actions/billing.ts:267-269`, `:682`). Other tabs are told to redraw and never ask Stripe themselves (`plan-return.tsx:125-139`).
- **What it says.** After paying for EPIC over a waiting GOOD plan it can no longer say "You pay nothing until then": a fresh read answers "try again" while Stripe lists the EPIC plan as unfinished (`lib/billing/sync.ts:264-267`, `:387`; `app/actions/billing.ts:689`), and so does the stored copy past the read limit (`app/actions/billing.ts:345`). A note that was closed stays closed (`plan-return.tsx:244`). Signed out or payment not open: the note is taken away (`:241`).
- **The one thing left** is IN-02: after the eighth try the "still checking" sentence stays up though nothing is asking any more.

### 4. Do the words a shaper sees agree with what is charged? Yes.

- **The note after paying.** GOOD bought in the free month: "Your GOOD plan starts (day). You pay nothing until then." (`lib/billing/early-user-copy.ts:75`, `:189-193`), shown only for the lower plan with its first payment still ahead. The sittings showed nothing taken before that day. EPIC: "You're on the EPIC plan." (`lib/billing/billing-copy.ts:356`), and never the GOOD sentence (answer 3).
- **The button** (f792cb35, not in the walked build). "Keep GOOD Plan for $3 a Month" or "for $24 a Year" (`lib/pricing/pricing-copy.ts:115`). The figure is the one already on that card for the period picked (`components/pricing/pricing-card.tsx:198`), and the press sends that same period (`components/pricing/plan-button.tsx:222`). Those are the figures the sittings saw charged for GOOD at the early user's price: $3.00 and $24.00. The button names no day and no payment; the window it opens says nothing is paid today and when the first payment is.
- **Tax.** The button's figure is before tax, as the card's is. The pricing page says tax is added at checkout (`lib/pricing/pricing-copy.ts:37`) and every window says "plus tax where it applies" (`lib/billing/billing-copy.ts:148-150`). From today Stripe adds California's by itself, as the second sitting saw.
- **The founder's new note** says a payment was taken and nothing was unlocked. Both are true of the one case that sends it: a paid bill, a live plan at Stripe, and no account holding the customer.

## Narrative Findings (AI reviewer)

## Info

### IN-01: Test money and real money don't mix on one record any more, in either direction

**File:** `lib/billing/sync.ts:299-302`, `lib/billing/checkout.ts:489-494`
**How to reach it:**
1. *On the live site.* A record there holds a customer made with test money and a plan in a live status. From the switch-on, the real key is told "no such customer" for it. The read refuses to empty it and the press refuses to replace it, so that account keeps the test-money plan until its stored paid time and three days more (a year for a plan by the year), and every press on Choose says "try again". Before these commits the first read emptied such a record. No road in the code puts one there: the live site has had no key it may use, and a Preview runs with plans off. It can only be there if the production data was ever written by a machine holding the test key.
2. *On the practice copy, after launch.* "Reset from parent" copies paying shapers' records, with their real customers, into the practice copy. The test key is told "no such customer" for each. Those accounts then can't be used for practice payments and print the refused-read line. Nothing is lost and nothing real is touched. The same happens to the practice accounts that hold live plans now if the sandbox's test data is ever deleted.

**Fix:** No code change. Before the switch on Monday, one read-only count on production, typed by the founder: how many rows of `account_entitlements` have a `stripe_customer_id`. It should be none. Any that are there are cleared by hand before the key goes in. For practice after launch, use accounts made fresh on the practice copy. After launch, if wanted: let the refusal lapse once the stored paid time has run out, so a record can never stay shut for good.

### IN-02: After the last try, the note still says "We're still checking with Stripe"

**File:** `components/billing/plan-return.tsx:238-245`, `lib/billing/billing-copy.ts:361`
**How to reach it:** The shaper pays and comes back, and none of the eight reads finds the plan in the first 74 seconds: Stripe's own requests failing or slow for that long, or the account's 30 reads used up while Stripe's message is late. The same for a signed-in shaper with no plan who opens an address that carries the mark. When the later round ends on "not yet" the page reads itself once (`:243`) and the asking stops, but the note is left as it was (`:244` changes it only for a plan). It goes on saying "We're still checking with Stripe. Your plan will show as soon as it's through." From then on the plan shows only when the tab is left and come back to, or the page is loaded again. The money and the plan are right on the server throughout. This is what 610dd7db narrowed from 4 seconds to 74; it is not new.
**Fix:** After launch. When the later round ends with no plan, either take the note away or change it to a sentence that is true then (that the plan will show on the next visit to the page), with the founder's words.

## What was walked and held

- **The refusal is asked only when it can matter.** One extra question to Stripe, and only when the list is empty over a live record. A first purchase, a renewal and a move up make the same requests as at 839fd8e6.
- **A record with no live plan reads as before.** Never bought, ended, or ended unpaid with no tier: an unknown customer still reads as no plan and still gets a new customer at the next press.
- **The note about an unknown customer** is sent only for a paid bill, only when Stripe lists a live plan for that customer, and only after the signature and the kind of key were checked (`lib/billing/webhook.ts:221-225`). If Stripe can't be asked, 500. A message about an account that was deleted finds no live plan and sends nothing, as the second sitting saw.
- **Nothing logged or thrown carries an id.** Both refusals are one fixed line and one fixed sentence.
- **The tests that changed** were changed to the new rule, not loosened: the old test that a live record's customer is swapped is now a test that it is refused.
- **The Terms' day**, without which nothing is sold, still reads from the same file packed beside every route. The change to that setting after the walked build only added the privacy file.

---

_Reviewed: 2027-01-01T10:06:26Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
