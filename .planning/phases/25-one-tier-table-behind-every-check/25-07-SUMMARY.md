---
phase: 25-one-tier-table-behind-every-check
plan: 07
subsystem: entitlements
tags: [tiers, entitlements, clerk, server-actions, source-contract, vitest, security]
status: complete

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: "25-01: the tier table, the one reader and lib/entitlements-server.ts; 25-02: lib/entitlements/hand-mark.ts and the founder's move script; 25-03, 25-04, 25-05: every server check and every screen moved off the old reader"
provides:
  - "lib/premium.ts and lib/premium.test.ts deleted: no code reads the Pro mark set by hand in Clerk"
  - "lib/entitlements/old-mark.test.ts: the scan that fails if any code file names the old mark, uses a session's claims for anything but the founder's role, or imports the file the mark's shape lives in"
  - "lib/entitlements/server-trust.test.ts: the scan that no Server Action takes a tier from the browser, and that every action that asks the tier and writes stops first when the tier could not be read"
  - "components/brand/brand-source.test.ts retargeted from the deleted reader to lib/entitlements-server.ts and the two pure files; its metadata-write ban untouched"
affects: [25-08, 26, 27, 28, 29, 30, 32]

actuals:
  tokens: 19400
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A whole-tree source scan reads and judges every file once while the test file loads, and each test only compares the finished lists, so a busy machine cannot time a test out"
    - "A comment reader that knows strings, template literals and regular expressions, and blanks in place (same length, same line numbers). Wherever it is unsure it keeps the text, so a doubt fails out loud instead of passing in silence"
    - "A scan that cannot read something (an action written as an arrow, a function with no body) fails instead of skipping it"

key-files:
  created:
    - lib/entitlements/old-mark.test.ts
    - lib/entitlements/server-trust.test.ts
  modified:
    - components/brand/brand-source.test.ts
    - lib/founder.ts
    - lib/brand-preference.ts
  deleted:
    - lib/premium.ts
    - lib/premium.test.ts

key-decisions:
  - "The session's claims may be taken from the session and handed to isFounderClaims, and nothing else: the mark's written shapes can be stepped round with a renamed variable, the claims cannot"
  - "The scan's own comment reader replaces the house helper in these two files: the house helper blanks 31 lines of real code in today's tree (everything after a web address in a string), which is the wrong direction for a scan that must not miss anything"
  - "A parameter is judged by its words, so isPremium, tierId and proFiles are caught as well as the six names the plan lists; a name taken out of an object parameter and a field of a type written in the list count too"
  - "The stop before a write must be an if on the unreadable answer that throws or returns; naming .unreadable in a log line does not count, and a write hidden in a helper in the same file is a write"
  - "The list of files let off stays two long and is asserted to be exactly two"

patterns-established:
  - "Lock test: pure detector answering a plain sentence with the file and line, invented offenders for every shape, the real tree judged at load, and a deliberate-break check before the commit"

requirements-completed: [SRV-02]

coverage:
  - id: D1
    description: "No code file but the two let off names the old Pro mark: the deleted reader's function and constant, an import of its file, plan read out of metadata, plan: \"pro\", the key [\"plan\"], and Clerk's two spellings of public metadata"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements/old-mark.test.ts#no file in app/, components/, lib/, scripts/ or at the root names the mark, but the two that are let off"
        status: pass
    human_judgment: false
  - id: D2
    description: "lib/premium.ts and its test are gone, and the scan says so"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements/old-mark.test.ts#the old reader and its test are gone"
        status: pass
    human_judgment: false
  - id: D3
    description: "A session's claims are used for the founder's role and nothing else; the founder's own reader and its three test files are unchanged"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements/old-mark.test.ts#the session's claims are read for the founder's role alone (D-10)"
        status: pass
      - kind: unit
        ref: "lib/founder.test.ts, lib/shop/shop-hidden-read.test.ts, lib/shop/unhide-action.test.ts (byte-for-byte as before)"
        status: pass
    human_judgment: false
  - id: D4
    description: "lib/entitlements/hand-mark.ts is imported by scripts/move-hand-marks.ts and lib/entitlements/move-plan.ts and by no other file"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements/old-mark.test.ts#the mark's shape is read by the founder's move alone (SRV-02)"
        status: pass
    human_judgment: false
  - id: D5
    description: "No Server Action has a parameter named for what an account may do"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements/server-trust.test.ts#no Server Action takes the browser's word for a tier (T-25-08)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Every Server Action that asks the tier and writes stops on the unreadable answer before its first write (seven today)"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements/server-trust.test.ts#no write guesses when the tier cannot be read (T-25-04)"
        status: pass
    human_judgment: false
  - id: D7
    description: "The tier is never written into Clerk metadata by the app: the existing ban is untouched and green"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "components/brand/brand-source.test.ts#the brand is never put in Clerk metadata (R1)"
        status: pass
    human_judgment: false

