---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
plan: 05
subsystem: 3d, premium, brand
status: complete
tags: [premium, brand, 3d, shaping-bay]
requires:
  - "19-01: useBrand().activeBrand, the stand-in choices and their fixture logos"
provides:
  - "lib/geometry/shaping-bay.ts: bayBrandSideLogo, bayBrandEndLogo"
  - "components/3d/board-scene.ts: BayBrandLogo, BoardSceneHandle.setBrandLogo (and NOOP_HANDLE's), mountBoardScene's fourth options argument { brandLogo }, buildBay's internal hangLogos, DrawnBay.setBrandLogo"
  - "DOM: data-bay-logo-source (brand | founder) on the 3D host"
  - "e2e/brand-bay.spec.ts"
affects: [19-06, 19-07, 19-08]
tech-stack:
  added: []
  patterns:
    - "a scene option read at mount (no flash of the default), then replayed through a handle method on change"
    - "a per-hanging generation token: a texture that lands after a newer hanging began is disposed, never hung"
    - "re-hanging builds new planes at the new sizes and disposes the old planes, materials and textures"
key-files:
  created:
    - e2e/brand-bay.spec.ts
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-05-bay-wide-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-05-bay-square-side-wall-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-05-bay-tall-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-05-bay-no-room-square-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-05-bay-wide-iphone.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-05-bay-free-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-05-pictures-source.tar.gz
  modified:
    - lib/geometry/shaping-bay.ts
    - lib/geometry/shaping-bay.test.ts
    - components/3d/board-scene.ts
    - components/3d/three-d-screen.tsx
decisions:
  - "A logo whose shape is not a positive, finite number (never expected: the server validates every stored logo) hangs the founder's two, and the host says founder."
  - "The side and end places are written once as two small place lists inside hangLogos, shared by the founder's path and the shaper's, so both hang in exactly the same four spots."
  - "The 3D screen keeps the logo it mounted with in a ref; the change effect compares against it, so the first render never re-hangs what the mount already hung (React's development double-mount included)."
metrics:
  completed: 2026-12-07
actuals:
  tokens: 8600
  tasks: 2
  commits: 5
---

# Phase 19 Plan 05: A premium shaper's logo on the bay's four walls Summary

The 3D bay hangs a premium shaper's own logo, as uploaded, in the four places the founder's logos hang — fitted to each
place by its shape through two small pure fits in `lib/geometry/shaping-bay.ts` — from the first frame, stays alone on the
back wall with the room hidden, and re-hangs in place if the logo changes; a free shaper's bay is exactly today's.

## What changes for the founder

- **A premium shaper with a logo stored sees their own logo on all four walls of 3D.** It hangs where your logos hang
  today. On the two side walls it sits inside the square your circle fills (800 mm), centred where the circle is: a wide
  logo takes the square's width, a tall one its height. On the two end walls it takes your line logo's width (2.3 m),
  but its height is capped at that same 800 mm, so a square logo is one size on all four walls and a tall logo stands at
  most 800 mm high. Its top is always where your line logo's top is (2.16 m up), so no logo ever comes within 399 mm of
  the shelves.
- **It shows as uploaded.** Its own colours, with a see-through background showing the wall behind it — no white
  stencil. Like your logos today, it is not lit by the room's lights, so it reads the same in the theme room and the
  blue room.
- **With the room hidden, it stays alone on the back wall**, exactly as your line logo does today; the other three go
  with the room.
- **It is there from the first frame.** Your logos never flash up first and then change. If the shaper changes their
  logo while on 3D (the upload in plan 19-06), the walls re-hang in place and the view is kept.
- **Nothing changes for anyone else.** A signed-out visitor, a free shaper, or a premium shaper who has not uploaded a
  logo yet sees today's bay with your circle and line logo — `e2e/three-d-bay.spec.ts`, untouched, still passes.

## The fits, from the code beside UI-SPEC § 12

Computed by `bayBrandSideLogo` / `bayBrandEndLogo` (the script is in `pictures/19-05-pictures-source.tar.gz`, `fits.ts`).
The end walls switch from "full width" to "height-capped" at 2304 ÷ 800.4 = 2.8786 : 1.

| Logo proportions | Side walls, code (w × h, mm) | Side walls, § 12 | End walls, code (w × h; bottom edge) | End walls, § 12 |
|------------------|------------------------------|------------------|--------------------------------------|-----------------|
| 8.63:1 (the line logo) | 800.4 × 92.7 | 800.4 × 92.7 | 2304.0 × 266.8; 1893.2 | 2304 × 266.8; 1893.2 |
| 4:1 | 800.4 × 200.1 | 800.4 × 200.1 | 2304.0 × 576.0; 1584.0 | 2304 × 576.0; 1584.0 |
| 2:1 | 800.4 × 400.2 | 800.4 × 400.2 | 1600.8 × 800.4; 1359.6 | 1600.8 × 800.4; 1359.6 |
| 1:1 | 800.4 × 800.4 | 800.4 × 800.4 | 800.4 × 800.4; 1359.6 | 800.4 × 800.4; 1359.6 |
| 1:2 | 400.2 × 800.4 | 400.2 × 800.4 | 400.2 × 800.4; 1359.6 | 400.2 × 800.4; 1359.6 |

