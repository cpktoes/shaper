---
phase: 24-stripe-confirmed-and-set-up-in-test-mode
verified: 2026-12-22T03:30:00Z
status: passed
score: 4/4 success criteria verified (SC2's California-rate half time-gated to 2027-01-01 and SC1's open sub-questions carried, both recorded and accepted)
behavior_unverified: 0
overrides_applied: 0
re_verification: false
carried_items:
  - item: "SC2 California half: the real California rate, read back from a checkout made on or after 2027-01-01"
    owner: "to-do 2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md (founder + agent)"
  - item: "Stripe could not answer: 0.7% Billing fee on tax / fees returned on refund (Q2); cancellation email (Q4); EU/UK immediate-access consent and US renewal terms at checkout (Q7); discount survival on plan change (Q12)"
    owner: "24-STRIPE-ANSWERS.md section 11 (founder asks again; Phases 29, 31; to-do free-accounts-and-discount-codes)"
  - item: "A change of plan in the portal bills nothing on the day while its screens promise a charge"
    owner: "to-do 2026-12-21-change-of-plan-bills-a-year-late-under-the-portal.md (Phases 29-30)"
  - item: "Founders' portal choices after day 60 offer the wrong prices both ways (review WR-01)"
    owner: "to-do 2026-12-21-founders-portal-choices-after-day-60.md (Phase 30)"
  - item: "Account check before a live catalogue run; replacing a price strips the lookup key from live plans (review WR-02, WR-03)"
    owner: "to-do 2026-12-21-safeguards-before-the-live-stripe-catalogue-run.md (Phase 32)"
  - item: "Hand-made live product 'Shaper Assistant subscription' to archive at go-live"
    owner: "to-do 2026-12-21-switch-off-the-hand-made-live-stripe-product-at-go-live.md (Phase 32)"
---

# Phase 24: Stripe Confirmed and Set Up in Test Mode - Verification Report

**Phase Goal:** Before any code leans on it, the founder knows Stripe Managed Payments will sell Shaper Assistant for him and how a founder's price lives in Stripe, and Stripe's test mode holds every price, with nothing on the live site changed.
**Verified:** 2026-12-22
**Status:** passed (goal met, with recorded and accepted carry-overs; see "Verdict on the carry-overs")
**Re-verification:** No, initial verification

## Requirements

Phase 24 maps no requirement ids. ROADMAP.md says "Requirements: None of its own" and REQUIREMENTS.md line 129-131 says the same (groundwork for Phases 29 and 30). No orphaned requirements.

## What I ran myself

