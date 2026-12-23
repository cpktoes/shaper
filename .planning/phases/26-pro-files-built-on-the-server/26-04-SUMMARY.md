---
phase: 26-pro-files-built-on-the-server
plan: 04
subsystem: pro-files
status: complete
tags: [pro-files, long-sheet, delivery, one-tap, two-tap, offline, rate-limit, copy, playwright, vitest]

requires:
  - phase: 26-pro-files-built-on-the-server
    plan: 01
    provides: "POST /api/pro-files, lib/pro-files/protocol.ts (the four fields, the result cookie, parseProFileResult, the timeout and poll pace), startProFile's one-tap way, e2e/helpers/pro-files.ts"
provides:
  - "components/pro-files/pro-file-delivery.ts: ProFileDeliveryWay, PRO_FILE_DELIVERY (\"form\"), PRO_FILE_DELIVERY_TEST_KEY, proFileDeliveryWay(), startProFile (both ways), fetchProFile, ProFileOutcome (saved, ready, refused, offline, failed), ProFileFetchResult"
  - "components/pro-files/pro-file-copy.ts: PRO_FILE_COPY (offline, cap(minutes), saveStep, saveDxf, savePdf), proFileLine(outcome, { failed, locked }), fileNameFromDisposition(header)"
  - "TEMPLATE's print window: the One Long Sheet's Download PDF on the delivery, with no long-sheet code in the page"
  - "e2e/helpers/pro-files.ts: useDelivery(page, way), holdRoute(page), answerRoute(page, { status, result })"
affects: [26-05, 26-07, 26-09]

actuals:
  tokens: 12600   # chars/4 over the added lines of the whole diff (about 50,500 characters)
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A dev-only choice (which way to save) read from session storage only behind the literal process.env.NODE_ENV check, so a production build reads the constant alone"
    - "One rule (proFileLine) turns what became of a tap into the line a shaper reads; each screen hands in its own failed and locked words"
    - "A browser test answers the route in the server's place and sets the token's cookie on the browser itself, the token read from the request's posted body"

key-files:
  created:
    - components/pro-files/pro-file-copy.ts
    - components/pro-files/pro-file-copy.test.ts
  modified:
    - components/pro-files/pro-file-delivery.ts
    - components/template/export-preview-dialog.tsx
    - lib/export/pro-files-source.test.ts
    - e2e/helpers/pro-files.ts
    - e2e/long-sheet.spec.ts
    - e2e/prod/long-sheet-locked.spec.ts
    - .planning/WINDOWS.md

key-decisions:
  - "fetchProFile takes an optional AbortSignal beside the request, so the two-tap way's cancel() can stop its fetch; the plan names only fetchProFile(request)"
  - "A cap refusal without minutes (a malformed answer) reads the failed words rather than a cap line with no number"
  - "The print window's opening reset no longer touches the long sheet; closing the window goes through one handler (changeOpen) that stops a wait and drops a held sheet, except after a one-tap save, where the hidden frame is let go so the browser's save is not cut off"
  - "The page's wait stays PRO_FILE_TIMEOUT_MS (45 s) because lib/pro-files/protocol.ts is not this plan's to change; see 'For later plans'"

requirements-completed: [SRV-01]  # copied from the plan; SRV-01 is still in progress across the phase (26-02 moves the other three files, 26-05 removes the browser's builders)

coverage:
  - id: D1
    description: "Both ways to save, one constant picks: one tap ships, two taps proven beside it"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/long-sheet.spec.ts (one tap; two taps), desktop, iphone, android"
        status: pass
    human_judgment: false
  - id: D2
    description: "No connection reads its own line, at the tap and after the wait; nothing is asked while offline; the Overview Sheet still prints"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "components/pro-files/pro-file-copy.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/long-sheet.spec.ts (no connection; the server never answers)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The cap reads the server's minutes, one minute in the singular"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "components/pro-files/pro-file-copy.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/long-sheet.spec.ts (the hour's cap), both ways"
        status: pass
    human_judgment: false
  - id: D4
    description: "Nothing is asked of the server before the tap, and the page sends exactly four fields, never the logo"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/long-sheet.spec.ts (free; never before the tap; one tap), e2e/prod/long-sheet-locked.spec.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "One tap on a real iPhone (Safari and the Home Screen app) picks which way ships"
    requirement: SRV-01
    verification:
      - kind: backstop
        ref: "the founder's real-device check (D-14), plan 26-09's checklist"
        status: pending
    human_judgment: true
