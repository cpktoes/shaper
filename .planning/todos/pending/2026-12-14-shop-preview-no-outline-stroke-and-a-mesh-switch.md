---
created: 2026-12-14
title: The Shop preview's 3D drawing loses its heavy outline stroke, and gains a switch that hides the mesh to leave the solid board alone
area: community-board-shop
severity: minor
files:
  - components/shop/shop-wire-view.tsx
  - components/shop/shop-preview-dialog.tsx
  - lib/shop/shop-copy.ts
  - lib/geometry/wire-view.ts
source: the founder, 2026-12-14 — "can we get rid of the pronounced outline line on the community board shop preview? Just the nice surface with mesh is cool. Maybe we should also add a button to turn off mesh and just leave the solid too."
resolves_phase:
---

## What he wants

1. **No pronounced outline.** `components/shop/shop-wire-view.tsx` draws, after the far lines, the solid
   skin (quick 261212-w0v) and the near lines, the rail-apex outline on top in `--outline-ink` at 1.2 px
   (`data-shop-wire-outline`, around line 233). He wants that stroke gone: the filled surface with the mesh
   over it is the look. The fins keep their own outline (they are filled outlines in the ink at 82%).
2. **A mesh switch.** A button on the preview (beside the drawing or in the dialog's footer row, the way
   3D's zebra switch sits on its page) that hides the mesh lines and leaves the solid board alone; mesh on
   by default; its state is not remembered.

## The change, when it is taken

- Drop the outline `<path>` (or keep it only as a hairline in the muted ink if the fill's edge reads
  ragged at level — try the picture both ways and show him). `projectWire` can keep returning
  `outline`; nothing else reads it except the fill's origin test.
- The switch: one word pair in `SHOP_COPY.preview` (`Mesh` / `Hide mesh`, or an on/off toggle labelled
  `Mesh`), a `button` with `aria-pressed`, `data-lock-exempt` like the dialog's other buttons, 44-dot
  under a coarse pointer; off = the far and near line paths not drawn, the solid and the fins stay.
- Keep per-frame cost: the switch changes what is drawn, not what is computed.
- Pictures at the opening turn and at level, mesh on and off, computer and iPhone; `e2e/shop-preview*.spec.ts`
  gains the toggle and asserts the outline path is gone.
