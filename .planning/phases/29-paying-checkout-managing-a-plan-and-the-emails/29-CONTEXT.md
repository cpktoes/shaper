# Phase 29: Paying — Checkout, Managing a Plan and the Emails - Context

**Gathered:** 2026-12-27
**Status:** Ready for planning

<domain>
## Phase Boundary

A signed-in shaper buys GOOD or EPIC, monthly or yearly, on Stripe's own checkout page, and the plan unlocks within seconds on every device. They move up from GOOD to EPIC, update their card and cancel in the app. A failed card and a refund each do the right thing by themselves. Everything runs on Stripe's sandbox money, behind the switch, and no real card is taken.

**Shortened by the founder on 2026-12-27** ("I want this done right but quickly as I need to recoup costs asap"; "Shorter plan and 1 month free"). Not in this phase: free trials, his screen for giving a plan away, refunds by the app, moving down, switching between monthly and yearly (AFTER-01 to AFTER-05). The founders' free month and half prices are Phase 30. Terms, FAQ and announcement are Phase 31, drafted alongside this phase.

**His yardstick for every choice here:** time to the first real charge, without giving up the test-money proof, the security check, or cancelling online.

</domain>

<decisions>
## Implementation Decisions

### Buying
- **D-01: One tick box before Stripe, for everyone, in every country.** After Choose, a small window in the app says the price, that it renews until cancelled, and the 14-day refund, with one box to tick and a button on to Stripe. The app keeps a record of what was agreed (which words, which plan and price, when, whose account). Stripe's checkout shows none of this and refuses our words beside its button (24-STRIPE-ANSWERS.md §10). The words also cover starting straight away, for EU and UK buyers (BILL-08). — **Reversibility:** costly — the consent record is evidence; its shape can only be added to once real buyers are in it.
- **D-02: After paying, a shaper lands back where they were.** Someone who pressed a padlocked button on RAILS comes back to RAILS with it unlocked, their board as they left it, unsaved work included, and a short note that they are on that plan. From the pricing page they go to their rack. No thank-you page.

### Looking after a plan
- **D-03: A Your plan page in the account window, beside Your data.** It shows the plan, the price and the renewal date, or the day it ends once cancelled. Its buttons open Stripe's own page for the card, moving up and cancelling. The pricing page links to it.
- **D-04: Moving up from GOOD to EPIC charges the difference that day.** Only for the days left, about $4.50 halfway through a month. EPIC unlocks at once and the renewal date stays. The amount shown, the amount charged and the day charged must agree, proven in the sandbox: `create_prorations` charged nothing on the day and showed wrong figures (24-STRIPE-ANSWERS.md §8 and §11).
- **D-05: Cancelling asks one optional question, why, and nothing else stands in the way.** On Stripe's page, skippable. The plan runs to the end of the paid time, then the account is FAIR with every board kept.

### When money goes wrong
- **D-06: A failed card keeps the plan for 14 days.** Stripe retries and emails meanwhile. A thin strip in the app says the card failed and by which day to fix it, with a way to the card page. After 14 days the account drops to FAIR with every board kept; paying restores it.
- **D-07: Stripe asks the founder first about refund requests made to Stripe** ("Email me for approval"). He answers within 48 hours, or Stripe may refund without him. His rule stands: in full, within 14 days of the first payment, once per shaper, never a renewal. At launch he refunds by hand in Stripe's dashboard; the app notices and drops the account to FAIR by itself.

### Emails
- **D-08: Stripe sends the shaper's emails; the app writes none of its own to shapers.** Receipts, refund notices and a reminder before the 12-month mark are always sent by Stripe. Failed-card and expiring-card emails are switched on in its settings. "Upcoming renewals" stays off, since on it would write before every monthly renewal. This probably covers AFTER-03 without building anything: confirm it.
- **D-09: The founder gets a note at support@ for each new plan, move up, cancellation and refund,** the way he does for each new account (`user.created`, quick 261010-j2f), through the same Resend call, skipped where the key is unset. A note that can't send never holds up or fails the plan change.