| Check | Result |
|-------|--------|
| `npx tsc --noEmit -p tsconfig.json` | exit 0, no output |
| `npx vitest run lib/billing lib/shop` | 27 files, 965 tests passed. (`lib/billing` alone: 5 files, 607 tests; the page's section 12 still says 548, from before the review fixes) |
| `npm run lint` | 0 errors, 3 warnings, all unused-variable names in two older `lib/shop/` test files that predate the phase |
| `git log b628be4b..HEAD -- app components public proxy.ts next.config.ts` | prints nothing: no commit of the phase touched the live site's code |
| Search of `app/`, `components/`, `lib/`, `proxy.ts`, `next.config.ts` for an import of `stripe` | only `scripts/stripe-catalog.ts`, `scripts/stripe-test-checkout.ts` and `lib/billing/stripe-isolation.test.ts` (the test that enforces this) |
| Search of `app/`, `components/`, `proxy.ts`, `next.config.ts` for a `STRIPE_` name | one hit, `components/3d/board-scene.ts`: `STRIPE_PAIR_SLOPE_DEG`, a zebra-stripe angle, unrelated |
| `git diff --stat b628be4b..HEAD` outside `.planning` | 14 files: the five `lib/billing` sources and tests, two scripts, `package.json` (stripe pinned exactly at 23.4.0), the lockfile, and a 3-line change to `lib/shop/shop-source.test.ts`. No page, route or component |

Not run, by instruction: anything that talks to Stripe or Vercel, Playwright, `npm run build`, `npm test`. The orchestrator reports `npm test` green (351 files, 17,592 passed, 2 skipped), the sandbox `--check` exit 0 ("catalogue as expected: 2 products, 8 prices, 2 portal setups; livemode false on every object") and `read` on checkouts B and D exit 0 with B's bank check "authenticated" from its own charge. I took those as given; I did not see them.

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC1 | The founder has a written answer on whether Managed Payments will be the legal seller for a US sole proprietor in California: its fee, countries, which receipts and reminders it emails itself, whether it allows the 14-day refund rule; and the fallback (Stripe Tax + California sales-tax registration) is written out | VERIFIED | `24-STRIPE-ANSWERS.md` section 2 files twelve replies from Stripe's support chat, each quoted whole and each followed by "What Stripe's public pages say" so a reader sees where the reply adds or disagrees. Q1: eligible, GA since 2026-04-22, account "Ready to use". Q2: the fee stack (2.9% + 30c, 3.5% on tax-inclusive total, 0.7% Billing) worked through in section 3 into what the founder keeps for all eight prices (e.g. $6 gives $5.27; I re-derived 0.929 x price - 30c against the table and it agrees). Q3: 195+ buyer countries, nine excluded by name, 80+ with tax handled. Q4: always-sent emails vs dashboard-switched ones. Q5: Stripe does not restrict the seller's own refund policy, but Stripe/Link may refund on its own within 60 days and cannot be opted out of. Section 5 writes both no routes out (California seller's permit + Stripe Tax 0.5%, US only; or UK VAT / EU OSS everywhere) with the not-advice line. The seller verdict is a yes, and the sandbox runs back it (below). Four sub-answers Stripe could not give are listed with owners in section 11; none of them is the yes-or-no the criterion asks for |
| SC2 | Test mode holds both tiers monthly and yearly at $6/$48 and $15/$120, and a throwaway test checkout adds the right tax for a California, a UK and an EU address and passes a test card that asks for the bank's extra check (planning note: California is $0 before 2027-01-01; repeat after, D-17) | VERIFIED (California rate time-gated) | Prices: `lib/billing/stripe-catalog.ts:68-75` holds exactly 600/4800/1500/12000 cents plus 300/2400/750/6000 for the founders' set, each on `shaper_low` / `shaper_high`, tax-exclusive, `txcd_10103000`; 607 billing tests pass. The page records five catalogue runs in the sandbox (run 4 and 5 exit 0; the orchestrator re-ran `--check` after the review fixes, exit 0, livemode false on every object). Checkouts (section 8, all on Managed Payments, `managed payments: true` read back from Stripe): B, UK, $48.00 + $9.60 = 20.00%; C, Germany, $15.00 + $2.85 = 19.00%; A and D, San Francisco, $0.00. The bank's check is `authenticated` per Stripe on B and C. The read-back code reads it from the charge (`scripts/stripe-test-checkout.ts:396`, `three_d_secure?.result`) and tax from `total_details.amount_tax` (line 318), so these are Stripe's figures, not the tool's own. California $0.00 is correct under SB 122 until 2027-01-01 and proves only the wiring, as the criterion's own planning note says; the dated to-do holds the exact commands |
| SC3 | The founders' offer is tried in test mode (3 months free with no card, then $3/$24 or $7.50/$60) and the recipe, including how the half price survives a change of plan, is written down for the founders' phase (planning note: the app grants the 3 months, so Stripe is tried at "start paying now") | VERIFIED, with a money finding carried | Case D: plain new checkout at `founders_low_month`, no trial, paid $3.00, plan reads back on that price. Portal run (section 8): the founding shaper's portal opened with the founders' setup listed only $3.00, $7.50, $24.00, $60.00; the plan was moved three times; Stripe's own read-back says `every price is a founders' price: yes`, with the events `founders_low_month` to `founders_high_month` to `founders_high_year` and a waiting move to `founders_low_year`. A normal buyer's portal listed only $6/$48/$15/$120. So half price survives a change of tier and billing period because it is four prices of its own (D-08), which is exactly the recipe's claim. Section 9 gives the seven steps, what the run showed for each, the two guard functions in `lib/billing/founders-guard.ts` (tested), the fallback if the portal cannot make a move, and what Phase 30 must still decide. The recipe is honest about what it does not prove: nothing was charged on the day of any of the three changes while two screens promised $127.09 and $48.88, and the wrong setup offers the wrong prices, so the server's choice of setup is the only guard. Those are written as findings and to-dos for Phases 29-30, not hidden |
| SC4 | Stripe's test keys stay on the founder's machine and the development database; the live site has no Stripe key and behaves exactly as before | VERIFIED | I confirmed in code: no commit of the phase touched `app/`, `components/`, `public/`, `proxy.ts` or `next.config.ts`; Stripe's library is imported only by two scripts (isolation test enforces it); no `STRIPE_` name in live code; no key in any tracked file I read (the only key-shaped string in the phase's history is a 14-character test fixture, per 24-SECURITY.md). The test tool has no live path and refuses `--live` and every live-class key before Stripe's library loads (`lib/billing/test-checkout.ts`, `scripts/stripe-test-checkout.ts`); the catalogue script refuses a live key without `--live` and `--live` with a test key. Vercel's listings (key under Development only, Secret type; no Stripe name in Preview or Production) rest on the recorded names-only runs in sections 7 and 12; I did not and may not re-run them (the security audit also lists them as unverified by the auditor) |

**Score:** 4/4 verified.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `lib/billing/stripe-catalog.ts` + test | Eight prices, two products, lookup keys, diff/plan logic, key guard | VERIFIED | 446 lines, real figures, 607 billing tests passing |
| `lib/billing/portal-configs.ts` + test | Two portal setups, one per price set | VERIFIED | 433 lines; exercised by the sandbox run, which made and read back both setups |
| `lib/billing/founders-guard.ts` + test | Who is offered which price; which portal setup a plan opens | VERIFIED (not wired to any page, by design) | Pure; accepts only tier and interval from fixed lists. Known gap WR-01 carried to Phase 30 |
| `lib/billing/test-checkout.ts` + `scripts/stripe-test-checkout.ts` | Sandbox tool: open checkouts and portal, read results back | VERIFIED | Reads tax and bank-check result from Stripe objects; refuses live keys |
| `scripts/stripe-catalog.ts` | Re-runnable make and `--check` | VERIFIED | Ran in the sandbox five times; second making run changed nothing |
| `24-STRIPE-ANSWERS.md` | The phase's main deliverable | VERIFIED | 777 lines; sections 1-12 complete, every external fact dated and sourced, "docs don't say" used where true |
| `24-FOUNDER-CHECKLIST.md` | Steps for the founder's sittings | VERIFIED | Present, 92 lines |
| January California to-do | Dated carry for SC2 | VERIFIED | Present with exact commands and the closing step |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| Price list | Sandbox | `scripts/stripe-catalog.ts` make + `--check` | WIRED | Five recorded runs and the orchestrator's re-check after the fixes |
| Founders' lookup key | Portal setup | `portalSetForLookupKey` | WIRED in the test tool only | Proven in the sandbox that the setup is the guard; no app caller yet (Phase 29) |
| Test key | Scripts | `vercel env run --` | WIRED | Scripts print only the key's class; Stripe error text goes through `redactStripeKeys` |
| Stripe SDK | Live site | none | NOT WIRED, as required | Isolation test and my own search agree |

### Data-Flow Trace

Not applicable: no component renders dynamic data in this phase.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Billing and shop suites | `npx vitest run lib/billing lib/shop` | 965 passed | PASS |
| Type check | `npx tsc --noEmit` | exit 0 | PASS |
| Lint | `npm run lint` | 0 errors, 3 pre-existing warnings | PASS |
| Live site untouched | `git log b628be4b..HEAD -- app components public proxy.ts next.config.ts` | empty | PASS |

### Probe Execution

None declared by the phase.

### Anti-Patterns Found

No `TBD`/`FIXME`/`XXX` markers were introduced in the phase's code files I scanned (a debt-marker grep over the billing files and the two scripts). The code review (`24-REVIEW.md`: 0 critical, 9 warnings, 6 info) was acted on: seven fixed with commits (WR-04 to WR-09, IN-01), WR-01 to WR-03 deferred to to-dos with owners, IN-02 to IN-06 left open as info.

| File | Finding | Severity | Impact |
|------|---------|----------|--------|
| `lib/billing/founders-guard.ts` | WR-01: a founding shaper on the normal High price maps to the normal portal setup, whose Low tier is $6 | Warning (carried, Phase 30) | No caller exists yet; cannot reach a buyer |
| `lib/billing/stripe-catalog.ts` | WR-02: replacing a price moves its lookup key and strips it from plans on the old price | Warning (carried, Phase 32) | Matters only against live subscriptions |
| both scripts | WR-03: key's account not checked | Warning (carried, Phase 32) | Matters only for a live run |
| `lib/billing/portal-configs.ts:83` | `create_prorations` is re-applied by the next catalogue run, so the change-of-plan fix has to be made in this file | Info for Phase 29 | Noted in the to-do |

## Verdict on the carry-overs

The question put to me: do the recorded, accepted items leave the goal met, met with gaps, or not met?

**Met.** The goal has three limbs and each has evidence beyond the SUMMARYs:

1. *The founder knows Stripe will sell for him.* A written yes from Stripe (eligible, account "Ready to use"), backed by the stronger evidence that four real Managed Payments checkouts were made and paid in the sandbox with `managed payments: true` read back from Stripe.
2. *The founder knows how a founder's price lives in Stripe.* Four prices of their own on the same two products, held through three changes of plan, with the portal setup chosen by the server as the only guard. This is written as a recipe and the guard is unit-tested.
3. *Test mode holds every price; the live site is unchanged.* Eight prices read back with livemode false; no live-site file touched; Stripe imported nowhere a page can reach.

What stays open does not change that reading, but it is real, and I would not describe the phase as having nothing outstanding:

- **SC2's California rate** is time-gated by law (SB 122 starts 2027-01-01). The criterion's own planning note accepts $0 now. It is a dated to-do, not a gap in the phase.
- **Four things Stripe could not answer** are open questions with named owners. None of them is the yes-or-no SC1 asks for. Two of them (the EU/UK 14-day consent at checkout, and Link's own plan-changing page) bear on legal compliance and on the founders' guard, and must close before Phase 29 builds BILL-08 and before Phase 30 invites founders to pay. They are carried with owners and are not hidden.
- **The change-of-plan billing finding** is a real money bug in the *recipe's* billing timing (a year-late charge; screens promising a payment not taken). The phase did its job by finding it in test mode before any real money; it is a to-do for Phases 29-30, and the recipe states plainly that it is proven for which price a plan lands on and not for when money for a move up is collected.

## Evidence limits

- The sandbox runs (catalogue runs, four paid checkouts, the three plan changes) are recorded in `24-STRIPE-ANSWERS.md` and re-checked by the orchestrator for the catalogue and checkouts B and D. I could not re-run anything against Stripe. The portal list contents and checkout screens (links 1-4, the confirm screens, the absence of a 14-day consent) are the founder's own reading of his screens, copied by the orchestrator; Stripe's read-back (subscription state, events, bills) corroborates the plan moves and the charges but not what the screens said.
- Vercel's environment listings rest on the recorded runs, as above.
- Stripe's twelve replies are filed "word for word" on the founder's and orchestrator's attestation; I have no second copy to compare.
- The page's section 12 test counts (548 billing tests, 17,533 total) are from before the review fixes; they are now 607 and 17,592. A harmless staleness, not a defect.
- ROADMAP.md still reads "SC1 stays open until Stripe's written answer is filed" in the plan summary line and shows the progress row as "6/6, In Progress"; the answer is now filed. Bookkeeping for the orchestrator to update on completion.

## Human Verification Required

None that blocks the phase. The one dated human step is the January California repeat (the to-do above).

## Gaps Summary

No gaps against the phase goal. Carried items are listed in the frontmatter with owners.

---

_Verified: 2026-12-22_
_Verifier: Claude (gsd-verifier)_
