---
created: 2026-12-21T23:59:00.000Z
title: Switch off the hand-made live Stripe product at go-live
area: billing
severity: minor
files:
  - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md
---

## Problem

On 2026-12-21 Stripe's Managed Payments setup would not continue in the live account until a product existed, so the
founder made one by hand: "Shaper Assistant subscription", Software as a service (personal use), $6.00 a month. It is
not part of the catalogue (`scripts/stripe-catalog.ts` uses its own product ids, `shaper_low` and `shaper_high`), so it
is harmless now, but a stray live product could be sold by mistake or confuse the live catalogue check.

## Solution

At go-live (Phase 32), after the script has made the real live catalogue, archive this product in the live Dashboard
(Product catalogue → the product → Archive). Do not delete it if Stripe has any record against it.
