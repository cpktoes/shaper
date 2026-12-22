---
phase: 24-stripe-confirmed-and-set-up-in-test-mode
plan: 04
subsystem: payments
tags: [stripe, sandbox, managed-payments, catalogue, customer-portal, vercel-env]
status: complete

requires:
  - phase: 24-01
    provides: scripts/stripe-catalog.ts and the price list in lib/billing/
  - phase: 24-02
    provides: 24-STRIPE-ANSWERS.md and 24-FOUNDER-CHECKLIST.md
provides:
  - the founder's Stripe account, with Managed Payments "Ready to use" on the live account and inside the sandbox (case a)
  - the sandbox "Shaper Assistant test" holding 2 products, 8 prices and 2 portal setups, made by the script and proven re-runnable
  - STRIPE_SECRET_KEY in Vercel's Development environment only (type Secret), shown by name alone
  - a corrected read-back in scripts/stripe-catalog.ts (it asks Stripe for each portal setup's price list)
  - 24-STRIPE-ANSWERS.md with the application line, section 7's listing and section 8's runs filled
affects: [24-05, 24-06, phase-29, phase-30, phase-32]

actuals:
  tokens: 9600
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A field Stripe leaves out unless asked for is read as 'not handed back' (null), never as an empty list"
    - "Stripe's answer is turned into the plan's plain shape by a pure function in lib/billing/, so the reading can be tested with a stand-in that behaves as the real Stripe did"

key-files:
  created:
    - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-04-SUMMARY.md
  modified:
    - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md
    - scripts/stripe-catalog.ts
    - lib/billing/portal-configs.ts
    - lib/billing/portal-configs.test.ts

key-decisions:
  - "The sandbox shows Managed Payments as Ready to use (case a), so plan 24-05 runs its test checkouts with Managed Payments itself and D-21's Stripe Tax stand-in is not needed"
  - "Vercel lists STRIPE_SECRET_KEY as type Secret, not Config: accepted by the orchestrator, because the key reaches scripts through vercel env run and nobody pulls it into a file"
  - "The script's read-back bug was fixed inside this plan as its own commit with tests (the orchestrator's ruling), not left for a later plan"
  - "A portal setup whose price list Stripe did not hand back is a plain problem line with no repair planned, never a list of differing prices"

requirements-completed: []

coverage:
  - id: D1
    description: "The test key lives in Vercel's Development environment and nowhere else, shown by name alone (SC4)"
    verification:
      - kind: other
        ref: "npx --no-install vercel env ls <development|preview|production>, names, types and environments only; each listing held DATABASE_URL"
        status: pass
  - id: D2
    description: "The script makes the whole catalogue in a real sandbox and a second run changes nothing (D-13)"
    verification:
      - kind: other
        ref: "npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts (twice) and --check; recorded on 24-STRIPE-ANSWERS.md section 8"
        status: pass
  - id: D3
    description: "The read-back asks Stripe for each portal setup's price list, and says so plainly when a list is not handed back"
    verification:
      - kind: unit
        ref: "lib/billing/portal-configs.test.ts#reading the setups back from Stripe: the price list has to be asked for"
        status: pass
  - id: D4
    description: "Every object read back has livemode false, and only the key's class is recorded"
    verification:
      - kind: other
        ref: "the closing line of runs 4 and 5: livemode false on every object"
        status: pass

duration: about 45min of agent work in two sittings (the founder's own sitting not counted)
completed: 2026-12-21
---

# Phase 24 Plan 04: The account, the sandbox and the first real run Summary

**The founder's Stripe account exists with Managed Payments ready to use, the sandbox holds both tiers at all eight prices plus the two plan-changing setups, and the test key is in Vercel's Development environment and nowhere else. The first real run also found and fixed a fault in how the script read its own work back.**

Nothing on the live site changed, and no real money or real shaper is involved: everything below happened in Stripe's test area.

## The dates and what Stripe's screens said

- **The account:** made by the founder on 2026-12-21, named "ShaperAssistant.com" in Stripe, with the public business name "Shaper Assistant", support email support@shaperassistant.com and website https://www.shaperassistant.com.
- **Managed Payments application:** 2026-12-21. He pressed Continue setup, chose Prebuilt checkout and then New integration, and the page read **"Ready to use"**. There was no review wait.
- **Inside the sandbox "Shaper Assistant test":** Managed Payments also read **"Ready to use"**. That is **case (a), already on**. Plan 24-05 can run its test checkouts with Managed Payments itself; the Stripe Tax stand-in of D-21 is not needed.
- **The message to Stripe:** sent 2026-12-21 through Stripe's support chat, one question at a time. All twelve replies were filed on the answers page by the orchestrator (commit `db4850c9`) before this task ran. Question 12, on discount codes, was added by the founder.
- **The key:** saved by the founder in Vercel as `STRIPE_SECRET_KEY`, Development only. No agent saw it.

## What differed from the checklist (so the checklist can be corrected)

1. **Stripe's new sign-up did not ask for bank details or a support email up front.** Step 2 of Sitting 1 expects both.
2. **The button is Continue setup, not Get Started.** Step 3.
3. **Stripe would not carry on until a product was made by hand.** He made one on the live account: "Shaper Assistant subscription", software for personal use, $6 a month. It is not part of the catalogue, which keeps its own products `shaper_low` and `shaper_high`. **It is to be switched off at go-live (Phase 32).** This is on the answers page under "Where things stand"; it has no to-do of its own yet.
4. **Stripe then asked how checkout would be built:** Prebuilt checkout, then New integration.
5. **There was no review:** the status was "Ready to use" straight away, on the live account and in the sandbox.
6. **Vercel lists the key as type Secret**, though the checklist says Sensitive off and expects Config. See the deviations below: it works, and nothing needs saving again.

## The key, by name alone (SC4)

| Environment | What the listing showed |
| --- | --- |
| Development | `STRIPE_SECRET_KEY`, type Secret, Development |
| Preview | no Stripe name |
| Production | no Stripe name |

Each of the three listings held its header row and `DATABASE_URL`, so none was an empty answer. The two count checks (`grep -c '^STRIPE'` on Preview and on Production) each printed 0.

## The runs in the sandbox, in the order they happened (all 2026-12-21)

Every run printed `key: sk_test (test mode)`.

| # | Run | Exit | Closing line |
| --- | --- | --- | --- |
| 1 | The check on the empty sandbox | 1, as expected | 0 of 2, 0 of 8, 0 of 2; ten `missing:` lines; `The founders portal setup can't be planned: no price was found for founders_low_month, founders_low_year, founders_high_month, founders_high_year.` |
| 2 | The making run | 1 (0 was expected) | 2 products, 8 prices and 2 portal setups made; then `portal setups: 0 of 2 as expected` and `differs: portal setup founders (bpc_1UpHVjGzfZJVvc42WERLqa8b): the prices listed for shaper_low, the prices listed for shaper_high` (and the same for normal, `bpc_1UpHVjGzfZJVvc42O6fBUdc9`) |
| 3 | The check again, read-only | 1 | the same two `differs:` lines |
| | The fix, commit `b66424fe` | | |
| 4 | The check, with the fix | 0 | `catalogue as expected: 2 products, 8 prices, 2 portal setups; livemode false on every object` |
| 5 | The making run a second time | 0 | `nothing to change`, then `catalogue as expected: 2 products, 8 prices, 2 portal setups; livemode false on every object` |

Stripe refused nothing the script sent. Nothing in the sandbox was made or changed after run 2.

## Task Commits

1. **Task 1: the founder's first sitting**: his own work in Stripe and Vercel; the replies were filed by the orchestrator in `db4850c9`.
2. **The read-back fix (a deviation, below)**: `b66424fe` (fix).
3. **Task 2: the page**: `5ecf97e3` (docs), touching only `24-STRIPE-ANSWERS.md`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The script reported both plan-changing setups as wrong when they were right**
- **Found during:** Task 2, step 3 (the first making run)
- **Issue:** The Customer Portal setups are Stripe's pages where a paying shaper changes plan. The script made both correctly, then read them back and said every price in them differed, and ended with exit 1. Stripe leaves a setup's list of prices out of its answer unless it is asked for by name, and the script read the missing list as an empty one. The rehearsal in plan 24-01 did not catch it, because its stand-in for Stripe always returned the list.
- **What was done first:** Stopped and reported, with no edit, as the plan says for anything the script gets wrong. One more read-only check was run to see whether it was a passing fault (it was not). The orchestrator then ruled that the fix be made inside this plan, as its own commit with tests.
- **Fix:** The read now asks Stripe for the list by name (`data.features.subscription_update.products`). A list Stripe did not hand back is now kept as "not handed back", said in one plain line, and no repair is planned for that setup; before, a repair would have been sent on every run to a setup that was right. The turning of Stripe's answer into the plan's plain shape moved from the script into `lib/billing/portal-configs.ts` so it can be tested.
- **Tests:** eight new ones. A stand-in for Stripe's list now behaves as the real one did (no list unless asked). Two of them were seen to fail when the request stopped naming the list, and pass with it.
- **Gates:** `npx vitest run lib/billing`: 5 files, 548 tests, all passing. `npx tsc --noEmit -p tsconfig.json`: exit 0. `eslint` on the three touched files: exit 0. The whole unit suite was not run for this fix; the change is inside `lib/billing/` and the script.
- **Proof against the real Stripe:** run 4 (the check, exit 0) was made with the fix in place and before it was committed, so the commit holds a fix already seen to work; run 5 followed the commit.
- **Files modified:** scripts/stripe-catalog.ts, lib/billing/portal-configs.ts, lib/billing/portal-configs.test.ts
- **Commit:** `b66424fe`

**2. [Ruling] The key's type in Vercel is Secret, not Config**
- **Found during:** Task 2, step 1
- **Issue:** The plan's acceptance line expects `STRIPE_SECRET_KEY | Config | Development`. The listing shows `Secret`.
- **What was done:** Carried on to the read-only check, which is the plan's own test for this: the key reached the script and printed `sk_test`. The orchestrator ruled it accepted. D-18's trap (a Secret pulled into a file comes back blank) does not apply, because no agent or script pulls this key; they are handed it by `vercel env run`. Section 7 of the page says so. The founder does not need to save it again.

**3. [Record] The page holds five runs and a fix, not the plan's four runs**
- The plan expected: check fails, make, check passes, second run changes nothing. What happened is recorded as it happened, with every exit code.

**4. [Record] The orchestrator's adjustments to step 6**
- Section 1's three lines were already filled by the orchestrator and were not touched. The SC1 row stays Open with a new reason (the replies are filed; plan 24-06 closes the page). The application line records "Ready to use" on both the live account and the sandbox.
- `grep -c 'fills this'` prints 5, as the plan expects: the five slots of plans 24-05 and 24-06 are untouched.

**5. [Record] The commit trailer names Claude Fable 5.2**
- The orchestrator's prompt gave another model's name for the trailer. The plan says the trailer carries the executor's own model, as plan 24-03's commits do, so these three commits name the model that wrote them.

## Left as found, for whoever owns it

- **Section 11 of the answers page** still says "SC1 stays open until they are filed" under Stripe's replies, and still lists "Managed Payments checkouts: repeat them once approved, if the sandbox could not run them". Both are now out of date (the replies are filed; the sandbox has Managed Payments on). They are not this plan's slots; plan 24-06 closes the page.
- **The stray live product** ("Shaper Assistant subscription", $6 a month) needs switching off at go-live. It is written on the page; a dated to-do for Phase 32 would make it harder to forget.
- **`24-FOUNDER-CHECKLIST.md`** was not edited; the six differences above are what to correct in it.

## Deferred Issues

None.

## Known Stubs

None.

## For the plans that follow

- **24-05 (test checkouts):** the sandbox showed **case (a)**: Managed Payments is on. Run the checkouts with `managed_payments` switched on; no stand-in. The eight lookup keys all resolve to switched-on prices.
- **24-06 (the portal):** the two setups exist as `bpc_1UpHVjGzfZJVvc42O6fBUdc9` (normal) and `bpc_1UpHVjGzfZJVvc42WERLqa8b` (founders); find them by their mark, not by these ids.
- **Phase 29:** when the server reads portal setups from Stripe and needs the prices a setup lists, it must ask for the list by name (`portalSetupsListParams` in `lib/billing/portal-configs.ts` does) and turn the answer with `observedPortalSetup`. To open the portal it only needs a setup's id and mark, which come back unasked.
- **Anything else that reads a list back from Stripe:** a field the SDK's types mark as optional may be one Stripe leaves out unless asked. Read a missing one as "not handed back", not as empty.

## Self-Check: PASSED

- `24-STRIPE-ANSWERS.md`, `scripts/stripe-catalog.ts`, `lib/billing/portal-configs.ts` and `lib/billing/portal-configs.test.ts` exist and carry the changes above.
- Commits `b66424fe` and `5ecf97e3` are on `turn-on-pro`, after `db4850c9`.
- The page holds nothing that looks like a key; `git status --short -- app components public proxy.ts next.config.ts scripts lib` prints nothing.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched. Nothing was pushed.
