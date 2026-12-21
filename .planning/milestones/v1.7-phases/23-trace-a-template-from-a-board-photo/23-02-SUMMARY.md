---
phase: 23-trace-a-template-from-a-board-photo
plan: 02
subsystem: template-photo-guide
status: complete
tags: [privacy, photo, isolation, lifetime, playwright, vitest]
requires: [23-01]
provides:
  - the traced photo dropped (and its object URL revoked) by applyPreset, applyModel and applyBoardFile
  - lib/photo-isolation.test.ts, the source walk that fails if the photo can reach a save, export, printout, Shop or server
  - the Photos you trace paragraph on /privacy, and its pin
  - e2e/photo-lifetime.spec.ts
affects: [23-03, 23-04, 23-05, 23-06]
tech-stack:
  added: []
  patterns:
    - a source walk written as a boundary (a folder), never a list of today's files
    - "gone" proved two ways in a browser test: the layer is absent, and the old object URL fails to fetch in the SAME document (a window marker proves no reload)
key-files:
  created:
    - lib/photo-isolation.test.ts
    - lib/legal/photo-paragraph.test.ts
    - e2e/photo-lifetime.spec.ts
  modified:
    - components/design/design-store.tsx
    - content/legal/privacy.md
decisions:
  - "Ruling 3 (flagged for the founder): opening the same board again from Home drops the picture too, because every board-opening action drops it"
  - "The /privacy sentence is a draft for the founder's own words; the effective date is left alone"
  - "No GUIDE card: the GUIDE tests pass untouched (D-22)"
metrics:
  duration: about 60 min
  tasks: 3
  files: 5
actuals:
  tokens: 30000
  tasks: 3
  commits: 3
---

# Phase 23 Plan 02: How Long the Photo Lives, and Where It Never Goes Summary

A traced photo now stays while a shaper moves from page to page on one board, and is dropped, with its temporary address revoked, the moment any board is opened or started. A test that reads the code on every run fails, naming the file, if the photo can ever reach a save, an export, a printout, the Shop or the server. /privacy carries one new draft sentence saying so.

## What was built

- **Task 1 (commit c29be410).** The design store imports `dropTemplatePhoto` and calls it beside each of the three `clearOpenBoardCopy()` calls, in `applyPreset`, `applyModel` and `applyBoardFile`. No state, field, action or effect was added. The three functions' doc comments (the interface's, and a line beside each call) say so. `e2e/photo-lifetime.spec.ts` proves the lifetime in a browser.
- **Task 2 (commit e8b755ae).** `lib/photo-isolation.test.ts`: the walk (18 cases, below).
- **Task 3 (commit e664f46f).** One paragraph in `content/legal/privacy.md`, `lib/legal/photo-paragraph.test.ts` (4 cases), and the GUIDE tests run untouched.

## The drafted /privacy sentence (for the founder's own words)

Placed in section 2, What we collect, between Your brand and Usage information:

> **Photos you trace.** A photo you add on the Template page to trace a board stays on your device while you work: it is never uploaded, saved with a board, exported or printed, and it is gone when you reload or open another board.

It is a draft. No heading moved, no other sentence changed, and the policy's effective date is untouched. If he rewords it, the strings in `lib/legal/photo-paragraph.test.ts` are the one other place to change. The headings are already pinned by the existing "no heading moved" case in `lib/legal/shop-paragraphs.test.ts`, so no second pin was added.

## Ruling 3, for the founder to confirm

Opening the SAME board again from Home also drops the picture (a preset started again, a saved board opened again, a board file opened). The photo belongs to the board it was traced on, and every board-opening action lets it go. Test 4 pins this. If he would rather a re-opened same board keep its picture, it is a change to the three actions, not to anything else.

## The walk (lib/photo-isolation.test.ts): 18 cases

Folders walked fresh on every run: app, components, lib, db, scripts (non-test `.ts` and `.tsx`). Comments stripped first. Every failure message names the file and says in one plain sentence what rule it broke and why (D-18).

| Rule | Cases |
|---|---|
| The walk reads real code (over 300 files; at least 8 photo modules, naming three known ones) | 1 |
| Importer: only files under `components/outline/`, plus the design store, may import a photo module (`photo-guide-store`, `photo-load`, `photo-layer`, `photo-guide-host`, `photo-guide-button`, `photo-chip`, `photo-guide-copy`, or `pick-tips-*`) | 1 |
| Self-check: an invented `app/design/actions.ts` that imports the photo store is reported; so is the pick view imported from `lib/models`; an import inside `components/outline/` is fine | 1 |
| Design store imports one thing from the photo store, `dropTemplatePhoto`, and no other photo module | 1 |
| Design store: with comments stripped, the word photo appears only on that import and its three calls | 1 |
| Each of `applyPreset`, `applyModel`, `applyBoardFile` calls `dropTemplatePhoto()` in its own body | 3 |
| The three pure photo modules import nothing from React, Next, components or the database | 1 |
| Caller: only `outline-editor.tsx` and `wings-panel.tsx` hand `OutlineViewer` or `WingCloseUp` a `photo` prop (with a self-check) | 1 |
| No photo module names localStorage, sessionStorage, IndexedDB, `document.cookie`, `fetch(`, XMLHttpRequest, sendBeacon, WebSocket or `"use server"` (with a self-check) | 1 |
| Saved data: a built snapshot, the open-board copy JSON and a board file each carry no key matching photo, picks or blob, and no value starting `blob:` or `data:image` | 3 |
| Saved-data rule self-check (a photo key, an object URL and an image data URL are each reported) | 1 |
| The sources of `design-snapshot.ts`, `open-board.ts` and `board-file.ts`, comments stripped, do not hold the word photo | 3 |