---

# Phase 26 Plan 04: Two ways to save a Pro file, plain lines for no connection and the cap, and the One Long Sheet finished on the server

**TEMPLATE's One Long Sheet is now made only by the server: the print window carries no code that could make it and asks for nothing until Download PDF is pressed. The button reads "Preparing…", then the PDF saves (one tap, the way that ships) or, in the two-tap fallback, the button reads "Save PDF" and the second tap saves it. No connection and too many files this hour each say so in plain words.**

## Read this first

- **What a shaper sees.** Pick One Long Sheet, press Download PDF: "Preparing…" for a moment, the PDF saves named after the board, the window closes, exactly as after plan 26-01. What is new is what happens when nothing saves: with no connection the line reads "Needs a connection, try again when you're online."; at the 25-an-hour limit it reads "You've made a lot of files in the last hour, try again in 12 minutes." with the server's own number; a shaper whose plan does not include the sheet reads the card's own premium line; everything else reads the old "Couldn't make the sheet — try again.", and pressing again is the retry.
- **One switch.** `PRO_FILE_DELIVERY` in `components/pro-files/pro-file-delivery.ts` is `"form"` (one tap). Changing it to `"blob"` and deploying switches every Pro file to two taps. The founder's real-iPhone check at the end of the phase decides.
- **The other three printouts are untouched.** The Overview Sheet, the Full Sized Template and the Paper Saver are still built and printed in the browser with the page's own logo, and they print with no connection.
- **Nothing touched production.** No push, no merge, no deploy, no database command.
- **The two tests plan 26-01 set aside are rewritten and pass** on all three browsers, and their two ledger entries (5 and 6 in `.planning/WINDOWS.md`) are marked fixed.

## The five new strings, as shipped

All in `components/pro-files/pro-file-copy.ts`:

| Name | Words |
| --- | --- |
| `PRO_FILE_COPY.offline` | `Needs a connection, try again when you're online.` |
| `PRO_FILE_COPY.cap(12)` | `You've made a lot of files in the last hour, try again in 12 minutes.` (and `cap(1)`: `... try again in 1 minute.`) |
| `PRO_FILE_COPY.saveStep` | `Save STEP File` |
| `PRO_FILE_COPY.saveDxf` | `Save 3D .dxf File` |
| `PRO_FILE_COPY.savePdf` | `Save PDF` |

