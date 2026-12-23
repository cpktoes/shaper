---
phase: 26-pro-files-built-on-the-server
plan: 03
subsystem: entitlements
status: complete
tags: [entitlements, go-live-switch, interim, tier-table, pro-files, shop-logo, vitest, source-test]

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: "the one reader over the one tier table, the go-live switch as one server setting, the dev picker's views, the server's one way to ask (resolveEntitlements, requireEntitlements, ownerEntitlements, standInEntitlements)"
  - phase: 26-pro-files-built-on-the-server
    provides: "plan 26-01: the Pro files' route (serveProFile), PRO_FILE_FEATURE and the route's refusal codes, which the new table of who gets which file asks"
provides:
  - "the go-live switch's third state: SHAPER_TIERS_LIVE exactly `interim` (exactly `1` is on, anything else is off, every Preview is off)"
  - "lib/entitlements/reader.ts: SWITCH_MODES, SwitchMode, TIERS_INTERIM_VALUE, switchMode(flag, vercelEnv) in place of switchIsOn; entitlementsFor({ record, mode, signedIn, view, now }); the interim answer; the view `live-interim`; the handoff's picker as { choice, mode }"
  - "lib/entitlements-server.ts: the wrapper passes the switch's state and whether the caller is signed in; ownerEntitlements and standInEntitlements count their account as signed in"
  - "components/tier-picker.tsx: the prop `mode`; data-tier-switch reads off, interim or on"
  - "lib/pro-files/tier-matrix.test.ts: the four files by record, state and sign-in, 96 rows typed by hand"
  - "lib/entitlements/switch-source.test.ts: the setting is read in one server file and has no public twin"
affects: [26-06, 26-09, 27, 28, 29]

actuals:
  tokens: 26900   # chars/4 over the changed lines of the two task commits (about 107,400 characters)
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "One setting, three exact values: a state is matched by exact text with no trimming and no case folding, so a value typed wrong reads as the safe state (today's site)"
    - "An input that widens what a caller has (`signedIn`) counts only when it is exactly `true`, and is worked out by the server's wrapper from the session's own account id"
    - "A money table in a test is typed by hand, row by row, and the real code is asked whether it agrees; it is never computed from the table it guards"
    - "A source test tries each detector on a made-up offender, and builds a forbidden name from pieces so the test file never holds it"

key-files:
  created:
    - lib/pro-files/tier-matrix.test.ts
    - lib/entitlements/switch-source.test.ts
  modified:
    - lib/entitlements/reader.ts
    - lib/entitlements/reader.test.ts
    - lib/entitlements/purity.test.ts
    - lib/entitlements-server.ts
    - lib/entitlements-server.test.ts
    - lib/entitlements/stand-in-source.test.ts
    - lib/entitlements/server-trust.test.ts
    - lib/brand/brand-write.test.ts
    - lib/shop/public-board-needs-name.test.ts
    - lib/db/import-designs-action.test.ts
    - lib/shop-logo-server.test.ts
    - components/entitlements-provider.tsx
    - components/tier-picker.tsx
    - components/app-settings-dialog.tsx

key-decisions:
  - "The interim state is a third exact value of the one setting SHAPER_TIERS_LIVE (`interim`), not a second setting, so two settings can never disagree"
  - "In the interim state the answer's tier reads `high` and `live` stays false: the high tier's features apply, but the tier rules (counts, limits) are not in force"
  - "A signed-out caller in the interim state gets today's signed-out answer exactly, whatever record is handed in beside it: only an account can hold a grant"
  - "`signedIn` counts only when it is exactly true, and a switch state that is none of the three reads as off"
  - "When a signed-in shaper's record cannot be read in the interim state, what is drawn is what an account with no record has (every feature, new boards starting public); every write and the Pro files' route still refuse"

patterns-established:
  - "The reader takes five inputs: record, mode, signedIn, view, now. lib/entitlements/purity.test.ts pins the names"
  - "No browser test may name the go-live setting in its code (lib/entitlements/switch-source.test.ts walks e2e/): a spec that needs the interim state drives the picker's view instead"