duration: ~35 min (12 of them the full unit suite on a loaded machine)
completed: 2026-12-22
---

# Phase 25 Plan 07: The old Pro mark's reader is deleted, and a test fails if anything reads the mark again Summary

**The small file that read the Pro mark the founder used to set by hand in Clerk is gone, and two new tests read the whole of the code on every run: one fails if anything names that mark again, the other fails if a saving step ever takes the browser's word for a tier or guesses when a tier can't be read. Nothing a shaper sees changes.**

## What a shaper would notice

Nothing. What changes is behind the counter. Until go-live the old mark stays on the accounts that carry it in Clerk (D-09), as the record of who was marked. After this plan, setting that mark on an account turns nothing on, and it cannot quietly start working again: the next person who writes code that reads it gets a failing test with the file, the line and what to do instead.

## Tasks

1. **The old reader is deleted and the scan for the mark lands in its place** (`31655789`). `lib/premium.ts` and `lib/premium.test.ts` are removed. `lib/entitlements/old-mark.test.ts` is new (57 tests). `components/brand/brand-source.test.ts`: the browser-import ban now names `lib/entitlements-server`, and "the premium reader imports nothing" became "the tier table imports nothing, and the reader imports only the tier table". One comment line each in `lib/founder.ts` and `lib/brand-preference.ts` now points at the tier table and the reader.
2. **The server-trust scan** (`4c69225f`). `lib/entitlements/server-trust.test.ts` is new (60 tests). No app code changed: every real action already passed both rules. The same commit moves the old-mark scan's whole-tree judging to load time (see "What differed").

## How many files the scans walk

**628 code files today**: everything under `app/`, `components/`, `lib/`, `scripts/` and `db/`, plus every code file at the repository root (`proxy.ts`, `next.config.ts` and the other settings files), in every code extension, test files and `__fixtures__` left out. The list is built by walking the folders on every run and is never written down, so a file added later (plan 25-06's picker, or anything next month) is judged the day it appears. Both scans assert they read more than a hundred files and that the files a check lives in are among them.

The server-trust scan finds its Server Actions the same way: any file whose first line is `"use server"`, plus anything named `actions.ts` under `app/` or sitting in `app/actions/`. Today that is 15 files and 32 actions.

## What the old-mark scan holds

| Rule | What fails it |
| --- | --- |
| No file names the mark | `isPremiumClaims`, `PREMIUM_PLAN`, an import of any path ending `/premium`, `plan` read out of anything called metadata (plain, optional, cast or taken out by name), `plan: "pro"`, `["plan"]`, a `.plan` compared with `"pro"`, `publicMetadata`, `public_metadata` |
| The claims are for the founder's role alone | any use of `sessionClaims` other than `{ …, sessionClaims } = await auth()` and `isFounderClaims(sessionClaims)` |
| The mark's file has two importers | any file but `scripts/move-hand-marks.ts` and `lib/entitlements/move-plan.ts` importing `lib/entitlements/hand-mark.ts` |
| The old reader is gone | `lib/premium.ts` or `lib/premium.test.ts` existing |

Let off, by exact path, and asserted to be exactly these two: `lib/entitlements/hand-mark.ts` and `scripts/move-hand-marks.ts`. The scan also checks that `hand-mark.ts` really does hold the mark's shape, so the detector is proven on the real thing and only the path lets it through.

Not banned, each with a test: the bare word `plan`, a subscription's `plan`, the text `"pro"` (the Shop stand-in's viewer), the words premium and Pro, the claims read for the founder's role, and anything inside a comment.

## What the server-trust scan holds

