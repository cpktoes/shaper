---
phase: 24-stripe-confirmed-and-set-up-in-test-mode
plan: 03
subsystem: payments
tags: [stripe, billing, founders-price, managed-payments, stripe-tax, customer-portal, tsx-script, vitest]
status: complete

requires:
  - phase: 24-01 (the Stripe catalogue in code)
    provides: the eight lookup keys, the key guard (classifyStripeKey, redactStripeKeys), findPortalSetupId, stripe 23.4.0
provides:
  - lib/billing/founders-guard.ts (offeredLookupKey, portalSetForLookupKey, FOUNDERS_OFFERS)
  - lib/billing/test-checkout.ts (the four test cases, both checkout paths, the command reader, the read-back sums, the tax stand-in's data)
  - scripts/stripe-test-checkout.ts (cases, open, read, portal, subscription, events, tax-stand-in)
  - lib/billing/stripe-isolation.test.ts now holds both new files to the pure-module rule, and the founders' rule to never importing lib/founder
affects: [24-05, 24-06, phase-25, phase-29, phase-30, the 2027-01-01 California re-run]

actuals:
  tokens: 31500
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "The one place a price is chosen: a pure rule that takes a tier and a billing period from fixed lists and refuses anything else"
    - "Checkout parameters built as plain data in a pure file, then written out name by name against the SDK's type in the script"
    - "A refusal from Stripe is read by a pure, tested rule (drop one optional parameter, give up on Managed Payments, or stop)"
    - "A test-only tool has no live option at all: every live key is refused before the SDK is loaded"

key-files:
  created:
    - lib/billing/founders-guard.ts
    - lib/billing/founders-guard.test.ts
    - lib/billing/test-checkout.ts
    - lib/billing/test-checkout.test.ts
    - scripts/stripe-test-checkout.ts
  modified:
    - lib/billing/stripe-isolation.test.ts

key-decisions:
  - "The rule's tier and period lists are read from the catalogue itself, so a new tier or period is covered the day it is added"
  - "An offer the rule does not know is refused, never read as no offer or as some offer"
  - "buyerCountry is the country's name as the checkout page lists it; address.country is the two-letter code Stripe reports back"
  - "A live checkout's id (cs_live_) is refused by the read command, on top of the plan's cs_ rule"
  - "What the buyer was shown in another currency is read from presentment_details: the SDK says currency_conversion is only for checkouts made before 2025-03-31"
  - "tax-stand-in exits 1 when Stripe Tax says it is not ready, and still ends on the labelling sentence"

patterns-established:
  - "Every test buyer is an example.com address at a public business address"
  - "The stand-in always carries a parameter Managed Payments refuses, so the two requests can never be the same"

requirements-completed: []

coverage:
  - id: D1
    description: "An account with no founders' offer is given a normal price for every tier and billing period and never a founders' one; a founding shaper gets the founders' price for the tiers their offer covers; all twelve combinations walked"
    verification:
      - kind: unit
        ref: "lib/billing/founders-guard.test.ts#offeredLookupKey: which price a person is offered (D-09, T-24-11)"
        status: pass
  - id: D2
    description: "A price id, a lookup key or any other value handed in as the tier, the period or the offer is refused, with a reason that never repeats it"
    verification:
      - kind: unit
        ref: "lib/billing/founders-guard.test.ts#refuses ... handed in as the tier / the billing period / the offer"
        status: pass
  - id: D3
    description: "The Customer Portal setup follows the price a plan is on: founders' key, founders' setup; normal key, normal setup; anything else, none"
    verification:
      - kind: unit
        ref: "lib/billing/founders-guard.test.ts#portalSetForLookupKey: which portal setup a plan opens (D-19, T-24-12)"
        status: pass
  - id: D4
    description: "The four test cases A to D with the checklist's emails, cards and addresses; case D is a plain new checkout at founders_low_month"
    verification:
      - kind: unit
        ref: "lib/billing/test-checkout.test.ts#the four test cases"
        status: pass
  - id: D5
    description: "Both checkout paths for all four cases: managed carries Managed Payments and none of the sixteen refused parameters; stand-in carries automatic tax and a required address; no pair carries a trial"
    verification:
      - kind: unit
        ref: "lib/billing/test-checkout.test.ts#the two ways to check out (D-21)"
        status: pass
  - id: D6
    description: "The tool's seven commands are read strictly, and --live is refused wherever it is typed"
    verification:
      - kind: unit
        ref: "lib/billing/test-checkout.test.ts#readTestCommand: the tool's command reader"
        status: pass
  - id: D7
    description: "The tool refuses a missing key, a value that is not a key and every live key with one plain line and exit 1 before any request; `cases` runs with no key"
    verification:
      - kind: other
        ref: "npx --no-install tsx scripts/stripe-test-checkout.ts cases (exit 0); the same with open ca under an empty key, sk_live_x, rk_live_x, [SENSITIVE] (all exit 1)"
        status: pass
  - id: D8
    description: "Every parameter the tool sends is checked by the SDK's own types"
    verification:
      - kind: other
        ref: "npx tsc --noEmit -p tsconfig.json (exit 0)"
        status: pass
  - id: D9
    description: "The tool opens, reads back, opens the portal, shows a plan and lists events against a real Stripe sandbox"
    verification:
      - kind: manual_procedural
        ref: "plans 24-05 and 24-06, once the founder's sandbox key and catalogue exist"
        status: unknown

duration: 30min
completed: 2026-12-21
---

# Phase 24 Plan 03: The founders' rule and the sandbox test tool Summary

**One tested rule now decides who is offered which price (nobody without a founders' offer can be handed a founders' price, and nothing a browser sends can name a price), and one small tool is ready to run the phase's real tests in Stripe's sandbox: four test checkouts, read back with their tax and the bank's check, plus the Customer Portal with either setup. Nothing was run against Stripe and nothing on the live site changes.**

## Performance

- **Duration:** about 30 minutes, the whole unit suite's eight minutes included
- **Completed:** 2026-12-21
- **Tasks:** 3 of 3
- **Files:** 5 created, 1 modified

## What was built, in plain English

- **The founders' rule (`lib/billing/founders-guard.ts`).** Stripe will sell any price to anyone who is sent to a checkout for it, so the whole guard on the half price is which price our server asks for. This is the one place that choice is made.
  - An account with no founders' offer always gets the normal price.
  - A founding shaper gets the founders' price for the low tier, and for the high tier too during the first 60 days. After the 60 days the high tier is offered at the normal price.
  - It takes a tier (`low` or `high`) and a billing period (`month` or `year`) and nothing else. A price id or a price's name handed in from outside is refused.
  - The Customer Portal setup follows the price a plan is on, never a mark on the account.
  - Working out which offer an account has, from its dates and record, is not built here: that is Phases 25 and 30.
- **The four test buyers and the two ways to check out (`lib/billing/test-checkout.ts`).** A California buyer at $6 a month, a UK buyer at $48 a year, a German buyer at $15 a month, and a founding shaper starting to pay now at $3 a month. Each can be checked out the real way (Stripe Managed Payments) or with the Stripe Tax stand-in. No test checkout can carry a free trial.
- **The test tool (`scripts/stripe-test-checkout.ts`).** Seven commands, below. It only ever works in the sandbox.

## The commands

With no command the tool prints, and exits 1:

```
No command was given. This tool knows: cases, open, read, portal, subscription, events, tax-stand-in. Nothing was read or changed.
```

How each is typed (from the script's own header; `cases` needs no key, the rest are launched through `vercel env run` so the key arrives):

```
npx --no-install tsx scripts/stripe-test-checkout.ts cases
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts open <case> [--path managed|stand-in]
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts read <session id>
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts portal <customer id> <normal|founders> [--to <lookup key>]
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts subscription <customer id>
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts events [--minutes <n>]
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts tax-stand-in
```

`<case>` is `ca`, `uk`, `eu` or `founders`. `open` exits 0 when a link was made, 1 when refused or failed, and 2 when Stripe refused Managed Payments itself and no checkout was made (it then prints `managed payments refused:` with Stripe's own words, and `nothing was made; try again with --path stand-in`).

## What `cases` printed (exit 0, no key)

```
A  ca  Low tier monthly, $6.00
   lookup key: low_month
   email: shaper-ca@example.com
   card: 4242424242424242 (4242 4242 4242 4242)
   address: 510 Townsend St, San Francisco, CA 94103, United States
   expect: tax $0.00 today (California taxes this software from 2027-01-01)

B  uk  Low tier yearly, $48.00
   lookup key: low_year
   email: shaper-uk@example.com
   card: 4000002760003184 (4000 0027 6000 3184)
   address: 10 Downing Street, London, SW1A 2AA, United Kingdom
   expect: VAT 20% added, and the bank's extra check

C  eu  High tier monthly, $15.00
   lookup key: high_month
   email: shaper-de@example.com
   card: 4000000000003220 (4000 0000 0000 3220)
   address: Unter den Linden 77, 10117 Berlin, Germany
   expect: German VAT added (19% expected; the figure read back is the record), and the bank's extra check

D  founders  Founders' Low tier monthly, $3.00
   lookup key: founders_low_month
   email: founding-shaper@example.com
   card: 4242424242424242 (4242 4242 4242 4242)
   address: 510 Townsend St, San Francisco, CA 94103, United States
   expect: $3.00 and tax $0.00 today: this is "start paying now" (D-11)

For every card: any future expiry such as 12/34, CVC 123 and the name Test Shaper.
```

The emails, cards and addresses match `24-FOUNDER-CHECKLIST.md` character for character, and a test pins the address lines and the grouped card numbers. The labels and the "expect" lines are the plan's wording, which is shorter than the checklist's (for example the checklist says "The founders' Low tier monthly" and spells out "$9.60 on $48.00").

## Each refusal's line and exit code

| Run | Line printed | Exit |
| --- | --- | --- |
| no key (empty or unset), `open ca` | `No STRIPE_SECRET_KEY reached this script. Run it as: npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts <command>` | 1 |
| `sk_live_x` or `rk_live_x`, any command but `cases` | `This is a live Stripe key. This test tool only ever works in the sandbox. Nothing was read or changed.` | 1 |
| `[SENSITIVE]`, `events` | `STRIPE_SECRET_KEY is set but is not a Stripe secret key. If it was saved in Vercel as Sensitive, Vercel hands back a blank in its place: save it again with Sensitive off.` | 1 |
| `open ca --live`, with a test key or a live key | `This test tool has no --live option: it only ever works in the sandbox, never on the live account. Nothing was read or changed.` | 1 |
| `open mars` | `Unknown case. The cases are ca, uk, eu, founders. Type it as: open <case> [--path managed|stand-in]. Nothing was read or changed.` | 1 |
| `read abc` | `That is not a checkout session id: one starts cs_ and is printed by the open command. Type it as: read <session id>. Nothing was read or changed.` | 1 |

None of these loads Stripe's package or sends a request.

## Task Commits

1. **Task 1: the founders' rule** - `a5c49bf4` (test, written first and failing) then `bfb9a6f4` (feat)
2. **Task 2: the four test cases and the two ways to check out** - `6c0e5606` (test, written first and failing) then `4e4aec5d` (feat)
3. **Task 3: the sandbox test tool** - `27379fa1` (feat)

## Gates

- `npx vitest run lib/billing`: 5 files, 540 tests, all passing (213 before this plan; this plan adds 327).
- `npm test` (the whole unit suite, run once at the end): exit 0, 351 files, 17,525 tests passing, 2 skipped (the two skips are not in this plan's files). That is wave 1's 349 files and 17,198 tests plus this plan's 2 files and 327 tests.
- `npx tsc --noEmit -p tsconfig.json`: exit 0, after `npx next typegen` in the fresh worktree.
- `npm run lint`: exit 0 (the same three warnings as before, in files this plan did not touch).
- `git status --short -- app components public proxy.ts next.config.ts`: prints nothing.
- The script holds no `as any`, `@ts-ignore` or `@ts-expect-error`, no delete call, and loads no settings file. `grep -cw isFounder lib/billing/founders-guard.ts` prints 0.
- The script contains `managed payments refused:`, `subscription_update_confirm`, `three_d_secure` and the closing stand-in sentence.

## A dry run against a stand-in for Stripe (not in the plan, nothing committed)

No Stripe account exists yet, so nothing here could be run for real. To avoid finding the tool's first bug with the founder waiting in plans 24-05 and 24-06, a throwaway copy of the script (one line changed, to point Stripe's package at this machine) was run against a small in-memory stand-in for the dozen Stripe addresses it uses, as plan 24-01 did. It went through Stripe's real package, so what is written on the wire was exercised. Both files lived outside the repository and the copy was deleted after each run.

| Run | Result |
| --- | --- |
| `open ca`, `open uk --path stand-in` | a link, exit 0; the real path sent `managed_payments[enabled]=true` and no automatic tax; the stand-in sent `automatic_tax[enabled]=true` and `billing_address_collection=required` |
| `open founders` | a test customer made first, the checkout sent with that customer and no email, exit 0 |
| Stripe refusing the customer | one retry with the email instead; the output names `customer` as refused, exit 0 |
| Stripe refusing two optional parameters in turn | two retries, both named as refused, exit 0 |
| Stripe refusing Managed Payments (by parameter, and by message alone) | `managed payments refused:` with Stripe's words, exit 2, no retry |
| the same refusal on the stand-in path | not read as a Managed Payments refusal |
| no catalogue in the sandbox | `run the catalogue script first`, exit 1 |
| Stripe answering with live data | `Stripe answered with live data for a test key`, exit 1 |
| Stripe refusing the key | the fixed line, exit 1; an error quoting a key printed `<key>` in its place |
| `read` on a paid UK checkout | paid, country GB, subtotal 48.00, tax 9.60, tax share 20.00%, the plan's price, `bank's extra check: authenticated`, exit 0 |
| `read` on an unpaid one | `not paid yet`, exit 1 |
| `read` with no charge listed, or no 3D Secure result | `bank's extra check: not readable here` and why |
| `portal … founders`, and with `--to founders_low_year` | a link; with `--to` it sent `flow_data[type]=subscription_update_confirm` with the plan and its one item at the target price |
| `portal … normal` for a plan on a founders' price | a link, with a note that this is not the plan's own setup and is only done on purpose |
| `subscription` with a change waiting | the price now, the price it moves to and when, `every price is a founders' price: yes`; with a normal price waiting, `no` |
| `events` | two events, oldest first, with `the plan moved from founders_low_month to founders_low_year` |
| `tax-stand-in`, then again | three registrations made; the second run `already there` three times; Germany made as an ordinary registration when the one-stop scheme is refused, and shown as that on a later run |

This is a rehearsal, not proof: the real sandbox runs in plans 24-05 and 24-06 are still the proof.

## Names that differ from "Artifacts this phase produces"

None was renamed or dropped. These were added:

- `lib/billing/founders-guard.ts`: the result type `OfferedLookupKey`.
- `lib/billing/test-checkout.ts`: `CHECKOUT_PATHS`, `TestCaseId`, `TEST_CARD_NOTE`, `TEST_MARK_KEY` (`shaper_test`), `TEST_COMMANDS`, the types `TestCheckoutParams`, `TestCommand`, `CheckoutSummary`, `SubscriptionSummary`, `TaxStandInRegistration`, `CheckoutRefusal`; and four small functions: `optionalParamsIn(params)` (which optional parameters a checkout carries), `classifyCheckoutRefusal(...)` (what to do when Stripe refuses a checkout), `testCaseAddressLine(testCase)` and `cardInGroups(cardNumber)` (the address and the card as the checklist prints them).

Details worth knowing for the plans that read these:

- `TestCase.buyerCountry` is the country's name as the checkout page lists it (`United States`, `United Kingdom`, `Germany`); `TestCase.address.country` is the two-letter code Stripe reports back (`US`, `GB`, `DE`).
- `summariseCheckout(...).taxPercent` is a number (20, 19, 7.25); the script prints it to two decimals (`20.00%`).
- `ObservedCheckout.presentedIn` may have a null subtotal and tax: see the next section.
- `TAX_STAND_IN` is `{ headOffice, taxBehavior, taxCode, registrations }`; each registration is `{ country, state, type, fallback }`.

## What in the SDK differed from the plan

- **Every parameter name the plan uses is in stripe@23.4.0.** `managed_payments`, `automatic_tax`, `billing_address_collection`, `client_reference_id`, `subscription_data.metadata`, the portal's `flow_data.subscription_update_confirm` with `subscription` and `items` of `id` and `price`, `charges.list({ customer })`, `events.list({ types, created })`, the tax settings' `defaults` and `head_office.address`, and the registrations' `country_options` for `gb`, `de` and `us`.
- **`currency_conversion` is the old way.** The SDK's own note says it is only filled for checkouts made before 2025-03-31. Newer ones carry `presentment_details`, which gives the currency the buyer was shown and the total in it, and nothing else. So `read` takes "shown to the buyer in" from `presentment_details`, with the subtotal and tax in that currency left unknown; if an old-style `currency_conversion` is ever there it is printed too. The tax share is worked out from the checkout's own subtotal and tax, in whatever currency those are, so it is right either way.
- **The United Kingdom's registration type is fixed in the types** (only `standard`), while Germany's and the United States' accept any text. The script writes the UK's as the fixed word.
- **The type check proves names, not values**, as plan 24-01 found. The fixed words this plan sends (`subscription`, `required`, `subscription_update_confirm`, `oss_non_union`, `state_sales_tax`, `exclusive`, the eight event names) are pinned by the unit tests where they live in the pure files, and will be proven by the sandbox runs.
- **The SDK's one extra line on the error stream under a coding agent** (`<claude-code-hint ... />`) appears here too, only once Stripe's package is loaded, so never on a refusal. No plugin was installed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] This worktree came with no installed packages**
- **Found during:** before Task 1
- **Fix:** A copy-on-write clone of the `turn-on-pro` checkout's `node_modules`, after confirming with `cmp` that `package.json` and `package-lock.json` were byte-identical. It is gitignored and goes when the worktree goes. `npx next typegen` was run once so the type check could see the route types. No package was installed.
- **Commit:** none (nothing tracked changed)

**2. [Rule 2 - Stricter than written] Rules tightened**
- The founders' rule refuses an unknown offer rather than reading it as "no offer", refuses when its three fields are not given at all, and checks its own answer against the catalogue before returning it.
- The command reader refuses a live checkout's id (`cs_live_…`), ids with spaces or other stray characters, a repeated option, an option given to the wrong command, and extra words. Anything shaped like a key is taken out of a refusal before it is printed.
- `buildTestCheckoutParams` refuses a price id or customer id that is not one, a path that is neither of the two, and any attempt to drop a parameter that is not optional.
- The script checks that a Managed Payments checkout carries none of the sixteen refused parameters before it is sent, and that no name was lost between the built checkout and what is sent.
- **Commits:** bfb9a6f4, 4e4aec5d, 27379fa1

**3. [Rule 2 - Tested instead of inline] Reading Stripe's refusal is a tested rule, not script logic**
- **Found during:** Task 3
- **Issue:** The plan describes, in the script, how a refused checkout is retried or given up on. That decision sets the exit code plan 24-05 reads, so it should be tested.
- **Fix:** `classifyCheckoutRefusal` and `optionalParamsIn` were added to `lib/billing/test-checkout.ts` with tests; the script only carries the answer out. This touched a Task 2 file in Task 3's commit. Stripe's bracketed parameter names (`subscription_data[metadata]`) are understood. A refusal of either kind Stripe uses for "understood, and no" (invalid request, or permission) is read this way.
- **Files:** lib/billing/test-checkout.ts, lib/billing/test-checkout.test.ts
- **Commit:** 27379fa1

**4. [Rule 1 - Honest output] Four small differences in what the tool prints**
- When Managed Payments is refused on the founders' case, a test customer has already been made, so the line reads `no checkout was made (the test customer … made beforehand stays in the sandbox); try again with --path stand-in` rather than `nothing was made`. For the other three cases it is the plan's exact line. Plan 24-05 asks first with `open ca`, which prints the exact line.
- `bank's extra check: not readable here` is followed by the reason in brackets: no charge listed, or a charge with no 3D Secure result (which is also what card 4242 gives, since no check is asked for).
- `portal` also prints the price the plan is on now and its own setup, and a note when the setup asked for is the other one or the target is not one of that setup's prices.
- `tax-stand-in` exits 1 when Stripe Tax says it is not ready, and still ends on the labelling sentence. The no-key line names this script rather than the catalogue script.
- **Commit:** 27379fa1

**5. [Process] Tasks 1 and 2 are two commits each**
- The plan's own rules say one commit per task. Both are test-first tasks, so each was committed as its failing tests and then the code, as plan 24-01 did. Five commits for three tasks.

**6. [Process] No stop after the first task**
- The orchestrator ruled this run goes straight through, since every check here is automated and human checks come at the end of the phase.

## Deferred Issues

None from this plan. `npm run lint` shows three warnings in files this plan did not touch; they were there before.

## Known Stubs

None. Nothing was added to the cross-phase defect ledger: there is no stub, no skipped test and no check that was not run.

## Threat Flags

None beyond the plan's own list. The tool makes test customers, checkouts and portal links in the sandbox only, and builds no route, webhook or table.

## For the plans that follow

- **24-05:** `open ca` first. Exit 2 means the sandbox cannot run Managed Payments: run `tax-stand-in` once, then every `open` with `--path stand-in`. `read` exits 1 with `not paid yet` until the founder has paid. Things only the real Stripe can confirm: which of the optional parameters a Managed Payments checkout accepts (the `accepted` and `refused` lines), whether it reports `managed payments: true` on the checkout and on the plan, whether the bank's check can be read from the charge under Managed Payments, the words of Stripe's own refusal if it refuses, and whether the UK registration needs anything beyond its type.
- **24-06:** `subscription <customer id>` before and after each portal move; the line to read for D-09 is `every price is a founders' price`. `portal <customer id> normal` on a founders' plan is the on-purpose wrong-setup test and prints a note saying so.
- **Phases 29 and 30:** ask `offeredLookupKey({ foundersOffer, tier, interval })` for the price to send to checkout, never anything from the browser; ask `portalSetForLookupKey(lookupKey)` with the plan's current price for the portal setup, then `findPortalSetupId`. The events `events` lists are the ones the webhook should expect.
- **Whoever merges this branch:** no new package; `node_modules` needs only what 24-01 already added.

## Self-Check: PASSED

- All six files named above exist in the worktree.
- All five commits (`a5c49bf4`, `bfb9a6f4`, `6c0e5606`, `4e4aec5d`, `27379fa1`) are on the branch.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.
