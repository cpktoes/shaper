# API Coverage — Stripe

> Full coverage by default. Opt-outs are explicit, reasoned decisions.
> Bounded to what this phase could use: Stripe Checkout, Billing, the customer portal, webhooks, refunds and disputes (`stripe` 23.4.0, sandbox only; the live account is Phase 32's).

| capability | decision | reason |
|---|---|---|
| Checkout Sessions: hosted subscription checkout under Managed Payments | INTEGRATE | plan 29-01 |
| Checkout Sessions: list and expire a customer's older open sessions | INTEGRATE | plans 29-01, 29-04, 29-07 |
| Checkout: the four normal prices (GOOD and EPIC, monthly and yearly) | INTEGRATE | plan 29-01 |
| Checkout: the four founders' prices | OPT-OUT | Phase 30 sells them; this phase's server refuses any price not on its own list |
| Checkout: embedded form, Elements and the publishable key | OPT-OUT | the hosted page needs none of them (the founder prefers Stripe's own pages) |
| Checkout: tax parameters sent by the app | OPT-OUT | Managed Payments refuses them; tax is Stripe's alone as seller of record |
| Checkout: coupons and promotion codes | OPT-OUT | separate prices are used instead (Phase 24, D-08) |
| Checkout: trials | OPT-OUT | free months are the app's own grant, not a Stripe trial (Phase 30) |
| Customers: create one per account and read it back | INTEGRATE | plan 29-01 |
| Customers: delete at Stripe when an account is deleted | OPT-OUT | the plan is ended and the customer kept, so Stripe's payment record stays whole |
| Prices: read the active price by lookup key and check its amount | INTEGRATE | plan 29-01 |
| Subscriptions: list and read a customer's plans | INTEGRATE | plans 29-01, 29-04, 29-05; two live plans on one account raise a note to the founder |
| Subscriptions: cancel at once (refund, dispute, deleted account) | INTEGRATE | plans 29-04, 29-07: a refund or dispute ends only the plan that charge paid for; a deleted account ends every plan |
| Subscriptions: move up and charge the difference that day | INTEGRATE | plans 29-02, 29-03, 29-06 (D-04) |
| Subscriptions: move down, or switch between monthly and yearly | OPT-OUT | put off as AFTER-02; no setup opened by the app offers it |
| Subscriptions: pause and resume | OPT-OUT | not offered; a shaper cancels and buys again |
| Subscription schedules | OPT-OUT | only the founders' price needs one (Phase 30) |
| Idempotency keys on requests that can charge or create | INTEGRATE | plans 29-01, 29-06 |
| Invoices: read the latest bill and its own pay page | INTEGRATE | plans 29-05, 29-12 (D-06) |
| Invoices: find the bill and the plan a charge paid for | INTEGRATE | plan 29-04 |
| Invoices: preview the bill for a move up | INTEGRATE | plan 29-06, only where the first sitting's verdict is own-step; otherwise Stripe's own page shows the figure |
| Invoices: create or edit by hand, metered billing, quotes | OPT-OUT | not part of selling two flat plans |
| Billing: retry schedule for failed renewals | INTEGRATE | plan 29-03: tries on day 3, 8 and 15 then cancel, set by the founder in the dashboard; the app itself drops to FAIR at day 14 (D-06) |
| Billing: Smart Retries | OPT-OUT | switched off so the 14 days are fixed and can be told to the shaper (D-06) |
| Billing: Stripe's own emails (receipt, failed card, expiring card) | INTEGRATE | plans 29-03, 29-09; Stripe sends them, the app writes none (D-08) |
| Billing: upcoming-renewal email for monthly plans | OPT-OUT | switched off (D-08); the yearly reminder is Stripe's own and AFTER-03 |
| Billing: the bank's extra check (3-D Secure) on a plan change | INTEGRATE | plans 29-03, 29-06 |
| Billing: test clocks | OPT-OUT | not documented for Managed Payments; a renewal is forced by the sandbox tool instead (plan 29-02) |
| Customer portal: the four configurations | INTEGRATE | plan 29-02: manage, move up monthly, move up yearly, founders |
| Customer portal: sessions opened on a new card, a cancel or a move up | INTEGRATE | plans 29-05, 29-06 (D-03) |
| Customer portal: cancel at period end, one optional reason | INTEGRATE | plans 29-02, 29-05 (D-05) |
| Customer portal: plan changes inside the manage setup | OPT-OUT | switched off so Stripe's page cannot undercharge a move down (AFTER-02) |
| Customer portal: Stripe's own sign-in page for customers | OPT-OUT | every visit is opened by the app for the signed-in shaper's own customer |
| Webhooks: one endpoint with signature and mode checks | INTEGRATE | plan 29-04 |
| Webhooks: the eight plan, bill, refund and dispute messages | INTEGRATE | plan 29-04 |
| Webhooks: every other message type | OPT-OUT | not needed: each handled message makes the app read the customer's whole plan again |
| Webhooks: forwarding to a dev server with Stripe's tool | INTEGRATE | plan 29-09, by a start script that needs no secret typed, on the founder's yes at the first sitting; otherwise the real-message proof is Phase 32's |
| Refunds: notice a full refund and end the plan | INTEGRATE | plan 29-04 (D-07) |
| Refunds: make a refund from the app | OPT-OUT | the founder refunds by hand in Stripe, by his own rule (D-07); doing it for him is AFTER-04 |
| Refunds: part refunds | OPT-OUT | a part refund changes nothing in the app, by decision; only a full one ends the plan |
| Disputes: notice a dispute and end the plan | INTEGRATE | plan 29-04 |
| Disputes: answer one with evidence | OPT-OUT | Stripe is the seller of record under Managed Payments and handles the dispute itself |
| Charges: read the charge behind a dispute to find its customer | INTEGRATE | plan 29-04 |
| Live mode: keys, the live endpoint and its signing secret | OPT-OUT | Phase 32; no live key exists anywhere until then |
