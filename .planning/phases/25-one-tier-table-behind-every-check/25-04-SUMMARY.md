---
phase: 25-one-tier-table-behind-every-check
plan: 04
subsystem: entitlements
tags: [tiers, entitlements, shop-logo, branding, community, stand-ins, drizzle, vitest, playwright]

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: "plan 25-01: the tier table, the one reader, lib/entitlements-server.ts (resolveEntitlements, ownerEntitlements, standInEntitlements) and the account_entitlements table on the development database"
provides:
  - "lib/db/shop-logo-queries.ts: shopLogoOwnerOf answers the board owner's own account record (tier text and end date) from a left join, in the statement that finds the owner"
  - "lib/shop-logo-server.ts: readShopLogo decided by ownerEntitlements(owner.record).has(\"shop-logo\"), with no Clerk import"
  - "lib/shop/shop-logo.ts: the function that read an owner's Clerk metadata is gone; the file no longer imports lib/premium.ts"
  - "lib/brand-server.ts: resolveBrandHandoff asks the reader for branding"
  - "lib/community-server.ts: resolveCommunityHandoff's premium is the reader's branding answer (resolveEntitlements for an account, standInEntitlements for the Shop stand-in's pretend shaper)"
  - "lib/entitlements/handoffs.test.ts and lib/entitlements/stand-in-source.test.ts"
affects: [25-05, 25-07, 25-08, 26, 27, 30]

actuals:
  tokens: 27000
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A question about ANOTHER account is answered from that account's record with ownerEntitlements(record): no view, no cookie, no session"
    - "A stand-in's cookie says whose part the visitor plays, or which brand to show; whether that part is Pro is asked of the reader (standInEntitlements, or resolveEntitlements' pretend record)"
    - "A source test that scans the whole tree reads it once while the file loads, not inside a test, so a busy machine cannot time one test out"

key-files:
  created:
    - lib/entitlements/handoffs.test.ts
    - lib/entitlements/stand-in-source.test.ts
  modified:
    - lib/db/shop-logo-queries.ts
    - lib/db/shop-logo-queries.test.ts
    - lib/shop-logo-server.ts
    - lib/shop-logo-server.test.ts
    - lib/shop/shop-logo.ts
    - lib/shop/shop-logo.test.ts
    - lib/brand-server.ts
    - lib/community-server.ts

key-decisions:
  - "The Shop stand-in's made-up owners (the six logo cases) keep answering from their own table; only the stand-in viewer's OWN board goes through the reader, because only there is the question the visitor's own tier"
  - "community-server's standInViewer no longer carries premium: the pretend viewer's premium is read in one expression, handed straight to standInEntitlements"
  - "readShopLogo hands shopLogoFor the reader's own answer, never a yes written out by hand"
  - "The community handoff reads the tier beside the name and the switch (one Promise.all); the reader's own per-request memory shares that read with the brand handoff"

patterns-established:
  - "Owner check: ownerEntitlements(owner.record).has(\"<feature id>\"), after every cheaper reason to answer no"
  - "Stand-in check: (await standInEntitlements(shopStandInViewer(choice).premium)).has(\"<feature id>\")"

requirements-completed: [SRV-02]  # copied from the plan. SRV-02 is further along, not finished: saving a first board, a copy, an import and the brand's saves still read the old mark until plan 25-03 merges, and the test that forbids the old mark is plan 25-07's.

