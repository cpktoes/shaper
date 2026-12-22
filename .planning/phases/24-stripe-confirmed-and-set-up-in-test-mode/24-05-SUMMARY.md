---
phase: 24-stripe-confirmed-and-set-up-in-test-mode
plan: 05
subsystem: payments
tags: [stripe, sandbox, managed-payments, test-checkout, vat, 3d-secure, founders-price]
status: complete

requires:
  - phase: 24-03
    provides: scripts/stripe-test-checkout.ts (open, read, events) and the four test cases
  - phase: 24-04
    provides: the sandbox's catalogue (2 products, 8 prices, 2 portal setups) and the test key reaching scripts through vercel env run
provides:
  - four paid Managed Payments test subscriptions in the sandbox, each read back from Stripe
  - case A's customer cus_VqzjSE8IpkxGys (on low_month) and case D's customer cus_Vqzdc0LCjl153C (on founders_low_month), for plan 24-06
  - 24-STRIPE-ANSWERS.md with section 8's Test checkouts and California, twice filled, section 10's accepted parameters, events and pay-button words, and the SC2 row brought up to date
affects: [24-06, phase-29, phase-30, phase-32, the 2027-01-01 California re-run]

actuals:
  tokens: 8600
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "The path is decided by Stripe's answer to a real request, and written at the head of the results it produced"
    - "Stripe's read-back and the founder's own notes are recorded side by side, and neither is corrected to match the other"

key-files:
  created:
    - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-05-SUMMARY.md
  modified:
    - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md

key-decisions:
  - "The test checkouts ran on Managed Payments itself: Stripe's sandbox made all four and refused nothing, so D-21's Stripe Tax stand-in was never used and no repeat-after-approval to-do was written"
  - "SC2 is recorded as met except California's real rate, which waits for the run on or after 2027-01-01 (D-17)"
  - "The checkout showing nothing about the 14-day right to cancel is recorded as the finding for Phase 29 (D-22), and carried as an open item rather than explained away"
  - "UK and German buyers being shown US dollars is recorded as seen, with the likely reason marked as a guess"

requirements-completed: []

coverage:
  - id: D1
    description: "Stripe itself decided the path: four Managed Payments checkouts were made in the sandbox and none was refused (D-21)"
    verification:
      - kind: other
        ref: "open ca, open uk, open eu, open founders through vercel env run, each exit 0 with path: managed; the page's Path used: line"
        status: pass
  - id: D2
    description: "Four test checkouts were paid by the founder and read back from Stripe: paid, country, subtotal, tax, tax share, the bank's check (SC2)"
    verification:
      - kind: other
        ref: "read <session id> four times, each exit 0; the table under ### Test checkouts"
        status: pass
  - id: D3
    description: "The UK share read back is beside GOV.UK's 20% and the German share beside the 19% expected; both match"
    verification:
      - kind: other
        ref: "read on case B (tax share: 20.00%) and case C (tax share: 19.00%)"
        status: pass
  - id: D4
    description: "California's $0.00 is recorded as proof of the wiring only, with the date, and SC2's California half stays open (D-17)"
    verification:
      - kind: other
        ref: "24-STRIPE-ANSWERS.md ### California, twice; the SC2 row"
        status: pass
  - id: D5
    description: "The founding shaper's checkout was a plain new checkout at founders_low_month with no trial, and the plan read back is on that price (D-10, D-11)"
    verification:
      - kind: other
        ref: "read on case D: price bought founders_low_month; plan founders_low_month, active; portal setup founders"
        status: pass
  - id: D6
    description: "The page records which optional parameters the sandbox accepted, the events Stripe sent, and what the checkout showed beside the pay button, for Phase 29 (D-22)"
    verification:
      - kind: other
        ref: "24-STRIPE-ANSWERS.md section 10: Accepted by the sandbox, Refused by the sandbox, Events Stripe sent, What the checkout showed beside the pay button"
        status: pass
  - id: D7
    description: "The California real rate under SB 122"
    verification:
      - kind: manual_procedural
        ref: ".planning/todos/pending/2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md"
        status: unknown

