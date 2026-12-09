/**
 * A picked picture turned into a stored logo, in the browser (Phase 19, D-06, D-07, D-19; UI-SPEC § 2; research Pattern 2,
 * Amended 3). Browser only, no React: the canvas work alone. Every size decision — which file is refused before reading,
 * which rungs to draw, which one to keep, when the soft note shows, how big an SVG is — is a pure, tested function in
 * `lib/brand/logo-size.ts`.
 *
 * - A raster (PNG or JPEG) is decoded with `createImageBitmap`, the photo's EXIF orientation applied (both engines do by
 *   default; `imageOrientation: "from-image"` says so), and a file that fails to decode is "couldn't be opened".
 * - An SVG is never handed to `createImageBitmap` (it throws in both engines). Its size is read from its own text
 *   (`viewBox`, else `width` and `height`); one with neither is "couldn't be opened", never a 300 × 150 guess. It is drawn
 *   through an `<img>` from a blob URL, which runs no script and loads nothing from outside (T-19-31), at each rung's size,
 *   so a vector stays crisp. It is drawn from a copy of its text with its own width and height written on its root, and a
 *   rung that comes out fully transparent is refused as "couldn't be opened" (code review IN-07).
 * - Each rung is drawn on a fresh canvas with nothing painted underneath, so transparency is kept, and encoded as a PNG;
 *   the first within the cap is kept. Re-encoding drops every metadata block, so no EXIF location or camera data is ever
 *   kept (T-19-34). The file's name is never read for anything but its ending.
 */
import { BRAND_LOGO_PREFIX, type BrandLogo } from "@/lib/brand-preference";
import {
  logoFileProblem,
  logoIsSmall,
  logoRungSizes,
  pickStoredRung,
  isFullyTransparent,
  svgIntrinsicSize,
  svgWithSize,
  type LogoPixelSize,
} from "@/lib/brand/logo-size";

/** Why a picked picture was not kept: each has its own line in YOUR BRAND's status line. */
export type LogoProblem = "not-a-picture" | "too-big" | "cannot-open" | "too-much-detail";

export type PreparedLogo = { ok: true; logo: BrandLogo; small: boolean } | { ok: false; problem: LogoProblem };

/** What can be drawn onto a canvas: a decoded bitmap or a loaded `<img>`. */
type Drawable = ImageBitmap | HTMLImageElement;

function isSvg(file: File): boolean {
  return file.type === "image/svg+xml" || (file.type === "" && /\.svg$/i.test(file.name));
}

/** One rung drawn and encoded as a PNG data URL, or null if the browser could not draw it. */
function encodeRung(source: Drawable, size: LogoPixelSize): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  try {
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    // Nothing is painted first, so whatever the picture leaves clear stays clear.
    context.drawImage(source, 0, 0, size.width, size.height);
    // A rung with nothing to see is refused, never stored as an invisible logo (code review IN-07).
    if (isFullyTransparent(context.getImageData(0, 0, size.width, size.height).data)) return null;
    const src = canvas.toDataURL("image/png");
    return src.startsWith(BRAND_LOGO_PREFIX) ? src : null;
  } catch {
    return null;
  } finally {
    // Let the browser drop the canvas's pixels at once rather than at the next collection.
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** The ladder: each distinct rung drawn in order, the first within the cap kept (D-19). */
function climbLadder(source: Drawable, sizes: readonly LogoPixelSize[]): PreparedLogo {
  const encoded: { chars: number }[] = [];
  for (const size of sizes) {
    const src = encodeRung(source, size);
    if (src === null) return { ok: false, problem: "cannot-open" };
    encoded.push({ chars: src.length });
    const kept = pickStoredRung(encoded);
    if (kept !== null) {
      const logo: BrandLogo = { src, width: size.width, height: size.height };
      return { ok: true, logo, small: logoIsSmall(size.width, size.height) };
    }
  }
  return { ok: false, problem: "too-much-detail" };
}

async function prepareSvg(file: File): Promise<PreparedLogo> {
  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, problem: "cannot-open" };
  }
  const own = svgIntrinsicSize(text);
  if (own === null) return { ok: false, problem: "cannot-open" };

  // Drawn from a copy of its own text whose root carries its size (code review IN-07), still a blob URL of type image/svg+xml.
  const sized = svgWithSize(text, own);
  if (sized === null) return { ok: false, problem: "cannot-open" };

  const url = URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      return { ok: false, problem: "cannot-open" };
    }
    return climbLadder(image, logoRungSizes(own.width, own.height, true));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function prepareRaster(file: File): Promise<PreparedLogo> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return { ok: false, problem: "cannot-open" };
  }
  try {
    if (bitmap.width < 1 || bitmap.height < 1) return { ok: false, problem: "cannot-open" };
    return climbLadder(bitmap, logoRungSizes(bitmap.width, bitmap.height, false));
  } finally {
    bitmap.close();
  }
}

/**
 * A picked file made into a stored logo — a PNG data URL of at most 500,000 characters, its long side at most 1024 pixels,
 * with its pixel size — or the reason it was refused. Refused by type or size before any reading.
 */
export async function prepareLogo(file: File): Promise<PreparedLogo> {
  const problem = logoFileProblem(file);
  if (problem !== null) return { ok: false, problem };
  return isSvg(file) ? prepareSvg(file) : prepareRaster(file);
}
