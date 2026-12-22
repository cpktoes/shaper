---
created: 2026-12-22T03:00:00.000Z
title: Two safeguards before the catalogue script runs against the live Stripe account
area: billing
severity: major
files:
  - scripts/stripe-catalog.ts
  - lib/billing/stripe-catalog.ts
  - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-REVIEW.md
---

## Problem

Phase 24's code review deferred two findings to the go-live phase (Phase 32):

1. **WR-03: the scripts never check which Stripe account a key belongs to.** A live key copied from another business
   the founder runs would make the whole Shaper Assistant catalogue there and report "as expected" (D-01: this account
   is his own, apart from any company's).
2. **WR-02: replacing a price moves its lookup key to the new price,** so every subscription already on the old price is
   left with no lookup key; `portalSetForLookupKey` then answers null and a lookup-key-to-tier mapping loses them. On
   the live account this happens with no extra guard.

## Solution

1. Before any write, read the account the key belongs to (a GET) and refuse unless it matches the expected Shaper
   Assistant account (its id kept in the repo, not a secret), printing the account's display name for the founder.
2. Either refuse to replace a live price that has subscriptions on it, or map tiers by product and a price's own
   metadata rather than by lookup key alone, and migrate subscribers deliberately. Decide before the first live run.
