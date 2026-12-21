# Phase 24: Stripe Confirmed and Set Up in Test Mode - Context

**Gathered:** 2026-12-20
**Status:** Ready for planning

<domain>
## Phase Boundary

Groundwork, no screens, nothing on the live site changes. By the end of this phase:

1. The founder has a written answer from Stripe on whether **Stripe Managed Payments** will be the legal seller for
   him (a US sole proprietor selling SaaS from California): its fee, the countries it sells to, the emails it sends
   itself, and whether it allows the 14-day refund rule. The fallback (Stripe Tax plus his own California
   sales-tax registration) is written out in full in case Stripe says no.
2. Stripe's test environment holds both paid tiers, monthly and yearly ($6 / $48 and $15 / $120), **and** the four
   founders' prices ($3 / $24 and $7.50 / $60). A throwaway test checkout adds the right tax for a California, a UK
   and an EU address, and passes a test card that asks for the bank's extra check (3D Secure).
3. The founders' offer is tried in test mode, and the recipe is written down for Phase 30. That includes how half
   price survives a change of plan, and the "start paying now" path (see D-10/D-11).
4. Stripe's test keys exist only in Vercel's **Development** environment (and so on the founder's Mac after a pull)
   and against the development database. Preview and Production have **no** Stripe key, and the live site behaves
   exactly as before.

Out of this phase: any checkout in the app, the webhook, the tier table, the pricing page and the emails. Those
are Phases 25–32.

</domain>

<decisions>
## Implementation Decisions

### The Stripe account
- **D-01:** Shaper Assistant gets a **Stripe account of its own**, added under the founder's existing Stripe login
  (or a new login if he has none). It is set up as **him, a US sole proprietor**, apart from any company
  (e.g. not Del Mar Oceanographic). Its money, tax and test data never mix with another business. **The founder
  creates the account and enters every personal, tax and bank detail himself.** Agents never create it, never
  type those details, and never sign in for him. — **Reversibility:** one-way — moving to a company later means a
  new Stripe account and moving every subscription across. Stripe's Managed Payments review is also of this
  legal seller.
- **D-02:** The name buyers see on Stripe's checkout and receipts is **"Shaper Assistant"**. With Managed Payments
  the card statement reads `LINK.COM*` plus a short name (Stripe's rule), something like `LINK.COM*SHAPERASSIST`.
- **D-03:** Stripe **test** keys live **only in Vercel's Development environment** and reach the Mac (and every
  worktree) through the usual `vercel env pull`. They are **never** in Preview or Production, because preview builds
  read the real shapers' database. The founder pastes the keys into Vercel himself. Agents never read, print or
  name a `.env*` file (CLAUDE.md, the memory's sandbox walls). The live site has no Stripe key at all until
  Phase 32.

### Asking Stripe to sell (Managed Payments)
- **D-04:** The founder **applies for Managed Payments right away**, as soon as the account exists. Applying means
  activating the account (his details and a payout bank), and nothing is charged. Stripe's approval is the slowest
  step in the milestone, and nothing in the app depends on it until Phase 29, so the answer can come back while
  Phases 25–28 are built.
- **D-05:** **Claude drafts the questions; the founder sends them.** A short, numbered, plain-English list goes to
  Stripe through support (chat or email) inside his account. The founder pastes the replies back, and they are
  filed **word for word** in the phase's write-up (D-14). The list must cover at least:
  1. Is a US sole proprietor in California selling a SaaS subscription eligible, and how long does the review take?
  2. The full fee: Managed Payments' 3.5% plus card processing — does Stripe Billing's 0.7% stack on top?
  3. Which countries Managed Payments sells to.
  4. Which emails Stripe sends itself: receipts, a reminder before a **yearly** renewal, a failed card, a trial
     ending.
  5. Whether the 14-day refund rule (full refund within 14 days of a shaper's first payment, once per shaper,
     renewals not refunded) is allowed, and who issues the refund. Also: when and why Stripe refunds on its own
     (the "may refund within 60 days to prevent a dispute" rule).
  6. Whether separate founders-only prices on the same products, and switching between them in the Customer
     Portal, work under Managed Payments.
  7. Whether Stripe's checkout collects the EU/UK "immediate access" consent itself.
  8. That Stripe, as seller, files California sales tax under SB 122 from 2027-01-01.
  9. Whether Managed Payments and its tax calculation can be tried in a sandbox or test mode before approval.
- **D-06:** **If Stripe says yes:** sell to **every country Managed Payments allows**. Stripe handles each country's
  tax.
- **D-07:** **If Stripe says no:** the route is **decided when the answer arrives**. Both routes are written out in
  full now: (a) **US only at first**, where he registers only with California (CDTFA), Stripe Tax watches the
  other states' thresholds, and shapers abroad keep the free tier; (b) **everywhere, and register**, with EU VAT
  through one EU filing, UK VAT and others as needed. Each route lists what the founder must register for, what it
  costs (Stripe Tax 0.5% per sale) and what changes in later phases. Not legal or tax advice; the write-up says to
  confirm with an accountant.

### The founders' price in Stripe
- **D-08:** A founder's half price lives in **separate founders-only Stripe Prices**: low tier $3/mo and $24/yr,
  high tier $7.50/mo and $60/yr. They sit on the same products as the normal prices. Half price is part of the
  price itself, so it survives monthly ↔ yearly and low ↔ high moves. A coupon would not: Stripe drops a discount
  on a plan change. Our server is the only thing that ever offers a founders' price, and only to a founder. —
  **Reversibility:** costly — once a real founder subscribes on these prices, changing how half price is held
  means moving live subscriptions.
- **D-09:** Phase 24 must **prove in test mode** that a founder can move between founders' prices and **never sees
  or lands on a normal price** (e.g. a separate Customer Portal configuration for founders, passed per session).
  It must also prove a non-founder can never reach a founders' price. The recipe is written down for Phase 30.
- **D-10:** A founder's **3 free months are granted by the app, not Stripe**. At go-live every founder simply has the
  low tier for 3 months, with no checkout, no card and nothing to click. Stripe sees a founder only when they pay.
  The app's own record (Phase 25/30) holds the free-until date. This **replaces the Stripe no-card trial** that
  success criterion 3 mentions: Phase 24 does **not** need to prove a Stripe trial, and instead tries the paying
  moment (D-11).
- **D-11:** **"Start paying now."** Whenever we contact a founder about the free months (the emails and any note on
  the site), there is a way to **end the free months that day and start paying right away** if they love the app.
  That means a checkout at $3/$24, or the high tier at $7.50/$60 within the first 60 days. Phase 24 tries this
  checkout in test mode and writes the recipe. The emails and the button themselves are Phase 29–31 work.
- **D-12:** **When the free months start is decided in Phase 30.** The founder leans toward **go-live day for
  everyone**, so everyone's free months end on one date, which is easy to announce. The other choice is each
  founder's first visit after go-live, which is fairer to seasonal shapers. The Phase 24 recipe must work with
  either.

### How the prices get into Stripe
- **D-13:** The tiers and all **8 prices** (4 normal, 4 founders') are made by **a re-runnable script**, not by hand in
  the dashboard. Running it twice changes nothing. The app finds each price by a fixed **lookup key**, never a pasted
  price id. The same script later makes the real (live) prices at go-live, run by the founder, with his OK and his
  live key, in Phase 32. It refuses a live key unless told explicitly. Modelled on `scripts/seed-blanks.ts`: a
  `--check` mode reads every product and price back and compares it with what the script expects. The `stripe`
  npm package may be added. That changes nothing on the live site, because no code path calls it there. —
  **Reversibility:** costly — the lookup keys become the contract every later phase (checkout, webhook, pricing
  page) reads.
- **D-14:** For now the test tiers carry **plain stand-in names**, e.g. "Low tier" and "High tier". The script renames
  them once the founder picks the real names in Phase 27. Renaming a product never touches its prices.
- **D-15:** Everything is written down in **one plain-English page in this phase's folder** (e.g.
  `24-STRIPE-ANSWERS.md`; the planner picks the name). It holds Stripe's replies word for word, the yes route and
  both no routes (D-07), the eight prices and their lookup keys, the test-checkout results (CA/UK/EU tax, the 3D
  Secure card), and the founders' recipe (D-08 to D-12). Phases 29 and 30 read it from there. It is not published
  as an Artifact.

### Settled by the planning research (2026-12-21)
Defaults set at planning from Stripe's own docs, inside D-01 to D-15. They were not put to the founder as questions; he is told of them and may overturn any.
- **D-16:** **Tax is added on top of all 8 prices.** `tax_behavior: exclusive`, as BILL-01 already says ("tax added at checkout"). — **Reversibility:** costly — Stripe never lets it be changed on a price; undoing it means new prices and moving the lookup keys.
- **D-17:** **The California check runs twice.** SB 122 taxes this kind of software only from 2027-01-01, so the right tax today is $0. Run it now and record $0 as proof of the wiring only, then repeat on or after 2027-01-01 and record the real rate. The phase does not wait for January: the second run is a dated to-do, and SC2's California half stays open until it is done.
- **D-18:** **One general sandbox, and a readable Development variable.** Stripe recommends general sandboxes over the old test mode. The key is `STRIPE_SECRET_KEY`, added by the founder in Vercel for Development only and not marked Sensitive/Secret, because a Secret pulls back as a placeholder (the 2026-12-14 trap). Agents run scripts with `npx --no-install vercel env run -- <command>` (works on the installed 60.1.3), so no agent touches an env file.
- **D-19:** **Two Customer Portal setups.** One lists the normal prices, the other the founders' prices; the server picks by the price the plan is on. Stripe's docs give this exact recipe (a regular and a student price on one product) and forbid both prices in one setup. What the portal shows when the current price is outside the setup's list is undocumented, so D-09 is proven by a real run. Stripe also lets buyers manage a plan through Link: check that no normal price is offered to a founder there either.
- **D-20:** **Tax code `txcd_10103000` (SaaS, personal use) stands in** until Stripe or an accountant confirms it. One product per tier, never split into personal and business.
- **D-21:** **If Managed Payments cannot be tried before approval,** the prices, the portal and the bank's extra check are proven in the sandbox without it, tax is tried with Stripe Tax as a stand-in and labelled so, and the Managed Payments checkout is repeated once approved. Phases 25 to 28 may start meanwhile (D-04), but the phase is not called complete until Stripe's written answer is filed (SC1).
- **D-22:** **For Phase 29, not this phase.** Managed Payments does not allow our own text beside the Subscribe button, which BILL-08 assumes. Stripe's answer to question 7 decides how the EU/UK consent and the renewal terms are shown. Record it in the D-15 page.

### Claude's Discretion
- **Sandbox vs the account's own test mode, and how many.** Use whatever Stripe currently recommends for an account
  that will run Managed Payments. The default is **one sandbox**, unless research finds Managed Payments or its tax
  calculation only shows in the account's own test mode. The Phase 32 run-through gets a clean slate from fresh
  test customers and test clocks rather than a second copy. Write the choice and the reason in the D-15 page.
- The exact lookup-key names, the script's file name and flags, and how the throwaway test checkout is made (a
  small script that opens a Stripe-hosted checkout link is enough; no page in the app).
- How the founder runs the steps that touch his account: he follows a numbered checklist, and agents run only
  test-mode commands.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The milestone's rulings
- `.planning/REQUIREMENTS.md` — the founder's 2026-12-20 rulings (header), prices, founders' offer (FOUND-01..06),
  refund rule (BILL-09), Out of Scope (no Clerk Billing, no time-limited trial for everyone)
- `.planning/ROADMAP.md` § Phase 24 — goal and the four success criteria. Criterion 3's "3 months … with no card"
  is now met by the app granting the months (D-10), not a Stripe trial.

### Research (2026-12-20)
- `.planning/research/SUMMARY.md` — the rail decision, critical pitfalls (California SB 122, entitlement drift,
  founders' price dying at the first expired card), open questions
- `.planning/research/STACK.md` — Stripe facts: Managed Payments constraints (subscriptions only by Checkout, no
  Connect, `LINK.COM*` statement, approval-gated, sole proprietors can be eligible), coupons vs separate prices
  ("A coupon disappears on plan change; a Price stays put"), test clocks, 3D Secure test cards, fees
- `.planning/research/PITFALLS.md` — 3DS test cards (`4000000000003220`, `4000002500003155`), tax routes for a solo
  founder, auto-renewal law, the founders' free months as an app-side grant (§ founders' price)
- `.planning/research/pricing-tiers-2026-11-15.md` — earlier pricing research (its Neon 0.5 GB figure is stale)

### Project rules
- `CLAUDE.md` § Database — two Neon branches, production steps run by the founder, agents never read or name `.env*`
  files
- `scripts/seed-blanks.ts` — the pattern for a re-runnable script with a `--check` read-back (D-13)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `scripts/seed-blanks.ts` and `scripts/check-preference-columns.ts`: re-runnable script + read-back check pattern,
  env file chosen by an explicit variable, for the Stripe catalogue script (D-13).
- `app/api/webhooks/clerk/route.ts` + `lib/clerk-webhook.ts` (+ `lib/clerk-webhook-test-signing.ts`): the signed
  webhook pattern and its tests. Not used in this phase, but it is the model Phase 29's Stripe webhook follows.
- `RESEND_API_KEY` handling (`lib/contact-server.ts`, `lib/clerk-webhook.ts`): the house pattern for a server-only
  key that is simply absent in some environments and skipped with a log line. Stripe keys follow it later.

### Established Patterns
- `lib/premium.ts` (`isPremiumClaims`, `{"plan":"pro"}`) and `lib/founder.ts` (`isFounderClaims`,
  `{"role":"founder"}`) are today's hand-set Clerk marks. Phase 25 retires the `plan` mark. **Naming clash to
  flag:** in the code, "founder" means the site's founder (the account that can Unhide Shop boards); in v1.8
  "founder" also means every account that exists before go-live. Later phases must not conflate the two, and the
  Phase 24 write-up should use "founders' price / founding shaper" wording that doesn't collide.
- No Stripe code, package or key exists anywhere in the repo today.

### Integration Points
- `content/legal/privacy.md:48` — the `[PAYMENT PROVIDER]` placeholder (filled in Phase 31, once Stripe's answer says
  whether Stripe is the seller).
- Vercel environment settings: Development only for test keys (D-03).

</code_context>

<specifics>
## Specific Ideas

- The founder's words on the free months: when we contact founders, "lets have a way in place if they love the app
  so much they want to start paying right away (i.e. end trial and pay now) rather than use for 3 months for free."
- No lawyer on retainer: prefer simple, generous, clearly legal rules, and lean on Stripe being the seller.

</specifics>

<deferred>
## Deferred Ideas

- When a founder's free months start (go-live day vs first visit): Phase 30, leaning go-live day (D-12).
- The "start paying now" button and the free-months emails themselves: Phases 29–31 (D-11).
- Which no-route to take if Stripe declines Managed Payments: decided when the answer arrives (D-07).
- Real tier names on the Stripe products: Phase 27 (D-14).

### Reviewed Todos (not folded)
- `2026-12-10-build-pro-files-on-the-server-before-paid-tiers.md`: belongs to Phase 26 (SRV-01).
- `2026-12-15-phase-22-leftovers-for-quick-tasks.md`, `2026-11-14-read-and-write-quad-and-five-fin-setups-in-a-brd.md`,
  `2026-12-15-iphone-board-file-preview-tests-stall-before-phase-22.md`,
  `2026-11-16-belly-bottoms-and-symmetrical-rails-in-the-brd-import.md`: keyword matches only, unrelated to Stripe.

</deferred>

---

*Phase: 24-stripe-confirmed-and-set-up-in-test-mode*
*Context gathered: 2026-12-20*
