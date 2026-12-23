---
phase: 26
slug: pro-files-built-on-the-server
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
register_authored_at_plan_time: true
created: 2026-12-23
---

# Phase 26 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Audited by gsd-security-auditor (Fable) at HEAD `cc8650c1` against the phase start `5910f8af`, after both passes of
> the code review's fixes (`26-REVIEW.md`, `26-REVIEW-FIX.md`: the blocker CR-01, four warnings, six notes). The
> register was written at plan time, in the nine plans' own threat models; nothing was added to it here. Paths are
> relative to the repo root; "CL" is `.planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md`,
> the one go-live page both phases share. Audited at ASVS level 1 with the block set at high.
>
> In plain words: the server now makes the STEP file, the 3D .dxf, the One Long Sheet and the .brd, and hands each
> only to a shaper whose plan includes it. Every safeguard the plans promised is in the code, and the code review's
> fixes made the server harder to tie up without loosening any of them.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Browser → `/api/pro-files` | The page names a kind of file and sends a board. It never says who it is, what plan it has, or which logo to print | four fields: kind, system, a one-tap token, the board's settings |
| Another site → `/api/pro-files` | A page elsewhere can post a form from a signed-in shaper's browser | refused before the plan is asked |
| Server → the account record | The one source of a plan; the read can fail, and a failed read is never guessed | account id, tier |
| Server → `pro_file_events` | The 25-an-hour count for a signed-in shaper; the read can fail | account id, kind of file, time; never a board |
| Server's memory → signed-out counts | A signed-out visitor's 25 an hour, and every caller's failed builds, counted per server copy | internet address or account id, for an hour, never saved or logged |
| Route's answer → browser | A file name made from a board's name goes into a header; a short-lived cookie any page script can read tells the page what happened | file bytes; a code or counts, never the account |
| Server → the file-making helper | Each file is made in a helper thread that is stopped after 15 seconds (added by the code review) | the checked board, the shaper's own logo (long sheet only) |
| Dev cookies → server | The tier picker's view and the test stand-in are cookies any browser can send, including at production | honoured only outside a production build |
| Vercel settings → the go-live switch | `SHAPER_TIERS_LIVE`: exactly `1`, exactly `interim`, or today's site; always today's site on a Preview | one setting, server only |
| The built app → browser | Whatever is in the browser's files a free shaper has, whatever the server refuses | no code that builds a Pro file |
| Test suite and checklist → go-live | A failing test explained away, a gate called passed, or a step typed out of order reaches real shapers | the founder's own typed commands |
| A Preview deployment → the production database | The private copy reads and writes real shapers' data | the founder's own account and board |

---

## Threat Register

