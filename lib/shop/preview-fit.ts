/**
 * The Community Board Shop preview's one-scale fit (sketch 024, rounds two and nine): the drawings under the rating box
 * share what room the screen leaves, all drawn narrower by one factor so the stack ends above the footer — never under
 * `PREVIEW_FIT_FLOOR` of the column, below which the body scrolls (a phone held sideways has no room for three drawings).
 *
 * Each drawing stands `perWidth × width + fixed` dots tall when it is `width` dots wide: a picture's own shape, plus the
 * fixed room some keep above and below the board. Pure: no React or browser import.
 */

/** The smallest share of the column a drawing is ever drawn at. */
export const PREVIEW_FIT_FLOOR = 0.35;

/** How tall one drawing stands for a width: `perWidth × width + fixed` dots. */
export interface PreviewDrawingShape {
  perWidth: number;
  fixed: number;
}

/**
 * The one factor every drawing is drawn at, 0.35 to 1, so their heights at `width × factor` add up to `room`. Full width
 * when they already fit, or when nothing has been measured yet.
 */
export function previewFitScale(room: number, width: number, drawings: readonly PreviewDrawingShape[]): number {
  if (!(width > 0) || !Number.isFinite(room)) return 1;
  let perWidth = 0;
  let fixed = 0;
  for (const d of drawings) {
    perWidth += d.perWidth;
    fixed += d.fixed;
  }
  if (!(perWidth > 0)) return 1;
  const scale = (room - fixed) / (perWidth * width);
  return Math.min(1, Math.max(PREVIEW_FIT_FLOOR, scale));
}

/** The most of the room the flat drawings (the bottom and the rocker) may take beside the 3D: the 3D takes the rest. */
export const PREVIEW_FLAT_SHARE = 0.55;
/** The 3D drawing is never drawn shorter than this, in dots. */
export const PREVIEW_WIRE_LEAST = 120;

/**
 * The preview with the 3D drawing above the flat ones (sketch 024, round sixteen): the flat drawings share one scale for at
 * most 55% of the room, and the 3D takes what is left — never under 120 dots, so on a short screen the body may scroll.
 */
export function previewWireFit(
  room: number,
  width: number,
  flat: readonly PreviewDrawingShape[],
): { scale: number; wireHeight: number } {
  const scale = previewFitScale(room * PREVIEW_FLAT_SHARE, width, flat);
  let used = 0;
  for (const d of flat) used += d.perWidth * width * scale + d.fixed;
  const wireHeight = Number.isFinite(room) && width > 0 ? Math.max(PREVIEW_WIRE_LEAST, room - used) : PREVIEW_WIRE_LEAST;
  return { scale, wireHeight };
}

/**
 * A lying drawing's box turned a quarter to stand nose up (sketch 024, round seventeen's computer layout): the picture is
 * drawn inside `rotate(90)`, which carries a point (x, y) to (-y, x), so the box `x y w h` becomes `-(y + h) x h w`. The
 * standing drawing is the lying one turned, never drawn twice.
 */
export function standingViewBox(viewBox: string): string {
  const [x, y, w, h] = viewBox.split(" ").map(Number);
  return [-(y + h), x, h, w].join(" ");
}
