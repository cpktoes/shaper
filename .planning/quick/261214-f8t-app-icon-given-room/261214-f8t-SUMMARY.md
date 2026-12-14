---
phase: quick-261214-f8t
plan: 01
subsystem: site
tags: [icon, app-icon, pwa, manifest, maskable, apple-touch-icon, launchpad, dock, brand]
requires:
  - phase: sketch-026
    provides: "candidate A, the founder's pick of 2026-12-14, and its approved pictures/mac-A.png"
provides:
  - "the installed app's icon on a computer: the ring logo in ink on a white rounded square with room and a soft shadow (purpose any, 192 and 512)"
  - "the full-bleed maskable pair (192 and 512) for Android and for Chrome on a Mac, the ring at 62.4% (78% of the middle 80%)"
  - "the iPhone's full-bleed apple-icon (180), the ring at 78%"
  - "a manifest listing four icons, two any then two maskable"
  - "a pixel-reading icon test (node:zlib) and a served-icon spec that reads each PNG's size from its bytes"
affects: [app/manifest.ts, the installed app, brand/README.md]
actuals:
  tokens: 7300
  tasks: 5
  commits: 4
tech-stack:
  added: []
  patterns:
    - "icons drawn by headless Chrome at their exact size from the brand master's paths, never resized, pixels checked"
    - "a small PNG reader inside the unit test (IHDR, IDAT through inflateSync, five row filters)"
key-files:
  created:
    - public/home-screen-icon-maskable-192.png
    - public/home-screen-icon-maskable-512.png
    - .planning/quick/261214-f8t-app-icon-given-room/icon-scripts.tar.gz
    - .planning/quick/261214-f8t-app-icon-given-room/picture-scripts.tar.gz
  modified:
    - public/home-screen-icon-192.png
    - public/home-screen-icon-512.png
    - app/apple-icon.png
    - app/manifest.ts
    - lib/site/home-screen-icon.test.ts
    - e2e/home-screen-icon.spec.ts
    - brand/README.md
key-decisions:
  - "The computer's icon carries the Mac's rounded square, margin and shadow itself, because Chrome on a Mac stores the purpose-any picture as served"
  - "Android gets its own full-bleed maskable pair; no picture is marked for both purposes"
  - "The maskable ring is drawn at 62.4% (78% of the middle 80%), because Chrome on a Mac picks the maskable picture and masks it into the rounded square itself (the coordinator's install test, 2026-12-14)"
requirements-completed: [f8t-R1, f8t-R2, f8t-R3, f8t-R4, f8t-R5]
duration: 45min
completed: 2026-12-14
status: complete
---

# Quick 261214-f8t: The installed app's icon, the ring logo given room — Summary

**On a Mac the installed app's icon is now a white rounded square with room around it and a soft shadow beneath, with the
ring logo in the app's dark ink inside. It is sketch 026's A, and a 1024 render matches the approved `mac-A.png` pixel for
pixel. iPhone and Android get the same logo on a full white square, which the phone rounds or cuts itself.**

## What changed for a shaper

- **On a computer** (Chrome or Edge, installed): Launchpad and the Dock now show Shaper Assistant as a white rounded
  square, the same size as the apps beside it, with see-through corners and margin, a soft shadow, and the ring logo with
  "shaper assistant .com" in ink inside. Before, it was a plain white square with the ring running edge to edge.
- **On an iPhone or iPad**: a white square with the ring logo at 78%, which iOS rounds itself. The rounding never reaches
  the ring.
- **On Android**: a new picture for the phone to cut to its own shape (a circle or a rounded square). Before, Android shrank
  the square onto a white circle. The ring sits at 62.4% of the picture, which is 78% of the middle 80% that the phone
  keeps, so the cut never touches the ring or the words.
- **Chrome on a Mac takes that same picture.** The coordinator's install test (Chrome for Testing, installed from a local
  server) showed Chrome picking the maskable 512 and masking it into the Mac's rounded square itself. Drawn at 72%, the
  ring filled about 90% of the tile. Redrawn at 62.4% (78% × 80%), it lands at 78% of the tile, which is sketch A as the
  founder approved it. The any pair is kept for older macOS and Windows.
- **The browser tab** keeps the board drawing, unchanged (`app/icon.svg`, `app/favicon.ico`; still no `icon*` picture
  under `app/`).
- **Reinstall note:** Chrome keeps the icon it was given at install. An app installed before this change shows the new
  icon only after it is removed and installed again.

## The five files

| File | Kind | Size | PNG colour type | Bytes |
|------|------|------|-----------------|-------|
| `public/home-screen-icon-192.png` | computer (any), rounded square | 192 | 6 (RGBA) | 12,490 |
| `public/home-screen-icon-512.png` | computer (any), rounded square | 512 | 6 (RGBA) | 36,620 |
| `public/home-screen-icon-maskable-192.png` | Android and Chrome on a Mac (maskable), full bleed | 192 | 2 (RGB) | 8,652 |
| `public/home-screen-icon-maskable-512.png` | Android and Chrome on a Mac (maskable), full bleed | 512 | 2 (RGB) | 25,479 |
| `app/apple-icon.png` | iPhone / iPad, full bleed | 180 | 2 (RGB) | 10,099 |

