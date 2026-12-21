# Phase 24: What Stripe says, what it costs, and how the prices are held

This page is the one place Phases 29 and 30 read to learn how Stripe will sell Shaper Assistant. It is written in plain English. It stands alone: nothing else is needed to follow it.

Every fact taken from a Stripe page, Link's pages or a tax office carries the page's address and the date it was read (2026-12-21, in this phase's research). Where those pages say nothing, this page says "docs don't say": that silence is the reason the question is being asked.

## Where things stand

| Goal | What it means | Status | Why |
|------|---------------|--------|-----|
| SC1 | A written answer on whether Stripe Managed Payments will be the seller, its fee, countries, emails and the 14-day refund rule, with the no routes written out | Open | The questions are ready (section 1), the no routes are written (section 5), and Stripe's replies have not come back |
| SC2 | The test area holds both tiers, monthly and yearly, and a test checkout adds the right tax for a California, a UK and an EU address and passes the bank's extra check | Open | Nothing has been made or run yet; California is also repeated on or after 2027-01-01 |
| SC3 | The founding shapers' offer is tried in the test area and the recipe is written down | Open | The recipe is decided (section 9); the test run that proves it has not happened |
| SC4 | The test key lives only in Vercel's Development environment, and the live site has no Stripe key | Open | No Stripe key exists anywhere yet |

This page is not published. It lives only in this folder (D-15).

## Words used on this page

- **The founder**: the site's owner, and nobody else.
- **A founding shaper**: any account that exists before billing goes live. They get three free months and then the founders' price.
- **The founders' price**: half price, held as its own prices in Stripe (D-08), never as a discount.
- **Low tier and High tier**: stand-in names for the two paid plans until Phase 27 picks the real ones (D-14).
- **Managed Payments**: Stripe, through its company Link, is the legal seller of the subscription and handles the tax. The founder is not the seller.
- **Sandbox**: Stripe's test area. Test cards and made-up buyers only; no real money moves.
- **Lookup key**: the fixed name the app uses to find a price. The app never uses a pasted price id.

## 1. The message to Stripe

How to use it (D-05): copy the block below, send it from inside the Stripe account through Stripe's support (chat or email), and paste each reply back whole under section 2. The message has no personal detail in it. Questions 1 to 10 come from the phase research; question 6 has one extra sentence and question 11 is new.

```
1. I am a US sole proprietor in California selling a software-as-a-service subscription to individual shapers (a web app for designing surfboards, all digital, no human delivery). Am I eligible for Managed Payments, and how long does your review take? Is Managed Payments generally available or still limited?

2. What are all the fees per sale: Managed Payments 3.5%, card processing, Stripe Billing 0.7%, and any international-card fee? Does the 0.7% Billing fee apply to the amount including tax? If I refund a customer, which of these fees do I get back? On a sale of $6 a month, what do I receive?

3. Which countries can I sell to under Managed Payments, and which can I not?

4. Which emails does Stripe send my customers itself (receipts, a reminder before a yearly renewal, failed card, card expiring, subscription cancelled)? Which ones must I send myself?

5. I want to refund any customer in full within 14 days of their first payment, once per customer, and not refund renewals. Is that allowed? Who issues the refund (me or Stripe), and what happens to the tax and to your fees? When and why does Stripe refund a customer by itself (the 60-day rule), and can I stop it?

6. I sell two plans, each monthly and yearly, plus a second set of lower prices for early members on the same two products. Can I show an early member only the lower prices and let them switch between those in the Customer Portal under Managed Payments, using a separate portal configuration for them? What does the portal show for a subscription whose price is not in the chosen configuration? Can a customer also change plan from their Link account, and if so which prices are they offered there?

7. Does your checkout collect the EU/UK "start immediately and lose my 14-day right to cancel" consent itself, or must I? I cannot add my own text beside the button under Managed Payments. How do I show auto-renewal terms to US buyers (for example California)?

8. Will you, as the seller, collect and file California sales tax on software subscriptions when SB 122 starts on 2027-01-01? Which tax code should I use for a web-app subscription used by both hobbyists and professionals?

9. Can I try Managed Payments and its tax calculation in a sandbox or test mode before my review is finished? Does it work in a general sandbox, or only in the account's own test mode? Can a Checkout subscription made with Managed Payments be put on a test clock?

10. Should prices be tax-exclusive or tax-inclusive for US-dollar prices sold to EU, UK and Californian buyers, given I cannot change that setting on a price later?

11. Under Managed Payments, can my server attach its own reference to a checkout (client_reference_id or metadata) and reuse a Stripe customer it made earlier (customer), so each sale ties back to one account in my app?
```

To be filled in by plan 24-04 when the message goes:

- Sent on:
- Sent by (chat or email):
- Changed before sending:

## 2. Stripe's replies, word for word

Paste each reply whole under its question, exactly as Stripe wrote it. Under every reply, the line "What Stripe's public pages say" is what was already known before asking, so a reader can see where the reply adds something and where it disagrees.

### Question 1: Am I eligible, and how long does the review take?

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): "Stripe determines access to Managed Payments based on an eligibility review that considers factors such as business type and geography." No review time is published, nothing is said about sole proprietors, and no page says whether it is generally available or in preview: docs don't say. Business locations that are supported include the United States; Connect platforms and Express accounts are not. The product must be digital and "fully automated" (no human delivery step), sold directly, and the seller must keep a low dispute rate and have no prior risk issues. Source: docs.stripe.com/payments/managed-payments/eligibility. To turn it on: Dashboard, Settings, Product settings, Managed Payments, review the terms and pricing, press Get Started (dashboard.stripe.com/settings/managed-payments); Stripe may ask to categorise the products with a tax code; the earliest API version is 2025-03-31.basil. Source: docs.stripe.com/payments/managed-payments/set-up.

