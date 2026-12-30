---
phase: 30-the-founders-reward
plan: 14
subsystem: billing
status: complete
tags: [gate, walk-sheet, go-live-list, production-build, vitest, playwright]
requires:
  - phase: 30-the-founders-reward
    provides: "plans 30-01 to 30-08 and 30-10 to 30-13"
provides:
  - "30-WALK.md and the early users' go-live list, brought up to the rule that a plan bought in the free month is first charged when it ends"
  - "30-GATE.md: every run with its exit line, ending GATE: passed"
  - "e2e/helpers/billing.ts: paidAndReadAgain, which waits for the page's own re-read after Paid"
affects: [30-09, 30-15, 31, 32]
completed: 2026-12-30
---

# Plan 30-14: the walk sheet, the go-live list and the phase gate

The two pages the founder works from tell the truth about the free month, and everything the phase built has passed its checks: 24,897 unit tests, types,
lint, fifteen browser specs on three devices, a production build, and every built-site spec (127 passed, 17 skipped).

## What went wrong on the way
- One browser walk (`early-user` e2 on iphone) left the page while it was reading itself again. The test was mended, not the app (`9bb92f0b`).
- One load flake on iphone (`phone-chrome` VOLUME) passed alone.

## Left for later
- The two test-money sittings, plans 30-09 and 30-15, are the founder's.

## Self-Check: PASSED
