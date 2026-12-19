/**
 * How big a traced photo is kept, and which files are refused before any reading (Phase 23, the orchestrator's ruling 5;
 * T-23-02, T-23-04). The browser's own decode and redraw live in `components/outline/photo-load.ts`; every size and
 * refusal decision is here, pure and tested.
 *
 * A picture is kept at most 3072 pixels on its long edge and never enlarged. At 3072 pixels a 7'2" board that fills the
 * picture's length is about 0.7 mm a pixel, so a pick half a pixel off is about 0.36 mm (0.014"), well under the 1/16"
 * the context allows; a smaller picture is limited by its own pixels, never by this cap.
 *
 * Pure: no React, no browser, no database.
 */

/** The longest edge a stored photo may have, in pixels. */
export const PHOTO_LONG_EDGE_MAX_PX = 3072;

/** The JPEG quality every stored photo is encoded at. */
export const PHOTO_JPEG_QUALITY = 0.9;

/**
 * The size a picture `width` × `height` is stored at: scaled down so its long edge is at most `PHOTO_LONG_EDGE_MAX_PX`,
 * its proportions kept to the whole pixel (never below one), and never enlarged.
 */
export function photoStoredSize(width: number, height: number): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= PHOTO_LONG_EDGE_MAX_PX) return { width, height };
  const factor = PHOTO_LONG_EDGE_MAX_PX / long;
  const fit = (edge: number) => (edge === long ? PHOTO_LONG_EDGE_MAX_PX : Math.max(1, Math.round(edge * factor)));
  return { width: fit(width), height: fit(height) };
}

/**
 * Whether a picture `width` × `height` is bigger than the stored size, so the browser should decode it straight down to
 * `photoStoredSize` rather than at full size first (a 48-megapixel phone photo is about 195 MB once decoded).
 */
export function photoNeedsDownscale(width: number, height: number): boolean {
  return Math.max(width, height) > PHOTO_LONG_EDGE_MAX_PX;
}

/** Why a chosen file was not opened. */
export type PhotoFileProblem = "not-a-picture";

/**
 * Whether a chosen file is refused before any reading: a file whose type is set and is not a picture, and any SVG (by
 * its type, or by its name's ending when the type is empty — an SVG can carry script, and the browser's decoder refuses
 * one anyway). Any other file with an empty type (a HEIC from some phones) goes through for the browser's own decoder
 * to judge. The name is read for nothing but its ending.
 */
export function photoFileProblem(file: { type: string; name: string }): PhotoFileProblem | null {
  const type = file.type.toLowerCase();
  if (type === "image/svg+xml") return "not-a-picture";
  if (type !== "" && !type.startsWith("image/")) return "not-a-picture";
  if (type === "" && /\.svgz?$/i.test(file.name)) return "not-a-picture";
  return null;
}