- **No tier from the browser.** No exported action has a parameter whose name is, or has as one of its words, premium, tier, plan, features, entitlements or pro. Names taken out of an object parameter and fields of a type written in the parameter list count.
- **No guessing.** An action that calls `resolveEntitlements(` and writes (`db.insert(`, `db.update(`, `db.delete(`, `db.batch(`, `db.execute(`, or a call to a function in the same file that writes) must have `if (….unreadable) throw` or `return` before its first write. The seven that ask today all pass: `saveModel`, `duplicateModel`, `setModelPublic`, `importMyDesigns`, `saveBrandLogo`, `saveBrandWallLogo`, `saveBrandPreference`.
- **A shape the scan can read.** An action written as an arrow, re-exported from another file, marked `"use server"` from inside a function, or reaching the database under a name other than `db` fails the scan. A function it cannot read to its end throws.
- **One way to ask.** No browser file imports `lib/entitlements-server`, and `entitlementsFor` is named only inside `lib/entitlements/` and by `lib/entitlements-server.ts`.

## The comment search

Command (run after the edits, from the checkout root):

```
grep -rnE "lib/premium|premium\.ts|isPremiumClaims|PREMIUM_PLAN" app components lib scripts e2e proxy.ts next.config.ts CLAUDE.md AGENTS.md README.md | grep -vE "\.test\.tsx?:"
```

Hits before the edits: `lib/founder.ts:4` and `lib/brand-preference.ts:6` (both fixed, comment lines only), and the deleted file itself. Hits after: none.

## Readers and write paths the two tests caught

**None.** Before deleting anything I listed every importer of `lib/premium.ts` on the merged base (`grep -rnE "from ['\"][^'\"]*premium" app components lib scripts proxy.ts e2e`): the only one left was its own test. Waves 1 and 2 had moved everything. After the deletion the real-tree walk found no reader, and no real action failed either server-trust rule, so no production code changed in this plan.

To be sure the green was earned, I broke five real things on purpose before the second commit, ran both scans, and restored the files: the stop removed from `saveBrandLogo`; a `tier` parameter added to `saveUnitsPreference`; the claims used for something else in `lib/shop-server.ts`; a new file under `lib/` reading `publicMetadata`; a new client component importing `hand-mark.ts`. Six tests failed, one or two per break, each naming the file.

## Stale mentions left in files this plan does not own

- `lib/billing/stripe-isolation.test.ts` lines 254 and 283 use `"lib/premium.ts"` as the made-up path of an invented offender ("a library file outside the billing folder"). The file is never opened, so the tests are right; the path just names a file that no longer exists. Any other `lib/` path would do.
- `lib/founder.test.ts` still calls the founder's mark "premium's twin" in its title. The plan holds that file byte-for-byte, so it stays.
- `lib/entitlements/purity.test.ts:159` imports `@/lib/premium` inside an invented offender on purpose.

## What differed from the plan

**1. [Rule 2 - Missing critical] The mark's shapes alone could be stepped round, so the claims are confined too**
- **Found during:** Task 1
- **Issue:** the research's list of shapes catches the old reader written the old way. `const m = claims.metadata; const mark = "pro"; m.plan === mark` matches none of them.
- **Fix:** a second rule in the same detector: `sessionClaims` may only be taken from `await auth()` and handed to `isFounderClaims`. Today's three users (`app/page.tsx`, `app/actions/shop.ts`, `lib/shop-server.ts`) all pass. Four more shapes were added to the list as well (a cast metadata, `plan` taken out by name, a `.plan` compared with `"pro"`, the key in quotes).
- **Files modified:** lib/entitlements/old-mark.test.ts
- **Commit:** 31655789

**2. [Rule 2 - Missing critical] The house comment helper hides real code from a scan**
- **Found during:** Task 1
- **Issue:** the helper the other source tests copy treats `//` anywhere on a line as a comment and `/*` anywhere as the start of one. Measured over today's 620 non-root files it blanks 31 lines of real code (everything after a web address in a string). None of those lines holds the mark, but a scan whose job is to miss nothing cannot rest on that.
- **Fix:** both new tests carry a reader that knows strings, template literals and regular expressions. Compared line by line with the house helper over the real tree: it hides nothing the house helper keeps, and it keeps the 31 lines. It blanks in place, which is also what lets a failure name the line. One known limit, written in the file: two slashes in the words of a JSX element blank the rest of that one line.
- **Files modified:** lib/entitlements/old-mark.test.ts, lib/entitlements/server-trust.test.ts
- **Commits:** 31655789, 4c69225f

**3. [Rule 2 - Missing critical] The server-trust rules are stricter than the plan's wording where the wording left a way round**
- Parameter names are judged by their words (`isPremium`, `tierId`), and destructured names and inline type fields count.
- The stop must be an `if` that throws or returns, not the text `.unreadable` anywhere before the write.
- A write through a helper in the same file, `db.batch(` and `db.execute(` count as writes.
- The house's `exportedAsyncFunctions` helper was not copied as it stands: it takes the first `{` after the parameter list as the body, which is the return type's brace for `Promise<{ saved: boolean }>`. The copy here reads past the return type and throws on anything it cannot read.
- **Commit:** 4c69225f

