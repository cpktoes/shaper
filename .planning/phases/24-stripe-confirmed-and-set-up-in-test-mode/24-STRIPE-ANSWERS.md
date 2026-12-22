# Phase 24: What Stripe says, what it costs, and how the prices are held

This page is the one place Phases 29 and 30 read to learn how Stripe will sell Shaper Assistant. It is written in plain English. It stands alone: nothing else is needed to follow it.

Every fact taken from a Stripe page, Link's pages or a tax office carries the page's address and the date it was read (2026-12-21, in this phase's research). Where those pages say nothing, this page says "docs don't say": that silence is the reason the question is being asked.

## Where things stand

| Goal | What it means | Status | Why |
|------|---------------|--------|-----|
| SC1 | A written answer on whether Stripe Managed Payments will be the seller, its fee, countries, emails and the 14-day refund rule, with the no routes written out | Met (2026-12-21) | Stripe's twelve replies came back in writing by support chat on 2026-12-21 and are filed in section 2, word for word. Question 1 is answered: yes, eligible, and the account already reads "Ready to use". The fee, the countries, the emails and the 14-day refund rule are each answered (questions 2 to 5), and both no routes are written out (section 5). What Stripe could not confirm is listed in section 11, each with who closes it; none of it is the yes-or-no this goal asks for |
| SC2 | The test area holds both tiers, monthly and yearly, and a test checkout adds the right tax for a California, a UK and an EU address and passes the bank's extra check | Met, except California's real rate (the January to-do) | Both tiers' eight prices exist in the sandbox since 2026-12-21. On 2026-12-21 four Managed Payments test checkouts were paid and read back from Stripe (section 8): the UK buyer was charged 20% VAT and the German buyer 19%, each added on top of the price, and both passed the bank's extra check. California showed $0.00, which is right until 2027-01-01 and proves only the wiring; that half stays open until the run is repeated on or after 2027-01-01 |
| SC3 | The founding shapers' offer is tried in the test area and the recipe is written down | Met (2026-12-21), with one money finding carried to Phases 29 and 30 | A real run on 2026-12-21 (section 8, "Changing plan in the portal"): a founding shaper's portal, opened with the founders' setup, listed only $3.00, $7.50, $24.00 and $60.00; the plan was moved three times and Stripe's own record shows every price it was on or is scheduled for is a founders' price; a normal buyer's portal, opened with the normal setup, listed only $6.00, $48.00, $15.00 and $120.00. The recipe is complete (section 9). Three things the run also showed, none of which undoes the above: opened with the wrong setup on purpose, the portal does offer the other set's prices, so the server's choice of setup is the whole guard; nothing was charged on the day of any change, though two screens said an amount was due that day; and Link's own page could not be seen (section 11) |
| SC4 | The test key lives only in Vercel's Development environment, and the live site has no Stripe key | Met (2026-12-21) | Vercel lists `STRIPE_SECRET_KEY` under Development only, and no Stripe name under Preview or Production (section 7, names only), checked again at the close of the phase (section 12). No commit of the phase touched the live site's code: nothing under `app/`, `components/` or `public/`, nor `proxy.ts` or `next.config.ts` (section 12) |

Countries tried for SC2 (D-06): three, the United States (California), the United Kingdom and Germany. The full list of countries Managed Payments sells to, and files tax in, is Stripe's to confirm: its reply to question 3 (section 2) names the countries it will not sell to and points at its own list of the 80 and more where it handles the tax.

Managed Payments application: 2026-12-21. On the live account the founder pressed Continue setup (Stripe's new sign-up shows that button where Get Started used to be), chose Prebuilt checkout and then New integration, and the Managed Payments page then read "Ready to use": there was no review wait. Inside the sandbox `Shaper Assistant test` the page also read "Ready to use" the same day: case (a), already on. So the test checkouts can run with Managed Payments itself, and the stand-in route with Stripe Tax is not needed (D-04, D-21). One thing to undo at go-live: before it would carry on, Stripe made him create one product by hand on the live account ("Shaper Assistant subscription", $6 a month). It is not part of the catalogue, which keeps its own products `shaper_low` and `shaper_high`, and it is to be switched off when paid tiers go live (Phase 32).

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

Filled in when the message went (2026-12-21):

- Sent on: 2026-12-21
- Sent by (chat or email): Stripe's support chat, from inside the live account, one question at a time (the chat took one at a time)
- Changed before sending: a first line saying Managed Payments already showed "Ready to use" (2026-12-21); question 9 lost "before my review is finished", since the account was already approved; question 12 added (discount codes)

## 2. Stripe's replies, word for word

Paste each reply whole under its question, exactly as Stripe wrote it. Under every reply, the line "What Stripe's public pages say" is what was already known before asking, so a reader can see where the reply adds something and where it disagrees.

### Question 1: Am I eligible, and how long does the review take?

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Based on Stripe's documentation and the status on your account, here's where things stand for Shaper Assistant:
>
> Eligibility: Your surfboard-design web app subscription fits what Managed Payments supports — it's a fully automated digital product (software/SaaS) sold directly to individual customers with no human delivery involved. A US sole proprietor isn't excluded; the business-type exclusions are Connect platforms, Express accounts, and accounts controlled by a platform, none of which apply to you. The US is a supported business location.
>
> Review status: Stripe's eligibility review looks at business type and geography before granting access. The documentation doesn't publish a standard review turnaround time, but your account already shows Managed Payments as "Ready to use" as of December 21, 2026, which means your account has already cleared that review.
>
> General availability: Managed Payments reached general availability on April 22, 2026, across 39 countries, so it's not in a limited release — it's generally available to eligible businesses, and your account's "Ready to use" status confirms you're one of them.
>
> One thing to flag for your product specifically: Managed Payments requires you to assign an eligible tax code from its supported digital-goods categories to each product (software is one of the listed categories), which you'd do on the product in the Dashboard or via the API before selling.

What Stripe's public pages say (read 2026-12-21): "Stripe determines access to Managed Payments based on an eligibility review that considers factors such as business type and geography." No review time is published, nothing is said about sole proprietors, and no page says whether it is generally available or in preview: docs don't say. Business locations that are supported include the United States; Connect platforms and Express accounts are not. The product must be digital and "fully automated" (no human delivery step), sold directly, and the seller must keep a low dispute rate and have no prior risk issues. Source: docs.stripe.com/payments/managed-payments/eligibility. To turn it on: Dashboard, Settings, Product settings, Managed Payments, review the terms and pricing, press Get Started (dashboard.stripe.com/settings/managed-payments); Stripe may ask to categorise the products with a tax code; the earliest API version is 2025-03-31.basil. Source: docs.stripe.com/payments/managed-payments/set-up.

### Question 2: The full list of fees

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Here's the fee breakdown for a subscription sale under Managed Payments:
> Fees that apply per sale
>
> * Card processing fee: Standard Stripe processing for your country — 2.9% + $0.30 per successful domestic card transaction. This applies to every payment regardless of Managed Payments.
> * Managed Payments fee: 3.5%, calculated on the full amount including tax.
> * International card fee: An extra amount (commonly 1.5%) only when the card is international — i.e., the cardholder's country differs from your business country. It doesn't apply to a domestic US card from a US customer.
> * Currency conversion fee: Only applies if you set manual prices in a currency different from your settlement currency. It doesn't apply when a customer is shown prices through Adaptive Pricing, which is always on with Managed Payments.
> * Stripe Billing fee: 0.7% of your Billing volume, since a recurring subscription runs through Stripe Billing. This is charged separately — aggregated daily and deducted from your balance the next day, so it won't show up as a deduction from the individual payment itself.
>
> Does the 0.7% Billing fee apply to the tax-inclusive amount? Stripe's documentation is explicit that the 3.5% Managed Payments fee is calculated on the full amount including tax. It doesn't make the same statement about what counts toward "Billing volume" for the 0.7% fee, so I can't confirm whether tax is included in that calculation.
> What comes back on a refund
>
> * Card processing fees from the original transaction are not returned.
> * The documentation doesn't state that the 3.5% Managed Payments fee or the 0.7% Billing fee are returned on a refund either.
> * On tax: when you or Stripe refund a transaction, the customer gets back the full amount they paid, including tax. But in jurisdictions where Stripe already remitted that tax to the tax authority, Stripe retains and remits the original tax amount regardless, so your account balance is reduced by that tax amount on the refund.
>
> In short: none of Stripe's fees come back to you when you refund a customer, and you don't get back tax that's already been remitted either.
> On a $6/month sale (domestic US card, no tax)
>
> * Card processing: 2.9% × $6 + $0.30 = $0.47
> * Managed Payments fee: 3.5% × $6 = $0.21
> * Billing fee: 0.7% × $6 = $0.04
> * Total fees: $0.73
>
> You'd receive $5.27 per month. If tax applies to the sale (depending on the buyer's location), the Managed Payments fee is calculated on the tax-inclusive total, which trims your net slightly further, though you don't keep that tax either way — Stripe collects and remits it separately.

What Stripe's public pages say (read 2026-12-21): card processing is 2.9% plus 30 cents on a domestic card; Managed Payments adds 3.5% "on the full amount, including indirect taxes such as VAT or sales tax"; Stripe Billing adds 0.7% on subscription volume; an international card costs extra (the pages' examples use 1.5%, "varies by merchant country"); no currency-conversion fee is charged under Adaptive Pricing; a lost dispute costs $15 on top. Whether the 0.7% applies to the amount including tax, which fees come back on a refund, and whether the tax passes through to the seller: docs don't say. Section 3 works out what the founder keeps. Sources: stripe.com/managed-payments/pricing, support.stripe.com/questions/stripe-managed-payments-pricing-and-payment-methods, stripe.com/billing/pricing.