Every row agrees. The unit tests never use these numbers: each expected size is generated from `baySideLogo()` and
`bayEndLogo()` (ruling 5).

## Pictures for the founder's look (Task 3)

Under `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/`, taken on this plan's dev
server (port 3105, webpack) with a scratch picture spec, archived in `19-05-pictures-source.tar.gz`:

1. `19-05-bay-wide-desktop.png` — the wide (4:1) test logo across the back wall where the line logo was, first view.
2. `19-05-bay-tall-desktop.png` — the tall (1:2) test logo on the back wall: narrower, 800 mm high, top kept.
3. `19-05-bay-square-side-wall-desktop.png` — Walk Around, Side: the square test logo on the side wall where the circle
   hangs, the same size.
4. `19-05-bay-no-room-square-desktop.png` — the square logo with no room: alone, on the back wall.
5. `19-05-bay-wide-iphone.png` — the wide test logo on an iPhone.
6. `19-05-bay-free-desktop.png` — a free visitor: today's bay with the line logo.

Each was looked at before it was committed: the logo is on the wall it names, right way up, not stretched, its teal and
white with the wall showing round it; inside the circle's square on the side wall; alone with the room hidden; the free
picture is today's bay.

## Founder's look: Approved (2026-12-07)

The founder saw the six pictures (a wide logo across the back wall, a tall one capped and no lower, a square one in
the circle's place on the side wall, the logo alone on the back wall with the room hidden, the bay on an iPhone, and
a free shaper's bay unchanged) and answered **"Approved"**. Merged to `premium-branding` as d1b6f6c3.

## Tasks and commits

| Task | What | Commit |
|------|------|--------|
| 1 (RED) | Tests for the shaper's logo size on each wall | 83ddd56b |
| 1 (GREEN) | `bayBrandSideLogo`, `bayBrandEndLogo` | 59ddd236 |
| 2 (1)-(2) | The scene hangs the shaper's logo from mount, re-hangs on change; the 3D screen reads the brand | e22af493 |
| 2 (3) | `e2e/brand-bay.spec.ts` | fa42dd49 |
| 3 | Pictures, picture source and this summary | (this commit) |

## Verification

- `npx tsc --noEmit`: exit 0. `npm run lint`: exit 0 (one warning in `lib/db/import-designs-action.test.ts`, not this
  plan's).
- `lib/geometry/shaping-bay.test.ts`: all 165 pass — 157 in the whole-file run, and the 8 `boardPlace` tests that timed
  out at 120 s with the machine's load average over 400 passed when re-run alone (32 of 32 `boardPlace` tests).
  `components/3d/three-source.test.ts`: 4 of 4.
- `e2e/brand-bay.spec.ts`: desktop 6 of 6 (two load timeouts on the first run passed alone), iPhone and Android 10 of 10
  (the two desktop-only tests skipped).
- `e2e/three-d-bay.spec.ts` (unchanged) and `e2e/three-d-screen.spec.ts` on iPhone, Android and the computer: 121 passed,
  23 skipped (device-only tests), 3 failed on Android — 8d, 12 and 13, all timeouts at a load average near 400 — and
  those 3 passed when re-run alone (46 s).
- Acceptance greps: `setBrandLogo` 6 times in `board-scene.ts`, `bayLogoSource` once, `useBrand()` once in the 3D
  screen, `alphaTest` 0; nothing removed from `shaping-bay.ts`; `e2e/three-d-bay.spec.ts` unchanged.
- `npm test` (the whole unit suite) was not run in full in the worktree: at a load average of 230–480 the geometry suite
  alone took 23 minutes. Every unit test file this plan touches or that imports the changed files passed; the
  orchestrator's post-merge suite covers the rest.

## Deviations from Plan

None — plan executed as written. The picture spec first reused one browser's cookie between pictures, so the "free"
picture first showed the tall logo; the picture script now clears cookies before each picture and the free picture was
re-taken (a picture-script fix, no app code changed).

## Threat Flags

None. The scene draws only `activeBrand`'s logo (null unless premium with a stored logo, 19-01); stale pictures are
dropped by the generation token; every re-hang disposes its planes, materials and textures (T-19-18 to T-19-20).

## Known Stubs

None.