| Threat ID | Plan | Category | Severity | Disposition | Mitigation / evidence | Status |
|-----------|------|----------|----------|-------------|------------|--------|
| T-26-01 | 01, 02 | Elevation of privilege | high | mitigate | `lib/pro-files/serve.ts:171-181` (the plan is asked of the one reader; 401 signed out, 403 signed in, before any builder); `lib/pro-files/protocol.ts:34-39` (each kind's own feature); tests `lib/pro-files/serve.test.ts:212-241`, `tier-matrix.test.ts:201-259`, `:366-402`; browser `e2e/pro-file-route.spec.ts:141`, `e2e/pro-file-kinds.spec.ts:190`, `e2e/prod/pro-file-route.spec.ts:38-48` | closed |
| T-26-02 | 01, 04, 05 | Elevation of privilege | high | mitigate | Server reads four fields and no fifth: `lib/pro-files/request.ts:115-132`; page sends four fields, both ways of saving: `components/pro-files/pro-file-delivery.ts:164-171`; pinned by `lib/pro-files/route-source.test.ts:91-175`, `request.test.ts:57`, `serve.test.ts:604`, `lib/entitlements/server-trust.test.ts:913` | closed |
| T-26-03 | 01 | Information disclosure | high | mitigate | `serve.ts:171-178` (a plan that could not be read, or a read that throws, is 503 before the first look at what the plan includes at `:181`; the later look at `:234` is after it too); tests `serve.test.ts:188-210`, `route-source.test.ts:207-216`; the scan with invented offenders `lib/entitlements/server-trust.test.ts:877-978` | closed |
| T-26-04 | 01 | Denial of service | medium | mitigate | `request.ts:100-103` (a request that says it is over 128 KB is refused unread), `:69-92` (a counting reader stops the moment the limit is passed), parsed only at `:115`; `protocol.ts:129`; tests `request.test.ts:66-93`, `serve.test.ts:269` | closed |
| T-26-05 | 01 | Tampering | medium | mitigate | `serve.ts:205-213` (`buildSnapshot` then `parseSnapshot`, the save's own check); a board's name reaches a file name only through `boardFileStem`: `lib/export/cad-files.ts:40`, `:63`, `lib/export/brd.ts:769`, `components/template/build-long-sheet-pdf.ts:258`, `lib/models/board-file.ts:104-111`; test `serve.test.ts:296-309`. Added by the review: `lib/pro-files/drawable.ts:41-50` called at `serve.ts:215-219` | closed |
| T-26-06 | 01, 02 | Denial of service | medium | mitigate | 25 an hour: `serve.ts:198-202`, `cap.ts:76-91`, `cap-store.ts:30-46`, `visitor-cap.ts:36-45`; one file at a time per caller: `serve.ts:191-192`, `:261-263`; counted only once made: `serve.ts:249-257`; the route's 120 s: `app/api/pro-files/route.ts:43`. Added by the review: a 15-second limit on every build (`build-in-worker.ts:32-34`, `build-limit.ts:108`) and a limit of 20 failed builds an hour (`failed-builds.ts:50-65`, `serve.ts:195`). Tests `cap.test.ts:37-179`, `serve.test.ts:359-548`, `:684-818`, `build-limit.test.ts:72-161`; browser `e2e/pro-file-route.spec.ts:192` | closed |
| T-26-07 | 01, 02 | Tampering | medium | mitigate | `lib/pro-files/headers.ts:36-44` (a plain ASCII copy plus the RFC 5987 encoded name), `:75-76` and `:117-119` (`no-store`, `nosniff`); tests `headers.test.ts:43-99`, `:132`; browser `e2e/pro-file-kinds.spec.ts:214`, `e2e/pro-files.spec.ts:448` | closed |
| T-26-08 | 01 | Information disclosure | medium | mitigate | `serve.ts:222-236` (the logo is read on the server, for the long sheet only); `lib/brand-server.ts:71-88` (read with the session's own account id); tests `serve.test.ts:558-632` (a logo in the body changes nothing, `:604`); browser `e2e/pro-file-route.spec.ts:81` | closed |
| T-26-11 | 01, 04 | Information disclosure | low | mitigate | `headers.ts:47-49` (`Path=/; Max-Age=60; SameSite=Lax`, `Secure` over https); `protocol.ts:84-95` (a code or counts, nothing else), `:51` (the token is 16 hex characters); the page removes it once read: `pro-file-delivery.ts:150-161`, `:285-288`; tests `headers.test.ts:101-110` | closed |
| T-26-12 | 01 | Tampering | medium | mitigate | `request.ts:37-49`; `serve.ts:163`, ahead of the plan being asked at `:173`; tests `request.test.ts:182-209`, `serve.test.ts:261`; browser `e2e/pro-file-route.spec.ts:141` | closed |
| T-26-13 | 01 | Elevation of privilege | high | mitigate | `lib/brand/brand-stand-in.ts:28-30`; `lib/entitlements-server.ts:90-93`, `:124-129`; `lib/entitlements-server.test.ts:473`; the production build is sent the stand-in's cookie and answers 401: `e2e/prod/pro-file-route.spec.ts:34-48` | closed |
| T-26-14 | 01 | Denial of service | low | accept | AR-26-01 (the founder's ruling D-17, `26-CONTEXT.md:89`). As built: `cap.ts:82-88` makes the file when the count cannot be read; the plan check still refuses, `serve.ts:171-178` | closed |
| T-26-15 | 01 | Information disclosure | medium | mitigate | `lib/db/account-deletion.ts:54-55` (the sixth statement in the one batch); `lib/db/account-deletion.test.ts:49-79` (fails if a table with an owner column is left out); `lib/clerk-webhook.ts:130-136` | closed |
| T-26-16 | 02 | Tampering | medium | mitigate | `lib/pro-files/bytes-identity.test.ts:80-258` (84 .brd files, 19 STEP and 19 .dxf, against digests of the browser's own files), `long-sheet.test.ts:56-84` (163 sheets), `lib/pro-files/__fixtures__/browser-file-digests.json`; through the helper thread `build-limit.test.ts:144`; from the built server `e2e/prod/pro-file-route.spec.ts:51-76` | closed |
| T-26-17 | 02 | Denial of service | medium | transfer | Streamed with no length: `headers.ts:52-79`; proven on this machine by `e2e/pro-file-kinds.spec.ts:161` and `e2e/pro-files.spec.ts:510`. Vercel's own side is handed to the founder's Preview look: D-18 (`26-CONTEXT.md:90`), CL step 6 (`:139-163`), CL `:402-403` | closed (handed over in writing; the look itself is still to do, note 1a) |
| T-26-20 | 03 | Elevation of privilege | high | mitigate | `lib/entitlements/reader.ts:178-183` (exact texts, nothing trimmed or folded); `reader.test.ts:333-357` (21 wrong spellings all read as today's site); `lib/entitlements-server.test.ts:349` | closed |
| T-26-21 | 03 | Elevation of privilege | high | mitigate | `reader.ts:179`; `reader.test.ts:359-370`; `entitlements-server.test.ts:341` | closed |
| T-26-22 | 03 | Elevation of privilege | medium | mitigate | `reader.ts:130-139` (`:136`: a new board starts private only on the record's own high grant); `reader.test.ts:257-275` (no record, low, ended high, unknown text) | closed |
| T-26-23 | 03 | Elevation of privilege | high | mitigate | `lib/entitlements-server.ts:105-129` (signed in is the session's account id, or the stand-in outside a production build); `entitlements-server.test.ts:277-320`; `reader.test.ts:290` | closed |
| T-26-24 | 03, 06 | Elevation of privilege | high | mitigate | `reader.ts:186-188`; `entitlements-server.ts:79-87`; `components/app-settings-dialog.tsx:82`, `:400`; `entitlements-server.test.ts:423`; the production build draws no picker and carries none of its code: `e2e/prod/tier-picker.spec.ts:59-118` | closed |
| T-26-25 | 03 | Information disclosure | medium | mitigate | `lib/entitlements/switch-source.test.ts:176-266` (one server file reads the setting; no public twin); `lib/pro-files/route-source.test.ts:246-274` | closed |
| T-26-26 | 03 | Tampering | high | mitigate | `reader.ts:131` (signed out is exactly today's visitor); `reader.test.ts:277-288` (feature for feature); `entitlements-server.test.ts:277`; `tier-matrix.test.ts:245` | closed |
| T-26-27 | 06 | Elevation of privilege | low | accept | AR-26-02. As built: `components/tier-picker.tsx:51-53` writes one session cookie and nothing else | closed |
| T-26-30 | 04, 05 | Elevation of privilege | medium | mitigate | Long sheet: `components/template/export-preview-dialog.tsx:301`, `:338-342`, `:506`, `:542`. CAD buttons: `components/3d/three-d-screen.tsx:563`, `:388`, `:696`. The server decides again: `serve.ts:181`. Tests `lib/export/pro-files-source.test.ts:689-727`; browser `e2e/long-sheet.spec.ts:233`, `:634`, `e2e/pro-files.spec.ts:223` (see note 8 on the words) | closed |
| T-26-31 | 04 | Tampering | low | mitigate | `components/pro-files/pro-file-delivery.ts:74-84` (read only behind the literal production check; either value only changes how the same file is saved) | closed |
| T-26-32 | 04, 05 | Denial of service | medium | mitigate | The route is asked only inside a press: `export-preview-dialog.tsx:511`, `three-d-screen.tsx:405`, `:651`; the old background build is gone: `pro-files-source.test.ts:733-742`; browser `e2e/long-sheet.spec.ts:266`, `e2e/pro-files.spec.ts:253` | closed |
| T-26-33 | 05 | Tampering | medium | mitigate | `three-d-screen.tsx:372-384`, `:410`, `:618-629`, `:653` (a late answer and a held file are dropped on a board change); browser `e2e/pro-files.spec.ts:409`, `e2e/pro-file-kinds.spec.ts:141` | closed |
| T-26-34 | 05 | Tampering | low | mitigate | `three-d-screen.tsx:664-680` (bytes that cannot be read end in the failed line); the bytes come from the app's own route, same origin: `pro-file-delivery.ts:193-199` | closed |
| T-26-40 | 07 | Elevation of privilege | high | mitigate | `lib/export/pro-files-source.test.ts:35-49`, `:470-507`, `:530-672` (the walk, with invented roads); the built files searched: `e2e/prod/pro-files-chunks.spec.ts:100-175`; at HEAD only `app/api/pro-files/route.ts` imports server Pro-file code | closed |
| T-26-41 | 07 | Elevation of privilege | medium | mitigate | `lib/export/brd-split.test.ts:99-164`; type-only imports told apart: `pro-files-source.test.ts:584-614` | closed |
| T-26-42 | 07 | Tampering | medium | mitigate | `pro-files-source.test.ts:471-476`, `:479`, `:497`, `:511`, `:641-656`; each marker must be found on the server side: `e2e/prod/pro-files-chunks.spec.ts:115-124` | closed |
| T-26-43 | 07 | Denial of service | low | mitigate | `pro-files-source.test.ts:58-71`, `:510-528` (the free prints and the app's own board file must stay reachable) | closed |
| T-26-50 | 08 | Repudiation | medium | mitigate | `26-IPHONE-TESTS.md` (measured first: `:8-50`; the 17, one row each: `:51-80`; the founder's four checks: `:107` on); commit `5a90959c` (the measurements) before `5f8fda73` (the changes); CL "On your iPhone" `:206-219` (see note 6) | closed |
| T-26-51 | 08 | Tampering | medium | mitigate | commit `5f8fda73` touches two spec files and the write-up only; `26-08-SUMMARY.md` "Test counts" (38 tests before and after, skips unchanged, the other two projects green); `e2e/tip-below-center.spec.ts` untouched | closed |
| T-26-60 | 09 | Denial of service | high | mitigate | CL `:67-72` (the order), steps 1 to 10 `:74-204`, each with the line to match and a stop (`:5`, `:105`, `:159`) | closed |
| T-26-61 | 09 | Elevation of privilege | medium | mitigate | CL `:28-49` (the three values written out, a Preview ignores the setting, unset is today's site), `:179-185`; the code agrees: `reader.ts:178-183` | closed |
| T-26-62 | 09 | Information disclosure | high | mitigate | CL `:51-65`, `:162`, `:175-177` (deleted before the push, never a name Next reads, deleted first if the Preview look runs long); the page shows `<file>` and holds no key or address | closed |
| T-26-63 | 09 | Repudiation | medium | mitigate | commits `1dd83d86` and `8ef0f084` touch the checklist only; every baseline picture is identical to the phase start at HEAD; CL "Proven on development (Phase 26)" `:354-412` names both expected iPhone failures (see note 2) | closed |
| T-26-64 | 09 | Tampering | low | accept | AR-26-03 | closed |
| T-26-SC | 01 to 09 | Tampering | high | mitigate | `package.json` and `package-lock.json` are identical between the phase start `5910f8af` and HEAD `cc8650c1`, review fixes included (the comparison prints nothing) | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

40 threats: 36 mitigate, 3 accept, 1 transfer. All closed. No threat is open at any severity.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-26-01 | T-26-14 (plan 01) | If the 25-an-hour count cannot be read from the database, the file is made anyway. The count protects the server from abuse; it does not decide who may have a file. The plan check still refuses when it cannot be read | the founder's ruling D-17 (`26-CONTEXT.md:89`); planned at 26-01 | 2026-12-23 |
| AR-26-02 | T-26-27 (plan 06) | The tier picker is development-only by construction: dead in a production build, it sets one session cookie, writes nothing to the account, and changes only what that one browser on that machine is shown | planned at 26-06; recorded by the orchestrator | 2026-12-23 |
| AR-26-03 | T-26-64 (plan 09) | The Preview look runs against real data, with the founder's own account and his own board. The files are read-only products of a board; the count's table gains a handful of his own rows | planned at 26-09; the look is the founder's own step (D-18) | 2026-12-23 |

*Accepted risks do not resurface in future audit runs.*

---

## What the code review's fixes changed

The review found that a tiny request from anyone could keep the server's .brd writer running for minutes (CR-01). All
three layers of its fix are in the code, and none loosens a safeguard in the register.

| Fix | In the code | What it means for the register |
|-----|-------------|--------------------------------|
| CR-01, step 1: a board no file can be drawn from is refused before any writer runs | `lib/pro-files/drawable.ts:41-50`, called at `lib/pro-files/serve.ts:215-219`; tests `drawable.test.ts:43-119`, `serve.test.ts:313-327` | adds to T-26-05 and T-26-06; the save's own check is untouched, so no saved board is refused on reopening |
| CR-01, step 2: every file is made in a helper thread that is stopped after 15 seconds | `lib/pro-files/build-in-worker.ts:28-39`, `build-limit.ts:84-131`, `build-worker.ts:21-29`, `builders.ts:21-32`, `app/api/pro-files/route.ts:53`; tests `build-limit.test.ts:53-161` (the reviewer's own runaway board is stopped, and the main program stayed free) | adds to T-26-06. The same four writers run, so T-26-16 holds; the route's 120 s stays for the download |
| CR-01, step 3: 20 failed builds in an hour and the caller is refused for a while | `lib/pro-files/failed-builds.ts:50-65`, `serve.ts:195`, `:217`, `:244`; tests `serve.test.ts:684-818` | adds to T-26-06; a failed file still uses none of a shaper's 25 (D-08) |
| WR-01: while one file is being made the other two buttons wait | `components/3d/three-d-screen.tsx:609`, `:632`, `:707`, `:711` | page-side only; the server's one-at-a-time rule is unchanged |
| WR-02: a sign-in that has just gone stale reads "try again" and is renewed at once | `components/pro-files/pro-file-copy.ts:52-66`, `:77-79`, `components/pro-files/use-refresh-sign-in.ts:28-41` | decides nothing about who gets a file; see note 8 |
| WR-03: a long sheet never leaves without the shaper's logo when two plan reads disagree | `serve.ts:231-234` | one more look at the plan, used only to refuse, placed after the "could not be read" stop (T-26-01, T-26-03 unchanged; pinned by `serve.test.ts:229-241`, `:567`) |
| WR-04: a refused .brd has its own locked line | `three-d-screen.tsx:660`; `components/3d/brd-refusal-words.test.ts` | words only; see note 7 |
| IN-01: the log says which kind of file failed and why | `serve.ts:128-137`, `build-limit.ts:62-65` | the reason is a few fixed words or an error's class name (letters and digits, 40 at most): never a board, an account or an error's own message |
| IN-03: the count's check script runs on the development database only | `lib/pro-files/cap-check-guard.ts:36-57`, `scripts/check-pro-file-cap.ts:57-66` | stops before it connects anywhere else; never prints a setting |
| IN-05: the Privacy page says what making a file sends and keeps | `content/legal/privacy.md:24`, `:48`; `lib/legal/pro-files-paragraph.test.ts` | each sentence matches the code (T-26-15's deletion included); a first draft for the founder's own words |
| IN-02, IN-04, IN-06 | `components/pro-files/pro-file-delivery.ts:119`, `:313-321`; `export-preview-dialog.tsx:541` on | page-side waits and words; no safeguard involved |

---

## Carried notes (no threat id)

1. **Still the founder's own, before go-live.** None is an open threat; each is something only a real server or a
   real device can show.
   a. **The Preview look (CL step 6).** It proves Vercel sends a 25 MB file whole (T-26-17) and that the PDF maker
      runs there. Since the review it also proves a third thing the checklist does not yet say: that the helper
      thread every file is now made in starts on Vercel's servers. If it did not, every file would read "could not
      be made": nobody would get a file they should not, and nothing would hang. One sentence in step 6 would name it.
   b. **A sign-in that has gone stale (review WR-02).** Signed in, leave the 3D page in a background tab a few
      minutes, come back and press Export STEP File at once: if it reads "try again", the second press should save.
      This is not on the checklist yet.
   c. **The Privacy paragraph** is a first draft, and the page's effective date was not changed.
2. **The gate record on the checklist is older than the review's fixes.** "Proven on development (Phase 26)" was
   recorded at `8ef0f084`; 39 files changed after it. The later runs are in `26-REVIEW-FIX.md` (the whole unit
   suite, three browser specs on all three projects, the production-build specs). The whole browser suite has not
   run at HEAD. One iPhone failure seen there, `e2e/privacy.spec.ts:90`, is not on the written list in
   `26-IPHONE-TESTS.md`; the fixer showed it fails the same way before the fixes. Settle both at the push gate.
3. **Three limits live in one server copy's memory, by design:** a signed-out visitor's 25 an hour, the 20 failed
   builds, and one file at a time. Vercel can run several copies and each counts on its own, and visitors behind
   one shared address share one count. A signed-in shaper's 25 an hour is in the database and holds everywhere.
4. **No ceiling on helper threads across all callers.** One caller has one at a time and each lives at most 15
   seconds. The fixer noted it; nobody asked for a total ceiling.
5. **A shaper's count rows older than a day are cleared when their next file is made**, not on a timer. A shaper who
   makes one file and never another keeps that row until they close their account. The Privacy page says exactly this.
6. **T-26-50, one deviation.** The plan said to stop if any test was neither slow nor a race; by the orchestrator's
   ruling only that test was stopped. `e2e/tip-below-center.spec.ts` is untouched and still failing on the test
   iPhone, and it is check 4 under "On your iPhone": pressing Bottom under Pin tips to freezes the page about four
   seconds on a production build on this Mac. Not a security matter, but a real-phone check that must not be dropped.
7. **Export .brd File is not greyed ahead of charging (review WR-04).** With the switch at `1` the server refuses a
   signed-out visitor or a free account and the page now reads its own locked line; greying the button is Phase 27's.
8. **T-26-30's words changed with WR-02.** On the three signed-in buttons a "sign in" answer now reads "try again"
   instead of the premium line; a "not in your plan" answer still reads the lock. The server's refusal is unchanged.
9. **The Shop's wire drawing runs the shared chain in the visitor's own browser** (a background worker,
   `components/shop/shop-wire.worker.ts`), never on the server, so plan 02's "the Shop to the shared chain" boundary
   carries no server threat.
10. **A request with no browser headers passes the same-site check on purpose** (`lib/pro-files/request.ts:48`): it
    carries no shaper's session. What holds such a caller is the plan check (three of the four files need an
    account), the 128 KB limit, the drawable check, the 15-second limit and the counts.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-23 | 40 (36 mitigate, 3 accept, 1 transfer) | 40 | 0 | gsd-security-auditor (Fable), HEAD `cc8650c1`, phase start `5910f8af`; 34 unit test files / 1,275 tests run and green; package files and baseline pictures compared against the phase start. No browser test, database or Vercel run by the auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-23
