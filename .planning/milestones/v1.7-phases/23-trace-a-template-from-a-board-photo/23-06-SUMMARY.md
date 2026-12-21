---
phase: 23-trace-a-template-from-a-board-photo
plan: 06
subsystem: template-photo-guide
status: complete
tags: [gate, review-pictures, founder-look, crop, playwright]
requires:
  - 23-01 to 23-05 (the whole photo-tracing path) and the code review's fixes
provides:
  - 23-06-GATE.md: every scoped command with its EXIT line, reruns recorded
  - 30 review pictures of the made-up board, a computer and an iPhone, Daylight and Slate
  - the founder's verdict and his rulings, with one change made (Crop to This Board)
affects: []
key-files:
  created:
    - .planning/phases/23-trace-a-template-from-a-board-photo/23-06-GATE.md
    - .planning/phases/23-trace-a-template-from-a-board-photo/pictures/ (30 PNGs)
  modified:
    - lib/geometry/photo-guide.ts
    - lib/geometry/photo-guide.test.ts
    - components/outline/photo-layer.tsx
    - components/outline/outline-viewer.tsx
    - components/outline/wing-close-up.tsx
    - e2e/photo-menu.spec.ts
decisions:
  - "Crop to This Board never fades the board's own rails: the band is max(0.4 x length, 1.25 x the widest width), whole inside, with a 3%-of-length soft edge wholly outside it (the founder, 2026-12-19)"
metrics:
  started: 2026-12-19T07:26:00Z
  completed: 2026-12-19T18:50:00Z
  tasks: 3
  commits: 4
actuals:
  tokens: 9000
  tasks: 3
  commits: 4
---

# Phase 23 Plan 06: The Gate, the Pictures and the Founder's Look Summary

The scoped gate is green on branch `photo-trace`, thirty review pictures of a made-up board are in the phase folder, and the founder tried the feature and approved it, with one change: Crop to This Board must never fade the board's own rails, which is now built, tested and retaken in the pictures. Nothing was pushed, merged or deployed.

## The founder's verdict, word for word