coverage:
  - id: D1
    description: "A Shop board's logo is decided from its owner's own account record, read in the query that finds the owner, and Clerk is never asked"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/shop-logo-server.test.ts"
        status: pass
      - kind: unit
        ref: "lib/db/shop-logo-queries.test.ts"
        status: pass
      - kind: e2e
        ref: "PW_PORT=3128 IS_WEBPACK_TEST=1 npx playwright test e2e/shop-logo.spec.ts --project=desktop"
        status: pass
      - kind: other
        ref: "npx --no-install vercel env run -- npx --no-install tsx <scratch probe>: the joined statement run once against the development database with an invented board id (0 rows, exit 0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The visitor's dev picker never changes another account's tier: Free over a high-tier owner still shows the logo, High over a free owner still shows none"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/shop-logo-server.test.ts#the visitor's dev picker never changes another account's tier"
        status: pass
    human_judgment: false
  - id: D3
    description: "The brand handoff asks the reader for branding: a hand-set Pro claim with no record is locked and the brand columns are never read; an unreadable tier is the free display"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements/handoffs.test.ts#a Pro mark set by hand in Clerk, on an account with no record: the brand is locked and its columns are never read"
        status: pass
      - kind: e2e
        ref: "PW_PORT=3128 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-settings.spec.ts e2e/brand-summary.spec.ts e2e/pro-files.spec.ts --project=desktop"
        status: pass
    human_judgment: false
  - id: D4
    description: "The community handoff's premium is the reader's branding answer, for an account and for the Shop stand-in's pretend shaper"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements/handoffs.test.ts#the Shop stand-in plays a free shaper with the brand stand-in on as well: premium stays false"
        status: pass
      - kind: e2e
        ref: "PW_PORT=3128 IS_WEBPACK_TEST=1 npx playwright test e2e/shop-display-name.spec.ts --project=desktop"
        status: pass
    human_judgment: false
  - id: D5
    description: "No file decides Pro from a stand-in cookie on its own: the cookie's readers are pinned with a reason each, and a detector catches the plain ways of doing it"
    verification:
      - kind: unit
        ref: "lib/entitlements/stand-in-source.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "The full unit suite is green"
    verification:
      - kind: unit
        ref: "npm test"
        status: fail
    human_judgment: true
    rationale: "Not green in one go on a machine three other executors and a second project were loading (load average 600 to 980 on 8 cores). 36 tests in 18 files timed out or missed a stopwatch bar, none in a file this plan touches. Re-run on their own, 17 of the 18 files passed (4,016 of 4,017 tests). One stopwatch test, lib/geometry/brd-fit.test.ts 'finishes the Longboard well inside a second', stayed over its 1,000 ms bar in three more tries (1,063 ms in that re-run, then over the bar twice more on its own, 1,240 ms the last time) with another full suite still running in the main checkout. That file imports only geometry and export code; nothing in this plan's diff is on its import path. It wants one run on a quiet machine."

duration: 178min
completed: 2026-12-22
status: complete
---

# Phase 25 Plan 04: The Shop logo, the brand and the community flag ask the one reader Summary

**Whose logo shows on a Shop preview, whether a shaper's brand is unlocked, and what the community screens are told about the account are now decided by the one tier reader from the app's own account record; Clerk is no longer asked about anyone, and a Pro mark set by hand unlocks none of the three.**

## Read this first

One thing is not as the plan wanted, and it is about the machine, not the change.

**The full unit run was not green in one go.** Four executors and another project were running at once, and the
load average sat between 600 and 980 on an 8-core machine for most of this plan. `npm test` finished with 36 failed
tests in 18 files out of 17,866 tests in 357 files, every one a time limit or a stopwatch, none in a file this plan
touches. Run on their own afterwards, 17 of those 18 files passed. One stopwatch test did not, in three more tries:
`lib/geometry/brd-fit.test.ts`, "finishes the Longboard well inside a second" (1,063 to 1,240 ms against a 1,000 ms
bar), with someone else's full suite still running in the main checkout. That file imports only geometry and export
code, and nothing this plan changed is on its import path. It needs one run on a quiet machine before this phase's
gate. I did not add it to `.planning/WINDOWS.md`, because three other executors may be writing that file in this wave
and its header counts would collide at the merge; the orchestrator may want to record it there.

## Performance

- **Duration:** 2 h 58 min, of which well over two hours was waiting on type checks, lint, browser runs and unit runs
  slowed by the load
- **Started:** 2026-12-22T06:15Z
- **Completed:** 2026-12-22T09:13Z
- **Tasks:** 2 of 2
- **Files modified:** 10 (8 changed, 2 new test files), plus this summary

## Accomplishments

