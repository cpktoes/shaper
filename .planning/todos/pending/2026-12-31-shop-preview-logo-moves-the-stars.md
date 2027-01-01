---
created: 2026-12-31
title: The Shop preview's stars move down when the maker's logo arrives
area: ui
files:
  - components/shop/shop-preview-dialog.tsx
  - e2e/helpers/shop.ts
---

## Problem

Opening a board in the Shop shows the preview at once, and the maker's logo comes a moment later with the rest of the board.
The logo takes its own row, so the sizes, the stars and everything under them drop about 32 dots on a phone. A star tapped in
that moment is missed: nothing is saved and nothing is said, and a second tap works. Only boards with a maker's logo do it.
It has been live since the logos were (Phase 21).

It made `shop-unhide` h1 fail on the iPhone in both full runs before the v1.8 launch (December 30 and 31, 2026). Repeated 30
times under load, it failed 3; the recordings show the press going out 28 ms before the board landed, no rating sent, and the
stars 32 dots lower in the next picture.

## Solution

Keep the logo's row from the start for a board that has one (the card would have to say so before the board lands), or put the
logo where it pushes nothing. Then `rateInPreview` needs no wait. Found too late to change before the launch push, and not in
the payment path.
