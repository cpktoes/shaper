/**
 * The Pick the Tips view's own layout (Phase 23, 23-03): every size and place the stage and the loupe draw, worked out
 * here and nowhere else, so no formula sits in a component (D-20's rule, applied to the view's own drawing). Pure: no
 * React, no browser.
 *
 * Two units meet here. Picture pixels are the photo's own (the picks are stored in them). Dots are the screen's CSS
 * pixels, measured from the stage's top-left corner. The stage's svg draws in picture pixels through a viewBox that
 * `fitPhotoToStage` shapes like the stage itself, so one dot is `pixelsPerDot` picture pixels at every zoom.
 */

/** A point in dots, from the stage's top-left corner. */
export interface DotPoint {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The two tips as the view holds them: either may be missing while the shaper places them. */
export interface PartialTips<T> {
  nose: T | null;
  tail: T | null;
}

export type Tip = "nose" | "tail";

/** The room kept clear round the picture at 1x, so a tip on the picture's very edge can still be pressed. */
export const PICK_STAGE_PAD_DOTS = 20;

/**
 * The stage's base viewBox, in picture pixels: the picture whole inside the stage less `padDots` all round, centred,
 * the box widened (or heightened) to the stage's own proportions so the svg is filled edge to edge and its `meet` fit
 * adds no letterbox of its own. `dotsPerPixel` is that fit. A stage not yet measured (or a picture with no size)
 * answers the picture itself and 0.
 */
export function fitPhotoToStage(photo: Size, stage: Size, padDots: number): { viewBox: Rect; dotsPerPixel: number } {
  const unfitted = { viewBox: { x: 0, y: 0, width: photo.width, height: photo.height }, dotsPerPixel: 0 };
  if (!(photo.width > 0) || !(photo.height > 0) || !(stage.width > 0) || !(stage.height > 0)) return unfitted;
  let pad = Math.max(0, padDots);
  // A padding that leaves no room is dropped, never turned into a negative fit.
  if (stage.width - 2 * pad <= 0 || stage.height - 2 * pad <= 0) pad = 0;
  const dotsPerPixel = Math.min((stage.width - 2 * pad) / photo.width, (stage.height - 2 * pad) / photo.height);
  const width = stage.width / dotsPerPixel;
  const height = stage.height / dotsPerPixel;
  return {
    viewBox: { x: photo.width / 2 - width / 2, y: photo.height / 2 - height / 2, width, height },
    dotsPerPixel,
  };
}

/** What one screen dot is in picture pixels at this zoom: a size in dots times this is drawn that size on screen. */
export function pixelsPerDot(dotsPerPixel: number, zoom: number): number {
  if (!(dotsPerPixel > 0) || !(zoom > 0)) return 1;
  return 1 / (dotsPerPixel * zoom);
}

/** A marker's ring, in dots. */
export const PICK_MARKER_RADIUS_DOTS = 11;

/** How far from a marker's centre a press still takes it: a finger is broader than a cursor. */
export function pickHitRadiusDots(coarse: boolean): number {
  return coarse ? 28 : 20;
}

/** The marker a press at `pointer` takes (all in dots): the nearer one in reach, or null. */
export function markerAt(pointer: DotPoint, markers: PartialTips<DotPoint>, coarse: boolean): Tip | null {
  const reach = pickHitRadiusDots(coarse);
  let best: Tip | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const tip of ["nose", "tail"] as const) {
    const at = markers[tip];
    if (!at) continue;
    const distance = Math.hypot(at.x - pointer.x, at.y - pointer.y);
    if (distance <= reach && distance < bestDistance) {
      best = tip;
      bestDistance = distance;
    }
  }
  return best;
}

/** The tip a press on empty picture places: the nose first, then the tail, then none. */
export function nextTipToPlace(tips: PartialTips<unknown>): Tip | null {
  if (tips.nose === null) return "nose";
  if (tips.tail === null) return "tail";
  return null;
}
