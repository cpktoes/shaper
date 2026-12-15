---
created: 2026-12-14
title: The home page's Community Board Shop shelf should say it holds the top twenty rated boards, and that View All shows the rest
area: community-board-shop
severity: minor
files:
  - lib/shop/shop-copy.ts
  - components/shop/shop-shelf.tsx
  - lib/shop/paging.ts
source: the founder, 2026-12-14 — "Community Board shop on home page should say something like Top 20 rated boards here, click View All to see more."
resolves_phase:
---

## What he wants

The shelf on the home page shows the twenty boards shapers rate highest (`SHOP_SHELF_SIZE = 20` in
`lib/shop/paging.ts`) under the heading `Community Board Shop` and the kicker `Boards shared by other
shapers — open one to look closer, rate it, or make it your own.`, with `VIEW ALL` at the right. Nothing
on the shelf says it is a top-twenty cut, so a shaper may think these twenty are the whole Shop.

## The change, when it is taken

- One sentence on the shelf saying what it is and where the rest are, in the founder's sense: something
  like `The twenty boards shapers rate highest. View All shows every board.` — his words to confirm; the
  app's own copy rules apply (sentence case, a full stop, `View All` named the way the button reads).
- It lives in `SHOP_COPY` (`lib/shop/shop-copy.ts`, one string, tested like its siblings) and is drawn by
  `components/shop/shop-shelf.tsx` — as the kicker's second sentence, or a quiet line under the kicker;
  the number comes from `SHOP_SHELF_SIZE`, never typed twice (a test holds the sentence to the constant).
- The Shop page's own line (`The fifty boards shapers rate highest, fifty to a page.`) stays.
- Pictures on a computer and an iPhone (the shelf sits over the swipe rack there); `e2e/shop*.spec.ts`
  that reads the kicker gets the new sentence.
