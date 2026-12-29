---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
verified: 2026-12-29T15:28:25Z
status: passed
score: 5/5 must-haves verified (one by an override)
behavior_unverified: 0
overrides_applied: 1
overrides:
  - must_have: "The shaper is emailed a receipt for every charge and a notice when a card fails; a failed card keeps the tier for a grace window before the account drops to Free"
    reason: "Stripe sends both (D-08, D-10). The sandbox sent none. The founder ruled on 2026-12-28 that a real receipt is read before selling opens to everybody; it is on the go-live list with the live settings."
    accepted_by: "the founder, by D-10"
    accepted_at: "2026-12-28"
human_verification:
  - test: "Criterion 4, the emails half (BILL-06). Say that the receipt and failed-card emails are carried to go-live, or ask for them to be seen with test money now."
    expected: "Either an override on criterion 4 (suggested in the report), or a receipt and a failed-card email read."
    why_human: "The app sends neither (D-08, D-10). Both rest on Stripe's settings, and no email has been read by anyone."
  - test: "A computer left with the app already in front while a plan is bought on another device."
    expected: "The founder accepts that it shows the new plan only after switching away and back, or a reload; or asks for more."
    why_human: "The app checks only when a tab or window comes to the front (components/billing/plan-return.tsx:183-185). Whether that meets 'within seconds on every device' is his call."
  - test: "A shaper who moves up and then asks for a refund inside the 14 days: decide whether both charges go back."
    expected: "A ruling that says what 'in full' covers after a move up, written beside D-07 and D-12."
    why_human: "The app applies no refund rule; the founder refunds by hand. D-12 gives the move up no days of its own and says nothing about its charge."
  - test: "unverified-prohibition, human review recommended: the process prohibitions of plans 29-03, 29-08 and 29-09 (no agent typed a card, opened a Stripe link, refunded or changed a dashboard setting; no real money moved)."
    expected: "The founder confirms this matches what he saw at both sittings."
    why_human: "Code and tests cannot show who pressed what."
deferred:
  - truth: "The real database has the plan columns (migration 0023)"
    addressed_in: "Before the next push of this branch (founder), then Phase 32"
    evidence: "todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md, first section; 29-SECURITY.md W-1"
  - truth: "A real receipt is read, and the live Stripe account sends failed-card and expiring-card emails"
    addressed_in: "Phase 32"
    evidence: "D-10 in 29-CONTEXT.md; the go-live to-do (Phase 32). The ROADMAP's Phase 32 success criteria name neither."
  - truth: "Live keys, webhook address and signing secret on Production; production build; real phone; declined move up; dispute"
    addressed_in: "Phase 32"
    evidence: "Phase 32 success criteria 1, 2 and 4; the go-live to-do"
  - truth: "Terms, privacy page and FAQ describe paying"
    addressed_in: "Phase 31"
    evidence: "Phase 31 success criteria 1-3; 29-WORDS.md"
---

# Phase 29: Paying, Verification Report

**Phase Goal:** A signed-in shaper can buy a plan, move up to EPIC, update a card and cancel entirely in the app, the tier unlocking within seconds, all with test money, behind the switch, with no real card taken.
**Status:** human_needed. No gap was found in the code. One criterion (4) is only half provable, and there are small things only the founder can settle.
**Re-verification:** No, initial verification. HEAD 6945da98, branch turn-on-pro.

## After the verification (the orchestrator, 2026-12-29)

The verifier's status was human_needed, for the four items in the frontmatter. How each stands:

1. **Emails:** already the founder's ruling (D-10), so carried to go-live by the override above. No email has been read by anybody.
2. **A screen left in front:** a known limit, on the go-live list. The founder has been told, not asked.
3. **Refund after a move up:** both payments go back, as suggested to him; taken from "use all suggested words", and he was told so.
4. **Who pressed what:** at both sittings he typed the cards, pressed Refund and changed the settings himself (29-SANDBOX.md).

Items (g) and (h) of the agreement words were settled the same day (quick 261229-bwb).

## What was run

- `npx vitest run lib/billing lib/entitlements lib/db/{billing-writes,account-deletion,ownership,board-limits-source}.test.ts lib/account lib/clerk-webhook.test.ts lib/contact components/billing components/account lib/pricing lib/auth components/locks --maxWorkers=2`: 62 files, 3,972 tests, all passed.
- No Playwright, build or server (another run was using the folder). Browser specs cited below were read by name, not run. No Stripe, Clerk, Neon or Vercel request, and no env file read.

