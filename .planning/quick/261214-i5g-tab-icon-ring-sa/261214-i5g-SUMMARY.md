---
phase: quick-261214-i5g
plan: 01
subsystem: site icons
tags: [icon, favicon, tab, browser, brand, inter, sketch-027]
status: complete
requires: [sketch 027 E1 (the founder's pick, 2026-12-14), quick 261214-f8t (the Mac app icon), quick 261123-dn6 (Inter outlined)]
provides: [app/icon.svg as E1 outlines, app/favicon.ico with Chromium's 16/32/48 frames, tests pinning both]
affects: [every browser tab, bookmark and history entry; Windows shortcuts; older Safari]
tech-stack:
  added: []
  patterns: [letters outlined from the app's Inter with a quarter-unit hairline to match Chrome's live-font weight; ICO written by hand with PNG frames stored byte for byte]
key-files:
  created:
    - .planning/quick/261214-i5g-tab-icon-ring-sa/tab-icon-scripts.tar.gz
  modified:
    - app/icon.svg
    - app/favicon.ico
    - app/manifest.ts
    - lib/site/home-screen-icon.test.ts
    - e2e/home-screen-icon.spec.ts
    - brand/README.md
    - .planning/sketches/027-tab-favicon/README.md
decisions:
  - "The tab icon is sketch 027's E1 with the letters as outline paths and a 0.25-unit hairline of the same ink (measured closest to the approved live-font drawing: 3.25 at 16, 2.68 at 32; plain outlines 4.42 and 3.96)"
  - "favicon.ico is written by hand (struct), never by Pillow's saver, so each frame is Chromium's own PNG byte for byte"
metrics:
  duration: "about 30 minutes (13:20 to 13:51 PST, 2026-12-14), much of it the unit suite under a load average of 58 to 128"
  completed: 2026-12-14
actuals:
  tokens: 15500
  tasks: 4
  commits: 3
---

# Quick 261214-i5g: The tab icon — the ring and "sa" on a white rounded tile — Summary

**The browser tab now shows a small white rounded tile with the brand's ring inside it and "sa" in the middle (bold
"s", light "a", in the app's own ink) — sketch 027's E1 as the founder picked it, with the letters traced from the
app's own Inter so no browser needs a font to show them.**

## What a shaper sees now

- **Light tab bar:** the white tile melts into the white tab, so the ring is the icon's edge and "sa" sits inside it.
- **Dark tab bar:** a white rounded square with an even white margin round the ring — a tiny version of the Mac app
  icon approved this morning (`pictures/family-shipped-1600.png` shows them side by side).
- The cartoon shortboard is gone from tabs, bookmarks, history and the fallback icon file.
- **Browsers hold on to tab icons.** A tab already open on the live site may keep the board until a reload, or for a
  few days in bookmarks and history. Next.js gives both icon links a content-derived address
  (`/icon.svg?icon.2ms-otly3ftp1.svg` and `/favicon.ico?favicon.1hji8soe7bqg2.ico` on the dev server; the production
  build writes the same `favicon.ico?favicon.1hji8soe7bqg2.ico` and builds the SVG's address the same way from its
  built file name), so a fresh page load asks for the new pictures. A browser that fetches the bare `/favicon.ico` on its
  own — some bookmark and shortcut code paths — uses an address that never changes, and refreshes on its own schedule.
  Which of the two files Safari takes is left for the founder's own look.

## How the letters were made

- **Font:** `marketing/fonts/inter-latin-var.woff2` (Inter 4.001, "Version 4.001;git-66647c0bb", sha1
  `1dc044f4…6f3f`, 2048 units per em, one weight axis 100–900) — the very file the sketch measured and drew with.
- **Size and place:** copied from the approved `favicon-E1.svg` (font size 21.669, "s" pen at x 4.689, "a" at 16.396,
  baseline 21.862), checked by regular expression and re-derived from the sketch's `measure.json` with `build.py`'s
  formulas (farthest ink 553.780 at 1000 px, scale 0.0216693) — identical to three decimals.
- **Outlining:** fontTools instanced Inter at weight 700 ("s") and 300 ("a") and traced each letter into an SVG path.
  "s" 61 points, "a" 87 points; the farthest point 12.017 from the centre (the ring's inside edge is at 13).
- **Ink box:** 5.512, 9.878 to 26.490, 22.130 — against the sketch's measured 5.512, 9.878 to 26.488, 22.122 (within
  0.008).
- **The hairline:** Chrome darkens a live font's edges when it draws text; an outline drawn as a shape gets none of
  that, so plain outlines come out lighter and the thin "a" greys at 16. A line of the same ink a quarter of a unit
  wide round both letters gives the weight back.

## Against the approved E1 (both drawn by Chromium; mean difference per channel, largest of R/G/B, whole picture)

| | at 16 | at 32 |
|---|---|---|
| **Shipped (0.25 hairline)** — cap 3.6 / 3.0 | **3.25** (light and dark) | **2.68** (light and dark) |
| Plain outlines, no hairline (printed, not capped) | 4.42 | 3.96 |
| WebKit vs Chromium, same shipped file (printed, not capped) | 10.49 light, 11.65 dark | 3.65 light, 4.06 dark |

- **Alpha identical** at 16 and at 32 (every see-through and part-see-through pixel the same).
- **Nothing changed outside the letters' box** (16: columns 1–14, rows 3–12; 32: columns 4–27, rows 8–23): 0 pixels
  differ on the light and on the dark tab, at both sizes — the tile and the ring are the approved pixels exactly.
- The approved E1 rendered twice gave byte-identical pictures at 16, 32 and 48 (its embedded font had loaded).
- These are exactly the plan-time trial figures.

## favicon.ico

Three PNG frames, 16, 32 and 48, in that order (6,167 bytes: 821, 2,068, 3,224), each Chromium's own drawing of the
committed `app/icon.svg` at that size, stored byte for byte — the ICO container written by hand, every frame read back
with Pillow and found pixel-identical to its source, each frame holding only IHDR, IDAT and IEND. The old board icon
used the same format (PNG frames at 16, 32 and 48); PNG frames inside an .ico have been standard since Windows Vista and
are read by Chrome, Edge, Firefox and Safari. Next serves it with `sizes="48x48"` (the largest frame) and
`image/x-icon`.

**Check points (all passed, values as measured):**

| Size | Check | Result |
|---|---|---|
| 16 | corner alphas ≤ 16 | 1, 1, 12, 12 |
| 16 | (8, 0), (8, 1) opaque, red 100–200 | 164, 122 |
| 16 | (8, 2–4) white | white |
| 16 | "s" (5, 8) red < 128 | 82 |
| 16 | "a" row 9, x 11–13, red < 128 | (12, 9) = 80 |
| 32 | alpha 0 at corners and (1, 1) | 0 |
| 32 | (16, 0) white; (16, 1) red < 64; (16, 2) ink; (16, 4–9) white | white; 38; ink; white |
| 32 | "s" (10, 16) ink; "a" row 16, x 23–27, red < 64 | ink; (25, 16) = 42 |
| 48 | alpha 0 at corners, (1, 1), (2, 2) | 0 |
| 48 | (24, 0) white; (24, 2–3) ink; (24, 5–13) white | pass |
| 48 | "s" (15, 24) ink; "a" row 24, x 34–40, red < 64 | ink; (38, 24) = 30 |

## Gate

| Command | Result |
|---|---|
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0 (0 errors, 1 old warning in `lib/db/import-designs-action.test.ts`) |
| `npm test` | EXIT 1 under load (load average 58–128): 313 of 316 files, 16,439 passed, 5 failed, 2 skipped — four 5-second timeouts (rack-art ×2, board-surface ×2) and brd-fit's "well inside a second" at 1.33 s |
| the three failing files alone (`brd-fit`, `rack-art`, `board-surface`) | EXIT 0: 3 files, 1,928 passed |
| `PW_PORT=3137 npx playwright test e2e/home-screen-icon.spec.ts` | EXIT 0: 6 passed, 12 skipped (the head and file cases run on desktop only) |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` | EXIT 0: 54 passed, 3 skipped; the build's `icon.svg` and `favicon.ico` are byte-identical to `app/` |

TDD: the new unit cases failed on the board first (3 of 4 SVG cases; the 3 ICO pixel cases, the directory cases passing
because the old file had the same format), and the new browser cases failed (served SVG) before the drawing; all pass now.

## Pictures (`pictures/`, uncommitted)

- `tab16-zoom-shipped.png` — the active tab's icon cut out and blown up (light 1×, 2×, dark 1×, 2×): rows "Sketch E1
  (approved)", "Shipped icon.svg", "Shipped, drawn by WebKit (Safari)", "favicon.ico frames", "Plain outlines, no
  hairline", then the 48 frame on both colours. The shipped row is hard to tell from the approved row; the plain row's
  "a" is paler.
- `tabs-shipped-1600.png` / `tabs-shipped-1600-1x.png` — the light and dark Chrome-style strips, Retina and 1×, the
  shipped icon in the active tab and the approved E1 in the slot beside each strip (labelled "Sketch E1"); matches the
  sketch's `tabs-E1-1600-1x.png`.
- `safari-shipped-1600-webkit.png` — Safari-style compact tabs and a bookmarks bar drawn by WebKit, light and dark,
  shipped and approved side by side.
- `family-shipped-1600.png` — the tab icon at 32 beside the new Mac app icon (quick 261214-f8t) at 64, light and dark.
- `close-shipped-1600.png` — the shipped drawing at 256 with the sketch's geometry labels (letters 12.24 × 20.98, 47% of
  the ring's inside), at 128, and the browser's own 16 and 32 pixels blown up.

Zoom-crop differences from the approved crops (loose cap 4): shipped 1.06 at 1×, 0.87 at 2×; favicon.ico 1.08/1.11 at
1×; plain 1.47/1.28. Over the cap, explained and looked at: **WebKit 2×** 25.8 light / 32.0 dark — the same drawing set
one dot lower in WebKit's tab (after a 2-pixel shift it differs by 1.8 / 1.9); WebKit 1× dark 4.07 — the two engines'
different smoothing. **favicon.ico 2×** 14.3 / 18.4 — the 32 frame pasted on whole pixels while the tab holds the icon
half a pixel off the grid (the approved drawing in the page's own "Sketch E1" slot differs from the approved crop by
14.4 / 18.5 for the same reason). None is a drawing difference.

## Deviations from Plan

1. **Picture staging, one extra caption.** Besides the three "Today" captions, `stage.py` also rewrote the tab stage's
   note "Today's board icon is in the strip beside it." to "Sketch 027's approved E1 is in the strip beside it.", so the
   picture does not call the approved E1 the board. Staged copy only.
2. **Served address recorded from a dev server I started and stopped on 3137**, plus the production build's own files
   (the production suite does not print the head).

Otherwise the plan executed as written.

## Still open

- Task 5: the founder's look (pictures above; a real Chrome and Safari tab if he wants one). If he prefers no hairline,
  HOW-TO-RUN's last section rebuilds it.
- The docs commit for the pictures, `picture-scripts.tar.gz` and this SUMMARY, and any push, are the orchestrator's.

## Self-Check: PASSED

- FOUND: app/icon.svg, app/favicon.ico, tab-icon-scripts.tar.gz (5 files), picture-scripts.tar.gz (3 files), the six
  pictures.
- FOUND commits: ec5a43e4, bdbfd34d, 4f09b559.
- `git diff --stat feea7cc5 -- app/apple-icon.png public/ app/opengraph-image.png` is empty; `app/` holds only
  `favicon.ico` and `icon.svg` as tab pictures; no script loose in the quick folder.