- **A Shop board's logo is decided from its maker's own record.** Opening a preview used to cost one call to Clerk
  for every Pro board with a logo, and that call read a Pro mark set by hand. Now the read that finds the board's
  maker brings back the maker's account record in the same statement, and the one reader decides from it. The preview
  makes no network call beyond the database's own.
- **Today's site is unchanged for everyone the founder moved into the record.** With the go-live switch off, a maker
  whose record holds the high tier shows their logo. A maker with no record, a low-tier grant, a grant whose end date
  has passed, or tier text the table doesn't know shows none, and the logo itself (it can be 500 KB) is not read
  until the reader has said yes.
- **The visitor's settings never change someone else's tier.** The dev-only "See the app as" picker set to Free
  doesn't hide a high-tier maker's logo, and set to High doesn't reveal a free maker's: the maker's tier is worked
  out from the maker's record alone, with no cookie opened.
- **A shaper's brand is unlocked by their record.** An account on the high tier gets its stored logo and lines, read
  with its own id. An account with no record is locked and its brand is never read, even if its session still carries
  the old hand-set mark.
- **The community screens are told the same thing.** Their "premium" flag is the reader's answer to "does this
  account have branding?", the same answer the brand gets for every kind of record.
- **If the account's tier can't be read, both fall back to the free display.** Nothing is written or cleared on these
  paths, so a brand kept from an earlier grant comes back untouched with the next one.
- **The browser suite's stand-ins behave as before, without deciding anything themselves.** The brand stand-in's
  cookie only picks which brand to show; the Shop stand-in's cookie only says whose part the visitor plays. Whether
  that part is Pro is the reader's answer, under the real switch. A new test stops any file going back to deciding
  Pro from a cookie on its own.
- **In a production build no cookie unlocks anything**, and none is even opened: tested with every stand-in and
  picker cookie set and every setting on.

## Task Commits

1. **Task 1: A Shop board's logo is decided from its owner's own record, with no call to Clerk** - `5a9f1128` (feat)
2. **Task 2: The brand and community screens are told the account's tier by the one reader** - `7fd7af80` (feat)

## The shape `shopLogoOwnerOf` now answers

```ts
shopLogoOwnerOf(boardId: string): Promise<{
  ownerId: string;
  brandInShop: boolean | null;   // null = never set, reads as on
  hasLogo: boolean;
  record: { grantTier: string | null; grantEndsAt: Date | null };   // the reader's AccountRecord
} | null>
```

One statement: `models` left-joined to `user_preferences` and to `account_entitlements`, both by the board owner's
id, for one public, unhidden board. It selects five things and nothing else of the record (never its id, where the
grant came from, or its dates of writing). An owner with no record comes back as `{ grantTier: null, grantEndsAt:
null }`, which the reader reads as a free account. The tier text is handed on as stored; what it means is the
reader's decision.

`ownerId` is still selected, as the plan said, and the existing tests pin it. Nothing uses it any more now that Clerk
is not called. It never leaves the server. Dropping it is a tidy-up for a later plan to decide.

**Run once against the development database**, as the orchestrator asked, through
`npx --no-install vercel env run --`: both statements of the file with a board id invented on the spot. Owner read: 0
rows. Logo read: 0 rows. Exit 0. So the joined SQL is valid against the real `account_entitlements` table.

## Who reads each stand-in cookie, and why (pinned in `lib/entitlements/stand-in-source.test.ts`)

**The brand stand-in's cookie** is named in exactly four files:

| File | What it may learn from the cookie |
| --- | --- |
| `lib/brand/brand-stand-in.ts` | The cookie's name and its list of brands. It reads no request. |
| `lib/entitlements-server.ts` | The pretend record: the one seam that turns the cookie into a tier, by asking the reader. |
| `lib/brand-server.ts` | Which brand: the fixture logo, layout and lines to hand over, once the reader said branding. |
| `lib/shop-logo-server.ts` | Which logo: the stand-in viewer's own board in the Shop, once the reader said shop-logo. |

A fifth reader fails the test until someone adds it to the list with its reason.

