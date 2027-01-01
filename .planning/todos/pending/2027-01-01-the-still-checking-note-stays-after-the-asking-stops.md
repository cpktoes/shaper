---
created: 2027-01-01
title: The "still checking with Stripe" note stays up after the page has stopped asking
area: billing
files:
  - components/billing/plan-return.tsx
  - lib/billing/billing-copy.ts
---

## Problem

After paying, the page asks for the plan eight times over about 74 seconds. If Stripe is slower than that, the asking stops
but the line "We're still checking with Stripe. Your plan will show as soon as it's through." stays. The plan then shows only
when the shaper comes back to the tab or reloads. The plan and the money are right on the server. (32-REVIEW-LAST.md, IN-02.)

## Solution

After the last try, say what to do instead, for example that the plan will show when they open the page again. The words are the
founder's. After launch.