His answers to the four steps of his own look (the photo landing under the outline; an upright and a sideways iPhone photo; See-through, Crop, hide/show, zoom, Wide View, Rotate and a wing; the photo's lifetime):

> 1 yes / 2 good / 3 yes / 4 sounnds good

His answers to the rulings, in the order he was given them:

> 1 this works, nicely / 2 yes / 3 yes / 4 yes / 5 OK / 6 OK / 7 OK / 8 OK / 9 Crop is really nice.But I do not want it to fade the rails at all.  That is the job of see-through.  A hard crop is fine rather than a faded crop if that's why the rails get lighter. / 10 OK / 11 i like it. / 12 ok / 13 good

And his refinement of ruling 9, a little later:

> the hard crop doesn't have to be a hard line, it can have a little soft edge, it just shouldnt' bleed softness onto the board we're trying to look at.

## Each ruling as he answered it

| # | Ruling | His answer |
|---|---|---|
| 1 | The ×6 loupe: ×6 until the view passes 3x, then twice the zoom (×8 at 4x) | "this works, nicely" |
| 2 | The Camera is always the leftmost button; it steps one place left when the ghost button appears | "yes" |
| 3 | The photo is dropped whenever any board is opened or started (the same board from Home too); Home and straight back through the top bar keeps it | "yes" |
| 4 | The chip shows on the VIEWER and on WINGS; on WINGS its words do not open the menu (no Camera there) | "yes" |
| 5 | A big photo is kept at 3072 dots on its long side, redrawn as a JPEG at 0.9 (strips location and camera details) | "OK" |
| 6 | The Privacy sentence as drafted | "OK" |
| 7 | See-through runs from 10% to 90% in steps of 5 | "OK" |
| 8 | Where the chip sits on each screen, and its trimmed "Photo 35%" form on a phone held sideways and on WINGS | "OK" |
| 9 | Crop to This Board fades the picked board's own rails on long or narrow-photo boards | **Changed.** "Crop is really nice. But I do not want it to fade the rails at all. That is the job of see-through. A hard crop is fine rather than a faded crop if that's why the rails get lighter." Then: "it can have a little soft edge, it just shouldn't bleed softness onto the board we're trying to look at." |
| 10 | The new words when a photo won't open | "OK" |
| 11 | With a mouse in the Pick the Tips view, a click places a tip on release and a drag moves the photo | "i like it" |
| 12 | The tips can be placed and nudged from the keyboard | "ok" |
| 13 | The Photo Guide works on a locked board too | "good" |

## The one change: Crop to This Board (ruling 9), built after his word

Before: the crop faded the photo over the outer 30% of a band 0.4 of the board's length wide, which made the picked board's own rails the faintest part of the picture (about 80% strength on a 9'0" longboard, 61% on a 6'2", 34% on a 5'6" Fish, before See-through).

Now (commit `4b27343b`):
- Inside the crop the photo is drawn exactly as See-through says, with no fade at all.
- The crop is as wide as the larger of 0.4 of the board's length and 1.25 times the board's widest width, centred on the stringer, so even a 4'0" x 20" board keeps its rails inside it.
- A small soft edge, 3% of the board's length (`CROP_SOFT_EDGE_FRACTION`), lies wholly outside the crop, fading the photo from full at the crop's edge to nothing. Nothing inside the crop is ever faded.
- The maths is `cropBand` in `lib/geometry/photo-guide.ts` (it returns the inner band, the soft edge and the mask's stops). `components/outline/photo-layer.tsx` draws it on the VIEWER and on both WINGS views.
- Unit tests cover a 4'0" x 20", a 5'6" Fish x 21", a 6'2" x 18 3/4", a 9'0" x 22 1/2", a 7'0" x 31" and a 5'0" x 22": the band's half-width exceeds the half-width at the widepoint, the soft edge starts at or beyond the band's edge, and the mask is whole across the inner band. The browser test now reads the photo right at the picked board's rail (equal to the See-through value) and the decoy board outside the crop (the ground).
- The viewer and WINGS review pictures were retaken (`af9a6c19`) and looked at.

## What the gate said

`23-06-GATE.md` has every row. Lint, types and the whole unit suite (16,841 tests) are green; the six photo browser specs pass on all three projects; the TEMPLATE and outline specs passed with nine load-related failures that all passed when rerun alone (both runs recorded); one desktop baseline picture changed across the whole phase, TEMPLATE's, as planned. The production-build test could not build in this working copy (no database setting here) and is marked "not run here: to run from the main checkout once the branch is merged". The full browser suite has not run; it runs once before the push. After the crop change the photo specs were rerun (one load failure, passed alone), recorded in the addendum.

## Deviations from Plan

1. **Ran in the integration worktree**, not the main checkout (another branch is checked out there); the plan's `main..photo-trace` checks were read from the worktree.
2. **The 40 sketch-028 mock-up screenshots** show among the phase's picture files (committed in the sketch session before the phase's code); they are made-up boards, not photographs.
3. **A code change in a verification plan**: the founder's ruling 9 asked for it at his look, so it was made here, tested and gated, rather than becoming a new plan.

## Open items for the orchestrator

- `npm run test:e2e:prod` still has to run once from the main checkout after the merge.
- The full browser suite runs once before the push, as planned.
- The to-do `.planning/todos/pending/2026-12-18-trace-a-template-from-a-board-photo.md` is closed by the orchestrator when the phase is complete.
- Going live is a separate step with its own gate. Nothing was pushed, merged or deployed here.

## Known Stubs

None.

## Threat Flags

None. No new network, auth, file or schema surface; the crop change is drawing only.

## Self-Check: PASSED

- 23-06-GATE.md, this SUMMARY and the 30 pictures exist.
- Commits `fc5774d1`, `ff392969`, `4b27343b` and `af9a6c19` are on branch `photo-trace`.
- STATE.md, ROADMAP.md and REQUIREMENTS.md are untouched.
