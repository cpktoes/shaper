/**
 * The photo guide's maths (Phase 23, D-10, D-20): two tips a shaper picks on a photo of a real board, and the turn, the
 * one scale and the move that lay the photo under TEMPLATE's drawing so the picked nose lands on the drawing's nose tip
 * and the picked tail on the tail's end at the stringer.
 *
 * The picks are kept in the stored picture's own pixels (origin top-left, y down) and the tips in the drawing's own
 * units, so nothing here converts a unit: the fit is worked out again from the drawing's tips every time it is drawn,
 * which is what makes a change of the board's length carry the photo with it.
 *
 * The fit is a similarity — a rotation, one uniform scale and a move — and never a mirror or a stretch: `d` equals `a`
 * and `c` equals minus `b`, so its determinant is the scale squared and always positive.
 *
 * Pure: no React, no browser, no database.
 */

/** A point in the stored picture's pixels (origin top-left, y down), or a point in a drawing's own units. */
export interface PhotoPoint {
  x: number;
  y: number;
}

/** The two tips the shaper picked, in the stored picture's pixels. */
export interface PhotoPicks {
  nose: PhotoPoint;
  tail: PhotoPoint;
}

/** The design's nose tip and the tail's end at the stringer, in the drawing's own units. */
export interface BoardTips {
  nose: PhotoPoint;
  tail: PhotoPoint;
}

/** A 2D affine matrix in SVG's order: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export interface PhotoMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

/** Two picks closer than this, in picture pixels, give no fit: the turn would be a guess and the scale wild. */
export const MIN_PICK_DISTANCE_PX = 8;

function finitePoint(point: PhotoPoint): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

/** Whether two picks are far enough apart, and real numbers, to fit a picture by. */
export function picksAreUsable(picks: PhotoPicks): boolean {
  if (!finitePoint(picks.nose) || !finitePoint(picks.tail)) return false;
  return Math.hypot(picks.tail.x - picks.nose.x, picks.tail.y - picks.nose.y) >= MIN_PICK_DISTANCE_PX;
}

/**
 * The similarity that carries `picks.nose` onto `tips.nose` and `picks.tail` onto `tips.tail`: one rotation, one uniform
 * scale (the tip distance over the pick distance) and one move. Written as the complex ratio k = (tail − nose on the
 * drawing) / (tail − nose on the picture), whose real part is `a` and imaginary part `b`. Null when the picks are closer
 * than `MIN_PICK_DISTANCE_PX` or the two tips coincide.
 */
export function tipsMatrix(picks: PhotoPicks, tips: BoardTips): PhotoMatrix | null {
  if (!picksAreUsable(picks) || !finitePoint(tips.nose) || !finitePoint(tips.tail)) return null;
  const vx = picks.tail.x - picks.nose.x;
  const vy = picks.tail.y - picks.nose.y;
  const wx = tips.tail.x - tips.nose.x;
  const wy = tips.tail.y - tips.nose.y;
  if (Math.hypot(wx, wy) === 0) return null;
  const vv = vx * vx + vy * vy;
  const a = (wx * vx + wy * vy) / vv;
  const b = (wy * vx - wx * vy) / vv;
  const e = tips.nose.x - (a * picks.nose.x - b * picks.nose.y);
  const f = tips.nose.y - (b * picks.nose.x + a * picks.nose.y);
  return { a, b, c: -b, d: a, e, f };
}

/** A point carried through a matrix. */
export function applyMatrix(matrix: PhotoMatrix, point: PhotoPoint): PhotoPoint {
  return {
    x: matrix.a * point.x + matrix.c * point.y + matrix.e,
    y: matrix.b * point.x + matrix.d * point.y + matrix.f,
  };
}

/** `outer` after `inner`: a point goes through `inner` first, then `outer`. */
export function composeMatrix(outer: PhotoMatrix, inner: PhotoMatrix): PhotoMatrix {
  return {
    a: outer.a * inner.a + outer.c * inner.b,
    b: outer.b * inner.a + outer.d * inner.b,
    c: outer.a * inner.c + outer.c * inner.d,
    d: outer.b * inner.c + outer.d * inner.d,
    e: outer.a * inner.e + outer.c * inner.f + outer.e,
    f: outer.b * inner.e + outer.d * inner.f + outer.f,
  };
}

/** How much a matrix enlarges a length: the square root of its determinant's size (a similarity's own scale). */
export function matrixScale(matrix: PhotoMatrix): number {
  return Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c));
}

/** How far a similarity turns the picture, in degrees, positive from +x towards +y (clockwise on a screen). */
export function matrixTurnDegrees(matrix: PhotoMatrix): number {
  return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
}

/**
 * The SVG `transform` attribute for a matrix, every number at full precision. Never rounded: a matrix entry for a
 * 3000-pixel picture fitted onto a 340-unit drawing is about 0.2, and rounding it to two places moves the far tip by a
 * dot or more.
 */
export function matrixAttribute(matrix: PhotoMatrix): string {
  const { a, b, c, d, e, f } = matrix;
  return `matrix(${String(a)} ${String(b)} ${String(c)} ${String(d)} ${String(e)} ${String(f)})`;
}

/** The matrix that undoes `matrix` (the drawing's units back to the picture's pixels), or null when it has none. */
export function invertMatrix(matrix: PhotoMatrix): PhotoMatrix | null {
  const { a, b, c, d, e, f } = matrix;
  const det = a * d - b * c;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
  return {
    a: d / det,
    b: -b / det,
    c: -c / det,
    d: a / det,
    e: (c * f - d * e) / det,
    f: (b * e - a * f) / det,
  };
}

/** A point kept inside a picture `size` pixels big (a press beside the picture lands on its nearest edge). */
export function clampToPhoto(point: PhotoPoint, size: { width: number; height: number }): PhotoPoint {
  return {
    x: Math.min(size.width, Math.max(0, point.x)),
    y: Math.min(size.height, Math.max(0, point.y)),
  };
}

/** The box, in the drawing's units, that holds a picture `size` pixels big after the fit: its four corners' extent. */
export function photoBounds(
  matrix: PhotoMatrix,
  size: { width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  const corners = [
    applyMatrix(matrix, { x: 0, y: 0 }),
    applyMatrix(matrix, { x: size.width, y: 0 }),
    applyMatrix(matrix, { x: 0, y: size.height }),
    applyMatrix(matrix, { x: size.width, y: size.height }),
  ];
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Crop to This Board's band, as a share of the tip-to-tip distance (D-12: about 0.4 × the board's length). */
export const CROP_BAND_FRACTION = 0.4;

/** Where the band's fade stops sit across it: clear at its edges, whole over its middle 40% (the sketch's soft crop). */
export const CROP_FADE_STOPS = [0, 0.3, 0.7, 1] as const;

/**
 * Crop to This Board's band, in the drawing's units, for a stringer that runs straight up the drawing (it does in the
 * VIEWER and in the WINGS close-up; the group that turns the board is what turns the band): centred on the stringer,
 * `CROP_BAND_FRACTION` of the tip distance wide, and as tall as the fitted picture's own box, so the fade is only ever
 * sideways and the box is never unbounded.
 */
export function cropBand(
  tips: BoardTips,
  bounds: { x: number; y: number; width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  const width = CROP_BAND_FRACTION * Math.hypot(tips.tail.x - tips.nose.x, tips.tail.y - tips.nose.y);
  const stringerX = (tips.nose.x + tips.tail.x) / 2;
  return { x: stringerX - width / 2, y: bounds.y, width, height: bounds.height };
}