The walk was shown to fail: the `dropTemplatePhoto()` call in `applyModel` was removed, and two cases failed ("applyModel drops the picture in its own body" and the design store word count). The call was put back from a saved copy, and the file is the committed one.

The fixtures are built with the same builders the lib/models tests use (`presetDesignFields`, `buildSnapshot`, `openBoardCopyJson`, `buildBoardFile`). No board is written by hand.

## What the browser test reached (e2e/photo-lifetime.spec.ts)

All seven cases reached a real board-opening action in a browser. No action is held by the unit walk alone.

| # | Case | Action reached | Projects |
|---|---|---|---|
| 1 | Trace, go to ROCKER and back to TEMPLATE by the page's own navigation: same layer, same URL, same picks, registration under 1 dot | none (the photo stays) | desktop and iphone |
| 2 | Reload: no layer; the menu's first row reads `Upload Photo…` | reload | desktop |
| 3 | Trace on a Shortboard, go Home, start a Fish: no layer, old URL fails to fetch | `applyPreset` | desktop |
| 4 | Same, starting the SAME preset again (ruling 3) | `applyPreset` | desktop |
| 5 | Trace on a rack board, go back, open another saved board from the practice rack: no layer, old URL fails | `applyModel` | desktop |
| 6 | After a trace and a keyboard slider nudge, waiting three write delays: no key containing photo, no `blob:` or `data:image` value, and not the photo's own address, in localStorage or sessionStorage; IndexedDB names unchanged; the open-board copy exists, parses, and has no photo or blob key or image value at any depth | storages | desktop |
| 7 | Trace, go Home, Open a board file… (Discard & Open): no layer, old URL fails | `applyBoardFile` | desktop |

Cases 3, 4, 5 and 7 also check a window marker set before the move, so a reload (which would also kill an object URL) can never make the "old URL fails" proof pass for the wrong reason.

## Deviations from Plan

**1. [Rule 3 - Blocking] Test 6 ignores the development server's own IndexedDB**
- **Found during:** Task 1. The first run found `__next_debug_channel`, a database the Next development server creates on its own schedule, so the before and after lists differed.
- **Fix:** database names starting `__next` are left out of the list. Anything named photo, image or blob is also asserted absent. The production build does not make it.
- **File:** `e2e/photo-lifetime.spec.ts`

**2. [Rule 3 - Blocking] Opening a second saved board from the practice rack by keyboard**
- **Found during:** Task 1. Only the rack's resting board shows its caption (and Open This Board). Pointing at another board with the mouse, from where the cursor lay, turned it part way and then handed the turn back. The rack's own words offer the left and right arrow keys, so `restOn` looks along the rack with the arrow keys until the wanted board is turned. When a board is in progress the rack's question "Open this board?" is answered with Discard & Open.
- **File:** `e2e/photo-lifetime.spec.ts`

**3. [Note on the plan's wording] The design store's diff is "one import, three calls and comment lines".** It also rewrote three existing doc-comment lines (each gained a sentence), so `git diff` shows 3 removed lines for those. No code line was removed.

No file outside `files_modified` was changed. STATE.md, ROADMAP.md and REQUIREMENTS.md are untouched.

## Commands run and results

- `npx vitest run lib/photo-isolation.test.ts lib/models`: 23 files passed, 797 tests passed (run after the walk was final).
- `npx vitest run lib/photo-isolation.test.ts lib/legal components/design`: 15 files, 234 tests passed.
- **GUIDE tests (D-22), run unedited:** `npx vitest run components/guide lib/geometry/guide-pages.test.ts` printed `Test Files 10 passed (10)`, `Tests 131 passed (131)`. No file under components/guide changed and no card was written.
- `npx vitest run lib/legal components/guide lib/geometry/guide-pages.test.ts`: 14 files, 162 tests passed.
- `npx eslint` on `components/design/design-store.tsx`, `e2e/photo-lifetime.spec.ts`, `lib/photo-isolation.test.ts`, `lib/legal/photo-paragraph.test.ts`: exit 0.
- `npx tsc --noEmit -p tsconfig.json`: exit with no output, no error in any file. (Neighbours' files were not in this checkout yet.)
- `PW_PORT=3121 npx playwright test e2e/photo-lifetime.spec.ts --project=desktop --project=iphone`: 8 passed, 6 skipped (the desktop-only cases skip on the iPhone), exit 0.
  - The first run of this spec found test 5 and test 6 failing (the two deviations above). Both are test-side; the app was right.
  - Last run, after the fixes: 8 passed.
- `PW_PORT=3121 npx playwright test e2e/photo-trace.spec.ts --project=desktop`: 8 passed, 1 skipped.
- `PW_PORT=3121 npx playwright test e2e/privacy.spec.ts --project=desktop`: 12 passed.
- No timeout on a screen this change cannot reach was seen, so no rerun for load was needed.

## Known Stubs

None.

## Threat Flags

None. This plan adds no network, auth, file or schema surface. It closes T-23-03, T-23-05, T-23-06 and T-23-07 from the plan's register: the walk covers the first, the revoked-URL fetch test the second, the storage test and the storage rule the third, and the drafted paragraph and its pin the fourth.

## Self-Check: PASSED

- `lib/photo-isolation.test.ts`, `lib/legal/photo-paragraph.test.ts` and `e2e/photo-lifetime.spec.ts` exist; `components/design/design-store.tsx` and `content/legal/privacy.md` carry the changes.
- Commits c29be410, e8b755ae and e664f46f are on branch `photo-trace`.
- `git status` shows only the founder's own uncommitted work (marketing/README.md, brand/inter/dtf-shirt/, marketing/email/), all untouched.
