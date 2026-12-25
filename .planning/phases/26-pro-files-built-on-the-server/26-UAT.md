---
status: complete
phase: 26-pro-files-built-on-the-server
source: [26-VERIFICATION.md]
started: 2026-12-23T23:37:03.053Z
updated: 2026-12-25T07:50:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Preview look on a real Vercel deploy (D-18): push the branch, open the private Preview link signed in as yourself, and save a 12'0" board's STEP and 3D .dxf (about 25 MB) and a long sheet and a .brd
expected: Each file saves whole and opens in its program. This proves three things only Vercel can show: the file makers' helper thread starts there, a 25 MB reply gets past Vercel's reply limit, and the PDF maker runs inside Vercel's build.
result: passed 2026-12-24
note: On the Preview (preview.shaperassistant.com) with a 12'0" board: STEP 21.1 MB, 3D .dxf 25.6 MB, One Long Sheet one page 144.79" long, .brd 38 KB. Checked in the saved files themselves: each is whole and 3657.6 mm long. Repeated on the live site after go-live (founder: "all passed").

### 2. One-tap saving on your real iPhone (D-14): in Safari, then from the Home Screen app, press Export STEP File, Export 3D .dxf File, and Download PDF with One Long Sheet picked; then Export .brd File and Save
expected: Each shows Preparing... then saves from the tap. A failed answer shows the failed line. If one-tap does not save on the iPhone, switch the one constant PRO_FILE_DELIVERY from "form" to "blob" (two taps), which is built and tested.
result: passed 2026-12-24
note: All four files saved on the founder's real iPhone from the Preview, then the live look on Safari and the Home Screen app (founder: "all passed"). PRO_FILE_DELIVERY stays "form", one tap.

### 3. A slow mobile connection: save a 12'0" board's STEP on a slow phone connection
expected: The file arrives whole inside the two minutes the route allows (about 2 megabits a second is enough).
result: passed 2026-12-24
note: STEP over mobile data saved (founder: "mobile data ok"), and again on the live site. A deliberately slow connection was not measured.

### 4. ROCKER's Bottom press freeze: on ROCKER set Center Thickness 1" and Tail Tip Thickness 1", pick Arctic Foam 6'8" F, then press Bottom under Pin tips to (the four checks in 26-IPHONE-TESTS.md, 'On your iPhone')
expected: A second or so is fine. Several seconds means the app is slow, not the test. Measured on this Mac's production build: 3.7 s in Chromium and 4.3 s in WebKit.
result: passed 2026-12-24
note: Founder: "didn't freeze". The board drawn above the blank there is old behaviour, the same on the live site before this phase: 1" tips are thicker than that blank's tips.

### 5. The fresh sign-in after a stale one (WR-02), the steps above under behavior_unverified_items
expected: Second press saves.
result: passed 2026-12-24
note: On the Preview: one press, saved in 2 to 3 seconds. Repeated on the live site (founder: "all passed").

### 6. The plan 26-06 picker look: in App Default Settings on your own machine, choose 'As the live site will be until charging starts'
expected: The app shows what a signed-in shaper will have in the interim: all four Pro files, private as a choice, but new boards still start public; signed out shows today's site.
result: passed 2026-12-24
note: Seen on the live site itself rather than through the picker: an account with no Pro mark got the four files and a new board started public; signed out, only .brd worked (founder: "all passed"). The picker's own view was not looked at separately.

### 7. The founder's go-live steps in 25-GO-LIVE-CHECKLIST.md (now covering both phases): check, migrate 0021 and 0022, check, move the hand marks, Preview look, set SHAPER_TIERS_LIVE=interim, push, live look
expected: Each read-back count matches the checklist. These are the production halves carried over from Phase 25's verification.
result: passed 2026-12-24
note: Migrations 0021 and 0022 applied and read back; 262 accounts read, 12 of 12 marked accounts held, 0 missing, on the last run just before the push; SHAPER_TIERS_LIVE = interim on Production only; main 5242650c to 469dacb6, live 2026-12-24 23:41 PST.

## Summary

total: 7
passed: 7
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps
