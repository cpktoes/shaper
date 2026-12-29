---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
fixed_at: 2026-12-29T03:19:36Z
review_path: .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-REVIEW.md
iteration: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 29: Code Review Fix Report

**Source review:** `29-REVIEW.md` (1 critical, 6 warnings, 9 notes)
**In scope, by the orchestrator's brief:** CR-01, WR-01 to WR-06, IN-03, IN-05, IN-09. All ten are fixed, one commit
each. The other six notes (IN-01, IN-02, IN-04, IN-06, IN-07, IN-08) were not in the brief and nothing was done for them.

Nothing here was run against a database, Stripe or a signed-in account. Two things are left for the orchestrator, said
under "What is left" at the end: one script to run against the development database, and the production-build specs.

## The checks, run once more after the last fix

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | clean |
| `npm run lint` | 0 errors. 3 warnings, all in two test files this work never touched |
| Unit tests: `lib/billing lib/contact lib/db lib/entitlements lib/account lib/auth lib/shop`, the two Clerk webhook files, `components/billing components/pricing components/account` | 90 files, 4,522 tests, all passed |
| `e2e/billing.spec.ts` on the desktop | 15 of 15 passed |
| `e2e/billing.spec.ts` on the iPhone profile | 15 of 15 passed |
| `e2e/billing.spec.ts` on the Android profile | 15 of 15 passed |

No test timed out and none was re-run. No check was skipped or narrowed.

**How far "red before, green after" goes.** Not every new test was run on the old code first. Two were seen failing
there: WR-03 (the checkout test read "locked" for a paying shaper until the fix) and WR-06 (the five names measured as
clean names on the old code). For the rest the old behaviour is argued from the code, not shown by a failing run.

## Fixed

### CR-01: the founder's refund note said a plan was ended when none was

**Commit:** `c78c6dc6`
**Files:** `lib/billing/end-plan.ts`, `lib/billing/webhook.ts`, `lib/billing/plan-change.ts`,
`lib/contact/plan-notice.ts`, and their tests

**What changed:** ending the plan a charge paid for now answers one of three things, and the founder's note says which:
the plan was ended; it had already ended; or no plan could be found for the charge. In the third case the note's
subject and first line say in capitals that NO PLAN WAS ENDED and to look at the customer in Stripe, and the server
logs the same as an error on every delivery that finds it. A dispute that finds no plan now sends a note too; before,
it sent none. A note that does not say which of the three it is reads as the cautious one.

**New words the founder reads** (for the words page, which the orchestrator updates):

| When | Subject ends | First line |
| --- | --- | --- |
| Refund, plan already ended | `refunded` | A charge was refunded in full on Shaper Assistant. The plan it paid for had already ended. |
| Refund, no plan found | `refunded, NO PLAN WAS ENDED` | A charge was refunded in full on Shaper Assistant. NO PLAN WAS ENDED. Look at this customer in Stripe and cancel any plan still running. |
| Dispute, plan already ended | `charge disputed` | A shaper's bank has disputed the charge for a plan. That plan had already ended. The dispute is in Stripe's dashboard. |
| Dispute, no plan found | `charge disputed, NO PLAN WAS ENDED` | A shaper's bank has disputed a charge on Shaper Assistant. NO PLAN WAS ENDED. Look at this customer in Stripe and cancel any plan still running. The dispute is in Stripe's dashboard. |

**Tests changed in the open:** two pinned tests said the old behaviour and were rewritten to say the new one (a refund
of no plan's bill now expects the NO PLAN note and the error log; a dispute of no plan's bill now expects a note). One
test in `end-plan.test.ts` was renamed and now expects "not found" for a plan Stripe no longer has.

**One thing to know:** the dispute note for "no plan found" is sent after the plan is read back from Stripe, so a
delivery that fails and is retried sends it once. Stripe delivering the very same answered message twice would send it
twice. That is a second email to the founder about a charge that needs his eyes anyway, and it was left so.

**Checked by:** 200 unit tests across the four files at the time of the commit, inside the 4,522 above.

### WR-01: a Preview deployment could close an account while its plan went on charging

**Commit:** `2207e8ce`
**Files:** `lib/billing/end-plan.ts`, `lib/billing/server-deps.ts`, `lib/billing/stripe-client.ts`,
`lib/account/account-data.ts` (comment only), and their tests

**What changed:** closing an account now stops, with the account left as it is, in two cases. On a Preview deployment
it never ends a plan, so it never closes an account that has a Stripe customer. And anywhere, when Stripe says it does
not know the customer while the account's record still holds a live plan, it stops instead of reading that as "nothing
to end".

**Differs from the review:** the review suggested handing no plan-ender at all on a Preview. The refusal is instead
inside the function that ends an account's plans, fed by one new fact (`previewDeployment`). The two routes that close
an account were not edited, and the test that pins Stripe's settings being read in one place still holds.

