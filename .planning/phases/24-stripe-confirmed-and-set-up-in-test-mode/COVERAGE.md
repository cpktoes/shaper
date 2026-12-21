# Phase 24 — External API Coverage Matrix

**Generated:** 2026-12-21 (planning)
**Detector:** `check api-coverage-verify-pre` returned `detected: true`: two scripts call Stripe's API with the sandbox key.

Every part of Stripe the milestone could use is either used in this phase (`INTEGRATE`) or left out with a reason
(`OPT-OUT`). An opt-out here is for this phase only; where a later phase picks it up, the reason names that phase.

## Stripe (`stripe` 23.4.0, sandbox only)

| Capability | Disposition | Where, or why not |
|------------|-------------|-------------------|
| Products (create, read, rename) | INTEGRATE | Plans 24-01, 24-04. One per paid tier, stand-in names (D-14) |
| Prices with lookup keys (create, read, transfer key) | INTEGRATE | Plans 24-01, 24-04. Eight prices, tax on top (D-08, D-13, D-16) |
| Customer Portal configurations | INTEGRATE | Plans 24-01, 24-04. A normal one and a founders' one (D-19) |
| Checkout Sessions, hosted page, subscription mode | INTEGRATE | Plans 24-03, 24-05. Throwaway test checkouts (SC2, D-11) |
| Managed Payments on a Checkout Session | INTEGRATE | Plans 24-03, 24-05. With a labelled stand-in if the sandbox refuses it (D-21) |
| Stripe Tax (`automatic_tax`, sandbox registrations) | INTEGRATE | Plans 24-03, 24-05. Stand-in path only (D-21) |
| 3D Secure test cards | INTEGRATE | Plans 24-05. The bank's extra check (SC2) |
| Customer Portal sessions | INTEGRATE | Plans 24-03, 24-06. The founders' price through changes of plan (D-09) |
| Subscriptions and sessions, read back | INTEGRATE | Plans 24-03, 24-05, 24-06. Results are read from Stripe, not taken from a screen |
| Webhooks and event signatures | OPT-OUT | Nothing in the app reacts to a payment yet; Phase 29 |
| Refunds | OPT-OUT | The rule is put to Stripe in writing here; built in Phase 29, run through in Phase 32 |
| Payment-method updates and cancelling in the app | OPT-OUT | Phase 29 |
| Trials | OPT-OUT | The app grants the free months itself (D-10) |
| Coupons and promotion codes | OPT-OUT | Stripe drops a discount on a plan change; separate prices instead (D-08) |
| Test clocks | OPT-OUT | Not documented for Managed Payments checkouts; asked of Stripe, renewals tried in Phase 32 |
| Embedded checkout and the publishable key | OPT-OUT | The hosted page needs neither |
| Payment Links, invoices, metered billing, Connect | OPT-OUT | Not part of selling two subscription tiers; Connect is barred under Managed Payments |
| Live mode | OPT-OUT | No live key anywhere until Phase 32 (D-03) |

## Vercel (command line, already in use)

| Capability | Disposition | Where, or why not |
|------------|-------------|-------------------|
| `env ls`, names only | INTEGRATE | Plans 24-04, 24-06. Shows the key is in Development and nowhere else (SC4) |
| `env run` | INTEGRATE | Plans 24-04, 24-05, 24-06. Hands the sandbox key to a script without an agent opening a file (D-18) |
| Adding or removing a variable | OPT-OUT | The founder does it by hand in the dashboard |
