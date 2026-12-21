# Technology Stack — Billing (milestone v1.8 Turn on Pro)

**Project:** Shaper Assistant
**Researched:** 2026-12-20 (every "read 2026-12-20" below means the official page was fetched that day)
**Scope:** NEW capabilities only (billing, entitlements, tier limits, founders' reward, pricing page, manage/cancel, platform plans). Clerk auth, Drizzle/Neon, Vercel deploys, Resend are validated and not re-researched.
**Overall confidence:** HIGH on what each vendor's own pages say; MEDIUM on fee totals that combine two pages; items marked UNVERIFIED could not be confirmed on an official page.

---

## Recommendation in one paragraph

**Use Stripe Billing directly — hosted Stripe Checkout (subscription mode) + the Stripe Customer Portal + one signed webhook route — and do NOT use Clerk Billing.** Keep Clerk as the login and keep the existing session-token mark as the fast, no-network "is this shaper paid?" signal, but let a webhook (backed by a small Drizzle table) be the source of truth that writes the mark. Clerk Billing is *still labelled public beta in its own SDK*, has no 3D Secure (UK/EU cards that need a challenge simply fail), no tax or VAT, USD only, and — decisive for the founders' reward — discounts and custom per-customer prices can only be applied **by hand in Clerk's dashboard** (no API to apply a discount, create a price or grant a plan). Stripe direct costs the same percentage as Clerk Billing (both are card fee + 0.7%), supports every item on the milestone list through its API, and removes the three platform risks (SCA, tax, beta). Build it so Stripe's **Managed Payments** (Stripe as merchant of record, +3.5%) can be switched on at live-keys time if the founder wants tax and VAT taken off his hands; do not decide that now. Upgrade Vercel to Pro before live keys. Neon stays on its plan at launch scale.

---

## Findings against the 5 questions

### 1. Clerk Billing today (re-verified; the 2026-11-15 note is mostly still right)

| Question | Finding today | Source (read 2026-12-20) | Confidence |
|---|---|---|---|
| GA or beta? | **Still beta in the SDK.** Every `BillingApi` method in `@clerk/backend` (installed 3.16.12 AND latest 3.41.0) is tagged `@experimental ... available under a public beta, and the API is subject to change ... pin the SDK`. The docs pages no longer use the word "beta" (the overview says only "Billing regularly introduces new features and UI changes"), and no GA announcement exists in the changelog. Treat as beta. | `node_modules/@clerk/backend/dist/api/endpoints/BillingApi.d.ts` (local); jsDelivr `@clerk/backend@3.41.0` `BillingApi.d.ts`; clerk.com/docs/guides/billing/overview | HIGH |
| Plans/features, `has()` | Plans + Features in Dashboard; `const { has } = await auth()` from `@clerk/nextjs/server`; `has({ plan: 'x' })` / `has({ feature: 'y' })`; client `<Show when={{ plan: 'x' }}>`. Session token v2 carries `pla` (e.g. `u:free`) and `fea` claims. Plans are NOT synced to Stripe. | clerk.com/docs/nextjs/guides/billing/for-b2c.md; clerk.com/docs/guides/sessions/session-tokens.md | HIGH |
| `<PricingTable />` | Exists; shows plans, trials; one component, little control over founders' logic. | for-b2c.md | HIGH |
| Trials | 1–365 days per plan; **card required by default, can be turned off** (then moved to free, not charged); one trial per verified primary email, survives account deletion; must never have held a paid sub; switching plan mid-trial ends it and charges a full period; failed charge at trial end drops to free immediately, no grace. Backend API can extend a trial (`extendSubscriptionItemFreeTrial`, up to 365 days past current end). | clerk.com/docs/guides/billing/free-trials.md; BillingApi.d.ts | HIGH |
| Monthly + annual | Yes, annual at a discounted monthly rate per plan; annual-only plans exist (changelog Apr 2026). | overview.md; changelog index | HIGH |
| Coupons / promo codes | Yes, since 2026-08-10: percent or fixed amount; N cycles or **Forever**; promo code with redemption limit, new-subscribers-only, plan restriction, date window. **One applied discount per subscription item; changing plan or price REMOVES it.** | clerk.com/docs/guides/billing/discounts.md; changelog 2026-08-10 | HIGH |
| Lock a per-customer price (founders' price) | Possible only as a **custom price** created in the **Dashboard** and applied to one subscription item by hand ("Change price → Create new price"). The Backend API has `POST /v1/billing/subscription_items/{id}/price_transition` (from/to price ids) but **no endpoint to create the price**, and the SDK's `BillingApi` exposes only list plans, cancel item, extend trial, get subscription. Plan-level price edits do NOT move existing subscribers ("existing subscriptions continue at their current price"). | custom-plans.md; changelog 2025-11-13; BillingApi.d.ts | HIGH |
| Free months for a set of existing users | **Dashboard only, one account at a time:** a 100% Discount (N cycles) on an existing subscription item, or a $0 custom price. The discounts page documents no API. A brand-new subscription cannot be created for a user by API (default free plan is auto-assigned; user must check out or be transitioned). Not stated whether discounts/$0 prices need a card. | free-and-complimentary-access.md; discounts.md; default-plans.md | HIGH (absence of API: MEDIUM — docs silent, SDK confirms) |
| Proration / downgrade / cancel | Upgrades immediate; downgrades at end of cycle; paid-to-paid custom price changes start at period end (no double billing). Cancel default = end of period; `endNow` available via API. | overview.md; custom-plans.md; BillingApi.d.ts | HIGH |
| Failed payment | Trial-end failure drops to free immediately. Dunning/retry for ordinary renewals: **not documented** (webhooks expose `subscription.pastDue`, `paymentAttempt.updated`). | free-trials.md; overview | UNVERIFIED for renewal retries |
| Webhooks | `subscription.created/updated/active/pastDue`; `subscriptionItem.updated/active/canceled/upcoming/ended/abandoned/incomplete/pastDue/freeTrialEnding`; `paymentAttempt.created/updated`. | clerk.com/docs/nextjs/guides/development/webhooks/billing.md | HIGH |
| Currencies | **USD only.** | overview.md | HIGH |
| 3D Secure / SCA | **Not supported** — "payments that require a 3DS challenge will fail" (docs call out UK/EU trial renewals). | overview.md FAQ | HIGH |
| Tax / VAT | **Not supported** ("planned"). Not a merchant of record. | overview.md FAQ | HIGH |
| Refunds | **Not supported in Clerk**; done in Stripe, not reflected in Clerk's MRR. | overview.md FAQ | HIGH |
| Fees | 0.7% per transaction **plus** Stripe's 2.9% + 30¢. No monthly fee; Hobby tier covers 50,000 monthly retained users. | clerk.com/pricing; for-b2c.md | HIGH |
| One-time payments | Not offered (subscriptions only). | overview | HIGH (absence) |
| Hand-grant a plan to an existing account | No API. Dashboard only ($0 custom price / 100% forever discount per account). The founder's current hand-set `{"plan":"pro"}` metadata mark is the cheaper route and must be kept regardless. | free-and-complimentary-access.md | HIGH |
| Other | Production needs a **separate Stripe account** (dev gateway is sandbox only); subscriptions are invisible in Stripe's dashboard; no Billing in Brazil/India/Malaysia/Mexico/Singapore/Thailand; web checkout only. | overview.md | HIGH |

**Verdict on Clerk Billing for this milestone: reject.** Its pure convenience (`has()`, `<PricingTable />`) saves perhaps a day of webhook code, and costs: no SCA (revenue lost from every card that needs a challenge — common in UK/EU/AU shaping markets), no tax, no refund path, beta API, and the founders' reward (free months OR locked discounted price, for *every* account created before launch) becomes a hand-clicking exercise in a dashboard, which also silently disappears when a shaper changes plan. Re-evaluate Clerk Billing only after it drops the beta tag, adds 3DS and tax, and exposes discount/price APIs.

### 2. Stripe Billing directly — what it adds, what we build

| Need | Stripe capability | How it maps | Source (read 2026-12-20) |
|---|---|---|---|
| Free tier + 2 paid tiers, monthly + annual | Products with 2 recurring Prices each (month, year) | Free = no subscription; tiers = Price ids in env/config table | docs.stripe.com/billing/subscriptions |
| Hosted checkout | Checkout Session `mode: "subscription"` (redirect) — no card form to build, no PCI scope | Server action creates session, returns `url` | docs.stripe.com/payments/checkout |
| **3D Secure / SCA** | Handled by Checkout and by the Portal for renewals; test with card `4000002760003184` | removes Clerk Billing's biggest hole | docs.stripe.com/billing/testing |
| Trial | Legacy `trial_period_days` (≤ 730 days) in `subscription_data`; with `payment_method_collection: "if_required"` + `trial_settings.end_behavior.missing_payment_method: "cancel"` it runs **without a card** and cancels cleanly at the end (or `pause`). `customer.subscription.trial_will_end` fires 3 days before by default. | Founder chooses card or no card per offer; the "short pass" is a separate one-time Checkout (below) | docs.stripe.com/billing/subscriptions/trials/free-trials (marked "Legacy" but still supported) |
| Short pass / one-time | Checkout `mode: "payment"` | Row in an `entitlements` table with `expires_at`; Clerk Billing cannot do this at all | docs.stripe.com/payments/checkout |
| **Founders' locked price** | A Price is immutable and a subscription item keeps the Price it was created with; create separate "founders" Prices (low + high tier, month + year). Server offers them at Checkout only to founder-flagged, never-lapsed accounts. A lapse (`customer.subscription.deleted`) clears the flag in our DB. | Lock is native; "never lapses" rule is ~10 lines in the webhook | docs.stripe.com/products-prices (prices) |
| **Founders' free months** | Coupon `percent_off: 100`, `duration: "repeating"`, `duration_in_months: X`, passed as `discounts[0][coupon]` at Checkout (or a customer-restricted promotion code). Applied by **our server**, per account, via API. | Eligibility = `created_at < launch cutoff`, read from our DB/Clerk — no clicking | docs.stripe.com/billing/subscriptions/coupons |
| Promo codes | Promotion codes: `first_time_transaction`, `max_redemptions`, `expires_at`, per-customer restriction; `allow_promotion_codes` in Checkout | Marketing codes for free; founders' codes are server-applied, not typed | same |
| Manage / cancel | Customer Portal: update payment method, invoices, cancel now or at period end, switch plans (max 10 products; **cannot offer two Prices of the same product + interval in one configuration** → founders get a separate portal configuration, or plan changes happen in our own page) | Billing-portal session per click; use the per-session `configuration` param | docs.stripe.com/billing/subscriptions/customer-portal |
| Proration / downgrade timing | Configurable in portal and API (`proration_behavior`) | Match Clerk's behaviour: upgrade now, downgrade at period end | docs.stripe.com/billing/subscriptions/prorations |
| Failed payment | Smart Retries / dunning emails in Dashboard settings; statuses `past_due`, `unpaid`, `canceled`; webhooks `invoice.payment_failed`, `customer.subscription.updated` | We map `past_due` to "still entitled for N days" (founder's call) rather than instant lock | docs.stripe.com/billing/subscriptions/webhooks |
| Refunds | Dashboard/API; no fee to refund on cards | Founder refunds by hand; webhook `charge.refunded` optional | docs.stripe.com/pricing |
| Currencies | Multi-currency prices; Adaptive Pricing (automatic on Managed Payments) | Start USD-only; add later | docs.stripe.com/payments/managed-payments/how-it-works |
| Tax | Stripe Tax: 0.5% per transaction (Basic, no-code) — calculates/collects but **you still register and file**; OR Managed Payments (merchant of record, files for you) | See decision below | stripe.com/pricing |
| Test run-through | Test mode / sandbox, **test clocks** (advance time up to two billing intervals at a time to test renewal, trial end, failed renewal), Stripe CLI `stripe listen` for local webhooks, test card `4000000000000341` for post-trial failure | Satisfies "buy, unlock, cancel, re-lock" before live keys | docs.stripe.com/billing/testing |

**What we must build (nothing exotic):**
1. `app/api/webhooks/stripe/route.ts` — POST only, read the raw body with `await request.text()`, verify with `stripe.webhooks.constructEvent` (or the async variant) against `STRIPE_WEBHOOK_SECRET`. Same pattern as the existing Clerk webhook route (signed, no `auth()`, always answer 2xx for handled/ignored events). `lib/auth/open-access.test.ts` already guards webhook routes against sign-in gates — extend it. Read the Next.js 16 route-handler docs under `node_modules/next/dist/docs/` before writing (AGENTS.md).
2. An **idempotency + state table** in Drizzle (architecture researcher designs it): `stripe_events(id pk)` to ignore replays, and a subscription/entitlement row per Clerk user (`stripe_customer_id`, `tier`, `interval`, `status`, `current_period_end`, `founder`, `founder_price_lapsed_at`, `pass_expires_at`). Stripe does not guarantee event order — always re-fetch the subscription (`stripe.subscriptions.retrieve`) in the handler rather than trusting the event payload's ordering.
3. Server actions: `createCheckoutSession(tier, interval)`, `createPortalSession()`. Both resolve the Stripe customer from our table (create on first use, store `clerkUserId` in Stripe `metadata`) and never trust a price id from the browser.
4. Mirror the paid state into Clerk public metadata so the existing no-network token read keeps working (see integration below).
5. A pricing page (our own Tailwind/shadcn UI; three cards + monthly/annual toggle) — Stripe's embeddable pricing table cannot express founders' logic.

**Fees (Stripe direct):** 2.9% + $0.30 per successful domestic card + Billing 0.7% of subscription volume (stripe.com/pricing, stripe.com/billing/pricing, read 2026-12-20). International card +1.5% and currency conversion are standard Stripe surcharges but were **not itemised on the pages fetched** — UNVERIFIED this pass (the 2026-11-15 note and Polar's page both quote +1.5%). Disputes carry a separate fee (amount not on the fetched page).

### 3. Merchant-of-record options

| Option | Fee (vendor's page) | Tax | Fit for ~$5–15/mo | Verdict |
|---|---|---|---|---|
| **Stripe Managed Payments** | **+3.5% per successful transaction on top of standard processing** (stripe.com/managed-payments/pricing). Whether the 0.7% Billing fee also applies is not stated on that page — UNVERIFIED (assume yes). | Sales tax/VAT/GST in 80+ countries calculated, collected, filed and remitted by Stripe; Stripe also handles disputes, fraud, receipts (sent from "Link") | Same Stripe objects (Checkout, Billing, Portal, coupons, trials, webhooks) — **no second vendor, no second integration**. Constraints: Checkout/Payment Links only; subscriptions must be created **by Checkout** (not by API); no Connect; no custom Checkout domain; customer statement shows `LINK.COM*`; Stripe may refund within 60 days to prevent a dispute; business must pass an eligibility review; sole proprietors can be eligible; SaaS and downloadable software are supported digital categories. GA status is not labelled on the pages fetched (one third-party source says April 2026) — treat as "available, approval-gated". | **Best MoR option here; the founder's go-live choice.** |
| Paddle | 5% + 50¢ per Checkout transaction, all-in (paddle.com/pricing). Products **under $10 need bespoke pricing — contact Paddle.** | MoR, files tax | Second SDK, overlay checkout, its own subscription/discount model; founders' lock and free months need its own API. | Reject: a second billing system for the same result, and small-price terms are not self-serve. |
| Polar | Starter 5% + 40–50¢ (page shows Starter 5% + 50¢; Pro $20/mo 3.8% + 40¢) **+1.5% for non-US cards**; $15 per dispute (docs.polar.sh fees page). | MoR | `@polar-sh/sdk` 1.9.0 / `@polar-sh/nextjs` 1.2.1 exist; newer, smaller vendor. | Reject: newer vendor, same two-system cost, no advantage over Stripe's own MoR. |
| **Lemon Squeezy** | Closed to new sign-ups; **"will shut down on March 31, 2027"** (lemonsqueezy.com banner), stores are being migrated to Stripe Managed Payments. | — | — | **Never use.** |

**Net to the founder per charge (domestic card, USD; arithmetic by me from the quoted rates):**

| Price | Stripe direct / Clerk Billing (3.6% + 30¢) | + Managed Payments (7.1% + 30¢, Billing fee assumed) | Paddle (5% + 50¢) |
|---|---|---|---|
| $5/mo | $4.52 | $4.35 | $4.25 |
| $9/mo | $8.38 | $8.06 | $8.05 |
| $15/mo | $14.16 | $13.64 | $13.75 |
| $50/yr | $47.90 | $46.15 | $47.00 |

Annual billing removes most of the 30¢ penalty; a $5 monthly price is the practical floor for any option here. Managed Payments costs roughly 1.0–3.5% of revenue more than doing it yourself, in exchange for the founder never having to register for or file VAT/sales tax abroad (the EU in particular expects VAT on digital services to consumers from a non-EU seller's first sale — general knowledge, MEDIUM; the founder should confirm with an accountant either way).

**Decision for the roadmap:** build the Stripe integration to be Managed-Payments-compatible from day one (Checkout-created subscriptions only; no API-created subscriptions, no invoice items, no Connect) and make "Managed Payments on/off" a go-live switch the founder chooses with live keys, not a code fork. If Stripe declines the eligibility review, fall back to Stripe Tax (0.5%) plus the founder registering where needed.

### 4. Recommended stack (versions as of 2026-12-20)

#### Core
| Technology | Version | Purpose | Why |
|---|---|---|---|
| `stripe` (Node SDK) | **^23.4.0** (npm latest 23.4.0) — pin the API version explicitly in the constructor (docs currently show `2026-09-30.endive`; confirm the SDK's bundled default before pinning) | Create Checkout/Portal sessions, retrieve subscriptions, verify webhooks | Official, server-only, works in Next.js route handlers/server actions. Pinning stops Stripe's dated API versions from changing behaviour under live money. |
| Stripe Checkout (hosted, redirect) | n/a | Card entry, SCA, Apple/Google Pay, promo field, trial, free-months coupon | Zero PCI scope, handles 3DS, supports every offer in the milestone |
| Stripe Customer Portal | n/a | Update card, invoices, cancel, optional plan switch | "Manage/cancel" with no UI to build |
| Stripe webhooks | n/a | Source of truth for paid state | One route, signature-verified |
| Existing: `@clerk/nextjs` | keep **7.8.2** (latest is 7.15.3; do not upgrade mid-milestone) | Identity; `clerkClient().users.updateUserMetadata` to mirror paid state; same call pattern as `app/actions/account.ts` | No new dependency |
| Existing: Drizzle + Neon | keep | New additive tables (billing state, event ledger, entitlements/passes) | CLAUDE.md rule: additive migration to production **before** the deploy, founder-run |
| Existing: Resend | keep | Founder's/shaper emails (founder pings on new subscriber optional) | Already wired |

#### Supporting
| Library | Version | Purpose | When |
|---|---|---|---|
| `stripe` CLI (dev tool, not a dependency) | latest (docs mention v1.43.3+) | `stripe listen --forward-to localhost:3000/api/webhooks/stripe`, trigger events | Local webhook testing and the buy/unlock/cancel/re-lock run-through |
| Vitest (existing) | ^4.1.11 | Unit-test the pure tier/limit rules and the webhook-to-state mapper with fixture events | Put every tier limit and the founders' eligibility rule in `lib/` as pure functions, like `lib/premium.ts` |

No new runtime packages other than `stripe`.

#### Integration with the existing session-token mark (important)
- Today `isPremiumClaims` reads `claims.metadata.plan === "pro"`. The founder's hand-set accounts must keep working unchanged, so **do not reuse `plan` for Stripe-driven state**: a webhook that rewrites `plan` would erase a hand-granted "pro" the moment that account touches billing.
- Add a second small key, e.g. `publicMetadata.billing = { tier: "low"|"high", st: "active"|"past_due", exp: <period end epoch> }`, written by the webhook through `clerkClient().users.updateUserMetadata`. The session-token template already copies public metadata into the `metadata` claim; Clerk says to keep **custom claims under ~1.2 KB** and warns that a cookie over 4 KB breaks the app (session-tokens.md), so keep this object tiny.
- New rule body: premium = hand mark `plan:"pro"` **OR** `billing.tier` is a paid tier whose status is current. `isPremiumClaims` keeps its signature; add a sibling `tierFromClaims`. Pure, no imports, same tests style.
- The claim is a *fast hint*, not the authority. **Enforce limits (saved-board counts, private-board counts, file gates) from the database row inside server actions**, because (a) a token can lag the webhook by up to its lifetime, (b) counts need the DB anyway. Immediately after returning from Checkout, read the DB row (not the token) for the "you're Pro now" screen and then force a token refresh on the client. Exact token lifetime/refresh behaviour was **not re-verified** this pass — UNVERIFIED; the architecture researcher should confirm with Clerk's `session.reload()` docs.
- Keep a nightly or on-demand "reconcile" script (Stripe → DB → Clerk) for the case a webhook is missed; Stripe also retries failed deliveries for days.

#### What NOT to add
| Do not add | Why |
|---|---|
| **Clerk Billing** (`<PricingTable />`, `has({plan})`, Clerk plans) | Public beta SDK, no 3DS, no tax, USD-only, dashboard-only discounts/prices, no hand-grant API (see §1). Leaving Billing disabled in the Clerk dashboard also avoids two sources of truth. |
| `@stripe/stripe-js`, `@stripe/react-stripe-js`, Stripe Elements / PaymentIntents | Hosted Checkout is a redirect to a URL; no browser SDK needed and no card data touches our pages. |
| Stripe Payment Links, embeddable Pricing Table | Cannot apply founders' eligibility or per-account coupons. |
| Stripe **Trial Offers API** (`2026-09-30.endive`) | Checkout support is private-preview only and the Portal cannot update subscriptions with trial offers (docs.stripe.com/billing/subscriptions/trials). Use plain `trial_period_days`. |
| Subscription Schedules, usage-based metering, invoicing/`send_invoice` | Not needed; also unsupported with Managed Payments or Portal edits. |
| Lemon Squeezy | Shutting down 2027-03-31. |
| Paddle / Polar / a billing-wrapper SaaS (Autumn, Lago, Orb, Chargebee) | Second vendor for no gain over Stripe + Managed Payments. |
| A job queue / Vercel Workflow / Redis for webhooks | A signed route + an idempotency table is enough at this scale. |
| Server-side generation of the Pro files "because we're billing now" | See §5: the files are built in the browser, so a server gate on *building* them is impossible; gate the **UI and the worker entry** and accept that determined users can bypass it, or move generation server-side as a separate, costed decision. |
| `.env.production*` files or committing any Stripe key | Existing CLAUDE.md rule; Stripe keys (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) are server-only in Vercel, test keys in Development/Preview, live keys in Production only. Never `NEXT_PUBLIC_` a secret. |

#### Installation
```bash
npm install stripe@^23.4.0
# local webhook testing (not a dependency)
brew install stripe/stripe-cli/stripe
```

---

### 5. Vercel and Neon

| Question | Finding | Source (read 2026-12-20) | Confidence |
|---|---|---|---|
| Hobby commercial-use rule | Vercel's Terms §4: "You shall only use the Services under a Hobby plan for your **personal or non-commercial use**." The fair-use page says all commercial usage requires Pro or Enterprise. **The Terms do not define "commercial"** (no list naming payments/ads), and the fair-use page's "Examples/Never fair use" lists were empty in the fetched copy — so "taking payment is listed as commercial" in the 2026-11-15 note is **not verifiable** on the pages I could read. A site charging subscriptions is commercial by any ordinary reading. | vercel.com/terms (§4); vercel.com/docs/limits/fair-use-guidelines | HIGH on the rule, UNVERIFIED on the explicit "payments" wording |
| Pro cost | **$20/month platform fee, includes 1 deploying seat and $20 monthly usage credit**; extra seats $20 each; Viewer seats free; credit expires monthly; Flat Rate CDN tier with 1M requests / 1 TB included. Spend-management alert defaults at $200. | vercel.com/docs/plans/pro-plan (updated 2026-12-14); vercel.com/pricing | HIGH |
| Recommendation | **Move the team to Pro before live Stripe keys** (can stay on Hobby through the whole test-mode build). Also gains: 6,000 deploys/day, 1 day runtime logs (useful for webhook debugging; Hobby keeps only 1 hour). | vercel.com/docs/plans/hobby | HIGH |
| Neon today | Free: permanent, 100 CU-hours per project, 1 GB storage per project shown, scale-to-zero always on (5 min). **Launch: $0.106 per CU-hour + $0.35 per GB-month, no monthly minimum**, invoices under $0.50 not collected; Scale $0.222/CU-hour. | neon.com/pricing | HIGH |
| Neon guidance | Billing adds a webhook write path and a per-request entitlement read; both are tiny. Stay on Free through test mode; move to Launch around live keys if compute-hours climb (budget a few dollars a month at light load; the old note's "~$15" is an upper-ish guess). A cold start after scale-to-zero costs the webhook a few hundred ms, which Stripe tolerates (it retries). | neon.com/pricing | MEDIUM |
| Running cost to cover | Vercel Pro $20 + Neon ~$0–15 + Clerk $0 + Stripe per-charge fees ≈ **$20–35/month fixed** (unchanged from the prior note). | — | MEDIUM |

#### Platform limits for building the Pro files in a Vercel function (limits only)

From vercel.com/docs/functions/limitations (page dated 2026-12-11), Node.js runtime with Fluid compute:

| Limit | Hobby | Pro |
|---|---|---|
| Max duration | 300 s (default and max) | 300 s default, **800 s max**; 1800 s "extended" is **beta** |
| Memory / CPU | 2 GB / 1 vCPU | 2 GB default, **4 GB / 2 vCPU max** |
| Bundle size (uncompressed) | 250 MB | 250 MB; "large functions" up to 5 GB are **beta** |
| Request body | 4.5 MB (20 MiB is public beta; needs Pro's 4 GB memory) | same |
| Response body | **4.5 MB unless streamed**; over-limit returns 500 | same — stream, or write to Vercel Blob and return a (signed) URL |
| Other | 1,024 file descriptors shared | same |

Implications: a jsPDF long sheet, a `.dxf`, or an OpenCascade-built STEP file would all fit the time and memory limits on **either** plan if the work is seconds long, but (a) any file over 4.5 MB must be streamed or put in Blob, (b) a WASM CAD kernel such as OpenCascade (tens of MB of `.wasm`) fits under 250 MB but needs a cold-start budget and `outputFileTracingIncludes` for the wasm asset (Next.js, per Vercel's bundle-size note), and (c) the platform page says "Full Node.js coverage" but **does not mention WebAssembly**, so OpenCascade-in-a-function is UNVERIFIED and needs a spike. Functions bill Active CPU/Provisioned Memory beyond the Pro credit ($0.128/CPU-hour, $0.0106/GB-hour). Crucially for this milestone: **files built in the browser worker cannot be server-gated** — anyone can call the worker. If the founder wants Pro files to be genuinely paywalled, generation must move server-side (architecture researcher's decision; platform limits above say it is feasible for typical sizes).

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|---|---|---|---|
| Billing engine | Stripe Billing direct | Clerk Billing | Public beta; no SCA/tax/refunds; USD only; founders' discounts/prices Dashboard-only with no API |
| Billing engine | Stripe Billing direct | Paddle | 5% + 50¢, bespoke pricing under $10, second system |
| Billing engine | Stripe Billing direct | Polar | Newer vendor; 5% + 50¢ (+1.5% intl) on Starter |
| Billing engine | Stripe Billing direct | Lemon Squeezy | Closing 2027-03-31 |
| Tax | Managed Payments toggle at go-live (fallback: Stripe Tax 0.5%) | Do nothing | Cross-border VAT/GST exposure for a solo founder |
| Trial | `trial_period_days` (+ optional no-card) | Stripe Trial Offers | Checkout preview-only; Portal can't edit |
| Founders' lock | Separate immutable Stripe Prices | Discount on one public Price | A coupon disappears on plan change; a Price stays put |
| Entitlement read | DB row + tiny token hint | Token only / DB only | Token lags; DB-only adds a read to every gate |

## Sources (all read 2026-12-20 unless noted)

- Clerk: clerk.com/docs/guides/billing/overview(.md); /nextjs/guides/billing/for-b2c.md; /guides/billing/free-trials.md; /discounts.md; /free-and-complimentary-access.md; /custom-plans.md; /default-plans.md; /nextjs/guides/development/webhooks/billing.md; /guides/sessions/session-tokens.md; clerk.com/pricing; changelog 2025-11-13 (plan price updates) and 2026-08-10 (discounts); `@clerk/backend` `BillingApi.d.ts` (local 3.16.12 and jsDelivr 3.41.0). HIGH.
- Stripe: docs.stripe.com/billing/subscriptions/{trials, trials/free-trials, coupons, customer-portal}; /billing/testing (test clocks); /payments/managed-payments (+ /eligibility, /how-it-works); stripe.com/pricing; stripe.com/billing/pricing; stripe.com/managed-payments/pricing. HIGH.
- Lemon Squeezy: lemonsqueezy.com/blog/2026-update (banner: shut down 2027-03-31). HIGH.
- Paddle: paddle.com/pricing. Polar: polar.sh/docs/merchant-of-record/fees. HIGH.
- Vercel: vercel.com/terms (§4); /docs/limits/fair-use-guidelines (2026-12-15); /docs/plans/hobby (2026-11-12); /docs/plans/pro-plan (2026-12-14); /docs/functions/limitations (2026-12-11); vercel.com/pricing. HIGH / see UNVERIFIED notes.
- Neon: neon.com/pricing. HIGH.
- npm registry (versions): stripe 23.4.0, @clerk/nextjs 7.15.3, @clerk/backend 3.41.0, @paddle/paddle-node-sdk 3.13.0, @polar-sh/sdk 1.9.0, @polar-sh/nextjs 1.2.1, @lemonsqueezy/lemonsqueezy.js 4.0.0, @stripe/stripe-js 10.5.1.
- Prior note: `.planning/research/pricing-tiers-2026-11-15.md` §3 (re-verified; two corrections: Clerk Billing is still public beta per its SDK; Vercel's "payments are commercial" wording is not on the pages I could read).

## Items left UNVERIFIED (carry to phase-level research)

1. Whether Managed Payments' fee stacks with the 0.7% Billing fee, and its exact GA/approval timeline for a US sole proprietor (founder should start the eligibility request early).
2. Stripe's international-card (+1.5%) and currency-conversion surcharges and the dispute fee on stripe.com (not itemised on fetched pages).
3. Clerk session-token refresh timing after a webhook-driven metadata change (affects the post-Checkout "unlock now" screen).
4. Whether an OpenCascade/WASM build runs acceptably in a Vercel Node function (cold start, memory, tracing the `.wasm`).
5. Clerk's renewal dunning behaviour (irrelevant if Stripe direct is chosen).
6. The explicit "payments count as commercial" sentence for Vercel Hobby; treat the site as commercial regardless.
7. The confidence-classification seam (`gsd_run query classify-confidence`) was not run; tiers above are assigned by source type (official vendor page read the same day = HIGH).
