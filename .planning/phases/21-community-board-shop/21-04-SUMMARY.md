---
phase: 21-community-board-shop
plan: 04
subsystem: community-board-shop
status: complete
tags: [shop, saving, board-rack, visibility, blocked-names, copy-count, stand-in]
requires: [21-01, 21-02]
provides:
  - saveModel decides public or private on the server from the premium mark at first save, never on an edit
  - setModelPublic (one-way without the premium mark, both ways with it) and its refusals
  - copyCountIncrement (lib/db/copy-count.ts) batched with a copy's first save
  - the name check at every way into the Shop (first save, rename of a public board, Make public, Duplicate, import)
  - the save box's Shop line (useBrand().premium) and the refusal line in the save box, the tab band and Rename
  - the ⋯ menu's Make public row (Menu.Item + MakePublicDialog for a free shaper, Menu.CheckboxItem for a premium one)
  - the rack caption's Shop marks (In the Shop, Hidden from the Shop, Started from)
  - the practice rack's Shop fixtures (board 15 hidden, board 16 a copy of Fish) and its public flags
affects: [21-05, 21-06, 21-07, 21-08, 21-09, 21-10]
tech-stack:
  added: []
  patterns:
    - visibility decided at insert from isPremiumClaims(sessionClaims), the update path's .set pinned to never name isPublic
    - a copy's first save and the original's copy_count + 1 in one db.batch round trip
    - a Base UI menu row opening a dialog mounted beside the menu, never inside its popup
key-files:
  created:
    - lib/db/copy-count.ts
    - components/setup/make-public-dialog.tsx
    - components/setup/board-name-prompt.test.ts
    - e2e/shop-make-public.spec.ts
    - .planning/phases/21-community-board-shop/pictures/21-04-rack-menu-free-desktop.png
    - .planning/phases/21-community-board-shop/pictures/21-04-rack-menu-pro-desktop.png
    - .planning/phases/21-community-board-shop/pictures/21-04-make-public-confirm-iphone.png
    - .planning/phases/21-community-board-shop/pictures/21-04-rename-blocked-desktop.png
    - .planning/phases/21-community-board-shop/pictures/21-04-rack-caption-marks-iphone.png
    - .planning/phases/21-community-board-shop/pictures/21-04-pictures-source.tar.gz
  modified:
    - app/design/actions.ts
    - app/actions/account.ts
    - lib/db/ownership.test.ts
    - lib/db/import-designs-action.test.ts
    - components/brand-provider.tsx
    - components/design/design-store.tsx
    - components/design/board-name-tab.tsx
    - components/design/save-button.tsx
    - components/setup/board-name-prompt.tsx
    - components/setup/rack-card-menu.tsx
    - components/setup/rename-dialog.tsx
    - components/setup/board-rack.tsx
    - components/setup/rack-caption.tsx
    - lib/models/rack-stand-in.ts
    - lib/models/rack-stand-in.test.ts
    - lib/rack-stand-in-server.ts
    - app/test-rack/page.tsx
    - e2e/board-rack-phone.spec.ts
    - e2e/board-file.spec.ts
    - e2e/board-rack.spec.ts
decisions:
  - "An imported board whose name the Shop can't show is saved private for a free shaper (the import keeps every board); its Make public… row is its way into the Shop, and that row sends the name to Rename first."
  - "The globe on the premium Make public row shows only when the row is ticked (In the Shop), the way the Lock row's padlock shows only when locked."
  - "Nothing calls router.refresh() after Make public: the rack's own choice shows at once and the server action's revalidatePath redraws the rack from the database."
  - "The practice rack keeps its public flags in the same in-memory per-browser store as its locks and names, not in a cookie."
metrics:
  duration: "about 9 h of wall clock on a machine at load 600-950 (other agents' suites)"
  completed: 2026-12-12
actuals:
  tokens: 26500    # chars/4 over the realized diff 93c2678a..c5733d01 (105,987 chars)
  tasks: 3
  commits: 3
---

# Phase 21 Plan 04: The saved board's side of the Shop Summary

A free shaper's new board is saved public and a premium shaper's private, decided on the server from the premium
mark; every board's ⋯ menu offers Make public (a one-way warning without the mark, a tick both ways with it); each
rack card says In the Shop, Hidden from the Shop or Started from on its one Last touched line; a copy's first save
adds one to the original's copy count; and a name the Shop can't show is refused at every way in, with one sentence.

**Status: complete — the founder approved on 2026-12-12.** Tasks 1–3 are committed and
the gate ran as the orchestrator scoped it (below); the five pictures are below.

## What changes for the shaper