### Question 2: The full list of fees

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): card processing is 2.9% plus 30 cents on a domestic card; Managed Payments adds 3.5% "on the full amount, including indirect taxes such as VAT or sales tax"; Stripe Billing adds 0.7% on subscription volume; an international card costs extra (the pages' examples use 1.5%, "varies by merchant country"); no currency-conversion fee is charged under Adaptive Pricing; a lost dispute costs $15 on top. Whether the 0.7% applies to the amount including tax, which fees come back on a refund, and whether the tax passes through to the seller: docs don't say. Section 3 works out what the founder keeps. Sources: stripe.com/managed-payments/pricing, support.stripe.com/questions/stripe-managed-payments-pricing-and-payment-methods, stripe.com/billing/pricing.

### Question 3: Which countries

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): buyers in 195 and more countries. Not supported: Ascension Island, China, Cuba, Iran, Kosovo, North Korea, Russia, Syria and Tristan da Cunha. Sources: docs.stripe.com/payments/managed-payments/eligibility and docs.stripe.com/payments/managed-payments/tax-compliance.

### Question 4: Which emails Stripe sends itself

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): Stripe (Link) always sends receipts, invoices and refund or credit notes with a PDF attached, and your own receipt settings do not apply to them. It also sends a trial-start and a trial-ending email when a trial is longer than 7 days; this app does not use Stripe trials (D-10). The seller switches on three more at dashboard.stripe.com/settings/billing/subscriptions: upcoming renewals, expired card, failed payment. If "upcoming renewals" is off, Stripe still sends a reminder before the 12-month anniversary (by default 15 days before, at least 7). Customers manage their orders at link.com. In a sandbox, receipts are not sent automatically. Source: docs.stripe.com/payments/managed-payments/how-it-works. What the seller still has to send is the question being asked.

### Question 5: The 14-day refund rule, and when Stripe refunds on its own

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): Stripe or Link may refund within 60 days of purchase "in certain cases", including to prevent a chargeback. Eligible requests are approved automatically by default (dashboard.stripe.com/settings/managed-payments); if Stripe asks the seller for input and hears nothing for 48 hours it may refund without approval. The seller can still refund through the Dashboard or the API. A refund includes the tax, and Stripe may keep and remit the original tax, which lowers the seller's balance. Link's own refund page covers digital products requested within 60 days, for "not received", "materially different" and unauthorized or duplicate charges; "change of mind" is not reviewed; and "if the seller's refund policy is stricter than Link's, our refund policy will control". Link's terms give EU and UK buyers a 14-day cooling-off "from the date you receive access". Who bears the fees on a refund the seller issues: docs don't say. Sources: docs.stripe.com/payments/managed-payments/how-it-works, support.link.com/questions/requesting-a-refund-for-a-sold-through-link-payment, link.com/terms, docs.stripe.com/refunds.