The window's own words are unchanged, word for word: `Download PDF`, `Preparing…`, `Couldn't make the sheet — try again.`, and the locked card's `One long sheet for a plotter is a premium feature.` (`LONG_SHEET_LOCKED_CAPTION`), which is now also the line shown when the server says sign in or not on your plan.

**Words the plan left open, for the founder:** none of the five strings was invented here; all are the plan's. One choice the plan did not spell out: a "sign in" or "not on your plan" refusal reads the card's premium line (`One long sheet for a plotter is a premium feature.`) under the button, because the plan says to hand in `LONG_SHEET_LOCKED_CAPTION` as the locked words. A shaper only sees it if the server and the page disagree about the plan (the page draws the card locked when it knows). The founder may want a line of his own there.

## How the browser tests set a result cookie for an intercepted answer

`answerRoute(page, { status, result })` in `e2e/helpers/pro-files.ts` answers every request to `/api/pro-files` without reaching the server. For each request it reads the tap's token from the request's posted body (the four fields are urlencoded in both ways), then:

1. sets the cookie `pro-file-<token>` = `result` on the browser itself with `page.context().addCookies` (for the project's own address), **before** answering, because a cookie set by an intercepted answer is not kept by every browser; and
2. answers with the given status, a short plain-text body and the same `Set-Cookie` the route sends (`Path=/; Max-Age=60; SameSite=Lax`).

The page then reads its cookie exactly as it reads the server's. `holdRoute(page)` holds every request until the test calls `release()` (let through to the real server) or `drop()` (failed as a dropped connection), which is how "Preparing…" is read. `useDelivery(page, way)` writes `form` or `blob` under `PRO_FILE_DELIVERY_TEST_KEY` in session storage before the page loads; a test can also switch mid-way, since the way is read at each tap.

## Accomplishments

- **Both ways to save, behind one constant.** `startProFile` asks `proFileDeliveryWay()`: one tap posts the four fields into a hidden frame and watches the token's cookie (plan 26-01's way); two taps call `fetchProFile`, hold the bytes and answer `ready` with a `save()` for the second tap. `cancel()` stops either and drops a held file; twice is harmless.
- **`fetchProFile`** answers `offline` at once when the browser says so and sends nothing; posts the four fields; gives up after `PRO_FILE_TIMEOUT_MS` if no answer has begun; reads a made file to its end with its name (from the answer's header, decoded), content type and counts; answers a refusal with the cookie's code and minutes; and a fetch that fails reads as `offline` if the browser now says so, otherwise `failed`.
- **No connection in the one-tap way:** offline at the tap sends nothing; a wait that runs out reads `offline` when the browser by then knows it is offline.
- **The print window:** the long sheet's builder, its fetch-ahead and its arrival state are gone; Download PDF is live at once whenever the tier says yes. Its states are idle, preparing, and (two taps) ready with Save PDF. Closing the window, picking another card, changing paper, the tier turning off and leaving the page each stop a wait and drop a held sheet.
- **The source tests** keep the three WR-03 rules and add three: Save PDF re-checks the tier before it saves; losing the tier stops the wait; the window has no import of the builder, static or dynamic.

## Test results

| Gate | Result |
| --- | --- |
| `npx next typegen` | `✓ Types generated successfully`, exit 0 |
| `npx tsc --noEmit` | exit 0 (after each task and at the end) |
| `npm run lint` | exit 0, `0 errors, 3 warnings` (all three in files this plan did not touch) |
| `npx vitest run components/pro-files lib/pro-files/protocol.test.ts` | 2 files, 64 tests passed |
| `npx vitest run lib/export/pro-files-source.test.ts components` | 103 files passed; 3200 passed, 2 skipped (both skipped before this plan) |
| `e2e/long-sheet.spec.ts --project=desktop` | 14 passed |
| `e2e/long-sheet.spec.ts --project=iphone --project=android` | 26 passed, 2 failed; both passed when re-run alone (below) |
| `e2e/pro-file-route.spec.ts --project=desktop --project=iphone` | 8 passed, exit 0 |
| `e2e/board-lock-screens.spec.ts --project=desktop -g "x-template"` | 1 passed, exit 0 (third run; below) |
| `IS_WEBPACK_TEST=1 PW_PROD_PORT=3194 npx --no-install vercel env run -- npm run test:e2e:prod` | `EXIT 0`, 71 passed, 7 skipped; `long-sheet-locked.spec.ts` passed on iphone, android and desktop |
| `npm test` | `EXIT 1`: `Test Files  1 failed \| 370 passed (371)`, `Tests  1 failed \| 18511 passed \| 2 skipped (18514)`. The one failure was a 5-second time limit, not a wrong number: `lib/models/surface-report.test.ts > surfaceLitresMove > every one of the 102 moves` took 5244 ms while two other executors' suites ran. Re-run alone: `Test Files  1 passed (1)`, `Tests  210 passed (210)`. That file is untouched by this plan. |

Every browser run used `IS_WEBPACK_TEST=1 PW_PORT=3144`. Nothing was marked `fixme` or skipped in `e2e/long-sheet.spec.ts`. No `-snapshots` folder changed.

**The two iPhone failures and the locked-board runs, in full.** Three executors ran on this machine at once.
- iPhone "free": the Print Template button did not appear within 30 s on the first iPhone test after the desktop run (a cold WebKit page). Passed alone.
- iPhone "no connection": a real difference, fixed in the test. Told it is offline, Playwright's WebKit never loads even the page's own local PDF address into the new tab, which stays `about:blank`, so the Overview Sheet's tab check could not pass. The test now checks, offline on the iPhone project only, that the tab opened and the window closed with no failure line; on a computer and on Android the offline print is still checked to the PDF itself. Passed alone after the change.
- The locked board's print window (x-template) timed out twice before reaching the window, once waiting for TEMPLATE to load and once on the rack page's first load (each run starts a fresh dev server that compiles on first ask). The third run, with retries allowed, passed on its first attempt in 33 s.

## Task Commits

1. **Task 1: both ways to save, and the lines for no connection and the cap** - `7c38d998` (feat)
2. **Task 2: the One Long Sheet's Download PDF on the server's road** - `37e3b468` (feat)
3. **Task 3: the print window's browser tests rewritten around the server** - `f7b3fc18` (test)

## Deviations from Plan

### Differences from the plan's wording

**1. The two-tap fetch takes an abort signal.** `fetchProFile(request, signal?)`: the plan names `fetchProFile(request)`. The optional second argument is how `cancel()` stops a fetch in flight; a caller that passes one request alone gets exactly what the plan describes.

**2. TDD order.** Task 1 is marked `tdd="true"`. The copy file and its tests were written in one pass and committed together, so there is no separate failing-test commit for it.

**3. The offline print check on the iPhone project** is the tab opening rather than the tab's PDF address, for the reason above. Rule 3 (a test that could not pass for a reason outside the code).

### Followed what 26-01 built where it differs from the plan

- 26-01's `startProFile` already removed the result cookie and let the hidden frame linger a minute after an answer; both are kept. The plan's "closing the window cancels a wait" is followed, but after a one-tap save the window closes without cancelling, so the browser's save through the frame is never cut off.
- 26-01 already removed `retryLongSheet`; this plan removed the rest of the fetch-ahead (`LongSheetModule`, `LongSheetStatus`, `fetchLongSheet`, its effect).

## For later plans (not defects of this plan)

- **The page waits 45 s (`PRO_FILE_TIMEOUT_MS`) while the route allows 120 s.** The long sheet takes well under a second, so 45 s is ample here, but a large STEP file may take longer to begin. The constant lives in `lib/pro-files/protocol.ts`, which this plan may not change; plan 26-02 or 26-05 should raise it with the STEP file in mind. In the two-tap way the 45 s covers only the wait for the answer to begin, not the download itself.
- Plans 26-05 and 26-07 can reuse `proFileLine` with the 3D page's own words (`THREE_D_COPY.exportFailed` and its locked line) and `PRO_FILE_COPY.saveStep` / `saveDxf` for the second tap.
- `fetchProFile` is ready for D-03's Export .brd preview (two steps, from the server's bytes).

## Known Stubs

None.

## Threat Flags

None. The plan's threat model covers everything here: exactly four fields posted (T-26-02, checked by reading the posted body); the button drawn from the server's answer and re-checked at each tap (T-26-30); the test switch read only behind the literal production check (T-26-31); the cookie removed once read (T-26-11); nothing fetched ahead of the tap (T-26-32); no package installed (T-26-SC).

## Self-Check: PASSED

- Every file under key-files exists on disk (checked by name).
- Commits `7c38d998`, `37e3b468` and `f7b3fc18` are in `git log`.
- `git status --short -- lib/pro-files app/api lib/geometry package.json package-lock.json .planning/STATE.md .planning/ROADMAP.md .planning/REQUIREMENTS.md` prints nothing; no commit deleted a file.
