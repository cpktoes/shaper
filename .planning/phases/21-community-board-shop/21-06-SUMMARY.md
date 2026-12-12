---
phase: 21-community-board-shop
plan: 06
subsystem: legal pages
tags: [privacy, terms, community-board-shop, copy]
status: complete
requires:
  - "21-01 (the Shop exists to be described)"
provides:
  - "The Privacy page's Your designs paragraph and the Terms page's Public and private boards paragraph, word for word from 21-UI-SPEC.md § L"
  - "lib/legal/shop-paragraphs.test.ts holding both files to § L"
affects:
  - "components/setup/board-name-prompt.tsx (21-04): its plain /privacy link now lands on a page that describes the Shop"
tech-stack:
  added: []
  patterns:
    - "A test that reads a planning file by name anywhere under .planning/ (survives the phase moving to the archive), as the GUIDE words tests do"
key-files:
  created:
    - lib/legal/shop-paragraphs.test.ts
    - .planning/phases/21-community-board-shop/pictures/21-06-privacy-your-designs-iphone.png
    - .planning/phases/21-community-board-shop/pictures/21-06-terms-public-private-desktop.png
    - .planning/phases/21-community-board-shop/pictures/21-06-pictures-source.tar.gz
  modified:
    - content/legal/privacy.md
    - content/legal/terms.md
    - e2e/legal-pages.spec.ts
decisions:
  - "Both paragraphs were copied into the files by a script that read them out of § L, so no word was retyped by hand"
  - "No heading, heading id or renderer change (D-29): components/legal is untouched"
metrics:
  duration: "about 2 h 40 min wall clock, most of it waiting on a machine at load average 180-950"
  completed: 2026-12-12
actuals:
  tokens: 3130
  tasks: 1
  commits: 2
---

# Phase 21 Plan 06: The Shop's words on the Privacy and Terms pages Summary

The Privacy page's "Your designs." paragraph and the Terms page's section 5 now describe the Community Board Shop in the founder's approved words from 21-UI-SPEC.md § L. The old Terms promise that a lapsed paid plan's designs "become public again" is gone, and a test fails the day either file drifts from § L by one character.

## What changes for the shaper

Anyone reading the Privacy or Terms page now finds out what happens to their boards in the Shop. Old boards stay private. New boards on a free account are public. Boards on a paid plan start private. Other shapers see only the design and a display name the shaper chooses, never an email or an account. When a paid plan ends, nothing about a board's visibility changes.

**The sentence that went** (Terms, section 5, the old "Paid accounts" paragraph):

> If a paid plan ends, your designs become public again, and we'll warn you before that happens.

It promised the opposite of the founder's rule D-05 (a shaper who drops back to free keeps their private boards private). The old "Free accounts: designs are public." and "Paid accounts: designs are private." paragraphs became one paragraph, and the old Privacy wording "On a free account, your designs and your display name are public" went with them.

**Privacy page, section 2 "What we collect"**, in place of the old Your designs paragraph and just before "Your brand.":

> **Your designs.** The boards you design — dimensions, rocker, bottom, blank choices, names and notes — are stored so you can come back to them. Boards you saved before the Community Board Shop opened stay private unless you choose Make public on one, and that choice can't be undone except by deleting the board. New boards you save join the Shop, where anyone using the Service can see them, rate them and open a copy; on a paid plan a board is private by default and can be made public or private at any time. Your email address and account are never shown. Ratings you give are tied to your account and never shown with your name. A copy another shaper opens remembers which board it started from, by name, even if yours is later hidden or deleted. We may hide a board from the Shop at any time. A display name is optional and unset by default — set one in App Default Settings only if you want it shown next to your public boards.

**Terms page, section 5 "Your designs"**, between "You own them." and "Don't save what you can't share." (both unchanged):

> **Public and private boards.** Boards saved before the Community Board Shop opened are private unless you make one public, which can't be undone except by deleting it. New boards saved without a paid plan are public: anyone using the Service may view them, rate them and make their own copy, and by saving one you give them permission to. On a paid plan a board is private by default and can be made public or private at any time; if a paid plan ends, your boards stay as they are — the ones you made public stay public and your private ones stay private. Copies that others have already made stay with them even if you later hide, delete or make private the original. We may hide any board from the Shop. Names that can't be shown in the Shop are refused when you save.

No heading moved. Privacy still has 11 `##` sections and Terms 15, the same counts as before this plan. The privacy table still has six rows.

**One thing for the founder to read for:** D-19 asked the paragraph to say "how to take a board out (delete it, or upgrade)". § L says it this way: deleting is the way to undo Make public, and a paid plan can make a board private at any time. It never uses the words "take it out". Those are the contract's words, so I copied them unchanged (ruling 8). If he wants that said more plainly, the change goes into § L first, and the test will then point to both files.

## Tasks

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | The two paragraphs land, word for word, and a test holds the files to the contract (tracer) | b3014b0e | content/legal/privacy.md, content/legal/terms.md, lib/legal/shop-paragraphs.test.ts |
| 2 | The legal pages' browser spec extended, the gate, two pictures (checkpoint: the founder reads them) | f6adaca3 | e2e/legal-pages.spec.ts, pictures/21-06-* |

Task 1's tracer check: `vitest run lib/legal/shop-paragraphs.test.ts` passed 4/4. Both `grep -c "become public again"` and `grep -c "Free accounts: designs are public"` on terms.md print 0. To prove the test catches drift, I changed "open a copy" to "open copies" in privacy.md; the test failed and named the Privacy paragraph. The file was then restored.

