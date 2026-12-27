---
phase: quick-261226-svh
plan: 01
status: complete
subsystem: Board Rack (a saved board's three-dot menu)
tags: [board-rack, community-board-shop, private-boards, copy, phone]
requires:
  - Phase 27 (the tier names, the padlocked row, the private count beside the rack's heading)
provides:
  - the menu row that says where a board stands, then what the press does
  - "Board is public" and "Board is private" as words only, where there is nothing to press
  - GOOD's private count as the row's second line
affects:
  - Phase 28, which enforces GOOD's five private boards (nothing here does)
tech-stack:
  added: []
  patterns:
    - words that are not a control in a Base UI menu are a Menu.GroupLabel, because the arrow keys stop on a disabled item
key-files:
  created: []
  modified:
    - components/setup/rack-config.ts
    - lib/shop/shop-copy.ts
    - components/setup/rack-card-menu.tsx
    - components/setup/rack-caption.tsx
    - components/setup/board-rack.tsx
    - components/locks/phase27-words.test.ts
    - .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md
decisions:
  - "The row says where the board stands, then what the press does, in the founder's words of 2026-12-26 (D-01)"
  - "GOOD's row carries the heading's own count, worked out once (D-02)"
  - "FAIR's padlocked row stays once charging starts, in the new words (D-03)"
metrics:
  completed: 2026-12-26
  tasks: 3
actuals:
  tokens: 25267
  tasks: 3
  commits: 4
---

# Quick 261226-svh: the rack menu says where a board stands

**A saved board's three-dot menu now reads "Board is private - Make public" or "Board is public - Make private". Where there
is nothing to press it still says "Board is public", and GOOD reads how many private boards are used.**

## What each shaper reads

| Shaper | Private board | Public board |
|---|---|---|
| Plan with private boards (GOOD, EPIC) | Board is private - Make public | Board is public - Make private |
| GOOD, under those words | 3 of 5 private boards used | 2 of 5 private boards used |
| No private boards (the live site today for most, or a visitor) | Board is private - Make public… | Board is public (words only) |
| FAIR, once charging starts | Board is private - Make public… | Board is public - Make private, with the padlock |
| A plan that can't be read for a moment | Board is private (words only) | Board is public (words only) |

- The tick and the globe have gone from the row. The globe after the board's name stays.
- The count is the same line that stands beside the rack's heading, from the same number, so the two always agree.
- "Board is public" is quiet grey text. It can't be pressed, the arrow keys pass it by, and a screen reader hears it on the
  way to Lock board.

## What did not change

What a press does, who may do it, the one-way question, every rule on the server, and a board the founder hid (Unhide on his
rack, no row on anyone else's). Nothing stops a GOOD shaper at five yet: that is Phase 28.

## For the founder to know

- The hover note on FAIR's padlocked row now reads "Board is public - Make private: GOOD". Every padlocked button's note is
  its own words and then the plan's name.
- The new words do not wait for charging. They show on the live site as soon as this is put there.
- The words page of Phase 27 has the new rows, one new note, and "Five do not wait" where it said four.

## On the phones

At 360 and 430 wide and held sideways, in Safari's engine and Chrome's: every row's words stand on one line, the menu is 256
dots wide (257 with the padlock) and inside the screen, and GOOD's two-line row is 44 dots tall, like the rows beside it.

## Pictures

In `pictures/`, each on a computer and an iPhone: the live site with a private and a public board, GOOD with each, FAIR's
padlocked row, and EPIC with each. A plan that can't be read has no stand-in, so it has no picture: it is drawn as the live
site's public board is, and the unit tests hold it.

## Deviations from the plan

1. **[Rule 3] The other browser tests followed in Task 1, not Task 3.** They read a word this task removes, so the first commit
   would not have passed the type check without them.
2. **[Rule 1] One more line changed on the words page.** Its first lines said four things do not wait for charging. With this
   there are five.
3. **Two pictures more than planned.** EPIC with a public board, on both screens, so the public row is shown without a count.

## Checks

- Type check clean; the linter has no errors (two older warnings in a file this task did not touch).
- 1,734 unit tests in 53 files pass on the finished tree.
- Browser tests on a computer, an iPhone and an Android phone: 93 passed in the three Shop specs and 34 in the lock, tier
  picker, board file and rack specs. The rest are skipped by design (a phone's test on a computer, and pictures).
- Two tests failed once and then passed twice each, run alone. Neither failed at the menu's row: `shop-unhide` h1 on
  the iPhone had its trip to the home page interrupted by another one, and `board-rack` m17 on the computer opened a rack that
  took longer than five seconds to draw on a busy Mac.

The full browser suite and the production build were not run: they belong to the go-live gate. Nothing is pushed.
