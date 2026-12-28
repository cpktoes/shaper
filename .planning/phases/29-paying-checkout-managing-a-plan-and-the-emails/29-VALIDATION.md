---
phase: 29
slug: paying-checkout-managing-a-plan-and-the-emails
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-28
---

# Phase 29 — Validation Strategy

> Per-phase validation contract, from 29-RESEARCH.md. The planner fills the per-task map.

### Test Framework
| Property | Value |
|---|---|
| Framework | Vitest (unit, node), Playwright (browser) |
| Config file | `vitest.config.ts`, `playwright.config.ts`, `playwright.prod.config.ts` |
| Quick run | `npx vitest run lib/billing lib/entitlements lib/db lib/pricing` |
| Full suite | `npm test`; touched e2e specs; `npm run test:e2e:prod` |

### Phase Requirements to Test Map
| Req | Behaviour | Type | Command | File exists? |
|---|---|---|---|---|
| BILL-02 | server picks price; no refused params; no second plan | unit | `npx vitest run lib/billing` | Wave 0 (`checkout.test.ts`) |
| BILL-03 | confirm checks owner; paid tier in reader | unit | `npx vitest run lib/entitlements lib/billing` | extend `reader.test.ts`; new `sync.test.ts` |
| BILL-04 | setups: no downgrade or interval change; move-up `always_invoice` | unit + sandbox | `npx vitest run lib/billing/portal-configs.test.ts` | extend |
| BILL-05 | access to `cancel_at`, then Free; no board write reachable | unit | `npx vitest run lib/entitlements lib/db/board-limits-source.test.ts` | extend |
| BILL-06 | 14-day boundary; strip shows date | unit + e2e | `npx playwright test e2e/billing.spec.ts` | Wave 0 |
| BILL-08 | no checkout without tick and current words; row holds words | unit + e2e | as above | Wave 0 |
| BILL-09 | full refund cancels; partial ignored; one note | unit | `npx vitest run lib/billing` | Wave 0 |
| delete | Stripe fails: nothing deleted (both roads) | unit | `npx vitest run lib/clerk-webhook.test.ts app` or the billing tests | Wave 0 |

### Sampling Rate
- Per task commit: the quick run. Per wave: `npm test` plus touched specs. Phase gate: unit, touched specs, `e2e:prod` (the full browser suite if wide), then the founder's walk. Run e2e with its own `PW_PORT`; at most two heavy jobs at once on this Mac.

