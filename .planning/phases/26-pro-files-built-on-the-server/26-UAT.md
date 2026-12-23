---
status: testing
phase: 26-pro-files-built-on-the-server
source: [26-VERIFICATION.md]
started: 2026-12-23T23:37:03.053Z
updated: 2026-12-23T23:37:03.053Z
---

## Current Test

number: 1
name: Preview look on a real Vercel deploy (D-18): push the branch, open the private Preview link signed in as yourself, and save a 12'0" board's STEP and 3D .dxf (about 25 MB) and a long sheet and a .brd
expected: |
  Each file saves whole and opens in its program. This proves three things only Vercel can show: the file makers' helper thread starts there, a 25 MB reply gets past Vercel's reply limit, and the PDF maker runs inside Vercel's build.
awaiting: user response

## Tests

### 1. Preview look on a real Vercel deploy (D-18): push the branch, open the private Preview link signed in as yourself, and save a 12'0" board's STEP and 3D .dxf (about 25 MB) and a long sheet and a .brd
expected: Each file saves whole and opens in its program. This proves three things only Vercel can show: the file makers' helper thread starts there, a 25 MB reply gets past Vercel's reply limit, and the PDF maker runs inside Vercel's build.
result: [pending]

### 2. One-tap saving on your real iPhone (D-14): in Safari, then from the Home Screen app, press Export STEP File, Export 3D .dxf File, and Download PDF with One Long Sheet picked; then Export .brd File and Save
expected: Each shows Preparing... then saves from the tap. A failed answer shows the failed line. If one-tap does not save on the iPhone, switch the one constant PRO_FILE_DELIVERY from "form" to "blob" (two taps), which is built and tested.
result: [pending]

### 3. A slow mobile connection: save a 12'0" board's STEP on a slow phone connection
expected: The file arrives whole inside the two minutes the route allows (about 2 megabits a second is enough).
result: [pending]

### 4. ROCKER's Bottom press freeze: on ROCKER set Center Thickness 1" and Tail Tip Thickness 1", pick Arctic Foam 6'8" F, then press Bottom under Pin tips to (the four checks in 26-IPHONE-TESTS.md, 'On your iPhone')
expected: A second or so is fine. Several seconds means the app is slow, not the test. Measured on this Mac's production build: 3.7 s in Chromium and 4.3 s in WebKit.
result: [pending]

### 5. The fresh sign-in after a stale one (WR-02), the steps above under behavior_unverified_items
expected: Second press saves.
result: [pending]

### 6. The plan 26-06 picker look: in App Default Settings on your own machine, choose 'As the live site will be until charging starts'
expected: The app shows what a signed-in shaper will have in the interim: all four Pro files, private as a choice, but new boards still start public; signed out shows today's site.
result: [pending]

### 7. The founder's go-live steps in 25-GO-LIVE-CHECKLIST.md (now covering both phases): check, migrate 0021 and 0022, check, move the hand marks, Preview look, set SHAPER_TIERS_LIVE=interim, push, live look
expected: Each read-back count matches the checklist. These are the production halves carried over from Phase 25's verification.
result: [pending]

## Summary

total: 7
passed: 0
issues: 0
pending: 7
skipped: 0
blocked: 0

## Gaps
