---
phase: 21
slug: community-board-shop
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-11
---

# Phase 21 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (node environment; `vitest.config.ts` includes `lib/**/*.test.ts` and `components/**/*.test.ts`) + Playwright (`playwright.config.ts`: iphone, android, desktop projects on the suite's own dev server, `PW_PORT` per executor; `playwright.prod.config.ts`: `e2e/prod/` against `next start` on 3107) |
| **Config file** | `vitest.config.ts`, `playwright.config.ts`, `playwright.prod.config.ts` |
| **Quick run command** | `node_modules/.bin/vitest run <the task's test files>` (seconds); a touched browser spec: `PW_PORT=31xx npx playwright test <spec>` (one to four minutes) |
| **Full suite command** | `npm test` (every vitest file, ~20 s); the full browser suite `PW_PORT=3120 npx playwright test` (~2 h, ONCE, in 21-09); `npm run test:e2e:prod` (build + `e2e/prod/`, at each wave's merge and in 21-09) |
| **Estimated runtime** | ~20 s for `npm test`; 1–4 min per browser spec; ~2 h for the full browser suite |

Phase 21 adds no framework and no dependency (orchestrator ruling 7; UI-SPEC open item 9 decided as hand-built `role="radio"` stars). The dev-only stand-in seam `SHAPER_SHOP_STAND_IN` (set only in `playwright.config.ts`'s `webServer.env`, stripped by the prod config) lets every browser test see twenty public boards, a signed-in `free`/`pro`/`founder` viewer, an empty Shop, a failed read and fifty-one boards without a Clerk session or a database row; `e2e/prod/shop-stand-in.spec.ts` (21-08) proves the seam dead in a production build.

---

## Sampling Rate

- **After every task commit:** Run the task's `<automated>` command (named below) — vitest files in seconds; a browser spec only where the task changed a screen.
- **After every plan wave:** The orchestrator runs `npm test`, `npx tsc --noEmit`, `npm run lint`, then `npm run build && npm run test:e2e:prod` from the main checkout at the wave's merge (a build does not resolve `next` in a worktree); each plan's last code task has already run its own gate (`npx next typegen && npx tsc --noEmit && npm run lint && npm test` + its touched specs on three profiles).
- **Before `/gsd-verify-work`:** 21-09's Task 1 — the full browser suite once, `npm run test:e2e:prod`, the deploy marker local and live — must be green, and the code review clean.
- **Max feedback latency:** ~20 s for a vitest file; a browser spec within four minutes; the two-hour suite only once, in 21-09.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 21-01-01 | 01 | 1 | R1, R4, R6, R7 | T-21-01 / T-21-02 / T-21-03 / T-21-14 | the public read selects explicit columns, never `clerk_user_id`; every read carries `is_public AND hidden_at IS NULL`; the stand-in behind the literal `NODE_ENV` + flag; migration 0016 additive only | unit + contract + migration grep | `node_modules/.bin/vitest run lib/founder.test.ts lib/shop lib/db/shop-queries.test.ts lib/models/rack-models.test.ts lib/models/open-board.test.ts lib/geometry/units.test.ts && grep -ciE 'drop\|rename\|alter column' drizzle/0016_*.sql` → 0 | ❌ W0 (21-01 creates `lib/founder.test.ts`, `lib/shop/*.test.ts`, `lib/db/shop-queries.test.ts`) | ⬜ pending |
| 21-01-02 | 01 | 1 | R5 | T-21-04 | `?page` clamped by `shopPageOf`; `/shop` public, no `auth()`; `LIMIT/OFFSET` from the server's order | e2e | `PW_PORT=3101 npx playwright test e2e/shop-page.spec.ts` | ❌ W0 (21-01 creates `e2e/shop-page.spec.ts`) | ⬜ pending |
| 21-01-03 | 01 | 1 | R6 | T-21-05 | the board's name and display name rendered as React text / attributes only; `SignInDialog` nested in the preview | e2e | `PW_PORT=3101 npx playwright test e2e/shop-preview.spec.ts e2e/bottom-top-view.spec.ts` | ❌ W0 (21-01 creates `e2e/shop-preview.spec.ts`; `e2e/bottom-top-view.spec.ts` exists) | ⬜ pending |
| 21-01-04 | 01 | 1 | R4, R5, R6 | — | the gate green; eight pictures for the founder's first look | gate + manual (pictures) | `npx next typegen && npx tsc --noEmit && npm run lint && npm test`; `PW_PORT=3101 npx playwright test e2e/shop-home.spec.ts e2e/shop-page.spec.ts e2e/shop-preview.spec.ts e2e/phone-home.spec.ts e2e/board-rack-phone.spec.ts` | ✅ (after 21-01-01..03) | ⬜ pending |
| 21-02-01 | 02 | 1 | R8 | T-21-12 / T-21-17 / T-21-18 | the word list server-only (tree walk); whole-word match after the normaliser; 82-name sample passes; the matcher bounded to a–z | unit + source walk | `node_modules/.bin/vitest run lib/shop/blocked-words.test.ts` | ❌ W0 (21-02 creates it) | ⬜ pending |
| 21-02-02 | 02 | 1 | R8 | — | the repo green with the filter in it | gate | `npx tsc --noEmit && npm run lint && node_modules/.bin/vitest run lib/shop/blocked-words.test.ts` | ✅ (after 21-02-01) | ⬜ pending |
| 21-03-01 | 03 | 2 | R3 | T-21-08 / T-21-01 | `auth()` first in every action; zod on id and stars; `own` compared in SQL and never returned; composite-key upsert; no owner/plan/role parameter | contract + unit | `node_modules/.bin/vitest run lib/db/shop-writes.test.ts lib/shop/shop-stand-in.test.ts && npx tsc --noEmit` | ❌ W0 (21-03 creates `lib/db/shop-writes.test.ts`; `shop-stand-in.test.ts` from 21-01) | ⬜ pending |
| 21-03-02 | 03 | 2 | R8 | T-21-09 / T-21-10 | the report email names the board and never the reporter (no `user_`, no `reply_to`); 5 an hour per account; `delivered: false` never throws | unit + contract | `node_modules/.bin/vitest run lib/shop/report-notice.test.ts lib/db/shop-writes.test.ts && npx tsc --noEmit` | ❌ W0 (21-03 creates `lib/shop/report-notice.test.ts`) | ⬜ pending |
| 21-03-03 | 03 | 2 | R3, R8 | T-21-11 | `isFounderClaims` re-checked on every `hideModel`; `canHide` a server boolean; two `.set` clauses only (`hiddenAt`, `startedFromName: null`); no `db.delete` | contract + e2e | `node_modules/.bin/vitest run lib/db/shop-writes.test.ts && PW_PORT=3103 npx playwright test e2e/shop-preview.spec.ts` | ✅ (both exist after 21-01 / 21-03-01) | ⬜ pending |
| 21-03-04 | 03 | 2 | R3, R8 | — | the gate green; five pictures | gate + manual (pictures) | `npx next typegen && npx tsc --noEmit && npm run lint && npm test`; `PW_PORT=3103 npx playwright test e2e/shop-preview.spec.ts e2e/shop-home.spec.ts` | ✅ | ⬜ pending |
| 21-04-01 | 04 | 2 | R1, R2, R6, R8 | T-21-06 / T-21-07 / T-21-16 / T-21-19 | `isPublic` from `isPremiumClaims(sessionClaims)` at insert; the update's `.set` never names `isPublic`; `setModelPublic(false)` refused without the mark; `isBlockedName` before any insert of a public board; `copyCountIncrement` the only cross-owner write | contract (source pins) | `node_modules/.bin/vitest run lib/db/ownership.test.ts components/setup/board-name-prompt.test.ts components/design/board-name-tab.test.ts && npx tsc --noEmit` | ❌ W0 (21-04 creates `components/setup/board-name-prompt.test.ts`; the other two exist) | ⬜ pending |
| 21-04-02 | 04 | 2 | R1, R2 | T-21-06 | no Dialog inside `Menu.Popup` (grep); the practice rack's public flags | unit + grep | `node_modules/.bin/vitest run lib/models/rack-stand-in.test.ts && npx tsc --noEmit && grep -c "Dialog" components/setup/rack-card-menu.tsx \| grep -qx 0` | ✅ (exists) | ⬜ pending |
| 21-04-03 | 04 | 2 | R1, R2, R6 | T-21-20 | caption marks as text nodes with `title`; the 306 guard holds; the pinned row lists updated in the same plan | e2e | `PW_PORT=3104 npx playwright test e2e/shop-make-public.spec.ts e2e/board-rack-phone.spec.ts e2e/board-file.spec.ts` | ❌ W0 (21-04 creates `e2e/shop-make-public.spec.ts`; the other two exist) | ⬜ pending |
| 21-04-04 | 04 | 2 | R1, R2, R6, R8 | — | the gate green; five pictures | gate + manual (pictures) | `npx next typegen && npx tsc --noEmit && npm run lint && npm test`; `PW_PORT=3104 npx playwright test e2e/shop-make-public.spec.ts e2e/board-rack-phone.spec.ts e2e/board-file.spec.ts e2e/board-rack.spec.ts e2e/shop-preview.spec.ts` | ✅ | ⬜ pending |
| 21-05-01 | 05 | 2 | R7, R8 | T-21-13 / T-21-12 / T-21-21 | `readDisplayNameInput` on the server (text, trim, 32, blocked words); `auth()` first; the hand-off carries the viewer's own name only; `community-server` imported by nothing under `components/` | unit + grep | `node_modules/.bin/vitest run lib/shop/display-name.test.ts && npx tsc --noEmit && grep -c "resolveCommunityHandoff(" app/layout.tsx \| grep -qx 1` | ❌ W0 (21-05 creates `lib/shop/display-name.test.ts`) | ⬜ pending |
| 21-05-02 | 05 | 2 | R7 | T-21-13 | the refusal line shown with the typed text kept; the field capped at 32; the offer only for premium + brand name + empty field | e2e | `PW_PORT=3105 npx playwright test e2e/shop-display-name.spec.ts` | ❌ W0 (21-05 creates it) | ⬜ pending |
| 21-05-03 | 05 | 2 | R7, R8 | — | the gate green; four pictures | gate + manual (pictures) | `npx next typegen && npx tsc --noEmit && npm run lint && npm test`; `PW_PORT=3105 npx playwright test e2e/shop-display-name.spec.ts` + the existing settings/brand specs | ✅ | ⬜ pending |
| 21-06-01 | 06 | 2 | R2 | T-21-22 | the two paragraphs identical to UI-SPEC § L; "become public again" gone; no new heading | unit (planning-file pin) + grep | `node_modules/.bin/vitest run lib/legal/shop-paragraphs.test.ts && grep -c "become public again" content/legal/terms.md \| grep -qx 0` | ❌ W0 (21-06 creates `lib/legal/shop-paragraphs.test.ts`) | ⬜ pending |
| 21-06-02 | 06 | 2 | R2 | — | the legal pages' headings and table hold; the new leads on the page; the gate; two pictures | e2e + gate + manual (pictures) | `PW_PORT=3106 npx playwright test e2e/legal-pages.spec.ts` | ✅ (exists) | ⬜ pending |
| 21-07-01 | 07 | 2 | R4, R6 | T-21-24 | every litres figure through `formatLitres`; no expected string edited; `lib/export` untouched | unit + grep | `node_modules/.bin/vitest run lib/geometry/summary-line.test.ts lib/geometry/blank-reasons.test.ts lib/geometry/guide-volume.test.ts components/print-sheets components/template && grep -rn "toFixed(1)} L" lib components app --include=*.ts --include=*.tsx \| grep -v lib/geometry/units.ts \| wc -l \| grep -qx 0` | ✅ (all exist) | ⬜ pending |
| 21-07-02 | 07 | 2 | R4 | T-21-24 | the ledger forbids a sixth hand-written litres figure | unit (ledger) + gate | `node_modules/.bin/vitest run lib/units-isolation.test.ts && npx tsc --noEmit && npm run lint` | ✅ (exists) | ⬜ pending |
| 21-08-01 | 08 | 3 | R4, R5 | T-21-03 | the stand-in dead under four cookies in a production build; `/shop` with no `.protect`/`auth`/`notFound`, one clamp `redirect` at most | e2e (prod) + unit | `node_modules/.bin/vitest run lib/auth/open-access.test.ts && npx playwright test -c playwright.prod.config.ts --list e2e/prod/shop-stand-in.spec.ts` (the run itself: `npm run test:e2e:prod` at the Wave 3 merge and in 21-09) | ❌ W0 (21-08 creates `e2e/prod/shop-stand-in.spec.ts`; `open-access.test.ts` exists) | ⬜ pending |
| 21-08-02 | 08 | 3 | R4, R6, R7, R8 | T-21-12 / T-21-01 | Rule 1 / Rule 2 over `components/shop` + `app/shop`; the exact importers of the word list and of every server file; no `sessionClaims` in components; the stand-in JSON free of `user_`/`clerk`/`@`; the preview's text nodes bounded | unit (source contract) + e2e | `node_modules/.bin/vitest run lib/shop/shop-source.test.ts && PW_PORT=3109 npx playwright test e2e/shop-preview.spec.ts --project=desktop` | ❌ W0 (21-08 creates `lib/shop/shop-source.test.ts`) | ⬜ pending |
| 21-08-03 | 08 | 3 | R7, R8 | T-21-01 | `app/actions/display-name.ts` walked for its owner; the four excluded files named with their own proofs; `copy-count.ts` names no `clerkUserId` | unit (source contract) + gate | `node_modules/.bin/vitest run lib/db/ownership.test.ts && npx tsc --noEmit && npm run lint` | ✅ (exists) | ⬜ pending |
| 21-09-01 | 09 | 4 | R1–R8 | T-21-26 / T-21-03 / T-21-14 | the merged branch green on every test; the stand-in dead in production; the migration additive; `lib/export` and `package-lock.json` untouched; the marker local 200 and live 404 | gate (every command, EXIT in its own call) | `npm test && npx tsc --noEmit && npm run lint && grep -ciE 'drop\|rename\|set not null' drizzle/0016_*.sql \| grep -qx 0 && test -z "$(git diff --stat $(git merge-base origin/main HEAD)..HEAD -- lib/export package-lock.json)"` plus `npm run build`, `npm run test:e2e:prod`, the full suite and the marker curls | ✅ | ⬜ pending |
| 21-09-02 | 09 | 4 | R1, R8 | T-21-14 / T-21-15 / T-21-25 | production migrated BEFORE the deploy and read back (`19 of 19`, `6 of 6`, `5 of 5`, `model_ratings`); the founder mark on his account in both instances; the typed `go` | manual (the founder's hands) | — (see Manual-Only Verifications) | n/a | ⬜ pending |
| 21-09-03 | 09 | 4 | R1–R8 | T-21-15 / T-21-26 | pushed only after the typed `go`; the deploy confirmed by `/shop` arriving | marker poll | `test "$(curl -s -o /dev/null -w '%{http_code}' https://www.shaperassistant.com/shop)" = "200" && curl -s https://www.shaperassistant.com/shop \| grep -c "Community Board Shop" \| grep -qvx 0` | ✅ | ⬜ pending |
| 21-09-04 | 09 | 4 | R1–R8 | T-21-11 | the founder's live checks (Hide for him alone); the to-do closed; the records | manual + records | — (see Manual-Only Verifications) | n/a | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

No separate Wave 0: every new test file is created by the task it proves, in the same plan, and the automated command names it. Existing infrastructure (vitest, Playwright, the two configs, the `e2e/prod/` folder, the `e2e/helpers/` idioms) covers the phase. The files marked `❌ W0` above and the plan that writes each:

- [ ] `lib/founder.test.ts`, `lib/shop/rating.test.ts`, `lib/shop/paging.test.ts`, `lib/shop/shop-board.test.ts`, `lib/shop/shop-stand-in.test.ts`, `lib/db/shop-queries.test.ts`, `e2e/shop-home.spec.ts`, `e2e/shop-page.spec.ts`, `e2e/shop-preview.spec.ts`, `e2e/helpers/shop.ts` — 21-01 (R1, R4, R5, R6, R7)
- [ ] `lib/shop/blocked-words.test.ts` — 21-02 (R8)
- [ ] `lib/db/shop-writes.test.ts`, `lib/shop/report-notice.test.ts` — 21-03 (R3, R8)
- [ ] `components/setup/board-name-prompt.test.ts`, `e2e/shop-make-public.spec.ts` — 21-04 (R1, R2, R6, R8)
- [ ] `lib/shop/display-name.test.ts`, `e2e/shop-display-name.spec.ts` — 21-05 (R7, R8)
- [ ] `lib/legal/shop-paragraphs.test.ts` — 21-06 (R2)
- [ ] `e2e/prod/shop-stand-in.spec.ts`, `lib/shop/shop-source.test.ts` — 21-08 (R4, R5, R6, R7, R8)
- [ ] The stand-in seam: `SHAPER_SHOP_STAND_IN=1` in `playwright.config.ts`'s `webServer.env` (21-01); the prod config left without it (asserted by 21-08)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The founder's look at the home shelf (1600 and iPhone), `/shop` (390 and 1600) and the preview for a 6'0" and a 12'0" board (desktop and iPhone) | R4, R5, R6 | design judgement: board above the card's four lines (D-15 said beside), the 142-dot card, the fixed-width swipe row, `☆ Not rated`, TOP VIEW · SIDE VIEW · 2× HEIGHT · BOTTOM with Inter ★/☆ | 21-01 Task 4: the eight `pictures/21-01-*.png`; he types "approved" or what should change — before any Wave 2 plan builds on the card or the preview |
| The pressable stars, `· Your board`, the Report confirm's sentence, Hide as the founder sees it | R3, R8 | design and wording judgement (the Report body dropped "with your account" for D-28) | 21-03 Task 4: five `pictures/21-03-*.png`; "approved" or changes |
| The two Make public rows, the one-way confirm, the refusal in the rename box, the caption marks on a phone | R1, R2, R6 | design and wording judgement | 21-04 Task 4: five `pictures/21-04-*.png`; "approved" or changes |
| The save box's line `Saved boards join the Community Board Shop. Private boards are a premium feature. How the Shop works` under the name field | R2 | Save is signed-in only (`useUser().isSignedIn`) and the browser suite has no Clerk session; the source test `components/setup/board-name-prompt.test.ts` pins the line, its `/privacy` link and its `!premium` condition | 21-09 Task 4 step 4: the founder saves a new board on a free account on the live site, reads the line, follows the link to the Privacy page's Your designs paragraph |
| The COMMUNITY group, the refusal, the brand-name offer, the menu subtitle | R7 | design and wording judgement | 21-05 Task 3: four `pictures/21-05-*.png`; "approved" or changes |
| The two legal paragraphs read as a shaper would | R2 | wording judgement; a change goes into UI-SPEC § L first so the pin stays true | 21-06 Task 2: two `pictures/21-06-*.png`; "approved" or the words to change |
| The founder mark `{"plan":"pro","role":"founder"}` on his user in both Clerk instances, then a fresh sign-in | R8 (D-26) | the Clerk Dashboard has no CLI path we may use on his account; the claim rides in the session token | 21-09 Task 2 (a); read back as `Hide from the Shop` present for him on the live site (Task 4 step 3) and absent for a Pro stand-in in `e2e/shop-preview.spec.ts` |
| `npm run db:migrate:prod` with the check script's read-back before and after | R1 (CLAUDE.md: additive first) | the three commands name an environment file; the sandbox refuses them; production is the founder's | 21-09 Task 2 (b): expect `18 of 19` / `0 of 5` / `model_ratings` missing, then `19 of 19` / `6 of 6` / `5 of 5` / present; outputs pasted into the SUMMARY |
| The typed `go` before the push | all (SPEC prohibition 19) | a human decision by rule | 21-09 Task 2 (c); Task 3 refuses without it |
| The live checks: shelf, `/shop`, a preview and `Sign in to rate` signed out; a rating, Make public and Report signed in; Hide as founder; one email at support@ naming the board and not him | R1–R8 | the live site, his accounts, his inbox | 21-09 Task 4 steps 1–3; "live" or what is wrong |
| A Report email's arrival at support@ with the board's name and id and no reporter | R8 (D-28) | Resend is Production-only (`RESEND_API_KEY` unset in Development); `report-notice.test.ts` pins the body, delivery is proven live | 21-09 Task 4 step 2 |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies (the two founder checkpoints in 21-09 are manual by rule and listed above)
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references (each new test file is written by the task that needs it)
- [ ] No watch-mode flags (`vitest run`, never `vitest`; `playwright test`, never `--ui`)
- [ ] Feedback latency < 21s for every vitest command; browser specs within four minutes; the two-hour suite once
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
