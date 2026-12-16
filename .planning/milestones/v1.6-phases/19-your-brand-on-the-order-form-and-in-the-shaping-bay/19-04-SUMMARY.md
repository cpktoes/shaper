---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
plan: 04
subsystem: brand saving (server actions, write queue, brand provider)
status: complete
tags: [premium, brand, server-actions, write-queue, security]
requires:
  - "19-01: BrandProvider, useBrand(), the premium stand-in and its fixture logos"
  - "19-02: the nine brand columns, parseStoredLogo, brandFromRow, the read path"
provides:
  - "saveBrandLogo / saveBrandPreference server actions (app/actions/brand.ts)"
  - "brandWriteAllowed, the brand actions' premium gate (lib/brand/brand-write.ts)"
  - "parseBrandPatch, parseBrandLogoUpload, brandUpdateSet, BrandPatch, BrandEdit, applyBrandEdit (lib/brand-preference.ts)"
  - "PreferenceWriteQueueDeps.onGiveUp (lib/preference-handoff.ts)"
  - "BRAND_STAND_IN_SAVE_COOKIE, brandStandInSaveFails (lib/brand/brand-stand-in.ts)"
  - "useBrand(): stored, setBrandLine, setBrandLayout, setBrandLogo, logoSaveFailed, clearLogoSaveFailed"
affects: ["19-06", "19-07", "19-08"]
tech-stack:
  added: []
  patterns:
    - "premium gate after await auth() and before any database call, quiet refusal"
    - "whole-or-nothing per-field patch upsert (fit-defaults shape)"
    - "two write queues in one provider: gathered line patches, and a logo queue with onGiveUp"
key-files:
  created:
    - app/actions/brand.ts
    - lib/brand/brand-write.ts
    - lib/brand/brand-write.test.ts
  modified:
    - lib/brand-preference.ts
    - lib/brand-preference.test.ts
    - lib/brand/brand-stand-in.ts
    - lib/brand/brand-stand-in.test.ts
    - lib/preference-handoff.ts
    - lib/preference-handoff.test.ts
    - lib/db/ownership.test.ts
    - components/brand-provider.tsx
decisions:
  - "applyBrandEdit keeps a line as typed (spaces included, so a space between words can be typed) but never past its cap; the server trims when it saves, and the provider sends the capped value so the server never refuses a line the screen shows"
  - "A new server handoff replaces the held brand unless it is still premium and the shaper has already changed the brand in this tab, so a page refresh drawn before a save landed cannot put old lines back"
  - "ownership.test.ts gains a brand-only block proving brandWriteAllowed sits after await auth() and before the database call in both actions, and that neither action revalidates or refreshes"
metrics:
  completed: 2026-12-07
  tasks: 2
  files: 11
estimate:
  tokens: 80000
  tasks: 2
actuals:
  tokens: 9400
  tasks: 2
  commits: 5
---

# Phase 19 Plan 04: Saving the brand Summary

The brand now saves to a premium shaper's account: two server actions check premium on every write, lines and layout save
one field at a time, the logo saves with its size in one write and only as a real PNG, and the brand provider applies every
change at once and saves it in the background, with a flag for a logo that could not be saved.

## What changes for the founder

Nothing you can see yet. This plan is the plumbing behind the brand settings that plans 19-06 and 19-07 put on screen.

What those two plans can now rely on:

- **Only premium accounts can save a brand.** The server checks the account every time something is saved. A free, lapsed
  or signed-out account saves nothing, even if someone calls the save directly.
- **Changes show at once and save in the background.** Typing a line, picking a layout or choosing a logo updates the
  order form and the bay straight away, then saves to the account, retrying after 1, 4 and 15 seconds if the connection drops.
- **Two devices can't wipe each other's lines.** Each save carries only the field that changed, so changing the phone line
  on a phone leaves an address typed on a computer alone.
- **A logo is always saved whole.** The picture, its width and its height go in one write. Anything that isn't a real PNG
  of the size it claims, up to 1024 pixels a side and 500,000 characters, is refused.
