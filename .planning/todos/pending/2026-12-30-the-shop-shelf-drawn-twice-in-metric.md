---
created: 2026-12-30
title: A signed-out Metric shaper's Shop shelf is drawn twice when it arrives late
area: shop
files:
  - components/units-provider.tsx:124
  - components/shop/shop-card.tsx:90
  - app/page.tsx
---

## Problem

Seen in the full browser suite's logs, and in earlier phases' logs too, so it is not new. The server writes the home page's Shop cards in inches. The
shelf arrives in its own late piece. When a signed-out shaper's browser has already switched the page to Metric, that piece finds other words than it
expects (`7'2" × 21 1/4"` against `218.4 × 54.0 cm`), and React throws it away and draws it again. The numbers end up right. The cost is a second
drawing of the shelf and an error line in the browser's console.

## Fix

Let the shelf's first drawing use the server's system and switch after, or let the server know a signed-out shaper's choice. Not a launch blocker.