**4. `lib/entitlements/old-mark.test.ts` changed again in the second commit.** While writing Task 2 I measured single tests at 0.5 to 0.9 s on a quiet machine, with the default limit at 5 s and this machine at a load of 65 during the run. Both scans now read and judge the tree once while the file loads (plan 25-04's pattern), and every whole-tree test is under 10 ms. The rules did not change.

**5. One commit per task, not a failing-test commit first.** The plan and the research both ask for the deletion and its scan in one commit. The failing run was watched, not committed: with the scan written and the reader still there, exactly two tests failed, "no file … names the mark" (`lib/premium.ts line 13 names PREMIUM_PLAN`) and "the old reader and its test are gone".

**6. The full `npm test` ran in the foreground of the turn** (the orchestrator's ruling), not as a background task (the plan).

**7. The walk is wider than the plan's list**: `db/` and every code file at the root, not `proxy.ts` alone.

**8. The comment line in `lib/founder.ts`** lost the words "in Clerk's dashboard" to keep its length; the next line still says where the mark is set ("on both Clerk instances").

## For the phases that follow

- **Phase 29 (checkout):** a Server Action that takes which plan a shaper wants to BUY cannot call that parameter `tier` or `plan`; the scan reads those as what the shaper HAS. Name it for the price it picks (`priceKey`, say). The test file's header says so.
- **Phase 29 (Stripe metadata):** a key called `plan` inside anything called `metadata` is the old mark's shape and fails the old-mark scan. Call the key something else.
- **Phase 32 (go-live):** when the marks are cleared from Clerk, `lib/entitlements/hand-mark.ts`, `scripts/move-hand-marks.ts` and the let-off list can go together; the scan then needs no exception at all.
- **A sixth writer of a tier check** only has to follow the three statements; the scan finds it by itself.

## Verification

- `npx vitest run lib/entitlements components/brand lib/founder.test.ts lib/shop/shop-hidden-read.test.ts lib/shop/unhide-action.test.ts lib/billing`: 21 files, 1,159 passed (after Task 1).
- `npx vitest run lib/entitlements lib/db/ownership.test.ts components/brand`: 15 files, 627 passed (after Task 2). The two new files alone: 117 passed.
- `npx next typegen`, `npx tsc --noEmit`: exit 0 after each task. `npm run lint`: exit 0, with three warnings in two test files wave 2 wrote (`lib/db/import-designs-action.test.ts`, `lib/shop/public-board-needs-name.test.ts`: an unused `_calls` / `_clerkId`); not touched here.
- **`npm test` (once, at the end):** 362 files, **18,209 passed, 2 skipped, 0 failed**, exit 0, in 703 s at a load of 30 to 65. That is the 18,103 of wave 2, less the 11 deleted with `lib/premium.test.ts`, plus the 117 new.
- `test -e lib/premium.ts` and `test -e lib/premium.test.ts`: both exit 1.
- The diff gates: 0 code lines changed in `lib/founder.ts` and `lib/brand-preference.ts` (comment lines only); 0 changed lines in `brand-source.test.ts` touch the metadata-write ban.
- No browser run: this plan changes no page.
- Nothing in this plan needed a database, and none was touched.

## Confirmations

- `lib/founder.test.ts`, `lib/shop/shop-hidden-read.test.ts`, `lib/shop/unhide-action.test.ts`: no change against the base.
- `package.json`, `package-lock.json`: no change. No package added.
- Nothing under `app/` changed, and `lib/entitlements-server.ts` did not change.
- STATE.md, ROADMAP.md and REQUIREMENTS.md untouched.
- No production command, no push, no merge.

## Known Stubs

None.

## Threat Flags

None: two test files, two deleted files, three comment or test-wording edits. No endpoint, write path or storage is new.

## Self-Check: PASSED

- FOUND lib/entitlements/old-mark.test.ts, lib/entitlements/server-trust.test.ts
- GONE lib/premium.ts, lib/premium.test.ts
- FOUND commits 31655789, 4c69225f
- package.json, package-lock.json, app/, lib/entitlements-server.ts, the founder's three test files, STATE.md, ROADMAP.md, REQUIREMENTS.md: no change against fbb43b62
