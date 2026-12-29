---
phase: 29
slug: paying-checkout-managing-a-plan-and-the-emails
status: draft
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
# threats_waiting = as audited, four that only the founder's second sitting (plan 29-09) could settle, or his
# production migration before the next push. The sitting settled three on 2026-12-29. The one left (W-1, high) is the migration.
threats_waiting: 1
asvs_level: 1
register_authored_at_plan_time: true
created: 2026-12-28
# Audited at 7d8c0457 on turn-on-pro. The audit was asked for at ebc8d030; the branch moved twice while it ran
# (plan 29-08 merged, then two docs commits). Outside .planning the only differences are plan 29-08's words test
# and pictures spec, and a spacing change in components/billing/plan-return.tsx. Not "verified" until
# W-1 settles.
---

# Phase 29 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Audited by gsd-security-auditor (Fable) at source `7d8c0457` against the phase start `e042f421^` (the range the code
> review used). The register was written at plan time, in the eleven plans' own threat models (29-01 to 29-09, 29-11
> and 29-12; there is no plan 29-10); nothing was added to it here. Fifty threat ids: T-29-01 to T-29-43, T-29-47 to
> T-29-52 and T-29-SC. No plan names a T-29-44, -45 or -46. Audited at ASVS level 1 with the block set at high. Nothing
> was run against Stripe or a database, and no settings file was read. One unit file was run, on one worker:
> `components/billing/phase29-words.test.ts`, 14 of 14 passed.
>
> Short names used below: `billing.ts` is `app/actions/billing.ts`, `account.ts` is `app/actions/account.ts`,
> `route.ts` is `app/api/webhooks/stripe/route.ts`, `billing-writes.ts` is `lib/db/billing-writes.ts`, `reader.ts` is
> `lib/entitlements/reader.ts`. A bare file name such as `checkout.ts`, `sync.ts`, `webhook.ts`, `portal.ts`,
> `move-up.ts`, `end-plan.ts`, `plan-state.ts`, `return-path.ts`, `stripe-client.ts`, `portal-configs.ts`,
> `dev-forward.ts` or `card-failed-server.ts` is the file of that name under `lib/billing/`, and its test sits beside
> it. Other paths are relative to the repo root.
>
> In plain words: a signed-in shaper can buy GOOD or EPIC on Stripe's own page, move up, change the card and cancel,
> all with test money and behind the switch. The page never tells the server who is paying, which price, or how much:
> the account comes from the sign-in, the price from Stripe by its name and checked against the app's own table, and a
> plan unlocks only when the server itself asks Stripe and finds a paid bill. A message from Stripe counts only if
> Stripe signed it, and even then it is used only as a pointer to go and ask Stripe. The yes a shaper gives is written
> down before Stripe is asked for anything that can charge, and is kept when an account is deleted. An account is
> never deleted while its plan could still charge. The key lives in one file and nothing a browser loads can reach it.
> The test-only stand-ins for Stripe answer nothing in a production build. Every safeguard the plans promised for the
> code that is built is in the code. Four safeguards are about things that have not happened yet (the second
> test-money sitting and the real database's migration) and are listed as waiting, not as done.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Browser to the seven billing actions (`billing.ts`) | Which plan (a name), a tick, the version of the words shown, a page to come back to, which Stripe page is wanted, a time zone. Each arrives as `unknown` and is matched against a fixed list | no account, customer, plan, price or amount in; one of Stripe's addresses, the server's own words, or the caller's own plan out |
| Browser to `deleteMyAccount` (`account.ts`) | The typed word; who is asking comes from the session | nothing new in |
| Server to Stripe | The secret key leaves the server only inside Stripe's SDK, from one file | the customer and plan ids from the caller's own record; the account's Clerk id and the consent row's id as marks (see UF-8) |
| Internet to `/api/webhooks/stripe` | Anyone can post; only Stripe's signature over the raw text makes a message real | a signed message in; one of four fixed sentences out |
| A signed message to the account record | Untrusted even when signed: old, repeated or out of order. Only a customer id (or a charge id) is read from it | Stripe's own answer about that customer is what is written |
| Clerk to `/api/webhooks/clerk` | A signed `user.deleted` ends the plan first, then deletes | the account id Clerk's signature vouches for |
| Stripe's page back to the app | The return address can be typed by anyone; `?plan=welcome` only makes the page ask the server | nothing trusted in |
| App to Resend | The founder's note for a new plan, a move up, a cancellation, a refund, a dispute | a shaper's name, email and Stripe customer id, to support@ only, from the live site only |
| Dev cookie to server | The browser suite's stand-in for Stripe is a cookie any browser can send | honoured only outside a production build, with the suite's flag, for a caller with no session |
| A developer's shell to Stripe's sandbox | `scripts/stripe-catalog.ts`, `scripts/stripe-test-checkout.ts`, `scripts/stripe-dev.ts` | test key only; a live key is refused before Stripe's SDK loads |
| Planning pages to the repository | The sandbox record, the walk sheet, the words page, the go-live list | sandbox ids only; no key, secret, link or settings-file name |
| Branch to the live site | Nothing was pushed or deployed by the phase. Migration 0023 must reach production before the next push | at `off` and `interim` no billing action does anything |

---

## Threat Register

| Threat ID | Plan | Category | Severity | Disposition | Mitigation / evidence | Status |
|-----------|------|----------|----------|-------------|------------|--------|
| T-29-01 | 01 | Tampering | high | mitigate | Only the four plans on offer: `checkout.ts:48`, `:164-165`. The price is asked of Stripe by its name and held to the tier table (amount, dollars, period, product): `:129-136`, `:196-197`. The action takes no amount: `billing.ts:431`. Tests `checkout.test.ts:44-45`, `:110`, `:548-587` | closed |
| T-29-02 | 01 | Spoofing | high | mitigate | Each of the seven actions awaits `auth()` first and takes no id: `billing.ts:432`, `:486`, `:520`, `:544`, `:578`, `:617`, `:659`. The customer is the caller's own row's: `checkout.ts:140`, `sync.ts:206-209`. Test `lib/db/ownership.test.ts:220-259` (exactly seven actions, sign-in first, the parameters spelled out) | closed |
| T-29-03 | 01 | Tampering | high | mitigate | `return-path.ts:61-67` (an exact match on eleven pages, else the home page), `:77-85` (the live site, or localhost outside a production build; always the list's own spelling). Used at `billing.ts:447`, `:457`. The mark is never a tier: `return-path.ts:93-95`. Tests `return-path.test.ts:45-78` (thirty hostile pages), `:133-160` (twenty-four hostile sites), `:174` | closed |
| T-29-04 | 01 | Elevation of privilege | high | mitigate | One statement writes the paid columns, `billing-writes.ts:215-270`, called only from `sync.ts:184` with Stripe's own answer. A tier rises only on a paid bill: `plan-state.ts:207-209`. The reader's rule: `reader.ts:171-182`. Tests `plan-state.test.ts:249-292`, `sync.test.ts:158-183`, `purchase-path.test.ts:183-270` | closed |
| T-29-05 | 01 | Tampering | high | mitigate | One customer per account: keys at `checkout.ts:142`, `:149`, and the upsert that keeps the first one stored, `billing-writes.ts:137-146`. A live plan is never sold a second: `checkout.ts:188-191`. Older open checkouts are closed: `:223-228`; the checkout's own key `:219`. The button is dimmed while waiting: `components/billing/agreement-window.tsx:398`, `:410`. Tests `checkout.test.ts:214-263`, `:273-378` | closed |
| T-29-06 | 01 | Information disclosure | high | mitigate | One file makes a client for a request, `stripe-client.ts:341-347`; which key may be used where, `:51-53`; what may be logged, `:56-61`. No other file under `app/`, `lib/` or `components/` reads the key's setting (searched; `dev-forward.ts:417` only judges its kind so the start script can refuse a live one). Tests `stripe-isolation.test.ts:360-379`, `stripe-client.test.ts:20-73`, `:274-278` | closed |
| T-29-07 | 01 | Repudiation | medium | mitigate | The consent row, with the words and their version, is written at `checkout.ts:199-208`, before Stripe is asked at `:219`; `billing-writes.ts:172-186`. Kept after deletion: `lib/db/account-deletion.ts:35-57` holds no delete of it, by the named exception at `lib/db/account-deletion.test.ts:33-34`, `:97-112`. Tests `checkout.test.ts:135`, `:179`, `:187`; `billing-writes.test.ts:143-185` | closed |
| T-29-08 | 01 | Denial of service | low | mitigate | Ten an hour for each account, `checkout.ts:54`, `:194`, counted in SQL at `billing-writes.ts:198-203`, `:340-343`. Tests `checkout.test.ts:521-541`, `billing-writes.test.ts:169-176` | closed |
| T-29-09 | 11 | Elevation of privilege | medium | mitigate | `billing-stand-in.ts:59-61` (not a production build, flag exactly "1"), `lib/billing-stand-in-server.ts:28-34` (then: nobody signed in, the suite's own pretend shaper, a cookie that names a choice exactly). The stand-in's two pages are not found in a real build: `app/test-stripe/page.tsx:34-40`, `app/test-your-plan/page.tsx:31-37`. The flag is set only at `playwright.config.ts:107`. Tests `billing-stand-in.test.ts:88`, `:408-512`; `e2e/prod/billing-stand-in.spec.ts:68-97` | closed |
| T-29-10 | 02 | Tampering | high | mitigate | Manage names no price and has plan changes off: `portal-configs.ts:121-123`, `:263`. Each move-up setup lists two prices: `:126-138`. The app can open a setup only by one of four names, never the old one: `:739-742`. Tests `portal-configs.test.ts:218`, `:222`, `:360`, `:394`, `:759-810`. **One change from the plan's words:** the old `normal` setup turned out to be Stripe's default, which cannot be switched off (29-SANDBOX.md). Quick 261228-gjg turns its plan changes off instead (`portal-configs.ts:545-551`, tests `:843-903`), and `--check` passes with it still on once no plan can be changed in it. The threat is closed; the plan's sentence "`--check` fails while it is live" no longer holds for a default setup | closed |
| T-29-11 | 02 | Tampering | high | mitigate | The key is judged and a live one refused at `scripts/stripe-test-checkout.ts:923-937`, before Stripe's SDK is loaded at `:941`. `--live` is refused by name: `lib/billing/test-checkout.ts:463-465`. Everything Stripe hands back is checked for test data: `scripts/stripe-test-checkout.ts:142-144` and every read after it. Tests `lib/billing/test-checkout.test.ts:1585-1601` | closed |
| T-29-12 | 02 | Information disclosure | medium | mitigate | Only the key's kind is printed, `scripts/stripe-test-checkout.ts:938`; errors go through `redactStripeKeys`, `:978`; the script imports nothing that writes a file (searched), so a portal link is printed and kept nowhere. Test `lib/billing/test-checkout.test.ts:834` | closed |
| T-29-13 | 03 | Information disclosure | medium | mitigate | 29-SANDBOX.md holds no web address (`grep -c "https://"` is 0, the plan's own gate), no key, no signing secret, no Stripe account id and no Clerk id (searched by pattern, at `7d8c0457`, the blank second-sitting section included). It holds sandbox customer ids and one sandbox plan id (`sub_`, line 51): the plan said customer ids only; a sandbox plan id opens nothing without the test key | closed |
| T-29-14 | 03 | Tampering | high | mitigate | Every line on the page runs `scripts/stripe-test-checkout.ts` or `scripts/stripe-catalog.ts`. The first refuses every live key (T-29-11); the second refuses a live key unless `--live` is typed, and `--live` with a test key: `lib/billing/stripe-catalog.ts:173-185`. One line is Stripe's own command-line tool, typed by the founder and signed in to the sandbox only (29-SANDBOX.md, "CLI: yes") | closed |
| T-29-15 | 03 | Repudiation | medium | mitigate | 29-SANDBOX.md, "Moving up": what he saw beside what Stripe reports, with the figures that decided it (7.01, 84.78, 8.99, the unmoved renewal dates), and "Verdicts" | closed |
| T-29-16 | 04 | Spoofing | critical | mitigate | Stripe's own verifier over the raw text: `stripe-client.ts:313-317`. The signature is checked before anything is read, and everything else is 400: `webhook.ts:164-184`. The secret is read per request and goes nowhere else: `route.ts:37-40`. The address is outside the sign-in gate on purpose (`proxy.ts` protects nothing; `lib/auth/open-access.test.ts:187`). Tests `webhook.test.ts:183-233` (no signature, another secret, a changed body, not a signature), `:880-886` | closed |
| T-29-17 | 04 | Tampering | high | mitigate | Five minutes, by the server's own clock: `stripe-client.ts:315`; tests `webhook.test.ts:219-226`. A replay only sets off a fresh read, and an older read never overwrites a newer one: `webhook.ts:350`, `billing-writes.ts:248`. Tests `webhook.test.ts:303-312`, `sync.test.ts:317-331` | closed |
| T-29-18 | 04 | Elevation of privilege | high | mitigate | Only the customer's id is read from a plan message: `webhook.ts:135-138`, `:342-350`; `route.ts:42`. The tier is Stripe's own answer: `sync.ts:175-184`. Tests `webhook.test.ts:274-293` | closed |
| T-29-19 | 04 | Tampering | high | mitigate | `webhook.ts:187-190`. Tests `webhook.test.ts:241-264` | closed |
| T-29-20 | 04 | Denial of service | low | accept | AR-29-01. The reason still holds: nothing is asked of Stripe or the database until the signature has verified (`webhook.ts:164-184` comes before every `deps.sync`, `deps.knownCustomer` and `deps.chargeOf`) | closed (accepted) |
| T-29-21 | 04 | Information disclosure | medium | mitigate | Fixed sentences, and a type that must be a plain name: `webhook.ts:124-126`, `:181-182`, `:309-311`, `:351-353`. The note goes to support@ only: `lib/contact/plan-notice.ts:149`. Tests `webhook.test.ts:233`, `:354`, `:907`; `lib/contact/plan-notice.test.ts:57`, `:67`, `:226`, `:375`. See UF-2 for the customer id the note also carries | closed |
| T-29-22 | 04 | Tampering | high | mitigate | A failed read answers 500 so Stripe sends again: `webhook.ts:349-355`, test `webhook.test.ts:371`. Three other roads read the plan: the way back from Stripe `billing.ts:485-513`, Your plan `:559-563`, a press on Choose `checkout.ts:188-190`. Three days of slack: `reader.ts:137`, `:180` | closed |
| T-29-23 | 04 | Repudiation | medium | mitigate | The note is decided from what the write itself found and changed: `sync.ts:192-200`, `billing-writes.ts:215-270`. A refund's time is one guarded statement that answers the earlier one: `billing-writes.ts:277-291`, used at `webhook.ts:300-305`. Tests `sync.test.ts:372-427`, `billing-writes.test.ts:323-371`, `webhook.test.ts:414-427`. Two real writers were tried on the development database: 61 of 61, twice (29-REVIEW-FIX.md, last section) | closed |
| T-29-24 | 05 | Elevation of privilege | critical | mitigate | `openPortal` takes a page word and a return page and nothing else, `billing.ts:577`; the row is the signed-in caller's own, `:603`; the customer and the plan come from that row alone, `portal.ts:114-131`, `:159`. Tests `portal.test.ts:179-207`, `lib/db/ownership.test.ts:220-259` | closed |
| T-29-25 | 05 | Information disclosure | high | mitigate | **Stripe's portal page:** made on the press `portal.ts:176-190`, handed straight to the browser `components/account/your-plan-page.tsx:170-176`, never stored (no column holds it in `billing-writes.ts`), never logged (`billing.ts:606` logs the error's kind only), never drawn (the page is handed a yes or no, never the address: `billing.ts:220-230`, `:566`). Stripe ends an unused one in five minutes. **Pay Now's bill page is a different case, by the review's corrected reasoning (29-REVIEW IN-02):** `portal.ts:162-165`, `:197-202` answer Stripe's own hosted bill page, which stays good for weeks and lands in the browser's history. It is given only to the bill's own signed-in owner, only while the plan is `past_due`, is never stored or logged, and shows that one bill. Recorded as AR-29-02 | closed (Pay Now accepted) |
| T-29-26 | 05 | Tampering | high | mitigate | `billing.ts:596`, `:604`; `portal.ts:167`. Test `portal.test.ts:166` | closed |
| T-29-27 | 05 | Tampering | high | mitigate | Only the setup marked `manage`: `portal.ts:52`, `:146-148`, `:173`. The request's own shape can open nothing but cancelling: `:58-67`. Tests `portal.test.ts:233-245`, `:339-374`; the setup itself is T-29-10's | closed |
| T-29-28 | 05 | Information disclosure | medium | mitigate | `billing.ts:543-571` (the caller's own row); the stand-in only for a caller with no session, `:330-345` with `lib/billing-stand-in-server.ts:28-34`. Tests `billing-stand-in.test.ts:408-512`, `e2e/prod/billing-stand-in.spec.ts:73` | closed |
| T-29-29 | 05 | Denial of service | low | mitigate | Stripe is asked only when the stored copy is a minute old: `billing.ts:560`, `lib/billing/plan-view.ts:186-196`. The read it sets off has its own limit: `billing.ts:182`, `:502-503`. Test `lib/billing/plan-view.test.ts:390-400` | closed |
| T-29-30 | 06 | Tampering | high | mitigate | `startMoveUp` takes a tick, a version, a return page and a time zone, `billing.ts:658`. The target is the higher plan for the plan's own period, read on the server and held to the tier table: `move-up.ts:126-132`, `:214-240`. Tests `move-up.test.ts:133-141`, `:223`, `:381`, `:797` | closed |
| T-29-31 | 06 | Elevation of privilege | high | mitigate | `plan-state.ts:207-209`. The first sitting chose Stripe's own confirm page (`MOVE_UP_MECHANISM: portal-confirm`), so no step of the app's own was built, and Stripe kept the old plan on a declined card (29-SANDBOX.md). Tests `sync.test.ts:167`, `move-up.test.ts:579` | closed |
| T-29-32 | 06 | Tampering | high | mitigate | The request's key is made from the consent row's id, `move-up.ts:321`; the button is dimmed, `components/billing/agreement-window.tsx:410`; the second press is recorded in 29-SANDBOX.md ("The second confirm charged nothing"). Test `move-up.test.ts:455`. Each press is a new yes with a new key, so the key guards one request sent twice; what charged once with two tabs open was Stripe's own page | closed |
| T-29-33 | 06 | Spoofing | critical | mitigate | `billing.ts:659`, `:684` (the session's own id), `move-up.ts:215` (that account's own row). Tests `move-up.test.ts:514`, `lib/db/ownership.test.ts:259` | closed |
| T-29-34 | 06 | Repudiation | medium | mitigate | The move-up consent row, with the words shown, is written at `move-up.ts:301-310`, before the request at `:321`. Tests `move-up.test.ts:392`, `:431` | closed |
| T-29-35 | 07 | Tampering | high | mitigate | The plan is ended first on both roads: `account.ts:460-464` before `:466`; `lib/clerk-webhook.ts:148-152` (500 so Clerk retries) before `:156`. `lib/account/account-data.ts:155-166`; `end-plan.ts:119-161`, which also refuses on a Preview (`:134`) and when Stripe does not know a customer whose record is still live (`:136-140`, the review's WR-01). There is no third road to a deleted account (searched). Tests `lib/account/account-data.test.ts:387`, `:429`, `:517`, `:533`; `lib/clerk-webhook.test.ts:304-351` | closed |
| T-29-36 | 07 | Elevation of privilege | high | mitigate | `account.ts:453`, `:460`; `lib/clerk-webhook.ts:104` (the signature), `:148` (the id it vouched for). Tests `lib/account/account-data.test.ts:396`, `lib/clerk-webhook.test.ts:406-416` | closed |
| T-29-37 | 07 | Tampering | high | mitigate | `endPlan` is its own dependency, `lib/clerk-webhook.ts:74`. The walk still holds: `lib/db/board-limits-source.test.ts:561-574`, `:685`, `:810-814`, `:853-875` | closed |
| T-29-38 | 07 | Repudiation | medium | mitigate | `lib/db/account-deletion.ts:35-57`; `lib/db/account-deletion.test.ts:33-34`, `:97-112`. The only statement that changes a consent row adds its checkout's id once: `billing-writes.ts:189-195` | closed |
| T-29-39 | 08 | Information disclosure | medium | mitigate | 29-WALK.md, 29-WORDS.md and the go-live to-do hold no key, signing secret, web address or settings-file name (searched by pattern at `7d8c0457`; `grep -c "https://"` is 0 on each, the plan's gate at `29-08-PLAN.md:170`). The production lines carry `<file>`, never a name | closed |
| T-29-40 | 08 | Repudiation | medium | mitigate | `components/billing/phase29-words.test.ts:393-418` holds 29-WORDS.md to the code row for row; run here on one worker, 14 of 14. The agreement's words carry a version, `lib/billing/billing-copy.ts:154`, `:198`, checked at `checkout.ts:167` and `move-up.ts:288` and stored with the yes at `checkout.ts:206`, `move-up.ts:308`; test `phase29-words.test.ts:514` | closed |
| T-29-41 | 08 | Tampering | high | mitigate | The pages are in place: 29-WALK.md `:5-29` and the to-do `:15-28` both open with production's migration 0023 before the next push, the founder's own read-back (17 of 17, 11 of 11, the count one higher) and "no agent does"; the to-do names the signing secret's one place and the no-preview rule at `:62-65`. The step itself has not been taken | waiting (W-1) |
| T-29-42 | 09 | Information disclosure | medium | mitigate | The record was written at `7c3ac165`. Searched 2026-12-29: no web address, key, signing secret, Stripe account id, Clerk id or email address in 29-SANDBOX.md or 29-09-SUMMARY.md | closed (W-2) |
| T-29-43 | 09 | Repudiation | high | mitigate | The record sets what he saw beside what Stripe reports, part by part, says in words where Stripe was not read (part 2's end between the two presses, part 6's renewal day), and lists emails, California and the declined move up as not walked. It ends `WALK: open items` | closed (W-3) |
| T-29-47 | 11 | Tampering | high | mitigate | Kept in the browser at `components/billing/plan-return.tsx:100-108`, read in one place and only ever sent as `returnTo`: `components/billing/agreement-window.tsx:97-99`, `:167`, `:183`. Judged on the server like any other: `billing.ts:457`, `:684`. Test `lib/billing/plan-return-rules.test.ts:225-240` | closed |
| T-29-48 | 11 | Information disclosure | low | mitigate | `billing.ts:519-536`: sign-in first, no parameter, the caller's own record, no write, no Stripe. Test `lib/db/ownership.test.ts:252` | closed |
| T-29-49 | 04 | Tampering | high | mitigate | From the charge to the bill it paid to that bill's plan, and only that plan: `end-plan.ts:90-112`, `stripe-client.ts:187-201`. Two live plans raise a note: `lib/billing/plan-change.ts:92`. Tests `end-plan.test.ts:124-156`, `:364-417` (Stripe's own sandbox answer kept as a file and run through the real lookup), `webhook.test.ts:443`, `:718`. A real refund and a real dispute have not been seen yet: 29-WALK.md part 4 and the go-live list carry them | closed |
| T-29-50 | 12 | Information disclosure | low | mitigate | `card-failed-server.ts:42-47`, `:50-67`: the caller's own record, the stand-in only with no session, a day and a plan's name handed down. Tests `card-failed-server.test.ts:73-148`, `:206` | closed |
| T-29-51 | 12 | Denial of service | low | mitigate | `card-failed-server.ts:52` (a shaper on the free plan costs no second read), `:70` (remembered for the request). Tests `card-failed-server.test.ts:143`, `:219-225` | closed |
| T-29-52 | 09 | Information disclosure | high | mitigate | The code and its tests are in place: the value is asked of Stripe's tool over a pipe and kept in memory, `scripts/stripe-dev.ts:168-170`, `dev-forward.ts:54`, `:97-105`; handed to the app through its settings only, `dev-forward.ts:183-185`, `scripts/stripe-dev.ts:199-202`, `:218`; everything either program prints is filtered, `dev-forward.ts:112-116`; Stripe's tool gets a short list of settings and no key, `:188-222`; no live flag, `:251-253`, `:270-273`, `:285-290`. Tests `dev-forward.test.ts:98-164`, `:256`, `:294`, `:331`, `:610`, `:627`, `:778-788`. Started for real twice on 2026-12-28/29 after `0af5bcad`: the orchestrator's run on port 3105 printed no signing secret, and the founder's run took Stripe's messages all through the sitting (29-SANDBOX.md parts 3 to 7). His own window was not searched; it prints through the same filter. No tracked file holds a signing secret | closed (W-4) |
| T-29-SC | all | Tampering | high | mitigate | `git diff e042f421^ 7d8c0457 -- package.json package-lock.json` is empty across the phase's commits. Stripe's command-line tool is the founder's own install in his home folder (29-SANDBOX.md) and the start script never looks for it among the project's packages. To be looked at once more when plan 29-09 ends | closed |

*Status: open · closed · waiting · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

**Counts:** 50 threats. 49 closed (one of them the accepted T-29-20, one with an accepted part, T-29-25). 0 open. 1 waiting (W-1, the production migration before the next push).

---

## Waiting: what will settle each

As audited on 2026-12-28, none of these was closed, and none was a safeguard missing from code that is built. The second
sitting settled W-2, W-3 and W-4 on 2026-12-29 (the register's rows say how). **Only W-1 still waits.**

| # | Threat | Severity | What is in place today | What settles it |
|---|--------|----------|------------------------|-----------------|
| W-1 | T-29-41 | high | The walk sheet and the to-do both open with the step, the read-back and "no agent does" | The founder runs migration 0023 on production BEFORE this branch is next pushed, and reads back `(17 of 17 columns)`, `(11 of 11 columns)` and `drizzle migrations recorded:` one higher. Then the push. At go-live (Phase 32): the signing secret and the live key in Vercel for Production only |
| W-2 | T-29-42 | medium | The page holds sandbox ids only so far | After the second sitting's record is written: the same search of 29-SANDBOX.md and 29-09-SUMMARY.md for a web address, a key, a signing secret (`whsec_`), a Stripe account id and a Clerk id finds nothing |
| W-3 | T-29-43 | high | The record's shape is laid out part by part, each with "What you saw" and "What Stripe reports" | Each of the nine parts carries Stripe's own read-back beside what he saw, and the page ends `WALK: passed` or `WALK: open items` with every part not walked listed as open, never as passed |
| W-4 | T-29-52 | high | The start script, its helper and their unit tests (111 by the script's own note, read here and not run); a dry run that prints no secret | The founder's first real start at the second sitting: the one "Ready" line appears, no `whsec_` shows in the window or in any file, and the app's own lines show Stripe's test messages being taken |

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-29-01 | T-29-20 | Anyone can post to the webhook address. An unsigned or wrongly signed post is turned away with 400 before Stripe or the database is asked anything, and Vercel's own limits apply to the rest. Checked against the code: still true (`webhook.ts:164-184`) | the founder, via plan approval (plan 29-04's register) | 2026-12-28 |
| AR-29-02 | T-29-25 (Pay Now only) | Pay Now sends the browser to Stripe's own page for one unpaid bill. Unlike the five-minute portal link, that address stays good for weeks and stays in the browser's history. It is handed only to the bill's own signed-in owner, only while the plan is past due, is never stored, logged or drawn by the app, and shows no more than that bill. Update Card is offered first, and the sandbox showed it pays the bill in the same press | the orchestrator, in 29-REVIEW.md's last section (IN-02: "Pay Now stays; Update Card is offered first"). No page read in this audit records the founder's own word on it | 2026-12-28 |

*Accepted risks do not resurface in future audit runs.*

### Review notes the orchestrator accepted (no threat id)

These are from 29-REVIEW.md's last section. Each was checked for whether its reason still holds.

| Note | What it is | Does the reason hold? |
|------|------------|------------------------|
| IN-01 | The new code names the new columns on every signed-in page load, so production must be migrated before the deploy | Yes, and it is now written down where it will be seen: W-1 above |
| IN-04 | The limits on reading a plan, opening a Stripe page and asking about a move up are counted in each server copy's memory (`billing.ts:182-206`) | Yes. The one limit that guards money, ten yeses an hour, is counted in the database (T-29-08) |
| IN-06 | A checkout opened in another tab in the second an account is being deleted can still be paid for 31 minutes; the message then names a customer no account holds and is ignored in silence. The same silence covers Clerk giving up on a `user.deleted` it could not finish | Yes, it is that narrow. But it ends in a charge nobody is told about, and it is not on the go-live list. No page read here records the founder's word on it |
| IN-07 | A move-up yes carries no Stripe id, and the "refunded before" mark goes with a deleted account, so a shaper who deletes and signs up again reads as never refunded | Yes as described. It touches the founder's own rule of one refund per shaper (D-07), which he applies by hand. Not on the go-live list |
| IN-08 | A renewal whose messages are all lost locks a paying shaper three days after the period ends, until Your plan is opened or a later message arrives | Yes: T-29-22's other roads cover it |

---

## New surface with no threat id (unregistered flags)

None blocks. UF-1 to UF-7 are the plans' own summaries' flags; UF-8 to UF-10 were found by this audit.

| # | Where | What | Standing |
|---|-------|------|----------|
| UF-1 | `billing.ts` (`refreshMyPlan`), flagged by 29-01-SUMMARY | It had no limit of its own; each call asks Stripe for one customer's plans | Since limited to 30 in ten minutes for each account, `billing.ts:182`, `:502-503`, in memory (IN-04). Low |
| UF-2 | `lib/contact/plan-notice.ts`, `server-deps.ts:47-52`, flagged by 29-04-SUMMARY | The founder's note carries Stripe's customer id beside the shaper's name and email, and Clerk is asked for that name and email after the request is answered | To support@ only, from the live site only, never logged. On the go-live list under "To keep an eye on". Low |
| UF-3 | `stripe-client.ts:212-222`, flagged by 29-04-SUMMARY | The app can now cancel a plan at Stripe | Reached only from the signed webhook for the charge's own plan (T-29-49) and from the two roads that delete an account (T-29-35). Maps to those two |
| UF-4 | `portal.ts:162-165`, flagged by 29-05-SUMMARY | Pay Now's long-lived bill address | AR-29-02 |
| UF-5 | `stripe-client.ts:243-253`, flagged by 29-05-SUMMARY | One new read from Stripe: a customer's latest bill | The caller's own customer, limited for each account (`billing.ts:220-230`). Low |
| UF-6 | `billing.ts:212-214`, flagged by 29-06-SUMMARY | A time zone named by the browser reaches the server and decides how the renewal day is written in the words stored with a move-up yes | Must be shaped like a zone's name, 64 characters at most; an unknown one is the server's own. It can move the written day by one and changes nothing that is charged. Low |
| UF-7 | `scripts/stripe-test-checkout.ts`, flagged by 29-06-SUMMARY | Two new kinds of request from the sandbox tool (a bill preview; a plan's item moved to another price) | Run by hand, test key and test data only (T-29-11). Low |
| UF-8 | `checkout.ts:111-119`, `stripe-client.ts:137` | The account's Clerk id and the consent row's id are sent to Stripe as marks on the customer, the checkout and the plan. No register row covers what the app tells Stripe about a shaper | An id only, no name or email (test `stripe-client.test.ts:194`), and nothing reads it back to decide whose plan it is. For the privacy page's rewrite in Phase 31. Low |
| UF-9 | `scripts/move-hand-marks.ts:234-257`, `lib/entitlements/move-plan.ts:175` | Plan 29-07 changed the founder's script that takes Pro back so that it can never delete a paying shaper's record: a row with a Stripe customer is kept and only its grant is cleared. No threat id names the script | The guard is in the statements themselves and tested (`lib/entitlements/move-plan.test.ts:273-280`). Nobody has run the script since the change (the go-live list says so). Low |
| UF-10 | `stripe-client.ts:115-124`, `sync.ts:175-184` | The sync still reads "Stripe has no such customer" as "this customer has no plan" and empties the stored copy. That is also exactly what Stripe says to a key of the wrong kind, the lesson of the review's WR-01, which was mended for deleting an account and not here | No way to reach it today: every press that sets off a sync is behind the go-live switch, which is off on a Preview whatever its setting says (`reader.ts:289-290`); a message from Stripe must be signed with the same account's secret; and the keys go on Production only (the go-live list). It would matter the day a sync runs somewhere the switch is not asked. Worth one line on the go-live list, or the same refusal as WR-01. Low today |

---

## Carried notes (no threat id)

- **The branch moved while this audit ran.** It was asked for at `ebc8d030`. Plan 29-08 was merged during it (`41086beb`),
  then `a346e698`, `f240f1a5` and `7d8c0457`. For the first part of the audit the words page, the walk sheet and the go-live
  list were on the agent's branch only, so T-29-39 to T-29-41 were first read there and then read again on the merged
  branch. Every file and line quoted above was read at or after `ebc8d030`; the only source file that changed afterwards
  is `components/billing/plan-return.tsx`, below the lines quoted.
- **What was and was not run.** Nothing was run against Stripe or a database and no settings file was read. The tests
  quoted were read, not run, apart from `components/billing/phase29-words.test.ts` (14 of 14). The review-fix's own run
  of 90 files and 4,522 tests is its claim, not this audit's.
- **A full refund of any one charge ends the whole plan.** That is the rule as built (`webhook.ts:240-245`,
  `end-plan.ts:90-112`), and it follows the bill, so it holds for a move up's small charge too: refunding only the 7.01
  of a move up in Stripe's dashboard ends the shaper's EPIC plan at once and gives nothing back for the month of GOOD
  they paid for. That agrees with D-12 (moving up brings no refund of its own). It is here so the founder knows it
  before he refunds one by hand.
- **Not a security matter, but it stands in the same files:** `29-08-SUMMARY.md` and `29-09-START-SCRIPT.md` both name a
  failing unit test about windows (`components/locks/locks-source.test.ts`) that still needs an owner.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-28 | 50 | 46 | 0 open, 4 waiting (W-1 to W-4) | gsd-security-auditor (Fable), at `7d8c0457` |
| 2026-12-29 | 50 | 49 | 0 open, 1 waiting (W-1) | the orchestrator, from the second sitting's record at `7c3ac165`; not a new audit |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [ ] The four waiting threats settled (W-2, W-3 and W-4 on 2026-12-29; W-1 waits for the production migration)
- [ ] `status: verified` set in frontmatter

**Approval:** pending. Nothing that is built is missing a safeguard. Not verified until the second sitting is recorded and production has migration 0023.
