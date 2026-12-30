---
phase: 31
slug: terms-privacy-a-billing-faq-and-telling-the-shapers
status: draft
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate: high)
threats_open: 0
# threats_waiting = two, T-31-60 (high) and T-31-61 (low). Their safeguard is a test of the built site
# (e2e/prod/launch-day.spec.ts) that is written and has never been run by anyone. The code it tests is in place
# and held by unit tests that pass; the built-site run is what proves it on a real build.
threats_waiting: 0
asvs_level: 1
register_authored_at_plan_time: true
created: 2026-12-30
# Audited at b94853bc on turn-on-pro, against the phase start 46f6ed4f^. The tree was clean. The branch moved once
# while the audit ran: ed36d753, one planning to-do of 20 lines and no code. Not "verified" until the built-site
# suite has run green and the go-live steps at the foot are done.
---

# Phase 31: Security

> **In plain English.** This phase added the words a shaper reads before plans start: the new terms and privacy
> pages (waiting as drafts), a FAQ, a pricing page that can be read but not bought from, a note across the site,
> the launch email and the list it goes to, and the tools for go-live day. Every safeguard the plans promised is in
> the code, 41 of 43 proven by reading the code and by unit tests that pass, and 2 waiting for a first run of the
> built-site test. Nothing is open at or above the blocking level. Seven smaller things were found that the plans
> did not list; none blocks, and one (a list of addresses that can land inside the project by an unusual typed
> path) is worth a two-line fix before the list is made.

## Trust Boundaries

| Boundary | What crosses it | Who is trusted |
|----------|-----------------|----------------|
| A visitor's browser to the site | Page requests, cookies, the browser's own storage, hand-made calls to the billing actions | Nobody: the server decides from its own switch (`SHAPER_TIERS_LIVE`) alone |
| Vercel's settings to the server | `SHAPER_LAUNCH_DAY`, read in one file, shown only as dates the server formats | The founder, who types it |
| The founder's Mac to Clerk | The production key in a file of his own, the list of addresses written outside the project | The founder; no agent runs these commands or reads those files |
| The founder to Resend | The email's two bodies pasted by hand, the list loaded by hand | The founder; the app sends nothing |
| The drafts to the live legal pages | Two days typed on go-live day | The fill command's rules, then the unit suite's guard |

## Threat Register

All 43 are `mitigate`; none is accepted or transferred. Paths are from the project's root. Browser specs (`e2e/...`)
were read, not run, by this audit; the plans' summaries record their passes on the dev server.

