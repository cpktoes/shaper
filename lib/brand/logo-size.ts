/**
 * The rules for a logo's size (Phase 19, D-06, D-07, D-19; UI-SPEC § 2 and Amended 2–4; research Pattern 2,
 * Pitfalls 2 and 3). Pure: no browser API, so every decision about a picked picture is tested in node, and only the
 * canvas work lives in the browser file (`components/brand/logo-picture.ts`).
 *
 * - D-06: a picked picture is shrunk in the browser so its long side is at most 1024 pixels, proportions kept, a raster
 *   never enlarged, and kept as a PNG of at most 500,000 characters of data-URL text, with its pixel size beside it.
 * - D-07: a PNG, a JPG or an SVG is taken; an SVG is drawn to a PNG at the rung's size from its own `viewBox` (else its
 *   `width` and `height`), so a vector stays crisp and nothing downstream ever sees anything but a PNG.
 * - D-19: the ladder is 1024 → 768 → 512 on the long side. Every distinct rung is measured, in order, and the first within
 *   the cap is kept, because the ladder is not monotonic (a 900-pixel square logo encodes larger at 768 than at its own
 *   size, research Pitfall 2). A picture still over at 512 is refused; the founder declined a fourth, smaller rung on
 *   2026-12-07, so a phone photo with too much detail is refused rather than stored soft.
 */
import { BRAND_LOGO_MAX_CHARS, BRAND_LOGO_MAX_PX } from "@/lib/brand-preference";

/** The long sides a picture is tried at, largest first (D-19). The first is the stored logo's own largest side. */
export const LOGO_LONG_SIDES = [BRAND_LOGO_MAX_PX, 768, 512] as const;

/** The most characters a stored logo may have: the account's own cap (19-02). */
export const LOGO_MAX_CHARS = BRAND_LOGO_MAX_CHARS;

/**
 * The biggest file read at all, refused by its size before any reading: 20 MB, the same as the board file's own cap
 * (`BOARD_FILE_MAX_BYTES` in `lib/models/board-file.ts`). Written out rather than imported so the settings' browser chunk
 * never carries the board-file module; the test proves the two equal.
 */
export const LOGO_MAX_FILE_BYTES = 20 * 1024 * 1024;

/** A stored logo whose long side is below this many pixels shows the "may print a little soft" note. */
export const LOGO_SOFT_BELOW_PX = 512;

/**
 * The picker's `accept` list. JPEG first: iOS hands a HEIC photo over in the first type listed when HEIC itself is not,
 * so a phone photo arrives as a JPEG rather than a 20 MB PNG (UI-SPEC Amended 4; the real iPhone check is plan 19-08's).
 */
export const LOGO_ACCEPT = "image/jpeg,image/png,image/svg+xml";

const LOGO_TYPES = new Set(LOGO_ACCEPT.split(","));
const LOGO_NAME_ENDINGS = /\.(?:png|jpe?g|svg)$/i;

/** Why a picked file is refused before any reading, or null when it may be read. */
export type LogoFileProblem = "not-a-picture" | "too-big";

/**
 * Whether a picked file may be read. Its type first: a PNG, JPEG or SVG by MIME type, or, when the browser gave no type,
 * by the name's ending (.png, .jpg, .jpeg, .svg); then its size, at most `LOGO_MAX_FILE_BYTES`.
 */
export function logoFileProblem(file: { type: string; name: string; size: number }): LogoFileProblem | null {
  const typeOk = file.type === "" ? LOGO_NAME_ENDINGS.test(file.name) : LOGO_TYPES.has(file.type);
  if (!typeOk) return "not-a-picture";
  if (file.size > LOGO_MAX_FILE_BYTES) return "too-big";
  return null;
}

export interface LogoPixelSize {
  width: number;
  height: number;
}

/**
 * The canvas size for one rung: the picture scaled so its long side is `longSide`, proportions kept. A raster is never
 * enlarged (its scale is capped at 1); a vector is drawn at the rung, larger than its own size if need be, and stays crisp.
 * Each side is rounded to a whole pixel and is never below one.
 */
