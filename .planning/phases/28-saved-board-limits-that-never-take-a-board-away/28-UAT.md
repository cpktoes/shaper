---
status: testing
phase: 28-saved-board-limits-that-never-take-a-board-away
source: [28-VERIFICATION.md]
started: 2026-12-28T12:00:00Z
updated: 2026-12-28T20:00:00Z
---

The founder's tick list for all of this, step by step, is `28-WALK.md`.

## Current Test

number: 6
name: Mark up 28-WORDS.md and tick Things to decide, the Vercel preview setting included.
expected: The words are approved or marked up, and previews are confirmed to need a Vercel sign-in.
awaiting: user response

## Tests

### 1. FAIR at and over the number, on the computer.
expected: The heading, the strip and the window before the name box read as the list says; Save as a File works; nothing is taken away.
result: pass (2026-12-28, on the computer, the founder: "the walk trough all looks good other than the bad words that got though.")

### 2. GOOD and EPIC, on the computer.
expected: The private count, the private window and the two boxes that ask first; a confirmed copy lands in the Shop; EPIC counts from 90 and stops at 100.
result: pass (2026-12-28, on the computer, the founder: "the walk trough all looks good other than the bad words that got though.")
note: a private board renamed with a rude word's -er form went into the Shop when made public. An older gap in the Shop's word check, live since Phase 21, not in the limits. Being fixed as quick 261228-f4z.

### 3. Import my designs, signed in.
expected: The tick list, the name box, the Shop line, and See Plans closing the account window.
result: pass (2026-12-28, on the computer, the founder: "the walk trough all looks good other than the bad words that got though.")

### 4. Your phone, upright and sideways, with a 100-board rack.
expected: Every button is easy to reach, and the wait feels all right.
result: pass (2026-12-28, on his phone over Wi-Fi, the founder: "phone walk all works good")

### 5. Your plan can't be read, the site until charging starts, switching plans, and the late-answer steps.
expected: No limit is claimed; the interim site looks as today; no board changes on a switch; a late answer never touches another board.
result: pass (2026-12-28, on the computer, the founder: "the walk trough all looks good other than the bad words that got though.")

### 6. Mark up 28-WORDS.md and tick Things to decide, the Vercel preview setting included.
expected: The words are approved or marked up, and previews are confirmed to need a Vercel sign-in.
result: pass (2026-12-28)
note: the pricing heading changed on the walk (46044146). Vercel previews: his screenshot shows Vercel Authentication on, Require Log In, Standard Protection (everything except the live site's own address), which is what is needed. The words and the three other things to decide are taken from "the walk trough all looks good" and "phone walk all works good"; he was told so and can still mark any of them.

## Summary

total: 6
passed: 6
issues: 1
pending: 0
skipped: 0
blocked: 0

## Gaps

- truth: "A name the Shop can't show never stands in the Shop"
  status: fixed, awaiting the founder's retry
  reason: "The founder made a board named with a listed word's -er form public, and it stood in the Shop"
  severity: major
  test: 2
  artifacts: [lib/shop/blocked-words.ts, lib/shop/blocked-words.list.ts]
  fix: quick 261228-f4z (merged 690b03ab)
