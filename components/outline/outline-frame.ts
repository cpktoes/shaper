/**
 * The TEMPLATE drawing's frame and the board's closed outline path, in plain code any module can read — React or not.
 *
 * Moved here, unchanged, out of `outline-viewer.tsx` (quick 261202-v6c, plan 04) so the printed order form can draw the
 * board from above in exactly the frame, at exactly the scale and through exactly the points the TEMPLATE screen uses,
 * without importing a React component file. The viewer imports every name back; what it draws is the same.
 *
 * Pure: no React, no browser.
 */
import { sampleOutline, type OutlineGeometry } from "@/lib/geometry/outline";
import { inchesToMm, mmToInches } from "@/lib/geometry/units";
import {
  fixedFrameHalfWidth,
  fixedFrameScale,
  outlineViewFrame,
} from "@/components/viewer/outline-frame-math";

export const VIEW_W = 340;
export const VIEW_H = 620;
export const PAD_Y = 24;
/** The board's own historic half-width bound (from the centreline), used only when the callout
 * system is hidden entirely (`hideCallouts`) — this keeps preset-card thumbnails pixel-identical
 * to their pre-callout-system rendering; nothing about the board's own coordinate space changed. */
export const LEGACY_MAX_HALF_WIDTH_PX = VIEW_W / 2 - 30;
/** Breathing room left either side of the board inside `fixedFrame`, in view units. */
export const CROP_PAD_X = 14;

/**
 * Half the `fixedFrame` viewBox, in view units — the widest half-width any board of the sizes it was made
 * for can DRAW at.
 *
 * Note which extreme this is taken from. The per-board scale fits the board to the view's height,
 * so it is highest for the SHORTEST board; the widest thing ever rendered is therefore the
 * shortest-and-widest board, not the widest one. Sizing from `max` length instead would produce a
 * frame that a 5'0" x 25" board overflows. Since quick 261113-si7 the window is still sized from that
 * 5'0" x 25" (`FIXED_FRAME_REFERENCE`) rather than from the new shortest board, 4'0": a 4'0" x 25" would
 * have grown it and drawn every board smaller on every order form. Instead a board wider for its length than
 * the reference draws a little shorter in the window (`fixedFrameScale`, in `outlineViewMetrics`).
 */
export const FIXED_FRAME_HALF_W = fixedFrameHalfWidth(VIEW_H, PAD_Y, CROP_PAD_X);

/**
 * The drawing's scale and frame, for a given board.
 *
 * Exported because the containers that host this SVG have to size themselves to the same frame —
 * a wide board produces a wider viewBox (see `outlineViewFrame`), so a hardcoded aspect ratio would
 * letterbox or squash it. One definition, called by the component and by its consumers.
 *
 * **Two different fits, deliberately.** The `hideCallouts` path (preset-card thumbnails) keeps the
 * original two-way fit so those renders stay pixel-identical. Every other render fits on LENGTH
 * alone and lets the frame widen instead: fitting on width too meant a 25" board drew 24% shorter
 * than a 19" one, because the gutters' share of a fixed frame grew with the board.
 */
export function outlineViewMetrics(geometry: OutlineGeometry, hideCallouts = false, fixedFrame = false) {
  const lengthIn = mmToInches(geometry.length);
  const cwIn = mmToInches(geometry.halfWidePointWidth);
  const centerlineX = VIEW_W / 2;
  const lengthFitScale = (VIEW_H - PAD_Y * 2) / lengthIn;
  const twoWayScale = hideCallouts
    ? Math.min(LEGACY_MAX_HALF_WIDTH_PX / cwIn, lengthFitScale)
    : lengthFitScale;
  // The order form's template window never resizes, so a board wider for its length than the board it was sized
  // from (5'0" x 25") is held to fit it whole (quick 261113-si7, B4); no other board's scale moves.
  const scale = hideCallouts && fixedFrame ? fixedFrameScale(twoWayScale, cwIn, FIXED_FRAME_HALF_W, CROP_PAD_X) : twoWayScale;
  return {
    lengthIn,
    centerlineX,
    scale,
    frame: outlineViewFrame(cwIn * scale, centerlineX),
    tailPy: VIEW_H - PAD_Y,
    tipPy: PAD_Y,
  };
}

/**
 * The board silhouette's own path string, built from any OutlineGeometry through the drawing's projection (`pxX` across,
 * `lenToY` along) — the right side nose to tail, the left side back up, closed through the tail's centre close. The TEMPLATE
 * viewer draws its board and its last-edit ghost through this, and the printed order form its two drawings.
 */
export function outlineSilhouettePath(
  g: OutlineGeometry,
  pxX: (halfWidthIn: number) => number,
  lenToY: (stationIn: number) => number,
): string {
  const rightPx = g.points.map((p) => [pxX(mmToInches(p.halfWidth)), lenToY(mmToInches(p.station))]);
  const leftPx = g.points
    .slice()
    .reverse()
    .map((p) => [pxX(-mmToInches(p.halfWidth)), lenToY(mmToInches(p.station))]);
  const centerCloseIn = mmToInches(g.centreCloseStation);
  const centerClosePx = `${pxX(0).toFixed(2)} ${lenToY(centerCloseIn).toFixed(2)}`;
  return `M ${rightPx.map((p) => p.map((v) => v.toFixed(2)).join(" ")).join(" L ")} L ${leftPx
    .map((p) => p.map((v) => v.toFixed(2)).join(" "))
    .join(" L ")} L ${centerClosePx} Z`;
}

/** How far the static stringer/centreline overhangs the board's own tip/tail — a drafting nicety
 * (sketch 004's reference render), not load-bearing geometry. */
export const STRINGER_OVERHANG = 8;

/**
 * The stations the faint interior lines stand on, in inches from the tail, and the board's half-width at each — the
 * widepoint, the middle of the board and the 12" stations at the nose and the tail. The TEMPLATE viewer reads these for its
 * lines and callouts, and the printed order form for the same lines.
 */
export function outlineStationFigures(geometry: OutlineGeometry) {
  const lengthIn = mmToInches(geometry.length);
  const xAtStationIn = (stationIn: number) => mmToInches(sampleOutline(geometry, inchesToMm(stationIn)));
  const wpYIn = mmToInches(geometry.widePointStation);
  const wpHalfWidthIn = xAtStationIn(wpYIn);
  const midHalfWidthIn = xAtStationIn(lengthIn / 2);
  const noseStationIn = lengthIn - 12;
  const tailStationIn = 12;
  const noseHalfWidthIn = xAtStationIn(noseStationIn);
  const tailHalfWidthIn = xAtStationIn(tailStationIn);
  return { xAtStationIn, wpYIn, wpHalfWidthIn, midHalfWidthIn, noseStationIn, tailStationIn, noseHalfWidthIn, tailHalfWidthIn };
}