Each file holds only the IHDR, IDAT and IEND chunks, with no text chunks.

## The drawing's numbers (printed by make-icons.py, against the plan's table)

| Kind | Square | frac | Ring width | Radius | Words scale | Ring top | Plan |
|------|--------|------|-----------|--------|-------------|----------|------|
| mac | 824 | 0.78 | 10.00 | 316.36 | 0.32330 | 0.18617 | same |
| apple | 1024 | 0.78 | 12.43 | 393.15 | 0.40177 | 0.11000 | same |
| maskable | 819.2 (the middle 80%) | 0.78 (0.624 of 1024) | 9.94 | 314.52 | 0.32142 | 0.18800 | the plan's 0.72 / 12.43 / 362.43 / 0.37087 / 0.14 were replaced after the install test |

The maskable ring is derived by the script's own formula (`width = 10 × side / 824`, `outer = side × frac`) with the
side set to the middle 80% of the picture (819.2) and the fraction to 78%. That keeps the ring's weight in proportion to
its size exactly as in the approved mac A (10 / 642.72). Keeping the old 12.43 width at the smaller size would draw it
about 25% heavier.

## Check points (make-icons.py on the saved files; the unit test checks the same points, except the shadow)

| File | Result |
|------|--------|
| any 192 | corners and (21,21) and (6,96) alpha 0; tile top (96,27) = 255,255,255,255; shadow (96,176) alpha 19; ring's first solid pixel at 36 (expected 35.74), solid ink on it |
| any 512 | corners and (55,55) and (15,256) alpha 0; tile top (256,72) white opaque; shadow (256,468) alpha 26; ring at 95 (expected 95.32), ink on it |
| maskable 192 | corners and (96,12) white opaque; ring at 36 (expected 36.10), ink; farthest drawn pixel 60.62 px = 0.3157w (limit 0.40w) |
| maskable 512 | corners and (256,31) white opaque; ring at 96 (expected 96.26), ink; farthest drawn pixel 160.34 px = 0.3132w (limit 0.40w) |
| apple 180 | corners and (90,11) white opaque; ring at 20 (expected 19.80), ink |

**The 1024 Mac render against sketch 026's `pictures/mac-A.png`:** the mean absolute difference was R 0.0000, G 0.0000,
B 0.0000 and A 0.0000, and the largest single difference was also 0 on every channel. The shipped drawing is the approved
sketch, pixel for pixel.

**Red first:** against the old pictures, 6 of the 8 new computer-icon cases failed (colour type, see-through points and
ring position, for both sizes). The "tile top is white" case passed, because the old square was white at that point too.
In Task 2, the manifest's exact-list case failed (two icons listed, not four) before the manifest changed.

## Gate

| Command | EXIT | Result |
|---------|------|--------|
| `npx next typegen` | 0 | types generated |
| `npx tsc --noEmit` | 0 | clean |
| `npm run lint` | 0 | 0 errors, 1 warning, which was already there (`lib/db/import-designs-action.test.ts:42`, `_calls` unused; a file this task did not touch) |
| `npm test` (first run) | 1 | 314 of 316 files passed, 16,433 tests passed, 2 failed, 2 skipped, in 939 s. Both failures were timeouts under machine load (load average about 48 to 62): `components/summary/bottom-sheet-fit.test.ts` (60 s timeout) and `lib/geometry/finished-rail.test.ts` (5 s timeout) |
| `npx vitest run` on those two files alone | 0 | 2 files, 398 tests passed, in 92 s |
| `PW_PORT=3137 npx playwright test e2e/home-screen-icon.spec.ts e2e/install-hint.spec.ts` | 0 | 35 passed, 16 skipped (by design: the head checks run on the desktop project only), 1.9 min |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` | 0 | 54 passed, 3 skipped, 2.1 min |

**Gate rerun after e7318855 (the maskable ring at 62.4%):**

| Command | EXIT | Result |
|---------|------|--------|
| `npx vitest run lib/site/home-screen-icon.test.ts` | 0 | 25 passed |
| `npm test` | 1 | 309 of 316 files passed, 16,424 tests passed, 11 failed, 2 skipped, in 973 s. All 11 failures were timeouts, at a load average of 165 to 217 from processes outside this task. The files were cad-files, blank-fit, bottom, finished-rail, guide-rails, shaping-bay and design-snapshot |
| those 7 files together | 1 | 3 files passed (cad-files, bottom, shaping-bay); 6 tests in 4 files timed out again (load about 150) |
| each of the 4 remaining files alone | 0 | design-snapshot 135 passed, guide-rails 32 passed, finished-rail 28 passed, blank-fit 86 passed |
| `PW_PORT=3137 npx playwright test e2e/home-screen-icon.spec.ts e2e/install-hint.spec.ts` | 1 | not run: the suite's dev server could not start, because the coordinator's own `next dev` on port 3141 (pid 80215) holds this checkout's dev lock ("Another next dev server is already running"). It was left alone, as instructed. The last passing run of this command was before e7318855 (35 passed) |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` | 0 | 54 passed, 3 skipped |