export function logoDrawSize(width: number, height: number, longSide: number, vector: boolean): LogoPixelSize {
  const fit = longSide / Math.max(width, height);
  const scale = vector ? fit : Math.min(fit, 1);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The sizes the ladder tries, in order: one per rung, a size equal to the one before it dropped (D-19). */
export function logoRungSizes(width: number, height: number, vector: boolean): LogoPixelSize[] {
  const sizes: LogoPixelSize[] = [];
  for (const side of LOGO_LONG_SIDES) {
    const size = logoDrawSize(width, height, side, vector);
    const previous = sizes[sizes.length - 1];
    if (previous && previous.width === size.width && previous.height === size.height) continue;
    sizes.push(size);
  }
  return sizes;
}

/**
 * Which measured rung is kept: the first whose encoded length is within `LOGO_MAX_CHARS`, even when a later rung would be
 * larger (the ladder is not monotonic). Null when none is: the too-much-detail line, and nothing stored (D-19).
 */
export function pickStoredRung(encoded: readonly { chars: number }[]): number | null {
  const index = encoded.findIndex((rung) => rung.chars <= LOGO_MAX_CHARS);
  return index === -1 ? null : index;
}

/** A positive, finite number. */
function positive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/** An attribute's value inside one tag's attribute text, or null. Matched at a word start, so `stroke-width` is not `width`. */
function attribute(attributes: string, name: string): string | null {
  const match = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attributes);
  return match ? (match[1] ?? match[2]) : null;
}

/** A length in px or unitless, as a number; a percentage, an em or anything else gives NaN. */
function pixelLength(value: string | null): number {
  if (value === null) return Number.NaN;
  const match = /^\s*([0-9]*\.?[0-9]+(?:e[+-]?[0-9]+)?)\s*(?:px)?\s*$/i.exec(value);
  return match ? Number(match[1]) : Number.NaN;
}

/**
 * How big an SVG says it is (research Pitfall 3): the root `<svg>` tag's `viewBox` third and fourth numbers, else its
 * `width` and `height` in px or unitless. Null when neither gives a positive size (a percentage, a missing value, a zero),
 * so such an SVG is refused rather than drawn at a browser's 300 × 150 guess.
 */
export function svgIntrinsicSize(text: string): LogoPixelSize | null {
  const root = /<svg\b([^>]*)>/i.exec(text.replace(/<!--[\s\S]*?-->/g, ""));
  if (!root) return null;
  const attributes = root[1];

  const viewBox = attribute(attributes, "viewBox");
  if (viewBox !== null) {
    const numbers = viewBox.trim().split(/[\s,]+/).map(Number);
    if (numbers.length === 4 && numbers.every(Number.isFinite)) {
      const [, , width, height] = numbers;
      return positive(width) && positive(height) ? { width, height } : null;
    }
  }

  const width = pixelLength(attribute(attributes, "width"));
  const height = pixelLength(attribute(attributes, "height"));
  return positive(width) && positive(height) ? { width, height } : null;
}

/**
 * An SVG's text with its root `<svg>` tag carrying an explicit `width` and `height` — the size already read from it — so
 * every browser draws it at its own proportions rather than at a guess (code review IN-07: a root with a `viewBox` and no
 * width or height can be drawn as nothing by an engine that sizes it from the parent). Comments are removed (the same rule
 * `svgIntrinsicSize` reads by); any `width` or `height` on the root is replaced, never doubled, and `stroke-width` and
 * every nested element are untouched. Null when the text has no `<svg>` root.
 */
export function svgWithSize(text: string, size: LogoPixelSize): string | null {
  const clean = text.replace(/<!--[\s\S]*?-->/g, "");
  const root = /<svg\b([^>]*?)(\/?)>/i.exec(clean);
  if (!root) return null;
  const attributes = root[1].replace(/(^|\s)(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*')/gi, "$1").trimEnd();
  const tag = `<svg${attributes} width="${String(size.width)}" height="${String(size.height)}"${root[2]}>`;
  return clean.slice(0, root.index) + tag + clean.slice(root.index + root[0].length);
}

/**
 * Whether a drawn rung's pixels (RGBA, four bytes each) are all fully transparent — a picture a browser drew as nothing, which
 * would be stored as an invisible logo and is refused instead (code review IN-07).
 */
export function isFullyTransparent(rgba: ArrayLike<number>): boolean {
  for (let alpha = 3; alpha < rgba.length; alpha += 4) {
    if (rgba[alpha] !== 0) return false;
  }
  return true;
}

/** Whether a stored logo is small enough to show the "may print a little soft" note: its long side below 512 pixels. */
export function logoIsSmall(width: number, height: number): boolean {
  return Math.max(width, height) < LOGO_SOFT_BELOW_PX;
}
