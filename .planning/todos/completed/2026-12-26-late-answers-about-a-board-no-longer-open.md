---
created: 2026-12-26
title: Three small leftovers when a shaper opens another board while an answer is on its way
area: editor
severity: minor
files:
  - components/design/save-button.tsx
  - components/setup/board-rack.tsx
source: Phase 27, 27-REVIEW-FIX-2.md, "Seen on the way, not changed". All three were there before the phase; read in the code, not seen happen.
---

# Three small leftovers when a shaper opens another board while an answer is on its way

The case that could write one board over another is fixed (`30b17cfc`). These are left:

1. **A late Delete.** The rack's Rename and Delete compare with the board that was open when they were pressed. A very
   late Delete answer could unlink a different open board, and its next Save would make a second copy of it. Name the
   board in the store's own check, the way `setOpenBoardLocked` and `setOpenBoardShop` now do.
2. **A remembered name.** A first save refused for want of a display name is remembered by the Save button. If the
   shaper dismisses that box, opens another board and picks a name later, the button saves the new board under the old
   name, as a new board. Forget the remembered save when another board takes the screen.
3. **"Saving…" on the wrong board.** While a first save is on its way, the top bar's Save reads "Saving…" and can't be
   pressed on a different board. The name in the tab band still saves it.

**Closed 2026-12-28:** built in Phase 28 (its SUMMARY files) and walked by the founder.