**The Shop stand-in viewer's `premium` field** (the part its cookie plays) is read in exactly two files, and in both
it is the whole argument of `standInEntitlements`: `lib/community-server.ts` (the community flag) and
`lib/shop-logo-server.ts` (the viewer's own board). Every other reader of the Shop stand-in's viewer
(`lib/shop-server.ts`, `lib/shop-stand-in-server.ts`, `lib/rack-stand-in-server.ts`, `app/actions/brand-in-shop.ts`)
reads `signedIn`, `canHide` or `userId` only.

**What the detectors can and cannot see.** They catch the plain ways of deciding Pro from a cookie: a yes or no made
from the cookie's choice, a premium flag written out, a tier worked out without the reader, a file that never asks
the reader. They are text checks, so a determined rewrite could slip past. The pinned list is the real guard, and the
behaviour is proven at run time (the picker set to Free over a stand-in gives the free answer, which no file deciding
from the cookie alone could give). The test file's own header says this.

## Pins that did not behave as the plan expected

None. `lib/shop/shop-source.test.ts`'s importer lists and `components/brand/brand-source.test.ts` did not need to
change: both pin who imports the server files, and this plan added imports the other way round (the three server
files now import `lib/entitlements-server.ts`). No e2e file changed.

## Files Created/Modified

- `lib/db/shop-logo-queries.ts` - the owner read joins the account record; header rewritten (the tier comes from the app's own record, in this statement)
- `lib/shop-logo-server.ts` - the reader decides; the Clerk import is gone; the stand-in viewer's own board asks `standInEntitlements`; header rewritten
- `lib/shop/shop-logo.ts` - the Clerk metadata check and its import of `lib/premium.ts` removed; header rewritten; `shopLogoFor`, `shopLogoNeedsPremiumCheck` and `brandInShopOf` keep their names and parameters
- `lib/brand-server.ts` - `resolveBrandHandoff` asks the reader; the stand-in helper only picks which brand
- `lib/community-server.ts` - `premium` from the reader, signed in and under the Shop stand-in; `CommunityHandoff` unchanged
- Tests: `lib/shop-logo-server.test.ts` (33), `lib/db/shop-logo-queries.test.ts` (15, seven of them a run against a pretend database), `lib/shop/shop-logo.test.ts` (9), `lib/entitlements/handoffs.test.ts` (42, new), `lib/entitlements/stand-in-source.test.ts` (17, new)

## Decisions Made

- **The stand-in's made-up owners are left alone.** The Shop stand-in's six logo cases (shown, alone, widest,
  lapsed, off, free) keep answering from their own table. They stand for other people's accounts, so the picker must
  not move them, and a test holds that for every viewer and both picker extremes. Only the viewer's own board goes
  through the reader.
- **The pretend viewer's premium is read in one place per file.** `community-server.ts`'s small `standInViewer`
  helper used to carry `premium` along with the choice. It now carries the choice only, so the one read of the field
  is the one handed to the reader.
- **The flag handed to `shopLogoFor` is the reader's answer itself**, not `true` written out after the check.
- **The tier is read beside the name and the switch**, in the same `Promise.all`, so the community handoff adds no
  extra wait. The reader remembers its answer for the length of one request, so the brand handoff and the community
  handoff share one record read.

## What differed from the plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The browser suite's server could not start inside Playwright's two-minute limit**
- **Found during:** Task 1
- **Issue:** With the machine this loaded, the dev server needed several minutes to compile its first page, and Playwright gave up waiting for it.
- **Fix:** Started the suite's own server by hand from `playwright.config.ts`'s own command and env block (a scratch launcher that reads both from the config, so nothing could drift), on port 3128 under `IS_WEBPACK_TEST=1`, and let Playwright reuse it. No repo file changed. The server was stopped at the end and the port is free.
- **Files modified:** none

**2. [Rule 1 - Bug] A source test of mine timed out under load**
- **Found during:** Task 2
- **Issue:** The new source test read nearly 600 files inside a single test and once outlasted the test's five seconds.
- **Fix:** It reads the tree once while the file loads.
- **Files modified:** `lib/entitlements/stand-in-source.test.ts`
- **Committed in:** `7fd7af80`

### Other differences

- **One commit per task, not a failing-tests commit followed by a passing one.** The plan's own rule is one commit a
  task. The tests were still written first and seen failing for the right reasons: 28 failing before Task 1's change,
  21 before Task 2's. Then six rules were broken on purpose, one at a time, and each made tests fail (the picker
  reaching the owner's tier, the logo read before the tier said yes, Clerk asked again, the stand-in's cookie deciding
  alone, the signed-out brand skipping the reader, the Shop stand-in answering premium itself); each file was put back.
- **Browser runs were repeated with a longer per-test limit** (`--timeout=180000` on the command line, no file
  changed), after first runs drowned in 30-second timeouts. Both results are below.
- **The Shop logo spec ran twice**, once at Task 1's commit and once against the finished code.
- **Two extra cases beyond the plan's list**, both following D-07: the picker set to High shows a free stand-in
  viewer's own logo, and the picker's cookie counts for nothing without the picker's own setting.

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug in a new test), 4 smaller differences.
**Impact on plan:** None on what was built. The cost was time.