### Settled 2026-12-28, after Stripe's reply (29-STRIPE-REPLY.md)
- **D-10: No email of our own to the buyer; Stripe's receipt is the copy they keep** (the founder: "yes happy"; was OPEN-1). D-08 stands as ruled. A real receipt is read before selling opens to everybody. Only if it is missing the renewal terms, the cancellation policy or how to cancel is one short email built, from the parked sheet 29-BUYER-EMAIL-IF-NEEDED.md.
- **D-11: Selling opens in every country, the UK and the EU included, relying on Stripe** (the founder: "open with UK and EU and rely on stripe"; was OPEN-2). He was told that Stripe could not confirm who carries the EU's withdrawal function or the UK's rules from 1 January 2027. The app keeps no country out and builds nothing for either. D-01's words still cover starting straight away, and the refund rule still says "unless the law gives you more".
- **D-12: Moving up brings no refund of its own.** The 14 days count from a shaper's first payment and nothing else, "unless the law gives you more" (the founder, 2026-12-28: "leave the refund as is, one simple rule, no additional refund"). The move-up window's words stand as built, and plan 29-08 keeps the terms and the help words to the same one rule.

### Claude's Discretion
Defaults the founder was not asked about. He is told of them and sees them at his look.
- Choose while signed out opens the app's sign-in card, then carries on to the same plan's agreement window.
- A shaper who already has a plan is never sold a second: Choose takes them to moving up, or to Your plan.
- Deleting an account ends its plan at once, with no refund beyond D-07's rule. The delete box says so when there is a plan. An account is never deleted while its plan goes on charging.
- The plan is read from Stripe's messages and checked again when the shaper returns, so a late message never leaves someone paid and locked. Messages can arrive twice or out of order (24-STRIPE-ANSWERS.md §10, the three events in one minute).
- How D-04 is done: Stripe's portal page with `always_invoice`, or our own step that asks Stripe for the exact amount first. Whichever is shown right in the sandbox and quicker to prove.
- Whether the portal shows moving down or changing the billing period: it must not, until AFTER-02.
- The words, held in a copy file, in plain English, with "plan" after a plan's name (Phase 28, D-23).
- Told to him 2026-12-28 as planned unless he objects: the refund rule adds "unless the law gives you more"; a disputed charge ends the plan at once; Stripe's yearly reminder is set to 30 days before; Stripe retries a failed card at 3, 5 and 7 days and then cancels, so nothing ends before day 14.
- The best tier wins when an account holds both a grant and a paid plan.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### What this phase must deliver
- `.planning/ROADMAP.md` § Phase 29 — the goal and five success criteria, as shortened
- `.planning/REQUIREMENTS.md` — BILL-02 to BILL-06, BILL-08, BILL-09, and "Just after launch" for what is out

### What Stripe does and refuses
- `.planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md` — §2 Stripe's replies, §8 the test checkouts and plan changes, §9 the founders' recipe, §10 "For Phase 29", §11 open items (several close here)
- `.planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-CONTEXT.md` — D-03 and D-18 (where the key lives, how scripts run), D-08, D-09, D-13, D-16, D-19
- `.planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-REVIEW.md` — findings deferred to later phases

### Decisions this phase stands on
- `.planning/phases/25-one-tier-table-behind-every-check/25-CONTEXT.md` — the switch, the one reader, the account record
- `.planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-CONTEXT.md` — the pricing page, the lock window, the sign-in card
- `.planning/phases/28-saved-board-limits-that-never-take-a-board-away/28-CONTEXT.md` — D-01 (the strip), D-04 and D-12 (nothing taken away), D-23
- `.planning/phases/28-saved-board-limits-that-never-take-a-board-away/28-SECURITY.md` — UF-7: a plan message must never reach a board delete