## Success criteria

| # | Criterion (short) | Status | Evidence |
|---|---|---|---|
| 1 | Buy monthly or yearly in Stripe's checkout, tax added, terms and tick first, consent kept | VERIFIED | `lib/billing/checkout.ts`: plan from a fixed list, price checked against the tier table, consent row written before the checkout is made, `managed_payments` at line 114. `checkout.test.ts:86`, `:135`. Words: `billing-copy.ts` (`agreementWords`, with "I agree, and I ask for my plan to start now."). Window: `components/billing/agreement-window.tsx`, mounted at `app/layout.tsx:213`. Seen with test money: GOOD by month and by year bought, UK tax on a yearly bill, consent rows counted (29-SANDBOX.md) |
| 2 | Unlocked within seconds on every signed-in device, no sign-out | VERIFIED, with one limit | Server: `refreshMyPlan` (`app/actions/billing.ts:495`), `sync.ts` `syncFromStripe`, webhook route `app/api/webhooks/stripe/route.ts`, reader `lib/entitlements/reader.ts:264-277`. Browser: `components/billing/plan-return.tsx` (five reads on return, a channel to other tabs, a stamp check on coming to front). Rules unit-tested in `plan-return-rules.test.ts`; specs r3, r4, r5 in `e2e/billing.spec.ts` cover other tabs and coming to front (not run here). Seen: a second browser on the same Mac unlocked. Limit below |
| 3 | Move up with the right charge, update card, cancel; no move down or period switch; kept to period end; boards kept | VERIFIED | `move-up.ts` (target is always the higher plan, same period; consent first; no amount computed). `portal.ts` opens only the `manage` setup, where `portal-configs.ts` has plan changes off. `end of period`: `reader.ts:171-195`, `reader.test.ts:277-281` (one second either side). Buttons: `your-plan-page.tsx`, reached from the avatar menu (`nav-auth-control.tsx`) and the pricing page (`pricing-view.tsx:90`). Seen: 8.99 shown and charged in the app; card changed; cancel and reactivate |
| 4 | Receipt for every charge, notice on a failed card; grace window then Free | UNCERTAIN (WARNING, human decision) | Grace half VERIFIED; email half not provable. See below |
| 5 | Refund by the founder in Stripe's dashboard; app drops the account by itself; renewal not refunded | VERIFIED (app side) | `webhook.ts:230-328`, `end-plan.ts` (only the plan that charge paid for), `webhook.test.ts:386-503`. Refund time kept (`billing-writes.ts` `noteRefundStatement`) and the founder's note says if refunded before. The words say "of your first payment". Once per shaper and no renewal refunds are his rule by hand, as the criterion says. Seen: full refund, plan cancelled two seconds later by the app |

**Score:** 4/5 (criterion 4 not counted).

### Criterion 4, exactly

- **Proved in code and tests:** a failed card keeps the plan 14 days from the first failed bill, then Free (`reader.ts:140`, `:182-186`; `reader.test.ts:332-401`). The strip on design pages and above the rack (`card-failed-strip.tsx`, `app/design/layout.tsx:56`, `app/page.tsx:79`). The app writes no email to a shaper.
- **Seen with test money:** a renewal bill left unpaid, the plan `past_due`, the strip and the date 14 days out, then a new card paying it. Stripe's next try was 3 days later.
- **Never seen:** day 14 actually arriving (unit tests only).
- **Rests on Stripe:** receipts and invoices (Stripe says always, not switchable, 24-STRIPE-ANSWERS.md question 4; a sandbox does not send them). Failed-card and expiring-card emails (switched on in the sandbox by the founder's account of it, not read back; still to be set on the live account). Whether the receipt carries the renewal terms and how to cancel (Stripe's chat said yes; 29-STRIPE-REPLY.md).
- **Nobody has seen:** any email at all, receipt, failed-card or other (29-SANDBOX.md part 8: "no emails came").

This looks intentional (D-08, D-10). To accept it as carried, add to this file's frontmatter:

```yaml
overrides:
  - must_have: "The shaper is emailed a receipt for every charge and a notice when a card fails; a failed card keeps the tier for a grace window before the account drops to Free"
    reason: "Stripe sends both (D-08, D-10); the sandbox sends none; a real receipt and the live settings are checked in Phase 32"
    accepted_by: "{the founder}"
    accepted_at: "{time}"
```

