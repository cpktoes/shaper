# Phase 29: Paying — Checkout, Managing a Plan and the Emails - Research

**Researched:** 2026-12-28
**Domain:** Stripe Managed Payments subscriptions (Checkout Sessions + Customer Portal + webhooks) on Next.js 16 / Clerk / Neon
**Confidence:** MEDIUM. Codebase seams HIGH; Stripe behaviour MEDIUM (official docs, several points only the sandbox can prove); law LOW to MEDIUM (not legal advice)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Buying
- **D-01: One tick box before Stripe, for everyone, in every country.** After Choose, a small window in the app says the price, that it renews until cancelled, and the 14-day refund, with one box to tick and a button on to Stripe. The app keeps a record of what was agreed (which words, which plan and price, when, whose account). Stripe's checkout shows none of this and refuses our words beside its button (24-STRIPE-ANSWERS.md §10). The words also cover starting straight away, for EU and UK buyers (BILL-08). — **Reversibility:** costly — the consent record is evidence; its shape can only be added to once real buyers are in it.
- **D-02: After paying, a shaper lands back where they were.** Someone who pressed a padlocked button on RAILS comes back to RAILS with it unlocked, their board as they left it, unsaved work included, and a short note that they are on that plan. From the pricing page they go to their rack. No thank-you page.

#### Looking after a plan
- **D-03: A Your plan page in the account window, beside Your data.** It shows the plan, the price and the renewal date, or the day it ends once cancelled. Its buttons open Stripe's own page for the card, moving up and cancelling. The pricing page links to it.
- **D-04: Moving up from GOOD to EPIC charges the difference that day.** Only for the days left, about $4.50 halfway through a month. EPIC unlocks at once and the renewal date stays. The amount shown, the amount charged and the day charged must agree, proven in the sandbox: `create_prorations` charged nothing on the day and showed wrong figures (24-STRIPE-ANSWERS.md §8 and §11).
- **D-05: Cancelling asks one optional question, why, and nothing else stands in the way.** On Stripe's page, skippable. The plan runs to the end of the paid time, then the account is FAIR with every board kept.

#### When money goes wrong
- **D-06: A failed card keeps the plan for 14 days.** Stripe retries and emails meanwhile. A thin strip in the app says the card failed and by which day to fix it, with a way to the card page. After 14 days the account drops to FAIR with every board kept; paying restores it.
- **D-07: Stripe asks the founder first about refund requests made to Stripe** ("Email me for approval"). He answers within 48 hours, or Stripe may refund without him. His rule stands: in full, within 14 days of the first payment, once per shaper, never a renewal. At launch he refunds by hand in Stripe's dashboard; the app notices and drops the account to FAIR by itself.

#### Emails
- **D-08: Stripe sends the shaper's emails; the app writes none of its own to shapers.** Receipts, refund notices and a reminder before the 12-month mark are always sent by Stripe. Failed-card and expiring-card emails are switched on in its settings. "Upcoming renewals" stays off, since on it would write before every monthly renewal. This probably covers AFTER-03 without building anything: confirm it.
- **D-09: The founder gets a note at support@ for each new plan, move up, cancellation and refund,** the way he does for each new account (`user.created`, quick 261010-j2f), through the same Resend call, skipped where the key is unset. A note that can't send never holds up or fails the plan change.

### Claude's Discretion
Defaults the founder was not asked about. He is told of them and sees them at his look.
- Choose while signed out opens the app's sign-in card, then carries on to the same plan's agreement window.
- A shaper who already has a plan is never sold a second: Choose takes them to moving up, or to Your plan.
- Deleting an account ends its plan at once, with no refund beyond D-07's rule. The delete box says so when there is a plan. An account is never deleted while its plan goes on charging.
- The plan is read from Stripe's messages and checked again when the shaper returns, so a late message never leaves someone paid and locked. Messages can arrive twice or out of order (24-STRIPE-ANSWERS.md §10, the three events in one minute).
- How D-04 is done: Stripe's portal page with `always_invoice`, or our own step that asks Stripe for the exact amount first. Whichever is shown right in the sandbox and quicker to prove.
- Whether the portal shows moving down or changing the billing period: it must not, until AFTER-02.
- The words, held in a copy file, in plain English, with "plan" after a plan's name (Phase 28, D-23).
- The best tier wins when an account holds both a grant and a paid plan.

### Deferred Ideas (OUT OF SCOPE)
- AFTER-01 to AFTER-07 in REQUIREMENTS.md, put off until just after launch.
- **For Phase 30, to ask him:** how long a founder whose free month has ended can still start at half price (30 days suggested); when the free month starts.

#### Reviewed Todos (not folded)
- `2026-12-25-founders-price-list-follow-every-import.md` — Phase 30, when founders' prices first show.
- `2026-12-21-founders-portal-choices-after-day-60.md` — Phase 30.
- `2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md` — on or after January 1, with this phase's sandbox runs.
- `2026-12-21-switch-off-the-hand-made-live-stripe-product-at-go-live.md` — Phase 32.
- The Phase 28 to-dos on private counts, unreadable plans and late answers close with Phase 28. The `.brd` and blanks to-dos have nothing to do with paying.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (REQUIREMENTS.md:41-48) | Research Support |
|----|-------------|------------------|
| BILL-02 | Subscribe monthly or yearly through Stripe's hosted checkout, Managed Payments as seller | Pattern 2 (checkout); one customer per account (Pattern 7) |
| BILL-03 | Paying unlocks within seconds on every device without signing out | Patterns 3 and 8 (sync on return and webhook; refresh on focus) |
| BILL-04 | Move up GOOD to EPIC, update card, cancel in the app. No move down or interval switch | Patterns 4 and 5 (portal setups and deep links) |
| BILL-05 | Cancelling keeps the tier to the end of the paid period, then Free | Pattern 6 (`cancel_at`, access computed at read time) |
| BILL-06 | Receipt for every charge, card-fail notice, grace window | Pattern 6; dashboard settings checklist |
| BILL-08 | Renewal terms beside the button, consent record incl. immediate access | Pattern 1; Legal findings. "Beside the button" means our window: Stripe refuses our words on its page (24-STRIPE-ANSWERS §10) |
| BILL-09 | Refund in 14 days by hand; app notices and drops to Free | Pattern 9 |

**Traceability inconsistency to fix:** `REQUIREMENTS.md:134` maps GRANT-03 to Phase 29, but `ROADMAP.md:501` leaves it out of Phase 29 and `ROADMAP.md:519` puts it in Phase 30. Treat it as Phase 30.
</phase_requirements>

## Summary

