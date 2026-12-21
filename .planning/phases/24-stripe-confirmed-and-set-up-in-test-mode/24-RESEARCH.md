# Phase 24: Stripe Confirmed and Set Up in Test Mode - Research

**Researched:** 2026-12-21
**Domain:** Stripe Managed Payments (MP) + Stripe Billing, catalogue script, Customer Portal, Vercel env handling
**Confidence:** MEDIUM (official Stripe/CDTFA/GOV.UK pages read 2026-12-21; MP eligibility, MP sandbox access and several MP behaviours are NOT documented and are listed as questions for Stripe)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**The Stripe account**
- **D-01:** Shaper Assistant gets a **Stripe account of its own**, added under the founder's existing Stripe login (or a new login if he has none). It is set up as **him, a US sole proprietor**, apart from any company (e.g. not Del Mar Oceanographic). Its money, tax and test data never mix with another business. **The founder creates the account and enters every personal, tax and bank detail himself.** Agents never create it, never type those details, and never sign in for him. — **Reversibility:** one-way — moving to a company later means a new Stripe account and moving every subscription across. Stripe's Managed Payments review is also of this legal seller.
- **D-02:** The name buyers see on Stripe's checkout and receipts is **"Shaper Assistant"**. With Managed Payments the card statement reads `LINK.COM*` plus a short name (Stripe's rule), something like `LINK.COM*SHAPERASSIST`.
- **D-03:** Stripe **test** keys live **only in Vercel's Development environment** and reach the Mac (and every worktree) through the usual `vercel env pull`. They are **never** in Preview or Production, because preview builds read the real shapers' database. The founder pastes the keys into Vercel himself. Agents never read, print or name a `.env*` file (CLAUDE.md, the memory's sandbox walls). The live site has no Stripe key at all until Phase 32.

**Asking Stripe to sell (Managed Payments)**
- **D-04:** The founder **applies for Managed Payments right away**, as soon as the account exists. Applying means activating the account (his details and a payout bank), and nothing is charged. Stripe's approval is the slowest step in the milestone, and nothing in the app depends on it until Phase 29, so the answer can come back while Phases 25–28 are built.
- **D-05:** **Claude drafts the questions; the founder sends them.** A short, numbered, plain-English list goes to Stripe through support (chat or email) inside his account. The founder pastes the replies back, and they are filed **word for word** in the phase's write-up (D-14). The list must cover at least:
  1. Is a US sole proprietor in California selling a SaaS subscription eligible, and how long does the review take?
  2. The full fee: Managed Payments' 3.5% plus card processing — does Stripe Billing's 0.7% stack on top?
  3. Which countries Managed Payments sells to.
  4. Which emails Stripe sends itself: receipts, a reminder before a **yearly** renewal, a failed card, a trial ending.
  5. Whether the 14-day refund rule (full refund within 14 days of a shaper's first payment, once per shaper, renewals not refunded) is allowed, and who issues the refund. Also: when and why Stripe refunds on its own (the "may refund within 60 days to prevent a dispute" rule).
  6. Whether separate founders-only prices on the same products, and switching between them in the Customer Portal, work under Managed Payments.
  7. Whether Stripe's checkout collects the EU/UK "immediate access" consent itself.
  8. That Stripe, as seller, files California sales tax under SB 122 from 2027-01-01.
  9. Whether Managed Payments and its tax calculation can be tried in a sandbox or test mode before approval.
- **D-06:** **If Stripe says yes:** sell to **every country Managed Payments allows**. Stripe handles each country's tax.
- **D-07:** **If Stripe says no:** the route is **decided when the answer arrives**. Both routes are written out in full now: (a) **US only at first**, where he registers only with California (CDTFA), Stripe Tax watches the other states' thresholds, and shapers abroad keep the free tier; (b) **everywhere, and register**, with EU VAT through one EU filing, UK VAT and others as needed. Each route lists what the founder must register for, what it costs (Stripe Tax 0.5% per sale) and what changes in later phases. Not legal or tax advice; the write-up says to confirm with an accountant.

**The founders' price in Stripe**
- **D-08:** A founder's half price lives in **separate founders-only Stripe Prices**: low tier $3/mo and $24/yr, high tier $7.50/mo and $60/yr. They sit on the same products as the normal prices. Half price is part of the price itself, so it survives monthly ↔ yearly and low ↔ high moves. A coupon would not: Stripe drops a discount on a plan change. Our server is the only thing that ever offers a founders' price, and only to a founder. — **Reversibility:** costly — once a real founder subscribes on these prices, changing how half price is held means moving live subscriptions.
- **D-09:** Phase 24 must **prove in test mode** that a founder can move between founders' prices and **never sees or lands on a normal price** (e.g. a separate Customer Portal configuration for founders, passed per session). It must also prove a non-founder can never reach a founders' price. The recipe is written down for Phase 30.
- **D-10:** A founder's **3 free months are granted by the app, not Stripe**. At go-live every founder simply has the low tier for 3 months, with no checkout, no card and nothing to click. Stripe sees a founder only when they pay. The app's own record (Phase 25/30) holds the free-until date. This **replaces the Stripe no-card trial** that success criterion 3 mentions: Phase 24 does **not** need to prove a Stripe trial, and instead tries the paying moment (D-11).
- **D-11:** **"Start paying now."** Whenever we contact a founder about the free months (the emails and any note on the site), there is a way to **end the free months that day and start paying right away** if they love the app. That means a checkout at $3/$24, or the high tier at $7.50/$60 within the first 60 days. Phase 24 tries this checkout in test mode and writes the recipe. The emails and the button themselves are Phase 29–31 work.
- **D-12:** **When the free months start is decided in Phase 30.** The founder leans toward **go-live day for everyone**, so everyone's free months end on one date, which is easy to announce. The other choice is each founder's first visit after go-live, which is fairer to seasonal shapers. The Phase 24 recipe must work with either.

**How the prices get into Stripe**
- **D-13:** The tiers and all **8 prices** (4 normal, 4 founders') are made by **a re-runnable script**, not by hand in the dashboard. Running it twice changes nothing. The app finds each price by a fixed **lookup key**, never a pasted price id. The same script later makes the real (live) prices at go-live, run by the founder, with his OK and his live key, in Phase 32. It refuses a live key unless told explicitly. Modelled on `scripts/seed-blanks.ts`: a `--check` mode reads every product and price back and compares it with what the script expects. The `stripe` npm package may be added. That changes nothing on the live site, because no code path calls it there. — **Reversibility:** costly — the lookup keys become the contract every later phase (checkout, webhook, pricing page) reads.
- **D-14:** For now the test tiers carry **plain stand-in names**, e.g. "Low tier" and "High tier". The script renames them once the founder picks the real names in Phase 27. Renaming a product never touches its prices.
- **D-15:** Everything is written down in **one plain-English page in this phase's folder** (e.g. `24-STRIPE-ANSWERS.md`; the planner picks the name). It holds Stripe's replies word for word, the yes route and both no routes (D-07), the eight prices and their lookup keys, the test-checkout results (CA/UK/EU tax, the 3D Secure card), and the founders' recipe (D-08 to D-12). Phases 29 and 30 read it from there. It is not published as an Artifact.

### Claude's Discretion
- **Sandbox vs the account's own test mode, and how many.** Use whatever Stripe currently recommends for an account that will run Managed Payments. The default is **one sandbox**, unless research finds Managed Payments or its tax calculation only shows in the account's own test mode. The Phase 32 run-through gets a clean slate from fresh test customers and test clocks rather than a second copy. Write the choice and the reason in the D-15 page.
- The exact lookup-key names, the script's file name and flags, and how the throwaway test checkout is made (a small script that opens a Stripe-hosted checkout link is enough; no page in the app).
- How the founder runs the steps that touch his account: he follows a numbered checklist, and agents run only test-mode commands.

### Deferred Ideas (OUT OF SCOPE)
- When a founder's free months start (go-live day vs first visit): Phase 30, leaning go-live day (D-12).
- The "start paying now" button and the free-months emails themselves: Phases 29–31 (D-11).
- Which no-route to take if Stripe declines Managed Payments: decided when the answer arrives (D-07).
- Real tier names on the Stripe products: Phase 27 (D-14).
</user_constraints>

*(No requirement IDs were assigned to this phase; findings are traced to success criteria SC1–SC4 in the ROADMAP/CONTEXT `<domain>` block and to D-01..D-15. `<phase_requirements>` is therefore omitted.)*

## Summary

Phase 24 is groundwork: a Stripe account only the founder can make, a plain-English question list he sends to Stripe, a re-runnable script that puts 2 products and 8 prices (plus two Customer Portal configurations) into a Stripe sandbox, a throwaway test checkout, and one written answers page. Nothing ships to the live site. The Stripe documentation read on 2026-12-21 is good enough to plan all of it, but it **contradicts or strains five of the locked assumptions**, listed first because they change plans.

**Contradictions and strains (read first):**
1. **Fees stack, and tax is inside the fee base (D-05 Q2, SC1).** MP is 3.5% *on top of* normal card processing (2.9% + 30c domestic), charged on the **tax-inclusive total**, and Stripe Billing's **0.7%** is also charged on subscription payments (this settles the "UNVERIFIED" line in STACK.md: it is YES). A $6 plan nets about $5.27 (12.1% gone); $48 nets $44.29 (7.7%). Whether Billing's 0.7% base includes tax, whether the 3.5% and 0.7% come back on a refund, and whether MP passes tax through are **docs don't say** (the same MP pricing page gives two examples that disagree on what the seller receives of the tax). [CITED: stripe.com/managed-payments/pricing, stripe.com/billing/pricing]
2. **The app cannot put its own immediate-access consent beside the Subscribe button (affects Phase 29, BILL-08; D-05 Q7).** MP's checkout does not support `custom_text[submit][message]`, and the docs do not say whether MP itself collects the EU/UK waiver. Link (the MP seller) also gives EU/UK buyers a statutory 14-day cooling-off and refuses "change of mind" refunds elsewhere. The founder's 14-day-for-everyone rule is not forbidden (the seller can still refund), but who is "the seller" for EU/UK consent is open. [CITED: docs.stripe.com/payments/managed-payments/update-checkout, link.com/terms]
3. **D-08 (same products) works only with two separate portal configurations (D-09).** Stripe: you "can't offer [two prices with the same product and interval] together in a single portal configuration". Plan: one normal and one founders configuration, chosen per portal session. How the portal displays a current price that is not in the configuration's list is **docs don't say**, so D-09's proof must be a real sandbox run, and the server must pick the configuration from the price the subscription is actually on. [CITED: docs.stripe.com/customer-management]
4. **California, SC2 (J).** SB 122 makes SaaS taxable from **2027-01-01**, which is 11 days after today (2026-12-21). A California test checkout run before then should show **$0** tax, which proves nothing. Honest proof: run it again on or after 2027-01-01 (or simulate with a test clock, which tests Stripe Tax, not MP). The founder lives in California, so a seller's permit is needed on the no-route whatever thresholds say. [CITED: cdtfa.ca.gov/formspubs/l1036.pdf, docs.stripe.com/tax/supported-countries/united-states/california-software-tax]
5. **D-03 / Vercel (M).** A Vercel **Secret** variable pulls as a placeholder (the 2026-12-14 `[SENSITIVE]` trap). The Stripe test key must be a **Config (readable) variable in Development only**. Today **no STRIPE_* variable exists in any Vercel environment** (checked by name only). The installed Vercel CLI is 60.1.3; the documented per-environment flags need 64.6.0+, so upgrade first. `vercel env run -- <cmd>` lets an agent run the script with the Development values and **no file on disk**. [VERIFIED: `vercel env ls <env>` names-only run 2026-12-21; CITED: vercel.com/docs/environment-variables/sensitive-environment-variables]

**Also:** MP sandbox access *before approval* is undocumented (Q9 is the gating question for SC2). If it is not available, SC2 is split: catalogue + portal + 3DS can be proven in a plain sandbox; MP-specific tax and checkout wait for approval. The `stripe` npm package is **SUS only because the latest release (23.4.0, 2026-12-17) is 4 days old**; it is the official SDK (36M weekly downloads, repo stripe/stripe-node), so keep it and add a `checkpoint:human-verify` before install.

**Primary recommendation:** Build one pure planner module (`lib/billing/stripe-catalog.ts`, tested with no Stripe account) and one script (`scripts/stripe-catalog.ts`, `--check` mode, test-key allow-list, Development-env run via `vercel env run --`), keep MP-dependent checks behind a founder-approval gate, and let the founder's question list (Section "Questions for Stripe") go out the day the account exists.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Stripe account, MP application, bank/tax details | Founder (off-system) | — | D-01: agents never create or sign in |
| Test keys storage | Vercel Development env | Founder's Mac via pull | D-03 |
| Catalogue (products, prices, lookup keys) | Stripe (sandbox) | Script in repo (`scripts/`) | D-13 script is the source of truth; Stripe holds the objects |
| Which price a given shaper may be offered | API / Backend (server, Phase 29/30) | — | D-08: only the server offers a founders' price; never trust a browser-sent price id |
| Portal configuration choice per session | API / Backend | Stripe (configurations) | D-09 per-session `configuration` |
| Tax calculation, collection, filing | Stripe MP (seller of record) | Stripe Tax (no-route only) | MP computes tax itself; `automatic_tax` is unsupported on MP sessions |
| Free months (3 months at low tier) | App database (Phase 25/30) | — | D-10: Stripe never sees a founder until they pay |
| Price-planning / key-guard logic | `lib/billing/*.ts` pure, unit-tested | Script wires it | Same rule as geometry: testable with no network |
| Receipts, renewals, failed-card emails | Stripe/Link (MP) | App (Phase 31) for anything extra | Link sends its own; seller controls three toggles |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `stripe` (stripe-node) | 23.4.0 (npm `latest`, published 2026-12-17) | Catalogue script, later Checkout/portal/webhook server code | Official SDK; pins API version `2026-12-16.endive` [VERIFIED: scratch install `cjs/apiVersion.js`: `ApiVersion = '2026-12-16.endive'`; npm registry] |
| `tsx` | ^4.23.12 (already installed) | Run the TypeScript script | Same as `scripts/seed-blanks.ts` [VERIFIED: package.json:56] |
| `vitest` | ^4.1.11 (already installed) | Pure-logic tests | [VERIFIED: package.json:58] |
| `zod` | ^4.4.3 (already installed) | Validate env/inputs in pure planner | [VERIFIED: package.json:43] |

### Supporting
| Tool | Version | Purpose | When to Use |
|------|---------|---------|-------------|
| Vercel CLI | local 60.1.3, npm latest 69.6.1 | `env add/ls/pull/run` | Upgrade first (`--environment` flags need >= 64.6.0; `env set` >= 69.0.0) [CITED: vercel.com/docs/cli/env] |
| Stripe CLI | not installed (not checked) | optional `stripe sandbox create` anonymous sandbox | Only if the founder wants a no-account try; needs an email; never `--from-git` (sends git email) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| One sandbox | Account's own legacy test-mode sandbox | Stripe: "For new integrations, use general sandboxes"; the legacy test mode shares some settings with live mode. Choose one general sandbox. [CITED: docs.stripe.com/sandboxes] Docs don't say whether MP activation shows in a new sandbox (Q9, Q10). |
| Custom product IDs | metadata lookup | Product `id` may be overridden but "must be unique across all products" [CITED: docs.stripe.com/api/products/create] — simplest idempotency; archived products keep their id (ASSUMED). |
| Portal configs found by pasted id | Found at run time by `metadata` | Matches D-13's "never a pasted id" spirit; list+filter client-side (list API only filters active/is_default) [VERIFIED: esm/resources/BillingPortal/Configurations.d.ts:872-885] |

**Installation (Phase 24 plan, behind a human-verify checkpoint):**
```bash
npm install --save-exact stripe@23.4.0
```
Rationale for exact pin: the SDK pins an API version per release; a floating caret could change the API version under the app. [ASSUMED: release cadence is frequent]

**Version verification:** `npm view stripe version` -> 23.4.0; `time.modified` 2026-12-17T20:54:24Z; engines node >= 20; MIT; zero dependencies; scripts only `test`/`prepack` (no postinstall). [VERIFIED: npm registry, `npm view`]

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| `stripe` | npm | many years; latest release 4 days old | ~36.5M/wk | github.com/stripe/stripe-node | SUS (reason `too-new`: latest version 4 days old; package itself is long-established) | Flagged — planner adds `checkpoint:human-verify` before `npm install`; optionally install an earlier 23.x after review. [WARNING: flagged as suspicious — verify before using.] |

**Packages removed due to SLOP verdict:** none
**Packages flagged SUS:** `stripe` (false positive from release age; registry shows no postinstall and zero dependencies [VERIFIED: `npm view stripe scripts.postinstall` empty])
No other new packages: the script uses `tsx`, `vitest`, `zod` already in package.json.

## Architecture Patterns

### System Architecture Diagram

```
FOUNDER (only he can)                         AGENTS (test mode only)
----------------------                        -------------------------
Create Stripe account (D-01) ----+
Activate + Managed Payments      |
  "Get Started" (D-04)           |
Send question list (D-05) -------+--> Stripe replies (filed word for word, D-15)
Create sandbox + restricted      |
  test key (rk_test_...)         |
Paste key into Vercel            |            vercel env run --environment development --
  Development (Config type) -----+--------->   npx --no-install tsx scripts/stripe-catalog.ts [--check]
                                                    |
                          lib/billing/stripe-catalog.ts (PURE: desired catalogue,
                           key-prefix guard, diff planner)  <-- vitest, no network
                                                    |
                                                    v
                     Stripe sandbox API (version 2026-12-16.endive)
        products.retrieve/create  -->  prices.list({lookup_keys}) -> create / transfer_lookup_key
        billingPortal.configurations.list/create/update (metadata marks normal|founders)
                                                    |
                                  +-----------------+------------------+
                                  v                                    v
                 scripts/stripe-test-checkout.ts              Portal session test
                 checkout.sessions.create({mode:'subscription',  billingPortal.sessions.create
                   managed_payments:{enabled:true}, line_items})   ({customer, configuration})
                 -> prints hosted URL (agent never pays)         -> founder opens URL
                                  |
                 FOUNDER opens URL: CA / UK / EU billing address,
                 cards 4242..., 4000002760003184 (3DS)
                                  |
                 AGENT read-back: checkout.sessions.retrieve (total_details.amount_tax,
                 managed_payments, line_items, subscription) -> results into 24-STRIPE-ANSWERS.md
```

### Recommended Project Structure
```
lib/billing/
├── stripe-catalog.ts        # desired catalogue (2 products, 8 prices), lookup keys, key guard, diff planner (pure)
├── stripe-catalog.test.ts   # vitest, node env, no network
├── portal-configs.ts        # desired portal configurations as data (pure)
├── portal-configs.test.ts
└── founders-guard.ts        # pure: lookup key a given shaper may be offered (server contract for Phase 29/30)
scripts/
├── stripe-catalog.ts        # re-runnable; --check; dry-run default? (see Pattern 1)
└── stripe-test-checkout.ts  # makes a hosted MP checkout URL + read-back
.planning/phases/24-.../24-STRIPE-ANSWERS.md   # D-15 page
```
`components/**/*.test.ts` also runs but nothing here is UI. [VERIFIED: vitest.config.ts:6-7 `environment: "node"`, `include: ["lib/**/*.test.ts", "components/**/*.test.ts"]`]

### Pattern 1: Catalogue script modelled on seed-blanks
**What:** Pure option parsing and diff planning in `lib/billing/`; the script only loads env, calls Stripe, prints names and counts, never the key. `--check` exits 1 on any mismatch (including a missing price). Mutating mode refuses a non-test key unless `--live` is given explicitly (and Phase 24 never gives it).
**When to use:** every Stripe catalogue write and read-back.
**House pattern to copy (verbatim lines):** `scripts/seed-blanks.ts` — "`const envFile = path.resolve(process.cwd(), process.env.SEED_ENV_FILE ?? ".env.local");`" (line 86), "`process.loadEnvFile(envFile);`" (line 90), "`throw new Error(`SEED_ENV_FILE names ${process.env.SEED_ENV_FILE}, which does not exist`);`" (line 92), header "`D-20: nothing in package.json — no npm script, no dependency; `--no-install` means npx`" (line 40). [VERIFIED: scripts/seed-blanks.ts:40,86-92]
**Note for the plan:** D-13 *does* allow the `stripe` dependency, so the "no dependency" line of D-20 is not copied; keep "no npm script" and `npx --no-install tsx`.

**Idempotency rules** (all from the Price API page unless marked):
- Fixed, never edited after creation: `unit_amount`, `currency`, `recurring.interval`; `tax_behavior` "Once specified as either `inclusive` or `exclusive`, it cannot be changed." [CITED: docs.stripe.com/api/prices/update]
- Editable: `active`, `lookup_key`, `metadata`, `nickname`. [VERIFIED: update-params list on docs.stripe.com/api/prices/update]
- To correct a wrong amount: create the new Price with the same `lookup_key` and `transfer_lookup_key: true` ("will atomically remove the lookup key from the existing price, and assign it to this price"), then set the old Price `active: false`. [CITED: docs.stripe.com/api/prices/create]
- Read-back: `prices.list({ lookup_keys: [...8 keys], limit: 100 })` — up to 10 keys per call; the list returns active prices by default, "For the list of inactive prices, set `active` to false". [VERIFIED: docs.stripe.com/api/prices/list]
- Products: `id` may be set at creation and must be unique per account; use fixed ids and `products.retrieve`, create on `resource_missing`. Renaming = `products.update({name})`, never touches prices (D-14). [CITED: docs.stripe.com/api/products/create] That a duplicate lookup key on create returns an error rather than silently moving: docs don't say [ASSUMED: error]; the script always lists before creating so this is never exercised.

### Pattern 2: Two portal configurations (D-09)
**What:** `metadata: { shaper_catalogue: "normal" }` and `{ shaper_catalogue: "founders" }`. Each lists the same two products with that set's month and year price. Server picks the configuration id per portal session (`configuration` param); config ids are found at run time by metadata, never pasted. [VERIFIED: esm/resources/BillingPortal/Sessions.d.ts:239 `configuration?: string;`; Configurations.d.ts:320 `metadata?: MetadataParam;`]
**Rule for the server (Phase 29/30):** choose the configuration from the **price the subscription is currently on** (`items.data[0].price.lookup_key` begins with the founders prefix), not from the founder flag alone — a founder who has not yet subscribed uses a normal Checkout lookup key choice decided by the server, and a subscription on a founders' price must always open the founders configuration.
**Limits:** max 10 products per configuration; schedule_at_period_end conditions `decreasing_item_amount` and `shortening_interval`; `trial_update_behavior` irrelevant (no Stripe trial, D-10). [CITED: docs.stripe.com/customer-management, docs.stripe.com/api/customer_portal/configurations/create]

### Pattern 3: Founder-vs-non-founder proof as pure logic
`offeredLookupKeys(isFounder, tier, interval)` is a pure function; the test asserts (a) non-founder never gets a `founder_*` key for any input; (b) a browser-supplied price id is never accepted (the function takes a tier/interval enum only); (c) portal configuration choice follows the subscription's price key. These run under `npm test` with no Stripe account — this is the strongest part of "a non-founder can never reach a founders' price" that can be proven now. The live-API half (Checkout with a founders' key for a non-founder is simply never created) is Phase 29/30 server work.

### Anti-Patterns to Avoid
- **Coupon for half price:** drops on plan change (D-08 already rules it out).
- **`price_data` inline prices in Checkout:** no lookup key, defeats D-13.
- **`automatic_tax` on an MP session:** unsupported; MP calculates tax itself. [CITED: docs.stripe.com/payments/managed-payments/update-checkout]
- **Pasting a price id into code or env:** use lookup keys.
- **Reading or printing the key in a script log, or `vercel env ls --json`** (includes readable values).
- **Setting the key as a Vercel Secret in Development:** `vercel env pull` cannot return it.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Tax for CA/UK/EU | Rate tables | MP (it is the seller) or Stripe Tax on the no-route | Rates, thresholds and filing change; MP files in 80+ countries |
| 3D Secure | Any card-authentication code | Stripe-hosted Checkout | Checkout runs SCA/3DS itself |
| Card/portal UI | Custom plan-change screens | Customer Portal with per-session `configuration` | Proration, scheduling and receipts are Stripe's |
| Webhook signature check (Phase 29) | HMAC by hand | `stripe.webhooks.constructEvent` in the SDK | Replay window and encoding edge cases (the Clerk route is the structure model) |
| Idempotent catalogue | Delete-and-recreate | `lookup_key` + `transfer_lookup_key` + `active:false` | Prices are immutable and referenced by live subscriptions |
| Test-clock time travel | Date mocking | Stripe test clocks (sandbox only) | Needs Stripe's own billing engine |

**Key insight:** every hard part (tax, authentication, plan-change maths, renewals) belongs to Stripe; the repo's only logic is "which lookup key may this person be offered", and that is pure and testable.

## Runtime State Inventory

Not a rename/refactor/migration phase. State to be aware of for SC4:

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | None (no database change this phase) | None |
| Live service config | Vercel env: **no `STRIPE_*` variable in Development, Preview or Production today** [VERIFIED: `vercel env ls <env>` names-only, 2026-12-21] | Founder adds the Stripe test key to **Development only** |
| OS-registered state | None | None |
| Secrets/env vars | Names to introduce (proposal): `STRIPE_SECRET_KEY` (Development only, Config type) | After adding, re-run the names-only listing for all three environments for SC4 proof |
| Build artifacts | None | None |

Names-only listing recipe (values never shown): `vercel env ls <environment> --non-interactive | awk` printing the first column. Preview branch-specific variables only appear with `--git-branch` [CITED: vercel.com/docs/cli/env]; the SC4 proof should include a Preview listing for the `turn-on-pro` branch and for `main`.

## Answers to the 17 questions

### A. MP eligibility, application, review, status
- "Stripe determines access to Managed Payments based on an eligibility review that considers factors such as business type and geography." No published review time, no statement about sole proprietors, no GA/preview label. **docs don't say** -> D-05 Q1. [CITED: docs.stripe.com/payments/managed-payments/eligibility]
- Supported business locations include the US. Not supported: Connect platforms, Express accounts. Digital products only, "fully automated" (no human delivery step), sold directly. Ongoing: low dispute rate, no prior risk issues. [CITED: docs.stripe.com/payments/managed-payments/eligibility]
- Activate: Dashboard -> Settings -> Product Settings -> Managed Payments -> review terms and pricing -> Get Started (dashboard.stripe.com/settings/managed-payments). May need to categorise products ("tax code"). Minimum API version `2025-03-31.basil`. [CITED: docs.stripe.com/payments/managed-payments/set-up]
- Buyers: 195+ countries; excluded: Ascension Island, China, Cuba, Iran, Kosovo, North Korea, Russia, Syria, Tristan da Cunha. [CITED: docs.stripe.com/payments/managed-payments/eligibility]

### B. Fee stack and worked nets (D-05 Q2)
Rates: card processing 2.9% + $0.30 (domestic card), MP **+3.5%** "on the full amount, including indirect taxes such as VAT or sales tax", Billing **0.7%** on subscription volume (aggregated daily, charged to balance next day), international card extra (examples use 1.5%, "varies by merchant country"), currency conversion not charged under Adaptive Pricing, dispute fee $15 on top. [CITED: stripe.com/managed-payments/pricing, support.stripe.com/questions/stripe-managed-payments-pricing-and-payment-methods, stripe.com/billing/pricing]

Worked nets, **no tax, US domestic card**, net = 0.929 x price - $0.30 (processing 2.9% + MP 3.5% + Billing 0.7% = 7.1%, plus 30c). Computed 2026-12-21 [VERIFIED: arithmetic script]:

| Price | Net | Fees as % of price | Net if Billing 0.7% did NOT apply | Net with 10% tax added (fees on gross) | Net, international card (+1.5% of gross) | Same price with Stripe directly (no MP, with Billing) |
|-------|-----|-------------------|----------------------|----------------|----------------|---------------------|
| $6 | $5.27 | 12.1% | $5.32 | $5.23 | $5.18 | $5.48 |
| $48 | $44.29 | 7.7% | $44.63 | $43.95 | $43.57 | $45.97 |
| $15 | $13.64 | 9.1% | $13.74 | $13.53 | $13.41 | $14.16 |
| $120 | $111.18 | 7.3% | $112.02 | $110.33 | $109.38 | $115.38 |
| $3 | $2.49 | 17.1% | $2.51 | $2.47 | $2.44 | $2.59 |
| $24 | $22.00 | 8.4% | $22.16 | $21.83 | $21.64 | $22.84 |
| $7.50 | $6.67 | 11.1% | $6.72 | $6.61 | $6.55 | $6.93 |
| $60 | $55.44 | 7.6% | $55.86 | $55.01 | $54.54 | $57.54 |

Reading the table: "10% tax" column assumes the tax is added on top, Stripe remits it, and fees are charged on the tax-inclusive total; the "international" column is a CITED example rate (1.5%), not verified for a US merchant. Unknowns -> Stripe: does the 0.7% apply to tax-inclusive volume; are the 3.5% and 0.7% returned on refund ("Stripe's processing fees from the original transaction aren't returned" is documented for processing fees only [CITED: docs.stripe.com/refunds]); does MP pass tax through (its Example 1 says "You receive 102.66" on a $110 sale, = 110 - 7.34 fees, which shows no tax withheld, while other text says Stripe remits tax). **The founders' $3 monthly price loses 17% to fees; the 30c fixed fee is what hurts.** Stripe Tax fallback adds 0.5% per transaction (no-route only). [CITED: stripe.com/pricing]

### C. Countries, tax filing, Adaptive Pricing
MP calculates, collects, files and remits tax in 80+ countries, including the US, Canada, UK, all EU states and Switzerland, Norway, Australia, NZ, Japan, India; in unsupported countries the seller handles tax with Stripe Tax (no calculation fee on MP transactions). MP can report `not_subject_to_tax` under thresholds while still doing the compliance. Adaptive Pricing is always on (buyers see local currency; no conversion fee). [CITED: docs.stripe.com/payments/managed-payments/tax-compliance, how-it-works] Whether Stripe, as seller, files California SB 122 tax from 2027-01-01: **docs don't say explicitly** (Stripe's California Tax page says Stripe Tax applies the change automatically; MP behaviour not stated) -> D-05 Q8.

### D. Emails
Stripe/Link always sends receipts, invoices and refund/credit notes (PDF attached; your receipt settings do not apply), and a trial-start and trial-ending email (trial > 7 days; not needed, D-10). The seller toggles upcoming-renewals, expired-card and failed-payment emails at dashboard.stripe.com/settings/billing/subscriptions. If "Upcoming renewals" is off, Stripe still sends a renewal reminder before the **12-month anniversary** (default 15 days before, minimum 7). Customers manage orders at link.com. In **sandbox**, receipts are not sent automatically (can be sent by hand). [CITED: docs.stripe.com/payments/managed-payments/how-it-works] **What the seller must still send** (to confirm with Stripe, D-05 Q4): the yearly reminder is covered by the 12-month anniversary rule; the seller-side items for Phase 31 are the "free months ending" notes (app-side, D-10) and any support contact.

### E. Refunds
Stripe/Link may refund within 60 days of purchase "in certain cases" including to prevent chargebacks; eligible requests are auto-approved by default (dashboard.stripe.com/settings/managed-payments); if Stripe asks the seller for input and gets none in 48 hours it may refund without approval. The seller can still refund via Dashboard/API. A refund includes the tax; Stripe may keep and remit original tax, reducing the seller's balance. Link's own refund page: digital products, request within 60 days; reasons = not received, materially different, unauthorized/duplicate; "change of mind" and un-cancelled subscriptions are not reviewed; "if the seller's refund policy is stricter than Link's, our refund policy will control". Link terms: EU/UK buyers get a 14-day cooling-off "from the date you receive access". [CITED: docs.stripe.com/payments/managed-payments/how-it-works, support.link.com/questions/requesting-a-refund-for-a-sold-through-link-payment, link.com/terms]
**Fit with the 14-day rule (BILL-09):** the rule is *more generous* than Link's, so it is not forbidden; the seller issues those refunds in the Dashboard/API (Phase 29 server decides "first payment, within 14 days, once per shaper"). Two open items: who bears the fees on a seller-issued refund (docs don't say), and what the Link cooling-off does when an EU buyer asks on day 10 of a yearly plan (Link refunds -> the app must stay in step via the `charge.refunded`/`refund.created` webhook, Phase 29). -> D-05 Q5.

### F. Creating an MP Checkout Session in Node
- Param: `managed_payments: { enabled: true }` [VERIFIED: stripe@23.4.0 `esm/resources/Checkout/Sessions.d.ts` `managed_payments?: SessionCreateParams.ManagedPayments` with `interface ManagedPayments { enabled?: boolean }`]. Minimum API version `2025-03-31.basil` (SDK 23.4.0 sends `2026-12-16.endive`).
- Only **new** subscriptions created through MP Checkout/Payment Links; cannot be enabled on existing subscriptions; no one-off invoices/invoice items; Stripe Tax is the only tax tool; no custom domain on MP checkout. [CITED: docs.stripe.com/payments/managed-payments/eligibility, update-checkout]
- **Must be removed from a subscription-mode MP session** (verbatim list): `adaptive_pricing`, `automatic_tax`, `tax_id_collection`, `subscription_data.default_tax_rates`, `payment_method_configuration`, `payment_method_types`, `customer_update[name]`, `customer_update[address]`, `shipping_address_collection`, `shipping_options`, `subscription_data.application_fee_percent`, `.on_behalf_of`, `.transfer_data`, `custom_text[submit][message]`, `subscription_data.invoice_settings`, `invoice_creation`. [CITED: docs.stripe.com/payments/managed-payments/update-checkout]
- **Not on the unsupported list, so presumably allowed but unconfirmed (test in sandbox):** `client_reference_id`, `metadata`, `customer`, `customer_email`, `discounts`, `allow_promotion_codes`, `consent_collection`, other `custom_text` keys, `subscription_data.metadata`, `subscription_data.description`.
- Tax: product needs an eligible `tax_code`; price `tax_behavior` defaults to exclusive if unspecified; MP requires customer name and valid billing address. `ui_mode` values in 23.4.0: `'elements' | 'embedded_page' | 'form' | 'hosted_page'` (default `hosted_page`) [VERIFIED: esm/resources/Checkout/Sessions.d.ts `UiMode`]; `success_url`/`cancel_url` are hosted-page parameters.
- Tax codes (opaque; Stripe says never guess a `txcd_`): `txcd_10103000` SaaS personal use, `txcd_10103001` SaaS business use, `txcd_10103100` SaaS electronic download personal use, `txcd_10103101` SaaS electronic download business use, `txcd_10000000` general electronically supplied services. [CITED: docs.stripe.com/tax/tax-codes] Personal/business matters only for US tax. Stripe advises **two products** if a SaaS could be personal or business [CITED: docs.stripe.com/tax/products-prices-tax-codes-tax-behavior] — but D-08 puts founders' prices on the *same* two products, and the shaper base is mixed. **The tax code is a founder/accountant/Stripe decision** (open question, placeholder `ASSUMED`).

### G. Customer Portal under MP
- MP is listed under the portal's supported interoperability. Limits: one price per product per interval per configuration; max 10 products per configuration for switching; subscriptions with a scheduled update cannot be updated; by default a portal update to a trialing subscription ends the trial; portal cannot be iframed. [CITED: docs.stripe.com/customer-management]
- Configuration API and per-session override: `POST /v1/billing_portal/configurations` (`features.subscription_update.{enabled, default_allowed_updates:['price'], products:[{product, prices[]}], proration_behavior, schedule_at_period_end.conditions[], billing_cycle_anchor}`, `features.subscription_cancel`, `features.payment_method_update`, `features.invoice_history`, `business_profile`, `default_return_url`, `metadata`, `name`); the Dashboard edits only the default configuration. Session: `billingPortal.sessions.create({ customer, return_url, configuration })`. [CITED: docs.stripe.com/api/customer_portal/configurations/create; VERIFIED types]
- Verdict for D-08/D-09: **workable with two configurations** (normal lists each product's normal month+year, founders lists each product's founders month+year). Cross-product moves are upgrade/downgrade (`decreasing_item_amount` -> at period end); month<->year moves are `shortening_interval`. Billing period change moves the billing date. [CITED: docs.stripe.com/billing/subscriptions/change-price]
- **Not documented, must be sandbox-tested (D-09):** how the portal shows a subscription whose current price is outside the configuration's list; whether MP subscriptions honour `schedule_at_period_end` (the subscription-schedule support for MP is not stated; web search found no statement). Fallback if the portal cannot switch founders' prices: `flow_data.type = subscription_update_confirm` deep link (server dictates the target price) or a server-run "change plan" using `subscriptions.update` with `items[0].id` + `items[0].price` (cannot be used for the *default payment method* under MP). [CITED: docs.stripe.com/customer-management/portal-deep-links]

### H. Idempotent catalogue
See Pattern 1. Proposed keys (planner may rename; the keys are the contract, D-13): `low_month`, `low_year`, `high_month`, `high_year`, `founders_low_month`, `founders_low_year`, `founders_high_month`, `founders_high_year`. Products `shaper_low` and `shaper_high` (names "Low tier"/"High tier", D-14). Price `nickname` hidden from customers; `metadata`: `{catalogue: "normal"|"founders", tier, interval}`. Amounts (USD cents): 600, 4800, 1500, 12000, 300, 2400, 750, 6000. `tax_behavior`: recommend `exclusive` on all eight (Stripe's "Automatic" default for USD is exclusive, matches US convention); **immutable once set**, so it is a founder-visible choice (EU buyers would see VAT added to $6) -> Open Question 3. `--check` compares: product exists and `tax_code` set, price active, `unit_amount`, `currency`, `recurring.interval`, `interval_count`, `type`, `tax_behavior`, product link; reports extra active prices under the two products that no key claims. Portal configs found by metadata, compared field by field (products/prices lists, `default_allowed_updates`, proration, schedule conditions, cancel mode); mismatch -> `configurations.update` (editable) rather than create.

### I. Sandbox vs test mode, keys, `livemode`
Stripe: "For new integrations, use general sandboxes instead of your test mode sandbox." Up to 5 general sandboxes, isolated settings; they can "Copy live account to sandbox" (excludes e.g. customer portal domains, Billing automations, Radar, tax head-office address; does not mention MP -> docs don't say whether MP activation carries over). The legacy test mode shares some settings with live mode and cannot be deleted. [CITED: docs.stripe.com/sandboxes, /sandboxes/dashboard/manage] **Recommendation (within D-discretion): one general sandbox, named plainly; if MP only shows in the account's own test mode, use that and write the reason in the D-15 page (Q9/Q10 to Stripe).** Keys: `pk_test_`/`sk_test_`/`rk_test_`, live `sk_live_`/`rk_live_`, org keys `sk_org_test_`/`sk_org_live_`, claimable anonymous sandbox keys `rkcs_test_...`; live secret keys are shown once. [CITED: docs.stripe.com/keys, /cli/sandbox] Guard: allow-list `sk_test_`, `rk_test_`, `rkcs_test_` (test), `sk_live_`, `rk_live_` (only with `--live`); reject everything else; and after the first call assert every returned object has `livemode === false` [VERIFIED: Checkout `Session.livemode` and Price objects carry `livemode`]. Recommend a **restricted** key for the script with write access to Products, Prices, Billing Portal configuration and Checkout Sessions. Optional claimable sandbox: `stripe sandbox create` needs an email and `--from-git` would send the git email -> founder decision, not recommended; **not run**.

### J. SC2 test checkouts (CA / UK / EU, 3DS)
- **Expected tax today:** UK standard VAT **20%** [VERIFIED: gov.uk/vat-rates "The standard VAT rate is 20%"]. EU: the EU minimum standard rate is 15%; per-country rates (Germany 19%, Ireland 23%, France 20%) are `[ASSUMED]` from training and must be read from the checkout result. California: **$0 now** (SaaS not taxable before 2027-01-01).
- **California SB 122:** digital products "accessed remotely" become taxable "beginning January 1, 2027" [CITED: cdtfa.ca.gov/formspubs/l1036.pdf, L-1036 September 2026]. Stripe Tax applies it automatically from that date; SaaS codes "Becomes taxable" on 2027-01-01 [CITED: docs.stripe.com/tax/supported-countries/united-states/california-software-tax]. **Honest test method:** (1) now: CA address -> expect $0 and note it in the answers page as "proves wiring, not 2027 rate"; (2) on or after 2027-01-01: repeat with a CA address and read `total_details.amount_tax`; the state base rate (7.25%) plus district tax is `[ASSUMED]`, read the real number. A Stripe-Tax-only simulation (billing simulation frozen at 2027-01-01, `automatic_tax[enabled]=true`, sandbox CA registration) is documented but tests Stripe Tax, not MP [CITED: docs.stripe.com/tax/testing]; whether MP checkouts can ride a test clock: **docs don't say**.
- **3DS cards** [CITED: docs.stripe.com/testing, /billing/testing]: `4000002760003184` authenticates on every transaction (the Billing docs' card for subscriptions); `4000002500003155` authenticates unless set up; `4000000000003220` 3DS required; `4000008400000027` 3DS required (US-issued); `4000008400001629` declined after authentication; `4242424242424242` no 3DS; `4000000000000341` attaches then declines later. 3DS test modal passcode behaviour in the hosted page: ASSUMED standard "Complete authentication" button.
- **Who does what:** Stripe states Checkout and Elements "have security measures in place that prevent automated testing" [CITED: docs.stripe.com/automated-testing], so the **founder clicks** the hosted URL (or the agent prints it and he opens it; one email per sandbox checkout is not needed). The agent then **reads the result back through the API** (`checkout.sessions.retrieve(id, {expand:['line_items','subscription','payment_intent']})`, `total_details.amount_tax`, `managed_payments`, `customer_details.address.country`). A note: MP "Testing" section tells you to use different billing addresses with `4242424242424242` to see tax; Link test passcode `000000`. [CITED: docs.stripe.com/payments/managed-payments/set-up]
- Three throwaway sessions suffice for SC2: CA address + 4242 (tax $0 now), UK address + 4000002760003184 (VAT 20%, 3DS), an EU address (e.g. Germany/Ireland) + `4000000000003220` (VAT per country, 3DS). Agent verifies the amounts; founder performs the three clicks.

### K. Founders' path and test clocks
- D-10 makes the trial irrelevant. D-11 "start paying now" is a **plain new MP checkout** at `founders_low_*` or `founders_high_*` (a founder has no Stripe subscription yet); there is nothing to end in Stripe. The 60-day window and the "free months" date live in the app (Phase 25/30). Recipe also works for either free-month start (D-12) because Stripe is only told when payment starts.
- Founder switches (D-09): create customer, create MP checkout at `founders_low_month`, complete it, open a portal session with the **founders** configuration, switch to `founders_low_year` and `founders_high_month`; assert the subscription's price lookup key stays `founders_*` and that no normal price appears in the portal list. Then assert (pure test) that no code path offers `low_*` to a founder who has a founders' subscription.
- Test clocks: create clock, customer created *with* `test_clock`, max 3 customers / 3 subscriptions per customer per simulation, advance up to 2 intervals of the shortest billing interval, auto-deleted after 30 days, sandbox only; whether a **Checkout-created MP subscription can ride a clock**: docs don't say. [CITED: docs.stripe.com/billing/testing/test-clocks/api-advanced-usage] Fallback: test renewal behaviour on non-MP sandbox subscriptions; MP-specific behaviour from real MP sessions without clocks.
- Founders' 30-day come-back window (FOUND-04) is app logic over Stripe's cancel event (Phase 30); Stripe side is "a new checkout at the founders' lookup key".

### L. `stripe` npm and env loading
Facts above (23.4.0, no deps, no postinstall, `new Stripe(key)` with SDK-pinned API version; README: `apiVersion` default null uses "the latest API version at the time of release"). In the script: load the key through `process.env.STRIPE_SECRET_KEY` after either (a) `vercel env run --environment development -- npx --no-install tsx scripts/stripe-catalog.ts` (no file, agent-safe, Config vars only) or (b) the founder's `vercel env pull` into `.env.local` read by the script's own `process.loadEnvFile` exactly as `seed-blanks.ts` does — the agent never opens the file. Never print the key, only `sk_test_...` prefix class and the account livemode. [VERIFIED: scripts/seed-blanks.ts:86-92; CITED: vercel.com/docs/cli/env]

### M. Vercel Development-only variable
- Add: founder runs `vercel env add STRIPE_SECRET_KEY development` and pastes the value at the prompt (not on the command line, not in shell history). Default type for Development is Config (readable); do **not** choose Secret. Vercel Secrets "are allowed in Development" but `vercel env pull` cannot return them: "If Vercel can't return a Secret value, the CLI keeps the existing local value. If there's no local value, it writes a placeholder." [CITED: vercel.com/docs/environment-variables/sensitive-environment-variables]
- Pull (founder's Mac): `vercel env pull` writes `.env.local` and merges, keeping local-only keys; worktree-safe because each worktree is linked via `.vercel/project.json` (present here) [VERIFIED: file exists]. Agent-safe alternative needing no file: `vercel env run -- <cmd>`.
- **SC4 proof (agent-runnable):** names-only listing of all three environments (and Preview with `--git-branch`) showing `STRIPE_SECRET_KEY` only under Development. Baseline today: none in any environment. [VERIFIED: 2026-12-21 listing; Development names were CLERK_SECRET_KEY, DATABASE_URL, DATABASE_URL_UNPOOLED, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY; Production added CLERK_WEBHOOK_SIGNING_SECRET, RESEND_API_KEY and others]
- Publishable key (`pk_test_...`) is not needed until Phase 29's embedded UI (hosted Checkout does not use it); add only the secret key now.
- Adding `stripe` to dependencies cannot change the live site while no route imports it. [CITED: Next.js bundles only imported modules — ASSUMED standard behaviour]

### N. The no-route, from primary sources
(Not legal or tax advice; confirm with an accountant.)
- **(a) US only:** register with California through CDTFA (seller's permit; the founder is in California, which counts as physical presence, so Stripe's $500,000 remote-seller threshold does not apply to him); SB 122 taxes SaaS from 2027-01-01. Stripe Tax Basic 0.5% per transaction and watches other states' thresholds but does not register or file for him. [CITED: cdtfa.ca.gov/formspubs/l1036.pdf, docs.stripe.com/tax/supported-countries/united-states/california, stripe.com/pricing]
- **(b) Everywhere:** UK: non-UK sellers of digital services to UK consumers register for UK VAT (GOV.UK; no threshold for non-UK-established suppliers per GOV.UK summary — read the page's own threshold statement before relying on it); UK MOSS ended after 2020-12-31. EU: non-Union OSS lets a non-EU seller register in one Member State and file quarterly; the EUR 10,000 distance-selling threshold does not apply to non-EU sellers. [CITED: gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers, vat-one-stop-shop.ec.europa.eu] Other countries (Canada, Australia, Japan...) need their own checks.
- Later-phase changes either route: Phase 29 adds `automatic_tax` and tax-id collection to Checkout (unsupported on MP), a seller-side receipt/email set, `[PAYMENT PROVIDER]` in `content/legal/privacy.md:48`, and the consent text beside the button becomes ours (which MP prevents).

### O. Questions for Stripe (ready to send; no personal details)
Send inside the founder's own Stripe account; he pastes replies word for word into the D-15 page. "Docs say" notes are for the founder's eyes, not part of the message.

1. I am a US sole proprietor in California selling a software-as-a-service subscription to individual shapers (a web app for designing surfboards, all digital, no human delivery). Am I eligible for Managed Payments, and how long does your review take? Is Managed Payments generally available or still limited?
2. What are all the fees per sale: Managed Payments 3.5%, card processing, Stripe Billing 0.7%, and any international-card fee? Does the 0.7% Billing fee apply to the amount including tax? If I refund a customer, which of these fees do I get back? On a sale of $6 a month, what do I receive?
3. Which countries can I sell to under Managed Payments, and which can I not?
4. Which emails does Stripe send my customers itself (receipts, a reminder before a yearly renewal, failed card, card expiring, subscription cancelled)? Which ones must I send myself?
5. I want to refund any customer in full within 14 days of their first payment, once per customer, and not refund renewals. Is that allowed? Who issues the refund (me or Stripe), and what happens to the tax and to your fees? When and why does Stripe refund a customer by itself (the 60-day rule), and can I stop it?
6. I sell two plans, each monthly and yearly, plus a second set of lower prices for early members on the same two products. Can I show an early member only the lower prices and let them switch between those in the Customer Portal under Managed Payments, using a separate portal configuration for them? What does the portal show for a subscription whose price is not in the chosen configuration?
7. Does your checkout collect the EU/UK "start immediately and lose my 14-day right to cancel" consent itself, or must I? I cannot add my own text beside the button under Managed Payments. How do I show auto-renewal terms to US buyers (for example California)?
8. Will you, as the seller, collect and file California sales tax on software subscriptions when SB 122 starts on 2027-01-01? Which tax code should I use for a web-app subscription used by both hobbyists and professionals?
9. Can I try Managed Payments and its tax calculation in a sandbox or test mode before my review is finished? Does it work in a general sandbox, or only in the account's own test mode? Can a Checkout subscription made with Managed Payments be put on a test clock?
10. (Extra) Should prices be tax-exclusive or tax-inclusive for US-dollar prices sold to EU, UK and Californian buyers, given I cannot change that setting on a price later?

**Already answered by the docs (ask Stripe only to confirm):** Q3 (list above), Q4 mostly, Q7 partly (not answered), Q8 not answered. **Docs don't say:** Q1 timing/sole-proprietor, Q2 tax-inclusive base and refunds, Q5 fee treatment, Q6 out-of-list price display, Q9, Q10.

### P. EU/UK consent and US auto-renewal under MP
Docs don't say whether MP checkout collects the EU/UK immediate-access consent, and `custom_text[submit][message]` is unsupported, so the app cannot add it beside the button; Checkout shows "standardized payment terms" and the seller can add a terms/privacy link in Checkout settings (dashboard.stripe.com/settings/checkout) [CITED: docs.stripe.com/payments/managed-payments/update-checkout]. Link is the seller and applies its own 14-day cooling-off to EU/UK buyers. Consequence for Phase 29 (BILL-02/BILL-08): **do not assume the app records the immediate-access agreement; wait for the Stripe reply.** US auto-renewal disclosures: docs don't say what MP's checkout shows; the app's pricing page and checkout lead-in can still state renewal terms (Phase 29/31).

### Q. Ordered step list: founder-only vs agent (non-waiting order)
1. **Founder:** create Stripe account (D-01) and activate it (details, bank) [founder-only; nothing waits on this except 3, 4, 7].
2. **Founder:** Dashboard -> Managed Payments -> Get Started (D-04); note the date. **Founder:** send the 10 questions (section O) via Stripe support; paste replies back.
3. **Agent (no account needed, can start immediately):** write `lib/billing/*` pure modules and tests; write the two scripts; plan; run `npm test` (the `stripe` install waits for the human-verify checkpoint and the upgrade of the Vercel CLI).
4. **Founder:** upgrade Vercel CLI; create one sandbox; create a restricted test key; `vercel env add STRIPE_SECRET_KEY development` (Config); optionally `vercel env pull`.
5. **Agent:** names-only listing of three environments (SC4 baseline -> after); run `stripe-catalog.ts` via `vercel env run --`; run `--check` twice (second run must change nothing).
6. **Agent:** create two portal configurations; create the throwaway MP checkout URLs (needs MP enabled on the sandbox; if Q9 says no, run them without MP using plain Checkout + `automatic_tax` as a stand-in for the tax wiring only).
7. **Founder:** open each URL, pay with the three test cards; **agent** reads back tax and writes results.
8. **Founder + agent:** portal switch test for founders; "start paying now" checkout; write D-15 page.
9. **After 2027-01-01:** repeat the California checkout and record the real rate.

## Common Pitfalls

### Pitfall 1: Key pasted as a Vercel Secret
**What goes wrong:** pull writes a placeholder; the script has no key; the failure looks like a bad key. **Why:** Secrets are write-only on pull. **Avoid:** Config type, Development only; script errors with a plain message when `STRIPE_SECRET_KEY` is empty or a placeholder (prefix check). **Signs:** the key value in `.env.local` is `[SENSITIVE]`-like or empty.

### Pitfall 2: Live key reaches the script
**Avoid:** prefix allow-list, `livemode` assertion, `--live` flag required and not used this phase, restricted key. **Signs:** `sk_live_`/`rk_live_` class printed.

### Pitfall 3: Portal shows a normal price to a founder
**Why:** one default configuration lists prices; two same-interval prices on one product cannot live in one configuration. **Avoid:** two configurations, chosen from the subscription's current price. **Signs:** a founder sees $6 in the switch list.

### Pitfall 4: Immutable price created wrong
**Avoid:** `--check` plus `transfer_lookup_key` replacement path; never edit amounts; `tax_behavior` fixed once.

### Pitfall 5: Treating a $0 California test as proof
SB 122 is not in force until 2027-01-01. Record it as "wiring only".

### Pitfall 6: Assuming MP sandbox exists
MP sandbox access before approval is undocumented. The plan must have a documented fallback for SC2 and not mark SC2 passed until an MP checkout (not a plain Checkout) has shown tax.

### Pitfall 7: Founder naming clash
In the code, "founder" means the site founder (`lib/founder.ts`); the Phase 24 write-up and lookup keys say "founders' price"/`founders_*` and never reuse `isFounderClaims`. [CITED: CONTEXT code_context]

### Pitfall 8: Shell history / logs holding the key
Founder pastes at the prompt; script logs only the key class; `vercel env ls --json` is never used.

## Code Examples

All parameter names below were checked against stripe@23.4.0 type definitions in a scratch install (`/private/tmp/claude-501/s/788586347231/scratchpad/r24`) or docs.stripe.com API pages read 2026-12-21.

### Key guard (pure)
```ts
// lib/billing/stripe-catalog.ts
const TEST_PREFIXES = ["sk_test_", "rk_test_", "rkcs_test_"] as const;
const LIVE_PREFIXES = ["sk_live_", "rk_live_"] as const;

export type KeyMode = "test" | "live";
export function classifyStripeKey(key: string | undefined): KeyMode {
  if (!key) throw new Error("STRIPE_SECRET_KEY is empty");
  if (TEST_PREFIXES.some((p) => key.startsWith(p))) return "test";
  if (LIVE_PREFIXES.some((p) => key.startsWith(p))) return "live";
  throw new Error("STRIPE_SECRET_KEY is not a recognised Stripe key");
}
export function assertAllowed(mode: KeyMode, liveFlag: boolean): void {
  if (mode === "live" && !liveFlag) throw new Error("A live key was given; pass --live to use it");
}
```

### Desired catalogue (pure data)
```ts
export const PRODUCTS = [
  { id: "shaper_low", name: "Low tier" },
  { id: "shaper_high", name: "High tier" },
] as const;
export const PRICES = [
  { lookupKey: "low_month", product: "shaper_low", cents: 600, interval: "month", set: "normal" },
  { lookupKey: "low_year", product: "shaper_low", cents: 4800, interval: "year", set: "normal" },
  { lookupKey: "high_month", product: "shaper_high", cents: 1500, interval: "month", set: "normal" },
  { lookupKey: "high_year", product: "shaper_high", cents: 12000, interval: "year", set: "normal" },
  { lookupKey: "founders_low_month", product: "shaper_low", cents: 300, interval: "month", set: "founders" },
  { lookupKey: "founders_low_year", product: "shaper_low", cents: 2400, interval: "year", set: "founders" },
  { lookupKey: "founders_high_month", product: "shaper_high", cents: 750, interval: "month", set: "founders" },
  { lookupKey: "founders_high_year", product: "shaper_high", cents: 6000, interval: "year", set: "founders" },
] as const;
```

### Idempotent product and price (script)
```ts
// Source: docs.stripe.com/api/products/create, /api/prices/create, /api/prices/list (2026-12-21)
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!); // SDK pins 2026-12-16.endive
try { await stripe.products.retrieve(p.id); }
catch (e) { if ((e as { code?: string }).code !== "resource_missing") throw e;
  await stripe.products.create({ id: p.id, name: p.name,
    tax_code: TAX_CODE /* founder-confirmed txcd_ id, see Open Question 2 */ }); }

const found = await stripe.prices.list({ lookup_keys: PRICES.map((x) => x.lookupKey), limit: 100 });
// create missing:
await stripe.prices.create({
  product: x.product, currency: "usd", unit_amount: x.cents,
  recurring: { interval: x.interval }, tax_behavior: "exclusive",
  lookup_key: x.lookupKey, nickname: x.lookupKey,
  metadata: { catalogue: x.set },
});
// replace a wrong one, never edit: create with { lookup_key, transfer_lookup_key: true }, then prices.update(oldId, { active: false })
```

### Portal configuration (one per catalogue set)
```ts
// Source: docs.stripe.com/api/customer_portal/configurations/create; types checked in 23.4.0
await stripe.billingPortal.configurations.create({
  name: "Shaper Assistant - founders",
  metadata: { shaper_catalogue: "founders" },
  business_profile: { headline: "Shaper Assistant" },
  features: {
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      products: [
        { product: "shaper_low", prices: [priceId("founders_low_month"), priceId("founders_low_year")] },
        { product: "shaper_high", prices: [priceId("founders_high_month"), priceId("founders_high_year")] },
      ],
      proration_behavior: "create_prorations",
      schedule_at_period_end: { conditions: [{ type: "decreasing_item_amount" }, { type: "shortening_interval" }] },
    },
    subscription_cancel: { enabled: true, mode: "at_period_end" },
    payment_method_update: { enabled: true },
    invoice_history: { enabled: true },
  },
});
// session: stripe.billingPortal.sessions.create({ customer, return_url, configuration: foundersConfigId })
```

### Throwaway MP checkout
```ts
// Source: stripe@23.4.0 Checkout/Sessions.d.ts (managed_payments, ui_mode); docs MP update-checkout
const session = await stripe.checkout.sessions.create({
  mode: "subscription",
  line_items: [{ price: priceIdFor("low_month"), quantity: 1 }],
  managed_payments: { enabled: true },
  success_url: "https://example.com/stripe-test-done",   // hosted page needs a URL; not an app page
  cancel_url: "https://example.com/stripe-test-cancelled",
  client_reference_id: "phase24-ca",                      // not on the unsupported list; sandbox-confirm
  // NOT allowed under MP: automatic_tax, tax_id_collection, customer_update[name|address],
  // payment_method_types, custom_text.submit, subscription_data.default_tax_rates, invoice_creation
});
console.log(session.url);
// read-back after the founder pays:
const done = await stripe.checkout.sessions.retrieve(session.id, { expand: ["line_items", "subscription"] });
console.log(done.total_details?.amount_tax, done.managed_payments, done.livemode);
```
(`example.com` stands in for a harmless throwaway URL; use a Vercel-preview-independent address the founder controls or a Stripe test page.)

### Names-only SC4 check (no values)
```bash
vercel env ls development --non-interactive | awk 'NR>1 {print $1}'
# repeat for preview and production; expect STRIPE_SECRET_KEY only under development
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Legacy "test mode" | General sandboxes (up to 5) | docs now say "use general sandboxes for new integrations" | One sandbox; legacy test mode shares live settings |
| `ui_mode: 'hosted'`/`'embedded'` | `'hosted_page'`/`'embedded_page'`/`'form'`/`'elements'` | SDK 23.x | Use `hosted_page` (default) |
| Pinned API `2026-09-30.endive` (STACK.md) | `2026-12-16.endive` in SDK 23.4.0 | 2026-12-17 | STACK.md claim outdated |
| Vercel Secret in Development disallowed | Secrets allowed, unpullable | current docs | Use Config for the test key |
| Coupons for half price | Separate founders' Prices | D-08 | Survives plan changes |

**Deprecated/outdated:** STACK.md's "Billing 0.7% UNVERIFIED (assume yes)" -> now confirmed; STACK.md's SDK/API version line; its net table that ignored tax in the fee base.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Germany 19% / Ireland 23% / France 20% VAT, CA base 7.25% | J | Expected-tax numbers wrong; read actual from checkout |
| A2 | `txcd_10103000` (SaaS personal use) is the right starting tax code | F, H | Wrong US tax category; accountant/Stripe to confirm |
| A3 | `tax_behavior: exclusive` is desired on all 8 prices (immutable) | H | EU buyers see VAT added; cannot be changed, would need new prices and new keys |
| A4 | `stripe` should be exact-pinned because API version changes per release | Standard Stack | Minor: churn on upgrade |
| A5 | Prices list `lookup_keys` filter excludes inactive prices by default | H | `--check` could miss an archived price holding a key; mitigated by also querying `active:false` |
| A6 | Duplicate lookup key on create errors (not silently moves) | Pattern 1 | None if script always lists first |
| A7 | Hosted Checkout in sandbox cannot be automated (Stripe: security measures prevent automated testing) | J | Founder clicks are required; fine either way |
| A8 | Product `id` of an archived product stays reserved | Pattern 1 | Script retrieves first, so harmless |
| A9 | Adding `stripe` leaves the live bundle untouched while no route imports it | M | Verify with `npm run build` on main checkout |
| A10 | MP accepts `client_reference_id`, `metadata`, `customer` on sessions | F | Phase 29 design change if rejected; sandbox test |

## Open Questions (RESOLVED for planning)

> Founder-decides 1 to 5 are settled as D-20, D-16, D-18, D-17 and BILL-09 (the 14-day rule stays for everyone). The Stripe-answers list goes to Stripe (section O) and is filed in the D-15 page.
> **Checked by the orchestrator 2026-12-21:** the two-prices-per-configuration rule (docs.stripe.com/customer-management), Link's 14-day EU/UK cooling-off (link.com/terms), SB 122's date for `txcd_10103000`, and that `vercel env run` exists in the installed CLI 60.1.3, so **no CLI upgrade is needed**. The `stripe` package is approved by D-13; pin it exactly, no human checkpoint before the install.

**Founder decides**
1. **Tax code and personal/business split (F).** Recommendation: use one product pair and ask Stripe/accountant which `txcd_` to use (candidate `txcd_10103000`); do not split products because D-08 fixes the same-products design.
2. **`tax_behavior` for the 8 prices (H).** Recommendation: `exclusive` (Stripe's default for USD), confirm with Stripe's answer to Q10 before the first live run; in sandbox it can be corrected with a key-transfer replacement.
3. **Optional anonymous sandbox (I).** Recommendation: skip; one general sandbox in his account.
4. **Whether to run Phase 24's SC2 California check again on or after 2027-01-01 (J).** Recommendation: yes, and write the result into the D-15 page; do not mark SC2 fully proven until then.
5. **Seller refund policy wording if Link's EU/UK cooling-off differs (E/P).** Recommendation: keep the founder's simple 14-day rule for all buyers.

**Stripe answers**
1. MP eligibility for this seller, review time, GA status (Q1).
2. Billing 0.7% base, refunded fees, net-of-tax treatment (Q2).
3. EU/UK immediate-access consent and US auto-renewal display (Q7/P).
4. SB 122 filing under MP; correct tax code (Q8).
5. MP sandbox availability before approval, general sandbox vs own test mode, MP + test clocks (Q9).
6. Portal display for out-of-list current price, schedule-at-period-end support under MP (Q6).
7. Does MP checkout accept `client_reference_id`, `metadata`, `customer` (A10).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | scripts, tests | yes | v24.19.0 [VERIFIED] | — |
| npm / registry | `stripe` install | yes | — | — |
| Vercel CLI | env add/ls/run | yes (old) | 60.1.3, latest 69.6.1 | `npm i -g vercel@latest` (founder) |
| Stripe account (founder-created) | everything except pure tests | no (D-01) | — | Pure tests + scripts written first |
| Stripe sandbox + key | catalogue run, checkouts | no | — | none; blocks SC2/SC3 until founder acts |
| Stripe CLI | optional | not checked | — | not needed |
| Network to api.stripe.com | script | not exercised (forbidden before key exists) | — | — |

**Missing with no fallback:** Stripe account and test key (founder-only). **With fallback:** MP sandbox access (Q9) — plain sandbox with Checkout + Stripe Tax can prove tax wiring only.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest ^4.1.11, `environment: "node"` [VERIFIED: vitest.config.ts:6] |
| Config file | `vitest.config.ts` (include `lib/**/*.test.ts`, `components/**/*.test.ts`; alias `@`) |
| Quick run command | `npx vitest run lib/billing` |
| Full suite command | `npm test` |

### Phase Success Criteria -> Test Map
| Criterion | Behavior | Test Type | Automated Command | File Exists? |
|-----------|----------|-----------|-------------------|-------------|
| SC4 | Key guard: test keys pass, live refused without `--live`, unknown prefix refused | unit | `npx vitest run lib/billing/stripe-catalog.test.ts` | Wave 0 |
| SC2 | Desired catalogue: 8 prices, exact cents, 4 founders, unique keys, products shared | unit | same | Wave 0 |
| SC2/D-13 | Diff planner: nothing to do when state matches (idempotent); replace path when amount differs; extra active prices reported | unit | same | Wave 0 |
| D-09 | Offered key for non-founder never `founders_*`; portal config follows subscription price | unit | `npx vitest run lib/billing/founders-guard.test.ts` | Wave 0 |
| SC4 | No STRIPE_* in Preview/Production | agent, names-only CLI listing | `vercel env ls <env> --non-interactive` | n/a |
| SC2 | Catalogue exists in sandbox, second run no-op | test key required | `vercel env run --environment development -- npx --no-install tsx scripts/stripe-catalog.ts --check` | needs founder key |
| SC2 | CA/UK/EU tax, 3DS | founder clicks + agent API read-back | `scripts/stripe-test-checkout.ts` | needs MP-enabled sandbox |
| SC3 | Founders' switch, start-paying-now | founder clicks + agent read-back | script + portal URL | needs key |
| SC1 | Written Stripe answer | manual (founder) | — | n/a |

### Sampling Rate
- Per task commit: `npx vitest run lib/billing`
- Per wave merge: `npm test`
- Phase gate: `npm test` green; names-only environment listing; `--check` run twice with no change; D-15 page complete

### Wave 0 Gaps
- [ ] `lib/billing/stripe-catalog.test.ts`
- [ ] `lib/billing/portal-configs.test.ts`
- [ ] `lib/billing/founders-guard.test.ts`
- [ ] `stripe` install (behind human-verify)
No browser (Playwright) tests: no screens in this phase.

## Security Domain

### Applicable ASVS Categories (Level 1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (no screens/routes) | — |
| V3 Session Management | no | — |
| V4 Access Control | yes (design contract) | Server alone chooses which lookup key a shaper may be offered; no browser-sent price id (founders-guard) |
| V5 Input Validation | yes | zod for script options/env; key-prefix allow-list |
| V6 Cryptography | yes | No hand-rolled crypto; Phase 29 webhooks via SDK `constructEvent` |
| V14 Config / secrets | yes | Key only in Development as Config var; restricted key; never logged; `.env*` never read by agents |

### Known Threat Patterns
| Pattern | STRIPE | Standard Mitigation |
|---------|--------|---------------------|
| Live key used by mistake | Tampering | prefix allow-list, `--live`, `livemode` assertion |
| Key leaked in logs/history | Information disclosure | print key class only; founder pastes at prompt; no `--json` env listing |
| Non-founder reaches founders' price | Elevation of privilege | pure server-side offered-key function; tests; no price id from client |
| Preview deploy reaches a real Stripe account | Information disclosure | no key in Preview/Production; names-only SC4 check |
| Stale portal config shows wrong prices | Tampering | configs found by metadata and re-checked by `--check` |

## Project Constraints (from CLAUDE.md)
- Next.js 16: read `node_modules/next/dist/docs/` before writing Next code (not needed this phase: no routes). [VERIFIED: AGENTS.md]
- Users are shapers: plain-English explanations in answers, commit messages and the D-15 page.
- Never read, print or name `.env*` files; never `cd` into subfolders (use absolute paths / `git -C`); agents never type production migration commands, never push.
- Two Neon branches; this phase makes no database change.
- Rule 1 (geometry in `lib/geometry`) not applicable; new pure code goes under `lib/billing/` with tests, mirroring the "pure and tested" spirit.
- Use the Write tool, not heredocs, for files; GSD workflow entry points for edits.
- Model-use memory: money phases (M5) use Fable for planner and payment-path executors/reviewers.

## Sources

### Primary (HIGH confidence)
- npm registry via `npm view stripe` and scratch install of stripe@23.4.0 (types and `apiVersion.js`) — 2026-12-21
- docs.stripe.com/payments/managed-payments (+ /eligibility, /how-it-works, /set-up, /update-checkout, /use-payment-links, /tax-compliance)
- docs.stripe.com/api/prices/{create,update,list}, /api/products/create, /api/customer_portal/configurations/create
- docs.stripe.com/customer-management (+ /configure-portal, /integrate-customer-portal, /portal-deep-links)
- docs.stripe.com/sandboxes, /keys, /cli/sandbox, /testing, /billing/testing, /billing/testing/test-clocks/api-advanced-usage, /automated-testing
- docs.stripe.com/tax/products-prices-tax-codes-tax-behavior, /tax/supported-countries/united-states/{california,california-software-tax}, /tax/testing
- cdtfa.ca.gov/formspubs/l1036.pdf (L-1036, September 2026)
- gov.uk/vat-rates
- vercel.com/docs/environment-variables/sensitive-environment-variables, vercel.com/docs/cli/env
- Repo: `scripts/seed-blanks.ts`, `package.json`, `vitest.config.ts`, 24-CONTEXT.md

### Secondary (MEDIUM confidence)
- stripe.com/managed-payments/pricing, support.stripe.com managed-payments pricing articles, stripe.com/billing/pricing, stripe.com/pricing
- link.com/terms, support.link.com refund article
- gov.uk digital services VAT guidance; vat-one-stop-shop.ec.europa.eu

### Tertiary (LOW confidence)
- Web search summaries for non-UK-established VAT threshold; EU per-country VAT rates (training knowledge)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — registry and SDK types read
- Architecture: MEDIUM — portal behaviour for out-of-list prices and MP+test-clock are undocumented
- Pitfalls: MEDIUM — fee base and MP sandbox gaps need Stripe's reply

**Research date:** 2026-12-21
**Valid until:** 7 days for MP behaviour and SDK version (fast-moving); the 2027-01-01 California change makes SC2's California result time-sensitive.