### Question 6: Founders' prices, the portal and Link

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): Managed Payments is listed as supported by the Customer Portal. Limits: one price per product per billing period in each portal setup (so the normal and the founders' prices cannot share one), at most 10 products per setup for switching, a subscription with a scheduled update cannot be updated, and the portal cannot be shown inside another page. How the portal shows a subscription whose price is not in the setup's list, and whether subscriptions under Managed Payments honour "change at the end of the period": docs don't say. Which prices Link's own account page offers: docs don't say. Source: docs.stripe.com/customer-management.

### Question 7: Consent and renewal terms at checkout

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): whether the Managed Payments checkout collects the EU and UK "start now and lose my right to cancel" agreement itself: docs don't say. Our own words beside the button are not allowed (`custom_text[submit][message]` is refused). The checkout shows "standardized payment terms", and a terms and privacy link can be added in Checkout settings (dashboard.stripe.com/settings/checkout). Link is the seller and gives EU and UK buyers its own 14-day cooling-off. What the checkout shows US buyers about automatic renewal: docs don't say. Sources: docs.stripe.com/payments/managed-payments/update-checkout, link.com/terms.

### Question 8: California sales tax and the tax code

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): Stripe works out, collects, files and pays tax in 80 and more countries, including the United States. Whether Stripe, as seller, files California tax on software from 2027-01-01 under SB 122: docs don't say explicitly (Stripe's California page says Stripe Tax applies the change automatically; Managed Payments is not mentioned). California's own notice says remotely accessed digital products become taxable "beginning January 1, 2027" (cdtfa.ca.gov/formspubs/l1036.pdf, L-1036, September 2026). Tax codes are opaque to guess: `txcd_10103000` is software as a service for personal use, `txcd_10103001` for business use, `txcd_10103100` and `txcd_10103101` the electronic-download versions, and `txcd_10000000` general electronically supplied services (docs.stripe.com/tax/tax-codes). Personal or business matters only for US tax, and Stripe advises two products when a service could be either (docs.stripe.com/tax/products-prices-tax-codes-tax-behavior); the shaper base is mixed, and this phase holds both founders' and normal prices on one product pair (D-08, D-20). Other sources: docs.stripe.com/payments/managed-payments/tax-compliance, docs.stripe.com/tax/supported-countries/united-states/california-software-tax.

### Question 9: Trying it before approval

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): Stripe says "for new integrations, use general sandboxes instead of your test mode sandbox"; up to 5 general sandboxes, each with its own settings; the older test mode shares some settings with the live account. A sandbox can copy the live account's settings; whether Managed Payments carries over: docs don't say. Whether Managed Payments can be tried in a sandbox before approval: docs don't say. Whether a Managed Payments subscription can run on a test clock: docs don't say. Sources: docs.stripe.com/sandboxes, docs.stripe.com/sandboxes/dashboard/manage, docs.stripe.com/billing/testing/test-clocks/api-advanced-usage, docs.stripe.com/automated-testing.

### Question 10: Tax added on top, or inside the price

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): a price's "tax behavior" is either exclusive (tax added on top) or inclusive, and once set it cannot be changed. If it is not set, the price is exclusive. This phase makes all eight prices exclusive, matching BILL-01's "tax added at checkout" (D-16). Undoing it would mean new prices and moving the lookup keys. Whether Stripe recommends the other way for US-dollar prices sold to EU, UK and Californian buyers: docs don't say. Source: docs.stripe.com/tax/products-prices-tax-codes-tax-behavior.

### Question 11: Our own reference on a checkout, and reusing a customer

Stripe's reply: awaiting

What Stripe's public pages say (read 2026-12-21): the list of things a Managed Payments subscription checkout refuses (section 10) does not name `client_reference_id`, `metadata`, `subscription_data.metadata`, `customer_email` or `customer`, so they are probably allowed; no page confirms it. This phase tries them in the sandbox (research assumption A10). Source: docs.stripe.com/payments/managed-payments/update-checkout.

## 3. What each sale costs

The rule on a US card with no tax added: card processing 2.9% plus 30 cents, Managed Payments 3.5% on the full amount including tax, and Billing 0.7%. Together that is 7.1% plus 30 cents. Sources: stripe.com/managed-payments/pricing, support.stripe.com/questions/stripe-managed-payments-pricing-and-payment-methods, stripe.com/billing/pricing (read 2026-12-21).

"What the founder keeps" is 0.929 times the price, minus 30 cents. The last four columns are other cases for comparison. "10% tax" assumes tax is added on top, Stripe pays it on, and the fees are charged on the total with tax. The international column uses the pages' example rate of 1.5%, which is not confirmed for a US seller.