Use Stripe's own pages for everything that touches money: Checkout to buy, and Customer Portal deep links for card (`payment_method_update`), cancel (`subscription_cancel`) and move up (`subscription_update_confirm` with `proration_behavior: always_invoice`). The app adds only: the agreement window, one "sync from Stripe" function (called by the webhook, on return from Stripe, and before account deletion), a few nullable columns, a pure "what tier is paid right now" rule inside the existing reader, the Your plan page and the failed-card strip. No new packages; no scheduled job.

Three things are not settled by docs and should be proven before the code that depends on them is built: (a) what the portal's move-up confirm page does when the day's charge is declined or needs 3-D Secure, (b) whether updating the card in the portal makes Stripe retry on the new card, and (c) whether `subscription_update_confirm` works from a setup that lists only same-interval prices. Build a small sandbox spike for these in the first wave.

The planner must also raise two conflicts with the decisions. **D-08 (app writes no emails to shapers):** California requires an acknowledgment the buyer can keep, holding the renewal terms, cancellation policy and how to cancel, and EU law requires a durable-medium confirmation including the start-now consent. Nothing shows Stripe/Link's receipt carries our words. **D-07 (never a renewal, once per shaper):** where EU/UK law gives a withdrawal right, the law overrides the house rule. Neither is legal advice; both are founder decisions.

**Primary recommendation:** Build a thin end-to-end GOOD-monthly purchase first (window, consent row, Checkout, sync on return, reader, webhook), with access decided by a pure function over facts fetched from Stripe, and a rule that a tier only goes up on a paid invoice.

## Project Constraints (from CLAUDE.md)

- Explain everything in plain English: what it does to the screen or the board. Words for shapers live in a copy file; Phase 28 used a words page with a test (`28-WORDS.md`, `phase28-words.test.ts`) and this phase should copy that.
- Read `node_modules/next/dist/docs/` before writing a route or action (AGENTS.md).
- Additive schema changes migrate **production first**, by the founder, before the code ships. Agents never run `db:migrate:prod`, never name or read the connection file, never push.
- Never read or write env files. The Stripe test key lives only in Vercel Development (24-CONTEXT D-03); scripts run through `npx --no-install vercel env run -- ...` (D-18). No Stripe key on Production or Preview until Phase 32.
- Layout follows width alone (`max-shell`/`shell`), control size follows pointer (`coarse`, 44-dot touch box), short screens follow height (`[@media(max-height:500px)]`). The strip, windows and Your plan page must respect all three; phone chrome is tight.
- `RESEND_API_KEY` is server-only and never in Development, so the D-09 note cannot be seen arriving locally; prove it with tests.
- Geometry and unit rules are untouched by this phase.
- File changes go through a GSD workflow.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Agreement window (D-01) | Browser | API (server action writes the record) | The words are built on the server; the browser sends only tier, interval, return path, agreed |
| Price choice, checkout session | API / Backend | Stripe | The browser must never name a price or customer |
| Payment, card, cancel, move-up screens | Stripe hosted | — | No card data here; 3-D Secure handled by Stripe |
| Subscription truth | Stripe | — | The app keeps a mirror only |
| Mirror of the plan | Database (`account_entitlements`) | API | Read on every page by the one reader |
| "What tier now" (grace, end date, grant vs paid) | API (pure `lib/entitlements/reader.ts`) | — | Computed at read time, so no job is needed |
| Refresh on return / other device | Browser (`router.refresh`) | SSR layout | The tier arrives from the root layout |
| Failed-card strip, Your plan page | Browser | SSR | Drawing only; server decides |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `stripe` | 23.4.0 (installed, `package.json:40` `"stripe": "23.4.0"`) | Checkout, portal, webhooks | Already in the project. Pins `ApiVersion = '2026-12-16.endive'` (`node_modules/stripe/esm/apiVersion.js:2`) [VERIFIED] |
| `@clerk/nextjs` | installed | Who is asking; account window | Already used |
| `drizzle-orm` + Neon HTTP | installed | Mirror columns and consent table | Already used; no interactive transactions |

No browser Stripe library is needed (hosted pages only).

**Installation:** none.

## Package Legitimacy Audit