## Issues Encountered

**Gates, with both results where a run was repeated:**

- `npx next typegen`, `npx tsc --noEmit` (run three times, each exit 0) and `npm run lint` (exit 0 twice: 0 errors, the same 3 warnings in two test files this plan does not touch).
- **This plan's five test files:** 116 of 116.
- **The scoped folders** (`lib/entitlements lib/shop lib/brand components/brand lib/db` and the two Shop logo files): 948 of 950 in 47 files; the two failures were five-second timeouts in `lib/shop/shop-source.test.ts`, which this plan does not touch. Alone it timed out again; alone with a long limit it passed 27 of 27.
- **`e2e/shop-logo.spec.ts`, desktop:** at Task 1's commit 14 of 15 (one 30-second timeout, passed alone). Against the finished code 12 of 15 (three timeouts, all passed alone). So 15 of 15 both times.
- **`e2e/brand-settings.spec.ts`, `e2e/brand-summary.spec.ts`, `e2e/shop-display-name.spec.ts`, `e2e/pro-files.spec.ts`, desktop:** the first run was stopped by me after 31 of 50 (17 passed, 13 hit the 30-second limit, with plain pages taking 4 to 21 seconds to load). The second, with the longer limit: 47 passed, 2 timed out on the 3D page at three minutes, 1 skips itself on a computer by design. The two passed alone. So 49 of 49.
- No file under `e2e/` changed. `package.json`, `package-lock.json` and `components/` are untouched.
- **`npm test`:** see "Read this first".

## Known Stubs

None.

## Threat Flags

None - no new surface. The owner read gained two columns of one table behind the same public, unhidden predicate; the
three handoffs gained no input from the browser.

## User Setup Required

None.

## Next Phase Readiness

- Plan 25-05 can hand the page its tier: the brand and community handoffs no longer carry a decision made from the
  old mark.
- Plan 25-07's old-mark scan will find three callers left after this plan, all plan 25-03's to move:
  `app/design/actions.ts`, `app/actions/account.ts` and `lib/brand/brand-write.ts`. `lib/shop/shop-logo.ts`,
  `lib/brand-server.ts` and `lib/community-server.ts` no longer import `lib/premium.ts`. (`lib/brand-preference.ts`
  and `lib/founder.ts` still name the old reader in their comments only; both are plan 25-07's files.)
- **At the Phase 26 go-live the order matters for the Shop logo.** The code in this plan joins `account_entitlements`
  on every Shop preview. If it shipped before the production migration, every preview's logo read would fail and
  quietly show no logo (the preview itself still opens). D-12's order (migrate, move, read back, then deploy) already
  prevents that; plan 25-08's checklist should say so in as many words.
- **Before the phase gate:** one full `npm test` on a quiet machine.

## Self-Check: PASSED

- Created files found: `lib/entitlements/handoffs.test.ts`, `lib/entitlements/stand-in-source.test.ts`.
- Commits found: `5a9f1128`, `7fd7af80`.
- STATE.md, ROADMAP.md and REQUIREMENTS.md untouched.

---
*Phase: 25-one-tier-table-behind-every-check*
*Completed: 2026-12-22*