| Price | Cents | Lookup key | What the founder keeps | Fees as a share of the price | Kept if Billing's 0.7% did not apply | Kept with 10% tax added | Kept on an international card | Kept selling through Stripe directly (no Managed Payments, with Billing) |
|-------|-------|------------|------------------------|------------------------------|------------------------------------|-------------------------|--------------------------------|-------------------------------------------------------------------------|
| $6 | 600 | `low_month` | $5.27 | 12.1% | $5.32 | $5.23 | $5.18 | $5.48 |
| $48 | 4800 | `low_year` | $44.29 | 7.7% | $44.63 | $43.95 | $43.57 | $45.97 |
| $15 | 1500 | `high_month` | $13.64 | 9.1% | $13.74 | $13.53 | $13.41 | $14.16 |
| $120 | 12000 | `high_year` | $111.18 | 7.3% | $112.02 | $110.33 | $109.38 | $115.38 |
| $3 | 300 | `founders_low_month` | $2.49 | 17.1% | $2.51 | $2.47 | $2.44 | $2.59 |
| $24 | 2400 | `founders_low_year` | $22.00 | 8.4% | $22.16 | $21.83 | $21.64 | $22.84 |
| $7.50 | 750 | `founders_high_month` | $6.67 | 11.1% | $6.72 | $6.61 | $6.55 | $6.93 |
| $60 | 6000 | `founders_high_year` | $55.44 | 7.6% | $55.86 | $55.01 | $54.54 | $57.54 |

Still unknown (docs don't say; asked in question 2): whether the 0.7% is charged on the tax as well; which of the fees come back on a refund (Stripe says processing fees from the original payment are not returned, and says nothing about the other two); and whether Managed Payments passes the tax through (one of its own worked examples shows no tax held back, while other text says Stripe pays the tax on).

A lost dispute costs $15 on top.

Plain conclusion: the founders' $3 monthly price loses 17% to fees, because the fixed 30 cents is a large part of $3. The yearly prices lose 7 to 8%.

If Stripe says no, the no routes add Stripe Tax at 0.5% per sale (stripe.com/pricing, read 2026-12-21), and Managed Payments' 3.5% disappears.

## 4. If Stripe says yes

(D-06.) Sell to every country Managed Payments allows (section 2, question 3).

- **Tax.** Stripe works out, collects, files and pays the tax in the 80 and more countries it supports. What happens in a country it sells to but does not file in is an open point (question 8). Source: docs.stripe.com/payments/managed-payments/tax-compliance.
- **What the buyer sees.** The card statement reads `LINK.COM*` followed by a short name, something like `LINK.COM*SHAPERASSIST` (D-02). The checkout and receipts show the name Shaper Assistant.
- **Emails.** Stripe always sends receipts, invoices and refund notes, and a renewal reminder before the 12-month anniversary. The seller switches on three more: upcoming renewals, expired card, failed payment (dashboard.stripe.com/settings/billing/subscriptions). See question 4 above.
- **Refunds and the 14-day rule (BILL-09).** The rule is more generous than Link's, so it is not forbidden. The seller issues those refunds, in the Dashboard or through the API; Phase 29 decides "first payment, within 14 days, once per shaper". Link may also refund on its own within 60 days, and gives EU and UK buyers a 14-day cooling-off, so the app has to stay in step when Link refunds (Phase 29, through Stripe's refund events). Open: who bears the fees on a refund the seller issues.
- **Later phases.** Phase 29 creates checkouts with `managed_payments` switched on and none of the parameters Managed Payments refuses (section 10). Phase 31 names Stripe (Link) as the seller where `content/legal/privacy.md` line 48 says `[PAYMENT PROVIDER]`.

## 5. If Stripe says no

(D-07.) The choice between the two routes is made only when Stripe's answer arrives. Both are written out here so that nothing waits.

### Route (a): the United States only at first

- **What the founder registers for.** A California seller's permit from the California Department of Tax and Fee Administration (CDTFA). He lives in California, which counts as a physical presence, so Stripe's remote-seller threshold of $500,000 does not shelter him. SB 122 taxes this kind of software from 2027-01-01 (cdtfa.ca.gov/formspubs/l1036.pdf; docs.stripe.com/tax/supported-countries/united-states/california; read 2026-12-21).
- **What it costs.** Stripe Tax at 0.5% per sale (stripe.com/pricing). It watches the other states' thresholds and tells him when one is reached, but it does not register or file for him. Card processing (2.9% plus 30 cents) and Billing (0.7%) still apply; Managed Payments' 3.5% does not.
- **What changes in later phases.** Shapers outside the United States stay on the free tier. Phase 29 turns on `automatic_tax` and tax-id collection (which Managed Payments refuses), sends its own receipts and renewal emails, and may put its own consent words beside the Subscribe button. Phase 31's privacy line names a payment processor, not a seller.