requirements-completed: [SRV-01]  # copied from the plan. SRV-01 is still in progress across the phase: this plan pins who gets each of the four files in every state; the last builders leave the browser in 26-05.

coverage:
  - id: D1
    description: "The switch has three exact states; a wrong spelling and every Preview read as today's site"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/entitlements/reader.test.ts (switchMode: 20 wrong spellings, Preview for every value)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Interim: every signed-in shaper has the four files, private boards, the brand and the Shop logo with no limit; new boards start private only for a high grant"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/entitlements/reader.test.ts, lib/entitlements-server.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Interim, signed out: feature for feature and limit for limit what a signed-out visitor has with the switch off"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/entitlements/reader.test.ts, lib/entitlements-server.test.ts, lib/pro-files/tier-matrix.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The Shop shows an owner's logo in the interim state whatever the owner's record, and not with the switch off or on"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/entitlements-server.test.ts, lib/shop-logo-server.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Each of the four files, by record, state and sign-in: 96 rows the one reader agrees with; the route tells a refused caller to sign in or that the file is not in their tier"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/pro-files/tier-matrix.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "The setting is read in one server file, has no public twin, and no browser file reaches it"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/entitlements/switch-source.test.ts"
        status: pass
    human_judgment: false
  - id: D7
    description: "The dev picker still works with the switch pinned off, and reports the switch as off"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/tier-picker.spec.ts (desktop), no e2e file changed"
        status: pass
    human_judgment: false
---

# Phase 26 Plan 03: The time before charging starts

**The go-live switch now has a third position. Set to the word `interim`, every signed-in shaper can make the STEP, the 3D .dxf, the One Long Sheet and the .brd, make any board private, put a logo and contact lines on prints and have that logo shown in the Shop, while new boards still start public and a signed-out visitor sees exactly today's site.**

## Read this first

- **Nothing a shaper sees has changed yet.** The setting is still wherever the founder left it in Vercel, and the browser tests still pin it off. This plan only makes the interim state possible. Moving the setting to `interim` is the founder's step at go-live, from the checklist plan 26-09 extends.
- **Off and on answer exactly as before.** Every row of Phase 25's table of shapers still passes, and each is now asked both signed in and signed out to prove signing in changes nothing outside the interim state.
- **One gate did not go green in one run: `npm test` exited 1.** Fifteen tests in seven files this plan never touched timed out while three executors shared the machine (load average 25 to 43). Those seven files were run again on their own and all passed. The details are under Test results. The whole suite should be run once more on the merged wave when the machine is quiet.
- **Nothing touched production, Vercel or a database.** No push, no merge, no deploy, no setting changed, no package added, nothing under `lib/geometry/` edited.

## What the three positions mean

| The setting `SHAPER_TIERS_LIVE` | State | What a shaper gets |
| --- | --- | --- |
| exactly `1` | on | the tier table decides, with its board counts |
| exactly `interim` | interim | signed in: everything the high tier has, no board count, new boards still start public. Signed out: today's site, Export .brd included |
| anything else (unset, empty, `0`, `true`, `INTERIM`, `interim` with a space) | off | today's site |
| any value, on a Preview deployment | off | today's site |