duration: about 25min of agent work in two sittings (the founder's 15 minutes of paying not counted)
completed: 2026-12-21
---

# Phase 24 Plan 05: Four real test checkouts, read back from Stripe Summary

**Stripe's test area made and took payment for four Managed Payments checkouts: a California buyer paid $6.00 with no tax, a UK buyer $48.00 plus 20% VAT, a German buyer $15.00 plus 19% VAT, and a founding shaper the founders' $3.00. Both overseas payments passed the bank's extra check, and every figure was read back from Stripe itself.**

Nothing on the live site changed, and no real money or real person is involved: every buyer is a made-up example.com address paying with one of Stripe's published test cards.

## The path, and why

**Managed Payments.** The plan said to let Stripe's answer to a real request decide, not what the screens said. The tool asked the sandbox for a checkout with Managed Payments switched on for each of the four cases, and Stripe made all four: every `open` ended with exit 0 and `path: managed`, and nothing was refused. That agrees with the sandbox reading "Ready to use" (case (a), plan 24-04) and with Stripe's reply to question 9.

So D-21's Stripe Tax stand-in was never used. There is no stand-in result on the page, `tax-stand-in` was never run, and the repeat-after-approval to-do was not written.

## The four checkouts, one line each

All read back on 2026-12-21 with `read`, each exit 0, each `checkout complete, payment paid`, each `managed payments: true`, all in US dollars, all test data (the tool stops on anything Stripe marks as live, and did not stop).

| Case | Country | Subtotal | Tax | Share | Bank's extra check | Customer | Plan now |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A, California, Low tier monthly | US | 6.00 | 0.00 | 0.00% | not readable here (card 4242 asks for none) | `cus_VqzjSE8IpkxGys` | `low_month`, active, normal setup |
| B, UK, Low tier yearly | GB | 48.00 | 9.60 | 20.00% | `authenticated` | `cus_Vqzo0OX2l6sULp` | `low_year`, active, normal setup |
| C, Germany, High tier monthly | DE | 15.00 | 2.85 | 19.00% | `authenticated` | `cus_VqzrFvY1rpSuTb` | `high_month`, active, normal setup |
| D, founding shaper, Founders' Low tier monthly | US | 3.00 | 0.00 | 0.00% | not readable here (card 4242 asks for none) | `cus_Vqzdc0LCjl153C` | `founders_low_month`, active, founders setup |

Session ids, in order A to D:

- `cs_test_a0PNPNHLXZ4fUWRkEAUHLvaAB3YdSHabIXou0YiFcee6Bj61tEffYAxG4P`
- `cs_test_a0H6UJt5OUF690jPJUtQ1Zb04MJcebaNSISHXvDN0eTXUqpwaf5Sl8Zfx7`
- `cs_test_a0OsLojdTZWYLtiXUCep4tDt4fifJ5H5q0TfzOVN9Y3HHYlrKxwEnq0PZc`
- `cs_test_a0vTRIZa1nZGlVl2ne25F0FdiWuQhcG6Gb6NMMOV1gzSWCsJdo11v8Z0Uq`

Subscriptions, in order A to D: `sub_1UpHkOGzfZJVvc42e3J7xlAC`, `sub_1UpHp9GzfZJVvc42r7hsKGB2`, `sub_1UpHsOGzfZJVvc42sHdZtSbC`, `sub_1UpHujGzfZJVvc42O8YRPEKL`.

## The customers plan 24-06 reads

- **Case A (a normal buyer):** `cus_VqzjSE8IpkxGys`, on `low_month`, whose own portal setup is the normal one.
- **Case D (a founding shaper):** `cus_Vqzdc0LCjl153C`, on `founders_low_month`, whose own portal setup is the founders' one. This customer was made before the checkout and the sale landed on it.

Both are Managed Payments subscriptions, so the checklist's link.com step in Sitting 2 part B applies ("only if you were told Managed Payments was used": it was).

## What matched what was expected

- The UK's 20.00% beside GOV.UK's 20%, and Germany's 19.00% beside the 19% expected. Neither differs.
- Tax was added on top of the price in all four (D-16): the total is the subtotal plus the tax.
- California's $0.00, on both A and D. It is written on the page as proof of the wiring only (D-17), with the required sentence, and SC2's California half stays open until the run on or after 2027-01-01.
- The founding shaper's "start paying now" was a plain new checkout at `founders_low_month` with no trial (D-10, D-11), and the plan read back is on that price.
- The bank's extra check can be read from the charge under Managed Payments, which plan 24-03 could not know in advance.
- Stripe's read-back and the founder's screen agreed on every amount. Nothing had to be recorded as "differs from expected".

## What differed from expected

1. **Nothing about the 14-day right to cancel was shown.** On the UK and German checkouts there was no tick box and no sentence about starting right away or losing the 14-day right. The founder: "I don't see any 14 day mention." The only words under the Subscribe button were: "By subscribing, you authorize Link to charge you until you cancel and accept Link's Terms & Privacy Policy. Product provided by Shaper Assistant test under its Terms & Privacy Policy." and "Sold through link". This is the finding for Phase 29 (D-22, BILL-08) and is now an open item.
2. **UK and German buyers were shown US dollars,** not pounds or euros. Stripe reported no other currency shown to the buyer, and the founder saw only dollar signs. A likely reason is that his browser was in the United States; that is a guess, written as one, and an open item.
3. **Events arrived in an order worth knowing.** For each checkout: `invoice.paid`, then `customer.subscription.created`, then `checkout.session.completed`, all within the same minute. Twelve events, none of the other five kinds the tool asks for.

## What on Stripe's checkout differed from the founder's checklist

- **The address asked for was much shorter.** The UK checkout asked only for the country and the postcode; the German one only for the country. The checklist gives a full street address for each.
- **No pounds or euros.** The checklist's note "The price may show in pounds or euros" did not happen.
- **A tick box the checklist does not mention: "I'm purchasing as a business",** off by default. The founder ticked it on B and left the business name and the GB VAT number blank; the 20% VAT was still charged. The `read` command does not show a tax-exempt status, a tax id or a business name, so what Stripe recorded for the tick was not read. On C it was left unticked.
- **The headline price is the total with tax** ("$57.60 per year", "$17.85 per month"), with the subtotal and VAT on their own lines.
- **The name a bank shows:** the test bank's page said the transaction was with "LINK.COM* SHAPER ASSIS."

`24-FOUNDER-CHECKLIST.md` was not edited: it is not one of this plan's files.

## Our own references on a checkout (Stripe's reply 11 could not confirm these)

- **Accepted when the checkout was made:** all five. `client_reference_id`, `metadata`, `subscription_data.metadata` and `customer_email` on A, B and C; the same with `customer` in place of the email on D. Refused: none.
- **Lasted through payment:** the mark on the checkout (all four were named by case on read-back, which proves `metadata` or `client_reference_id` survived, at least one of them), and D's customer made beforehand.
- **Not read:** whether `subscription_data.metadata` is on the plan itself, and which of `metadata` and `client_reference_id` survived. The `read` command prints neither, and no code was changed to find out. Phase 29 checks before relying on them.

## Task Commits

1. **Task 1: ask the sandbox which path it will take, and make the four links** - `823791f8` (docs)
2. **Task 2: the founder pays the four test checkouts** - his own work; no agent opened a link or completed a payment
3. **Task 3: read the four payments back and write them down** - `17855d89` (docs)

Both commits touch `24-STRIPE-ANSWERS.md` alone.

## Gates

- Task 1's check: one `Path used:` line, four different `cs_test_` ids. Exit 0.
- Task 3's check: the wiring-only sentence, `Events Stripe sent:`, `What the checkout showed beside the pay button:`, customer ids, and the Managed Payments path line. Exit 0.
- `grep -c 'plan 24-05 fills'` prints 0 and `grep -c 'fills this'` prints 2: plan 24-06's two slots are untouched.
- The page holds no checkout link and nothing key-shaped.
- `git status --short -- app components public proxy.ts next.config.ts lib scripts` prints nothing.
- The repeat-after-approval to-do file does not exist, as the plan requires on the Managed Payments path.
- No unit or browser suite was run: no code changed.

## Deviations from Plan

**1. [Record] The founder ticked "I'm purchasing as a business" on B**
- **Found during:** Task 2 (his own report)
- **What was done:** Recorded as it happened, on the page and above. The tax result was the same 20%. Nothing was re-run.

**2. [Record] The plan's "wait a minute, retry three times" was not needed**
- All four reads found the checkout paid on the first try, a couple of minutes after the last payment.

**3. [Record] More open items than the plan listed**
- The plan asks for section 11 to gain an item only if a tax share differs. None did. Four findings were added to section 11 anyway because each one affects what a real overseas shaper sees or what Phase 29 can rely on: the missing 14-day consent, dollars shown to UK and German buyers, the business tick box, and our reference on the plan itself. The "Managed Payments checkouts" item was rewritten to say what actually ran, and the "tax on top or inside" item gained what B and C showed.

**4. [Record] The scratch copies of the payment links were deleted**
- The `open` commands' output was held in the session's scratch folder only long enough to read; the links went to the founder through the checkpoint and exist nowhere else.

No code was changed, no package was installed, and Stripe refused nothing.

## Left as found, for whoever owns it

- **Section 10's opening paragraph** still says "Until it arrives" about Stripe's reply to question 7. The reply has arrived (it could not confirm), and the test's finding is written beneath it. Plan 24-06 closes the page.
- **The SC3 row** still says the test run has not happened. A founding shaper is now on a founders' price; the portal test that proves the rest is plan 24-06.
- **`24-FOUNDER-CHECKLIST.md`:** the four differences above are what to correct in Sitting 2 part A.

## Deferred Issues

None.

## Known Stubs

None. Nothing was added to the cross-phase defect ledger: there is no stub, no skipped test and no check that was not run. The one thing still to do, California's second run, already has its dated to-do.

## Threat Flags

None beyond the plan's own list. The plan made four test customers and four test subscriptions in the sandbox and changed no code.

## For the plans that follow

- **24-06 (the portal):** use `cus_Vqzdc0LCjl153C` (founders) and `cus_VqzjSE8IpkxGys` (normal). Run `subscription <customer id>` before and after each move. These are Managed Payments plans, so the link.com check applies, and so does the open question of whether "change at the end of the period" is honoured under Managed Payments.
- **Phase 29 (checkout and webhook):** make the Stripe customer first and pass `customer`; it lasts. Expect `invoice.paid`, `customer.subscription.created` and `checkout.session.completed` within the same minute, in no order to count on. Do not assume the checkout collects the EU and UK 14-day consent: it did not on this run. Check `subscription_data.metadata` on a plan before relying on it.
- **Phase 32 (go-live):** two things to try from a UK or EU connection before real buyers arrive: which currency is shown, and whether the consent words appear.
- **The January to-do:** run `open ca` with no `--path`; the first run was on Managed Payments.

## Self-Check: PASSED

- `24-STRIPE-ANSWERS.md` and this summary exist in the checkout.
- Commits `823791f8` and `17855d89` are on `turn-on-pro`, after `4f35cad8`.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched. Nothing was pushed.