### The limit on criterion 2

A tab checks for a new plan only when it comes to the front (`visibilitychange` and `focus`), at most once in 30 seconds. A device with the app already in front, and left there, is not redrawn until the shaper switches away and back or reloads. The ordinary case (picking up the other device) is covered.

## Requirements

All seven are claimed by at least one plan; none is orphaned. REQUIREMENTS.md still shows them Pending.

| Requirement | Verdict | Note |
|---|---|---|
| BILL-02 | SATISFIED (test money) | Criterion 1. EPIC was never bought as a first purchase through the app; same road, another price name |
| BILL-03 | SATISFIED | Criterion 2, with its limit |
| BILL-04 | SATISFIED | Criterion 3. A yearly move up was made only through the test tool's link (84.78), not the app's own button |
| BILL-05 | SATISFIED | Criterion 3. The end of a cancelled period was never watched at Stripe (unit-tested) |
| BILL-06 | NEEDS HUMAN | Grace window satisfied; emails unseen |
| BILL-08 | SATISFIED | Consent words, version and row; kept after the account is deleted (`account-deletion.test.ts`). The words' wording items (g) and (h) are to be settled before the first real yes |
| BILL-09 | SATISFIED (app side) | Criterion 5 |

## Wiring and supporting checks

| Link | Status |
|---|---|
| Choose button, window, `startCheckout`, `startCheckoutFor`, Stripe | WIRED |
| Stripe's message, signature check, `syncFromStripe` or `endPlanOfCharge`, account record | WIRED |
| Account record, one reader, locks; paid plan and grant take the better | WIRED |
| Both account-deletion roads end the plan first (`app/actions/account.ts`, `app/api/webhooks/clerk/route.ts`); the delete box says so | WIRED (seen for the in-app road) |
| Sign in or up stays on the page (`sign-in-dialog.tsx`, `stay-on-page.ts`) | WIRED; the founder saw Clerk's real card do it |
| Stripe's pages in a new tab (`stripe-tab.ts`, dc70b4c5) | WIRED; seen on a Mac, not a phone |
| Migration `drizzle/0023_billing.sql` | Adds only; in the journal |

- **Data flow:** Your plan, the strip and the locks all read the account's own record, which only Stripe's answer writes. The browser supplies no price, amount, customer or account.
- **Debt markers:** no TBD, FIXME, XXX, TODO or HACK in the 125 files the phase range changed outside `.planning`.
- **Pages and pictures:** no file under `content/` and no picture baseline changed.
- **Probes:** none declared.
- **Secrets:** no key or signing secret value in the phase folder, the to-dos or the quick task.
- **Prohibitions:** 56 across the eleven plans, all judgment tier. Non-authoritative judge verdict: none found broken. The code ones are held by tests in the run above or by the source read here. The process ones are flagged `unverified-prohibition, human review recommended`.

## Carried, and where written

| Item | Written in |
|---|---|
| Migration 0023 on the real database before the next push | go-live to-do; 29-SECURITY.md W-1 |
| Live Stripe settings, webhook address, signing secret, live key, catalogue run | go-live to-do; Phase 32 SC 2 |
| Real receipt read; emails | D-10; go-live to-do. Not in Phase 32's success criteria: fold the to-do into its plans |
| Real phone, declined move up, dispute, deletion from Clerk's side, founder's note arriving, sign-up code not in spam, a month running out by itself | go-live to-do; 29-SANDBOX.md "WALK: open items" |
| California tax from 2027-01-01 | its own to-do |
| Privacy and terms sentences (the terms still say payments are not refundable) | 29-WORDS.md; go-live to-do (Phase 31) |
| Agreement words (g) price promise and (h) whom to ask for a refund | 29-WORDS.md; go-live to-do |
| IN-06, IN-07, UF-10 | 29-REVIEW.md, 29-SECURITY.md; go-live to-do |

**Written nowhere as open (small):** the yearly move up through the app's own button; a first purchase of EPIC through the app; day 14 of a failed card and the end of a cancelled period, as not watched live (LAUNCH-01 names "cancel, re-lock, a declined renewal", which may cover them); the already-in-front device above; the refund after a move up.

## Gaps

None found. The status is human_needed because of criterion 4's unseen emails and the items in the frontmatter.

---

_Verifier: Claude (gsd-verifier)_