New boards starting private is the one thing held back. It is true only for an account whose own record grants the high tier (the founder's account and the hand-marked Pro accounts), in the founder's words "keep all new boards start public". A low grant, a high grant that has ended, or a tier word the table does not know all start boards public, like an account with no record.

## Performance

- **Duration:** about 47 minutes, of which about 23 were the whole unit suite and the re-run of its seven timed-out files
- **Started:** 2026-12-23T11:05:00Z (approximate)
- **Completed:** 2026-12-23T11:52:00Z
- **Tasks:** 2 of 2
- **Files:** 2 created, 14 modified

## Accomplishments

- One function, `switchMode`, turns the setting's text into off, interim or on. It matches exact text only, so a mistyped value is today's site and never a state nobody chose.
- The reader has an interim answer and a fifth input, whether the caller is signed in. The server's wrapper works that out from the session's own account id and from nothing the browser sends.
- The Shop's logo check now counts a board's owner as signed in, so an owner with no record shows their logo in the interim state. Without that, every logo of a shaper who was never hand-marked would quietly not show.
- The dev picker's views gain `live-interim`, and the picker is now told which of the three states the real switch is in.
- Who gets which of the four files is written down in a table of 96 rows a person can read, and the real reader is held to it.
- A source test keeps the setting on the server: one file reads it, nothing a browser can read carries a twin of it.

## The names plans 26-06 and 26-09 need, as built

```ts
// lib/entitlements/reader.ts
export const TIERS_INTERIM_VALUE = "interim";
export const SWITCH_MODES = ["off", "interim", "on"] as const;
export type SwitchMode = (typeof SWITCH_MODES)[number];
export const TIER_VIEWS = ["free", "low", "high", "live-today", "live-interim"] as const;
export function switchMode(flag: string | undefined, vercelEnv: string | undefined): SwitchMode;
export function entitlementsFor(input: {
  record: AccountRecord | null;
  mode: SwitchMode;
  signedIn: boolean;
  view: TierView | null;
  now: Date;
}): Entitlements;
// EntitlementsHandoff.picker: { choice: TierView | null; mode: SwitchMode } | null
```

- `components/tier-picker.tsx` takes `{ choice, mode }`; its `data-tier-switch` attribute reads `off`, `interim` or `on`. Its row for the new view and that row's words are not there yet: they are plan 26-06's. Until then a browser carrying the `live-interim` cookie gets the interim answer from the server, and the picker's row shows no button pressed.
- **For 26-06's browser spec:** a signed-out visitor seen through `live-interim` is today's visitor, because the view uses the real sign-in. To see the interim shaper in the browser suite, pair the view with the brand stand-in's cookie, which plays a signed-in shaper. And the spec must not name the setting in its code (`process.env.SHAPER_TIERS_LIVE`): the new source test walks `e2e/` and will refuse it.
- **For 26-09's checklist:** the value to type in Vercel is the lowercase word `interim` with nothing beside it. `INTERIM`, `Interim` and a value with a space or a line break all read as off, on purpose.

## Who reads an answer's `live` or `tier` (the plan's step 6)

The interim answer is tier `high`, `live` false. Every hit of `grep -rn "\.live\b\|entitlements\.tier\|\.tier ===" lib components app`, plus a wider look for `.tier` and for every `useEntitlements()` call:

| Where | What it does with the field | Right under the interim answer? |
| --- | --- | --- |
| `lib/entitlements/reader.ts`, `toHandoff` (`tier: entitlements.tier`, `live: entitlements.live`) | copies both into the plain answer handed to the page; decides nothing | Yes: the page is told `high` and not live |
| `components/entitlements-provider.tsx` (`tier: handoff.tier`, `live: handoff.live`) | copies both into what screens can ask; decides nothing | Yes |
| every screen that calls `useEntitlements()` (3D, the print window, the Board Rack, the board name prompt, App Default Settings) | none reads `tier` or `live`: each asks `has(<feature>)`, and the settings dialog reads only `picker` | Yes: nothing depends on either field |
| `lib/billing/founders-guard.ts` around line 80 (`input.tier`, `product.tier`) | a Stripe product's tier being asked a price for, not a field of the reader's answer | Not a reader of the answer; unaffected |
| `lib/geometry/bottom-draw.ts` (`options.live`), `components/bottom/bottom-top-view.tsx` and `top-view-art.ts` (`line.live`) | whether a drawn line on BOTTOM is the live one; nothing to do with tiers | Unaffected |
| tests only: `lib/entitlements/reader.test.ts`, `lib/entitlements-server.test.ts`, `lib/entitlements/handoffs.test.ts`, `lib/shop-logo-server.test.ts` | assertions about the answer | Pass |
| tests only: `lib/billing/stripe-catalog.test.ts`, `lib/geometry/volume.test.ts`, `lib/geometry/bottom-draw.test.ts`, `e2e/board-lock-screens.spec.ts`, `e2e/bottom-metric.spec.ts` | other meanings of the words (a product's tier, live range inputs, a live line) | Unaffected |

**Verdict: no reader gives a wrong result, so nothing was stopped and no reader's rule was changed.** The same holds for the answer's `limits`: only the provider copies them, and no screen or server check reads a board count yet (that is Phase 27's and 28's work).

## Test results

| Gate | Result |
| --- | --- |
| The reader's test before the reader was changed (tests written first) | failed as expected: 63 failed, 71 passed |
| `npx vitest run lib/entitlements lib/entitlements-server.test.ts lib/brand lib/shop lib/db lib/shop-logo-server.test.ts lib/pro-files` (Task 1) | exit 0, 56 files, 1,613 tests |
| `npx vitest run lib/pro-files/tier-matrix.test.ts lib/entitlements` (Task 2) | exit 0, 13 files, 852 tests |
| `npx next typegen`, `npx tsc --noEmit` (after each task) | exit 0 |
| `npm run lint` (after each task) | exit 0 (three warnings, the same three unused-name warnings as before this plan, on lines it did not write) |
| `IS_WEBPACK_TEST=1 PW_PORT=3143 npx playwright test e2e/tier-picker.spec.ts --project=desktop` | exit 0, 7 passed, 2 skipped, no e2e file changed |
| `npm test`, once, as a background task | **`EXIT 1`**: `Test Files  7 failed | 365 passed (372)`; `Tests  15 failed | 18723 passed | 2 skipped (18740)`; 953 seconds |
| The seven failed files run again on their own | `EXIT 0`: `Test Files  7 passed (7)`; `Tests  1631 passed (1631)` |

**About the `npm test` run.** All 15 failures are timeouts (`Test timed out in 5000ms` thirteen times, `in 120000ms` twice), and none is an assertion. They are in seven files this plan did not touch: `lib/geometry/blank-fit.test.ts` (7), `lib/geometry/finished-rail.test.ts` (2), `lib/geometry/shaping-bay.test.ts` (2), `lib/geometry/board-surface.test.ts` (1), `lib/export/cad-files.test.ts` (1), `lib/models/rack-stand-in.test.ts` (1) and `components/print-sheets/order-form-bottom-pages.test.ts` (1). The machine's load average was 25 to 43 during the run, with two other executors working beside this one; one of those files took 650 seconds. Run on their own, all seven passed. Every test this plan added or changed passed in the full run. The plan's criterion is "`npm test` exits 0", and that was not met in a single run, so the whole suite should be run once on the merged wave.

**Both new test files were shown to catch a real break before they were trusted.** With the interim rule loosened so a signed-out visitor counted as signed in, 17 rows of the table failed. With `.brd` moved to the high tier in the tier table, 3 failed. With a read of the setting planted in a browser file and a twin named in a comment, 7 checks of the source test failed. Each change was undone straight after.

## Task Commits

1. **Task 1: the switch's third state, in the reader and in the server's one way to ask** - `a48a84fd` (feat)
2. **Task 2: the four files by tier, state and sign-in, pinned; the setting kept on the server** - `83e5154f` (test)

## Decisions Made

- The interim answer's tier reads `high` and `live` stays false, as the plan and the research wrote it. The tier says whose features apply; who holds a grant is still only the record.
- `signedIn` counts only when exactly `true`, and a switch state that is none of the three reads as off. Neither can happen through the typed wrapper; both are there so a careless future caller fails toward today's site.
- A signed-out caller in the interim state is answered as today's visitor even if a record is handed in beside them.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing guard] The reader fails toward today's site on an input it does not know**
- **Found during:** Task 1
- **Issue:** the plan types `mode` and `signedIn`, but the reader is the one place a wrong value would turn features on for everyone, and a type is no guard at run time.
- **Fix:** `signedIn` is compared with exactly `true`; a `mode` that is not `on` or `interim` is off. Rows in `lib/entitlements/reader.test.ts` pin both.
- **Files modified:** lib/entitlements/reader.ts, lib/entitlements/reader.test.ts
- **Commit:** a48a84fd

### Other differences

- **`npm test` exited 1 under load** (above). Reported, not worked around: no timeout was raised and no test was touched.
- **One commit per task, with the tests written first.** The plan's own rule is one commit per task, so there is no separate commit of the failing tests; the failing run (63 failed) is recorded above instead.
- **A record that cannot be read, in the interim state.** The wrapper passes `signedIn` true whenever the session has an account id, as the plan says. So when a signed-in shaper's record cannot be read in the interim state, what the page draws is what an account with no record has (every feature, new boards starting public), not the free answer. Nothing is given away by this: every write still stops (`requireEntitlements` throws) and the Pro files' route still refuses an unreadable tier. A test pins it. Three comments in two files outside this plan's list still say an unreadable account "is answered as free" (`lib/brand-server.ts` line 72, `lib/community-server.ts` lines 9 and 148); they are true with the switch off or on and not in the interim state. They were left alone because those files are not this plan's, and are worth a one-line edit by whoever next touches them.
- **Three comment lines changed in `components/entitlements-provider.tsx`** beyond the picker's type, so they stay true with a third state.
- **The source test reads more than the plan listed:** the `db` folder and every code file at the repository's root as well as the five folders named, and it also holds the rule that no browser file imports the server's tier file or names `switchMode`. It agrees with plan 26-01's rule in `lib/pro-files/route-source.test.ts`, which was left as it is.
- **The short table in `lib/pro-files/tier-matrix.test.ts` asks the real `serveProFile`**, with the real reader's answer and a pretend builder for each kind. It is written against `ProFileDeps` as plan 26-01 left it. If plan 26-02, running beside this one, changed that shape, the type check on the merged wave will say so and the fix is one line in the test's `routeFor`.
- **The stand-ins in the interim state.** A stand-in's viewer always plays a signed-in shaper, so in the interim state even the pretend free viewer has the brand. The browser suite pins the switch off, so nothing in it changes.

## Issues Encountered

- A fixture string in `lib/entitlements/server-trust.test.ts` sits inside double quotes, so the new `mode: "off"` inside it broke the file; it is written `mode: 'off'` there. No rule in that file changed.
- A bulk respelling of the reader's test put the table's `either` marker into direct calls as well; they were put right before the first run.

## Known Stubs

None. The picker has no row for `live-interim` yet; that row is plan 26-06's by design, the view itself works, and the picker is never part of a production build.

## Threat Flags

None beyond the plan's own threat model (T-26-20 to T-26-26). No new endpoint, table or file access was added.

## User Setup Required

None now. At go-live the founder sets `SHAPER_TIERS_LIVE` to `interim` in Vercel's Production settings and redeploys (plan 26-09's checklist). Nothing was set by this plan.

## Next Phase Readiness

- Plan 26-06 can add the picker's row and its browser spec against the names above.
- Plan 26-09 can write the setting's three values into the go-live checklist.
- When charging starts, the setting moves from `interim` to `1` and Phase 27's rule decides who drops a tier (D-12); nothing here warns or drops anyone.

## Self-Check: PASSED

- `lib/pro-files/tier-matrix.test.ts` and `lib/entitlements/switch-source.test.ts` exist on disk; all 14 modified files are in the two commits.
- Commits `a48a84fd` and `83e5154f` are in `git log`.
- `git status --short -- lib/geometry package.json package-lock.json playwright.config.ts playwright.prod.config.ts` prints nothing, no e2e file changed, and neither commit deleted a file.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.