### Route (b): everywhere, and register

- **What the founder registers for.** UK VAT: sellers outside the UK who sell digital services to UK consumers register for UK VAT (gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers). The summary says there is no threshold for sellers not based in the UK; read that page's own threshold statement before relying on it. The old UK MOSS scheme ended after 2020-12-31. The European Union's non-Union One Stop Shop lets a seller outside the EU register in one member state and file quarterly (vat-one-stop-shop.ec.europa.eu); the EUR 10,000 distance-selling threshold does not apply to sellers outside the EU. Every other country (Canada, Australia, Japan and so on) needs its own check. The California seller's permit from route (a) is needed as well. Read 2026-12-21.
- **What it costs.** Stripe Tax at 0.5% per sale, plus the time and any fees of the filings above, and the card processing and Billing fees.
- **What changes in later phases.** The same as route (a), for more countries: Phase 29 turns on `automatic_tax` and tax-id collection, sends its own receipts, and may put its own consent words beside the button; Phase 31's privacy line names a payment processor, not a seller.

This is not legal or tax advice. Confirm with an accountant before choosing.

## 6. The prices in Stripe

| Tier | How often | Price | Cents | Lookup key | Product id | Set |
|------|-----------|-------|-------|------------|------------|-----|
| Low tier | monthly | $6.00 | 600 | `low_month` | `shaper_low` | normal |
| Low tier | yearly | $48.00 | 4800 | `low_year` | `shaper_low` | normal |
| High tier | monthly | $15.00 | 1500 | `high_month` | `shaper_high` | normal |
| High tier | yearly | $120.00 | 12000 | `high_year` | `shaper_high` | normal |
| Low tier | monthly | $3.00 | 300 | `founders_low_month` | `shaper_low` | founders' |
| Low tier | yearly | $24.00 | 2400 | `founders_low_year` | `shaper_low` | founders' |
| High tier | monthly | $7.50 | 750 | `founders_high_month` | `shaper_high` | founders' |
| High tier | yearly | $60.00 | 6000 | `founders_high_year` | `shaper_high` | founders' |

- The app finds a price by its lookup key, never by a pasted price id (D-13).
- Tax is added on top of every price. Stripe never lets that be changed on a price afterwards, so undoing it means new prices and moving the keys (D-16).
- Both products carry tax code `txcd_10103000` until Stripe or an accountant confirms it (D-20).
- The products are named Low tier and High tier until Phase 27; renaming one touches no price (D-14).
- A founders' price is its own price on the same product, so half price survives any change of plan. A coupon would be dropped on a plan change (D-08).

The three commands (from plan 24-01), each safe to run twice:

- `npx --no-install tsx scripts/stripe-catalog.ts --describe`: prints what the script would make, and touches nothing in Stripe.
- `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts`: makes the two products, the eight prices and the two portal setups in the sandbox, using the test key from Vercel's Development environment; a second run changes nothing.
- `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check`: reads everything back from Stripe and compares it with what the script expects.

**One general sandbox** (D-18). Stripe's own pages say to use general sandboxes for new work, and the older test mode shares some settings with the live account (docs.stripe.com/sandboxes, read 2026-12-21). Phase 32's run-through gets its clean slate from fresh test customers rather than a second copy.

**The key** is the sandbox's own secret key, which starts `sk_test_`. It can touch nothing but the sandbox. It is kept in one place only (section 7).

## 7. Where the test key lives

- The key is called `STRIPE_SECRET_KEY`.
- The founder adds it in Vercel himself, for the Development environment only, with Sensitive turned off. A Sensitive variable comes back as a blank when pulled: the trap of 2026-12-14 (D-18).
- Preview and Production hold no Stripe key until Phase 32, because preview builds read the real shapers' database (D-03).
- Agents never see the value. They run scripts through `npx --no-install vercel env run --`, which hands the key to the script without writing a file.

The names-only listing: plan 24-04 fills this

## 8. Test results

Nothing has been run yet. Each heading below has a place waiting for its result.

### The catalogue in the sandbox

Not run yet: plan 24-04 fills this

### Test checkouts

Four test checkouts, A to D. "Path" says whether Managed Payments or the Stripe Tax stand-in was used (D-21).