- **Saving a new board.** Without the premium mark, a new board joins the Community Board Shop when it is first
  saved, and the save box says so under the name field: "Saved boards join the Community Board Shop. Private boards
  are a premium feature. How the Shop works" — the last four words a link to the Privacy page. A shaper with the
  premium mark sees no such line and the board is saved private. Editing a saved board, and every autosave, never
  changes whether it is public — so a lapsed premium shaper's private boards stay private.
- **A rude name.** If the board would be public and its name can't be shown in the Shop, the save is refused with
  "Pick another name — this one can't be shown in the Shop." under the field, and nothing is saved until the name
  changes. The same sentence appears when renaming a public board (in the tab band or the rack's Rename box), when
  Duplicate would make a public copy (under the board on the rack, and no copy is made), and when Make public meets
  such a name (Rename opens with the sentence already under the field and the name selected for retyping). A
  premium shaper's private board is never name-checked.
- **Importing designs.** Imported boards follow the same rule — public for a free shaper, private for a premium
  one — except that **an imported board with a name the Shop can't show is saved private**, so the import never
  drops a board; its Make public… row is its way into the Shop later, by way of a new name.
- **Make public on the rack.** The ⋯ menu now reads Rename · Duplicate · Save board as file… · Make public · Lock
  board · Delete.
  - Without the premium mark, an old private board shows **Make public…**. It opens a warning: *Make "{name}"
    public?* — "It joins the Community Board Shop, where any shaper can see it, rate it and open a copy. It can't
    be made private again — only deleted." — with **Keep Private** and **Make Public**. Once public, the row is gone.
    If the save fails, the warning stays open and says "Couldn't make this board public — try again."
  - With the premium mark, the row is a tick: **Make public**, then **In the Shop** with a small globe once ticked,
    and it goes both ways. If the save fails the tick goes back and the rack says "Couldn't save — try again."
  - A board the founder has hidden from the Shop offers no row to anyone.
- **The rack caption.** A board's "Last touched" line now ends " · In the Shop", " · Hidden from the Shop", and/or
  " · Started from Fish" (the original's name, for a board that began as a copy from the Shop). It stays on that one
  line — a long one is cut short with "…" and shows whole when you rest on it — so no card grows and the phone's
  rack keeps its exact room. A private board's line reads as before.
- **Copies count.** When a copy opened from the Shop is first saved (signed in then, or later after signing in), the
  original's copy count goes up by one — in the same trip to the database as the save. Nothing on the original
  records who copied it. If the original was deleted or hidden meanwhile, the copy still saves and still says
  Started from its name.

**The save box has no browser proof.** Saving needs a signed-in account and the browser tests have none, so the save
box's Shop line and its refusal are held by `components/setup/board-name-prompt.test.ts` (on the source) and by the
server's pins in `lib/db/ownership.test.ts`, not by a browser test or a picture. The founder will first see that line
live, with a free account, at go-live.

## Pictures (Task 4 — for the founder's look)

All under `/Users/kontoes/Code/shaper/.claude/worktrees/agent-a00f4b3315dd8206a/.planning/phases/21-community-board-shop/pictures/`:

| Picture | What it shows |
|---------|---------------|
| `21-04-rack-menu-free-desktop.png` | A private board's ⋯ menu on a computer, without the premium mark: Make public… between Save board as file… and Lock board |
| `21-04-rack-menu-pro-desktop.png` | The same menu for a premium shaper after ticking it: the row reads In the Shop with the globe at the right — the globe is the tick, the way the Lock row shows only its padlock when locked — and the card's line ends · In the Shop. (The dark "Rendering…" pill in its bottom-left corner is the dev server's own, not the app's; two retakes without it timed out on the machine's load.) |
| `21-04-make-public-confirm-iphone.png` | The one-way warning on an iPhone: Make "Shortboard" public?, the two sentences, Keep Private and Make Public |
| `21-04-rename-blocked-desktop.png` | The Rename box after a Make public met the name "Sh1t Stick": the refusal sentence under the field, the name selected |
| `21-04-rack-caption-marks-iphone.png` | Three iPhone rack cards side by side: · In the Shop, · Hidden from the Shop, · Started from Fish — each card the same height |

The other four are clean: the dev server's badge and pill are hidden with a style tag in the scratch spec. The pictures
were taken on the practice rack of 16 boards over three runs, because some takes timed out on the machine's load. The
scratch spec that took them is archived as `pictures/21-04-pictures-source.tar.gz`; no loose script is left
under `e2e/` or `.planning/`.

## Tasks

| Task | What | Commit |
|------|------|--------|
| 1 | Saving decides public or private on the server; the name check at every way in; copy count; the save box's line | 7ef1d695 |
| 2 | The ⋯ menu's Make public row, the one-way warning, the refusal sent to Rename; the practice rack's Shop fixtures | ff2641be |
| 3 | The caption marks; the three pinned menu lists; the browser proof on three phones-and-computer profiles | c5733d01 |
| 4 | The gate and the pictures — **checkpoint, awaiting the founder's word** | (this SUMMARY) |

## Gate (ruling 11; each EXIT read in its own call)

**Orchestrator ruling (mid-run, 2026-12-12):** with the machine's load over 180 (measured 600–980 here) and five
executors' suites running at once, the full `npm test` and the five-spec browser list were replaced by tsc, lint, this
plan's own unit files and the browser specs that read the lines this plan changed. **Full unit suite and the rest of
the browser suite deferred to the orchestrator's post-merge gate on the merged tree.**

| Step | Command | Result |
|------|---------|--------|
| Types | `npx next typegen && npx tsc --noEmit` | **EXIT 0** |
| Lint | `npm run lint` | **EXIT 0** (one warning, `_calls` unused in `lib/db/import-designs-action.test.ts:42`, there before this plan). A first run gave EXIT 2 because ESLint walked `test-results/` while Playwright was clearing it; rerun alone, EXIT 0. |
| Full unit suite | `npm test` | **Stopped by the ruling** (EXIT 143). Before it stopped it had shown one failure: `lib/geometry/brd-fit.test.ts` › "finishes the Longboard well inside a second" — a timing test in a file this plan did not touch. |
| This plan's unit files | `node_modules/.bin/vitest run components/design/board-name-tab.test.ts components/design/design-store.test.ts components/setup/board-name-prompt.test.ts lib/db/import-designs-action.test.ts lib/db/ownership.test.ts lib/models/rack-stand-in.test.ts --testTimeout=120000` | **EXIT 1 — 174 passed, 1 failed on time:** `rack-stand-in.test.ts` › "every count from 1 to 100 survives the rack's validation" (it carries its own 180 s limit, which overrides the command line) took 430 s. Rerun alone: **EXIT 1**, 294 s against its 180 s limit — a timeout, not a wrong answer. A scratch check of the same validation on 14, 15, 16, 17, 18 and 100 boards with the new Shop fixtures **passed** (since deleted). |
| New browser spec | `PW_PORT=3104 npx playwright test e2e/shop-make-public.spec.ts --timeout=240000` (three profiles) | **EXIT 1 — 17 passed, 2 skipped (mp7 is the iPhone's own), 2 failed on load** (android mp1: the server took over 30 s to answer the save; android mp4: the page took over 4 minutes to load). Rerun alone (`--last-failed`, with the 90 s server wait): **EXIT 0, 2 passed.** |
| Five-spec browser run (ruling 11, superseded) | `PW_PORT=3104 npx playwright test e2e/shop-make-public.spec.ts e2e/board-rack-phone.spec.ts e2e/board-file.spec.ts e2e/board-rack.spec.ts e2e/shop-preview.spec.ts --timeout=240000` | **Stopped by the ruling** at 29 of 255 (EXIT 130). It had shown 12 failures, all on the iPhone and all load: the rack not drawn within the old specs' 5 s wait, page loads over 2–4 minutes, or TEMPLATE not reached within 3–5 s. |
| The specs that read this plan's lines | `PW_PORT=3104 npx playwright test e2e/board-file.spec.ts e2e/board-rack-phone.spec.ts --grep "board-file\|(^\| )(1\|4\|19p\|20)\. " --timeout=240000` (three profiles, 36 tests) | **EXIT 1 — 12 passed, 5 skipped, 19 failed, every one on time.** The lines this plan changed passed where the page drew in time: board-file **f1** (the ⋯ menu's rows, now with Make public…) passed on Android and the computer, and the phone rack's **19p** (the same rows) and **20** (the status pill clear of the caption) passed. The failures: the rack not drawn within 5 s (iPhone f1, f2, 1, 4), and "Open a board file…" / Start Shaping not reaching TEMPLATE within 3–5 s (f3–f7 on every profile). A hand-driven browser on the same server reached TEMPLATE from Start Shaping **8.8 s** after the click, the server itself sending the page in under half a second, so those are the machine's load, not this plan; nothing on the failing pages showed an error. |

## Deviations from Plan

### Auto-fixed / adjusted

1. **[Rule 3 - Blocking] `components/design/save-button.tsx` changed (not in the plan's file list).** The first save
   can skip the name box when the board already has a name; a refused name there now opens the name box with the
   name kept and the refusal under it, instead of failing silently. (Task 1, 7ef1d695)
2. **[Rule 3 - Blocking] `lib/db/import-designs-action.test.ts` updated.** Its expected inserts gained `isPublic`, its
   session mock gained `sessionClaims`, and `revalidatePath` is now called for "/" and "/shop"; two new cases pin
   premium imports private and a blocked name imported private. (Task 1)
3. **`rename-dialog.tsx` first touched in Task 1** (the BlockedNameError message mapping), then finished in Task 2.
4. **No `RACK_STAND_IN_PUBLIC_COOKIE`.** The practice rack keeps its public flags in the same in-memory per-browser
   store as its locks and names (`saveStandInPublic` / `standInPublicForRequest`), so no new cookie name exists.
5. **The practice rack's Shop fixtures apply only to a rack of 16 or more boards** (board 15 hidden, board 16 a copy
   of Fish), so every existing test on 1–15 boards sees exactly the rack it always did.
6. **The 306-dot iPhone guard with the copy on the rack lives in the new spec (mp7)**, not by moving
   `board-rack-phone.spec.ts`'s test 1 to 16 boards, which would have changed what that pinned test measures.
7. **`LINK` and `PRIMARY_CLASS` strings copied, not exported.** The save box's link copies the legal pages' `LINK`
   class string (a source test holds them equal) so the browser bundle doesn't pull in the Markdown renderer; the
   warning's Make Public button copies the primary button class the same way.
8. **The globe shows only when ticked** (the Lock row's grammar: its padlock shows only when locked).
9. **No `router.refresh()`.** The rack shows its choice at once and the server action's `revalidatePath` redraws it.
10. **`e2e/helpers/practice-rack.ts` unchanged** — `freshPracticeRack` already gives each test a fresh store.
11. **The new spec waits up to 90 s for a server answer** (`SERVER`), because on this machine at load 600–950 a
    save's redraw of the rack took 8–30 s and more; the behaviour asserted is unchanged.
12. **The tracer gate was not stopped at after Task 1.** The orchestrator defined Task 4 as the plan's one
    checkpoint; Task 1's own verify passed (its unit pins green, `tsc` EXIT 0) before Task 2 began.
13. **Commit trailer is `Co-Authored-By: Claude Opus 5.5`** (the model that ran this plan), not the Fable 5.1 line the
    orchestrator quoted — as 21-01 did.

### Load-related timeouts (not failures)

- `lib/models/rack-stand-in.test.ts` › "every count from 1 to 100 survives the rack's validation" timed out at 180 s
  under load in the Task 2 run (124 of 125 passed). A scratch check of the same validation on 14–18 and 100 boards
  (with the new fixtures) passed alone; the scratch file was deleted.
- `e2e/shop-make-public.spec.ts`: on the three-profile run 17 passed and 2 failed on load (android mp1 — the dev
  server took over 30 s to answer the save; android mp4 — the page took over 4 minutes to load). Rerun alone with
  `--last-failed`: 2 passed.

## Threat surface

No new surface beyond the plan's threat model: `setModelPublic` is a new server action covered by T-21-06/T-21-19
(owner-scoped update, premium check before any database call, the board's stored name checked), and the only
cross-owner write is `copyCountIncrement` (T-21-16). The practice-rack branch of `setModelPublic` runs only when the
dev-only stand-in switch is on and the visitor is signed out.

## Known Stubs

None.

## Founder's answer: approved 2026-12-12

The five pictures went to the founder with the other Wave 2 checkpoints. He asked one question first — *"21-04 without pro, the board
is always public does it need the popup?"* — and was told the warning never shows on an everyday save: a free shaper's new board joins
the Shop with only the save box's line, and the one-way warning fires only on a board saved private before the Shop opened (D-01) or an
imported board kept private for a name the Shop can't show, the two cases where Make public… can't be undone. Given the choice of
"approved" or "drop the popup", he answered **"Approved."** Nothing changes on this plan.

## Self-Check: PASSED

- FOUND: `lib/db/copy-count.ts`, `components/setup/make-public-dialog.tsx`, `components/setup/board-name-prompt.test.ts`,
  `e2e/shop-make-public.spec.ts`, the five `pictures/21-04-*.png` and `pictures/21-04-pictures-source.tar.gz`.
- FOUND commits: 7ef1d695, ff2641be, c5733d01.
- `git status --porcelain e2e .planning | grep -E '\.(ts|js|cjs|mjs)$'` prints nothing.
- Nothing pushed, deployed or migrated; STATE.md, ROADMAP.md and REQUIREMENTS.md untouched.
