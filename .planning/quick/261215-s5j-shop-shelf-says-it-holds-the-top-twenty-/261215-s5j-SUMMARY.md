---
phase: quick-261215-s5j
plan: 01
subsystem: shop
tags: [shop, home-page, shelf, kicker, copy, view-all]
status: complete
requires:
  - phase: 21-community-board-shop
    provides: the home page's Shop shelf, SHOP_COPY.kicker, VIEW ALL drawn when the Shop holds more than SHOP_SHELF_SIZE
provides:
  - SHOP_COPY.shelfLine — the founder's sentence of 2026-12-15, typed once
  - the kicker paragraph (data-shop-kicker) carrying the sentence (data-shop-shelf-line) whenever VIEW ALL is drawn
  - unit test 9e pinning the sentence beside SHOP_SHELF_SIZE === 20 and SHOP_COPY.viewAll
  - browser test s7 proving one line at 1600 on a computer and no new paragraph on either phone, with pictures on request
affects: [shop-shelf, home-page]
actuals:
  tokens: 2900    # chars/4 over the realized diff (11,763 characters across the two commits, 4 files)
  tasks: 2
  commits: 2
tech-stack:
  added: []
  patterns:
    - "one boolean (holdsMore) draws both VIEW ALL and the sentence that names it, so the two can never disagree"
key-files:
  created: []
  modified:
    - lib/shop/shop-copy.ts
    - lib/shop/shop-source.test.ts
    - components/shop/shop-shelf.tsx
    - e2e/shop-home.spec.ts
decisions:
  - "The sentence is the kicker's second sentence in the same paragraph, never a line of its own: one line on a computer at 1600 and at 1280, and on a phone it fills the kicker's last line before it starts another"
  - "The sentence shows only when VIEW ALL does (more than twenty boards in the Shop); with twenty or fewer, an empty Shop or a failed read, the kicker reads exactly as before"
  - "`twenty` is typed once in the sentence and held to SHOP_SHELF_SIZE (20) by test 9e; shop-copy.ts stays plain strings"
metrics:
  duration: about 8 minutes
  completed: 2026-12-15
---

# Quick 261215-s5j: the Shop shelf says it holds the top twenty — Summary

**On the home page, whenever the Community Board Shop has more boards than the shelf shows, the small line under the
Shop's heading now ends with the founder's sentence: "The twenty boards shapers rate highest. View All shows every
board."**

## What changed on the home page

The line under COMMUNITY BOARD SHOP now reads, in its usual small grey type, as one paragraph:

> Boards shared by other shapers — open one to look closer, rate it, or make it your own. The twenty boards shapers rate
> highest. View All shows every board.

The second half is your sentence of 2026-12-15, word for word.

## When it shows, and why

It shows only when VIEW ALL shows, which happens when the Shop holds more than the twenty boards the shelf draws. If the
Shop holds twenty boards or fewer, the shelf already shows the whole Shop. Saying "The twenty boards" when there are
seven would be wrong, and there would be no View All button for the sentence to point to. An empty Shop or a Shop that
couldn't be reached also keeps today's line exactly. One check on the page draws both the button and the sentence, so
they can never disagree.

**On the live site this sentence will appear as soon as it ships.** The live Shop already holds more than twenty
public boards: VIEW ALL shows on www.shaperassistant.com today.

## Where it sits, and the measured heights

The sentence continues the existing line instead of starting a new one, so it never takes more room than it needs.
Phone room is expensive. Heights of the line under the heading, measured by the browser test (one line = 16.8 dots):

| Screen | Twenty boards (no sentence) | More than twenty (with sentence) |
|---|---|---|
| Computer, 1600-dot window | 1 line | 1 line |
| Computer, 1280-dot window (one-off measure) | 1 line | 1 line |
| iPhone 14 | 2 lines | 3 lines |
| Android (Pixel 7) | 2 lines | 3 lines |

On each phone the sentence adds one line, where a paragraph of its own would have added two plus a gap.

## The pictures

In `.planning/quick/261215-s5j-shop-shelf-says-it-holds-the-top-twenty-/pictures/`. I opened and checked all six:

- `shelf-twenty-desktop.png`: 1600 window, twenty boards. The heading, today's line on one line, two rows of ten cards, no VIEW ALL.
- `shelf-many-desktop.png`: 1600 window, more than twenty. VIEW ALL at the right of the heading row, and the line with your sentence still on one line above the cards.
- `shelf-twenty-iphone.png`: iPhone, twenty boards. Today's line on two lines, the swipe row beneath.
- `shelf-many-iphone.png`: iPhone, more than twenty. The line runs to three lines, and the sentence starts right after "make it your own." on the second.
- `shelf-twenty-android.png`: Android, twenty boards. Today's line on two lines.
- `shelf-many-android.png`: Android, more than twenty. VIEW ALL at the right of the heading, the line on three lines.

Nothing is clipped, overlapped or pushed sideways in any of them. Three things worth a look, none caused by this change:

- **iPhone:** VIEW ALL wraps onto its own row under the heading (`shelf-many-iphone.png`). It did this before the sentence, because the heading and the button don't fit side by side at 390 dots.
- **Both phones:** the gap between the heading and the line is a little larger when VIEW ALL shows. The button keeps a 44-dot touch box, so the heading row grows. This was already the case.
- **Android:** the 3-line wrap falls between "View" and "All" (`shelf-many-android.png`). Keeping the two words together would need a non-breaking space inside your sentence. I didn't add one without asking.

## Gate

| Command | Result |
|---|---|
| `npx eslint lib/shop/shop-copy.ts lib/shop/shop-source.test.ts components/shop/shop-shelf.tsx e2e/shop-home.spec.ts` | EXIT 0, no problems |
| `npx tsc --noEmit` | EXIT 0 |
| `npx vitest run lib/shop/shop-source.test.ts lib/shop/paging.test.ts` | EXIT 0, 39 passed (test 9e failed before the sentence existed, then passed) |
| `PW_PORT=3150 npx playwright test e2e/shop-home.spec.ts` (computer, iPhone, Android) | EXIT 0, 18 passed, 3 skipped (s2 is for the computer only, s3 for the phones only) |
| `PW_PROD_PORT=3151 npm run test:e2e:prod` | EXIT 0, 57 passed, 3 skipped |

There were no load timeouts and no reruns.

## Commits

- `05eb5b7d` feat(quick-261215-s5j): the home page's Shop shelf now says it holds the twenty boards shapers rate highest
- `576d9089` test(quick-261215-s5j): a browser test proves the shelf's new sentence shows only with VIEW ALL and stays in the kicker's one paragraph

## Deviations from Plan

None. The plan was executed as written. The 1280 measurement came from a scratch test file that was deleted straight
after the run, as the plan allowed.

## Left open

- Whether to keep "View All" together on one line on Android (the non-breaking space above). This is your call.
- The pictures and this SUMMARY are left uncommitted for the docs commit. Nothing has been pushed.

## Self-Check: PASSED

- Files: lib/shop/shop-copy.ts, lib/shop/shop-source.test.ts, components/shop/shop-shelf.tsx, e2e/shop-home.spec.ts all present and changed; six pictures present.
- Commits 05eb5b7d and 576d9089 are in the log on premium-branding.
