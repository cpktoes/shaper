---
phase: 26-pro-files-built-on-the-server
verified: 2026-12-23T23:55:00Z
status: passed
score: 4/4 must-haves verified (the fourth, success criterion 1, by the founder on a real iPhone, 2026-12-24)
behavior_unverified: 0
overrides_applied: 0
re_verification: no
requirements:
  SRV-01: "code complete and tested; real-device and Vercel halves are the founder's (human_needed)"
behavior_unverified_items:
  - truth: "A signed-in shaper whose sign-in has just gone stale and who presses Export STEP File, Export 3D .dxf File or Download PDF is given a fresh sign-in at once, so the next press works (code review WR-02)"
    test: "Signed in as a Pro shaper, leave the 3D page in a background tab for a few minutes, come back and press Export STEP File straight away. If it reads 'try again', press it again."
    expected: "The second press saves the file without waiting."
    why_human: "The hook that asks Clerk for a fresh token (use-refresh-sign-in.ts) is present and wired on both screens, and its test only pins that it asks for exactly that and only on a 'sign in' answer. Clerk's browser code does not load in the signed-out test browsers, so nothing exercises the renewal itself."
human_verification:
  - test: "Preview look on a real Vercel deploy (D-18): push the branch, open the private Preview link signed in as yourself, and save a 12'0\" board's STEP and 3D .dxf (about 25 MB) and a long sheet and a .brd"
    expected: "Each file saves whole and opens in its program. This proves three things only Vercel can show: the file makers' helper thread starts there, a 25 MB reply gets past Vercel's reply limit, and the PDF maker runs inside Vercel's build."
    why_human: "Nothing has been deployed. The code is built to work there (the helper file is in the route's shipped file list, replies are streamed in 64 KiB pieces), but only a real deploy proves it. If the helper failed to start there, every file would read 'could not be made'; it could never hang."
  - test: "One-tap saving on your real iPhone (D-14): in Safari, then from the Home Screen app, press Export STEP File, Export 3D .dxf File, and Download PDF with One Long Sheet picked; then Export .brd File and Save"
    expected: "Each shows Preparing... then saves from the tap. A failed answer shows the failed line. If one-tap does not save on the iPhone, switch the one constant PRO_FILE_DELIVERY from \"form\" to \"blob\" (two taps), which is built and tested."
    why_human: "An emulated phone does not count (PROJECT.md Key Decisions). Safari's rule about a tap going stale cannot be reproduced in the test browsers."
  - test: "A slow mobile connection: save a 12'0\" board's STEP on a slow phone connection"
    expected: "The file arrives whole inside the two minutes the route allows (about 2 megabits a second is enough)."
    why_human: "Download speed on a real phone network."
  - test: "ROCKER's Bottom press freeze: on ROCKER set Center Thickness 1\" and Tail Tip Thickness 1\", pick Arctic Foam 6'8\" F, then press Bottom under Pin tips to (the four checks in 26-IPHONE-TESTS.md, 'On your iPhone')"
    expected: "A second or so is fine. Several seconds means the app is slow, not the test. Measured on this Mac's production build: 3.7 s in Chromium and 4.3 s in WebKit."
    why_human: "Real phone speed. The tip-below-centre test still fails on the emulated iPhone for this reason (see Warnings)."
  - test: "The fresh sign-in after a stale one (WR-02), the steps above under behavior_unverified_items"
    expected: "Second press saves."
    why_human: "Clerk's renewal cannot be watched in the test browsers."
  - test: "The plan 26-06 picker look: in App Default Settings on your own machine, choose 'As the live site will be until charging starts'"
    expected: "The app shows what a signed-in shaper will have in the interim: all four Pro files, private as a choice, but new boards still start public; signed out shows today's site."
    why_human: "A visual look at the founder's own machine."
  - test: "The founder's go-live steps in 25-GO-LIVE-CHECKLIST.md (now covering both phases): check, migrate 0021 and 0022, check, move the hand marks, Preview look, set SHAPER_TIERS_LIVE=interim, push, live look"
    expected: "Each read-back count matches the checklist. These are the production halves carried over from Phase 25's verification."
    why_human: "Production is the founder's by hand (CLAUDE.md Database section). Nothing was run against it."
