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

/** How far a mouse press on empty picture may travel and still be a click that places a tip, in dots (WR-05). */
export const PRESS_CLICK_MAX_DOTS = 4;

/** One press of an arrow key nudges a tip this many screen dots, and ten times as many with Shift held (WR-07). */
export const NUDGE_DOTS = 1;
export const NUDGE_SHIFT_DOTS = 10;

/** The screen dots an arrow key moves a tip, as a move to the right and down; null for any other key. */
export function nudgeDots(key: string, shift: boolean): DotPoint | null {
  const step = shift ? NUDGE_SHIFT_DOTS : NUDGE_DOTS;
  switch (key) {
    case "ArrowLeft":
      return { x: -step, y: 0 };
    case "ArrowRight":
      return { x: step, y: 0 };
    case "ArrowUp":
      return { x: 0, y: -step };
    case "ArrowDown":
      return { x: 0, y: step };
    default:
      return null;
  }
}

/**
 * The tip the view's arrow keys move (quick 261220-j91): the last one placed or taken on the photo, while it is placed.
 * Before any tip is touched, and once the touched one has been taken back, the arrows move nothing and place nothing.
 */
export function arrowKeysTip(lastTouched: Tip | null, tips: PartialTips<unknown>): Tip | null {
  if (lastTouched === null) return null;
  return tips[lastTouched] ? lastTouched : null;
}

/** The middle of the part of the picture's frame on screen: where a tip placed from the keyboard first goes. */
export function viewCentre(shown: Rect): DotPoint {
  return { x: shown.x + shown.width / 2, y: shown.y + shown.height / 2 };
}

/** Whether a mouse press that began at `from` and is now at `to` has travelled far enough to be a drag of the photo. */
export function pressIsDrag(from: DotPoint, to: DotPoint): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) > PRESS_CLICK_MAX_DOTS;
}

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

/** How far the dashed stringer runs past each marker, in dots (D-06). */
export const STRINGER_OVERRUN_DOTS = 30;

/**
 * The dashed stringer's two ends: the line from nose to tail run on past each by `overrun`, along the pair's own
 * direction (in whatever unit the three numbers share). Two marks on one spot run straight up and down.
 */
export function stringerEnds(
  nose: DotPoint,
  tail: DotPoint,
  overrun: number,
): { from: DotPoint; to: DotPoint } {
  const length = Math.hypot(tail.x - nose.x, tail.y - nose.y);
  const ux = length > 0 ? (tail.x - nose.x) / length : 0;
  const uy = length > 0 ? (tail.y - nose.y) / length : 1;
  return {
    from: { x: nose.x - ux * overrun, y: nose.y - uy * overrun },
    to: { x: tail.x + ux * overrun, y: tail.y + uy * overrun },
  };
}

/** Which way the stringer runs, nose to tail, as a unit vector: straight down until both tips are in (sketch 028). */
export function stringerDirection(tips: PartialTips<DotPoint>): DotPoint {
  const { nose, tail } = tips;
  if (!nose || !tail) return { x: 0, y: 1 };
  const length = Math.hypot(tail.x - nose.x, tail.y - nose.y);
  if (!(length > 0)) return { x: 0, y: 1 };
  return { x: (tail.x - nose.x) / length, y: (tail.y - nose.y) / length };
}

/**
 * The loupe's radius in dots: a little smaller on a phone, where the stage is smaller. 25% over sketch 028's 58 and 68
 * (the founder, 2026-12-20, quick 261220-k0m: "a 25% bigger loupe"); its magnification is unchanged at ×6.
 */
export function loupeRadiusDots(coarse: boolean): number {
  return coarse ? 72.5 : 85;
}

/** How far the loupe's edge stands clear of the finger or cursor, in dots. */
export const LOUPE_LIFT_DOTS = 44;
/** The loupe's edge stays this far inside the stage. */
export const LOUPE_EDGE_DOTS = 6;
/** The loupe always magnifies the stage at least this much… */
export const LOUPE_MIN_FACTOR = 2;
/** …and never shows the photo, as fitted to the screen, at less than this (the orchestrator's ruling on D-07). */
export const LOUPE_MIN_TOTAL = 6;

/** The loupe's own magnification over the stage at this zoom: the larger of 2 and 6 over the zoom. */
export function loupeFactor(zoom: number): number {
  if (!(zoom > 0)) return LOUPE_MIN_TOTAL;
  return Math.max(LOUPE_MIN_FACTOR, LOUPE_MIN_TOTAL / zoom);
}

/** The loupe's magnification over the photo as fitted to the screen: ×6 up to 3x, twice the zoom above it. */
export function loupeTotal(zoom: number): number {
  return loupeFactor(zoom) * (zoom > 0 ? zoom : 1);
}

/** The loupe's label: its total, whole (`×6`, `×8`). */
export function loupeLabel(zoom: number): string {
  return `×${Math.round(loupeTotal(zoom))}`;
}

/**
 * Where the loupe's centre sits, in dots: straight above the pointer by its radius and the lift; below it by the same
 * when above would cross the stage's top edge; beside it, kept inside the stage top to bottom, when the stage is too
 * short for either (a phone held sideways, after a pinch); kept inside the stage at either side, or centred across a
 * stage too narrow for it. The loupe is always whole on the stage and the tip it magnifies is always on screen.
 */
export function loupePlace(pointer: DotPoint, stage: Size, radius: number): { cx: number; cy: number; below: boolean } {
  const reach = radius + LOUPE_LIFT_DOTS;
  const low = radius + LOUPE_EDGE_DOTS;
  const high = stage.width - radius - LOUPE_EDGE_DOTS;
  const cx = low > high ? stage.width / 2 : Math.min(Math.max(pointer.x, low), high);
  const above = pointer.y - reach;
  if (above - radius >= LOUPE_EDGE_DOTS) return { cx, cy: above, below: false };
  const below = pointer.y + reach;
  if (below + radius <= stage.height - LOUPE_EDGE_DOTS) return { cx, cy: below, below: true };
  // Neither fits: beside the pointer, on the side with room (the left first), as level with it as the stage allows.
  const downLow = radius + LOUPE_EDGE_DOTS;
  const downHigh = stage.height - radius - LOUPE_EDGE_DOTS;
  const cy = downLow > downHigh ? stage.height / 2 : Math.min(Math.max(pointer.y, downLow), downHigh);
  const leftRoom = pointer.x - reach >= low;
  const rightRoom = pointer.x + reach <= high;
  // With room on neither side, the side with more of the stage, pulled back inside it.
  const towardLeft = leftRoom || (!rightRoom && pointer.x >= stage.width / 2);
  const wanted = towardLeft ? pointer.x - reach : pointer.x + reach;
  const sideX = low > high ? stage.width / 2 : Math.min(Math.max(wanted, low), high);
  return { cx: sideX, cy, below: false };
}

/**
 * The picture's matrix inside the loupe (`matrix(scale 0 0 scale e f)`, from picture pixels to the loupe's dots):
 * `dotsPerPixel` dots to a pixel, with the picture point `at` on the loupe's centre.
 */
export function loupeMatrix(
  at: DotPoint,
  place: { cx: number; cy: number },
  dotsPerPixel: number,
): { scale: number; e: number; f: number } {
  return { scale: dotsPerPixel, e: place.cx - at.x * dotsPerPixel, f: place.cy - at.y * dotsPerPixel };
}
