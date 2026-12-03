/**
 * The outline drawing's frame, in plain constants and functions any module can read — React or not.
 *
 * Moved here, unchanged, out of `callout-primitives.tsx` (quick 261202-v6c, plan 04) so the printed order form's pure page
 * description can draw the template window in the very frame the TEMPLATE screen draws it in, without importing a React component
 * file. `callout-primitives.tsx` re-exports every name, so each existing import keeps working.
 */

/** The outline viewer's canonical rails (sketch 004, "Layout Constants (revision 2)"). */
export const OUTLINE_CHIP_RIGHT_X = 58;
export const OUTLINE_GUTTER_GAP = 36.5;
export const OUTLINE_OUTPUT_VALUE_X = 282;

/** Widened viewBox (sketch 004) that gives the two gutters room outside the board's own
 * unchanged 340x620 coordinate space — the board's own scale/centreline math never changes. */
/* Gutters are wider than the chip strictly needs because a pinned chip grows in user units as
   the fit scale falls (a 104px chip is 104 units at scale 1.0 but 147 at 0.707), and a chip that
   overruns minX is clipped — measured happening at a 560px-tall window with minX at -84. Costs
   nothing: these drawings are height-bound, so horizontal slack never shrinks the board. The
   right gutter carries the same allowance for the output rail's value text. */
export const OUTLINE_VIEW_MIN_X = -104;
export const OUTLINE_VIEW_MIN_Y = -16;
export const OUTLINE_VIEW_WIDTH = 514;

export const OUTLINE_VIEW_HEIGHT = 638;

/** The maximum half-width (in px, from the board's centreline) the outline may render at before
 * it would collide with the output rail's extension lines — `OUTLINE_OUTPUT_VALUE_X` minus the
 * gutter gap minus the board's own centreline x. Callers use this to bound their scale factor
 * instead of picking their own padding constant. */
export function outlineMaxHalfWidthPx(centerlineX: number): number {
  return OUTLINE_OUTPUT_VALUE_X - OUTLINE_GUTTER_GAP - centerlineX;
}

/**
 * The order form's template window (`fixedFrame`, quick 261113-si7, B4): the board it is sized FROM. A window
 * that never resizes around the board loaded has to be sized from one, and this is the widest-for-its-length board
 * the app made before boards of 4'0" existed: 5'0" x 25" (the per-board scale fits the board's LENGTH to the
 * view, so it is highest for the shortest board, which makes the shortest-and-widest the widest thing ever
 * drawn). Growing the window for 4'0" x 25" instead would draw every board smaller on every order form; so the
 * window keeps today's size and a board wider for its length than this one draws a little shorter in it.
 */
export const FIXED_FRAME_REFERENCE = { lengthIn: 60, widthIn: 25 } as const;

/**
 * Half the order form's template window, in view units: the reference board's drawn half-width (the view's
 * height less its two pads, over the reference length, times half the reference width) plus `cropPadX` of
 * breathing room. The arithmetic is the order it always had, so every board's window is the same bits as before.
 */
export function fixedFrameHalfWidth(viewH: number, padY: number, cropPadX: number): number {
  return (FIXED_FRAME_REFERENCE.widthIn / 2) * ((viewH - padY * 2) / FIXED_FRAME_REFERENCE.lengthIn) + cropPadX;
}

/**
 * The scale a `fixedFrame` drawing uses: the scale it always had (`todayScale`, `hideCallouts`'s two-way fit), held
 * so the board's drawn half-width stays inside the window less its crop pad. The hold applies only where it bites
 * by more than a float's dust — for 5'0" x 25" it IS today's scale reached a second way, and every board inside the
 * sizes the window was made for must come out bit for bit as it was. `halfWidthIn` is the board's half-width at its
 * widest, in inches.
 */
export function fixedFrameScale(todayScale: number, halfWidthIn: number, frameHalfWidth: number, cropPadX: number): number {
  if (!(halfWidthIn > 0)) return todayScale;
  const held = (frameHalfWidth - cropPadX) / halfWidthIn;
  return todayScale - held > 1e-9 ? held : todayScale;
}

/** The outline drawing's frame: the viewBox plus the two rails everything else hangs off. */
export interface OutlineViewFrame {
  minX: number;
  minY: number;
  width: number;
  height: number;
  /** Shared right edge for every input chip. */
  chipRightX: number;
  /** Shared x where every output value's text begins. */
  outputValueX: number;
  /** How far past the baseline half-width budget this board reaches. Zero for boards that fit. */
  overflow: number;
}

/**
 * The frame for a board of a given drawn half-width.
 *
 * The constants above dimension a board that fits inside `outlineMaxHalfWidthPx` — which, at the
 * board's own 340-unit coordinate space, works out at almost exactly a 19" board. A wider board used
 * to be handled by shrinking the whole drawing to fit, which meant a 25" board rendered 24% SHORTER
 * than a 19" one: uniform scale is right (a template cannot fake proportion) but the frame was
 * sized for one board.
 *
 * So the frame grows instead. The board keeps its length-fit scale at any width, and the overflow
 * pushes the viewBox out on both sides while carrying both rails with it. Every sketch-004
 * relationship is preserved — the gutter gap between the board's edge and each rail is unchanged;
 * there is simply more frame. A board that fits gets `overflow: 0` and the original numbers back,
 * unchanged.
 */
export function outlineViewFrame(halfWidthPx: number, centerlineX: number): OutlineViewFrame {
  const overflow = Math.max(0, halfWidthPx - outlineMaxHalfWidthPx(centerlineX));
  return {
    minX: OUTLINE_VIEW_MIN_X - overflow,
    minY: OUTLINE_VIEW_MIN_Y,
    width: OUTLINE_VIEW_WIDTH + 2 * overflow,
    height: OUTLINE_VIEW_HEIGHT,
    chipRightX: OUTLINE_CHIP_RIGHT_X - overflow,
    outputValueX: OUTLINE_OUTPUT_VALUE_X + overflow,
    overflow,
  };
}
