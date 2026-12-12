---
phase: 21-community-board-shop
plan: 03
subsystem: community-board-shop
status: complete
tags: [shop, rating, report, moderation, server-actions, stand-in]
requires: [21-01]
provides:
  - app/actions/shop.ts rateModel / reportModel / hideModel (each awaits auth() first, zod-checks its input, refuses your own board, refreshes / and /shop)
  - lib/db/shop-writes.ts (shopWriteTargetOf, upsertRating, ratingSummaryOf, reportTargetOf, hideModelById — one db.batch that hides and blanks the copies' Started from name)
  - lib/shop/report-notice.ts buildReportNotice (pure; never names the reporter, no reply-to) and lib/shop-report-server.ts (5 reports an hour per account)
  - pressable RatingStars / RatingRow (roving focus, optimistic figures, a failed save falls back with a warning line)
  - components/shop/report-dialog.tsx and components/shop/hide-dialog.tsx on the preview's footer
  - the dev-only stand-in's per-session ratings, hides and report slots (shaper-shop-stand-in-session cookie), a flaky card (Groveler Fish) whose writes fail on purpose
affects: [21-04, 21-05, 21-06, 21-07, 21-08, 21-09, 21-10]
tech-stack:
  added: []
  patterns:
    - server action takes unknown, awaits auth() first, zod after, never takes an owner/role/plan argument (pinned by lib/db/shop-writes.test.ts)
    - founder rights read from the session's own claims (isFounderClaims) inside the action, never from the browser
    - optimistic rating with a sequence number so only the latest press counts
key-files:
  created:
    - app/actions/shop.ts
    - lib/db/shop-writes.ts
    - lib/db/shop-writes.test.ts
    - lib/shop/report-notice.ts
    - lib/shop/report-notice.test.ts
    - lib/shop-report-server.ts
    - components/shop/report-dialog.tsx
    - components/shop/hide-dialog.tsx
  modified:
    - lib/shop/shop-stand-in.ts
    - lib/shop/shop-stand-in.test.ts
    - lib/shop-stand-in-server.ts
    - lib/shop-server.ts
    - lib/contact/delivery.ts
    - components/shop/rating-row.tsx
    - components/shop/shop-preview-dialog.tsx
    - components/shop/shop-boards.tsx
    - e2e/helpers/shop.ts
    - e2e/shop-preview.spec.ts
decisions:
  - A Shop report email carries no reply-to; sendWithResend's reply_to became optional so the Contact form keeps its own
  - The founder's Hide is one database batch that hides the board and blanks Started from on every copy of it; nothing is deleted
  - Stars preview black on hover (sketch 024); arrow keys move between stars and Enter or Space sets the rating
metrics:
  duration: ~6h (machine load 300-1000 throughout)
  completed: 2026-12-12
actuals:
  tokens: 61000
  tasks: 3 of 4 (Task 4 is the founder's look)
  commits: 6
---

# Phase 21 Plan 03: The Shop preview's stars, Report Board and the founder's Hide — Summary

A signed-in shaper can now rate a Shop board once (and change their mind), report it to Shaper Assistant
without being named, and the founder alone can hide it from the Shop — all from the board's preview.

## What changes for the shaper

- **Rating a board.** Signed in, the five stars on RATE THIS BOARD can be pressed (or reached with Tab and
  moved with the arrow keys, Enter to set). The figures beside them change straight away — `4.8 (40)`
  becomes `4.7 (41)` — and the line says `Your rating 4`. Pressing again changes your rating; it never counts
  twice. Close the preview and open it again and your stars are still there. If the save fails, the
  figures go back to what they were and a line says so in the warning colour.
- **Your own board.** Its stars can't be pressed and the line says `Your board`.
- **Report Board.** At the left of the preview's footer. It asks once ("Report this board? Its name and
  number go to Shaper Assistant, and we'll have a look."), then says "Thanks — we'll have a look." and the
  button rests for that board. support@ gets one email with the board's name, its number, who shaped it
  and a link to the Shop — never the name or email of the person who reported it. More than five reports
  in an hour from one account are turned away politely.
- **Hide from the Shop (the founder only).** Beside Report Board, in the warning colour. It asks once
  (`Hide "Shortboard 6'0"" from the Shop?` — "It leaves the Shop at once and stays private for its owner."),
  then the preview closes and the card is gone. The board is not deleted: it stays its owner's, private.
  Every copy that said "Started from" that board now leaves that line out. If the hide fails, the question
  stays open and says "Couldn't hide this board — try again." Nobody else ever sees the button, and the
  server checks the founder's account mark on every hide.

## Pictures for the founder's look

All under `.planning/phases/21-community-board-shop/pictures/`:

| Picture | What it shows |
|---|---|
| `21-03-preview-rated-desktop.png` | Shortboard on a computer after pressing 4 stars: four black stars, `4.7 (41) · Your rating 4` |
| `21-03-preview-rated-iphone.png` | The same on an iPhone, Report Board at the footer's left |
| `21-03-preview-own-board-desktop.png` | The reader's own board: stars not pressable, `3.5 (2) · Your board` |
| `21-03-preview-footer-iphone.png` | The phone's footer: Report Board, Close, Open as a Copy |
| `21-03-report-dialog-iphone.png` | The one question before a report is sent |
| `21-03-report-sent-iphone.png` | "Thanks — we'll have a look." in the footer after sending |
| `21-03-hide-founder-footer-desktop.png` | Signed in as the founder: Hide from the Shop beside Report Board |
| `21-03-hide-founder-desktop.png` | The founder's one question before the hide |

The scratch test that took them is archived as `pictures/21-03-pictures-source.tar.gz`.

## Gate

Each EXIT read in its own call. Per the orchestrator's ruling during this run (machine load over 180 with
five executors' suites at once), the full `npm test` was stopped before it had reported any file, and only
this plan's own unit files and its own browser spec were run.

| Step | Result |
|---|---|
| `npx next typegen && npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0 (0 errors; 1 warning in `lib/db/import-designs-action.test.ts`, not this plan's) |
| `npx eslint e2e/shop-preview.spec.ts e2e/helpers/shop.ts` (after the last spec edit) | EXIT 0 |
| `vitest run lib/db/shop-writes.test.ts lib/shop/report-notice.test.ts lib/shop/shop-stand-in.test.ts lib/contact --testTimeout=120000` | 7 files, 215 tests passed, EXIT 0 |
| `vitest run lib/shop lib/clerk-webhook-route.test.ts lib/units-isolation.test.ts --testTimeout=120000` | 10 files, 195 tests passed, EXIT 0 |
| `PW_PORT=3103 playwright test e2e/shop-preview.spec.ts --project=desktop` | 14 passed, 1 failed (a7: `page.goto` gave no page within 240 s, load average about 400), EXIT 1; a7 re-run alone: 1 passed, EXIT 0 |
| `PW_PORT=3103 playwright test e2e/shop-preview.spec.ts --project=iphone` | 13 passed, 1 skipped, 1 failed (21-01's v1 Longboard: Open as a Copy not awake within 30 s while the board loaded), EXIT 1; v1 Longboard re-run alone: 1 passed, EXIT 0 |
| `PW_PORT=3103 playwright test e2e/shop-preview.spec.ts --project=android` | 7 passed, 8 skipped, EXIT 0 |
| `npm test` (full), `e2e/shop-home.spec.ts` and the rest of the browser suite | full unit suite and the rest of the browser suite deferred to the orchestrator's post-merge gate on the merged tree |

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | 09d35bd6 | A signed-in shaper can press a star and the rating sticks |
| 2 | c516206e | Report Board sends support@ one email that never names who sent it |
| 3 | 15384aee | The founder alone can hide a board, and its copies stop naming it |
| 4 (pictures) | c44ae432 | The eight pictures and their archived source |
| 4 (spec) | d84914ac | The new browser tests take the dev server's corner badge off the page |

## Deviations from Plan

1. **Commit trailer** — the plan names Claude Fable 5.1; this executor is Opus 5.5, so every commit says
   `Co-Authored-By: Claude Opus 5.5`, as 21-01 did.
2. **[Rule 3] `sendWithResend`'s `reply_to` made optional** (`lib/contact/delivery.ts`) — a report must carry
   no reply-to, and the Contact form's body type required one. The Contact form still sends its own; only
   the type loosened. Failure label for a report send: "Shop report".
3. **[Rule 2] The stand-in learned per-session writes** — a `shaper-shop-stand-in-session` cookie keys
   ratings, hides and report slots in `globalThis` stores, so browser tests running side by side never see
   each other's stars. A flaky card ("Groveler Fish", `stand-in-shop-flaky`) fails every write on purpose so
   the failure paths are proven; a `startedFromRecipe` field makes Keel Twin a copy of Fish so the hide's
   blanked Started from line can be proven. All of it stays behind `SHAPER_SHOP_STAND_IN=1` outside production.
4. **Invalid input reads as `not-public`** — a bad id or a star count outside 1-5 gets the same answer as a
   board that isn't in the Shop, so the action tells a caller nothing it didn't already know.
5. **Stars preview black on hover** (sketch 024's accent pill with white, black-edged stars); arrows move
   focus and Enter or Space sets the rating, rather than arrows setting it, so a shaper tabbing through
   never rates by accident.
6. **Report Board and Hide sit together in one `mr-auto` group** at the footer's left, so Close and Open as
   a Copy keep their places on the right.
7. **Android skips two tests** — the sixth-report test (a6) and the older preview describe, which already
   run on the iPhone and the computer; the Android profile is the slowest under this load and the
   behaviour is not touch-specific.
8. **Timeouts raised for load** — the new describe allows 240 s a test, 90 s for the shelf and 60 s for a
   settled expectation. The machine's load ran 300-1000 for the whole run; a8 failed once with the hide
   never answering (the dev log shows the browser's connection aborted mid-request) and passed alone,
   EXIT 0.
9. **[Rule 1] The dev server's corner badge hidden in the new tests and the pictures** (`hideDevBadge`) — it
   stretched over Report Board in the first phone pictures. It never reaches the live site.
10. **Tracer gate** — not stopped interactively after Task 1; human verification is end-of-phase for this
    run and the orchestrator placed the one checkpoint at Task 4.

## Known Stubs

None. The stand-in is test-only and gated off in production.

## Threat Flags

None beyond the plan's threat model — three new server actions, each authenticated first and pinned by
`lib/db/shop-writes.test.ts`.



## Self-Check: PASSED

All eight created source files, the eight pictures and their archived source exist; commits 09d35bd6,
c516206e, 15384aee, c44ae432 and d84914ac are on this branch; no loose scratch spec under e2e/.

## Founder's look: approved 2026-12-12

The pictures above went to the founder with the four other Wave 2 checkpoints. His answer, 2026-12-12, in one message
with his notes on 21-04 and 21-05: **"Approve the others."** Nothing to change on this plan.