**Checked by:** new refusal tests in `end-plan.test.ts` and three new account-closing tests in `account-data.test.ts`.

### WR-02: a first payment left unfinished could lock Choose for about a day

**Commit:** `803a09a8`
**Files:** `lib/billing/checkout.ts`, `lib/billing/billing-copy.ts`, `app/actions/billing.ts`,
`components/billing/agreement-window.tsx`, `lib/billing/billing-stand-in.ts`, the pretend Stripe in
`lib/billing/__fixtures__/fake-billing.ts`, their tests, and `e2e/billing.spec.ts` (new test b3b)

**What changed:** when every plan a customer has is a first payment that was never finished, a press on Choose first
closes their open payment pages, which is what makes Stripe drop the unfinished plan, and reads again. If the plan is
gone, the purchase carries on. If Stripe is still closing it, the shaper is told so in new words and nothing is charged.
No plan is cancelled and no bill is voided by this. A paid plan beside an unfinished one is still "you have a plan".

**New words a shaper reads** (for the words page): "Your last payment wasn't finished, so you weren't charged. Stripe
is still closing it. Please try again in a few minutes."

**Tests changed in the open:** the row that said an unfinished payment counts as having a plan was taken out of one
table, with a comment, and ten tests of the new behaviour were added. The browser suite's stand-in for Stripe gained a
ninth choice, `unfinished`, so two tests that pin the list of choices now list nine.

**Checked by:** the unit tests above and b3b on all three devices.

### WR-03: with two plans on one account, an unpaid one could govern over the paid one

**Commit:** `85b72e50`
**Files:** `lib/billing/plan-state.ts`, `lib/billing/sync.ts`, `lib/db/billing-writes.ts` (comment only), and the tests
`plan-state.test.ts`, `sync.test.ts`, `checkout.test.ts`

**What changed:** the plan that governs is chosen by standing first: paid up, then a failed card still within its days,
then the other plans that still exist, then ended ones. Tier and age only decide between plans on one level. So a
shaper paying for the lower plan stays unlocked whatever else sits on the account.

The founder's "two plans on one account" note still goes out for two live plans. It no longer goes out for a paid plan
beside a first payment that was never finished: nobody was charged for that one and Stripe drops it within a day. The
count stored on the account's record follows the same rule. Selling is not loosened: an unfinished payment still stands
in the way of a second purchase (WR-02 deals with that case).

**Checked by:** new tests for each level of the order, for the count, and for the note being sent or not. The checkout
test for "a paid plan beside an unfinished one" was seen answering "locked" before this fix and "unlocked" after.

### IN-05: a stored tier was not tied to the plan it was stored for

**Commit:** `3e0c9b56`
**Files:** `lib/billing/plan-state.ts`, `lib/billing/plan-state.test.ts`

**What changed:** "a tier only goes up on a paid bill" compares Stripe's tier with the one on the account's record. The
stored tier now counts only when the plan being read is the very plan the record names. Another plan's tier is never
lent to a plan nobody has paid for.

**Tests changed in the open:** the three existing tests of the stored tier now also say which plan is being read,
because the function asks for it.

### WR-04: the stamp that keeps the freshest read of Stripe

**Commit:** `b62d6333`
**Files:** `lib/billing/sync.ts`, `lib/billing/sync.test.ts`

**What changed:** the account's record is now read first and the time is noted with nothing between it and the question
to Stripe. Before, the time was noted before the record was looked up, so a read that was slow to find its record
carried an older stamp than the answer it held. Every guard is as it was, and the stamp is still taken before Stripe is
asked, never after it answers.

**The second half is the orchestrator's:** the one-off script is written and waiting at
`/private/tmp/claude-501/s/331965065238/scratchpad/two-writers.ts`. It is not committed and it was not run. It was
type-checked against the repo's own types, and that is all that is known about it. See "What is left".

**Checked by:** three new tests: the order (record, clock, Stripe, write), a slow read keeping the fresher answer it
holds, and an account with no record never reading the clock or Stripe.

### WR-05: the charge-to-plan lookup had only ever met answers written to suit it

**Commit:** `250423e0`
**Files:** `lib/billing/__fixtures__/invoice-payment-answer.json` (new), `lib/billing/end-plan.test.ts`

**What changed:** Stripe's real sandbox answer, with its ids replaced by made-up ones, is kept as a file, byte for byte
as the orchestrator supplied it. The real lookup is run over it and finds the plan. The same answer with one thing
changed finds none: no bill listed, the bill not sent along, a one-off bill, a quote's bill, a bill naming no plan, a
deleted bill, and Stripe's older shape where the plan sat on the bill itself. A refund of that payment is then walked
through the real lookup to the plan being ended. No code changed.

**What this still does not prove:** the refund and dispute walk against Stripe's sandbox itself is the second sitting's,
as the review says.