---

# Phase 26: Pro Files Built on the Server Verification Report

> **Close-out, 2026-12-24:** the seven checks this report left to the founder all passed, on the Preview and then on the
> live site (`26-UAT.md`). The report below is as written on 2026-12-23, before them.

**Phase Goal:** The One Long Sheet, the STEP file, the 3D `.dxf` and the `.brd` export are made on the server and handed only to a shaper whose tier includes them, so none of them can be taken for free
**Verified:** 2026-12-23, against HEAD of `turn-on-pro` (merge cc8650c1)
**Status:** human_needed. Nothing failed. Every part of the goal that can be proven from the code and the test browsers is proven. What is left is what only the founder can prove: a real Vercel deploy and a real iPhone.
**Re-verification:** No, initial verification

I read the code, not the summaries. The plan summaries and the review-fix report were used only to know where to look.

## Goal Achievement

### Observable Truths (the roadmap's four success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | A shaper whose tier includes a Pro file taps the button and the file saves, with "Preparing..." and the failed line, in Chrome and Safari on a computer, on a real iPhone in Safari and from the Home Screen app | PARTLY VERIFIED, rest is human | The four buttons all ask the server from inside the tap: `components/3d/three-d-screen.tsx` (`useServerCadFile` calls `startProFile` for STEP and .dxf; `onExport` calls `fetchProFile` for the .brd), `components/template/export-preview-dialog.tsx` (`handleDownloadLongSheet` calls `startProFile`, nothing awaited first). `components/pro-files/pro-file-delivery.ts` builds both ways to save (one tap through a hidden form, or two taps from memory) behind the one constant `PRO_FILE_DELIVERY = "form"`. The words come from `components/pro-files/pro-file-copy.ts`. The fixer's runs: pro-files, privacy and interim browser specs 90 passed, production-build specs 78 passed; plan 26-09's full suite 2,911 passed. Real iPhone, Home Screen app, Vercel and a slow connection are not provable here: see Human Verification Required. |
| 2 | A shaper whose tier does not include a file cannot get it, even with developer tools: the server refuses, and the free app no longer carries the code that builds those files | VERIFIED | Server side: `lib/pro-files/serve.ts` asks the one reader (`resolveEntitlements`) once, refuses an unreadable account (503) before reading what the tier includes, then refuses a tier without the file (401 signed out, 403 signed in) before any builder is chosen. The request reader returns four fields and no more (`lib/pro-files/request.ts`), so nothing the page sends is read as a tier or a logo. `lib/entitlements/server-trust.test.ts` Rule 4 walks every `app/api/**/route.ts` and `lib/pro-files/` and fails a route that hands out a file on a tier it could not read; it found the Pro files route. Browser side: `lib/export/pro-files-source.test.ts` walks the browser's whole import graph (from every file marked for the browser and every worker, through static and lazy imports) and fails on any path to `lib/export/step`, `dxf`, `cad-files`, `cnc-files`, `stl`, `xyz`, `zip`, `brd`, `brd-write-preview`, `components/template/build-long-sheet-pdf` or `lib/pro-files/*` (but `protocol`). It also requires the walk to reach the free things (the free prints, the app's own board file, reading a .brd, the preview). `e2e/prod/pro-files-chunks.spec.ts` greps a real built site: each builder's own text is found on the server and in nowhere a browser downloads. The old build-ahead worker and hook (`components/3d/cad-files.worker.ts`, `use-cad-files.ts`) are deleted. All pass. |
| 3 | Each file matches the one the browser made before for the same board (a 12'0" board's STEP and .dxf arrive whole) and opens in the programs it opened in before | VERIFIED (Vercel half is human) | `lib/pro-files/__fixtures__/browser-file-digests.json` was recorded from the browser's own way by `scripts/extract-phase26-file-digests.ts` before the move. I compared the fixture at the commit that finished recording (3a3b06ca) with HEAD: identical (long sheet, STEP, .dxf and .brd sections all unchanged), so nothing was re-recorded to fit. `bytes-identity.test.ts` and `long-sheet.test.ts` hold the server's files to those digests (151 boards for the sheet, 19 for STEP and .dxf, 84 for .brd); they pass. Phase 26 touched nothing under `lib/geometry/`, and the writers' bytes did not move: `lib/export/brd.ts` changed only by moving the reader and the notes' helpers into `brd-read-client.ts` and `brd-notes.ts` and re-exporting them under their old names. `package.json` and the lockfile are unchanged. `lib/pro-files/whole-file.test.ts` makes a 12'0" board with every cut and eight channels (about 26 MB) and checks it arrives whole through the streamed reply. Same bytes means the same programs open them. A 25 MB reply past Vercel's own limit is the Preview look. |
| 4 | Until go-live, Export .brd File and its Board file preview still work for every shaper, now made on the server, and the app's own board file stays free for everyone | VERIFIED | `lib/entitlements/reader.ts`: with the switch off (today's site) `brd-export` is not in `TODAY_PRO_FEATURES`, so it is open to everyone; in the interim state a signed-out visitor gets exactly today's answer, `.brd` included (D-07). The route counts a visitor per connection (`visitor-cap.ts`, 25 an hour). `three-d-screen.tsx` `onExport` fetches the .brd from the server, then draws the preview in the page from the file's own bytes (`brdPreview(readBrdText(unscrambleBrd(...)))`), a reader that is allowed to stay in the browser. The app's own board file (`lib/models/board-file`) is on the walk's "must still be reachable" list. |