| Case | Price | Path | Session id | Paid | Country | Subtotal | Tax | Tax as a share | Bank's extra check | Notes |
|------|-------|------|------------|------|---------|----------|-----|----------------|--------------------|-------|
| A `ca` | Low tier monthly $6.00 | | | | | | | | | |
| B `uk` | Low tier yearly $48.00 | | | | | | | | | |
| C `eu` | High tier monthly $15.00 | | | | | | | | | |
| D `founders` | Founders' Low tier monthly $3.00 | | | | | | | | | |

Not run yet: plan 24-05 fills this

### California, twice

California does not tax this software until 2027-01-01, so $0.00 is the right answer today. A first run now proves only that the wiring works. The run is repeated on or after 2027-01-01 and the real rate recorded (D-17). Until then, the California half of SC2 stays open. The repeat is a dated to-do: `.planning/todos/pending/2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md`.

First run: plan 24-05 fills this

### Changing plan in the portal

Not run yet: plan 24-06 fills this

## 9. The founding shapers' recipe

What is already decided, as steps Phase 30 can follow:

1. Half price is four prices of its own, `founders_low_month`, `founders_low_year`, `founders_high_month` and `founders_high_year`, on the same two products as the normal prices (D-08).
2. The three free months are granted by the app, not by Stripe: no trial, no card. Stripe first hears of a founding shaper on the day they pay (D-10).
3. "Start paying now" is therefore a plain new checkout at a founders' lookup key, on whatever day the founding shaper chooses, and it ends the free months in the app's own record (D-11).
4. Because Stripe is told nothing until then, the recipe is the same whether the free months start on go-live day or on each founding shaper's first visit (D-12).
5. The server alone decides which price a person is offered, from a tier and a billing period, never from anything the browser sends.
6. There are two portal setups, one listing the normal prices and one listing the founders' prices; the server picks by the price the plan is on (D-19).
7. A founding shaper who cancels and comes back within their 30 days gets a new checkout at the founders' lookup key. Nothing in Stripe is "resumed".

What the test run showed, and the proof for D-09: plan 24-06 fills this

## 10. For Phase 29

Managed Payments does not allow our own words beside the Subscribe button (`custom_text[submit][message]` is refused), which BILL-08 assumes. Stripe's reply to question 7 decides how the EU and UK immediate-access consent and the renewal terms are shown. Until it arrives, Phase 29 must not assume the app records that consent at checkout (D-22).

A Managed Payments subscription checkout refuses these sixteen parameters, word for word from docs.stripe.com/payments/managed-payments/update-checkout (read 2026-12-21):

1. `adaptive_pricing`
2. `automatic_tax`
3. `tax_id_collection`
4. `subscription_data.default_tax_rates`
5. `payment_method_configuration`
6. `payment_method_types`
7. `customer_update[name]`
8. `customer_update[address]`
9. `shipping_address_collection`
10. `shipping_options`
11. `subscription_data.application_fee_percent`
12. `subscription_data.on_behalf_of`
13. `subscription_data.transfer_data`
14. `custom_text[submit][message]`
15. `subscription_data.invoice_settings`
16. `invoice_creation`

Also from that page: Managed Payments covers only new subscriptions made through Checkout or Payment Links, it cannot be switched on for an existing subscription, it allows no one-off invoices, and Stripe Tax is the only tax tool.

Which of `client_reference_id`, `metadata`, `subscription_data.metadata`, `customer_email` and `customer` the sandbox accepted, the events Stripe sent, and what the checkout showed beside the pay button: plan 24-05 fills this

## 11. Open items

- **Stripe's replies** (section 2). The founder pastes them in whole. SC1 stays open until they are filed (D-21).
- **The second California run** (section 8). The to-do `.planning/todos/pending/2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md` holds the commands (D-17).
- **The tax code.** `txcd_10103000` stands in until Stripe or an accountant confirms it (D-20).
- **Tax on top.** Confirm tax-exclusive prices against Stripe's reply to question 10 before the first live price is made (D-16).
- **Managed Payments checkouts.** Repeat them once approved, if the sandbox could not run them (D-21).
- **A finding for Phase 30.** FOUND-03 gives a founding shaper 60 days to take the high tier at half price. But the founders' portal setup lists the founders' high prices for as long as it exists, so after day 60 a founding shaper on the low tier could still switch up to them in the portal. Phase 30 decides between a third setup listing only the founders' low prices and letting that switch stand.
