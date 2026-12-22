---
phase: 25-one-tier-table-behind-every-check
plan: 05
subsystem: entitlements
tags: [tiers, entitlements, react-context, layout, source-contract, vitest, playwright]
status: complete

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: "25-01: lib/entitlements-server.ts resolveEntitlementsHandoff(), lib/entitlements/reader.ts EntitlementsHandoff, lib/entitlements/tier-table.ts FeatureId"
provides:
  - "components/entitlements-provider.tsx: EntitlementsProvider and useEntitlements() answering { tier, live, unreadable, has(feature), limits, picker }"
  - "app/layout.tsx: the eighth handoff (resolveEntitlementsHandoff) in the one Promise.all, mounted outside BrandProvider"
  - "the brand context without its two Pro flags (premium, proFiles)"
  - "four screens asking the hook by feature id: private-boards, private-by-default, step-export + dxf-export, long-sheet"
  - "components/entitlements-provider-source.test.ts: 16 source-contract assertions holding all of the above"
affects: [25-06, 25-07, 25-08, 27]

actuals:
  tokens: 6000
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A screen that draws a Pro feature asks `useEntitlements().has(\"<feature id>\")` and keeps its old local name (premium, proFiles), so the rest of the component and its source tests are untouched"
    - "Outside a provider the hook answers today's free account rather than throwing, so a component drawn alone still renders"

key-files:
  created:
    - components/entitlements-provider.tsx
    - components/entitlements-provider-source.test.ts
  modified:
    - app/layout.tsx
    - components/brand-provider.tsx
    - components/setup/board-rack.tsx
    - components/setup/board-name-prompt.tsx
    - components/setup/rack-caption.tsx
    - components/setup/rack-card-menu.tsx
    - components/3d/three-d-screen.tsx
    - components/3d/use-cad-files.ts
    - components/template/export-preview-dialog.tsx
    - components/setup/board-name-prompt.test.ts

key-decisions:
  - "The 3D page opens its CAD pair only when the tier has BOTH step-export and dxf-export; one locked line for the pair stays, a lock per file is Phase 27's"
  - "The save box's line asks private-by-default (does a new board start private?), not private-boards, because that is what the line is about"
  - "Out of a provider, useEntitlements() answers free-on-today's-site (no Pro feature, privateBoards 0, picker null)"

duration: ~2h40m (most of it waiting on a loaded machine)
completed: 2026-12-21
---

# Phase 25 Plan 05: One tier answer for every screen that draws a Pro feature Summary

**Every page is now handed what the shaper's tier includes, once, beside the other settings, and the Board Rack, the save box, the 3D page and the export preview each ask that answer about the one feature they draw, instead of guessing "Pro" from whether the brand loaded. Nothing a shaper sees changes.**

## What a shaper would notice

Nothing, with the go-live switch off, which is what this plan set out to do. Underneath, moving a feature between tiers in the tier table now moves it on its screen with no other edit, and a shaper whose brand fails to load can no longer have a Pro file unlocked (or locked) by that failure: the tier decides that alone.

## Which feature id each screen asks, and why

| Screen | Asks | Why |
| --- | --- | --- |
| Board Rack (`board-rack.tsx`) and its ⋯ menu (`rack-caption.tsx`, `rack-card-menu.tsx`) | `private-boards` | The Make public tick goes both ways only for a shaper who may keep boards private. The local `premium` and `rackShopRowOf({ shop, premium, canUnhide })` keep their names; only the menu's prop comments changed. |
| Save box (`board-name-prompt.tsx`) | `private-by-default` | Its line says a new board joins the Shop, so it asks whether this tier starts new boards private. Off-switch, both ids follow the same accounts, so nothing differs today. |
| 3D page (`three-d-screen.tsx`, comment in `use-cad-files.ts`) | `step-export` AND `dxf-export` | The page draws the two CAD buttons as one pair with one locked line; it unlocks when both are the shaper's. A lock per file is Phase 27's (said in the code). `bayLogo` still comes from the brand. |
| Export preview (`export-preview-dialog.tsx`) | `long-sheet` | The One Long Sheet card. The local name `proFiles` is kept exactly, so the three assertions in `lib/export/pro-files-source.test.ts` pass unchanged. `activeBrand` still comes from the brand. |

## Tasks

1. **The page is handed the shaper's tier once, beside the other settings** (`30357bab`): `components/entitlements-provider.tsx` (client file, a Set built once per handoff in `useMemo`, type-only imports, no storage, no cookie, no claim); `app/layout.tsx` gains `resolveEntitlementsHandoff()` as the eighth entry of the one `Promise.all` and mounts `EntitlementsProvider` outside `BrandProvider`; the handoff-count comment now says eight and what the new one is. Source test, first half.
2. **The four screens ask about the feature they draw** (`e1391c1a`): the moves above; the brand context loses `premium` and `proFiles` from its type and its built value (its internal `premium`, the brand handoff's kind, stays for the brand's own setters). Source test, second half: no Pro flag in the brand context, no `useBrand()` destructure of either anywhere under `components/` or `app/`, each screen imports the hook and names its id.

## Source tests that pinned the old wiring

- **No source test pinned the layout's list of handoffs**, so none needed extending. Tests that read `app/layout.tsx` (`lib/units-isolation`, `lib/shop/display-name-choice`, `lib/shop/shop-source`, `components/noted-mark`, `components/template/print-tab-notice`, `lib/error-pages/wiring`) all still pass.
- **`components/setup/board-name-prompt.test.ts` did pin the old read** (line 48: `const { premium } = useBrand()`). The plan expected this file unchanged, reading its line 51 as the claim-reader ban; that ban is untouched, but line 48 had to move. One regex now reads `const premium = useEntitlements().has("private-by-default")`. Nothing else in the file changed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The save box's source test named the brand as where it asked**
- **Found during:** Task 2
- **Issue:** `components/setup/board-name-prompt.test.ts:48` required `const { premium } = useBrand()`, which cannot survive the brand context losing `premium`.
- **Fix:** that one regex now requires the tier hook's `private-by-default` read; the claim-reader ban and the line's markup check are unchanged.
- **Files modified:** components/setup/board-name-prompt.test.ts (outside `files_modified`)
- **Commit:** e1391c1a

