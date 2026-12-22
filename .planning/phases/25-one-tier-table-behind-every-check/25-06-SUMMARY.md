---
phase: 25-one-tier-table-behind-every-check
plan: 06
subsystem: entitlements
status: complete
tags: [tiers, dev-picker, settings-dialog, playwright, production-build]

requires:
  - phase: 25-01
    provides: "TIER_VIEW_COOKIE, tierViewCookieString, tierViewClearCookieString, the server reading the picker's cookie only outside a production build"
  - phase: 25-05
    provides: "useEntitlements().picker ({ choice, switchOn } or null) handed down by the root layout"
provides:
  - "components/tier-picker.tsx: the dev-only SEE THE APP AS row (five choices, a cookie set or cleared, a refresh)"
  - "App Default Settings draws it lazily behind the literal NODE_ENV check, only when the server says the picker is on"
  - "e2e/helpers/tier.ts: tierView(page, choice) for every later browser spec"
  - "e2e/tier-picker.spec.ts and e2e/prod/tier-picker.spec.ts"
affects: [26, 27, 28, 29, 30, 32]

tech-stack:
  added: []
  patterns:
    - "A dev-only client file is kept out of the live build by a module-level `process.env.NODE_ENV !== \"production\" ? lazy(() => import(...)) : null`, and a production spec scans .next/static for its marker with a control marker and a file count"
    - "A browser spec sets a tier with tierView(page, choice) before its first goto"

key-files:
  created:
    - components/tier-picker.tsx
    - e2e/helpers/tier.ts
    - e2e/tier-picker.spec.ts
    - e2e/prod/tier-picker.spec.ts
    - .planning/phases/25-one-tier-table-behind-every-check/pictures/picker-computer.png
    - .planning/phases/25-one-tier-table-behind-every-check/pictures/picker-phone.png
    - .planning/phases/25-one-tier-table-behind-every-check/pictures/prod-no-picker.png
    - .planning/phases/25-one-tier-table-behind-every-check/pictures/picker-free.png
    - .planning/phases/25-one-tier-table-behind-every-check/pictures/picker-low.png
    - .planning/phases/25-one-tier-table-behind-every-check/pictures/picker-high.png
  modified:
    - components/app-settings-dialog.tsx

key-decisions:
  - "The row lays out My own account across the whole first line, then the four views two to a line in D-06's order, so As the live site is today fits without crowding on a phone"
  - "The row sits after YOUR BRAND behind its own hairline, drawn by the picker file itself, so the hairline is absent wherever the row is"

metrics:
  duration: 45min
  completed: 2026-12-22
  tasks: 2
  files: 11

actuals:
  tokens: 6700
  tasks: 2
  commits: 2
---

# Phase 25 Plan 06: See the app as — the founder's dev-only tier picker Summary

**On his own machine, App Default Settings now has a SEE THE APP AS row, which shows the app as a Free, low-tier or high-tier shaper or as the live site is today. My own account switches it back. Tests prove that a production build has no such row, ignores its cookie and ships none of its code.**

## What it does

- **The row** (`components/tier-picker.tsx`). It has the label SEE THE APP AS and five choices in the ruled order: My own account, Free, Low tier, High tier, As the live site is today. Under them is one muted line: "Only on this machine. It changes what this browser is shown, never the account." The buttons copy the Imperial/Metric pair: same pressed colours, and 44-dot boxes on a finger (`coarse`). My own account shows as picked whenever no cookie is set (D-18).
  - Pressing a tier sets one session cookie (`tierViewCookieString`) and refreshes the page.
  - Pressing My own account removes the cookie (`tierViewClearCookieString`) and refreshes.
  - It calls no Server Action, reads no storage and never touches the account record.
  - The markers are `data-tier-picker`, plus `data-tier-switch` (`on` or `off`) and `data-tier-choice` (`own`, `free`, `low`, `high`, `live-today`).
- **How the dialog loads it.** `components/app-settings-dialog.tsx` holds a module-level `const TierPicker = process.env.NODE_ENV !== "production" ? lazy(() => import("@/components/tier-picker")) : null`. It draws the row inside a `Suspense` with no fallback, after YOUR BRAND and above the footer. The row only appears when the literal `NODE_ENV` check passes and `useEntitlements().picker !== null`. Next writes "production" into that check when it builds, so the import is dead code and the build drops the picker's file.
- **What the scan of the built files found.** It read 107 `.js` files under `.next/static` (webpack production build). The picker's marker appeared in **0** of them. The dialog's own brand marker `data-app-settings-brand` appeared in 1 (`chunks/5836-….js`), which proves the scan reads the real build. A grep of `.next/server` also found none of the row's words.

## Commits

