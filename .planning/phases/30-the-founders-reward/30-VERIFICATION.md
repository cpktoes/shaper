---
phase: 30-the-founders-reward
verified: 2027-01-01T09:58:22Z
status: passed
score: 7/7 must-haves verified
behavior_unverified: 0
overrides_applied: 0
deferred: # Launch-day work. Each is a named Phase 32 step (32-GO-LIVE.md), not a gap.
  - truth: "The real accounts are marked as early users on production, read back, and an account made after the launch moment is not"
    addressed_in: "Phase 32, plan 32-11 (go-live steps 10, 27, 28, 31)"
    evidence: "32-GO-LIVE.md: a first look, the look before marking, the marking run, and the move of the launch moment just after plans go on, with its read-back"
  - truth: "The production database holds the early users' columns (migration 0024) before the new code is pushed"
    addressed_in: "Phase 32, plan 32-11 (go-live steps 7 to 9)"
    evidence: "32-GO-LIVE.md: look, add what paying needs, look again"
  - truth: "On the live site a card that keeps failing does not end the plan before the 14 days are over"
    addressed_in: "Phase 32, plan 32-11 (go-live step 1)"
    evidence: "32-GO-LIVE.md step 1: three tries at 3, 5 and 7 days, past due meanwhile, cancel only after the last"
  - truth: "The half prices exist in live Stripe and plans are switched on"
    addressed_in: "Phase 32, plan 32-11 (go-live steps 21, 29, 30)"
    evidence: "32-GO-LIVE.md: the prices made in Stripe, SHAPER_TIERS_LIVE set to 1, Pricing looked at signed out"
  - truth: "A real purchase works, and Stripe's own Link page lets no buyer change the plan or its price"
    addressed_in: "Phase 32, plan 32-11 (go-live steps 37 to 39)"
    evidence: "32-GO-LIVE.md: a purchase from a new account, four checks including the Link page, a full refund. 30-SITTING.md records nothing about Link's page"
  - truth: "The old Pro tags are cleared in Clerk"
    addressed_in: "Phase 32, plan 32-11 (go-live step 34)"
    evidence: "32-GO-LIVE.md step 34. Nothing waits for it: from the launch moment a tag gives no plan"
---

# Phase 30: The Early Users' Reward. Verification Report

**Phase goal:** Everyone with an account before billing goes live is an early user: 1 free month of GOOD, then half price kept while the plan never lapses, and every board kept.
**Verified:** 2027-01-01, on branch `turn-on-pro` at `8524ca74`.
**Status:** passed
**Re-verification:** No, first verification.

The code delivers the goal. Nothing of it is live yet: marking the real accounts, switching plans on and a real purchase are Phase 32's.

Judged by the later rulings, so these are not counted as gaps: early users are everyone signed up until launch; a plan from the old hand-set Pro tag ends at the launch moment and those accounts are treated like everyone else (30-CONTEXT D-22); no seller's name or address in the payment windows (D-25); GOOD bought in the free month is first charged when the month ends, while EPIC is paid the day it is bought (32-CONTEXT D-14, over the EPIC half of D-24); no launch email.

## Goal Achievement

