---
phase: 24-stripe-confirmed-and-set-up-in-test-mode
plan: 02
subsystem: billing
tags: [stripe, managed-payments, documentation, founder-checklist]
requires: []
provides:
  - 24-STRIPE-ANSWERS.md first cut (D-15 page) with seven named open slots
  - 24-FOUNDER-CHECKLIST.md (three sittings)
  - pending to-do for the second California checkout
affects: [24-04, 24-05, 24-06, phase-29, phase-30]
tech-stack:
  added: []
  patterns: ["open slots marked 'fills this' so a later plan can prove none is left"]
key-files:
  created:
    - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md
    - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-FOUNDER-CHECKLIST.md
    - .planning/todos/pending/2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md
  modified: []
decisions: []
metrics:
  tasks: 2
  commits: 2
status: complete
actuals:
  tokens: 16000
  tasks: 2
  commits: 2
---

# Phase 24 Plan 02: The Stripe answers page, the founder's checklist and the January to-do Summary

Documents only: one standalone page holding the eleven questions for Stripe, what Stripe's public pages already say, what each of the eight prices nets after fees, the yes route and both no routes, and the founding shapers' recipe; plus the founder's numbered checklist for both sittings and a dated to-do for the second California run.

## What was written

- **24-STRIPE-ANSWERS.md**: thirteen headings in the order the plan fixes; the message to Stripe as a copy-ready block (questions 1 to 10 from the research with question 6 extended and the "(Extra)" label dropped from 10, plus new question 11); eleven "Question N" headings each with "Stripe's reply: awaiting" and what the public pages say; the eight nets ($5.27, $44.29, $13.64, $111.18, $2.49, $22.00, $6.67, $55.44) copied from the research's table; both no routes ending with the not-advice sentence; the sixteen refused parameters. Seven "fills this" slots (24-04 twice, 24-05 three times, 24-06 twice).
- **24-FOUNDER-CHECKLIST.md**: Sitting 1 (nine steps), Sitting 2 part A (four test checkouts, table of values), part B (four portal links). The key goes only into Vercel's Development environment with Sensitive off.
- **The to-do**: exact `stripe-test-checkout.ts open ca` and `read` commands for on or after 2027-01-01.

## Click paths and sources

No web tool was available in this run, so no screen was re-checked against a live public page. Every click path comes from the research's own citations: Managed Payments' set-up page (Settings, Product settings, Managed Payments, Get Started), the sandboxes page, the keys page and the test-card list. Vercel's Settings, Environment Variables path comes from the plan's own description. The steps whose screens could drift (account creation, activation, sending the message, sandbox creation, Managed Payments inside the sandbox, key copying and the Vercel form) carry the note "(the screen may look a little different: tell me what you see)". Step 3 (the application) and the key-reveal path are given as the research states them. Part A and B steps have no such note because they follow Stripe's hosted pages, whose layout cannot be pre-checked.

## Deviations from Plan

None - plan executed as written. One wording fix before commit: the checklist's opening said "eight test payments" and was corrected to "four test payments and some plan changes".

## Research figures not found where the plan said

None missing. The plan's research references (answers A to P, the fee table) were all present.

## Wording that waits on the founder

- Whether the founding shapers' portal-switch finding (section 11, after day 60) is handled by a third portal setup is left to Phase 30.
- The checklist's "about 40 to 60 minutes" and "about 15 minutes" estimates are the plan's, not measured.

## Known Stubs

None. The "awaiting" and "fills this" lines are deliberate open slots for plans 24-04 to 24-06, not stubs that block this plan's goal.

## Threat Flags

None. No code, endpoint or secret handling was added; no key, personal detail or tax or bank detail appears in any file.

## Self-Check: PASSED

- 24-STRIPE-ANSWERS.md, 24-FOUNDER-CHECKLIST.md and the to-do exist; both automated checks from the plan exit 0.
- Commits c8de59e3 (answers page) and bbd8596a (checklist and to-do) are on the branch.
- `npx vitest run lib/legal`: 4 files, 31 tests passed. No change under app, components, lib, scripts or public.