### Wave 0 Gaps
No task waits on a test file from an earlier wave: every new test is written first inside the task that needs it, so there is no separate Wave 0 plan. The files, and the task that writes each:
- [ ] `lib/billing/{plan-state,checkout,sync,return-path,stripe-client,purchase-path}.test.ts`, `lib/db/billing-writes.test.ts`, the shared fixture `lib/billing/__fixtures__/fake-billing.ts`: 29-01-01
- [ ] The isolation test made to follow imports; the deletion test's named exception; the reactors list; the owner walk: 29-01-01 (amended openly, reasons in comments)
- [ ] `lib/billing/billing-stand-in.test.ts`, `e2e/billing.spec.ts`, `e2e/prod/billing-stand-in.spec.ts`, `e2e/helpers/billing.ts`: 29-11-01
- [ ] `lib/billing/{webhook,end-plan,plan-change}.test.ts`, `lib/contact/plan-notice.test.ts`; `sync.test.ts` extended with the either-order cases: 29-04
- [ ] `lib/billing/{plan-view,portal}.test.ts`, `e2e/your-plan.spec.ts`: 29-05
- [ ] `lib/billing/card-failed-server.test.ts`, `e2e/card-failed-strip.spec.ts`: 29-12
- [ ] `lib/billing/move-up.test.ts`, `e2e/move-up.spec.ts`: 29-06
- [ ] `e2e/your-data-plan.spec.ts`; `lib/clerk-webhook.test.ts` and `lib/entitlements/move-plan.test.ts` extended: 29-07
- [ ] `components/billing/phase29-words.test.ts`, `e2e/phase29-pictures.spec.ts`: 29-08
- [ ] `lib/billing/dev-forward.test.ts`: 29-09-01
- [ ] `lib/contact/buyer-confirmation.test.ts`: 29-10 (only on the founder's yes)

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 29-01-01 | 01 | 1 | BILL-02, BILL-03, BILL-08 | T-29-01 to T-29-08 | The server picks the price from its own list; one customer per account; the consent row is written before Stripe is asked; Stripe is read again before "you already have a plan" is answered; the tier rises only on Stripe's own paid answer; the sync's dependencies are built in one place; off and interim answers unchanged | unit + e2e | `npx vitest run lib/billing lib/entitlements lib/db lib/pricing components/pricing --maxWorkers=2`; `IS_WEBPACK_TEST=1 PW_PORT=3291 npx playwright test e2e/pricing.spec.ts --project=desktop --workers=1` | tests written first in this task | pending |
| 29-01-02 | 01 | 1 | BILL-03 | T-29-04 | Additive migration 0023 applied twice to the development branch and read back column by column; the SUMMARY's first line says production needs it before the next push | database read-back | `npx --no-install vercel env run -- npx --no-install tsx scripts/check-preference-columns.ts` (the 17 of 17 columns line) | script exists, extended in this task | pending |
| 29-02-01 | 02 | 1 | BILL-04, BILL-05 | T-29-10 | No setup the app opens offers a move down or a period switch; the move-up setups bill at once | unit | `npx vitest run lib/billing --maxWorkers=2` | extends `portal-configs.test.ts` | pending |
| 29-02-02 | 02 | 1 | BILL-04 | T-29-11, T-29-12 | The tool refuses a live key; no key is printed | unit + dry run | `npx vitest run lib/billing --maxWorkers=2 && npx --no-install tsx scripts/stripe-catalog.ts --describe` | extends `test-checkout.test.ts` | pending |
| 29-03-01 | 03 | 2 | BILL-04 | T-29-13, T-29-14 | Sandbox only; no link written to the page | sandbox read-back | `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check` | script exists | pending |
| 29-03-02 | 03 | 2 | BILL-02, BILL-03, BILL-04, BILL-06 | T-29-14 | The founder alone types cards and changes Stripe's settings; retries set so nothing is cancelled before day 14 | manual (founder's sitting 1) | none: read back by 29-03-03 | n/a | pending |
| 29-03-03 | 03 | 2 | BILL-04, BILL-06 | T-29-15 | The move-up verdict is written with Stripe's own figures | sandbox read-back | `grep -c "^MOVE_UP_MECHANISM: " .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-SANDBOX.md` | page written in 29-03-01 | pending |
| 29-04-01 | 04 | 2 | BILL-03 | T-29-16 to T-29-20 | An unsigned, changed, stale or wrong-mode message gets 400 and the sync is never called; the body never decides the tier | unit | `npx vitest run lib/billing lib/auth lib/db/ownership.test.ts lib/entitlements/server-trust.test.ts lib/db/board-limits-source.test.ts --maxWorkers=2` | `webhook.test.ts` written first in this task | pending |
| 29-04-02 | 04 | 2 | BILL-03, BILL-06 | T-29-21, T-29-23 | One note per change, sent by whichever read of Stripe made it (return first or message first), to support@ only; a failed note never fails the sync | unit | `npx vitest run lib/billing lib/contact lib/db/billing-writes.test.ts lib/db/board-limits-source.test.ts --maxWorkers=2` | `plan-change.test.ts`, `plan-notice.test.ts` written first; `sync.test.ts` extended | pending |
| 29-04-03 | 04 | 2 | BILL-09 | T-29-22, T-29-23, T-29-49 | A full refund or a dispute ends only the plan it paid for; the refund's time is set by one guarded statement that returns the earlier one; a repeat delivery sends nothing; a part refund changes nothing; a failed end answers 500 | unit | `npx vitest run lib/billing lib/db/billing-writes.test.ts lib/db/board-limits-source.test.ts lib/auth --maxWorkers=2` | `end-plan.test.ts` written first in this task | pending |
| 29-11-01 | 11 | 2 | BILL-02, BILL-08 | T-29-09 | The stand-in honoured only outside production with no session; no window without a tick; no second purchase from a second press | unit + e2e | `IS_WEBPACK_TEST=1 PW_PORT=3292 npx playwright test e2e/billing.spec.ts e2e/pricing.spec.ts --project=desktop --workers=1` (then iphone, android) | spec written in this task | pending |
| 29-11-02 | 11 | 2 | BILL-02, BILL-03 | T-29-47, T-29-48 | The remembered path is judged by the server's allow-list; the stamp answers only for the caller and writes nothing | unit + e2e | `IS_WEBPACK_TEST=1 PW_PORT=3292 npx playwright test e2e/billing.spec.ts --project=desktop --workers=1` (then iphone, android) | spec extended in this task | pending |
| 29-05-01 | 05 | 3 | BILL-04, BILL-05 | T-29-24, T-29-25, T-29-26, T-29-29 | A Stripe page is opened only for the caller's own customer; its address is never kept | unit | `npx vitest run lib/billing lib/db/ownership.test.ts lib/entitlements/server-trust.test.ts --maxWorkers=2` | `plan-view.test.ts`, `portal.test.ts` written first | pending |
| 29-05-02 | 05 | 3 | BILL-04, BILL-05, BILL-06 | T-29-27, T-29-28 | Nothing new with the switch off or at interim; no pop-up of the app's own in Clerk's window; a failed card and a stopped plan each named with a way to pay | unit + e2e | `IS_WEBPACK_TEST=1 PW_PORT=3295 npx playwright test e2e/your-plan.spec.ts --project=desktop --workers=1` (then iphone, android) | spec written in this task | pending |
| 29-06-01 | 06 | 4 | BILL-04, BILL-08 | T-29-30 to T-29-34 | The target is never named by the browser; consent before the charge; one idempotency key; EPIC only on a paid bill; one moved-up note | unit | `npx vitest run lib/billing lib/db/ownership.test.ts lib/entitlements/server-trust.test.ts lib/db/board-limits-source.test.ts --maxWorkers=2` | `move-up.test.ts` written first | pending |
| 29-06-02 | 06 | 4 | BILL-04, BILL-08 | T-29-30 | No move-up window for EPIC, a cancelling plan, a failed card or either live view | unit + e2e | `IS_WEBPACK_TEST=1 PW_PORT=3296 npx playwright test e2e/move-up.spec.ts e2e/billing.spec.ts e2e/your-plan.spec.ts --project=desktop --workers=1` | spec written in this task | pending |
| 29-07-01 | 07 | 4 | BILL-04, BILL-05 | T-29-35, T-29-36, T-29-38 | The plan is ended before any delete; a failure deletes nothing; consent rows kept | unit + e2e | `npx vitest run lib/account components/account lib/billing lib/db --maxWorkers=2`; `e2e/your-data-plan.spec.ts` | extends `account-data.test.ts`; spec written in this task | pending |
| 29-07-02 | 07 | 4 | BILL-04 | T-29-35, T-29-37 | Clerk's road ends the plan first and answers 500 on failure; the Clerk route's one allowed delete is unchanged | unit | `npx vitest run lib/clerk-webhook.test.ts lib/db lib/entitlements lib/billing lib/auth --maxWorkers=2` | extends existing tests | pending |
| 29-12-01 | 12 | 4 | BILL-06 | T-29-50, T-29-51 | The notice is worked out from the caller's own record, reads no Stripe and writes nothing; none outside the 14 days | unit | `npx vitest run lib/billing/card-failed-server.test.ts lib/models lib/db/board-limits-source.test.ts lib/entitlements lib/billing/stripe-isolation.test.ts --maxWorkers=2` | `card-failed-server.test.ts` written first | pending |
| 29-12-02 | 12 | 4 | BILL-06 | T-29-50 | The strip shows only for a failed card inside the 14 days, never over the drawing, never printed | unit + e2e | `IS_WEBPACK_TEST=1 PW_PORT=3293 npx playwright test e2e/card-failed-strip.spec.ts e2e/phone-chrome.spec.ts --project=iphone --workers=1` (then android, desktop) | spec written in this task | pending |
| 29-08-01 | 08 | 5 | BILL-05, BILL-06, BILL-08 | T-29-40 | Every word on one page held to the code; no legal page edited | unit | `npx vitest run components/billing/phase29-words.test.ts lib/billing/billing-copy.test.ts components/limits/phase28-words.test.ts --maxWorkers=2` | test written first in this task | pending |
| 29-08-02 | 08 | 5 | BILL-06 | T-29-39, T-29-41 | The sheet and the to-do open with production's migration 0023 before the next push; no link, key or secret on either | file check | `test -s` on both files, `0023` in the first 30 lines of each, and a count of web addresses on the sheet equal to 0 | n/a | pending |
| 29-08-03 | 08 | 5 | BILL-05, BILL-06, BILL-08 | T-29-40 | The phase's checks green together; no baseline re-recorded | unit + e2e | `npm test && npx tsc --noEmit && npm run lint`; the seven specs, one project at a time | specs exist by then | pending |
| 29-09-01 | 09 | 6 | BILL-03 | T-29-42, T-29-52 | The start script never prints, writes or passes the signing value on a command line and never goes live; sandbox only; the development database carries the columns | unit + dry run + sandbox read-back | `npx vitest run lib/billing/dev-forward.test.ts lib/billing/stripe-isolation.test.ts --maxWorkers=2`; `npx --no-install tsx scripts/stripe-dev.ts --dry-run`; `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check` | `dev-forward.test.ts` written first | pending |
| 29-09-02 | 09 | 6 | all seven | T-29-43 | The founder alone pays, refunds and deletes; he types no secret | manual (founder's sitting 2) | none: read back by 29-09-03 | n/a | pending |
| 29-09-03 | 09 | 6 | all seven | T-29-43 | A part not walked is an open item, never a pass | sandbox read-back | `grep -c "^WALK: " .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-SANDBOX.md` | page exists by then | pending |
| 29-10-01 | 10 | 6 | BILL-08 | none | The founder's own answer to OPEN-1 | decision (checkpoint) | none | n/a | pending |
| 29-10-02 | 10 | 6 | BILL-06, BILL-08 | T-29-44, T-29-45, T-29-46 | The address comes only from Clerk; one confirmation per change whichever read of Stripe makes it; a failed send fails nothing | unit | `npx vitest run lib/contact lib/billing lib/db/billing-writes.test.ts components/billing/phase29-words.test.ts lib/db/board-limits-source.test.ts --maxWorkers=2` | `buyer-confirmation.test.ts` written first | pending |

Every row also runs `npx tsc --noEmit` and `npm run lint`. Plan 29-10 runs only on the founder's yes to OPEN-1.

## Manual-Only Verifications

The founder at Stripe's sandbox: (1) buy monthly and yearly, unlock on Mac and phone; (2) move up with good, declined and 3-D Secure cards; (3) cancel with a reason, then keep plan; (4) a failed renewal and card fix restoring it; (5) full refund in the dashboard drops to FAIR; (6) delete an account with a live plan; (7) read the actual Stripe/Link emails; (8) the California checkout repeat (on or after 2027-01-01).

Where each is walked: (2) with good, declined and 3-D Secure cards, (4)'s card-fix question and (3)'s cancel page on Phase 24's test plans, plus one monthly purchase through the app (which lands back in the app; landing on the very page he left is plan 29-11's), at **sitting 1 (29-03-02)**; (1) yearly from RAILS through a padlock, landing back on RAILS, with a second device, (2) through the app, (3), (4), (5), (6), (7) and (8) at **sitting 2 (29-09-02)**. The founder's note going out once whichever of the shaper's return and Stripe's message comes first is proved by unit tests (29-04-02), not by a sitting: the note is sent only from the live site. The drop to FAIR at day 14 while Stripe's last try is on day 15 is proved by the reader's and Your plan's unit tests; no sitting waits 14 days. (5) needs Stripe's messages to reach the dev server, so it is walked only if the founder allows Stripe's command-line tool at sitting 1; otherwise it is an open item for Phase 32, whose first success criterion repeats the whole path on a production build. Buying from a real phone is Phase 32's too: this phase's server takes a return address only from the live site or localhost.

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies (the three checkpoint tasks are the founder's and are read back by the task after them)
- [x] No 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references (none is MISSING: each test is written first in its own task)
- [x] No watch-mode flags

**Approval:** pending