### Observable truths (ROADMAP success criteria 1 to 4, then GRANT-03 and the later rulings)

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | Every account made before the launch moment can be recorded as an early user and counted back; one made at or after it is not | VERIFIED (code and rehearsal; production run is Phase 32) | `lib/entitlements/early-users-plan.ts:582-595` (only `createdAt < launch`); `scripts/mark-early-users.ts:313-328` (one batch, never overwrites a held moment), `:335-346` (fresh read-back, exit 1 on a miss). `early-users-plan.test.ts:369`, `:390`, `:415`. Rehearsed on the practice copy: 6 marked in sitting one, 10 of 10 at the end |
| 2 | A signed-in early user sees their prices: GOOD free for a month with no card and the last day shown, then $3 a month or $24 a year; within 60 days EPIC at $7.50 or $60 | VERIFIED | `app/pricing/page.tsx:102-104`; `lib/early-user-server.ts:203-220`; `lib/pricing/pricing-model.ts:224-255`; `components/pricing/pricing-card.tsx:161-178`; `lib/pricing/pricing-copy.ts:106`. Dates from one rule, `lib/entitlements/founding.ts:127-134`. Only the server picks the price: `lib/billing/founders-guard.ts:88-92`, `lib/billing/checkout.ts:352`, `:539` |
| 3 | The half price stays while the plan never lapses; a failed card keeps it through the 14 days | VERIFIED | The price sits on the plan at Stripe; no app code changes a running plan's price (the one subscription call is a cancel, `lib/billing/stripe-client.ts:224`; the portal's manage setup offers no plan change). `lib/entitlements/reader.ts:192-210`. Tests `sync.test.ts:1006`, `:1023`, `:1037`; `reader.test.ts:337`, `:400`. Sitting two: a failed first payment left the plan `past_due` with 14 days |
| 4 | Every board saved before launch is kept, even past the plan's number | VERIFIED | The limits only refuse a new save or a new private board (`lib/entitlements/board-limits.ts:70-74`); nothing that reacts to a plan changing can write a board (`lib/db/board-limits-source.test.ts:804-816`). Walked in `e2e/early-free-month-ends.spec.ts:143`, `:177` (in the full runs of 32-GATE) |
| 5 | An early user in the free month sees which tier they have and the day it ends (GRANT-03) | VERIFIED | Your plan: `components/account/your-plan-page.tsx:106-107`, `:140-141`, wired at `components/auth/nav-auth-control.tsx`. Pricing card, above. Last-week strip: `app/page.tsx:115`, `app/design/layout.tsx:86`, `lib/early-user-server.ts:229-238` |
| 6 | A plan bought in the free month: GOOD takes the card and charges when the month ends; EPIC is paid and opens that day | VERIFIED | `lib/billing/first-payment.ts:66-68`; `checkout.ts:614`; `lib/billing/plan-state.ts:325`. Both sittings: GOOD read `active` with no bill until the free month's end, then charged; EPIC paid at purchase |
| 7 | The site owner's own plan is never charged, shortened or sold over; the old tag's plans end in the same write that starts the free month | VERIFIED | `checkout.ts:530`; `early-user-server.ts:217`; `reader.ts:346-349`; `mark-early-users.ts:250-258` (stops on production without his plan), `:288-297` (ends only `hand-mark` grants), `:328` |

**Score:** 7/7 truths verified (0 present, behavior-unverified)

### Required artifacts

| Artifact | Status | Details |
|---|---|---|
| `drizzle/0024_early_users.sql` | VERIFIED | Two nullable columns; read by `lib/db/queries.ts:296`. Applied to the practice copy; production is Phase 32 |
| `lib/entitlements/founding.ts`, `reader.ts`, `lib/entitlements-server.ts` | VERIFIED, wired | The early standing is answered only with plans on, no dev view and a readable record (`entitlements-server.ts:189-199`) |
| `scripts/mark-early-users.ts`, `lib/entitlements/early-users-plan.ts` | VERIFIED | See truths 1 and 7 |
| `lib/billing/founders-guard.ts`, `checkout.ts`, `move-up.ts`, `portal-configs.ts`, `first-payment.ts`, `sync.ts`, `plan-state.ts` | VERIFIED, wired | Six move-up setups of two prices each; no shaper can pick a price on Stripe's page |
| `lib/early-user-server.ts`, `lib/billing/early-user-copy.ts`, `components/design/early-user-strip.tsx`, pricing and Your plan screens | VERIFIED, wired | See truths 2 and 5 |
| The seller's line and its files (built by 30-06, removed by 30-13) | Removed as ruled | D-25 |

### Key links

| From | To | Status |
|---|---|---|
| The account record's launch moment | reader, then the server's early standing | WIRED |
| Early standing (`app/actions/billing.ts:261-263`) | checkout and move up | WIRED |
| Early view (`app/layout.tsx:134`, pricing page) | cards and agreement window | WIRED |
| Strip notice | home and design pages | WIRED |
| Marking script | the pure rules and one database batch | WIRED |

### Data flow

The dates come from the one stored launch moment through `foundingDates`; the half prices from the price list, handed down by the server only to an early user; a paying shaper's own figure from what Stripe reports on their plan. No typed-in stand-ins found on the live road (the pretend shapers answer only a signed-out caller outside a production build).

### Checks run