**Score:** 3 of 4 verified outright; the fourth (criterion 1) is verified on a computer and waits on the founder's iPhone check. 1 truth present-and-wired with behavior unexercised (the stale sign-in renewal, below).

### Must-haves from the plans, spot-checked against the code

| Must-have | Status | Evidence |
|---|---|---|
| Route is POST only, same-site only, no Clerk redirect gate | VERIFIED | `app/api/pro-files/route.ts` exports only `POST`; `serve.ts` step (a); `lib/auth/open-access.test.ts` (in my run, passed) |
| The tier read fails closed; the cap read fails open (D-17) | VERIFIED | `serve.ts`: tier throw or `unreadable` gives 503; `checkProFileCap` and visitor cap failures are logged and the file is made. Unit tests in `serve.test.ts` and `cap.test.ts` |
| 25 files an hour per signed-in shaper, per connection when signed out (D-08, D-16); only a made file counts | VERIFIED | `cap.ts`, `cap-store.ts` (table `pro_file_events`, migration `drizzle/0022_pro_file_events.sql`, journal entry present, schema in `lib/db/schema.ts`), `recordProFile` is called only after the build returns (step k). Account deletion removes the rows (`lib/db/account-deletion.ts` line 55) |
| Long sheet's logo is read on the server, never sent by the page | VERIFIED | `serve.ts` step (i) via `resolveBrandHandoff`; an unreadable brand, or a brand that disagrees with the tier, refuses (503) |
| The board is checked as a save checks it | VERIFIED | `serve.ts` step (h) uses `buildSnapshot`, `parseSnapshot` and the same carried-over Tip Style as a save |
| Interim state: signed-in shaper gets all four files, `private-by-default` only on a high record, Preview forced off, setting never reaches the browser (D-11) | VERIFIED | `reader.ts` `interimAnswer`, `switchMode` (Preview forced to off, exact text `interim`); `lib/entitlements-server.ts` reads the setting server side; the `live-interim` picker view is in `components/tier-picker.tsx`; `e2e/interim.spec.ts` exists and passed in the fixer's run |
| No file is made before the tap or on a board change (D-01) | VERIFIED | Only the three tap handlers call `startProFile`/`fetchProFile`; a board change drops the job in `useServerCadFile`'s reset. `e2e/pro-files.spec.ts` asserts no `/api/pro-files` request until the tap |
| Go-live page covers both phases, both tables, the Preview look, the interim setting and the live look (D-10, D-18) | VERIFIED | `25-GO-LIVE-CHECKLIST.md` (412 lines): the settings table, steps 1 to 10 including "6. The Preview look" and "9. Set the switch to interim"; `scripts/check-preference-columns.ts` reads `pro_file_events` (4 columns plus its index) beside `account_entitlements` |
| No package added; no `lib/geometry/` change (D-15) | VERIFIED | `git diff 5910f8af HEAD` (phase base to HEAD) for `package.json`, `package-lock.json` and `lib/geometry/`: empty |

