---
phase: 24-stripe-confirmed-and-set-up-in-test-mode
plan: 06
subsystem: payments
tags: [stripe, sandbox, managed-payments, customer-portal, founders-price, proration, closing-checks]
status: complete

requires:
  - phase: 24-03
    provides: scripts/stripe-test-checkout.ts (portal, subscription, events) and the founders' rule in lib/billing/founders-guard.ts
  - phase: 24-05
    provides: a founding shaper (cus_Vqzdc0LCjl153C) and a normal buyer (cus_VqzjSE8IpkxGys) paying in the sandbox on Managed Payments
provides:
  - 24-STRIPE-ANSWERS.md finished: the portal run, Stripe's read-back, what was charged, the complete founding shapers' recipe, the open items with who closes each, and the closing checks
  - the status of SC1 to SC4, each with its reason
  - the money finding for Phases 29 and 30 (how a move up is charged)
affects: [phase-29, phase-30, phase-31, phase-32, the 2027-01-01 California re-run]

actuals:
  tokens: 14500
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A status on the page follows what was seen: each of the four proofs is marked proven from the founder's list or Stripe's read-back, never from what was expected"
    - "What the buyer's screen said and what Stripe recorded are written side by side, and where they disagree the disagreement is the finding"

key-files:
  created:
    - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-06-SUMMARY.md
  modified:
    - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md

key-decisions:
  - "SC3 is recorded as met: the three proofs the plan ties it to all read proven (the founders' setup listed no normal price, every price the plan was on or is scheduled for is a founders' price, the normal setup listed no founders' price)"
  - "SC1 is recorded as met: Stripe's twelve written replies are on the page word for word and question 1 is answered yes"
  - "The portal is no guard by itself: opened with the wrong setup it offers the other set's prices, so the server's choice of setup (portalSetForLookupKey) is the only guard, and that is written into the recipe"
  - "How a move up is charged is carried to Phases 29 and 30 as an open item with the facts, and not fixed here: nothing was charged on the day of any change, though two screens said an amount was due that day"
  - "No discount test was added; it stays on its to-do"

requirements-completed: []

coverage:
  - id: D1
    description: "A founding shaper's portal, opened with the founders' setup, listed only the four founders' prices, and a normal buyer's, opened with the normal setup, only the four normal prices (SC3, D-09)"
    verification:
      - kind: manual_procedural
        ref: "the founder's own reading of links 2 and 3 on 2026-12-21, recorded under #### What each link listed"
        status: pass
  - id: D2
    description: "The founding shaper changed tier and billing period three times and Stripe's record shows a founders' price every time (SC3, D-09)"
    verification:
      - kind: other
        ref: "subscription cus_Vqzdc0LCjl153C through vercel env run, exit 0: founders_high_year now, founders_low_year scheduled, every price is a founders' price: yes; events --minutes 120, exit 0"
        status: pass
  - id: D3
    description: "The page records what the portal does when it is opened with the wrong setup on purpose, for both buyers (D-19)"
    verification:
      - kind: manual_procedural
        ref: "the founder's reading of links 1 and 4; What this proves: entry 4"
        status: pass
  - id: D4
    description: "The page records what Link's own page offers, or that it could not be reached (D-19)"
    verification:
      - kind: manual_procedural
        ref: "What Link's own page offers: could not be reached (Link did not know the test buyer's email)"
        status: pass
  - id: D5
    description: "The founding shapers' recipe is complete: the steps, what the run showed for each, the two functions, the fallback, and what Phase 30 must still decide"
    verification:
      - kind: other
        ref: "24-STRIPE-ANSWERS.md section 9, ending with ### What Phase 30 must still decide; the plan's own grep check, exit 0"
        status: pass
  - id: D6
    description: "Stripe's replies are on the page word for word and SC1 is marked met only because they are (D-05, D-21)"
    verification:
      - kind: other
        ref: "24-STRIPE-ANSWERS.md section 2 (filed by plan 24-04; nothing new to paste); grep -c awaiting prints 0"
        status: pass
  - id: D7
    description: "The Stripe key is in Development only and no commit of the phase touched the live site's code (SC4)"
    verification:
      - kind: other
        ref: "three names-only listings, each exit 0; git log b628be4b..HEAD over app components public proxy.ts next.config.ts printed nothing"
        status: pass
  - id: D8
    description: "The page stands alone: SC1 to SC4 each have a status and a reason, and no open slot is left"
    verification:
      - kind: other
        ref: "grep -c 'fills this' prints 0; ## Where things stand has four rows; section 11 names who closes each item"
        status: pass
  - id: D9
    description: "What Link offers a buyer who has a Link account"
    verification:
      - kind: manual_procedural
        ref: "open item in section 11, for Phase 30"
        status: unknown

