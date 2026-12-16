---
quick_id: 261215-s5l
phase: quick-261215-s5l
plan: 01
subsystem: community-board-shop
tags: [shop, preview, 3d, wire-view]
status: complete
requires: []
provides:
  - "The Shop preview's 3D board drawn without the heavy dark outline, the mesh always on"
  - "SHOP_WIRE_EDGE in lib/shop/wire-look.ts: the one-line edge pick (\"none\"), the hairline one line away"
affects: [components/shop/shop-wire-view.tsx, e2e/shop-preview.spec.ts, e2e/shop-home.spec.ts, e2e/shop-rating-remove.spec.ts]
tech-stack:
  added: []
  patterns: ["a drawing choice as one typed constant the browser spec imports"]
key-files:
  created: [lib/shop/wire-look.ts]
  modified:
    - components/shop/shop-wire-view.tsx
    - lib/shop/shop-source.test.ts
    - e2e/shop-preview.spec.ts
    - e2e/shop-home.spec.ts
    - e2e/shop-rating-remove.spec.ts
decisions:
  - "The founder, 2026-12-15, at the checkpoint: \"Mesh always on (no toggle needed), no outline.\" No line round the board; no MESH switch"
metrics:
  completed: 2026-12-15
actuals:
  tokens: 9000
  tasks: 3
  commits: 3
---

# Quick 261215-s5l: The Shop preview's 3D board loses its heavy outline

**The heavy dark line traced round the board in the Community Board Shop preview's 3D drawing is gone. The board now reads as
its filled surface with the mesh over it, and the mesh is always on.**

## What changed on the screen

- **No outline.** Open any board in the Shop and its 3D drawing has no dark line round it any more. What's left is the pale filled
  board, the mesh lines and the fins, as the founder asked on 2026-12-14: "Just the nice surface with mesh is cool."
- **The mesh is always on.** There is no switch. The board looks the same every time a preview opens.
- Nothing else moved: the drawing turns under a drag exactly as before, and the bottom and rocker drawings are unchanged.

## The founder's pick

At the checkpoint he was shown pictures of the board with no line and with a very faint grey hairline, with the mesh on and off,
as it opens and turned to level, on a computer and an iPhone. A trial MESH switch was in the corner of the drawing in those
pictures. His answer: **"Mesh always on (no toggle needed), no outline."**

So the edge stays as committed (`SHOP_WIRE_EDGE = "none"` in `lib/shop/wire-look.ts`), and the switch was built, looked at
and then taken out again (commit `caa06686`). The faint hairline is still one line away if he ever wants it: changing that
constant to `"hairline"` draws a 0.5-dot line in the muted ink, and the browser test follows whichever is set.

One thing the pictures showed, worth remembering if the hairline ever comes back: at level, the hairline runs through the board
along the rail rather than round its edge. It is the board's outline seen side-on, not the edge of the filled shape. With no line,
the edge is clean everywhere, with no stair-steps or specks at the rail or the tips.

## Pictures

All in `.planning/quick/261215-s5l-shop-preview-drops-its-outline-and-gains/pictures/`:

| Picture | What it shows |
|---|---|
| `final-desktop1600-preview.png` | The Shortboard 6'0" preview as it opens on a 1600-wide computer: the 3D board with its mesh, no outline, no switch |
| `final-iphone-preview.png` | The same preview as it opens on an iPhone |
| `sheet-desktop1600.png` | The comparison the founder chose from (computer). Columns: no outline, hairline. Rows: as it opens with and without the mesh, at level with and without. The MESH button in it was a trial and is gone |
| `sheet-iphone.png` | The same comparison on an iPhone |

The 24 single pictures behind the two sheets showed the trial switch, so they were deleted once he chose. The sheets keep the
record of his pick.

## Commits

| Commit | What it did |
|---|---|
| `406fd809` | Added the trial MESH switch (one press hid the mesh lines, leaving the solid board and fins) |
| `e5fe8b60` | Took away the heavy dark outline behind one constant, and moved every browser test's "the drawing is ready" wait from the outline to the filled board |
| `caa06686` | Took the MESH switch away again, the founder's call: the mesh is always on |

The net change from the three commits: the outline is gone, `lib/shop/wire-look.ts` holds the edge pick, the browser tests wait on
the filled board, and one test proves the heavy line is gone. The preview dialog and the Shop's words are back exactly as they
were before this task.

## Gate after the switch came out (each run alone, exit read)

- `npm run lint`: exit 0. Its 3 warnings are in `lib/db/import-designs-action.test.ts` (old) and
  `lib/shop/public-board-needs-name.test.ts` (quick 261215-s5k), neither touched here.
- `npx tsc --noEmit`: exit 0.
- vitest on shop-source, shop-wire, preview-fit and toolbar-button: exit 0 (4 files, 54 tests).
- The four shop specs (shop-preview, shop-home, shop-rating-remove, shop-unhide) on desktop, iPhone and Android: exit 1 on the
  full run (121 passed, 22 skipped, 1 failed). The one failure was h1 in shop-unhide on the iPhone: a star press didn't register,
  in a test that never touches the 3D drawing. It passed alone (exit 0) and three times over with `--repeat-each=3` (exit 0, 3
  passed). That is the known load flake, recorded as such.
- `npm run test:e2e:prod`: exit 0 (57 passed, 3 skipped).

Before the switch came out, the same gate was all exit 0, including t1, which proves a drag and the drag back return the board
exactly, passing three times over on desktop and iPhone.

## Deviations from Plan

1. **[Founder's ruling] The MESH switch was removed.** The plan built it as a permanent control. At the checkpoint the founder
   chose no switch, so commit `caa06686` removes the button, its state, its word and its browser test (m1). The plan's
   requirements S5L-R2 and S5L-R3 (the switch, and that it changes only what is drawn) are withdrawn by his ruling. S5L-R1 (no
   heavy outline) and S5L-R4 (tests and pictures) stand.
2. **Test numbering.** s5j had already taken the name 9e in `lib/shop/shop-source.test.ts`, so this task's source test is 9f
   (the edge is one of the two picks).
3. **m1, while it existed:** it checked the `data-lock-exempt` attribute's presence (React writes "true"), and measured the touch
   box with the house rule from e2e/rocker-custom.spec.ts. Both are gone with the test.

## Known Stubs

None.

## Self-Check: PASSED

- `lib/shop/wire-look.ts` exists, with `SHOP_WIRE_EDGE = "none"`.
- Commits `406fd809`, `e5fe8b60` and `caa06686` are on `premium-branding`.
- The four pictures listed above exist.
- Nothing pushed. This SUMMARY and the pictures are left uncommitted for the orchestrator.