| Threat | Sev. | Evidence in the code as it stands | Verdict |
|--------|------|-----------------------------------|---------|
| T-31-01 words drift from the approved page | medium | `lib/launch/words-page.test.ts:102, :111`; held by key in `lib/launch/launch-email.test.ts:53`, `lib/legal/drafts.test.ts:183`, `lib/faq/faq-copy.test.ts:146` | closed |
| T-31-02 seller's name or street address on a planning page | high | `lib/launch/words-page.test.ts:129, :179`; `lib/launch/launch-email.ts:32`; this audit's own search of every added line (see concern 6 below) | closed |
| T-31-03 a promise the app does not keep | high | `lib/launch/words-page.test.ts:129, :140, :210-217` | closed |
| T-31-10 a slot reaching a live legal page | high | `lib/legal/__fixtures__/legal-state.ts:45-56, :69-99`; `lib/legal/drafts.test.ts:55, :73`; `scripts/fill-legal-days.ts:98-103` reads back before `:108-111` writes | closed |
| T-31-11 live pages edited by hand | high | `lib/legal/__fixtures__/legal-state.ts:27-30, :45-56`; `lib/legal/drafts.test.ts:79` | closed |
| T-31-12 a number or rule in the pages that is not the app's | high | `lib/legal/drafts.test.ts:196-365` | closed |
| T-31-13 new terms sooner than the 14 days promised | high | `lib/legal/fill-days.ts:76-101, :152-165`; `lib/legal/fill-days.test.ts:48, :102, :154, :172`; `lib/launch/launch-email.ts:197-219`; `lib/launch/launch-email.test.ts:213` | closed |
| T-31-14 seller's name printed or retyped | medium | `lib/legal/__fixtures__/legal-state.ts:69-99` (line numbers only); `lib/legal/drafts.test.ts:79`; the drafts' lines are the live pages' own, letter for letter | closed |
| T-31-15 the unit suite red on go-live day | medium | `lib/legal/fill-days.test.ts:242`; go-live page `:74-76, :78-105`; scoped unit run green here | closed |
| T-31-16 the drafts served by mistake | low | `lib/legal/drafts.test.ts:129`; `next.config.ts` names only the two live pages | closed |
| T-31-20 a mistyped launch day shown as a wrong date | high | `lib/launch/calendar-day.ts:34-40`; `lib/launch/launch-day.test.ts:90`; `lib/launch/launch-day-source.test.ts:176` | closed |
| T-31-21 the site saying plans started, or a day past | high | `lib/launch/launch-day.ts:62-69`; `lib/launch/launch-day.test.ts:58-98` | closed |
| T-31-22 a visitor's cookie setting the launch day on the live site | high | `lib/launch-day-server.ts:47-50`; `lib/entitlements/reader.ts:453-455`; `lib/launch/launch-day-source.test.ts:101-103, :109-111, :200-207`; `playwright.prod.config.ts:52` | closed |
| T-31-23 the launch-day setting opening payment or a paid feature | high | `lib/launch-day-server.ts:56-61`; `lib/launch/launch-day-source.test.ts:90-92`; `lib/launch/closed-until-launch.test.ts:453-824` | closed |
| T-31-24 the setting's name or value in a file a browser loads | low | `lib/launch/launch-day-source.test.ts:90-92, :105-107`; no public twin of the setting anywhere | closed |
| T-31-25 a FAQ answer that disagrees with the app | high | `lib/faq/faq-copy.test.ts:47-98, :122, :127` | closed |
| T-31-30 an email promising a day or rule the site does not keep | high | `lib/launch/launch-email.ts:183-219`; `scripts/build-launch-email.ts:55-102` (every refusal before the writes at `:82-84`); `lib/launch/launch-email.test.ts:168-213, :269-286` | closed |
| T-31-31 shapers' addresses in the project, a log or a summary | high | `scripts/list-account-emails.ts:36-42, :52-79`; `lib/launch/account-list.ts:100-107, :138-145`; `lib/launch/account-list.test.ts:202-285` | closed at level 1; see NF-1 |
| T-31-32 password digests or other account data in the list | high | `lib/launch/account-list.ts:51-66, :82-85, :95-97` (one column; Clerk's export is not used) | closed |
| T-31-33 the production Clerk key printed or committed | high | `scripts/list-account-emails.ts:45-49`; `lib/entitlements/move-plan.ts:416-458`; `lib/launch/account-list.ts:138-145`; `lib/launch/account-list.test.ts:202-285` | closed |
| T-31-34 email HTML that loads a picture or tracker | medium | `lib/launch/launch-email.ts:117-118, :136-147`; `lib/launch/launch-email.test.ts:132, :139` | closed |
| T-31-35 a made-up Resend step on the sheet | medium | `31-SEND-SHEET.md:176-188`; `31-04-SUMMARY.md:127-137` (Resend's pages were not fetched again here) | closed |
| T-31-36 an offer email with no way to unsubscribe | high | `lib/launch/launch-email.ts:35`; `lib/launch/launch-email.test.ts:132`; `31-SEND-SHEET.md:109-115` | closed |
| T-31-37 seller's name or street address in the email, a sample or the sheet | high | `lib/launch/launch-email.ts:32`; `lib/launch/launch-email.test.ts:122`; neither stands in the samples or the sheet | closed |
| T-31-38 a later email reaching a deleted account or a lost unsubscribe | high | `31-SEND-SHEET.md:149-156` (a step on paper; no code can hold it) | closed |
| T-31-40 a purchase started before launch by calling an action directly | critical | `app/actions/billing.ts:243-245, :588-599, :654-664, :700-710, :724-735, :759-769, :798-810, :850-861`; `lib/launch/closed-until-launch.test.ts:453-824` | closed |
| T-31-41 the launch setting or its cookie opening payment | critical | `lib/entitlements/reader.ts:363-394, :445-450`; `lib/launch/closed-until-launch.test.ts:453-824`; the reader is imported by five pages and nothing else | closed |
| T-31-42 a buying control drawn on the page to be read | high | `components/pricing/pricing-card.tsx:192-194`; `components/pricing/pricing-view.tsx:103, :180`; `e2e/pricing-view-only.spec.ts:200, :448, :457` (read, not run here) | closed |
| T-31-43 half prices or a shaper's own plan on a page all can open | high | `app/pricing/page.tsx:97-102`; `lib/launch/closed-until-launch.test.ts:682-747`; `e2e/pricing-view-only.spec.ts:253, :310` | closed |
| T-31-44 the pricing page naming a day past | high | `lib/launch/launch-day.ts:62-69`; `lib/launch/words-page.test.ts:119`; `e2e/pricing-view-only.spec.ts:273` | closed |
| T-31-45 the page left view-only after launch | medium | `app/pricing/page.tsx:97`; `lib/launch-day-server.ts:57`; `e2e/pricing-view-only.spec.ts:295` (read, not run here) | closed |
| T-31-50 the launch day sent to every browser | low | `app/layout.tsx:213` (one yes or no); `lib/launch/launch-day-source.test.ts:90-92` | closed |
| T-31-51 a foot link to a page that is not found | medium | `components/pricing-footer-link.tsx:21, :31`; `app/faq/page.tsx:32-35`; `e2e/footer-plan-links.spec.ts:99-135` (read, not run here) | closed |
| T-31-52 the root layout's other reads disturbed | high | `app/layout.tsx:123-139`; `lib/entitlements/handoffs.test.ts` and `lib/legal` green here | closed |
| T-31-53 the new yes or no taken for "plans are on" | high | used only at `components/pricing-footer-link.tsx:21, :31` and `components/account/your-plan-page.tsx:170`; `lib/launch/closed-until-launch.test.ts:453-824` | closed |
| T-31-60 a visitor's cookie setting a launch day on the built site | high | `e2e/prod/launch-day.spec.ts` (pld1, pld2) is written and has never been run; the guard itself is T-31-22's | **waiting** |
| T-31-61 the setting's name in a file a browser downloads | low | same spec (pld3, pld4), never run; `lib/launch/launch-day-source.test.ts:90-92` holds the source | **waiting** |
| T-31-62 the window naming a new-terms day the terms do not carry | high | `lib/launch-day-server.ts:70-78`; `lib/legal/fill-days.ts:127-129`; `lib/launch/new-terms-day.test.ts:39-65`; `components/launch/what-changes-window.tsx:65`; `e2e/launch-strip.spec.ts:238, :357` | closed |
| T-31-63 shapers not told on the site before the email | high | `app/page.tsx:108-111`; `app/design/layout.tsx:59-74`; go-live page `:92-93, :107-114` (the order is on paper) | closed |
| T-31-64 unexpected storage breaking the page | low | `lib/launch/strip-dismissal.ts`; `lib/launch/strip-dismissal.test.ts:49-108` | closed |
| T-31-65 the strip crowding a phone or the printed form | medium | `components/launch/launch-strip.tsx`; `e2e/launch-strip.spec.ts:397, :543` (read, not run here) | closed |
| T-31-66 a secret or a person's details on the walk sheet or go-live page | high | searched both for the shapes of a key, a signing value, a database address and an outside email address: none; see NF-5 for a folder path | closed |
| T-31-SC a package installed | high | `package.json` and `package-lock.json` unchanged from `46f6ed4f^` to `b94853bc` | closed |

## Waiting: what will settle each

| Id | Threats | What settles it |
|----|---------|-----------------|
| W-1 | T-31-60, T-31-61 | `npm run test:e2e:prod` green, with `e2e/prod/launch-day.spec.ts` pld1 to pld4 in it, before the push. If pld2 fails (the cookie changes what the built site shows), that is a blocker: stop and do not push. |

## Accepted Risks Log

None. No threat in the register is accepted or transferred.

### Review notes (31-REVIEW.md, with its "Fixes")

All eleven findings are mended in the code as it stands: CR-01 (`0a8563ee`), WR-01 (`63bdd21f`), WR-02
(`bb10ef90`, `701adbfa`), WR-03 (`a8ac0632`), WR-04 (`e27657b5`), IN-01 (`2d5c7362`), IN-02 (`1b12ccc7`), IN-03
(`e1573595`), IN-04 and IN-06 (`ebee8bb8`), IN-05 (`5962b5fa`). Each was read in the code, not taken from the page.

## New surface with no threat id (unregistered flags)

The seven summaries' "Threat Flags" all say none. These were found by this audit. None blocks.

| Id | Sev. | What, where, a way it happens, the smallest fix |
|----|------|--------------------------------------------------|
| NF-1 | low | **The list of addresses can be written inside a project by one unusual typed path.** `scripts/build-launch-email.ts:39-44` folds any `..` away before it follows a link; the computer follows the link first. So `--out <folder>/<a link into a project>/../list.csv` passes the check at `scripts/list-account-emails.ts:37` and the file is written in the project at `:74`, while `:75` prints the place as typed. Shown here with a made-up project, a made-up list and a made-up Clerk client in the temp folder. A plain place inside a project, and one reached through a link with no `..` after it, are refused correctly. It takes the founder typing such a path, and the sheet's own line (`~/Downloads/early-users.csv`) is safe. **Fix:** refuse a typed place that holds a `..` part, in `placeRefusal` and for the email's folder, and add that case to `lib/launch/launch-email.test.ts:308`. |
| NF-2 | low | **A production marking run is held to the promised days only when the option is typed.** `lib/entitlements/early-users-plan.ts:428-433`; `scripts/mark-early-users.ts:235-248`. On launch day at 1 in the morning in California, with `--promised-launch-day` left off the line, the run is accepted and the free month's last day in Hawaii is a day short of what the email said; with the option typed, the same run is refused (tried here on the pure rule). The go-live page `:130` carries the option. **Fix:** refuse `--production` with `--launch-at` or `--move-launch-to` when no promised day is typed, or keep to the page's line. |
| NF-3 | info | **The fill command writes the two live pages one after the other** (`scripts/fill-legal-days.ts:109-110`). If the second write fails, the terms are new and the privacy page old. The unit suite's guard catches that before a push (`lib/legal/drafts.test.ts:97`). **Fix:** none needed; or write both under spare names and rename. |
| NF-4 | info | **An address that starts with `=`, `+`, `-` or `@` is kept in the list** (`lib/launch/account-list.ts:82-85`; quotes, commas and spaces are left out). It only matters if the file is opened in a spreadsheet, where such a cell can run as a formula. **Fix:** load the file straight into Resend as the sheet says and never open it in a spreadsheet; or leave such addresses out and count them. |
| NF-5 | info | **A folder path that holds the founder's Mac login** (his surname in small letters) stands at `31-SEND-SHEET.md:10`, `31-WALK.md:116` and line 3 of `shots.mjs` inside `launch-email/build-scripts.tar.gz`. The surname is already on the public terms page. **Fix:** write the path from `~`. |
| NF-6 | info | **A mistyped launch-day setting writes one fixed line to the log on every page request** until it is corrected (`lib/launch-day-server.ts:53, :59`). It names no value. Noise only. |
| NF-7 | info | **The founder's own sitting leaves two files in Downloads**: the production Clerk key and the list of every shaper's address (`31-SEND-SHEET.md:44-65`). The sheet says to delete both; nothing in code can hold that. |

## What was tried beyond the register

1. **Buying while plans are off or at interim.** All seven billing actions ask the server's own switch first and
   answer "not open" before any Stripe client is made, at off, at interim and on a Preview. This phase changed no
   file under `app/actions`, `app/api`, `lib/billing`, `lib/db`, nor `proxy.ts` or `next.config.ts`, and none of the
   22 merges in the range carries a change of its own. The launch-day setting has one reader, which answers words and, with
   plans on, nothing. The view-only pricing page draws a line of words where a paid card's button would be, marks
   nobody's plan and asks nothing about the reader. Setting the launch day switches nothing on.
2. **The two stand-in cookies on production.** Both are opened only when the build is not a production build and
   the picker's setting is `1`; a unit test proves a production build never opens the cookie jar
   (`lib/launch/launch-day-source.test.ts:200-207`). The built-site suite's own settings hold no picker and no
   launch day (`playwright.prod.config.ts:52`). The built-site proof is W-1.
3. **The list and the email.** With made-up people and a made-up client: no `@` and no part of the key in any
   printed line, in a look, a refusal, a failure or a good run; a missing key file never falls back to the shell's
   key; `--out` twice, an existing file, a missing folder, a place in the project and a place reached through a link
   are refused before Clerk is asked; a hanging link is refused at the write. Neither command nor anything under
   `lib/launch` reaches the network, sends mail or starts another program. The made email has ten plain tags and
   three links: the pricing page, the terms and Resend's unsubscribe marker.
4. **Refusals before writes.** The fill command, on a scratch copy: twelve odd lines (a repeat, `--check` as a
   day's value, the `=` form, a trailing space, an unknown option, markdown as a day, days too soon, too late and
   in the wrong year) each refused with both live pages untouched; `--check` in any position writes nothing. The
   marking command's option reader, on sixteen forms of `--promised-launch-day`: taken first or last on the line;
   refused for a repeat, a missing value, the `=` form or a malformed day; a day in the year 0001 passes the
   reader and is refused by the verdict, before the one database write at `scripts/mark-early-users.ts:328`.
5. **Fixed copy and validated days.** Thirteen odd values for the setting or cookie (a leading space, a line end,
   markup, a cookie tail, other alphabets' digits, a number, a list) give no notice at all; only an exact
   `YYYY-MM-DD` real day from 2026 to 2099 becomes dates, and those are formatted by the server. The browser's
   put-away mark is only compared. No page in the phase asks to be cached, and each reads the visitor's cookies.
6. **The seller's name and street address**, checked without printing either: over every added line of 170
   commits and the phase's files as they stand. The name stands only on lines identical to the live pages' own,
   at `content/legal/drafts/terms.md:6, :101`, `content/legal/drafts/privacy.md:10, :93` and the same lines of
   `words/terms-draft.md` and `words/privacy-draft.md`. No street address, box or unit number, or phone number
   stands in any file of this phase. The only postal line is the ruled one, "Oceanside, CA 92054 USA". The two live
   pages did not change in this phase. No picture was added.

## What could not be verified without production or a built site

- W-1: the built-site test has never run.
- That `SHAPER_LAUNCH_DAY` is set for Production alone, and never for Development or Preview.
- That the new-terms line shows on the live site (the terms file must be packed with every route).
- Whether Clerk's own library prints anything of its own when a request fails.
- Resend's side: the unsubscribe marker in a pasted message, unsubscribed marks kept when a list is loaded again,
  and whether its opt-in rule applies.
- Whether the production list holds test or banned accounts.
- That the key file and the list are deleted after the sitting.

## Security Audit Trail

| Date | Auditor | At | What was run | Result |
|------|---------|----|--------------|--------|
| 2026-12-30 | gsd-security-auditor (Fable) | `b94853bc` | `npx vitest run lib/launch lib/legal lib/faq components/site-footer.test.ts components/legal/legal-document.test.ts lib/auth/open-access.test.ts lib/entitlements/early-users-plan.test.ts lib/entitlements/early-users-source.test.ts --maxWorkers=2` | exit 0; 23 files, 865 tests passed |
| 2026-12-30 | same | `b94853bc` | `npx vitest run lib/billing/stripe-isolation.test.ts lib/entitlements/switch-source.test.ts lib/entitlements/server-trust.test.ts lib/entitlements/handoffs.test.ts components/pricing/pricing-source.test.ts lib/db/ownership.test.ts components/locks/locks-source.test.ts lib/billing/billing-copy.test.ts components/billing/phase30-words.test.ts components/billing/phase29-words.test.ts lib/entitlements/purity.test.ts lib/pricing --maxWorkers=2` | exit 0; 14 files, 645 tests passed |
| 2026-12-30 | same | `b94853bc` | Two scratch probes outside the project (`npx --no-install tsx`), calling the commands' own functions with made-up input, a made-up client and scratch folders in the temp folder | exit 0 both; findings NF-1, NF-2, NF-4 |

No browser test, dev server, build, launch command or outside service was run. No settings file was read, listed
or named. Nothing in the project was changed but this page, which is not committed.

## Sign-Off

- [x] Every threat in the register has a verdict (41 closed, 2 waiting, 0 open)
- [x] `threats_open: 0` at the blocking level (high)
- [x] W-1: `npm run test:e2e:prod` at `16f3c4fe`, 2026-12-30: `EXIT 0`, 127 passed, 17 skipped; pld1 and pld2 on three devices, pld3 and pld4 on the desktop. T-31-60 and T-31-61 are closed
- [x] NF-1, NF-2 and NF-5 fixed by the orchestrator after the audit, 2026-12-30: a place typed with `..` in it is refused by both commands; on
  production a marking run that writes a launch moment is refused without `--promised-launch-day` (a look, `--check`, may go without it, because
  the first look is run days before launch); the two pages write the folder from `~` (the archived `shots.mjs` is left as it was). `tsc` 0, lint 0,
  `npx vitest run lib/launch lib/entitlements lib/legal --maxWorkers=3`: 36 files, 2,307 passed.
- [x] NF-3, NF-4, NF-6 and NF-7 left as they are: the guard, the send sheet's own steps, or noise only
