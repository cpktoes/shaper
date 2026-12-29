---
phase: quick-261229-bwb
plan: 01
subsystem: paying
tags: [words, agreement-window, your-plan, delete-account]
requirements-completed: [W-01, W-02, W-03, W-04, W-05, W-06]
key-files:
  created: []
  modified:
    - lib/billing/billing-copy.ts
    - components/account/your-data-copy.ts
    - components/billing/agreement-window.tsx
    - components/billing/phase29-words.test.ts
    - e2e/billing.spec.ts
    - e2e/move-up.spec.ts
    - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md
key-decisions:
  - "The renewal words are typed once and used by both windows, so they can't drift apart"
  - "The 30 days of notice are one number in the code, and a test holds it to the sentence in the terms"
  - "The window before Stripe's page takes the focus itself, so it always opens at its first line"
completed: 2026-12-29
status: complete
---

# Quick 261229-bwb: The paying words say what the founder agreed to

**Four sentences about paying now read as the founder settled them on 2026-12-29 ("use all suggested words"), and the window before Stripe's page always opens at its first line.**

## The new sentences

**Before Stripe's page, a first plan:** "It renews every month until you cancel. If the price is going to change, we tell you
at least 30 days before you renew." A yearly plan says "every year".

**Before Stripe's page, moving up:** "From that day the EPIC plan is $15 a month, plus tax where it applies, and it renews
every month until you cancel. If the price is going to change, we tell you at least 30 days before you renew." A yearly plan
says "$120 a year" and "every year".

**The refund, in both windows:** "Email support@shaperassistant.com within 14 days of your first payment and you get a full
refund, or more where the law gives you more."

**Beside Pay Now:** "Pay Now opens the unpaid bill. To change the card your plan uses, press Update Card."

**In the delete box:** "Your GOOD plan ends as soon as your account is deleted, and you aren't charged again. There's no refund
for the time you've paid for, unless you ask within 14 days of your first payment or the law gives you more." The same with
EPIC, and "Your plan ends as soon as..." where the plan's name isn't known.

No other word changed. The strip about a failed card, the Fix Card and Update Card buttons and Move Up to EPIC Plan stay as
they were.

## What goes with them

- The words before Stripe's page have a new version, worked out from the words themselves. A yes already stored keeps the
  words it was given to, and nothing in the database moved.
- The 30 days are the terms' own ("at least 30 days' notice before your next renewal"). If either is changed alone, a test
  fails.
- The founder's words page has no open question left. Its tables were written again from the code, and only the rows holding
  these sentences changed. The check on open questions still works for the next one, and has a test of its own.

## What the longer words broke, and the mend

On a phone held sideways, the first-plan window used to open at its first line. With the longer words it opened scrolled down
to the box to tick, with the plan and its price out of sight. The move-up window had always done that, and on a small upright
phone it now opened a few dots down. Both now open at the first line on every screen. The box and both buttons are a scroll
away, and on a computer the Tab key still goes to the box first.

Nothing else needed mending. No word is cut off, nothing is wider than its window, and the address stays whole on one line, in
light and dark, on the iPhone (upright, small and sideways) and on a computer.

**One thing to know:** on a phone held sideways the first-plan window's last visible line ends right at its bottom edge, so
nothing hints that the box and the buttons are below. A small scroll shows them.

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | a5f9b30f | the four sentences, their tests and the words page |
| 2 | 4be46c02 | the window opens at its first line |

## Checks

All unit tests, run alone after the last code change: 22,264 passed, 2 skipped, 0 failed. The type check is clean, and lint has
no errors (three older warnings in other files).

Six browser test files (billing, your-plan, card-failed-strip, your-data-plan, install-hint and move-up), one device at a time on
finished code:

| Device | Passed | Skipped | Failed | Exit |
|---|---|---|---|---|
| iPhone | 87 | 2 | 0 | 0 |
| Computer | 85 | 4 | 0 | 0 |
| Android phone | 87 | 2 | 0 | 0 |

Every skip is an install check that belongs to another kind of device. Nothing had to be run again. These runs also cover the
earlier change that gives Stripe its own tab in a full-screen browser (dc70b4c5).

Fifteen unit checks were seen to fail before the words changed. Nothing was tried on a real phone.

## Differences from the plan

- `e2e/move-up.spec.ts` was added to the browser runs, because it is the test that walks the move-up window.
- Two browser checks were added for the mend, one for each window. Both failed before it and pass after it.
- The browser test named "the box says the plan ends now" is now "the box says the plan ends when the account is deleted".