### Question 3: Which countries

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Which countries you can sell to under Managed Payments breaks down into two layers: who can buy at all, and who Stripe handles tax for.
> Customer eligibility (who can buy at all) Customers can purchase from more than 195 countries and territories, except for these restricted countries:
>
> * Ascension Island
> * China
> * Cuba
> * Iran
> * Kosovo
> * North Korea
> * Russia
> * Syria
> * Tristan da Cunha
>
> Tax coverage within that (where Stripe takes on tax liability) Managed Payments handles indirect tax compliance (sales tax, VAT, GST) for domestic and cross-border digital sales in 80+ countries, but there are two exceptions worth knowing as a US seller:
>
> * Domestic sales are covered in every supported business location except Singapore (B2B domestic sales specifically) and Japan (all domestic sales) — not relevant to you as a US seller selling cross-border.
> * For countries where cross-border tax coverage isn't offered, you remain responsible for tax compliance on those sales yourself (you can still use Stripe Tax for those at no added Stripe Tax calculation fee, or block those countries from checkout).
>
> I don't have the complete list of the 80+ cross-border tax-coverage countries pulled up in detail, but Stripe's [tax compliance documentation](https://docs.stripe.com/payments/managed-payments/tax-compliance) lists them by region. If you want, I can pull the full country list for a specific region you're targeting.
> One more option: if you'd rather not accept Managed Payments purchases from countries where Stripe doesn't assume tax liability, you can have that blocked at checkout — that requires contacting support to turn it on.

What Stripe's public pages say (read 2026-12-21): buyers in 195 and more countries. Not supported: Ascension Island, China, Cuba, Iran, Kosovo, North Korea, Russia, Syria and Tristan da Cunha. Sources: docs.stripe.com/payments/managed-payments/eligibility and docs.stripe.com/payments/managed-payments/tax-compliance.

### Question 4: Which emails Stripe sends itself

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Since the earlier questions have been about Managed Payments specifically, here's how emails work for you there — Managed Payments sends a fixed set of customer emails automatically, with no option to turn them off, unlike standard Stripe Billing where most of these are opt-in settings you control.
> Stripe always sends these itself (you can't turn them off, and your Dashboard email settings don't apply):
>
> * Receipts and invoices (PDFs attached)
> * Refund and credit note notifications
> * A trial start email confirming the subscription
> * A trial ending reminder (for trials longer than 7 days)
>
> Controlled by your Dashboard settings, but with a built-in fallback if you leave them off:
>
> * Upcoming renewal reminder — if you turn on Send emails about upcoming renewals, Stripe emails before every renewal. If you leave it off, Stripe still sends an anniversary reminder: before the 6-month and 12-month mark for customers in Australia and the UK, and before the 12-month mark everywhere else (15 days ahead by default).
> * Failed payment emails — controlled by Send emails when card payments fail.
> * Expiring card emails — controlled by Send emails about expiring cards (sent about 1 month before the card on file expires).
>
> These settings live under Settings > Billing > Subscriptions and emails in the Dashboard.
> Subscription cancellation: I don't have anything in Stripe's documentation stating that Stripe automatically emails the customer when a subscription is canceled under Managed Payments specifically. Standard Stripe Billing logs a "canceled subscription" email type, but I don't have confirmation this is sent for Managed Payments transactions or that it's something you need to send yourself either — if this one matters to you, I'd treat it as unconfirmed rather than assume either way.
> What you'd need to send yourself: anything outside this list — for example, your own product-specific communications, marketing emails, or any subscription-cancellation confirmation if Stripe doesn't cover it. Since Managed Payments makes Stripe (via Link) the merchant of record for transaction-related communications, most of the standard billing/payment emails are handled for you rather than left to you.

What Stripe's public pages say (read 2026-12-21): Stripe (Link) always sends receipts, invoices and refund or credit notes with a PDF attached, and your own receipt settings do not apply to them. It also sends a trial-start and a trial-ending email when a trial is longer than 7 days; this app does not use Stripe trials (D-10). The seller switches on three more at dashboard.stripe.com/settings/billing/subscriptions: upcoming renewals, expired card, failed payment. If "upcoming renewals" is off, Stripe still sends a reminder before the 12-month anniversary (by default 15 days before, at least 7). Customers manage their orders at link.com. In a sandbox, receipts are not sent automatically. Source: docs.stripe.com/payments/managed-payments/how-it-works. What the seller still has to send is the question being asked. Stripe's reply differs from its public page here: the reply says that with "upcoming renewals" off, buyers in Australia and the United Kingdom are also sent a reminder before the 6-month mark, where the public page as read names only the 12-month one. Both are left as they stand.

### Question 5: The 14-day refund rule, and when Stripe refunds on its own

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Here's how this breaks down for Managed Payments.
> Is a "first payment only, once per customer, 14 days, no renewals" policy allowed? Nothing in Stripe's documentation restricts the refund policy you set for your own business — refunds you issue are per-charge, at your discretion, through the Dashboard or API, so you can choose to only refund a customer's first payment and skip renewals. That said, this governs only refunds you decide to issue. It doesn't limit Stripe's own separate discretion to refund a transaction (see the 60-day point below), which isn't bound by your internal policy.
> Who issues the refund — you or Stripe? Either can, independently:
>
> * You can issue a refund yourself anytime through the Dashboard or API, the same as standard Stripe refunds.
> * Stripe may also issue a refund on its own, since Stripe is the merchant of record for Managed Payments transactions. If a customer contacts Link support with a refund request, Stripe may email you (at the support address in your [business details settings](https://dashboard.stripe.com/settings/business-details)) for input, and may issue the refund without your approval if you don't respond within 48 hours.
>
> You can set which of these happens by default in your [Managed Payments settings](https://dashboard.stripe.com/settings/managed-payments):
>
> * Email me for approval: Stripe contacts you for input on every refund request.
> * Refund without emailing me: Stripe validates and processes eligible refund requests without contacting you first.
>
> What happens to tax and fees on a refund?
>
> * The customer gets back the full amount they paid, including any sales tax.
> * In jurisdictions where Stripe has already remitted that tax to the tax authority, Stripe retains and remits the original tax amount regardless of the refund — so your account balance decreases by that tax amount when the refund happens.
> * Card processing fees from the original transaction aren't returned, whether you or Stripe issues the refund. Stripe's documentation doesn't state that the 3.5% Managed Payments fee or the 0.7% Billing fee are returned either.
>
> The 60-day rule, and can you stop it? Stripe can issue refunds at its own discretion, to resolve disputes, within 60 days of the original transaction — this is part of Stripe acting as merchant of record and isn't limited to cases where you failed to respond to a request. The documentation gives you a way to be asked first (the Email me for approval setting above), but it doesn't describe a way to fully opt out of Stripe's discretionary refund authority within that 60-day window — only to control whether Stripe contacts you before acting.

What Stripe's public pages say (read 2026-12-21): Stripe or Link may refund within 60 days of purchase "in certain cases", including to prevent a chargeback. Eligible requests are approved automatically by default (dashboard.stripe.com/settings/managed-payments); if Stripe asks the seller for input and hears nothing for 48 hours it may refund without approval. The seller can still refund through the Dashboard or the API. A refund includes the tax, and Stripe may keep and remit the original tax, which lowers the seller's balance. Link's own refund page covers digital products requested within 60 days, for "not received", "materially different" and unauthorized or duplicate charges; "change of mind" is not reviewed; and "if the seller's refund policy is stricter than Link's, our refund policy will control". Link's terms give EU and UK buyers a 14-day cooling-off "from the date you receive access". Who bears the fees on a refund the seller issues: docs don't say. Sources: docs.stripe.com/payments/managed-payments/how-it-works, support.link.com/questions/requesting-a-refund-for-a-sold-through-link-payment, link.com/terms, docs.stripe.com/refunds.

### Question 6: Founders' prices, the portal and Link

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Here's how this works for a Managed Payments subscription setup.
> Separate portal configuration for early members showing only the lower prices Yes, this is possible, but only through the API, not the Dashboard. The Dashboard only lets you set up one default configuration. To show different prices to different customer groups, you need to:
>
> 1. Create a separate [portal configuration](https://docs.stripe.com/api/customer_portal/configurations/create) that lists only the two lower, early-member prices (monthly and yearly) in its product catalog for switching plans.
> 2. Keep your default configuration listing the two regular prices.
> 3. When you create a portal session for an early member, pass that configuration's ID so they see only their prices.
>
> One technical rule to watch: you can't offer two prices that share the same product and the same billing interval within a single configuration (for example, regular monthly and early-member monthly together). Since you're keeping the regular-price and early-member-price sets in two separate configurations rather than one, this isn't a problem — each configuration only has one price per product/interval combination.
> What the portal shows for a subscription whose price isn't in the chosen configuration I don't have a documented answer to this specific scenario. Stripe's documentation confirms that cancellation is a separate, default capability that isn't tied to the configured product catalog, and it lists specific situations (multiple products, usage-based billing, trials from the Trial Offers API, invoices set to `send_invoice`, unsupported payment methods) where a customer can cancel but not update a subscription in the portal — a price simply being outside the configuration's catalog isn't one of the named cases, but the documentation also doesn't explicitly confirm what happens in it. Given this matters for your setup (an early member's subscription wouldn't be in the default configuration's catalog, and vice versa), I'd recommend testing it directly: you can preview the portal in a sandbox from a customer's page by selecting Open customer portal under Actions.
> Can a customer change plans from their Link account, and which prices do they see there? Yes — under Managed Payments, customers have access to their Link account (link.com) where they can view order history, cancel or update subscriptions, update payment methods, and update billing address. As for which specific prices they're offered when changing plans there, Stripe's documentation doesn't specify this — unlike the Customer Portal, where you explicitly control the offered catalog through a portal configuration, there's no documented equivalent control described for the Link account's own subscription management flow.

What Stripe's public pages say (read 2026-12-21): Managed Payments is listed as supported by the Customer Portal. Limits: one price per product per billing period in each portal setup (so the normal and the founders' prices cannot share one), at most 10 products per setup for switching, a subscription with a scheduled update cannot be updated, and the portal cannot be shown inside another page. How the portal shows a subscription whose price is not in the setup's list, and whether subscriptions under Managed Payments honour "change at the end of the period": docs don't say. Which prices Link's own account page offers: docs don't say. Source: docs.stripe.com/customer-management.

### Question 7: Consent and renewal terms at checkout

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Here's what I can confirm from the documentation for a Managed Payments checkout.
>
> EU/UK "start now and lose my 14-day right to cancel" consent Stripe controls the Managed Payments checkout page specifically because it's the merchant of record for these transactions, and the checkout footer displays "standardized payment terms" that you can't edit. I don't have documentation confirming whether those standardized terms include the specific EU/UK consumer consent for immediate performance and waiver of the 14-day withdrawal right for digital content — Stripe's docs don't spell out what that footer text covers. What is confirmed is that you can't add your own text next to the payment button: the custom_text[submit][message] parameter is explicitly unsupported under Managed Payments, because "Managed Payments doesn't support custom text alongside the payment confirmation button." So if that consent isn't part of Stripe's standardized terms, there's no documented way for you to add it yourself at checkout.
>
> Showing auto-renewal terms to US buyers (e.g., California) Under Managed Payments, the only customer-facing text you control on the checkout page is a custom terms of service and privacy policy link, set in your [Checkout settings](https://dashboard.stripe.com/settings/checkout). Beyond that link and the standardized footer terms Stripe displays, the documentation doesn't describe any other field or setting for adding renewal-specific disclosures to the Managed Payments checkout page itself — the submit-button text area that would normally carry this isn't available, as noted above.
>
> Given this is a compliance-sensitive detail (what exactly is in Stripe's standardized terms), and I can't confirm it from what's documented, I'd treat that as an open question rather than something I can state either way.

What Stripe's public pages say (read 2026-12-21): whether the Managed Payments checkout collects the EU and UK "start now and lose my right to cancel" agreement itself: docs don't say. Our own words beside the button are not allowed (`custom_text[submit][message]` is refused). The checkout shows "standardized payment terms", and a terms and privacy link can be added in Checkout settings (dashboard.stripe.com/settings/checkout). Link is the seller and gives EU and UK buyers its own 14-day cooling-off. What the checkout shows US buyers about automatic renewal: docs don't say. Sources: docs.stripe.com/payments/managed-payments/update-checkout, link.com/terms.

### Question 8: California sales tax and the tax code

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Yes — under Managed Payments, Stripe (via Link) is the merchant of record for your transactions, so Stripe is responsible for calculating, collecting, and remitting sales tax, including the California SB 122 software tax changes that take effect January 1, 2027. You don't register, file, or remit California sales tax on these transactions yourself; that's handled entirely within Stripe's tax infrastructure as the merchant of record.
>
> For the tax code on a web-app subscription used by both hobbyists and professionals: since your product is hosted in the cloud and accessed from a browser, it falls under a Software as a Service (SaaS) tax code rather than a downloaded-software code. The distinction between the SaaS codes is personal versus business use, not the product itself — so the question is about your customers, not your app. Stripe's guidance is specific here: if a product could fit multiple codes depending on who's using it (exactly your hobbyist/professional mix), the recommended approach is to create two separate products — one tax-coded for personal use, one for business use — rather than picking a single code for both. I can't make that classification call for you, since it depends on how your customer base splits and how your tax advisor reads your specific product, but the two candidate codes to review are "Software as a Service (SaaS) - Personal Use" and "Software as a Service (SaaS) - Business Use" in Stripe's [product tax code list](https://docs.stripe.com/tax/tax-codes).

What Stripe's public pages say (read 2026-12-21): Stripe works out, collects, files and pays tax in 80 and more countries, including the United States. Whether Stripe, as seller, files California tax on software from 2027-01-01 under SB 122: docs don't say explicitly (Stripe's California page says Stripe Tax applies the change automatically; Managed Payments is not mentioned). California's own notice says remotely accessed digital products become taxable "beginning January 1, 2027" (cdtfa.ca.gov/formspubs/l1036.pdf, L-1036, September 2026). Tax codes are opaque to guess: `txcd_10103000` is software as a service for personal use, `txcd_10103001` for business use, `txcd_10103100` and `txcd_10103101` the electronic-download versions, and `txcd_10000000` general electronically supplied services (docs.stripe.com/tax/tax-codes). Personal or business matters only for US tax, and Stripe advises two products when a service could be either (docs.stripe.com/tax/products-prices-tax-codes-tax-behavior); the shaper base is mixed, and this phase holds both founders' and normal prices on one product pair (D-08, D-20). Other sources: docs.stripe.com/payments/managed-payments/tax-compliance, docs.stripe.com/tax/supported-countries/united-states/california-software-tax.

### Question 9: Trying it before approval

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Yes — Managed Payments testing is documented to work in a sandbox. For Checkout or payment-link integrations with managed_payments[enabled] set to true, you go to the checkout page in a sandbox, enter different billing addresses to see how tax is calculated for customers in different locations, and complete the payment with a test card such as 4242 4242 4242 4242. The resulting test transaction, subscription, invoice, and withheld tax amount all show up on the [Transactions](https://dashboard.stripe.com/test/payments) page in the Dashboard. This uses your account's own sandbox/test mode, the same one you use for other Stripe testing — Stripe's documentation doesn't describe a separate, general-purpose sandbox specific to Managed Payments.
>
> On test clocks: I don't have documentation that confirms whether a Managed Payments subscription can be attached to a test clock. The test clock documentation describes general requirements and limitations for Billing subscriptions (no existing Automations configured, can't backdate an existing customer's clock, and so on), but none of what I found addresses Managed Payments specifically one way or the other. Since this would matter for your testing plan, I'd treat it as unconfirmed rather than assume it works.

What Stripe's public pages say (read 2026-12-21): Stripe says "for new integrations, use general sandboxes instead of your test mode sandbox"; up to 5 general sandboxes, each with its own settings; the older test mode shares some settings with the live account. A sandbox can copy the live account's settings; whether Managed Payments carries over: docs don't say. Whether Managed Payments can be tried in a sandbox before approval: docs don't say. Whether a Managed Payments subscription can run on a test clock: docs don't say. Sources: docs.stripe.com/sandboxes, docs.stripe.com/sandboxes/dashboard/manage, docs.stripe.com/billing/testing/test-clocks/api-advanced-usage, docs.stripe.com/automated-testing. Stripe's reply differs from its public page here: the reply speaks of "your account's own sandbox/test mode" and says no separate general-purpose sandbox is described for Managed Payments, where the public page says to use a general sandbox for new work. Both are left as they stand. What the run showed: every test on this page was made in a general sandbox (`Shaper Assistant test`), and Managed Payments worked there.

### Question 10: Tax added on top, or inside the price

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Which setting to pick is your call to make, since it depends on your pricing strategy and how much tax revenue you're willing to absorb — but here's what Stripe's documentation says about the trade-offs and the regional conventions, confirmed on your current page:
>
> * You're right that it's locked in: once `tax_behavior` is set to exclusive or inclusive on a price (or a currency option on a multi-currency price), it can't be changed afterward.
> * Regional convention, per Stripe's documentation: tax-exclusive prices are common in the US and Canada and for B2B sales elsewhere; tax-inclusive prices are common for B2C sales in markets outside the US. Stripe's own recommended default ("Automatic") reflects this split — exclusive for USD and CAD, inclusive for every other currency — matching what customers in each market typically expect.
> * Legal angle for the EU/UK specifically: Stripe's documentation notes that in many VAT/GST countries, tax-inclusive pricing isn't just convention but a legal requirement for B2C sales, so consumers see the full price upfront.
> * What this means with one USD price serving all three buyer groups: since you're using a single USD price rather than separate currency options, you can't apply exclusive to your California buyers and inclusive to your EU/UK buyers on that same price — whatever `tax_behavior` you set applies across the board for that price. If you want different display conventions for different markets, the documented route is to set up `currency_options` per currency (or separate prices) so each market's price carries its own `tax_behavior`.
> * Trade-off on the seller side: Stripe's documentation notes that inclusive pricing adds complexity, since the tax portion then comes out of your set price and varies by region's rate, whereas exclusive pricing means you always know what you keep.
>
> Since this functions as a legal/business decision for your product and markets, I'd suggest confirming the choice with your tax advisor given the EU/UK legal requirement noted above, and the fact that your decision can't be reversed on existing prices.

What Stripe's public pages say (read 2026-12-21): a price's "tax behavior" is either exclusive (tax added on top) or inclusive, and once set it cannot be changed. If it is not set, the price is exclusive. This phase makes all eight prices exclusive, matching BILL-01's "tax added at checkout" (D-16). Undoing it would mean new prices and moving the lookup keys. Whether Stripe recommends the other way for US-dollar prices sold to EU, UK and Californian buyers: docs don't say. Source: docs.stripe.com/tax/products-prices-tax-codes-tax-behavior. Stripe's reply differs from its public page here: the public page as read says a price with no setting is exclusive, where the reply says Stripe's default ("Automatic") is exclusive for US and Canadian dollars and inclusive for every other currency. For this catalogue's US-dollar prices the two come to the same thing. Both are left as they stand.

### Question 11: Our own reference on a checkout, and reusing a customer

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Based on what Stripe documents for Managed Payments Checkout Sessions, here's where things stand:
>
> * Reusing an existing customer: Yes. Checkout supports passing an existing `customer` (or `customer_account` for Accounts v2) ID when creating the Checkout Session, and Managed Payments explicitly builds on this — if you provide an existing customer, "that object is updated with any changes to the customer's name or billing address" when the Managed Payments checkout runs. So your Checkout Session's PaymentIntent and Subscription get tied to the same customer record you already created.
> * metadata and client_reference_id: Managed Payments documents a specific list of parameters it removes or disables (things like `payment_method_configuration`, `payment_method_types`, `customer_update[name]`/`[address]`, shipping fields, Connect-related subscription fields, and `custom_text[submit][message]`). Neither `metadata` nor `client_reference_id` appears on that removed-parameters list, so they aren't called out as unsupported.
>
> I don't have a passage that explicitly confirms `client_reference_id` and `metadata` by name as working under `managed_payments[enabled]`, only that Stripe's list of what Managed Payments removes doesn't include them. If you want to be certain before relying on it in production, I'd test it directly in your sandbox: create a Managed Payments Checkout Session with `customer`, `client_reference_id`, and `metadata` (or `payment_intent_data.metadata` / `subscription_data.metadata`) set, complete a test payment, and check the resulting session, PaymentIntent, and Subscription on the [Transactions](https://dashboard.stripe.com/test/payments) page to confirm your reference carried through.

What Stripe's public pages say (read 2026-12-21): the list of things a Managed Payments subscription checkout refuses (section 10) does not name `client_reference_id`, `metadata`, `subscription_data.metadata`, `customer_email` or `customer`, so they are probably allowed; no page confirms it. This phase tries them in the sandbox (research assumption A10). Source: docs.stripe.com/payments/managed-payments/update-checkout.

### Question 12: Discount codes, and whether a discount survives a change of plan

Added by the founder when sending (2026-12-21), for the to-do `.planning/todos/pending/2026-12-21-free-accounts-and-discount-codes.md`.

Stripe's reply (support chat, 2026-12-21, one question at a time, pasted by the founder whole):

> Here's what's documented, and where the documentation stops short:
>
> Coupons and promotion codes in Checkout and on existing subscriptions: Managed Payments publishes a specific list of Checkout and Payment Link parameters it disables because Stripe controls them as merchant of record — things like payment_method_types, customer_update[name/address], shipping fields, and Connect-related fields. Discounts, allow_promotion_codes, and coupon fields don't appear on either list (for Checkout Sessions or Payment Links), so nothing in Stripe's documentation calls them out as unsupported. Similarly, for subscriptions already created through Managed Payments, the only API restriction Stripe documents is that you can't update subscription.default_payment_method directly — your customer has to do that themselves through the order-management tools or the Customer Portal. Nothing is documented restricting discounts on those subscriptions. That said, I don't have a passage that explicitly confirms coupons/promotion codes work with Managed Payments by name, only their absence from the disabled-parameters lists, so I'd treat this as unconfirmed rather than certain — worth testing directly in your sandbox before relying on it.
>
> Customer Portal with Managed Payments: this is supported. Managed Payments' own documentation says you can offer subscription management from your own site "using the Customer Portal or your own solution," alongside the order-management tools. To let customers apply a promotion code when they change plan or quantity in the portal, you need to turn on Use promotion codes in your portal configuration — it's off by default.
>
> Whether an existing discount survives a plan switch in the portal: Stripe's documentation doesn't say one way or the other. It does note that the portal uses the Subscriptions API for changes that take effect immediately and Subscription Schedules for changes that take effect at the end of the billing period, but it doesn't state whether existing discounts are kept or dropped during either path. I don't want to guess on this one — I'd recommend testing it directly: apply a coupon to a sandbox subscription, open that customer's portal session, switch their plan, and check whether the discounts array on the resulting subscription still shows it.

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

Still unknown (docs don't say; asked in question 2): whether the 0.7% is charged on the tax as well; which of the fees come back on a refund (Stripe says processing fees from the original payment are not returned, and says nothing about the other two); and whether Managed Payments passes the tax through (one of its own worked examples shows no tax held back, while other text says Stripe pays the tax on). Stripe's reply of 2026-12-21 (section 2, question 2) settles two of the three as far as it goes: it says none of its fees come back when a customer is refunded, and that the tax is collected and paid on by Stripe and is never the seller's to keep. Whether the 0.7% is charged on the tax it could not confirm (section 11).

A lost dispute costs $15 on top.

Plain conclusion: the founders' $3 monthly price loses 17% to fees, because the fixed 30 cents is a large part of $3. The yearly prices lose 7 to 8%.

If Stripe says no, the no routes add Stripe Tax at 0.5% per sale (stripe.com/pricing, read 2026-12-21), and Managed Payments' 3.5% disappears.

## 4. If Stripe says yes

(D-06.) Sell to every country Managed Payments allows (section 2, question 3).

2026-12-21: Stripe's answer to question 1 points this way. It says the business is eligible, that Managed Payments has been generally available since 2026-04-22, and that the account already reads "Ready to use". Nothing is chosen by writing that down: section 5 stays as written, and which no route to take would still be the founder's decision if Stripe ever withdrew (D-07).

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
- A founders' price is its own price on the same product, so half price survives any change of plan. A coupon would be dropped on a plan change (D-08); Stripe's reply 12 could not confirm that either way, and it was not tried. What was tried and seen on 2026-12-21 is that a founders' price lasts through a change of tier and of billing period (section 8).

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

The names-only listing (2026-12-21, plan 24-04). Each of Vercel's three environments was listed with `npx --no-install vercel env ls <environment>`, cut down to name, type and environment before anything was shown. Each listing showed its header row and the known name `DATABASE_URL`, so none of the three was an empty answer.

| Name | Type | Environment |
|------|------|-------------|
| `STRIPE_SECRET_KEY` | Secret | Development |

- Preview: no Stripe name.
- Production: no Stripe name.

Vercel lists the key's type as Secret, not the plain Config type the steps above expected. It changes nothing here. The key reaches the scripts through `npx --no-install vercel env run --` (the catalogue script printed `key: sk_test (test mode)` on every run), and that is the only way an agent uses it. The blank-on-pull trap of 2026-12-14 (D-18) does not apply, because nobody runs `vercel env pull` for this key. The founder does not need to save it again.

## 8. Test results

The catalogue has been made and checked in the sandbox (the first heading below), the four test checkouts have been paid and read back (the next two), and a founding shaper's plan has been changed three times in the portal and read back (the last).

### The catalogue in the sandbox

Run on 2026-12-21 (plan 24-04) in the sandbox `Shaper Assistant test`. Every run printed the key's class as `key: sk_test (test mode)`; nothing else about the key is recorded.

The sandbox now holds the two products (`shaper_low` and `shaper_high`), the eight prices of section 6 and the two portal setups (marked `shaper_catalogue: normal` and `shaper_catalogue: founders`), all made by the script and none by hand. Every object read back has livemode false.

The runs, in the order they happened, all on 2026-12-21:

| # | Run | Exit | What it printed last |
|---|-----|------|----------------------|
| 1 | The check (`--check`) on the empty sandbox | 1, as expected | `products: 0 of 2 as expected`, `prices: 0 of 8 as expected`, `portal setups: 0 of 2 as expected`, then two `missing: product` lines, eight `missing: price` lines, and for each portal setup a line ending `can't be planned: no price was found for` its four prices |
| 2 | The making run | 1 (0 was expected) | Two `made product` lines, eight `made price` lines, `made portal setup normal`, `made portal setup founders`; then `products: 2 of 2 as expected`, `prices: 8 of 8 as expected`, `portal setups: 0 of 2 as expected`, `differs: portal setup normal (bpc_1UpHVjGzfZJVvc42O6fBUdc9): the prices listed for shaper_low, the prices listed for shaper_high` and the same line for `founders (bpc_1UpHVjGzfZJVvc42WERLqa8b)` |
| 3 | The check again, to see whether run 2's complaint was a passing one | 1 | The same three count lines and the same two `differs:` lines as run 2 |
| | The fix to the script's read-back, commit `b66424fe` (below) | | |
| 4 | The check, with the fix | 0 | `catalogue as expected: 2 products, 8 prices, 2 portal setups; livemode false on every object` |
| 5 | The making run a second time | 0 | `nothing to change`, then `products: 2 of 2 as expected`, `prices: 8 of 8 as expected`, `portal setups: 2 of 2 as expected`, `catalogue as expected: 2 products, 8 prices, 2 portal setups; livemode false on every object` |

What runs 2 and 3 showed: nothing was wrong in Stripe. Both portal setups had been made with the right prices. Stripe leaves a portal setup's list of prices out of its answer unless it is asked for by name, and the script read the missing list as an empty one, so it reported every price as different. The fix (commit `b66424fe`, with tests) asks Stripe for that list by name. If Stripe ever leaves the list out again, the script now says so in one plain line and plans no repair, rather than sending a repair to a setup that may be right. Stripe refused nothing the script sent, and nothing in the sandbox was made or changed after run 2: run 5 changed nothing (D-13).

### Test checkouts

Path used: Managed Payments

How the path was decided (2026-12-21, plan 24-05): by Stripe's own answer to a real request, not by a guess. The test tool asked the sandbox for a checkout with Managed Payments switched on for each of the four cases, and Stripe made all four (every `open` command ended with exit 0, and Stripe refused nothing). The sandbox's Managed Payments page had read "Ready to use" the same day (case (a), under "Where things stand"), and Stripe's reply to question 9 says the same; both agree with this result, but neither decided it. The Stripe Tax stand-in of D-21 was not used.

Four test checkouts, A to D. "Path" says whether Managed Payments or the Stripe Tax stand-in was used (D-21).

| Case | Price | Path | Session id | Paid | Country | Subtotal | Tax | Tax as a share | Bank's extra check | Notes |
|------|-------|------|------------|------|---------|----------|-----|----------------|--------------------|-------|
| A `ca` | Low tier monthly $6.00 | Managed Payments | `cs_test_a0PNPNHLXZ4fUWRkEAUHLvaAB3YdSHabIXou0YiFcee6Bj61tEffYAxG4P` | yes | US | 6.00 usd | 0.00 usd | 0.00% | Stripe: not readable here (the charge carries no result; card 4242 asks for no check). The founder: did not report one | Stripe reports managed payments: true. Total 6.00 usd. Customer `cus_VqzjSE8IpkxGys` |
| B `uk` | Low tier yearly $48.00 | Managed Payments | `cs_test_a0H6UJt5OUF690jPJUtQ1Zb04MJcebaNSISHXvDN0eTXUqpwaf5Sl8Zfx7` | yes | GB | 48.00 usd | 9.60 usd | 20.00% | Stripe: `authenticated`. The founder: appeared, and he pressed COMPLETE | Stripe reports managed payments: true. Total 57.60 usd. Customer `cus_Vqzo0OX2l6sULp`. He ticked "I'm purchasing as a business" (below) |
| C `eu` | High tier monthly $15.00 | Managed Payments | `cs_test_a0OsLojdTZWYLtiXUCep4tDt4fifJ5H5q0TfzOVN9Y3HHYlrKxwEnq0PZc` | yes | DE | 15.00 usd | 2.85 usd | 19.00% | Stripe: `authenticated`. The founder: "worked as expected" (this card always asks), recorded as appeared and completed on his report | Stripe reports managed payments: true. Total 17.85 usd. Customer `cus_VqzrFvY1rpSuTb` |
| D `founders` | Founders' Low tier monthly $3.00 | Managed Payments | `cs_test_a0vTRIZa1nZGlVl2ne25F0FdiWuQhcG6Gb6NMMOV1gzSWCsJdo11v8Z0Uq` | yes | US | 3.00 usd | 0.00 usd | 0.00% | Stripe: not readable here (the charge carries no result; card 4242 asks for no check). The founder: did not report one | Stripe reports managed payments: true. Total 3.00 usd. Customer `cus_Vqzdc0LCjl153C`, the one made beforehand |

Every figure in the table is what Stripe's API reported when each checkout was read back on 2026-12-21, after the founder paid all four that evening (5:20 to 5:30 PM Pacific) with Stripe's test cards. Each of the four `read` commands ended with exit 0. Every checkout read `checkout complete, payment paid`, and all the data was test data: the tool stops on anything Stripe marks as live, and it did not stop. The payment links themselves were never kept on this page: they went to the founder alone. Case D's checkout was made for a test customer created beforehand (a made-up founding shaper at an example.com address); cases A, B and C carried only an example.com email, and Stripe made their customers when they paid.

The plan each customer is now on, read back from Stripe by lookup key:

| Case | Customer | Subscription | Price bought and plan now | Plan's portal setup |
|------|----------|--------------|---------------------------|---------------------|
| A | `cus_VqzjSE8IpkxGys` | `sub_1UpHkOGzfZJVvc42e3J7xlAC` | `low_month`, active | normal |
| B | `cus_Vqzo0OX2l6sULp` | `sub_1UpHp9GzfZJVvc42r7hsKGB2` | `low_year`, active | normal |
| C | `cus_VqzrFvY1rpSuTb` | `sub_1UpHsOGzfZJVvc42sHdZtSbC` | `high_month`, active | normal |
| D | `cus_Vqzdc0LCjl153C` | `sub_1UpHujGzfZJVvc42O8YRPEKL` | `founders_low_month`, active | founders |

Case D is the founding shaper's "start paying now" (D-11): a plain new checkout at `founders_low_month`, with no trial (D-10), and the plan read back is on `founders_low_month` at $3.00. The portal test under "Changing plan in the portal" uses case A's and case D's customers.

The tax, beside what was expected:

- **United Kingdom:** 20.00% read back from Stripe (9.60 on 48.00), beside the 20% GOV.UK states. It matches. The founder's screen said the same: Subtotal $48.00, "VAT (20%)" $9.60, "Total due today" $57.60.
- **Germany:** 19.00% read back from Stripe (2.85 on 15.00), beside the 19% expected. It matches. The founder's screen: Subtotal $15.00, "VAT (19%)" $2.85, "Total due today" $17.85.
- **Tax was added on top of the price in every case (D-16):** the total is the subtotal plus the tax, and the subtotal is the catalogue's price. The read-back does not print the tax code a checkout used; both products carry `txcd_10103000` (D-20), which the catalogue check compared and passed the same day.
- **California (cases A and D):** $0.00, read back as 0.00%. See "California, twice" below: this is not proof of the 2027 tax.

The currency: every checkout was charged in US dollars, and Stripe reported no other currency shown to the buyer. The founder saw only dollar signs on all four, the UK and German ones included: "$57.60 per year" and "$4.80 / month billed annually" on B, "$17.85 per month" on C. The checklist had said pounds or euros might be shown. They were not, in this run. Stripe's reply to question 2 says Adaptive Pricing is always on with Managed Payments; a likely reason dollars were shown is that the founder's browser was in the United States while only the billing address was abroad, but that is a guess and is not confirmed (section 11).

The bank's extra check: Stripe reports `authenticated` on the UK and the German payment, and the check can be read from the charge under Managed Payments. The test bank's page on B was headed "3D Secure 2 Test Page" and read "This is a test 3D Secure 2 authentication for a transaction with LINK.COM* SHAPER ASSIS." That is also the first sighting of the name a buyer's bank shows (D-02, section 4).

What the checkout page asked for, which differs from the founder's checklist: for the UK buyer only the country and the postcode (United Kingdom, SW1A 2AA), no street; for the German buyer only the country, no postcode or street. The headline price on the page was the total with tax ("$57.60 per year"), with the subtotal and the VAT on their own lines beneath.

A departure on B, recorded as it happened: the checkout has a tick box "I'm purchasing as a business", off by default. The founder ticked it on B and left the business name and the GB VAT number blank. The 20% VAT was still charged, on his screen and in Stripe's read-back. The `read` command does not show a tax-exempt status, a tax id or a business name, so what Stripe recorded for the tick is not read here. On C the box was left unticked.

### California, twice

California does not tax this software until 2027-01-01, so $0.00 is the right answer today. A first run now proves only that the wiring works. The run is repeated on or after 2027-01-01 and the real rate recorded (D-17). Until then, the California half of SC2 stays open. The repeat is a dated to-do: `.planning/todos/pending/2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md`.

First run, 2026-12-21, on the Managed Payments path: case A (a San Francisco buyer, Low tier monthly, session `cs_test_a0PNPNHLXZ4fUWRkEAUHLvaAB3YdSHabIXou0YiFcee6Bj61tEffYAxG4P`) was charged 6.00 usd with tax of 0.00 usd, a share of 0.00%. A second reading the same day: case D (the founding shaper at the same San Francisco address, session `cs_test_a0vTRIZa1nZGlVl2ne25F0FdiWuQhcG6Gb6NMMOV1gzSWCsJdo11v8Z0Uq`) was charged 3.00 usd with tax of 0.00 usd, a share of 0.00%. The founder saw tax of $0.00 on both. This is the right answer today and proves only that the wiring works: California taxes this software from 2027-01-01.

Second run: not done yet. It is the dated to-do named above, for on or after 2027-01-01, and it runs with no `--path`, since this first run was on Managed Payments.

### Changing plan in the portal

The path these plans were bought on: Managed Payments (both checkouts of 2026-12-21, cases A and D above). So Link's own page applies as well as the portal, and the founder tried both.

Where each plan stood before anything was touched, read back from Stripe on 2026-12-21 with the `subscription` command (each exit 0), before any portal link was made:

Before (case D): the founding shaper `cus_Vqzdc0LCjl153C`, plan `sub_1UpHujGzfZJVvc42O8YRPEKL`, active, on `founders_low_month` (300 cents per month); portal setup: founders; cancels at the period's end: no; managed payments: true; scheduled changes: none; pending update: no; every price is a founders' price: yes.

Before (case A): the normal buyer `cus_VqzjSE8IpkxGys`, plan `sub_1UpHkOGzfZJVvc42e3J7xlAC`, active, on `low_month` (600 cents per month); portal setup: normal; cancels at the period's end: no; managed payments: true; scheduled changes: none; pending update: no; every price is a founders' price: no.

Four portal links were then made on 2026-12-21 (5:37 PM Pacific), each `portal` command ending with exit 0, and the same four were made again at 5:46 PM when the founder asked for a fresh set; the second set is the one he used. Stripe refused none of them: it makes a portal link for a Managed Payments plan, and it makes one with a setup that is not the plan's own. The fallback link that opens straight on one change was not needed, then or later. The links themselves are not kept here: each is a short-lived key to one test customer's account, and they went to the founder alone.

| Link | Who | Setup it was opened with | Is that the plan's own setup? |
|------|-----|--------------------------|-------------------------------|
| 1 | the founding shaper (case D) | normal (`bpc_1UpHVjGzfZJVvc42O6fBUdc9`) | no, on purpose (D-19) |
| 2 | the founding shaper (case D) | founders (`bpc_1UpHVjGzfZJVvc42WERLqa8b`) | yes, the one the rule picks |
| 3 | the normal buyer (case A) | normal (`bpc_1UpHVjGzfZJVvc42O6fBUdc9`) | yes, the one the rule picks |
| 4 | the normal buyer (case A) | founders (`bpc_1UpHVjGzfZJVvc42WERLqa8b`) | no, on purpose (D-19) |

Nothing in the sandbox was changed by making them.

#### What each link listed

The founder opened all four on 2026-12-21, from 5:46 PM Pacific on. What follows is from his notes and his screenshots, as the orchestrator copied them out. No agent opened a link.

- **Link 1, the founding shaper with the normal setup (the wrong one, on purpose).** The page was headed "Update your plan". The Low tier card was marked "Current plan" and showed "$3.00 / month", with three choices on it: Monthly, Monthly, Annual. The High tier card showed "$15.00 / month", with Monthly and Annual. Pressing them: the second Monthly on Low tier showed $6, Annual on Low tier $48, Annual on High tier $120. His note: "link 1: Monthly $6, Annual $48, High Annual $120", and "not sure why theres 2 monthly tabs on the low tier". He changed nothing.
- **Link 2, the founding shaper with the founders' setup (the one the rule picks).** His note: "3, 7.50, 24, 60". Those four prices and no others: none of $6, $48, $15 or $120. He then made the three changes below.
- **Link 3, the normal buyer with the normal setup (the one the rule picks).** His note: "yes, 6/48, 15/120". Those four prices and no others. He changed nothing.
- **Link 4, the normal buyer with the founders' setup (the wrong one, on purpose).** The Low tier card was the current plan at "$6.00 / month", again with Monthly, Monthly, Annual; the High tier card showed "$7.50 / month", with Monthly and Annual. His note: "link 4 = 6/6/24, 7.50/60". So he read the second Monthly on Low tier as $6, where $3 was expected from what link 1 did; it is written here as he read it, and which of the two it really showed is not settled. He changed nothing.

So the extra "Monthly" on links 1 and 4 is the answer to what Stripe's reply 6 could not say: when the price a plan is on is not in the setup's list, the portal shows that price as the current plan and lists the setup's own prices beside it, so the tier the plan is on gets one choice more than usual.

#### The three changes on link 2

Each was made by the founder in the portal, one after another. What the page said, from his screenshots:

| # | The change | What the confirm screen said | Did Stripe let it happen? |
|---|------------|------------------------------|---------------------------|
| 1 | To the High tier monthly, $7.50 | "Confirm your update": High tier, "Updates when you confirm", "$7.50 / month". Recurring amount "Starting Jan 21, 2027", "Estimated monthly total $8.15". No "Amount due today" section. Button: "Confirm" | Yes, at once (5:52 PM). The plan page then read "High tier", "$13.03 due Jan 21, 2027" |
| 2 | To the High tier yearly, $60.00 | "Confirm your update": High tier, "$60.00 / year". Recurring "Starting Dec 21, 2027", "Estimated yearly total $65.18". "Amount due today": "Amount due $127.09". Button: "Confirm and pay" | Yes, at once (5:53 PM) |
| 3 | Down to the Low tier yearly, $24.00 | "Confirm your update": Low tier, "$24.00 / year". Recurring "Starting Dec 21, 2027", "Estimated yearly total $26.07". "Amount due today": "Amount due $48.88". Button: "Confirm and pay" | Yes, as a change waiting for the end of the period (5:53 PM). The plan page then read "High tier", "Updates to Low tier on Dec 21, 2027", "$87.98 due Dec 21, 2027" |

The bill the plan page showed as coming after change 1 ("Upcoming payment"): Proration for Low tier, Dec 21, 2026 to Jan 21, 2027, −$3.00; Proration for High tier, the same dates, $7.50; High tier, Jan 21 to Feb 21, 2027, 1 × $7.50, $7.50; Subtotal $12.00; "Sales Tax (8.625%)" $1.03; Total $13.03. The card on file read Visa ending 4242.

The bill it showed as coming after change 3: Proration for High tier, Dec 21, 2026 to Jan 21, 2027, −$7.50; Proration for High tier, Dec 21, 2026 to Dec 21, 2027, $60.00; Proration for Low tier, Dec 21, 2026 to Jan 21, 2027, −$3.00; Proration for High tier, Dec 21, 2026 to Jan 21, 2027, $7.50; Low tier, Dec 21, 2027 to Dec 21, 2028, 1 × $24.00; Subtotal $81.00; "Sales Tax (8.625%)" $6.98; Total $87.98.

So a change that takes effect at the end of the period is honoured under Managed Payments: this was not known before the run (Stripe's public pages do not say), and the third change shows it.

#### Stripe's own record, read back

After: read from Stripe on 2026-12-21 at 6:00 PM Pacific with the `subscription` command, each exit 0, as printed:

```
customer: cus_Vqzdc0LCjl153C
subscription sub_1UpHujGzfZJVvc42O8YRPEKL: active
  price: founders_high_year, 6000 cents per year
  portal setup: founders
  cancels at the period's end: no
  managed payments: true
  scheduled change: to founders_low_year on Dec 21, 2027, 5:30 PM (2027-12-22 01:30 UTC)
  pending update: no
  every price is a founders' price: yes
```

```
customer: cus_VqzjSE8IpkxGys
subscription sub_1UpHkOGzfZJVvc42e3J7xlAC: active
  price: low_month, 600 cents per month
  portal setup: normal
  cancels at the period's end: no
  managed payments: true
  scheduled changes: none
  pending update: no
  every price is a founders' price: no
```

That is what was expected if every move was allowed: the founding shaper on `founders_high_year` now, with a move to `founders_low_year` waiting, and every price a founders' price; the normal buyer exactly where they started.

The events Stripe sent for the founding shaper's plan after the checkout, from the `events` command (exit 0; the last 120 minutes, which also listed again the twelve checkout events of section 10), oldest first, times Pacific:

| When | Event | What moved |
|------|-------|------------|
| 5:52 PM | `customer.subscription.updated` | the plan moved from `founders_low_month` to `founders_high_month` |
| 5:53 PM | `customer.subscription.updated` | the plan moved from `founders_high_month` to `founders_high_year` |
| 5:53 PM | `subscription_schedule.created` | `sub_sched_1UpIGeGzfZJVvc42vu0N15eg` |
| 5:53 PM | `customer.subscription.updated` | no price moved (the waiting change being attached to the plan) |
| 5:53 PM | `subscription_schedule.updated` | `sub_sched_1UpIGeGzfZJVvc42vu0N15eg` |

The lookup keys the plan moved from, in order: `founders_low_month`, then `founders_high_month`. It is on `founders_high_year` and is scheduled for `founders_low_year`. No normal key appears anywhere. No event was sent for the normal buyer's plan, and no `invoice.paid` was sent after the four checkouts.

What Link's own page offers: could not be reached. At link.com the founder tried to sign in as founding-shaper@example.com, and Link did not find that email: it only offered to sign up ("doesn't find that email just want to sign up"). He had not ticked "Save my information for faster checkout" on any of the test checkouts, so no Link account exists for the test buyer. What a buyer who does have a Link account can change there, and which prices Link offers them, was therefore not seen (D-19), and Stripe's reply 6 says its pages do not describe it. It is an open item (section 11).

What this proves:

1. **A founding shaper, opened with the founders' setup, was shown no normal price: proven.** Link 2 listed $3.00, $7.50, $24.00 and $60.00 and nothing else.
2. **Every price the founding shaper's plan was on, or is scheduled for, is a founders' price: proven.** Stripe's read-back says `every price is a founders' price: yes`, and the events show `founders_low_month`, `founders_high_month`, `founders_high_year` and, waiting, `founders_low_year`. Half price lasted through a change of tier and a change of billing period.
3. **A normal buyer, opened with the normal setup, was shown no founders' price: proven.** Link 3 listed $6.00, $48.00, $15.00 and $120.00 and nothing else.
4. **What the portal does when the plan's price is outside the setup: it shows the plan's own price as the current plan and offers the setup's prices beside it.** For the founding shaper opened with the normal setup (link 1) that meant being offered $6, $48, $15 and $120. For the normal buyer opened with the founders' setup (link 4) it meant being offered $24, $7.50 and $60 (and a second monthly price on the Low tier that he read as $6). Would opening the wrong setup by mistake have let the wrong price be reached? It would have put the wrong prices in front of the buyer, in both directions. Whether Stripe would then have completed such a move was not tried, since both links were look-only, so treat it as yes. Stripe's portal does not stop it.

So the portal itself is no guard. The rule stands, and it is the only guard: the server picks the setup with `portalSetForLookupKey`, from the price the plan is on, and never from anything the browser sends. "Nobody else can reach a founders' price" (D-09) is true only because of that rule and the one beside it that picks the price at checkout.

#### What was charged for the three changes

Read from Stripe on 2026-12-21 at about 6:01 PM Pacific and again at 6:08 PM, with the same answer both times: the founding shaper's bills, the items waiting for a bill, the card charges and the schedule. Read only; nothing was changed. The test tool's own commands do not list bills, so this one reading was made with a small throwaway listing run the same way as the tool (test key only, nothing written); it is not kept in the code.

**What the card was charged, in total: $3.00, once, at the checkout at 5:30 PM.** Stripe holds one bill for this customer (`in_1UpHuhGzfZJVvc42OzrHZbnz`, paid, $3.00, tax $0.00) and one charge (`ch_3UpHuhGzfZJVvc420yVIPxqz`, $3.00, nothing refunded). The customer's balance is $0.00.

| Change | What the screen said was due that day | What Stripe charged that day | What Stripe set aside for the next bill |
|--------|----------------------------------------|------------------------------|------------------------------------------|
| 1, to High monthly | nothing ("Confirm") | nothing | "Remaining time on High tier" +$7.50 and "Unused time on Low tier" −$3.00: $4.50 |
| 2, to High yearly | "Amount due $127.09" ("Confirm and pay") | nothing: no bill and no charge was made | "Remaining time on High tier" +$60.00 (to Dec 21, 2027) and "Unused time on High tier" −$7.50: $52.50 |
| 3, down to Low yearly | "Amount due $48.88" ("Confirm and pay") | nothing: no bill and no charge was made | nothing; the move waits in the schedule for Dec 21, 2027 |

So neither $127.09 nor $48.88 was charged. Nothing has been charged since the checkout.

The four items set aside add up to $57.00 before tax. The plan's period is now Dec 21, 2026 to Dec 21, 2027 (5:30 PM Pacific on both days), the day it bills on did not move, and the schedule has two parts: `founders_high_year` until Dec 21, 2027, then `founders_low_year`.

**Does the founding shaper pay twice for the same year? Not in what Stripe has recorded.** The $60.00 "Proration for High tier, Dec 21, 2026 to Dec 21, 2027" is this year's High tier, and it is the only charge for this year: with the other three items it comes to $57.00, which with the $3.00 already paid makes $60.00, the founders' yearly price. The separate $24.00 on the same coming bill is the year after, on the Low tier. That is the $81.00 before tax, $87.98 with it, that his screen showed as due on Dec 21, 2027.

**What is wrong is when, and what the buyer was told:**

- **The money comes a year late.** The founding shaper has the High tier for a year and has paid $3.00. The other $57.00 is not billed until Dec 21, 2027, with the following year's price. What becomes of those waiting items if the buyer cancels before then was not tried.
- **Two screens promised a payment that was not taken.** "Amount due today" with a "Confirm and pay" button, twice, and no charge either time.
- **The figures on those two screens look like the year counted twice.** $127.09 is $117.00 plus 8.625%, and $117.00 is the $57.00 above plus one more $60.00. $48.88 is $45.00 plus 8.625%, and $45.00 is $57.00, less $60.00, plus $24.00, plus one more $24.00. That is this page's own arithmetic, which fits to the cent; Stripe's screens did not break the amounts down. Had Stripe charged what change 2's screen said, the founding shaper would have paid $120.00 before tax for a $60.00 year.

How the portal setups are told to charge a change (`lib/billing/portal-configs.ts`, the same for both setups, and the catalogue check passed again today): `proration_behavior` is `create_prorations`, which is "charge or credit for the part of the period that is left"; and a move to a cheaper price or from yearly to monthly (`decreasing_item_amount`, `shortening_interval`) waits for the end of the period. Stripe did work out those credits and charges; it put them on the next bill and did not bill them on the day. Why it did not bill a move from monthly to yearly on the day, as its screen said it would, is not known: nothing was changed to find out. It is an open item for Phases 29 and 30 (section 11), not fixed here.

#### A first sight of California's tax

Every figure on the founder's portal screens fits San Francisco sales tax of 8.625% added on top: the two coming bills say so in words ("Sales Tax (8.625%)", $1.03 on $12.00 due Jan 21, 2027, and $6.98 on $81.00 due Dec 21, 2027), and the estimates fit it too ($8.15 on $7.50, $65.18 on $60.00, $26.07 on $24.00). The founding shaper's address is the San Francisco one of case D, whose checkout the same evening was charged $0.00 tax.

This is an early sign that Stripe will add California's tax to bills dated after 2027-01-01, and no more than that. No bill carrying tax has been made: these are Stripe's estimates on a screen. The two "Amount due today" figures also fit 8.625%, on a day when a real checkout was charged none, so the estimates are not a safe guide to what is charged on a given day. The January to-do stands unchanged: a real California checkout on or after 2027-01-01, with the rate read back from Stripe and checked against California's own table (D-17).

## 9. The founding shapers' recipe

What is already decided, as steps Phase 30 can follow:

1. Half price is four prices of its own, `founders_low_month`, `founders_low_year`, `founders_high_month` and `founders_high_year`, on the same two products as the normal prices (D-08).
2. The three free months are granted by the app, not by Stripe: no trial, no card. Stripe first hears of a founding shaper on the day they pay (D-10).
3. "Start paying now" is therefore a plain new checkout at a founders' lookup key, on whatever day the founding shaper chooses, and it ends the free months in the app's own record (D-11).
4. Because Stripe is told nothing until then, the recipe is the same whether the free months start on go-live day or on each founding shaper's first visit (D-12).
5. The server alone decides which price a person is offered, from a tier and a billing period, never from anything the browser sends.
6. There are two portal setups, one listing the normal prices and one listing the founders' prices; the server picks by the price the plan is on (D-19).
7. A founding shaper who cancels and comes back within their 30 days gets a new checkout at the founders' lookup key. Nothing in Stripe is "resumed".

What the test run showed, one line for each step above (the run is section 8's "Test checkouts" and "Changing plan in the portal"; the proof for D-09 is under "What this proves:" there):

1. The four founders' prices are prices of their own: the founding shaper's portal listed exactly $3.00, $7.50, $24.00 and $60.00, and the plan moved across three of them, seen in the sandbox on 2026-12-21.
2. Stripe was told nothing about the founding shaper before the day of paying, and the checkout that day carried no trial. The three free months themselves, not seen: they live in the app's own record, which Phases 25 and 30 build.
3. "Start paying now" was a plain new checkout at `founders_low_month`, paid at $3.00, and the plan read back on that price, seen in the sandbox on 2026-12-21.
4. Nothing in Stripe depends on when the free months start, which follows from steps 2 and 3, not seen: there is nothing in Stripe to look at.
5. The price a person is offered is picked by the server's rule from a tier and a billing period, not seen: that is the app's own rule, proven by its unit tests (`lib/billing/founders-guard.test.ts`), not by a Stripe run. What the run added is why it matters: Stripe will sell any price to anyone sent to it.
6. Two portal setups, the server picking by the price the plan is on: each buyer opened with their own setup saw only their own four prices, and each opened with the other setup on purpose was offered the other set's prices, seen in the sandbox on 2026-12-21.
7. A founding shaper who cancels and comes back, not seen: no plan was cancelled in this phase.

**The rule Phases 29 and 30 call.** Two functions in `lib/billing/founders-guard.ts`, both tested, neither wired to a page yet:

- `offeredLookupKey` answers "which price is this person offered" from three things the server already knows: the account's founders' offer, a tier and a billing period. It refuses a price id, a lookup key or anything else in their place.
  - `none`: not a founding shaper, or one whose founders' price has lapsed. Always a normal price.
  - `low-only`: a founding shaper after the first 60 days. The founders' price for the Low tier, the normal price for the High tier.
  - `low-and-high`: a founding shaper inside the first 60 days. The founders' price for either tier.
- `portalSetForLookupKey` answers "which portal setup does this plan open" from the lookup key of the price the plan is on: the founders' setup for a founders' price, the normal setup for a normal one, and nothing for a key that is not one of the eight.

Working out which of the three offers an account has, from its dates and its record, is not built: that is Phase 25 and Phase 30.

**Why the rule is the whole guard.** The run showed the portal does not protect either set of prices by itself: opened with the wrong setup, it offers the wrong prices (section 8, links 1 and 4). So a portal link is always made by the server, with the setup `portalSetForLookupKey` names for the plan as Stripe holds it at that moment, and never with a setup named by the browser or remembered from an earlier day.

**A change waiting for the end of the period.** The third change (down to the Low tier yearly) became a waiting change, and the plan page said "Updates to Low tier on Dec 21, 2027". Stripe's public page says a plan with a waiting change cannot be changed again in the portal until it happens (docs.stripe.com/customer-management, read 2026-12-21). The run did not try a fourth change, so that is not confirmed here: Phase 30 should expect it and try it.

**The fallback if the portal cannot make a move.** Two are ready: a link that opens straight on confirming one change (`portal <customer id> founders --to <lookup key>` in the test tool, Stripe's `subscription_update_confirm`), where the server names the price; or a change made by the server itself (Stripe's `subscriptions.update` on the plan's one item). This run needed neither: the portal's own page made all three moves.

**How a change is charged is not settled.** The moves themselves were right, but nothing was charged on the day of any of them, and two screens said an amount was due that day (section 8, "What was charged for the three changes"). Until that is understood, the recipe above is proven for which price a plan lands on, and not for when the money for a move up is collected.

**Not tried in this phase:** a discount code on a founders' plan (Stripe's reply 12 could not say whether a discount lasts through a change of plan; it sits on the to-do `.planning/todos/pending/2026-12-21-free-accounts-and-discount-codes.md`); a cancellation; a failed card; and Link's own page (no Link account existed for the test buyer).

### What Phase 30 must still decide

- **When the three free months start:** go-live day for everyone, or each founding shaper's first visit after it (D-12). The recipe works with either.
- **The "start paying now" button and the reminder emails** about the free months ending (D-11; Phases 29 to 31 build them).
- **The 60-day window.** FOUND-03 gives a founding shaper 60 days to take the High tier at half price. But the founders' setup lists the founders' High prices for as long as a plan is on a founders' price, so after day 60 a founding shaper on the Low tier could still move up to them in the portal. Phase 30 chooses between a third setup listing only the founders' Low prices and letting that move stand.
- **How a move up is charged, with Phase 29.** Whether the portal setups should bill a change on the day (Stripe's `always_invoice`) in place of `create_prorations`, tried again in the sandbox until the amount the screen shows, the amount charged and the day it is charged all agree.
- **Link's own page.** Whether a founding shaper with a Link account is offered a normal price there, once a test buyer with a Link account exists.

## 10. For Phase 29

Managed Payments does not allow our own words beside the Subscribe button (`custom_text[submit][message]` is refused), which BILL-08 assumes. Stripe's reply to question 7 arrived on 2026-12-21 (section 2) and could not say whether its standard checkout terms cover the EU and UK immediate-access consent, or how renewal terms are shown to US buyers. The test checkouts then showed no such consent at all (below). So Phase 29 must not assume that consent is collected at checkout, by the app or by Stripe (D-22).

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

What the sandbox did with our own optional parameters on a Managed Payments checkout (2026-12-21, plan 24-05, the four checkouts of section 8). Stripe's reply to question 11 could not confirm these by name; this is what Stripe's API did when asked:

Accepted by the sandbox: `client_reference_id`, `metadata`, `subscription_data.metadata` and `customer_email` on cases A, B and C; `client_reference_id`, `metadata`, `subscription_data.metadata` and `customer` on case D. All five were accepted. A checkout carries either an email or a customer, never both, so case D is the one that tried `customer`: it was made for a customer created beforehand (`cus_Vqzdc0LCjl153C`), and Stripe took it.

Refused by the sandbox: none. No checkout had to be tried a second time without a parameter.

"Accepted" here means Stripe made the checkout with the parameter on it. What the read-back of the four paid checkouts showed about whether they lasted (2026-12-21):

- **Our own mark came back on all four paid checkouts.** The `read` command names each checkout's case (A to D) from the mark our tool put on it, and it named all four. It looks first at the checkout's `metadata` and, only if that is missing, at `client_reference_id`, so this proves at least one of the two lasted through payment on every checkout; it does not say which, or both.
- **The customer made beforehand lasted.** Case D's paid checkout and its plan belong to `cus_Vqzdc0LCjl153C`, the customer made before the checkout. So a server can make a Stripe customer for an account first and have the sale land on it.
- **Not read here:** whether `subscription_data.metadata` is on the plan itself, and what Stripe kept of `customer_email`. The `read` command prints neither. Phase 29 should look at both on one of these four plans before relying on them.

Events Stripe sent: for each of the four checkouts the same three, in this order, all within the same minute: `invoice.paid`, then `customer.subscription.created`, then `checkout.session.completed`. Twelve events in all, and no others of the eight kinds the tool asks for (no `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`, `subscription_schedule.created` or `subscription_schedule.updated`). The list as read on 2026-12-21, oldest first, times in UTC:

| When | Event | For |
|------|-------|-----|
| 2026-12-22 01:20 | `invoice.paid` | `in_1UpHkMGzfZJVvc42NOSKsKmZ` (case A) |
| 2026-12-22 01:20 | `customer.subscription.created` | `sub_1UpHkOGzfZJVvc42e3J7xlAC` (case A) |
| 2026-12-22 01:20 | `checkout.session.completed` | case A's checkout |
| 2026-12-22 01:25 | `invoice.paid` | `in_1UpHofGzfZJVvc42WXwX0sAq` (case B) |
| 2026-12-22 01:25 | `customer.subscription.created` | `sub_1UpHp9GzfZJVvc42r7hsKGB2` (case B) |
| 2026-12-22 01:25 | `checkout.session.completed` | case B's checkout |
| 2026-12-22 01:28 | `invoice.paid` | `in_1UpHsDGzfZJVvc42vyCkS4Kt` (case C) |
| 2026-12-22 01:28 | `customer.subscription.created` | `sub_1UpHsOGzfZJVvc42sHdZtSbC` (case C) |
| 2026-12-22 01:28 | `checkout.session.completed` | case C's checkout |
| 2026-12-22 01:30 | `invoice.paid` | `in_1UpHuhGzfZJVvc42OzrHZbnz` (case D) |
| 2026-12-22 01:30 | `customer.subscription.created` | `sub_1UpHujGzfZJVvc42O8YRPEKL` (case D) |
| 2026-12-22 01:30 | `checkout.session.completed` | case D's checkout |

The order is the order Stripe's list gave them in; all three of a checkout's events carry the same minute, so a webhook should not count on `checkout.session.completed` arriving first. The list covers only those eight kinds: events of other kinds (a customer being made, a payment succeeding) were not asked for and are not listed.

What the checkout showed beside the pay button: (D-22; the UK and German checkouts, B and C, 2026-12-21, from the founder's notes and his screenshots as the orchestrator copied them out)

- About starting right away and losing the 14-day right to cancel: nothing. The founder, on B: "I don't see any 14 day mention." On C, the same: none. There was no tick box and no sentence about it. That is the finding: the Managed Payments checkout, as shown to a buyer with a UK or a German billing address in this sandbox, collected no such agreement.
- The one sentence under the Subscribe button, word for word, the same on B and C: "By subscribing, you authorize Link to charge you until you cancel and accept Link's Terms & Privacy Policy. Product provided by Shaper Assistant test under its Terms & Privacy Policy." Beneath it: "Sold through link".
- About renewal: that sentence's "charge you until you cancel" is all there was, with the price line above it ("$57.60 per year" and "$4.80 / month billed annually" on B; "$17.85 per month" on C). No renewal date and no separate renewal terms were noted.
- The page read "Subscribe to Low tier" on B and "Subscribe to High tier" on C, and the pay button is a Subscribe button. "Shaper Assistant test" in the sentence above is the sandbox's name; the live account's public name is Shaper Assistant.

So for Phase 29: BILL-08's consent cannot be collected at this checkout by us (our own words beside the button are refused) and, on this run, Stripe's page did not collect it either. Whether Link's terms cover it, or a real buyer in the UK or EU is shown something the founder's browser in the United States was not, is an open item (section 11).

## 11. Open items

Each item ends with who closes it.

**Found by the portal run (2026-12-21)**

- **Nothing is charged on the day a plan is moved up, and the screen says otherwise.** Moving a founding shaper from the Low tier monthly to the High tier monthly and then yearly charged nothing that day: Stripe set $57.00 aside for the next bill, which is a year away, with the founders' yearly price of $60.00 otherwise right ($3.00 paid, $57.00 waiting). The portal's confirm screens said "Amount due today $127.09" and then "$48.88" with a "Confirm and pay" button, and no payment was taken; those two figures look like the year counted twice. Both portal setups use `create_prorations`. To decide and try again in the sandbox: bill a change on the day (`always_invoice`), check the screen and the charge agree, and see what happens to the waiting items if the buyer cancels first. Worth one question to Stripe with these figures. The facts are in section 8, "What was charged for the three changes". Closes it: Phase 29 (the checkout and plan-change code), with Phase 30 for the founders' moves, before any real buyer can change plan.
- **The portal offers the wrong prices if it is opened with the wrong setup.** A founding shaper opened with the normal setup was offered $6, $48, $15 and $120; a normal buyer opened with the founders' setup was offered $24, $7.50 and $60. Whether Stripe would complete such a move was not tried. So the server's choice of setup, by `portalSetForLookupKey`, is the only guard, and it needs a test of its own in the phase that makes real portal links. Closes it: Phase 29.
- **The second monthly price on link 4.** The founder read the normal buyer's Low tier, opened with the founders' setup, as "6/6/24", where $3 was expected for the second monthly choice. Not settled. Closes it: whoever next opens a portal in the sandbox (Phase 29's own test); it changes nothing in the item above.
- **Link's own page was not seen.** Link did not know the test buyer's email and offered only to sign up, so what a buyer with a Link account can change there, and at which prices, is unknown, and Stripe's reply 6 says its pages do not describe it (D-19). To try: pay a test checkout with "Save my information for faster checkout" ticked, then look at link.com. Closes it: Phase 30, before founding shapers are invited to pay.
- **A fourth change while one is waiting.** Stripe's public page says a plan with a waiting change cannot be changed again in the portal; the run did not try it. Closes it: Phase 30.
- **An early sign of California's tax.** The portal's screens estimated 8.625% "Sales Tax" on the founding shaper's coming bills (section 8). No bill carrying tax has been made, and the estimates are not a safe guide. Closes it: the January to-do below, unchanged.

**What Stripe's replies left unanswered (section 2)**

- **Question 2:** whether Billing's 0.7% is charged on the tax as well; whether the 3.5% and the 0.7% come back on a refund (Stripe says only that its pages do not say they do). Closes it: the founder, by asking Stripe again, or the first real refund.
- **Question 3:** the full list of the 80 and more countries where Stripe handles the tax (Stripe pointed at docs.stripe.com/payments/managed-payments/tax-compliance). Closes it: the founder, before go-live (Phase 32).
- **Question 4:** whether Stripe emails a buyer when a plan is cancelled. Closes it: Phase 31 (the emails), by cancelling a test plan and watching.
- **Question 5:** no way is described to opt out of Stripe's own refunds within 60 days, only to be asked first. Closes it: nobody; it is a condition of the route, and the founder sets "Email me for approval" at go-live if he wants to be asked (Phase 32).
- **Question 6:** what the portal shows for a price outside the setup is now answered by the run (above). Which prices Link's own page offers is not (above).
- **Question 7:** whether Stripe's standard checkout terms cover the EU and UK immediate-access consent, and how renewal terms are shown to US buyers. See "The 14-day consent" below. Closes it: the founder, by asking Stripe again, before Phase 29 builds on BILL-08.
- **Question 8:** which tax code, personal use or business use; Stripe left it to a tax adviser. See "The tax code" and "One product or two" below.
- **Question 9:** whether a Managed Payments plan can run on a test clock. Closes it: Phase 29 or 30, by trying one, if a test needs time to pass.
- **Question 10:** tax on top or inside the price; Stripe left it to the founder and a tax adviser. See "Tax added on top, or inside the price" below.
- **Question 11:** answered by the run of 2026-12-21: all five of our references were accepted, and the mark and the customer made beforehand lasted (section 10). What was not read is in "Our reference on the plan itself" below.
- **Question 12:** whether discount codes work under Managed Payments at all, and whether a discount lasts through a change of plan. Not tried in this phase, on purpose. Closes it: the to-do `.planning/todos/pending/2026-12-21-free-accounts-and-discount-codes.md`.

**Carried from the test checkouts and the setup**

- **The second California run** (section 8). The to-do `.planning/todos/pending/2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md` holds the commands (D-17). Until it is done, SC2's California half stays open. Closes it: the founder and an agent together, on or after 2027-01-01.
- **The tax code.** `txcd_10103000` stands in until Stripe or an accountant confirms it (D-20). Closes it: the founder with an accountant, before the first live price (Phase 32).
- **One product or two for US tax.** Stripe's reply to question 8 suggests separate personal-use and business-use products for a mixed customer base. Closes it: the founder with an accountant, before the first live price (D-20).
- **Tax added on top, or inside the price, for UK and EU buyers.** Stripe's reply to question 10 says tax-inclusive prices are often a legal requirement for consumers in VAT countries, and suggests per-currency options. What checkouts B and C showed those buyers (2026-12-21): the headline was the total with tax ("$57.60 per year", "$17.85 per month"), with the subtotal and the VAT on their own lines; so the buyer does see the full price before paying, though the catalogue's own prices ($48, $15) are the figures before tax. Stripe never lets this be changed on a price afterwards (D-16). Closes it: the founder, before the first live price is made.
- **The 14-day consent was not shown at checkout.** On the UK and German test checkouts the founder saw nothing about starting right away or losing the 14-day right to cancel: no tick box, no sentence (section 10). Stripe's reply to question 7 could not say what its standard terms cover, and we cannot add words of our own beside the button. One thing not tested: the founder's browser was in the United States, and a buyer whose browser is in the UK or EU may be shown something different. Closes it: the founder asks Stripe again with this finding; Phase 29 builds BILL-08 on the answer.
- **UK and German buyers were shown US dollars.** The checklist expected pounds or euros might appear; every checkout showed and charged dollars (section 8). Probably because the browser was in the United States, but not confirmed. Closes it: one question to Stripe, or one test from a UK or EU connection, before go-live (Phase 32).
- **The "I'm purchasing as a business" tick box.** Stripe's checkout offers it, off by default. Ticked on the UK test with no business name or VAT number, the 20% VAT was still charged. What it does when a real VAT number is typed (it may take the VAT off) was not tried and is not read back by the test tool. Closes it: Phase 29's own test.
- **Our reference on the plan itself.** The mark on the checkout and the customer made beforehand both lasted through payment (section 10). Whether `subscription_data.metadata` is on the plan, and which of `metadata` and `client_reference_id` the checkout kept (at least one, perhaps both), was not read. Closes it: Phase 29, before relying on either.
- **The hand-made live product.** Stripe required one product before Managed Payments setup ("Shaper Assistant subscription", $6 a month, in the live account). It is not part of the catalogue. Closes it: the to-do `.planning/todos/pending/2026-12-21-switch-off-the-hand-made-live-stripe-product-at-go-live.md`, at go-live (Phase 32).
- **The 60-day window on the founders' High prices.** Written out under "What Phase 30 must still decide" (section 9). Closes it: Phase 30.

**Closed, kept for the record**

- **Stripe's replies.** All twelve filed whole on 2026-12-21 (section 2).
- **Managed Payments checkouts.** Done, and nothing to repeat: on 2026-12-21 Stripe's sandbox made all four test checkouts with Managed Payments switched on, the founder paid them, and Stripe reports `managed payments: true` on each (section 8). D-21's Stripe Tax stand-in was never used.
- **Whether a change at the end of the period is honoured under Managed Payments.** It is: the third change of 2026-12-21 became a waiting change (section 8).

## 12. Closing checks

Run on 2026-12-21, between 6:01 and 6:11 PM Pacific, at the close of the phase and after the portal test. Each ran on its own and its exit code was read before the next.

| # | Check | Command | Exit | Its closing line, or what it showed |
|---|-------|---------|------|--------------------------------------|
| 1 | The sandbox's catalogue still matches after the tests | `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check` | 0 | `catalogue as expected: 2 products, 8 prices, 2 portal setups; livemode false on every object` |
| 2 | The Stripe key is in Development only | `npx --no-install vercel env ls <environment>` for development, preview and production, cut down to name, type and environment before anything was shown | 0, three times | Development: `STRIPE_SECRET_KEY \| Secret \| Development`, and `DATABASE_URL` listed. Preview: no Stripe name, `DATABASE_URL` listed. Production: no Stripe name, `DATABASE_URL` listed. Each listing showed its header row, so none was an empty answer |
| 3 | No commit of the phase touched the live site's code | `git log --oneline b628be4b..HEAD -- app components public proxy.ts next.config.ts` (b628be4b is the commit the phase started from; 34 commits since) | 0 | It printed nothing: no commit of the phase changed a file under `app/`, `components/` or `public/`, or `proxy.ts` or `next.config.ts`. A search of those same places for anything that loads Stripe's library also found nothing |
| 4 | The whole project still type-checks | `npx tsc --noEmit -p tsconfig.json` | 0 | It printed nothing |
| 5 | The linter | `npm run lint` | 0 | `✖ 3 problems (0 errors, 3 warnings)`. The three warnings are unused names in two older test files under `lib/shop/`, from before this phase |
| 6 | The billing tests | `npx vitest run lib/billing` | 0 | `Test Files  5 passed (5)`, `Tests  548 passed (548)` |
| 7 | Every unit test | `npm test` | 0 | `Test Files  351 passed (351)`, `Tests  17533 passed \| 2 skipped (17535)`, in 547 seconds. Before the phase it was 346 files and 16,985 tests; the phase added the 5 billing files and their 548 tests, none of them skipped |

After the code review's fixes (2026-12-21): `npx vitest run lib/billing lib/shop` 27 files, 965 tests passed (607 billing); `npm test` 351 files, 17,592 passed, 2 skipped; the sandbox `--check` again exit 0, `catalogue as expected`.

Vercel lists the key's type as Secret, as it did on 2026-12-21 when it was added (section 7); that is where it is kept, not a second key.

No browser test was run: nothing a browser can reach changed in this phase.

What these seven show together: the test key sits in Vercel's Development environment alone, the live site's code is exactly as it was when the phase began, and everything the phase added (the price list, the portal setups, the founders' rule and the two scripts) is tested and passes.