duration: about 40min of agent work in three sittings (the founder's own time at the portal not counted)
completed: 2026-12-21
---

# Phase 24 Plan 06: The founders' price through three changes of plan, and the answers page closed Summary

**In Stripe's test area a founding shaper moved from the Low tier monthly to the High tier monthly, to the High tier yearly, and down to the Low tier yearly, and stayed on the founders' half prices every time. The answers page is finished. One money finding goes to the checkout phase: nothing was charged on the day of any change.**

Nothing on the live site changed, and no real money or real person is involved.

## SC1 to SC4, one line each

- **SC1, Stripe's written answer: Met (2026-12-21).** All twelve replies are on the page word for word, and question 1 is answered: yes, eligible, and the account already reads "Ready to use". What Stripe could not confirm is listed as open items.
- **SC2, the prices and the test checkouts: Met, except California's real rate.** Unchanged from plan 24-05. The California half stays open until the checkout is repeated on or after 2027-01-01.
- **SC3, the founding shapers' offer tried and the recipe written: Met (2026-12-21), with one money finding carried forward.** All three proofs the plan ties it to read proven.
- **SC4, the test key in Development only and the live site untouched: Met (2026-12-21).** Checked again at the close.

## What the portal showed

The founder opened four links himself. No agent opened one.

| Link | Who, and which set of prices | What it listed |
| --- | --- | --- |
| 1 | the founding shaper, the normal set (wrong on purpose) | Current plan $3.00 a month, and beside it $6, $48, $15 and $120 |
| 2 | the founding shaper, the founders' set | only $3, $7.50, $24 and $60 |
| 3 | the normal buyer, the normal set | only $6, $48, $15 and $120 |
| 4 | the normal buyer, the founders' set (wrong on purpose) | Current plan $6.00 a month, and beside it $24, $7.50 and $60, with a second monthly price he read as $6 |

The first set of links (5:37 PM) was replaced by a second (5:46 PM) when he asked for fresh ones.

## What the portal did with the wrong setup

It shows the price the plan is really on as the current plan, and offers the setup's own prices beside it. That is why the Low tier card had two "Monthly" choices on links 1 and 4. So a founding shaper opened with the normal setup is offered normal prices, and a normal buyer opened with the founders' setup is offered founders' prices. Whether Stripe would complete such a move was not tried, since both links were look-only.

This answers what Stripe's reply 6 could not say. It also means the portal is no guard: the server's choice of setup, by `portalSetForLookupKey` from the price the plan is on, is the only one. That is written into the recipe and is an open item for Phase 29 to test.

## The three changes, and Stripe's read-back

Stripe let all three happen. Read back with exit 0:

- The founding shaper's plan is on `founders_high_year` now, with a move to `founders_low_year` waiting for Dec 21, 2027, and `every price is a founders' price: yes`.
- The events show the plan moving from `founders_low_month` to `founders_high_month`, then to `founders_high_year`, then a schedule being made.
- The normal buyer's plan is still on `low_month`, nothing waiting, nothing sent.

**A change at the end of the period is honoured under Managed Payments.** That was unknown before the run; the third change settled it.

**The fallback link was not needed.** The portal's own page made every move.

## The money read-back, in plain figures

| | What the screen said was due that day | What Stripe charged that day |
| --- | --- | --- |
| The checkout, 5:30 PM | $3.00 | $3.00 |
| Change 1, to High monthly | nothing | nothing; $4.50 set aside |
| Change 2, to High yearly | $127.09, "Confirm and pay" | nothing; $52.50 more set aside |
| Change 3, down to Low yearly | $48.88, "Confirm and pay" | nothing; the move waits in a schedule |

- **Total charged to the card: $3.00, once.** One bill, one charge, read twice seven minutes apart with the same answer.
- **Neither $127.09 nor $48.88 was charged.**
- **$57.00 is set aside for the next bill, which is Dec 21, 2027.** With the $3.00 paid that makes $60.00, the founders' yearly price. So the founding shaper does not pay twice for the year in what Stripe recorded: the $60.00 "Proration for High tier" is this year's, and the separate $24.00 on the same bill is the year after. That bill is $81.00 before tax, $87.98 with it.
- **What is wrong is when, and what the buyer was told.** A year of the High tier has been had for $3.00, with the rest collected a year late. Two screens promised a payment that was not taken. And those two figures look like the year counted twice: $127.09 is $117.00 plus 8.625%, and $117.00 is the $57.00 plus one more $60.00. That arithmetic is mine and fits to the cent; Stripe's screens did not break the amounts down.
- **The setting:** both portal setups use `create_prorations` (`lib/billing/portal-configs.ts`), with a move down or to a shorter period waiting for the period's end. Why Stripe did not bill the move to yearly on the day is not known. Nothing was changed to find out.

The test tool has no command that lists bills, so this one reading used a small throwaway listing run the same way as the tool: test key only, read only, never committed, deleted afterwards.

## An early sign of California's tax

The portal's screens estimated "Sales Tax (8.625%)" on the founding shaper's coming bills, against the San Francisco address. No bill carrying tax has been made, and the two "Amount due today" figures fit 8.625% too, on a day when a real checkout was charged none. So it is a sign and no more. The January to-do is unchanged and not marked done.

## Stripe's replies

Already filed, all twelve, by plan 24-04. Nothing new was pasted, so the "awaited" to-do the plan allows for was not written. This plan added: one dated line under section 4 saying which way reply 1 points, with nothing chosen; the three places where a reply differs from Stripe's public page (the 6-month reminder for Australia and the UK, which sandbox to use, and the default for tax on top or inside); and every question Stripe left unanswered, in section 11.

## Open items, and who closes each

Found by this run:

- **How a move up is charged.** Phase 29, with Phase 30, before any real buyer can change plan.
- **The portal offers the wrong prices with the wrong setup.** Phase 29: a test of its own for the server's choice.
- **The second monthly price on link 4** (read as $6, expected $3). Whoever next opens a sandbox portal.
- **Link's own page was not seen.** Phase 30, with a test buyer who has a Link account.
- **A fourth change while one is waiting.** Phase 30.

Carried:

- **California's second run:** the founder and an agent, on or after 2027-01-01.
- **The 14-day consent not shown at checkout:** the founder asks Stripe again; Phase 29 builds on the answer.
- **The tax code, one product or two, and tax on top or inside:** the founder with an accountant, before the first live price.
- **Dollars shown to UK and German buyers:** one question to Stripe or one test from abroad, before go-live.
- **The business tick box, and our reference on the plan itself:** Phase 29.
- **The hand-made live product:** its to-do, at go-live.
- **The 60-day window on the founders' High prices:** Phase 30.
- **Discount codes:** their own to-do. Not tried here, on purpose.
- **What Stripe left unanswered** (fees on the tax and on refunds, the full country list, a cancellation email, a test clock): listed one by one in section 11.

## The seven closing checks

All on 2026-12-21, between 6:01 and 6:11 PM Pacific.

| # | Check | Exit | Result |
| --- | --- | --- | --- |
| 1 | The sandbox's catalogue still matches | 0 | 2 products, 8 prices, 2 portal setups as expected |
| 2 | The key's whereabouts, names only | 0, three times | `STRIPE_SECRET_KEY` under Development only; no Stripe name under Preview or Production |
| 3 | `git log b628be4b..HEAD` over the live site's code | 0 | printed nothing |
| 4 | `npx tsc --noEmit -p tsconfig.json` | 0 | printed nothing |
| 5 | `npm run lint` | 0 | 0 errors, 3 warnings in older `lib/shop/` test files |
| 6 | `npx vitest run lib/billing` | 0 | 5 files, 548 tests passed |
| 7 | `npm test` | 0 | 351 files, 17,533 passed, 2 skipped, 547 seconds |

No browser test was run: nothing a browser can reach changed.

## Task Commits

1. **Task 1: read both plans back and make the four portal links** - `1011e406` (docs)
2. **Task 2: the founder at the portal** - his own work; no agent opened a link, changed a plan or signed in to Link
3. **Task 3: read the changes back, finish the recipe and run the closing checks** - `20a04863` (docs)

Both commits touch `24-STRIPE-ANSWERS.md` alone.

## Deviations from Plan

**1. [Record] A read-only listing outside the test tool**
- **Found during:** Task 3, on the orchestrator's instruction to read the bills back
- **What was done:** The tool's `subscription` and `events` commands do not list bills, pending items or charges. A throwaway listing was run through the same `vercel env run` path: sandbox key only, GET requests only, the key never printed. It was never committed and is deleted. The plan says to use only the commands plan 24-03 built; this went beyond that because the orchestrator asked for it.

**2. [Record] The links were made twice**
- The founder answered the first checkpoint with "redo all links", so the same four commands were run again, as the plan provides. On the second run the output was sent straight to the screen for speed, so the exit code read was the filter's; each command printed its link, which the tool does only after Stripe has made the portal session.

**3. [Record] Vercel lists the key as Secret, not Config**
- The plan's acceptance line expects `STRIPE_SECRET_KEY | Config | Development`. Vercel lists it as Secret, as plan 24-04 already recorded. It is written as seen.

**4. [Record] Two SC rows carry more than a bare Met or Open**
- SC2 reads "Met, except California's real rate" (from plan 24-05) and SC3 "Met, with one money finding carried to Phases 29 and 30". Both say what a bare word would hide.

**5. [Record] More on the page than the plan listed**
- "What was charged for the three changes" and "A first sight of California's tax" are new headings, asked for by the orchestrator. Section 11 was rewritten so that every item names who closes it, as the plan's step 7 asks. Two older lines were brought in step with Stripe's replies (section 3's unknowns, and section 6's line about coupons).

**6. [Record] Not written to the cross-phase defect ledger**
- The ledger is not one of this plan's files, and the orchestrator's rule was to commit only files the plan names. The open items are in section 11.

No code was changed, no package was installed, and Stripe refused nothing.

## Deferred Issues

None beyond the open items above.

## Known Stubs

None. No code was written.

## Threat Flags

None beyond the plan's own list. One finding sharpens T-24-27: the portal does not enforce either set of prices, so the mitigation rests wholly on the server's rule. It is written into section 9 and section 11.

## For the phases that follow

- **Phase 29 (checkout, webhook, plan changes):** make every portal link on the server with the setup `portalSetForLookupKey` names for the plan as Stripe holds it at that moment, and test that. Settle how a move up is charged before a real buyer can change plan; `always_invoice` is the first thing to try. Expect `customer.subscription.updated` for a move at once, and `subscription_schedule.created` then `subscription_schedule.updated` for one that waits.
- **Phase 30 (founding shapers):** section 9 is the recipe; `### What Phase 30 must still decide` is the short list.
- **Phase 32 (go-live):** the items marked "before the first live price" and "before go-live" in section 11.

## Self-Check: PASSED

- `24-STRIPE-ANSWERS.md` and this summary exist in the checkout.
- Commits `1011e406` and `20a04863` are on `turn-on-pro`, after `0b1b3689`.
- The page holds no portal or checkout link and nothing key-shaped.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched. Nothing was pushed.