The served-icon spec checks the four icons' purposes and their sizes from the bytes; e7318855 changed neither, only
the maskable ring's drawing. It still needs one run once port 3141's dev server is stopped.

Scoped runs during the tasks: the unit icon file went from 14 to 25 cases, all passing. `e2e/home-screen-icon.spec.ts`
passed 4 of 4 on the desktop project after Task 1 (unchanged) and after Task 2 (four icons, purposes, sizes from the
bytes, a 180 apple icon of colour type 2).

## Pictures (`pictures/`, for the founder's look)

- `launchpad-shipped-1600.png`: the sketch's Launchpad row with the shipped 512 file in the candidate slot (tagged
  SHIPPED) and sketch A drawn by the sketch's own `icon()` at the row's end (tagged SKETCH). The two are
  indistinguishable, and both match `launchpad-A-1600.png`'s candidate. Each is a white rounded square the size of its
  grey neighbours.
- `stage-shipped-1600.png`: all three stages on the light wallpaper. In Launchpad and the Dock, the shipped icon (with
  the dot under it) and sketch A after the line look identical. On the iPhone the shipped `apple-icon.png` sits under
  the sketch's iOS clip beside sketch A. Each of those pairs matches. On Android the shipped maskable 512 (redrawn at
  62.4%) sits under the circle beside the sketch's own Android drawing at 72%. The shipped ring there now reads a
  little smaller, which is the intended change.
- `stage-shipped-1600-dark.png`: the same on the dark wallpaper. The white tiles and the shadow read the same as in
  `all-A-1600-dark.png`; the Android pair differs as on the light wallpaper.
- `files-after-on-grey.png`: the five shipped files at 1:1 on #8a8a8a: any 512 and any 192 (rounded square, clear
  corners, soft shadow), maskable 512 and 192 (full white squares, smaller ring), apple 180 (full white square).
- `files-before-on-grey.png`: the three old files from commit e87c409a: white squares with a near-black ring running
  edge to edge.
- `android-cuts.png` (redrawn at 62.4%): the maskable 512 cut to a circle and to a rounded square (radius 0.2w). Both
  leave wide white room around the ring.
- `iphone-look.png`: the apple 180 under a 0.224w rounded mask, the way an iPhone shows it. The corners never reach the
  ring.

## Archives

- `icon-scripts.tar.gz` (committed): `make-icons.py` and `HOW-TO-RUN.txt`.
- `picture-scripts.tar.gz` (left uncommitted with the pictures and this SUMMARY): `stage-shots.cjs` (the sketch's
  `index.html` copied with a swap script, shot with the project's own Playwright at 1600 wide, scale 2) and
  `make-pictures.py`.

## Commits

| Task | Commit | What |
|------|--------|------|
| 1 | b44e343f | the any pair redrawn as the Mac's rounded square, plus the PNG reader and computer-icon checks |
| 2 | 6a109075 | apple-icon and the maskable pair, the manifest's four icons, both tests |
| 3 | 46aac81b | the brand notes (sections 4 and 5) and `icon-scripts.tar.gz` |
| 3b (after the install test) | e7318855 | the maskable ring redrawn at 62.4%; test, manifest comment, brand notes and a re-made `icon-scripts.tar.gz` (a new commit, history not rewritten) |

## Deviations from Plan

- **The launchpad picture adds a SHIPPED tag** under the shipped icon (the plan only asked to retag "Today" as
  "Sketch"), so the two white tiles can be told apart. The Dock's caption was reworded the same way: "the shipped icon
  ... After the line: sketch A."
- **Red in Task 1** was 6 of 8 failing cases, not all 8 (see above). This is expected for the white-tile point.
- **The maskable ring moved from 72% to 62.4%** after the coordinator's Chrome install test. Chrome on a Mac picked the
  maskable picture and masked it into its rounded square itself, so the 72% ring filled about 90% of the tile. The
  numbers, check points, test constant, manifest comment, brand notes and HOW-TO-RUN were all changed to match.
- Otherwise the plan was executed as written. No package was installed and nothing changed in the database.

## Open (closed by the orchestrator in Task 5)

- Settled by the coordinator's install test: Chrome on macOS masks the maskable picture into its rounded square. With
  the ring now at 62.4%, a repeat install should show the ring at about 78% of the tile. If Chrome again places the picture
  unscaled (the old ring's top at row 72 matched the file's own row 72), the new ring's top lands at about row 96 of the
  icns 512. That repeat test is still to be done.
- The founder's look at the pictures, then the docs commit (pictures, `picture-scripts.tar.gz`, this SUMMARY) and the
  push by the go-live recipe when he says so. After it is live, he removes the installed app and installs it again from
  www.shaperassistant.com.

## Self-Check: PASSED

- All five icon files are present at the sizes and colour types in the table, and both archives are present.
- All seven pictures are present, and each was looked at.
- Commits b44e343f, 6a109075, 46aac81b and e7318855 are on `premium-branding`.