| Task | Commit | What changed for the founder |
|------|--------|------------------------------|
| 1 | `4d65a808` | The SEE THE APP AS row in App Default Settings, on a computer and a phone; the `tierView` helper; the dev-server spec; five pictures |
| 2 | `1de52a0a` | The production-build spec (no row, a dead cookie, no code in the browser's files) and the production picture |

## Tests

- `PW_PORT=3130 npx playwright test e2e/tier-picker.spec.ts --project=desktop --project=iphone` (IS_WEBPACK_TEST=1): tp1 to tp7 passed on both projects, 16 passed and 1 skipped (tp2 is iPhone only). tp8, the picture test, then passed on its own once it waits longer for the first load (see the third deviation).
- `PW_PROD_PORT=3180 npm run test:e2e:prod` (run through `vercel env run` with IS_WEBPACK_TEST=1): **65 passed, 7 skipped, exit 0**. That covers every production spec, the old ones unchanged, and the new spec ran and passed. The new spec alone with pictures: 3 passed.
- `npx vitest run components/brand components/entitlements-provider-source.test.ts`: 51/51 passed (the settings dialog still imports nothing that draws a sheet).
- `npx next typegen`, `npx tsc --noEmit` and `npm run lint` all exit 0. Lint shows 3 warnings, all in test files this plan doesn't touch, and they were there before.
- `npm test`: **361 files, 18,103 passed, 2 skipped, exit 0.**
- `package.json` and `package-lock.json` are unchanged.

## Pictures for the founder

- `.planning/phases/25-one-tier-table-behind-every-check/pictures/picker-computer.png`: the row on a computer, with My own account picked.
- `.planning/phases/25-one-tier-table-behind-every-check/pictures/picker-phone.png`: the row on an iPhone, with My own account picked.
- `.planning/phases/25-one-tier-table-behind-every-check/pictures/prod-no-picker.png`: the production build's dialog, which ends at YOUR BRAND with no row.
- The orchestrator asked to see free, low and high as he would see them. These three are on a computer: `pictures/picker-free.png` and `pictures/picker-low.png` (YOUR BRAND locked) and `pictures/picker-high.png` (YOUR BRAND open, with its fields and preview).

I looked at each picture. The row sits in the dialog like its neighbours, with nothing clipped and nothing pushed sideways on the phone.

## The one thing the founder still has to do

For the row to show on his own machine, he adds two Development-only settings in Vercel's Environment Variables, each with the value `1`, and leaves both unset in Production and Preview:

- `SHAPER_TIER_PICKER`: shows the row.
- `SHAPER_TIERS_LIVE`: turns the new tiers on for his machine.

Then he pulls the Development settings onto his machine the usual way and restarts his dev server.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The cookie write moved into a small function outside the component**
- **Found during:** Task 1
- **Issue:** React's lint rule (`react-hooks/immutability`) refuses `document.cookie = …` inside a component's own function.
- **Fix:** `writeTierCookie(next)` at module level, called from the press handler. Behaviour is unchanged.
- **Commit:** `4d65a808`

**2. [Rule 1 - Bug, in the spec] A goto straight after a pick is retried, and the dev badge is hidden**
- **Found during:** Task 1
- **Issue:** On the iPhone profile, `page.goto("/design/3d")` straight after a pick was "interrupted by another navigation" while the refresh settled. Separately, the dev server's corner badge covered the row's first choice in the phone picture.
- **Fix:** `gotoAfterPick` retries the goto, and `hideDevBadge` runs in `beforeEach`. The 3D check now waits up to 60 s for "Preparing…" to become "Export STEP File". An unlocked button shows Preparing first; a locked one never does.
- **Commit:** `4d65a808`

**3. [Rule 3 - Blocking, in the spec] The picture test waits up to 90 s for React to take over each fresh load**
- **Found during:** Task 1
- **Issue:** The first load on the high tier took longer than the settings helper's 20 s. A test probe showed the page did hydrate, just slowly, on a dev server compiling the open brand's code.
- **Fix:** The picture test waits up to 90 s for that before opening settings.
- **Commit:** `4d65a808`

### What differed from the plan

- **Three extra pictures** (`picker-free.png`, `picker-low.png`, `picker-high.png`). The orchestrator asked for them; they are not in the plan's `files_modified`.
- **`npm test` ran once at the end and was awaited** before this summary, as the wave rulings ask, rather than being left in the background.
- **How the production build ran.** It went through `npx --no-install vercel env run -- …` with `IS_WEBPACK_TEST=1`, because Turbopack can't resolve `next` in a worktree. So the local `next start` had the Development settings, including `SHAPER_TIER_PICKER` if the founder has set it. That makes the "no row, dead cookie" checks a real test of the build-time guard.

## Known Stubs

None.

## Threat Flags

None. The only new surface is the dev-only cookie that the plan's threat model already covers (T-25-02, T-25-23, T-25-24). The production spec proves the mitigations.

## Self-Check: PASSED

- FOUND: components/tier-picker.tsx, e2e/helpers/tier.ts, e2e/tier-picker.spec.ts, e2e/prod/tier-picker.spec.ts, and the six pictures
- FOUND: commits 4d65a808 and 1de52a0a

## The founder's look (2026-12-22)

The founder added `SHAPER_TIER_PICKER=1` and `SHAPER_TIERS_LIVE=1` to Vercel's Development settings, pulled them into
the phase checkout and ran `npm run dev` there. Having tried See the app as on his own machine, his verdict: "looks good
and helpfull". The picture check at the end of the phase is passed on his word.