- **A failed logo save can be reported.** If the logo still hasn't saved after the third retry, the provider turns on
  `logoSaveFailed`. Plan 19-07 shows "Your logo couldn't be saved. Check your connection and try again." when it's on.
  Lines that fail retry without a message, like every other setting.
- **The browser tests can make a save fail on purpose.** With the dev-only stand-in on, a signed-out visitor with the
  `shaper-brand-stand-in-save=fail` cookie gets a failed save from both actions, so 19-07 can test the failure message.
  The switch is off on the live site and can never write anything.

## Tasks

| Task | Name | Commits |
| ---- | ---- | ------- |
| 1 | The rules for a brand save (TDD) | 53064908 (RED tests), 5e5423f6 (GREEN code) |
| 2 | Actions, ownership coverage, provider setters | 50fd16b0 (actions + ownership test), 569f3d00 (provider) |

## Tests run

- `npx vitest run lib/brand-preference.test.ts lib/brand/ lib/preference-handoff.test.ts`: RED first (26 failing), then
  84/84 passing. `lib/preference-handoff.test.ts` has 0 deleted lines against the base.
- `npx vitest run lib/db/ownership.test.ts components/brand/brand-source.test.ts lib/brand-preference.test.ts lib/brand/ lib/preference-handoff.test.ts`: 118/118.
- `npx tsc --noEmit` exit 0 (after `npx next typegen`); `npm run lint` exit 0. The one warning is pre-existing, in
  `lib/db/import-designs-action.test.ts`, a file this plan doesn't touch.
- `npm test` (full, under load): 15,261 passed, 2 skipped, 2 failed. Both failures were 5-second timeouts in heavy suites
  this plan can't reach: `lib/export/brd.test.ts` and `lib/models/surface-report.test.ts`. Run alone with
  `--testTimeout=120000`, both files pass (299/299).
- `PW_PORT=3104 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-summary.spec.ts e2e/brand-bay.spec.ts e2e/app-settings.spec.ts`:
  67 passed, 9 skipped, 2 failed. Both failures were 30-second page-load timeouts on the iPhone profile (a `page.reload`
  and a `page.goto`), not failed checks. Run alone, both pass (2/2).
- Acceptance counts:
  - `onGiveUp`: 4 in `lib/preference-handoff.ts`, 1 in `components/brand-provider.tsx`.
  - `await auth()` appears 4 times in `app/actions/brand.ts` (twice in code, twice in comments); `brandWriteAllowed(` appears 2 times; `revalidatePath` 0 times.
  - `BRAND_ACTIONS_PATH` appears 5 times in `lib/db/ownership.test.ts`.

## Deviations from Plan

None. Within scope, I added one thing: a brand-only block in `lib/db/ownership.test.ts`. It proves both actions call
`brandWriteAllowed` after `await auth()` and before any database call, and that neither refreshes a page or cache. This
pins D-05 to the code itself, beyond the unit test of the gate. It stays inside the plan's `files_modified`.

## Threat model check

- T-19-21: `brandWriteAllowed` runs after `await auth()` in both actions, before any database call. Proved by a unit test
  and the ownership tests.
- T-19-22: neither action takes an owner parameter (the no-owner loop now covers `app/actions/brand.ts`), and the
  account id comes only from the session.
- T-19-23: `parseBrandLogoUpload` passes every upload through `parseStoredLogo`.
- T-19-24: `parseBrandPatch` accepts six keys only and refuses the whole write if anything is wrong.
- T-19-26: the save switch only works when the stand-in is on, which is never in a production build (`process.env.NODE_ENV`
  is read as written there). It can only make a save fail; it never writes.

No new attack surface beyond the threat model.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: app/actions/brand.ts, lib/brand/brand-write.ts, lib/brand/brand-write.test.ts, components/brand-provider.tsx
- FOUND commits: 53064908, 5e5423f6, 50fd16b0, 569f3d00