### To-dos that touch this phase
- `.planning/todos/pending/2026-12-21-change-of-plan-bills-a-year-late-under-the-portal.md`
- `.planning/todos/pending/2026-12-21-safeguards-before-the-live-stripe-catalogue-run.md` — Phase 32, but its second half (lookup keys that move) decides how a plan is matched to a tier here

### Rules
- `CLAUDE.md` § Database — additive changes migrate production first; the founder runs it
- `AGENTS.md` — this Next.js differs from memory: read its own docs before writing a route

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lib/billing/stripe-catalog.ts` (prices, lookup keys, key checks), `founders-guard.ts` (`offeredLookupKey`, `portalSetForLookupKey`), `portal-configs.ts` (the two portal setups, made by `scripts/stripe-catalog.ts`), `scripts/stripe-test-checkout.ts` (a paid sandbox checkout, a portal link, an event list).
- `lib/pricing/choose-plan.ts` and `components/pricing/plan-button.tsx` — Choose asks one function, which says "Payment isn't open yet." today. This is where checkout starts.
- `account_entitlements` (migration 0021): billing gets its own columns beside the grant's, and each writer writes only its own.
- `components/account/your-data-page.tsx` — the pattern for a page inside Clerk's account window (no app pop-ups there: Clerk keeps the keyboard).
- `components/design/rack-full-strip.tsx` and `lib/models/banner-dismissal.ts` — the pattern for D-06's strip.
- `components/limits/ask-first-dialog.tsx` and `components/locks/` — the windows' look.
- `lib/contact/sign-up-notice.ts` and `app/api/webhooks/clerk/route.ts` — D-09's note, and how a webhook is verified and answered here.
- The open board survives a reload (`shaper-open-board`, quick 261019-ep5), which D-02 leans on.

### Established Patterns
- One reader: `lib/entitlements-server.ts` for a tier. A paid plan joins it there and nowhere else.
- The Neon HTTP driver has no interactive transactions: `db.batch` and single guarded statements.
- `lib/billing/stripe-isolation.test.ts`: only `lib/billing/` and `scripts/stripe-*` may import Stripe, and nothing the browser loads may reach it.
- `lib/db/board-limits-source.test.ts`: nothing under `app/api/webhooks/`, `lib/billing/` or `lib/entitlements/` may reach a board write.
- With the switch off or at `interim` nothing here shows, and no Stripe key exists on Production or Preview until Phase 32.

### Integration Points
- A Stripe webhook route, outside the sign-in proxy like Clerk's.
- `lib/db/account-deletion.ts` and the Clerk `user.deleted` message: ending a plan with its account.
- The rack, lock windows and design pages read the tier through one provider; it must refresh when a shaper returns from Stripe, and on another device within seconds.

</code_context>

<specifics>
## Specific Ideas

- The founder took the recommended choice on all eight questions, in two sets, the night of 2026-12-27.
- He walks each phase on his own Mac and phone against Stripe's sandbox. Test cards are typed by him.

</specifics>

<deferred>
## Deferred Ideas

- AFTER-01 to AFTER-07 in REQUIREMENTS.md, put off until just after launch.
- **For Phase 30, to ask him:** how long a founder whose free month has ended can still start at half price (30 days suggested); when the free month starts.

### Reviewed Todos (not folded)
- `2026-12-25-founders-price-list-follow-every-import.md` — Phase 30, when founders' prices first show.
- `2026-12-21-founders-portal-choices-after-day-60.md` — Phase 30.
- `2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md` — on or after January 1, with this phase's sandbox runs.
- `2026-12-21-switch-off-the-hand-made-live-stripe-product-at-go-live.md` — Phase 32.
- The Phase 28 to-dos on private counts, unreadable plans and late answers close with Phase 28. The `.brd` and blanks to-dos have nothing to do with paying.

</deferred>

---

*Phase: 29-paying-checkout-managing-a-plan-and-the-emails*
*Context gathered: 2026-12-27*
