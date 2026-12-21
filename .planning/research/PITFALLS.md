# Domain Pitfalls

**Domain:** Adding paid subscriptions (free + low-volume + high-volume tiers, monthly/annual, founders' reward) to a shipped, solo-run, globally used web app
**Milestone:** v1.8 Turn on Pro (phases numbered from 24)
**Researched:** 2026-12-20 (every web source below was read on this date; the date a source was published is given where the source showed one)
**Overall confidence:** MEDIUM. Vendor facts (Clerk, Stripe, Vercel) are HIGH because they come from the vendors' own docs read today. Legal and tax statements are MEDIUM because they rest on law-firm and advisor summaries, not the statutes. A few items are LOW and are marked.

> **This is not legal or tax advice.** The build guide asks for terms and privacy checked by a human. Section "Where a human must look" at the foot lists the three people to get: a consumer/commercial lawyer, a CPA who handles California sales tax, and Clerk's own support.

Confidence tags: **[H]** vendor's own page or statute read today · **[M]** two or more law-firm/advisor summaries agree, or one reliable one · **[L]** single vendor blog, a source that conflicts with another, or my own background knowledge not re-read today.

---

## The ten things most likely to hurt (read this if nothing else)

1. **Clerk Billing cannot do what a worldwide consumer product needs.** Clerk's own docs: USD only, no tax or VAT, no 3D Secure ("Payments that require a 3DS challenge will fail"), no refunds in Clerk, not a merchant of record, and "not supported in Brazil, India, Malaysia, Mexico, Singapore, and Thailand" [H]. Decide the billing rail in the first phase, not after building on it.
2. **California taxes SaaS from 1 January 2027, and the founder lives in California.** SB 122 (signed 29 June 2026) [M]. A seller with physical presence in the state has nexus whatever the revenue. Clerk Billing cannot collect tax. This lands about 11 days from today and is the single most concrete legal fact in this file.
3. **The terms already promise 30 days' notice before a price change (terms §8) and say paid plans that end leave boards "as they are" (§5).** The founder's wish ("prices and tiers may change at any time") conflicts with both, and an unlimited "any time" clause is weak against existing paying subscribers in the US, EU and Australia.
4. **The existing "always answer Clerk 200" webhook habit will silently lose billing events.** A failed handler that returns 200 means Clerk never retries, and the account stays on the wrong tier.
5. **Two sources of truth for "is this account paid"** (the hand-set `metadata.plan = "pro"` and Clerk's plan) will drift. Every hand-marked account is a permanent free backdoor until its mark is removed.
6. **Mirroring `subscriptionItem.canceled` to "no access" revokes access the shopper already paid for.** Clerk says a canceled payer keeps features until the period ends; `ended` is the revocation event.
7. **The founders' price ("kept while the account never lapses") dies the first time a card expires**, because Clerk drops a failed renewal straight to Free with no grace period [H for trials, M for renewals]. A promise made to the first supporters then breaks on the most innocent event there is.
8. **Over-limit boards must never be hidden, deleted or auto-published.** The terms promise they stay as they are; the Community Shop makes "private becomes public" a privacy incident, not a bug.
9. **The Pro files are client-only today** (`proFiles` is a client value; the 2026-12-10 to-do). Charging before that is fixed means selling something a developer-tools user already has.
10. **Vercel Hobby is "personal or non-commercial use" only** (Vercel Terms §4 [H]). Upgrade to Pro before the first live charge, not after.

---

## Critical Pitfalls

### C1. The billing rail is the wrong one for a global audience (decide first)

**What goes wrong:** The build is designed around Clerk Billing because the app already uses Clerk, then the gaps surface after launch: UK/EU cards fail, no VAT/GST/sales tax, USD only, refunds only in Stripe, beta software.
**Why it happens:** The pricing research (2026-11-15) listed the gaps but they sit in a "Gaps" bullet, not on the critical path.
**Verified facts (Clerk docs read 2026-12-20, [H]):**
- "Clerk Billing currently supports only USD." Non-US Stripe accounts are allowed but "all payments will be processed in USD".
- "does not currently support tax or VAT, but these are planned for future releases."
- "does not currently support payment methods that require additional authentication, such as 3D Secure (3DS)... Payments that require a 3DS challenge will fail" — "particularly relevant in the UK and EU", and it also hits renewals "processed in the background without the user present".
- "does not support refunds at this time" (do them in Stripe; they "will not be reflected in income/MRR calculations").
- Not a merchant of record. "Plans and Subscriptions made in Clerk are not synced to Stripe", so Stripe Billing's own reminder emails, customer portal and Stripe Tax do not apply.
- "not supported in Brazil, India, Malaysia, Mexico, Singapore, and Thailand". The page does not say whether this is the seller's country or the buyer's. Brazil is a surf country. **Ask Clerk.**
- Dev and prod need separate Stripe accounts; a dev (sandbox) Stripe account "cannot be used for production".
- Billing "regularly introduces new features and UI changes"; Clerk tells you to pin your SDK version. One page the research read still labelled it Beta.
**Consequences:** A shaper in London or Berlin tries to subscribe and the card is declined with no useful message; the founder sees "my card keeps failing" emails and no way to tell why. VAT owed on EU/UK sales (C3) cannot be collected.
**Prevention:**
- Make **"billing rail decision"** the first plan of the first phase, with a short spike: (a) Clerk Billing as-is, accept 3DS/tax gaps and restrict sales by country; (b) Stripe Checkout + Billing directly (3DS, Stripe Tax at 0.5% per transaction on the pricing page, many currencies, customer portal; you write the webhook sync) [H on fees]; (c) a merchant of record. Stripe's own Managed Payments is 3.5% per transaction and handles indirect tax, disputes and cooling-off rules, but it works on Checkout Sessions/Payment Links and "direct integrations only" [H] — so almost certainly **not** combinable with Clerk Billing (my inference, [L]; confirm with Stripe/Clerk).
- Whatever is chosen, keep the seam that already exists: `lib/premium.ts` says "only this function's body changes". Keep the app reading an `entitlements` object from one module so the rail can be swapped later (a later swap is exactly when the founders' promise (C7) is at risk).
- If Clerk Billing is kept for launch, **geo-limit honestly**: show at checkout that cards needing extra bank approval are not supported yet; consider selling only where it works until 3DS support lands; do not market the paid tier to EU/UK shapers until it does.
**Detection:** Test with Stripe's 3DS-required test cards in the sandbox before anything else (Stripe documents `4000000000003220`, and `4000002500003155` for the off-session case). If the Clerk checkout shows no usable error, the founder has his answer.
**Phase:** Phase A (rail decision) — before any UI.

### C2. California SaaS sales tax from 2027-01-01 (founder is a California seller)

**What goes wrong:** The founder launches in early 2027 with Clerk Billing (no tax support), has California buyers, and owes California tax on every California subscriber from day one, out of his own pocket, with no seller's permit.
**Facts:**
- SB 122 signed 29 June 2026 extends California sales and use tax to SaaS and prewritten software from 1 January 2027; custom software stays exempt (DLA Piper, July 2026; Holland & Knight, 13 July 2026; PwC) [M].
- Seller generally collects. The **$5 million** figure is the point where a *purchaser* buying more than $5M from one vendor takes over the tax, so it is irrelevant to individual shapers (CDTFA retailers page, read today [H]; GT summary [M]).
- Remote/electronic sales are sourced to the buyer's California billing address, then shipping, then card mailing address; no California address means treated as outside California (CDTFA [H]).
- CDTFA: retailers selling digital products for use in California are "generally required to" register; the page says emergency regulations are being drafted [H].
- Nexus: physical presence is nexus regardless of the $500,000 remote-seller threshold (Avalara via search summary [M]).
- Earlier-law check: until 2027 California did not tax SaaS (TaxCloud table, last updated 21 Oct 2026 [M]).
- Colorado HB26-1223 (enacted 4 June 2026) also starts 1 Jan 2027 and covers downloaded and remotely accessed software, with home-rule local differences [M]. No physical presence, so only the economic threshold matters (see C3).
**Consequences:** Unregistered collection obligation; back tax plus penalties; having to raise prices 7-10% or absorb it; a $5 plan netting about $4.52 after fees (research) falls to about $4.1 after tax.
**Prevention:**
- Ask a CPA now (not after launch): register with CDTFA before the first California charge, choose filing frequency, decide whether prices are tax-exclusive (add tax on top) or tax-inclusive (founder absorbs). Collecting needs a rail that can add tax (Stripe Tax, MoR). Clerk Billing cannot.
- Collect a **billing address/country** at checkout so sourcing can be determined; the tax must follow the buyer's address, not the founder's.
- Treat free months (founders' reward) as $0 sales: no tax, but keep the records.
**Detection:** First California card payment with no tax line on the receipt.
**Phase:** Phase A (decide rail with tax in mind) and Phase F (registration done and test-run before go-live). **Confidence:** [M]; the CDTFA regulations were still being written when the sources were published.

### C3. VAT/GST and other states' sales tax on a tiny seller

**What goes wrong:** Founder assumes "below a threshold I owe nothing" everywhere. That is true in US states and Australia, **not** for UK/EU consumer VAT.
**Facts:**
- **US other states:** economic-nexus threshold is typically $100,000 in sales; California, Texas and New York use $500,000 (New York also needs more than 100 sales) (TaxCloud, 21 Oct 2026 [M]). About two dozen states tax SaaS in some form: counts differ by source (TaxCloud: 24 + DC; Kintsugi, Sept 2026: 22 + DC) [M]. Practical stance: modest revenue spread over 50 states is usually under each state's threshold; track per-state sales and set a reminder when any state reaches about 60% of the limit.
- **EU consumers:** non-EU businesses selling digital services to EU consumers register once under the **Non-Union OSS** in one member state and file quarterly (Commission "Your Europe" page [H], which names no threshold). A vendor guide says non-EU suppliers get **no** de-minimis threshold and the EUR 10,000 threshold is only for EU-established sellers [L, single commercial source; verify in the Commission's OSS guidelines].
- **UK consumers:** GOV.UK Notice 741A (via search summary) says there is no registration threshold for a business not established in the UK, so liability starts at the first taxable supply [M; read gov.uk directly before relying].
- **Australia:** a non-resident must register for GST once GST turnover connected with Australia is **A$75,000 or more**, counting digital products sold to Australian consumers; simplified registration exists (ATO pages, last updated 11 Sept 2025 [H]).
**Consequences:** Technically, EU/UK VAT is owed from the first sale. Enforcement against a tiny non-EU seller is thin, but if VAT is not charged separately the received price is treated as VAT-inclusive, so liability comes out of the founder's share.
**Prevention (practical stance for modest revenue):** pick **one** of three, and write the choice down in the roadmap:
  1. **Merchant of record** (Paddle, Lemon Squeezy, Stripe Managed Payments): they register, collect and remit VAT/GST/sales tax worldwide; cost about 3.5-5% (+50 cents at Paddle) [H on Stripe, research file on Paddle]. Best fit for a solo founder who wants to sell worldwide. Small prices need custom terms.
  2. **Stripe Checkout + Stripe Tax**, register where the numbers say (California first, Non-Union OSS and UK if EU/UK buyers appear). More work, lower fee.
  3. **Sell only where you can collect** (US, with California handled). Block or decline other countries at checkout and say so. Legal, simple, loses overseas shapers.
- Do not leave this as "decide later": under Clerk Billing alone the answer is option 3 by default, not by choice.
**Detection:** Receipts or Stripe/Clerk payments from EU, UK or Australian cards with no tax line.
**Phase:** Phase A.

### C4. "Prices and features may change at any time" is not enforceable as written against existing paying subscribers

**What goes wrong:** The founder writes an unlimited right to change price and tier contents; a regulator or a court treats it as unfair or as an illusory promise; existing subscribers were never given the notice California requires.
**Current terms (read 2026-12-20, `content/legal/terms.md`):**
- §8: "We may change prices with at least 30 days' notice before your next renewal." This is already a promise and is stricter than "any time". It matches California's ARL notice window.
- §13: "We may update these Terms... at least 14 days before... Using the Service after that means you accept." Continued use as consent is weak for a paying customer.
- §5: "if a paid plan ends, your boards stay as they are".
- §9: "we can discontinue the Service with reasonable notice" — no refund of prepaid time is promised.
- §3 "Early access... may change, break, lose data" is odd on a product that charges.
**What the sources say:**
- **US (California):** AB 2863 (effective 1 July 2025) requires notice of a fee change between **7 and 30 days** before it takes effect, with clear cancellation instructions (Fenwick, Latham summaries [M]). *Douglas v. U.S. District Court (Talk America)*, 495 F.3d 1062 (9th Cir. 2007): a seller who posted revised terms on a website without telling the customer could not bind them, and continued use and autopay did not show assent; the court also said the terms "probably would not be enforceable in California" (DWT, Stanford CIS summaries [M]).
- **EU:** Court of Rome, 1 April 2026: Netflix's price-change clauses 2017 to Jan 2024 were unfair under Directive 93/13/EEC because they gave no justified reason; refunds and price cuts ordered; Netflix says it will appeal (Euronews 3 April 2026; Fortune 20 April 2026 [M]). German courts have repeatedly voided generic price-change clauses; Düsseldorf Regional Court 15 Jan 2025, No. 12 O 293/22 (Bird & Bird [M]). Directive 2019/770 Art. 19 lets a trader modify a digital service only if the contract allows it for a valid reason, at no extra cost and with clear information, and lets the consumer terminate if the change hurts more than minimally [M, EUR-Lex summary].
- **Australia:** penalties for unfair contract terms in standard-form consumer contracts apply from 9 November 2023; unilateral variation and auto-renewal clauses are on the commentators' watch list, and the 2022 Fujifilm case struck down unilateral price increases (Baker McKenzie, Norton Rose Fulbright via search [M]).
**Prevention (wording and practice):**
- Reserve the right to change **prospectively**: a price change takes effect at the **next renewal** after at least 30 days' emailed notice (keep §8's promise; it already satisfies California's 7-30 days). Monthly users: next month; annual users: next year, never mid-year.
- Let anyone who objects cancel before the change applies, with no penalty and a refund of any prepaid unused time.
- Moving a feature to a higher tier is the riskiest change, because it takes away something a subscriber bought. Keep it for current subscribers through at least their paid term (annual: the year).
- "Posting on the site" is not notice. Send an email through Resend (already wired) to every paid subscriber and to every founder.
- Add to §9: if the Service is discontinued, prepaid time is refunded pro rata.
- Keep "payments are not refundable" only "except where the law requires" (already there) and say the 14-day cancel/refund policy explicitly (see M3).
- Ask a lawyer to settle §8, §13, §9 and the founders' offer text in one pass.
**Detection:** An EU/UK/Australian user cites unfair terms, or a California user complains of a price rise with no email.
**Phase:** Phase E (terms) with the notice mechanism built in Phase C.

### C5. Auto-renewal, cancellation and consumer-withdrawal rules (US, EU, UK, AU)

**What goes wrong:** Checkout and cancellation are built for the happy path and miss mandatory disclosures, consent records, annual reminders and trial-to-paid notices.
**Status of federal law (read 2026-12-20):**
- The FTC's amended Negative Option "Click-to-Cancel" rule was **vacated in full** by the Eighth Circuit on 8 July 2025 on procedural grounds (WilmerHale, DLA Piper, Morgan Lewis [M]).
- The FTC issued an **Advance Notice of Proposed Rulemaking in March 2026** asking whether to amend the 1973 Negative Option Rule and revive parts of the 2024 rule; comments closed 13 April 2026; no proposed rule text existed in the sources (Jones Day, May 2026 [M]). I did not find any later step; check ftc.gov before launch [L on "nothing newer"].
- **ROSCA and FTC Act §5 remain the working law**: clear disclosure of material terms before billing information is taken, express informed consent, and a simple way to stop charges. Enforcement is active: Amazon $2.5 billion settlement, Care.com $8.5 million, and the NextMed complaint applying the vacated rule's principles under §5 (Jones Day [M]).
- **California ARL as amended by AB 2863 (contracts entered into, amended or extended on or after 1 July 2025)** (Fenwick, Latham, DWT summaries [M]): covers free-to-paid conversions; express affirmative consent to the renewal terms; **annual reminder** stating the service, charge frequency and how to cancel, sent in the medium the consumer signed up in; fee-change notice 7-30 days ahead with cancellation instructions; consent records kept 3 years or 1 year after the contract ends, whichever is longer; cancel in the medium used to subscribe (online if bought online) "without unnecessary barriers"; any discount/save offer before cancelling must sit beside a continuously visible "click to cancel"-style link. A 3 to 21 day trial-ending notice appears in an earlier committee analysis and I could not confirm it survived into the enacted text [L]. More than half the states have their own auto-renewal laws, many as strict (WilmerHale [M]).
- **EU:** a 14-day right of withdrawal for online contracts including digital services; for a subscription it does not lapse after 14 days of use, because a digital service is "fully performed" only at the end of a subscription period, so consumers who start immediately owe a proportionate amount [M, search summary of Art. 16/16(a)]. Since **19 June 2026** online sellers must offer a visible **withdrawal button** (Directive 2023/2673, new Art. 11a): no login required, collects name and contract details, sends a confirmation on a durable medium; K&L Gates (8 July 2026) says non-EU sellers that actively market to EU consumers should expect to be in scope [M]. Transposition is uneven across countries [M]. A reported CJEU ruling of 9 July 2026 (Sky Österreich, C-234/25) on streaming and Art. 16(m) rests on one secondary source [L].
- **UK:** the Digital Markets, Competition and Consumers Act 2024 subscription regime is **not in force yet**: Ashurst (7 May 2026) and the government's 2 April 2026 consultation response say spring 2027; Latham says January 2027 [conflicting, M]. It brings pre-contract key information, reminder notices before renewal, a 14-day cooling-off period at the start **and after each renewal**, and easy online cancellation. Whether it reaches an overseas seller is not stated in the sources I read [L].
- **Australia:** see C4 (unfair terms); Australian consumer guarantees cannot be contracted out of (background knowledge [L]).
**Consequences:** state AG or class-action exposure for a subscription flow that does not disclose, record consent or let people leave; EU/UK withdrawal requests the app cannot process; refund demands.
**Prevention:**
- At checkout: show price, billing frequency, renewal date, how to cancel, and the trial-to-paid change in plain words **next to the button**; use an unticked consent checkbox for EU users to start the service immediately and acknowledge the proportionate-payment rule (needs a custom step if Clerk's pricing component cannot host it — another vote for a rail you control).
- Store a consent record per purchase: user id, plan, price, date, the exact terms version, the IP-derived country; keep it 3 years or longer (own table; additive migration).
- Build the **annual reminder** email now. Clerk Billing is not Stripe Billing, so Stripe's reminder emails do not exist; the founder must send them from his own data (Resend, scheduled with Vercel Cron — note Hobby cron limits push the team toward Pro anyway).
- Cancel in the app, in the same place and no more clicks than sign-up; no save offers unless the "click to cancel" link is shown beside it. No "email us to cancel".
- Adopt one generous **14-day cancel-and-refund** policy for everyone: it covers the EU/UK withdrawal rights, the UK cooling-off and California practice with one rule, and is cheaper than disputes.
- Add a withdrawal button/page (no login) before selling to EU shapers.
**Phase:** Phases C (checkout, cancel, reminders) and E (text).

### C6. Entitlement drift: billing says one thing, the app another

**What goes wrong:** A shaper pays and still sees a locked button; a lapsed shaper keeps Pro; a refunded customer keeps Pro; a canceled-but-paid-through shaper loses access early.
**App-specific facts:**
- `lib/premium.ts` `isPremiumClaims()` reads `metadata.plan === "pro"` from the session token and is used by `community-server`, `brand-server`, `brand-write`, `shop-logo`, `app/design/actions.ts` and `app/actions/account.ts`. There are now **three** tiers and many features, not a boolean. A boolean helper mapped to both paid tiers silently hands the low tier the high tier's features.
- Pro files (long sheet, STEP, 3D .dxf) are built in the browser, so the lock is only on the buttons (to-do 2026-12-10, review item WR-01).
- The Clerk webhook (`app/api/webhooks/clerk/route.ts`) "always answer[s] Clerk 200" and is skipped when `RESEND_API_KEY` is unset.
**Facts about Clerk Billing events (docs read today [H]):** events are `subscription.created/updated/active/pastDue`, `subscriptionItem.updated/active/canceled/upcoming/ended/abandoned/incomplete/pastDue/freeTrialEnding` and `paymentAttempt.created/updated`. `subscription.updated` "excludes status changes". `canceled` means the payer keeps plan features until the period ends; canceling a paid plan sets the default plan's item to `upcoming`. `freeTrialEnding` fires 3 days before a trial ends. The docs give **no** guidance on ordering, retries or duplicates; Clerk delivers through Svix and retries on non-2xx. It does not say whether `has()` still returns true while a payment is past due; **test it**.
**Prevention:**
- **One reader, one truth.** Replace `isPremiumClaims` with `entitlementsFor(session)` returning named features and numeric limits (boards, private boards, file kinds, branding). Prefer Clerk's own `has({ plan | feature })` on the server over a mirrored copy. If a copy in your database is needed (limits, board counts, founders), make it a cache that is **refetched from Clerk's API** when an event arrives, never trusted from the payload alone, so a late or duplicate event cannot overwrite newer state.
- Revoke on **`ended`**, not `canceled`. Treat `pastDue` as a visible warning with a defined grace (see C7), not an immediate lock.
- Webhook handler rules: verify the signature; **return non-2xx on any failure after verification** so Svix retries (the user.created handler may keep its "always 200" because losing an email costs nothing; billing may not); record each event id and ignore repeats; make every write an upsert keyed by user.
- Subscribe the endpoint to the billing events in the Clerk dashboard; the existing endpoint likely lists only `user.created`, and nothing arrives otherwise, silently.
- After checkout, reload the session (`session.reload()`/new token) and show "Unlocking..." instead of a locked screen; the claims in the token lag until it refreshes.
- Server enforcement everywhere: every write path (save, make private, logo, file builds) checks entitlements; add a test that greps for any remaining `isPremiumClaims` call (as `ownership.test` does for ownership).
- Move the three Pro file builders behind a server route/action gated by entitlements, as the to-do says. Keep Safari's rule that the save happens inside the tap: build the file first, then offer the download. Server-built files cost function time (Hobby caps functions at 300 s [H]) and are an abuse target: rate-limit per user.
- A refund or chargeback must also **cancel the subscription in Clerk**; Clerk does not refund and a Stripe refund does not end the plan. Write this down as the founder's refund checklist.
- Account deletion: cancel any active subscription first. Clerk's trial eligibility "survives account deletion" [H].
**Detection:** reconcile weekly: a script lists Clerk subscribers (API) against the app's entitlement results and against Stripe; any difference is a bug.
**Phase:** Phase B (entitlements and server files) before Phase C.

### C7. The founders' reward cannot survive the first expired card, or a rail change

**What goes wrong:** The promise is "free months or a big discount on the high tier, a founders' price kept while the account never lapses, and every saved board kept". Three ways it breaks:
1. **Lapse is defined by the billing provider.** Clerk moves a failed trial charge to Free "immediately, with no grace period" [H]; the 2026-11-15 research found the same for a failed renewal [M]. One declined card ends "never lapses" for someone who gave the founder their first support.
2. **The price lives in the provider's plan.** A fixed Clerk plan price is not a personal price; a discount needs a separate hidden plan or a coupon (Clerk coupons exist since 2026-08-10 per the research file; whether a coupon can run "forever" is **unknown**). If the rail changes later (C1), the price vanishes.
3. **The cutoff is vague.** "Existing before launch" must be a single timestamp; Clerk dev-instance users, spam accounts and the founder's own test accounts all sit in the same population.
**Prevention:**
- Record the entitlement in **your own database** (`founder_since`, `founder_reward_kind`, `price_lock_until_lapse`) keyed by Clerk user id, derived from Clerk `createdAt < cutoff`, fixed in the terms as one UTC timestamp. Ask Clerk to export the list at the cutoff for the record.
- Define **lapse** in writing: e.g. "no active paid plan for more than 30 days". Give a **grace window** in the app (keep the founder price slot for 30 days after a failed payment or cancel; if the rail cannot hold access, do it by letting the founder flag outlive the plan and re-issuing the discount on resubscribe).
- State the offer in a **separate short founders' page** that the terms point to: what you get, the lapse rule, that it is personal and non-transferable, and "if we change billing provider we will honour an equivalent or better price". Do not promise a literal plan identity.
- "Every saved board kept": enforce limits on **adding** boards, never on boards that exist (see C8). Implement it as `maxBoards` reached = can open, edit, print and export free-tier items, cannot create a new one; founders are simply never reduced.
- Free months: a Clerk free trial is one per verified email (below), so use it for the founders' months only if no other trial is offered; otherwise grant months as a coupon or as a `founder_free_until` date that grants the tier in your own entitlement function (clean, no card, no ARL conversion). Prefer the second; it avoids a surprise first charge for someone who never typed a card.
- Hand-marked Pro accounts (the founder set `{"plan":"pro"}`): list them with the Clerk API (Backend `getUserList` and filter on `publicMetadata.plan`), decide per account (comp, founder, remove), then **delete the metadata key** when the entitlement source changes and add a test that the old key is never read. Anyone not decided keeps a free backdoor forever.
**Phase:** Phase D (founders and hand-marked migration), with the data table in Phase B.

### C8. "Data hostage": limits that withhold or expose a shaper's own boards

**What goes wrong:** A shaper's subscription ends or they exceed a limit and boards disappear, lock, or flip to public. Withholding a user's own work is widely called "data hostage" (research file); Fusion 360's 2020 export removal drew a backlash that Autodesk partly reversed [M, hackaday via research].
**App-specific constraints:**
- Terms §5 and privacy: boards saved before the Shop opened are private; **new free boards are public**; on a paid plan boards are private by default; "if a paid plan ends, your boards stay as they are".
- The free tier idea includes "3 saved boards that stay public". A paid shaper with 10 private boards who lapses must not have boards made public (privacy incident) or hidden (hostage).
**Prevention:**
- Rule set to write into the plan before building: (1) **never delete** boards on lapse; (2) **never change a board's visibility** automatically; (3) over-limit boards stay **openable, editable, printable at free level, and exportable as a board file** — the existing free "Save board as file..." path is the escape hatch, keep it free in every tier; (4) the limit applies to **creating** new boards; (5) show the count honestly ("12 of 3 — your older boards stay"), never a lock icon on someone's own work.
- Decide in advance what a lapsed shaper's private board does in the Shop: stays private. The cost to the founder (storage) is trivial in Neon at this scale.
- Say it in one sentence on the pricing page; it is a selling point against Aku and Shape3D.
**Detection:** support emails starting "where did my board go"; a Playwright test that signs in as a lapsed user and opens every older board.
**Phase:** Phase B (rules) and Phase C (UI).

### C9. Test mode versus live mode, and previews that touch real data

**What goes wrong:** Webhooks, plans or keys cross environments; a test purchase flips a real account; a live purchase never arrives.
**App-specific facts:** CLAUDE.md says Vercel **previews read and write the production database** and local work uses the development branch; Clerk dev and prod are separate instances; Clerk requires **separate Stripe accounts** for dev and prod [H]; the founder writes the production connection string by hand and agents never push.
**Prevention:**
- Make plans with **identical slugs** in the dev and prod Clerk instances (`has({plan: "slug"})` stays portable; ids will differ), and document the creation steps as a checklist, because there is no copy button across instances [L].
- One webhook endpoint and one signing secret **per instance**; a secret mismatch gives 4xx and no events.
- Never let a preview deployment use the live Clerk keys: a stranger with a preview URL could buy. Never use dev Clerk keys against the production DB: user ids will not match.
- Production migration order from CLAUDE.md: **additive tables (events, consents, founders) run on production before the deploy**; the founder runs the commands himself with the hand-written env file; check by the read-back, not by Drizzle's success line.
- Before go-live: a written live-mode smoke test with one real card (the founder's own, refunded afterwards).
**Phase:** Phase F.

### C10. Vercel Hobby cannot carry a revenue-taking site

**What goes wrong:** The site takes payment on a plan whose terms limit it to "personal or non-commercial use" [H, Vercel Terms §4]; Vercel can restrict it; Hobby teams exceeding included usage can be paused for 30 days [H]. The Hobby page read today does not define "commercial"; the research file says taking payment is commercial (treat it that way).
**Prevention:** Move to Vercel Pro (developer seat $20 per user per month [H]) **before** the first live charge; add the cost to the price floor (research: running cost about $20-35/month). Check Neon and Resend free-plan limits against expected subscriber email volume (annual reminders, billing notices, price-change mails).
**Phase:** Phase F (go-live checklist), earlier if Pro files move to the server (long runs).

---

## Moderate Pitfalls

### M1. 3D Secure/SCA failures and failed renewals (UK/EU cards)
**What goes wrong:** An initial payment with a challenge fails in Clerk Billing (C1); a renewal that needs a challenge cannot show one because the customer is absent. Stripe's docs note that off-session payments may not support 3DS and that `requires_action` means "Ask the customer to return to your application to complete payment" [H].
**Prevention:** If the rail supports it, bring the customer back with an email link; Stripe retries (Smart Retries: up to 8 attempts within 2 weeks for new accounts, no retry on hard declines [H]) apply only on Stripe-Billing-based setups, not Clerk Billing. Under Clerk Billing assume **one failed renewal = access removed**; mitigate with (a) annual plans, (b) an email through Resend on `pastDue` with a link to update the card, (c) the founders' grace (C7).
**Phase:** C.

### M2. Chargebacks and the statement descriptor
**What goes wrong:** An unrecognised charge ("CLERK", or a personal name) becomes a dispute. At low volume a single dispute is a large share of transactions. Stripe debits the amount plus fee when a dispute opens; most customers can file within about 120 days; responses are due in 7-21 days [H]. The dispute fee was not on the Stripe pages I read (commonly about $15; verify) [L].
**Prevention:** set a recognisable statement descriptor ("SHAPERASSISTANT.COM"); put the cancel link and receipts email front and centre; respond to every inquiry immediately (Stripe warns unanswered inquiries become unwinnable chargebacks); proactive refund is usually cheaper than a dispute for a $5 charge.
**Phase:** F.

### M3. Refund policy contradicts what the law gives
**What goes wrong:** Terms §8 says "payments are not refundable" except where the law requires; EU/UK/AU rights, the California ARL and card networks all push the other way. Clerk cannot refund; the founder refunds in Stripe and must also cancel the Clerk subscription.
**Prevention:** one policy: 14 days, no questions asked, for any first payment and any annual renewal (matches UK renewal cooling-off, C5); a written refund runbook (Stripe refund, Clerk cancel, entitlement re-lock, email confirmation). Stripe notes refunds do not return processing and conversion costs.
**Phase:** E and F.

### M4. Trial abuse and trial design
**Facts [H, Clerk docs]:** one free trial per user in an app; tied to the **verified primary email**; deleting and re-signing up with the same email grants no second trial; card required by default and can be turned off; end of trial moves to Free without charge if the plan is canceled or no card; a failed charge at the end moves to Free immediately; 1 to 365 days; plan trial-setting changes apply only to new trials; switching plans mid-trial ends the trial and charges a full period; no 3DS even for trial renewals.
**What goes wrong:** Plus-addressing and disposable emails get a second trial. The real cost is low for this app unless trials let the user generate server files at scale (C6).
**Prevention:** do not over-engineer; use a card-optional trial that falls back to Free (no surprise charge, no ARL conversion), rate-limit server file generation per user, and keep any "short pass" (the Slopes-style day/trip pass in the research) separate from the one-trial rule. If a card is required, treat the trial-to-paid conversion as an ARL event (C5) with a reminder email. Note the benchmark in the research: card-required trials convert 25-35% but reduce sign-ups.
**Phase:** C.

### M5. Price too low for the fees; currency complaints
**What goes wrong:** At $5/month Clerk plus Stripe leaves about $4.52 (research), less tax (C2) and less the +1.5% international card fee; a Japanese, Brazilian or Indonesian shaper sees a USD charge plus their bank's conversion fee. Clerk is USD only [H].
**Prevention:** keep the price floor at about $5/month or an annual plan; show "billed in US dollars; your bank may convert" at checkout; consider local-currency prices only after the rail supports them.
**Phase:** A.

### M6. Privacy and terms pages are not ready for money
**Findings from reading the live source today:**
- `content/legal/privacy.md` still has a literal **`[PAYMENT PROVIDER]`** placeholder in the "who else sees it" table (line 48).
- It says payment is handled by "our payment provider" and only "the last four digits" reach us; once billing exists, name Clerk and Stripe (and any merchant of record), the data each holds, and where it is processed.
- Add the retention rule for billing/tax records (privacy §retention already allows "records we're required to keep for tax or legal reasons"), the founders' record, and the consent record in C5.
- The terms say disputes go to San Diego courts under California law (§14); EU/UK/Australian consumers keep their local mandatory rights regardless [L], so keep the clause but do not rely on it.
- §11 caps liability at 12 months of payments; consumer guarantees in the UK/EU/Australia cannot be excluded [L].
**Phase:** E, with a lawyer's read.

### M7. Webhook and billing infrastructure on a free-tier stack
**What goes wrong:** A deploy or Neon cold start makes the handler time out; Svix retries; duplicate processing; or the handler throws after partially updating.
**Prevention:** idempotent handler (event id table), small work in the handler (record then process), return 5xx on failure, a daily reconciliation job (C6), alerts when no billing event has arrived for N days after launch.
**Phase:** B/C.

### M8. Support load lands on one person
**What goes wrong:** Billing questions arrive at support@ (Zoho free plan, one inbox) with no billing page to point to; the Contact form and Resend are only wired for sending.
**Prevention:** a short Billing FAQ page (cancel, refund, receipts, why a card failed, founders' deal); reply templates; link "Manage plan" from the account menu; do not promise sub-day replies in the terms.
**Phase:** E.

### M9. Pricing page overpromises
**What goes wrong:** Tier lists on the pricing page and the actual gates differ (a feature appears in two tiers, or the page says unlimited when it is a number). The GUIDE tab (84 cards) and marketing material can describe a feature that moved.
**Prevention:** one feature-and-limit table in code (`lib/entitlements`) that renders the pricing page, the gates and the Playwright expectations; the pricing page cannot drift because it is generated.
**Phase:** B/C.

---

## Minor Pitfalls

- **Sole-proprietor paperwork.** Stripe onboarding (identity, bank, business name/EIN or SSN), income reporting (1099-K from Stripe), local business licence. Mention to the CPA. Prevention: do onboarding well before launch, not on launch day.
- **Clerk Billing and mobile.** Checkout is web only; no Apple/Google in-app purchase [H]. The app is a web app and a home-screen app on iOS; do not wrap it as a native app without revisiting.
- **Annual-plan discount maths.** The annual plan should be roughly 2 months free; a larger discount cannibalises monthly revenue and shortens the reminder duty to once a year.
- **Test cards for the run-through.** The founder's "buy, unlock, cancel, re-lock" test should also cover: a 3DS-required card, a declined renewal, a refund, a deleted account with an active plan, and a founder's expired card.
- **The founder's own dev Clerk user** (noted in memory: no pro mark on the dev instance) — plan for a comp entitlement flag so the founder can test every tier without paying.
- **Colorado and local taxes.** Home-rule jurisdictions (Denver and others) tax separately; not an issue until sales volume reaches their thresholds.
- **Sending annual reminders to deleted/anonymised users.** Delete or suppress reminder jobs on account closure.

---

## Phase-Specific Warnings

Suggested phase names (the roadmapper will renumber from 24).

| Phase | Likely pitfall | Mitigation |
|-------|----------------|-----------|
| A. Billing rail and compliance groundwork (spike, no UI) | C1 rail gaps; C2 California tax; C3 VAT/GST; M5 price floor | Decide rail with 3DS, tax and currency explicitly; CPA call; per-country sell/not-sell list; price floor |
| B. Entitlements and server enforcement (incl. Pro files on the server) | C6 drift, boolean helper, client-only files; C8 limit rules; M7 | `entitlementsFor()`, server gates on every write, idempotent webhooks, reconcile script, additive DB tables first on production |
| C. Plans, pricing page, checkout, manage/cancel, lifecycle emails | C5 disclosures/cancel/reminders; M1 failed renewals; M4 trials; C4 notices | Consent record, in-app cancel, annual reminder job, email on pastDue, price-change mailer |
| D. Founders' reward and hand-marked accounts | C7 lapse, price lock, cutoff, backdoor marks | Own `founder` table, grace rule, one UTC cutoff, remove `metadata.plan`, comp flag |
| E. Terms, privacy, billing FAQ | C4 "any time", M3 refunds, M6 placeholder | Lawyer pass on §3, §5, §8, §9, §13, §14; fix `[PAYMENT PROVIDER]`; founders' page |
| F. Test-money run-through and go-live | C9 test/live; C10 Vercel; M2 chargebacks; C2 CDTFA registration done | Written live smoke test; Vercel Pro; statement descriptor; seller's permit before first charge |

**Research flags:** Phase A needs deeper research (rail comparison against real EU/UK card tests; Clerk answers on country limits, coupon duration, past-due `has()` behaviour). Phase E needs a human lawyer. Phases B, C and F are standard patterns.

---

## Where a human must look

1. **Consumer/commercial lawyer** (one hour, flat fee): terms §3, §5, §8, §9, §13, §14; the founders' offer wording; the EU consent checkbox and withdrawal button text; the cancellation and refund policy; the "may change at any time" clause as in C4.
2. **CPA with California sales-tax experience:** CDTFA registration, filing frequency, tax-inclusive or exclusive pricing, whether a California buyer's address rule applies to Stripe/Clerk data, Non-Union OSS or UK VAT if overseas buyers are accepted, 1099-K.
3. **Clerk support (written answers, keep them):** Brazil/India/etc. restriction (seller or buyer?), 3DS roadmap, tax roadmap, coupon "forever" duration, how `has()` behaves while `pastDue`, trial settings for card-optional, whether Clerk Billing can sit beside Stripe Managed Payments (my inference is no).

---

## Sources

All read 2026-12-20; publication dates in brackets where shown.

**Vendor docs [H]**
- Clerk Billing overview: https://clerk.com/docs/guides/billing/overview
- Clerk free trials: https://clerk.com/docs/guides/billing/free-trials
- Clerk billing webhooks (Next.js): https://clerk.com/docs/nextjs/guides/development/webhooks/billing.md
- Stripe pricing (fees, Tax 0.5%, Billing 0.7%, Managed Payments 3.5%): https://stripe.com/pricing
- Stripe Managed Payments eligibility: https://docs.stripe.com/payments/managed-payments/eligibility
- Stripe 3D Secure authentication flow: https://docs.stripe.com/payments/3d-secure/authentication-flow
- Stripe disputes: https://docs.stripe.com/disputes/how-disputes-work
- Stripe Smart Retries: https://docs.stripe.com/billing/revenue-recovery/smart-retries
- Vercel Terms (Hobby personal/non-commercial, §4): https://vercel.com/terms
- Vercel Hobby plan [updated 2026-11-12] and fair use guidelines [updated 2026-12-15]: https://vercel.com/docs/plans/hobby · https://vercel.com/docs/limits/fair-use-guidelines
- CDTFA digital products, retailers: https://cdtfa.ca.gov/industry/retailers-and-purchasers-of-digital-products/retailers.htm
- EU Your Europe, One Stop Shop: https://europa.eu/youreurope/business/taxation/vat/one-stop-shop/index_en.htm
- ATO, GST for non-residents / imported digital products [updated 2025-09-11]: https://www.ato.gov.au/business/international-tax-for-business/gst-on-imported-goods-and-services/australian-consumers-importing-goods-and-services/
- GOV.UK VAT guidance for digital services to consumers: https://www.gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers
- Directive 2019/770 (EUR-Lex): https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32019L0770

**Law-firm and advisor summaries [M]**
- FTC Click-to-Cancel vacatur: WilmerHale (1 Aug 2025) https://www.wilmerhale.com/en/insights/client-alerts/20250801-eighth-circuit-vacates-the-ftcs-click-to-cancel-rule-but-federal-and-state-regulators-likely-to-remain-active · DLA Piper (July 2025) https://www.dlapiper.com/en/insights/publications/2025/07/ftcs-click-to-cancel-rule-voided
- FTC 2026 ANPRM and ROSCA enforcement: Jones Day (May 2026) https://www.jonesday.com/en/insights/2026/05/ftc-revives-clicktocancel-rule-new-risks-for-subscription-businesses · Gibson Dunn https://gibsondunn.com/ftc-restarts-negative-option-rulemaking-after-eighth-circuit-vacatur-enforcement-under-rosca-continues/
- California AB 2863: Fenwick https://fenwick.com/insights/publications/california-tightens-requirements-for-automatically-renewing-subscriptions · DWT https://dwt.com/insights/2024/10/ab-2863-updates-california-automatic-renewal-law · Latham (PDF, text not retrievable; read through search summary)
- California SB 122: DLA Piper (July 2026) https://www.dlapiper.com/en/insights/publications/2026/07/california-expands-sales-and-use-tax-base-to-digital-products-key-takeaways · Greenberg Traurig https://www.gtlaw.com/es/insights/2026/7/california-sb-122-cdtfa-workshop-addresses-software-and-saas-tax-rules-effective-jan-1-2027
- Colorado HB26-1223 and SaaS by state: TaxCloud (updated 21 Oct 2026) https://taxcloud.com/blog/saas-sales-tax-by-state/ · Crowe https://www.crowe.com/insights/tax-news-highlights/california-colorado-tax-software-and-saas-in-2027
- EU withdrawal button: K&L Gates (8 July 2026) https://www.klgates.com/thought-leadership/New-EU-Withdrawal-Button-Requirement-Practical-Implications-and-Recommendations-for-US-and-Global-Online-Sellers-7-8-2026
- UK subscription regime timing: Ashurst (7 May 2026) https://www.ashurstperkinscoie.com/en/insights/click-subscribe-comply-preparing-for-the-uks-new-subscription-contract-regime/ · Latham https://www.lw.com/en/insights/new-requirements-accelerated-for-uk-consumer-subscription-contracts
- Price-change clauses: Euronews (3 Apr 2026) https://www.euronews.com/2026/04/03/rome-court-rules-netflix-price-hikes-illegal-opening-door-to-500-refunds · Bird & Bird (2025) https://cm.twobirds.com/en/insights/2025/germany/german-courts-have-repeatedly-found-unilateral-price-increases-or-service-changes · Douglas v. Talk America summaries (DWT 2007; Stanford CIS 2007) https://dwt.com/insights/2007/07/amending-terms-of-service--are-website-postings-enforceable
- Australia unfair contract terms: Baker McKenzie https://insightplus.bakermckenzie.com/bm/consumer-goods-retail_1/australia-unfair-terms-penalties-countdown-from-9-november-2023-prohibitions-for-unfair-contract-terms-commence

**Single-source or unverified [L]**
- Non-Union OSS "no threshold" (vendor guide via search); CJEU Sky Österreich 9 July 2026 (secondary report); California free-trial notice window 3-21 days (committee analysis, not the enacted text); Stripe dispute fee amount; Clerk coupon duration; Clerk past-due `has()` behaviour; whether Managed Payments works with Clerk Billing.

**Project files read**
- `.planning/research/pricing-tiers-2026-11-15.md`, `.planning/PROJECT.md` (v1.8 section), `.planning/todos/pending/2026-12-10-build-pro-files-on-the-server-before-paid-tiers.md`, `lib/premium.ts`, `content/legal/terms.md`, `content/legal/privacy.md` (the `app/terms/page.tsx` and `app/privacy/page.tsx` pages only load these files).