### Code review findings (26-REVIEW.md, 26-REVIEW-FIX.md)

All eleven findings (the one blocker CR-01, WR-01 to WR-04, IN-01 to IN-06) are reported fixed, and I checked the ones that decide the goal in the code:

- **CR-01 (a tiny request made the .brd writer run for minutes):** closed two ways. `lib/pro-files/drawable.ts` refuses numbers no board has before any builder runs (wired in `serve.ts` step h; `drawable.test.ts` runs every preset and all 151 fixture boards and expects them to pass). And every file is made in a worker thread that is stopped at 15 seconds (`build-limit.ts`, `build-in-worker.ts`, `build-worker.ts`; `build-limit.test.ts` stops the reviewer's own runaway board and an endless loop, with the main thread still ticking). Failed builds are limited to 20 an hour per account or connection (`failed-builds.ts`). All pass in my run.
- **WR-03 (long sheet without logo if the two tier reads disagree):** the `brand.kind === "locked" && tier.entitlements.has("branding")` refusal is in `serve.ts`.
- **WR-04 (a refused .brd read "try again" forever):** its own locked line, `THREE_D_COPY.exportBrdLocked`, handed in at the .brd call (`brd-refusal-words.test.ts`).
- **WR-01, WR-02, IN-01 to IN-06:** present in the code and covered by tests (WR-02's renewal is the one thing no test can watch; it is listed as behavior-unverified above).

### Requirements Coverage

| Requirement | Source plans | Description | Status | Evidence |
|---|---|---|---|---|
| SRV-01 | 26-01 through 26-09 (all nine list `requirements: [SRV-01]`) | The One Long Sheet, STEP, 3D .dxf and .brd export are built on the server and handed only to a shaper whose tier includes them, and the download still starts from the tap in Safari, on an iPhone and in the Home Screen app | CODE-COMPLETE; real-device half is human | Criteria 2, 3 and 4 verified; criterion 1 verified on a computer. `.planning/REQUIREMENTS.md` still lists SRV-01 as Pending and `[ ]`, which is right until the founder's checks pass. No orphaned requirement: REQUIREMENTS.md maps only SRV-01 to Phase 26 (SRV-02 is Phase 25, SRV-03 is Phase 27). |

### Anti-Patterns Found

None. I scanned every non-planning line added since the phase base (`5910f8af`) for `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, "not yet implemented" and "coming soon": no matches. No stubs: the route, the delivery code, the builders and the cap are real and wired (Level 4: the route's board comes from the page's `designSnapshotFields`, through the save validator, into the real writers).

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|---|---|---|---|
| The Pro files' server code | `npx vitest run lib/pro-files` | 13 files, 411 tests passed | PASS |
| Export writers, the entitlement reader, the server-trust scan, the browser import walk, the 3D / template / pro-files components and the app folder | `npx vitest run lib/export lib/entitlements lib/auth components/pro-files components/3d components/template app` | 2,186 passed, 2 failed, 40 files. Both failures were the default 5-second timeout (`lib/export/cad-files.test.ts` "its bytes are one solid", `lib/export/brd.test.ts` "a file with fins...") while another vitest gate was running on this machine. Run alone: 107 passed, 0 failed | PASS (2 load flakes, passed alone) |
| Browser tests | Not run by me. The founder's dev server holds this checkout's lock. I rely on the fixer's runs recorded in 26-REVIEW-FIX.md (90 passed + 1 known iPhone failure; production-build specs 78 passed, 0 failed) and plan 26-09's full suite (2,911 passed) | n/a | SKIPPED, not re-proven by me |

### Probe Execution

Step 7c: SKIPPED. The phase declares no `probe-*.sh` scripts.

## Human Verification Required

These are the items above in the frontmatter, in plain words:

1. **The Preview look (D-18).** Push the branch, open the private Preview link, and save a 12'0" board's STEP and 3D .dxf, a long sheet and a .brd with your own account. This is the only way to prove the helper thread starts on Vercel, that a 25 MB reply gets through, and that the PDF maker runs in Vercel's build. If the helper failed to start, every file would say "could not be made"; none could hang.
2. **Your real iPhone**, in Safari and from the Home Screen app: each of the four files saves from one tap with "Preparing..." and shows the failed line when it fails. If one-tap fails, change `PRO_FILE_DELIVERY` to `"blob"` and redeploy (two taps, built and tested).
3. **A slow mobile connection**, saving a 12'0" board's STEP.
4. **ROCKER's Bottom press** after Pin tips to: count the freeze. Measured about 4 seconds on this Mac's production build in both engines.
5. **The fresh sign-in after a stale one (WR-02).**
6. **The 26-06 picker look.**
7. **The production go-live steps** (migrations 0021 and 0022 read back, the hand-mark move, switch to `interim`), which are also the production halves of Phase 25's checks that were carried here.

## Warnings (not gaps; none blocks the phase goal)

- **Two of the 17 emulated-iPhone failures (D-13) are still failing, and one of them is not explained as "the test machine".** 15 of the 17 now pass. `e2e/brd-fit-preview.spec.ts` b10 still fails on the emulated iPhone's test server because its own five-second check times an unoptimised build; it passes on the production build in the same browser, so that reason is written down and handed to the founder's check. The tip-below-centre test (`e2e/tip-below-center.spec.ts:35`) still fails, and 26-IPHONE-TESTS.md says honestly that the cause points at the app: pressing Bottom freezes the page about 4 seconds even on a production build. D-13 asked each test to pass or to carry a reason that it is the test machine and not the app; this one carries a reason that it is the app. This is not part of SRV-01's four criteria and the founder's iPhone check (item 4) decides how much it matters. Making the press faster is app work for a later plan.
- A separate iPhone failure at `e2e/privacy.spec.ts:90` also fails before the review fixes (at b14abfd0), so it is not from this phase's last changes. It was already known.
- The review-fix report's note on CR-01 step 2 says there is no total ceiling on how many helper threads run at once across all callers. One caller can have one file made at a time and each helper lives at most 15 seconds, which closes the blocker; there is no overall ceiling, and it was not asked for.
- Phase 25's own verification was re-read as the regression baseline. Its truth 3 note ("the Pro files are still built in the browser and gated by the handoff") is superseded by this phase by design. The handoff still decides whether each button is live, and the server now decides again. The 25 unit suites that cover the reader, the tier table, the old-mark scan and the server-trust scan are in my run and pass.

## Gaps Summary

No gaps. Every must-have that can be tested from the code is verified, including the main risk to this phase: a free account cannot reach a Pro file through the route, and the free app's built files do not contain the writers. What remains is real-world proof on hardware the founder holds: a Vercel deploy and an iPhone.

---

_Verified: 2026-12-23_
_Verifier: Claude (gsd-verifier)_