No packages are installed by this phase. `stripe` 23.4.0 was added in Phase 24. **Removed [SLOP]:** none. **Flagged [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```
 Choose (pricing) ──signed out?──> sign-in card ──┐
        │                                         │
        v                                         v
   already has a plan? ──yes──> move up / Your plan
        │ no
        v
 Agreement window (tick) ──server action──> consent row
        │                        │
        │                 find-or-create Stripe customer (stored on the account row)
        │                 refuse if a live subscription exists; expire open sessions
        v                        v
                         Checkout Session (Managed Payments) ──> Stripe page ──> pays
                                                                  │          │
                                     success_url (allowed path) <─┘          │ webhook
                                            │                                v
                                   confirm(session_id) ──┐     /api/webhooks/stripe (signature, raw body)
                                                         v                   │
                                          syncFromStripe(customerId) <───────┘
                                            fetch current subscription(s) from Stripe
                                            write only if this fetch is newer
                                                         │
                                 account_entitlements ───┼──> founder note (only when something changed)
                                                         v
                                 reader: best of (grant, paid-right-now) ──> every page and server check
 Your plan page ──> Portal deep link (card | cancel | move up) ──> return ──> syncFromStripe
 Delete account ──> cancel at Stripe FIRST ──> delete rows ──> close Clerk account
```

### Recommended Project Structure
```
lib/billing/plan-state.ts        pure: Stripe snapshot -> mirror facts; what changed (add to PURE_BILLING_MODULES)
lib/billing/return-path.ts       pure: allow-list of return paths and origins
lib/billing/stripe-client.ts     the only new SDK reader; key from env, never logged
lib/billing/{checkout,portal,sync,end-plan,webhook}.ts
lib/db/billing-writes.ts         writes billing columns only; own advisory lock; never touches models
app/api/webhooks/stripe/route.ts thin, like the Clerk route
app/actions/billing.ts           start checkout, confirm, open portal; identity from auth() only
components/account/your-plan-page.tsx  + lib/billing copy file
components/design/card-failed-strip.tsx
```

### Pattern 1: Agreement window and consent record (D-01)

The server builds the words from a copy file (price from the tier table, "renews every month/year at this price until you cancel", "plus tax where it applies", how to cancel, the 14-day refund, start now), inserts the consent row, then creates the session with the row's id in `metadata` and `subscription_data.metadata`. The client also sends the words' version so a stale tab is refused and reshown.

New table `billing_consents`: `id` uuid, `clerk_user_id`, `created_at`, `kind` (`new` | `move-up`), `tier`, `interval`, `amount_cents`, `currency`, `words_version`, `words` (the exact text shown), `checkout_session_id` (nullable).

Keep it after account deletion: California requires verification of consent for "at least three years, or one year after the contract is terminated, whichever period is longer" (Bus. & Prof. Code 17602(a)(6)) [CITED: ca.codecond.com/...section-17602]. `lib/db/account-deletion.test.ts:57-79` demands a delete statement for every table with a `clerk_user_id` column. Keep the column name and add a named, commented exception to that test; do not rename the column to slip past it. `content/legal/privacy.md:58` already allows "records we're required to keep for tax or legal reasons".

Apply the same window to move-up (new renewal amount, new agreement).

### Pattern 2: Checkout

```ts
// Parameter names per docs.stripe.com/api/checkout/sessions/create and 24-STRIPE-ANSWERS §10. Sketch.
await stripe.checkout.sessions.create({
  mode: "subscription",
  managed_payments: { enabled: true },
  customer: customerId,                 // never customer_email once a customer exists
  client_reference_id: userId,
  line_items: [{ price: priceId, quantity: 1 }],
  metadata: { consent_id },
  subscription_data: { metadata: { clerk_user_id: userId, consent_id } },
  success_url, cancel_url,
  expires_at: nowSeconds + 31 * 60,     // allowed range 30 minutes to 24 hours
}, { idempotencyKey: `checkout:${consentId}` });
```

Price: `offeredLookupKey({ foundersOffer: false, tier, interval })` (`lib/billing/founders-guard.ts:75`), then `stripe.prices.list({ lookup_keys })`. Never accept a price id or amount from the browser. None of the sixteen refused parameters (`lib/billing/test-checkout.ts`, `MANAGED_PAYMENTS_UNSUPPORTED_PARAMS`) may be sent.

### Pattern 3: One sync function, fetch then write

Every trigger (webhook, return from checkout, return from portal) does the same thing: take a customer id, `subscriptions.list({ customer, status: "all", expand: ["data.latest_invoice"] })`, pick the governing one (live status first, then highest tier, then newest), and write. Never trust the event body for state: Stripe "doesn't guarantee the delivery of events" in order, `created` must not be used to order them, and the same event can arrive twice [CITED: docs.stripe.com/webhooks].

Two rules make it safe:
1. **Latest fetch wins:** note the time before calling Stripe; update only `where billing_synced_at is null or billing_synced_at < that time`.
2. **A tier only goes up on a paid invoice:** raise `paid_tier` only when `latest_invoice.status` is `paid`. Otherwise keep the stored tier (or lower it). This stops a declined move-up from handing out EPIC for 14 days of grace, whichever way D-04 is built.

Map tier by **product id** (`shaper_low`, `shaper_high`; `lib/billing/stripe-catalog.ts:72-73`), not by lookup key alone: replacing a price moves its lookup key and leaves old subscriptions without one (24-REVIEW WR-02). `current_period_end` is on the subscription **item** (`items.data[0].current_period_end`, `node_modules/stripe/cjs/resources/SubscriptionItems.d.ts:54`) [VERIFIED].

Return from checkout: a client component calls `confirmCheckout(sessionId)`, which retrieves the session, checks `client_reference_id === userId`, runs the sync, then the page does `router.replace` to the clean address and `router.refresh()`, and shows the short note. If the sync says not paid yet, retry a few times before saying so.

**Events to subscribe:** `checkout.session.completed`, `customer.subscription.created`, `.updated`, `.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`. Invoice's subscription is at `invoice.parent.subscription_details.subscription` [CITED: docs.stripe.com/billing/subscriptions/webhooks].

**Webhook route:** `export async function POST(request)`; `await request.text()` for the raw body (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md:563-597`, no body parser config needed) [VERIFIED]; `stripe.webhooks.constructEvent(body, signatureHeader, secret)`; default tolerance 5 minutes. Return 400 on a bad signature, 500 on a failed sync (live mode retries up to 3 days), 200 for events it ignores. Reject an event whose `livemode` disagrees with the key's mode. `proxy.ts` is a bare `clerkMiddleware()` that protects nothing, so no proxy change is needed. Log fixed strings only.

**Local testing:** `stripe listen --forward-to localhost:3000/api/webhooks/stripe` prints its own signing secret [CITED: docs.stripe.com/webhooks]. The Stripe CLI is **not installed** on this Mac. **Previews cannot test paying:** no Stripe key, switch forced off (`switchMode` returns `"off"` for preview), and they read production data.

### Pattern 4: Portal setups (card, cancel, move up)

Today both setups list all four prices with `create_prorations` and scheduled downgrades (`lib/billing/portal-configs.ts:100` `const PRORATION_BEHAVIOR = "create_prorations";`, `:103` `const SCHEDULE_CONDITIONS = ["decreasing_item_amount", "shortening_interval"];`, `:106` `const CANCEL_MODE = "at_period_end";`, `:57` `PORTAL_SETUPS ... = [setupFor("normal"), setupFor("founders")]`). Replace the normal one with three (founders' versions wait for Phase 30):

| Setup | Plan change | Cancel | Used for |
|---|---|---|---|
| `manage` | **off** | at period end, with `cancellation_reason.enabled` | card, cancel, invoices |
| `move-up-month` | prices `low_month`, `high_month`; `always_invoice` | — | GOOD monthly only |
| `move-up-year` | prices `low_year`, `high_year`; `always_invoice` | — | GOOD yearly only |

A move-up setup is only ever opened for a GOOD shaper on that interval, so even if the page offered its full list there is nothing lower and no other interval to pick. Turning update off in `manage` is what hides moving down and month/year switches: a setup cannot list both periods and hide the switch [ASSUMED]. `cancellation_reason` is not configured today (`:151` `subscription_cancel: { enabled: true, mode: CANCEL_MODE },`), so the params type, the "observed" reader, the difference report and `portal-configs.test.ts` all need it (D-05). Setups are told apart by the metadata mark `shaper_catalogue` (`:19`). The founder re-runs the catalogue script against the sandbox.

Create portal sessions on the press: unused links expire after 5 minutes [CITED: docs.stripe.com/customer-management]. Portal cannot update a subscription that has a pending schedule; the sandbox subscription from Phase 24 may still have one.

**Link's own site** (link.com) also lets buyers cancel or update a subscription sold through Link [CITED: support.link.com; docs.stripe.com/payments/managed-payments/how-it-works]. The app cannot hide that, so the sync must cope with any price or status, however it was changed.

### Pattern 5: Moving up (D-04)

**Recommendation: portal deep link `subscription_update_confirm`, `always_invoice`.**

| Option | For | Against |
|---|---|---|
| Portal setup with update on, shaper browses | Simplest | Shows the whole list; harder to keep to move-up only |
| **Deep link confirm (recommended)** | Server names the one price; Stripe shows the amount and handles declines and 3-D Secure; no screen to build | What it leaves behind after a decline is undocumented |
| Own `invoices.createPreview` + `subscriptions.update` | Full control; `payment_behavior: "pending_if_incomplete"` changes nothing unless paid | Own confirm screen, `proration_date` to carry, 3-D Secure hand-off via hosted invoice page, pending updates expire in about 23 h |

Stripe says of the deep link: it has Stripe "display update details, including the upcoming invoice and prorations, and handle payment failures and 3D Secure authentication" [CITED: docs.stripe.com/customer-management/portal-deep-links]. No documented Managed Payments ban on proration; the only documented update restriction is on `default_payment_method` [CITED: how-it-works]. The wrong figures in Phase 24 came from `create_prorations`, not from the page as such.

```ts
await stripe.billingPortal.sessions.create({
  customer, configuration: moveUpMonthId, return_url,
  flow_data: {
    type: "subscription_update_confirm",
    subscription_update_confirm: { subscription: subId, items: [{ id: itemId, price: highPriceId, quantity: 1 }] },
    after_completion: { type: "redirect", redirect: { return_url: movedUrl } },
  },
});
```

**Sandbox run that proves it** (GOOD monthly, then repeat yearly, bought through Checkout):
1. Note the item's `current_period_end`.
2. Open the confirm link: write down "due today".
3. Confirm: the invoice total and the card charge equal that figure; dated today; `current_period_end` unchanged; EPIC in the app.
4. With the card changed to `4000000000000341` (attaches, charge fails): record status, price and invoice afterwards. Pass = the app does not show EPIC, and the shaper is not left worse than GOOD.
5. With `4000002760003184` (3-D Secure): confirm prompts and completes [CITED: docs.stripe.com/billing/testing].
6. Press twice / two tabs: one charge.

If 2-3 disagree or 4 leaves the subscription broken, switch to the own-step option. Flexible billing mode is the default for new subscriptions on this API version and prorates from what was actually charged [CITED: docs.stripe.com/billing/subscriptions/billing-mode/compare].

### Pattern 6: Cancel, failed card, "lock at a date" with no job

Store facts; decide at read time:

| Stripe state | Paid access |
|---|---|
| `active`, no `cancel_at` | until item `current_period_end` **plus 3 days' slack** |
| `active` with `cancel_at` (cancelled) | until `cancel_at`, exactly |
| `past_due` | until `past_due_since` + 14 days |
| `canceled`, `unpaid`, `incomplete`, `incomplete_expired`, `paused` | none |

- The slack matters: without it a late renewal message drops a paying shaper to FAIR at the renewal second.
- In flexible mode a portal cancellation sets `cancel_at`, with `cancel_at_period_end` **false** [CITED: billing-mode/compare]. Treat either field as "ending".
- Never use `current_period_end` to grant access while `past_due`: the period has moved on to the unpaid one [ASSUMED].
- `past_due_since` = stored value if already set, else `latest_invoice.created`; cleared when not `past_due`. This does not depend on which message arrives first.

**Retry settings (dashboard):** turn Smart Retries off and set a **custom schedule of 3, 5 and 7 days, then cancel the subscription**. Custom rules allow up to three retries with a chosen gap each [CITED: docs.stripe.com/billing/revenue-recovery/smart-retries]. The last try is then day 15, after the app's own day-14 lock, so Stripe never ends a plan early. "Leave past-due" keeps creating and charging invoices for someone already on FAIR; "unpaid" leaves a subscription that blocks a clean re-purchase. With cancel, paying again after day 14 is a normal new purchase; inside 14 days, fixing the card restores it. The default (8 smart retries in 2 weeks) can end before day 14.

**Card fix, a real trap:** Stripe retries on the subscription's own `default_payment_method` if it has one, even after the customer default changes [CITED: smart-retries]. Under Managed Payments the app cannot change that field itself. Sandbox must prove that updating the card in the portal gets the open invoice paid. Give the strip and Your plan a second link, "Pay now", to `latest_invoice.hosted_invoice_url` [ASSUMED to work under Managed Payments]. Also switch on the setting that emails a confirm link when a renewal needs 3-D Secure; failed authentication is not retried automatically [CITED: support.stripe.com].

Portal note: for a `past_due` subscription the redesigned portal's own page may not offer cancel, but the `subscription_cancel` deep link still works [CITED: docs.stripe.com/customer-management]. California requires online cancel, so use the deep link.

The strip copies `components/design/rack-full-strip.tsx` (mounted in `app/design/layout.tsx:44`); also show it on the rack (`/`), since a shaper may never open a design page within 14 days.

### Pattern 7: Never two plans

1. One customer per account: create with idempotency key `customer:{userId}`, store with `coalesce(existing, new) ... returning`, use the returned one.
2. Before a session: list the customer's subscriptions; any of `active`, `past_due`, `trialing`, `incomplete`, `unpaid` means "you already have a plan".
3. After creating a session, expire every **older** open session for that customer (`checkout.sessions.list({ customer, status: "open" })`). Older only, so two racing tabs cannot expire each other.
4. Button disables while waiting.
5. If the sync ever sees two live subscriptions, note the founder; do not auto-refund.
6. A stored customer Stripe no longer has (data-deletion request, or a development database reset from production) reads as "no plan" and a new one is made.

Stripe's "limit customers to one subscription" setting needs the portal login page on, which this project deliberately keeps off (`portal-configs.ts:86` `const LOGIN_PAGE_ENABLED = false;`), so do not rely on it [CITED: docs.stripe.com/payments/checkout/limit-subscriptions].

Idempotency keys are kept at least 24 h and must be reused with identical parameters [CITED: docs.stripe.com/api/idempotent_requests].

### Pattern 8: Back where they were, and other tabs or devices

- **Where they were:** one small root-layout client component remembers the last path that is not `/pricing`, `/terms`, `/privacy` or `/contact` in `sessionStorage`. One place instead of the seven `PRICING_ROUTE` links. The server accepts it only if it is on an allow-list of app routes, else `/`. The origin comes from a fixed list (the live site, the local dev ports), never a raw header.
- **Unsaved board:** `shaper-open-board` restores it after the full-page round trip (`lib/models/open-board.ts`). Undo history and a traced photo are not kept; say nothing or one line.
- **Other tabs:** `BroadcastChannel` message, then `router.refresh()`.
- **Other devices:** on focus / visibility / route change, ask a tiny server action for the current tier and refresh if it differs. Soft navigation does not re-run the root layout [ASSUMED]. No polling. Server checks already read the database each request, so actions unlock at once.

### Pattern 9: Refunds, disputes, account deletion

**Refunds (D-07).** A refund does not itself end a subscription [ASSUMED from docs silence], so on `charge.refunded` with a **full** refund of a subscription charge, the app cancels the subscription at once and records `refunded_at`. Find the subscription with `invoicePayments.list({ payment: { type: "payment_intent", payment_intent }, status: "paid" })` then `invoice.parent.subscription_details.subscription` [CITED: subscriptions/webhooks]. Ignore partial refunds. This also covers Stripe's own 60-day refunds. Put "this account has been refunded before" in the founder note so once-per-shaper is easy to check. **Disputes:** `charge.dispute.created` ends the plan the same way and notes the founder (his call). Stripe's refund default is automatic approval; the founder must change it in Managed Payments settings [CITED: how-it-works].

**Deletion.** `app/actions/account.ts` `deleteMyAccount` becomes: who, confirmation, **cancel at Stripe**, `deleteAccountData`, Clerk delete. If Stripe fails, delete nothing and say so (new reason, e.g. `plan-not-ended`). Cancel immediately with no proration or final invoice; treat "already canceled" and "no such customer" as success; expire open sessions too. Keep the Stripe customer. If the row has a customer id but the server has no key, fail rather than delete.

**Clerk-side deletion** (Clerk's own Delete account, or the dashboard) only reaches the webhook. Add a separate handler dependency `endPlan(id)` called in `handleClerkEvent` before `deleteAccountData`; a throw returns 500 and Clerk retries. Do **not** wrap the existing dependency: `lib/db/board-limits-source.test.ts:678-706` pins the route to exactly `deleteAccountData: (id) => deleteAccountData(db, id)`.

### Founder's dashboard settings (sandbox now, live at Phase 32)

Custom retries 3/5/7 then cancel; failed-payment and expiring-card emails on; 3-D Secure confirm link on; "Upcoming renewals" off; renewal-reminder timing **30 days**; Managed Payments refunds "Email me for approval"; portal login page off; webhook endpoint with the eight events.

### Anti-Patterns to Avoid
- Writing the tier from the event body or from the success address.
- Sending a price id, customer id, subscription id or full return URL from the browser.
- A scheduled job to lock accounts.
- Clerk metadata or session claims for the tier (the reader takes none, by design).
- Any billing path that imports something that can write a board.

## Seams in the Codebase

**Schema** (`lib/db/schema.ts:300-307`) [VERIFIED]:
```ts
export const accountEntitlements = pgTable("account_entitlements", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  grantTier: text("grant_tier"),
  grantSource: text("grant_source"),
  grantEndsAt: timestamp("grant_ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
```
Its comment: "Later phases add their own columns beside these (billing in Phase 29 ...) and write only those".

**Migration `0023`** (latest is `drizzle/0022_pro_file_events.sql`), additive and nullable: `stripe_customer_id` (unique index), `stripe_subscription_id`, `paid_tier`, `paid_interval`, `paid_status`, `paid_period_end`, `paid_cancel_at`, `past_due_since`, `refunded_at`, `billing_synced_at`; plus table `billing_consents`. Allow-lists in code, no CHECKs. Founder migrates production before the deploy. Add the names to `scripts/check-preference-columns.ts` (its account_entitlements line expects 6 columns).

**Reader.** `lib/db/queries.ts:274` selects only `{ grantTier, grantEndsAt }`; add the billing facts there and to the left join in `lib/db/shop-logo-queries.ts:45-50` (miss this and a paying shaper's logo vanishes from the Shop). In `lib/entitlements/reader.ts`, add `paid?` to `AccountRecord` (optional, so `PRETEND_HIGH_RECORD` and tests still type-check) and replace `liveGrantTier(record, now)` in `entitlementsFor` with "higher of live grant and live paid". The rest of the reader is unchanged. Grace and end dates then work by themselves because `now` is passed in.

**Note for the walk:** the dev picker's `free`/`low`/`high` views ignore the record. The founder must use "My own account" with the switch on.

**Move script.** `scripts/move-hand-marks.ts:215-219` deletes `hand-mark` rows on `--remove-unmarked`; a row that also carries billing would be lost. Skip rows with a `stripe_customer_id` (or blank only the grant columns).

**Choose.** `lib/pricing/choose-plan.ts` is synchronous and returns only `{ kind: "not-open" }`; its comment says the button never changes. It must: it is async now and opens a window. Outcomes: `sign-in`, `agree`, `move-up`, `your-plan`, `not-open` (kept for a server with no key). `plan-button.tsx` shows "Your plan" for the current tier; a GOOD shaper's EPIC button must move up, an EPIC shaper's GOOD button must go to Your plan, and a tier held by grant only may still buy.

**Your plan page.** Follow `components/auth/nav-auth-control.tsx:80-88` (`<UserButton.Action ... open="your-data">` and `<UserButton.UserProfilePage ...>`), used by both the desktop row and the phone menu. For the pricing page's link: `openUserProfile` with a start page is marked experimental (`__experimental_startPath`) and needs `customPages` passed by hand [VERIFIED: `node_modules/@clerk/shared/dist/types/clerk.d.ts:1803-1811`]. Simpler: show the same Your plan component in the app's own dialog from the pricing page.

**Founder note (D-09).** `lib/contact/plan-notice.ts` beside `sign-up-notice.ts`, sent with `sendWithResend` from `CONTACT_SENDER`; never throws. Send only when the write actually changed something (none to tier, low to high, `cancel_at` newly set, `refunded_at` newly set), read with old values inside one locked batch so two deliveries make one note.

## Tests That Will Bite

| Test | Why | What to do |
|---|---|---|
| `lib/billing/stripe-isolation.test.ts:197-199` | **Blocks the design as is.** Its header says later phases never need to edit it, but `billingSideDoorViolation` rejects any file outside `lib/billing/` that imports a billing file which imports `stripe`: the webhook route and the server actions | Add a named allow-list of server entry points (`app/api/webhooks/stripe/route.ts`, `app/actions/billing.ts`, `app/actions/account.ts`, the Clerk route), assert each is a route or `"use server"` file. Do not dodge it with a pass-through file. Add new pure files to `PURE_BILLING_MODULES` |
| `lib/db/board-limits-source.test.ts:561-584` | Everything under `app/api/webhooks/`, `lib/billing/`, `lib/entitlements/` may reach no board write | Billing code imports its own `billing-writes.ts`, never `account-deletion.ts` or `board-writes.ts`. Add `app/actions/billing.ts` to `PLAN_REACTOR_FILES` |
| same, `:678-706`, `:812+` | Pins the Clerk delete shape | Separate `endPlan` dependency (Pattern 9) |
| `lib/db/account-deletion.test.ts:57-79` | New table with `clerk_user_id` | Named exception (Pattern 1) |
| `lib/db/ownership.test.ts` | Actions must take no identity from the browser | `app/actions/billing.ts` awaits `auth()` first; add its cases. Webhook writes keyed by customer live outside the owner walk: add them to the "kept out on purpose" list with their own test |
| `lib/pricing/pricing-copy.test.ts:116`, `e2e/pricing.spec.ts:218-241` | Pin "Payment isn't open yet." and a signed-out press doing nothing else | Rewrite p4 |
| `lib/clerk-webhook*.test.ts` | New dependency in `ClerkWebhookDeps` | Extend |
| `lib/billing/portal-configs.test.ts`, `test-checkout.test.ts` | New setups and reason | Extend |
| `lib/auth/open-access.test.ts` | New public route; no `.protect()` | Keep POST only |
| `components/auth/nav-auth-control.test.ts`, `lib/entitlements/{reader,purity,names-source}.test.ts`, `lib/db/shop-logo-queries.test.ts`, `components/pricing/pricing-source.test.ts` | Touched surfaces | Run and extend |

**Privacy page:** `content/legal/privacy.md:26` says the app receives "only confirmation that you paid and the last four digits". The app will keep a customer id, plan status and a consent record; line 50 still reads `[PAYMENT PROVIDER]`. `content/legal/terms.md:60-62` says payments are non-refundable except by law, which contradicts the 14-day rule. Nothing is public until go-live; hand these to Phase 31.

## Legal Findings (not legal advice)

**Who must do it.** Stripe's Managed Payments terms: "SMP is not the seller of record", and for subscriptions "User must clearly and conspicuously disclose the terms of the subscription to Customers before or at checkout, including subscription amount and frequency of the charge, term length, whether the subscription automatically renews, the subscription amount upon renewal, any additional fees and costs ..., and a method for cancellation" (§3.2; "User" is the founder's business). §3.3: Stripe may refund within 60 days, and refunds required by law are the founder's cost [CITED: stripe.com/legal/managed-payments]. Do not assume Link carries the consumer-law duties.

**California, Bus. & Prof. Code 17602 as amended by AB 2863** [CITED: ca.codecond.com mirror; leginfo refused the fetch]:

| Duty | How met |
|---|---|
| (a)(1) terms clear, next to the request for consent | D-01 window |
| (a)(2), (a)(4) express consent before charging | tick box, never pre-ticked |
| (a)(3) acknowledgment with terms, cancellation policy, how to cancel, "capable of being retained" (may follow the order, (i)(1)) | **Gap: see conflict 1** |
| (a)(6) keep consent evidence 3 years / 1 year after end | consent table |
| (d)(1) online cancel: a prominent button in the account | Your plan |
| (b)(2) plans of a year or more: notice 15 to 45 days before renewal, with cancel route and business contact | **AFTER-03** |
| (h) annual reminder: product, frequency and amount, how to cancel | AFTER-03 |
| (g)(2) price change: notice 7 to 30 days before | only if prices change |

**AFTER-03 (D-08's claim): half confirmed.** With "Upcoming renewals" off, Stripe still emails before the 12-month anniversary (and the 6-month one in the UK and Australia), 15 days before by default, adjustable, at least 7 [CITED: how-it-works]. The timing fits California only at 15 days or more: set 30. **What the email says is unverified**, so it is not yet proven to meet (b)(2) or (h)(2). Read the real email before the first yearly renewal (a year after launch).

**EU / UK.**
- Durable-medium confirmation of the contract before the service begins, including the start-now consent (Directive 2011/83 art 8(7)) [CITED: legislation.gov.uk/eudr/2011/83].
- A 2026 EU court ruling reported by law firms (Sky Österreich, C-234/25) treats an online subscription service as a **digital service**, not digital content, so ticking a box does not give up the 14-day right. LOW confidence, secondary. Word D-01's box as a request to start now; never say the right is lost.
- **EU withdrawal button:** since 19 June 2026, online contracts with a withdrawal right are reported to need a "withdraw from contract here" function plus an acknowledgment by email (Directive 2023/2673) [secondary sources]. Nothing in D-01..D-09 provides it.
- **UK subscription rules start 1 January 2027** and apply to contracts entered from then, so to every sale here: pre-contract information, reminder notices about every six months, 14-day cooling-off at the start and again when a plan renews for 12 months or more, easy online exit; feedback must be optional (D-05 fits) [CITED: assets.publishing.service.gov.uk subscription-contracts-rules-guidance.pdf §4.4, §4.5, §6]. Duties sit with "the trader with whom the consumer enters into the subscription contract"; whether that is Link or the founder is unconfirmed.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| Card form, 3-D Secure | Elements | Checkout and Portal | No card data; SCA handled |
| Proration maths | Own calculation | Stripe's invoice (or `createPreview`) | Tax and second-level proration |
| Retry and card emails | Own dunning | Dashboard settings | D-08 |
| Signature check | HMAC by hand | `stripe.webhooks.constructEvent` | Timing safety, tolerance |
| Ordering of events | Event log and replay logic | Fetch current state | Order is not guaranteed |
| Expiring plans | Cron | Date compare in the reader | Already passes `now` |

## Common Pitfalls

1. **Paid shaper locked at renewal.** Exact `current_period_end` with a late message. Use the slack.
2. **Declined move-up unlocks EPIC.** Raise only on a paid invoice.
3. **Cancellation not noticed.** Flexible mode uses `cancel_at`, not `cancel_at_period_end`.
4. **New card, old card still retried.** Prove in the sandbox.
5. **Stripe cancels before day 14.** Custom 3/5/7 schedule.
6. **Code deploys before the migration.** The reader selects missing columns and every signed-in shaper reads as "unreadable". Migrate first.
7. **Dev database reset from production** brings live customer ids that a test key cannot see. Treat "no such customer" as no plan.
8. **Tier by lookup key only** breaks when a price is replaced.
9. **Link portal changes** arrive with no app action.
10. **Picker view hides the purchase** during the walk.
11. **Old portal setups still listing downgrades** stay usable until the catalogue script rewrites or switches them off.

## Code Examples

```ts
// Pure; lives with the reader. Sketch: statuses are Stripe's.
const GRACE_MS = 14 * DAY;
const SLACK_MS = 3 * DAY;
function livePaidTier(paid: PaidFacts | null | undefined, now: Date): TierId | null {
  if (!paid?.tier) return null;
  if (paid.status === "past_due")
    return paid.pastDueSince && now.getTime() < paid.pastDueSince.getTime() + GRACE_MS ? paid.tier : null;
  if (paid.status !== "active") return null;
  const end = paid.cancelAt ?? (paid.periodEnd && new Date(paid.periodEnd.getTime() + SLACK_MS));
  return end && now.getTime() < end.getTime() ? paid.tier : null;
}
```

## State of the Art

| Old | Current | Impact |
|---|---|---|
| `subscription.current_period_end` | on `items.data[]` (since 2025-03-31.basil) | Read the item |
| `invoice.subscription` | `invoice.parent.subscription_details.subscription` | Same |
| `cancel_at_period_end` | `cancel_at` in flexible billing mode | Check both |
| Classic billing mode | Flexible is default (2025-09-30) | Proration from amounts actually charged |

## Testing Without a Network

- **Pure unit tests:** mirror facts from snapshots; paid-tier rule at every boundary (day 13/14, slack, `cancel_at`); "tier rises only when paid"; what-changed notes; return-path allow-list; choose-outcome.
- **Webhook core with injected deps** (the `lib/clerk-webhook.ts` shape). Signature cases use `stripe.webhooks.generateTestHeaderString` and must live under `lib/billing/`.
- **Browser stand-in:** `SHAPER_BILLING_STAND_IN` set only in `playwright.config.ts` `webServer.env`, cookie-driven, gated on the literal `process.env.NODE_ENV` (the `lib/brand/brand-stand-in.ts` pattern), with an `e2e/prod/` spec proving it dead. Covers: window and tick, Choose per plan held, Your plan states, strip, return note. No browser test goes to Stripe.
- **Needs the founder at the sandbox:** (1) buy monthly and yearly, unlock on Mac and phone; (2) move up with good, declined and 3-D Secure cards; (3) cancel with a reason, then keep plan; (4) a failed renewal and card fix restoring it; (5) full refund in the dashboard drops to FAIR; (6) delete an account with a live plan; (7) read the actual Stripe/Link emails; (8) the California checkout repeat (on or after 2027-01-01).

A failed renewal without waiting a month: test clocks with Managed Payments are unconfirmed (24-STRIPE-ANSWERS §11). Alternative: set the failing card, then a `scripts/stripe-*` step resets `billing_cycle_anchor` to now to force an invoice [ASSUMED allowed].

## Waves

1. **Thin purchase.** Isolation-test amendment; migration 0023; reader; checkout with agreement window and consent row; confirm on return; minimal webhook. Founder buys GOOD monthly. In the same wave, the **sandbox spike**: a script that opens the three deep links on that subscription (answers move-up and card-retry questions before they are built).
2. **Your plan and cancel.** Portal setups rewritten, page in account window, pricing link, "already has a plan", cross-tab/device refresh, return path and unsaved board.
3. **Move up.** Per the spike's answer.
4. **Money going wrong.** Failed-card state and strip, refunds, disputes, founder notes, account deletion (both roads).
5. **Proof.** Stand-in browser specs, words page, founder's walk.

Where scope could be simpler: skip the own preview/confirm screen; no billing history page (portal invoices); no "keep my plan" code (portal button); no thank-you page (D-02).

## Runtime State Inventory

Not a rename phase. One item of state outside git: the two portal setups already in the Stripe sandbox, which the catalogue script must rewrite (founder runs it).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `subscription_update_confirm` works with a setup listing only same-interval prices | Pattern 4/5 | Setups need the full list; re-check what else becomes reachable |
| A2 | A declined portal move-up leaves a state the paid-invoice rule handles | Pattern 5 | Switch to own-step option |
| A3 | Portal card update leads to the open invoice being paid | Pattern 6 | "Pay now" link needed as the main route |
| A4 | A refund does not cancel the subscription by itself | Pattern 9 | Harmless (cancel is idempotent) |
| A5 | `charge.refunded` / dispute events arrive for Managed Payments charges | Pattern 9 | Refunded account keeps plan |
| A6 | Period has advanced while `past_due` | Pattern 6 | Rule unaffected |
| A7 | Soft navigation does not re-run the root layout | Pattern 8 | Extra harmless check |
| A8 | Forcing a renewal by resetting the billing anchor works | Testing | Need test clocks |
| A9 | A setup listing both periods cannot hide the switch | Pattern 4 | None; `manage` has update off anyway |
| A10 | Hosted invoice page works under Managed Payments | Pattern 6 | Drop "Pay now" |

## Open Questions (RESOLVED)

None of these is still open for research. Each was decided by the founder, carried into 29-CONTEXT.md as one of its two open rulings (each with its own plan or line), handed to Stripe as one of the four questions he was given, or is proved at one of the two sittings. Marked 2026-12-28.

### Founder decides
1. **Confirmation email (conflicts with D-08).** Recommend one email of our own per purchase and move-up, sent through the existing Resend call: the words agreed, cancellation policy, how to cancel, support address. Alternative: rely on Stripe/Link's receipt and accept that California's and the EU's "keep a copy" duty is probably unmet. Ask Stripe support first whether Link's receipt carries these. **RESOLVED:** carried as OPEN-1 in 29-CONTEXT.md, which waits for his answer. Plan 29-10 builds it on his yes and is dropped whole on his no; no other plan depends on it.
2. **EU withdrawal button.** Recommend asking Stripe whether Link provides it. If not, a "Withdraw from this purchase" button on Your plan for 14 days that emails support@ (and acknowledges to the buyer, again touching D-08). **RESOLVED:** one of the four questions given to Stripe, and part of OPEN-2 in 29-CONTEXT.md (opening without the UK and the EU until Stripe says who carries their duties). Nothing is built for it in this phase; it is a line in the go-live to-do (plan 29-08).
3. **UK rules from 1 January 2027.** Who sends the six-monthly reminders and cooling-off notices, Link or the app? Ask Stripe support before go-live. Alternative: do not sell to the UK at first. **RESOLVED:** the same: a question for Stripe and part of OPEN-2; a line in the go-live to-do.
4. **Refund rule wording (D-07).** Recommend "... unless the law gives you more" in the window and terms (UK renewal cooling-off; a second purchase's statutory right). **RESOLVED:** told to him 2026-12-28 and planned (29-CONTEXT.md, Claude's Discretion): the rule adds "unless the law gives you more". D-07.
5. **Dispute:** end the plan at once? Recommend yes. **RESOLVED:** yes, told to him 2026-12-28 (29-CONTEXT.md, Claude's Discretion). Plan 29-04 ends the plan that charge paid for.
6. **Retry setting:** agree to custom 3/5/7 then cancel. **RESOLVED:** D-06 and 29-CONTEXT.md, Claude's Discretion. Plan 29-03 Part 1 sets it: tries on day 3, 8 and 15 after the first failure, then cancel, so Stripe ends nothing before day 14; the app itself drops to FAIR at day 14.
7. **Renewal reminder timing:** set 30 days. **RESOLVED:** 30 days, told to him 2026-12-28 (29-CONTEXT.md, Claude's Discretion); set at the first sitting (plan 29-03). D-08.

### Sandbox proves
1. Move-up: amounts agree; decline; 3-D Secure; double press (A1, A2). **RESOLVED:** the first sitting (plan 29-03), whose verdict plan 29-06 reads.
2. Card update restores a failed renewal; "Pay now" (A3, A10). **RESOLVED:** the first sitting (plan 29-03), verdict line `CARD_FIX:`.
3. Refund and dispute events arrive; what the subscription does (A4, A5). **RESOLVED:** the second sitting (plan 29-09), where Stripe's tool is allowed; otherwise an open item for Phase 32.
4. Cancel sets `cancel_at`; the reason question shows and is skippable. **RESOLVED:** the first sitting (plan 29-03) and again through the app at the second (plan 29-09).
5. What Stripe and Link actually email, including the yearly reminder's words. **RESOLVED:** read at the second sitting (plan 29-09); the yearly reminder is one of the four questions given to Stripe.
6. Test clocks or anchor reset for renewals (A8). **RESOLVED:** the sandbox tool's `renew` command (plan 29-02) forces a renewal; test clocks are not used.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|---|---|---|---|---|
| Node / npm | build, tests | yes | 24.19.0 / 11.17.0 | — |
| Vercel CLI | `vercel env run` for scripts and dev | yes | not checked | — |
| Stripe CLI | local webhooks | **no** | — | Founder installs it (official installer; not done by agents). Sync-on-return covers buy, move up and cancel without it |
| Stripe sandbox + key | every real check | founder only | — | Unit tests and stand-in |

## Validation Architecture

### Test Framework
| Property | Value |
|---|---|
| Framework | Vitest (unit, node), Playwright (browser) |
| Config file | `vitest.config.ts`, `playwright.config.ts`, `playwright.prod.config.ts` |
| Quick run | `npx vitest run lib/billing lib/entitlements lib/db lib/pricing` |
| Full suite | `npm test`; touched e2e specs; `npm run test:e2e:prod` |

### Phase Requirements to Test Map
| Req | Behaviour | Type | Command | File exists? |
|---|---|---|---|---|
| BILL-02 | server picks price; no refused params; no second plan | unit | `npx vitest run lib/billing` | Wave 0 (`checkout.test.ts`) |
| BILL-03 | confirm checks owner; paid tier in reader | unit | `npx vitest run lib/entitlements lib/billing` | extend `reader.test.ts`; new `sync.test.ts` |
| BILL-04 | setups: no downgrade or interval change; move-up `always_invoice` | unit + sandbox | `npx vitest run lib/billing/portal-configs.test.ts` | extend |
| BILL-05 | access to `cancel_at`, then Free; no board write reachable | unit | `npx vitest run lib/entitlements lib/db/board-limits-source.test.ts` | extend |
| BILL-06 | 14-day boundary; strip shows date | unit + e2e | `npx playwright test e2e/billing.spec.ts` | Wave 0 |
| BILL-08 | no checkout without tick and current words; row holds words | unit + e2e | as above | Wave 0 |
| BILL-09 | full refund cancels; partial ignored; one note | unit | `npx vitest run lib/billing` | Wave 0 |
| delete | Stripe fails: nothing deleted (both roads) | unit | `npx vitest run lib/clerk-webhook.test.ts app` or the billing tests | Wave 0 |

### Sampling Rate
- Per task commit: the quick run. Per wave: `npm test` plus touched specs. Phase gate: unit, touched specs, `e2e:prod` (the full browser suite if wide), then the founder's walk. Run e2e with its own `PW_PORT`; at most two heavy jobs at once on this Mac.

### Wave 0 Gaps
- [ ] `lib/billing/{plan-state,checkout,sync,webhook,end-plan,return-path}.test.ts`
- [ ] `lib/db/billing-writes.test.ts`
- [ ] `e2e/billing.spec.ts`, `e2e/prod/billing-stand-in.spec.ts`
- [ ] Amend the isolation and deletion tests (above)

## Security Domain

### Applicable ASVS Categories (level 1)
| Category | Applies | Control |
|---|---|---|
| V2 Authentication | yes | Clerk `auth()` in every action |
| V3 Session Management | no change | Clerk |
| V4 Access Control | yes | identity and Stripe ids from the session and own row only |
| V5 Input Validation | yes | zod; allow-listed tier, interval, path |
| V6 Cryptography | yes | Stripe library signature check |
| V7 Logging | yes | fixed strings; keys redacted (`redactStripeKeys`) |

### Threat Patterns
| Pattern | STRIDE | Mitigation |
|---|---|---|
| Forged webhook | Spoofing | verify over the raw body; refuse if no secret set |
| Replay / duplicate | Tampering | 5-minute tolerance; state is re-fetched; notes only on change |
| Out-of-order writes | Tampering | `billing_synced_at` guard |
| Price tampering | Tampering | server maps tier + interval to lookup key; founders flag never from the browser |
| Wrong customer / another's session id | Elevation | customer from own row; `client_reference_id` must equal `userId` |
| Open redirect on return | Spoofing | path and origin allow-lists; no URL from the browser |
| Portal link for someone else | Information disclosure | session made only for the caller's stored customer |
| Test/live mix | Tampering | check `livemode` against the key's mode |
| Paid access from a failed charge | Elevation | tier rises only on a paid invoice |
| Plan message deleting boards | Tampering | existing source test (UF-7) |
| Deleted account still charged | — | cancel first; both deletion roads |

## Sources

### Primary
- Codebase files cited by path and line above (read this session or earlier in this research).
- `24-STRIPE-ANSWERS.md` §§2, 6, 8, 10, 11; `24-CONTEXT.md`; `24-REVIEW.md`.

### Secondary (official docs, MEDIUM)
- docs.stripe.com: payments/managed-payments/{how-it-works, update-checkout}; customer-management and portal-deep-links; billing/subscriptions/{overview, webhooks, pending-updates, prorations, cancel, billing-mode/compare}; billing/revenue-recovery/smart-retries; billing/testing; webhooks; api/checkout/sessions/create; api/idempotent_requests; payments/checkout/limit-subscriptions
- https://stripe.com/legal/managed-payments (Managed Payments terms §§3.2-3.4)
- https://support.link.com/questions/how-do-i-manage-or-cancel-a-subscription-when-it-is-sold-through-link
- https://support.stripe.com/questions/subscription-retries-for-failed-3d-secure-authorizations
- https://ca.codecond.com/codes/bpc/division-7-general-business-regulations/part-3-representations-to-the-public/chapter-1-advertising/article-9-automatic-purchase-renewals/section-17602
- https://www.legislation.gov.uk/eudr/2011/83/chapter/III/2011-10-25/data.htm
- https://assets.publishing.service.gov.uk/media/6acf97da2de3184ccf8b814e/subscription-contracts-rules-guidance.pdf

### Tertiary (LOW, search summaries only)
- Law-firm commentary on the EU withdrawal function (klgates.com, hoganlovells.com) and on Sky Österreich C-234/25 (matheson.com, insideprivacy.com)

## Metadata

- Stack: HIGH (installed and read). Architecture: MEDIUM-HIGH. Stripe behaviour: MEDIUM, with the sandbox items above. Law: LOW-MEDIUM, not legal advice.
- The research cache/classification seam was not used (all search providers off in config); tiers were assigned by hand.
- **Valid until:** about 30 days; re-check the UK and EU points before go-live.