**2. [Rule 3 - Blocking] The suite's dev server could not start inside Playwright's 120 s on a loaded machine**
- **Found during:** Task 2 verification (load average 96 to 600 with four executors running)
- **Fix:** started the same dev server by hand on port 3129 with the config's own `webServer.env` plus `IS_WEBPACK_TEST=1` (a scratch helper that imports `playwright.config.ts`), waited for `/design/outline` to answer 200, and let Playwright reuse it (`reuseExistingServer` is on outside CI). No config, spec or env file changed; the switch stayed pinned at `"0"`.

### Behaviour worth knowing (not a change a shaper sees today)

The old brand flags were true for the brand's `unreadable` handoff, so a Pro shaper whose brand failed to load kept the long sheet and CAD files. That stays true (the tier comes from the account record, not the brand). What is new: if the account's *tier record* cannot be read, the page draws the free answer for those files, as 25-01's reader already says (`unreadable` is the free answer, for drawing only). This is research Pitfall 5 working as intended.

## Verification

The machine carried four executors at once; the load average sat between 100 and 1,000 for most of this plan, so every stopwatch and timeout below is load, not a fault (each was re-run alone, results given).

- **Plan's own unit tests:** `npx vitest run components/entitlements-provider-source.test.ts components/brand lib/preference-handoff.test.ts` 64/64 (Task 1). `components/entitlements-provider-source.test.ts` 16/16. `npx vitest run components lib/export/pro-files-source.test.ts lib/entitlements`: 3,360 passed, 3 timed out (106 files); the narrower `components/brand components/setup components/3d components/template components/community lib/export/pro-files-source.test.ts lib/entitlements` run: 1,089 passed, 2 timed out, both in `components/template/build-brd-overview-pdf.test.ts` (a .brd overview PDF builder this plan does not touch); that file alone: 124 passed, 1 timed out at 5,990 ms against its 5,000 ms limit.
- `components/setup/rack-config.test.ts` and `lib/export/pro-files-source.test.ts` unchanged and green; `components/setup/board-name-prompt.test.ts` changed on one line (above) and green.
- **`npx next typegen`, `npx tsc --noEmit`, `npx eslint` over every changed file:** all exit 0, after each task.
- **Browser specs** (`e2e/pro-files.spec.ts`, `e2e/long-sheet.spec.ts`, `e2e/shop-make-public.spec.ts`, desktop + iphone, port 3129, webpack, switch pinned `"0"`; 46 tests):
  - first run: 32 passed, 1 flaky, 13 failed, every one a 30 s test timeout or a 30 s first-frame wait;
  - re-run of the 13: 5 more passed;
  - re-run of the remaining 8 by line with `--timeout=240000` (a command-line limit; no spec edited): 6 more passed, every `shop-make-public` test included;
  - still failing: 2 on iphone only, `pro-files.spec.ts:327` (12'0" Longboard) and `:342` (channelled Fish), both at the spec's own fixed 30 s wait for the 3D board's first frame (`data-board-state` still `loading`), before any CAD button is reached. Both pass on desktop, and the iphone tests that take the same Pro path on a lighter board (Shortboard Preparing… then each tap saves, brand failed to load, locked board) pass. Re-run alone a third time at load ~690: same wait, same two. These want a quiet machine before the phase's push gate.
  - Every long-sheet test passed on both profiles, including "premium with a brand that failed to load: the card is still live" and "premium turns off while the long sheet is picked".
- **`npm test` (once, at the end):** 17,668 passed, 14 skipped, 112 failed in 30 files at load 400 to 1,000. Every failure is a timeout (61 blocks of "Test timed out") except one stopwatch (`brd-fit.test.ts` "finishes the Longboard well inside a second": 3,470 ms). None of the 30 files is one this plan touches. Re-run alone at load ~330, the six smaller ones near the tier's paths (`lib/shop/shop-source`, `lib/clerk-webhook-route`, `lib/blank-catalog-route`, `lib/models/rack-stand-in`, `lib/models/surface-report`, `lib/models/design-snapshot`): 433 passed, 4 timed out at 5.5 to 8.4 s against a 5 s limit (catalogue route, design snapshot, surface report, rack stand-in's 100 rows); `shop-source` and the Clerk webhook passed. The full suite wants a quiet machine before the push gate.

## Confirmations

- No copy string changed (every edit outside the two new files is an identifier read or a comment).
- No baseline picture changed and `--update-snapshots` was never passed; `git status --short -- e2e` is empty.
- `package.json`, `package-lock.json` and `lib/entitlements-server.ts` are unchanged.
- No Server Action gained an argument; the hook's answer is used only to draw.
- STATE.md, ROADMAP.md and REQUIREMENTS.md untouched.

## Threat Flags

None: no new endpoint, write path or storage. The handoff carries only the viewer's own tier, feature ids, two limits and the dev picker's choice (T-25-22).

## Self-Check: PASSED

- FOUND components/entitlements-provider.tsx, components/entitlements-provider-source.test.ts
- FOUND commits 30357bab, e1391c1a
- package.json, package-lock.json, e2e/, lib/entitlements-server.ts, STATE.md, ROADMAP.md, REQUIREMENTS.md: no change