### WR-06: a doubled letter beat the Shop's name check

**Commit:** `a25a1aaf`
**Files:** `lib/shop/blocked-words.ts`, `lib/shop/blocked-words.list.ts`, `lib/shop/blocked-words.test.ts`

**What changed:** as the review suggested, for the strongest words only. Every word of a name is squeezed and looked
through for the three words refused anywhere, and a word with any doubled letter is squeezed and tried against the
strongest words' own forms. The whole list is never matched this way. "Fuuck Stick", "Fucck Stick", "Shiit Stick",
"Asshoole" and "Cuunt" are refused now, with twenty more of the same trick. Bass, Grass, Assassin, Shirt, Cannon and
Kook's Class stay allowed, with nineteen more honest names holding doubled letters.

**An extra file, and why:** one honest name the tests already protected, Twatt (a village in Orkney), sits one doubled
letter from a strong word and would have been refused. It was added to the short list of honest forms in
`blocked-words.list.ts`, and the new rule lets a name on that list past. That list is the place to add another if the
Shop ever refuses an honest name for a doubled letter.

**Measured, with a throwaway test that was not committed:** over the Mac's dictionary and its list of proper names
(237,280 words) the new rule newly refuses two words: "bastaard" and "rappist". Three honest words outside that
dictionary would also be refused now and were not before: "Shiites", "Fagott" and "Jizan". None is a likely board name,
and each follows from the rule the review asked for.

### IN-03: localhost was accepted as a return site on the live site too

**Commit:** `ef3ddc7f`
**Files:** `lib/billing/return-path.ts`, `lib/billing/return-path.test.ts`

**What changed:** in a production build the only site Stripe may send a shaper back to is the live site. A dev server's
address is allowed only outside a production build. The file still imports nothing.

**One consequence:** paying cannot be tried on this machine against a production build (`next start`), because the
return address is refused there. The dev server and the browser suite are not production builds and are not affected.

### IN-09: what the production-build check of the stand-in proves

**Commit:** `07f65393`
**Files:** `e2e/prod/billing-stand-in.spec.ts`

**What changed:** two things, both in the one file.

- pbs3's comment now says that, with the go-live switch pinned off for that suite, it shows the live site as it is
  today and does not prove the build-time guard; pbs1, pbs2, pbs4 and a unit test prove that.
- Added by the orchestrator while this work was under way: the not-found check no longer asks for the tab's title. On a
  real production build pbs1, pbs2 and pbs4 failed on all three devices at that one line, while the 404 and the
  not-found heading held. In Next a page that calls notFound() keeps its own title; the sibling specs for `/test-rack`
  and `/test-your-data` never asked for it. The line is replaced by a comment saying so.

**Not run here:** these specs need a production build, which this work does not make. Lint and the type check pass on
the file.

## What is left

1. **Run the two-writers script, development database only (the orchestrator).** From the repo's folder, with the
   development database's address already in the process's settings:
   `npx --no-install tsx /private/tmp/claude-501/s/331965065238/scratchpad/two-writers.ts`.
   It makes one record with invented ids, fires two of the app's own plan writes at it at once, twenty rounds of three
   cases, prints what each round came to, ends with a PASS or FAIL line for "exactly one of two equal writes answers a
   change" and for "an older read never wins", and deletes its record even when it fails. It refuses to run when
   `VERCEL_ENV` is `production` or `preview`. It has never been run, so its first run is also its own first test: if it
   stops with an error before the rounds, that is the script, not the database rule. Its output belongs in this folder.
2. **Run the production-build specs again after the merge (the orchestrator),** for the changed
   `e2e/prod/billing-stand-in.spec.ts`.
3. **Add the new words to the words page (the orchestrator):** the four founder's-note lines under CR-01 and the
   shaper's sentence under WR-02. `29-WORDS.md` and its test were not touched here.
4. **The refund and dispute walk against Stripe's sandbox** stays with the second sitting.
5. **The six notes not in this brief** (IN-01, IN-02, IN-04, IN-06, IN-07, IN-08) are as the review left them.

## Read before starting, and not

The brief, `29-REVIEW.md` in full, and every source and test file named above were read. The phase's plan summaries,
its context and its sandbox notes listed in the brief were not read; the fixes were made from the review and the code.

---

_Fixed: 2026-12-29T03:19:36Z_
_Iteration: 1_

## The two-writers check, run by the orchestrator on the development database (2026-12-28)

Two full runs, twenty rounds of three cases each and the known order once: 61 of 61 right both times. Exactly one of two equal writes answered a change every time, and an older read never won, whichever landed first (18 times the newer landed first, 22 times the older did). A first try stopped after 15 right answers when a query failed, and the removal of its record was reported as failed too; the internet had been dropping that evening and the next run found no record left, so a lost connection is the likely cause, but the first script did not print the error's code, so this is not proven. The invented record was read back as gone.