| Check | Result |
|---|---|
| `npx --no-install vitest run lib/entitlements lib/billing lib/early-user-server.test.ts lib/pricing lib/db/board-limits-source.test.ts lib/db/board-limit-check.test.ts lib/db/board-limit-actions.test.ts components/billing components/pricing lib/legal/wiring.test.ts lib/contact --maxWorkers=2 --testTimeout=30000` | 68 files, 6,099 passed, none failed |
| `TBD`, `FIXME`, `XXX` in app, lib, components, scripts and e2e files changed since the phase began | none |
| Code changed since `e6bf5367`, the commit of 32-GATE's full runs | none (planning pages only) |

Not run, by the brief: no build, no browser test, no script, nothing against a service. Taken as recorded, not re-proven: `30-GATE.md` (passed at `67d704f2`), `32-GATE.md` (at `e6bf5367`: 75 of 76 browser groups clean, the one failure being the Shop's star press, outside this phase), and both test-money sittings (`30-SITTING.md`, WALK: passed). No probes are declared.

### Requirements coverage

| Requirement | Status | Evidence |
|---|---|---|
| FOUND-01 | SATISFIED in the code; the real write is 32-11 | truths 1 and 7 |
| FOUND-02 | SATISFIED (GOOD's half price must be started within 60 days, D-02) | truths 2 and 6 |
| FOUND-03 | SATISFIED | truths 2 and 6 |
| FOUND-04 | SATISFIED | truth 3 |
| FOUND-05 | SATISFIED | truth 4 |
| GRANT-03 | SATISFIED | truth 5 |

No requirement mapped to Phase 30 is unclaimed. The rows in REQUIREMENTS.md still read Pending; they were not edited here.

### Review and security

`30-REVIEW.md`: 1 critical (GOOD then EPIC could both be charged) and 1 warning, both recorded as fixed; their tests are in the run above. Its two notes about what Stripe reports before a first payment were settled by the sitting (`active`, no bill). `30-SECURITY.md`: no open threat, but see note 1.

### Human verification

None open for this phase. Both sittings with test money passed.

## Notes (none blocks)

1. **`30-SECURITY.md` was not closed off.** It still reads `status: draft` with `threats_waiting: 13` and unticked sign-off boxes. All thirteen waited on the gate and the two sittings, which have since happened and are recorded. One pass should write that back. Its carried production migrations are go-live steps 7 to 9.
2. **Stripe was late with the first test payments**, by 1 hour 41 minutes to 2 hours 10 minutes past the free month's end. Nobody was locked out (a plan counts for 3 days past its period's end).
3. **Older wording to correct**, in ROADMAP and REQUIREMENTS:
   - Everywhere in Phase 30 and FOUND-01 to 05 and GRANT-03: "founder" becomes "early user" ("founder" is the site's owner). "Low tier" and "high tier" become GOOD and EPIC.
   - Goal and criterion 2: half price for GOOD as well as EPIC only if started within 60 days of launch. GOOD bought in the free month is first charged when the month ends; EPIC is paid the day it is bought and opens then.
   - Criterion 1 and FOUND-01: everyone signed up until launch, the once hand-marked accounts treated no differently, their hand-given EPIC ending at launch; the site owner's own plan untouched; the production run and read-back belong to Phase 32.
   - FOUND-02: "then can stay on it" becomes "can start it at half price until 60 days after launch".
   - Criterion 3 and FOUND-04: a plan that lapses inside the 60 days can be started again at half price (D-20).
   - ROADMAP Phase 30's plans paragraph still says EPIC opens with no payment until the free month ends (D-24); 32-CONTEXT D-14 replaced that.
   - Phase 32's own criteria also say "a founder's expired card", "founders are fixed at the go-live moment" and "with his own card"; the purchase is from a separate new account (D-21).

## What 32-11 must confirm

1. Steps 7 to 9: production holds the new columns before the push.
2. Step 1: Stripe's retries are set before anyone pays.
3. Steps 27, 28, 31: the counts read back as the sheet says, the site owner's plan counted the same before and after, and no old-tag plan without an end date.
4. Steps 30, 37 and 38: the buttons show, a real purchase works, and Link's page cannot change the plan.

---

_Verified: 2027-01-01_
_Verifier: Claude (gsd-verifier)_