## Gate

| Check | Result |
|-------|--------|
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0 (re-run on the final tree after the scratch spec was removed) |
| `npm run lint` | EXIT 0: 0 errors, 1 warning that predates this plan (`lib/db/import-designs-action.test.ts:42` `_calls`, not a file this plan touches) |
| `npm test` (full) | **full unit suite deferred to the orchestrator's post-merge gate on the merged tree** (orchestrator ruling, replacing ruling 11's `npm test`) |
| `vitest run lib/legal --testTimeout=120000` (the ruling's replacement) | EXIT 0: 3 files, 25 tests passed. With `lib/privacy` added: 5 files, 40 passed |
| `PW_PORT=3106 playwright test e2e/legal-pages.spec.ts`, three profiles | 10 passed, 2 failed (iphone /terms and /privacy "opens signed out…", both `page.goto: Test timeout of 30000ms exceeded`, a load timeout). Re-run alone (`--project=iphone`): **EXIT 0, 4 passed**. Android and desktop 8/8 the first time, including all four new cases |

**What the full unit suite had shown before the ruling stopped it.** Two runs had already gone through, at load averages of about 180 to 950.
- First run (`npm test`): 252 of 293 files passed. 15,694 tests passed, 232 failed and 2 were skipped; the run took 3,757 s, of which 3,316 s was spent importing files.
- Second run (`--testTimeout=120000`, JSON report): 15,885 passed and 41 failed. Every one of the 41 was timing, not a wrong value. Most are vitest's `STACK_TRACE_ERROR` for a test that ran past 120 s (one took 316 s). The two `brd-fit` failures are speed checks: "finishes the Longboard well inside a second" took 4.1 s.

The failures were in 15 files: `shaping-bay`, `brd-look`, `brd-nose-roll`, `bottom-draw`, `bottom-trough`, `finished-rail`, `tip-below-center`, `brd-fit`, `order-form-bottom-pages`, `bottom-sheet-fit`, `rack-stand-in`, `blank-fit`, `board-surface`, `bottom`, `brd-wings`. None of these reads a legal file. The only tests that do are in `lib/legal` and `lib/privacy`, and all of them pass.

**Browser environment notes.**
- Turbopack refuses a symlinked `node_modules` in a worktree ("Symlink [project]/node_modules is invalid"), so every browser run used `IS_WEBPACK_TEST=1`.
- Under this load the webpack dev server missed Playwright's 120 s start window. I started it myself on 3106 with the config's own test-only values (fake keys, stand-in switches) and let Playwright reuse it.
- I stopped it afterwards. Port 3106 is free.

## Pictures (for the founder)

- `/Users/kontoes/Code/shaper/.claude/worktrees/agent-a3751d57703bc2f2c/.planning/phases/21-community-board-shop/pictures/21-06-privacy-your-designs-iphone.png`: the Privacy page on an iPhone, scrolled to the Your designs paragraph, with Your brand. starting below it.
- `/Users/kontoes/Code/shaper/.claude/worktrees/agent-a3751d57703bc2f2c/.planning/phases/21-community-board-shop/pictures/21-06-terms-public-private-desktop.png`: Terms section 5 whole on a computer, showing You own them., Public and private boards. and Don't save what you can't share.
- Source: `pictures/21-06-pictures-source.tar.gz` holds `e2e/zz-21-06-pictures.spec.ts`, the scratch spec, which is no longer under `e2e/`.

The dev server's "N" badge sits in the bottom-left corner of both pictures. It appears only on a development server, never on the live site.

## Checkpoint

The plan stops at Task 2's `checkpoint:human-verify` (gate `blocking`). The founder reads the two paragraphs above and looks at the two pictures, then says "approved" or gives the exact words to change. A change goes into § L first, then into the files. **Founder's answer: pending.** The orchestrator relays it.

## Deviations from Plan

**1. [Rule 3 - Blocking] Browser runs under webpack, on a server started by hand**
- **Found during:** Task 2
- **Issue:** Turbopack would not start in the worktree because of the `node_modules` symlink. Then the webpack server missed Playwright's 120 s start window under load.
- **Fix:** ran with `IS_WEBPACK_TEST=1`, which only changes how the command is run, not any file. Started `npm run dev -- --port 3106` with the config's own test-only values and let Playwright reuse it. Stopped it afterwards.
- **Files modified:** none

**2. Orchestrator ruling: the full `npm test` was replaced** by `vitest run lib/legal --testTimeout=120000`. What the two full runs had shown before that is recorded above.

Otherwise the plan ran exactly as written. Only the files in `files_modified` changed, and `components/legal` is untouched.

## Known Stubs

None.

## Threat Flags

None. The change is text only: no new endpoint, read path or renderer change. T-21-22 is mitigated because the lapse sentence is gone and the paragraphs are held to § L.

## Self-Check: PASSED

- FOUND: content/legal/privacy.md, content/legal/terms.md, lib/legal/shop-paragraphs.test.ts, e2e/legal-pages.spec.ts
- FOUND: pictures/21-06-privacy-your-designs-iphone.png, pictures/21-06-terms-public-private-desktop.png, pictures/21-06-pictures-source.tar.gz
- FOUND: commits b3014b0e, f6adaca3

## Founder's look: approved 2026-12-12

The pictures above went to the founder with the four other Wave 2 checkpoints. His answer, 2026-12-12, in one message
with his notes on 21-04 and 21-05: **"Approve the others."** Nothing to change on this plan.
