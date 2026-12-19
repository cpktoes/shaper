/**
 * A chosen file turned into the picture the photo guide keeps (Phase 23, ruling 5; T-23-01, T-23-02, T-23-04). Browser
 * only, no React: the decode and the canvas redraw alone. Which files are refused and how big a picture is kept are pure,
 * tested decisions in `lib/photo/photo-size.ts`.
 *
 * - A refused file (not a picture, or an SVG) is turned away before any reading.
 * - The file is decoded off the page by `createImageBitmap` with the photo's EXIF turn applied (`imageOrientation:
 *   "from-image"`). If the browser refuses that option, it falls back to an image element that is never attached to the
 *   document, given a temporary object URL of the file that is revoked straight after the draw; a canvas draws an image
 *   element with its EXIF turn applied in both engines. If both fail, the file couldn't be opened.
 * - Either way the picture is drawn once, on a white ground (a JPEG has no see-through), into a canvas no larger than
 *   the stored size, and encoded by the browser as a JPEG. That JPEG is the only thing kept: it is already upright, and
 *   re-encoding drops every camera block (location, device, time). The uploaded file itself is never drawn on the page.
 */
import { PHOTO_JPEG_QUALITY, photoFileProblem, photoStoredSize } from "@/lib/photo/photo-size";
import type { LoadedPhoto } from "./photo-guide-store";

/** Something a canvas can draw, with its upright size. */
type Drawable = { source: CanvasImageSource; width: number; height: number };

/** Draws a picture once into a canvas of its stored size on a white ground and answers the browser's own JPEG. */
async function redrawAsJpeg(drawable: Drawable): Promise<{ blob: Blob; width: number; height: number }> {
  if (!(drawable.width >= 1 && drawable.height >= 1)) throw new Error("empty picture");
  const size = photoStoredSize(drawable.width, drawable.height);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  try {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, size.width, size.height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(drawable.source, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", PHOTO_JPEG_QUALITY));
    if (!blob) throw new Error("no JPEG");
    return { blob, width: size.width, height: size.height };
  } finally {
    // Let the browser drop the canvas's pixels at once rather than at the next collection.
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** The bitmap path: decoded off the page with the EXIF turn applied. Throws when the browser refuses. */
async function viaBitmap(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    return await redrawAsJpeg({ source: bitmap, width: bitmap.width, height: bitmap.height });
  } finally {
    bitmap.close();
  }
}

/** The fallback: an image element never attached to the document, its temporary URL revoked straight after the draw. */
async function viaImageElement(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return await redrawAsJpeg({ source: image, width: image.naturalWidth, height: image.naturalHeight });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * The picture kept for a chosen file: an object URL of the browser's own upright JPEG, at most 3072 pixels on its long
 * edge, and its size. Rejects when the file is refused or cannot be opened as a picture by either path.
 */
export async function loadPhoto(file: File): Promise<LoadedPhoto> {
  if (photoFileProblem(file) !== null) throw new Error("not a picture");
  let drawn: { blob: Blob; width: number; height: number };
  try {
    drawn = await viaBitmap(file);
  } catch {
    drawn = await viaImageElement(file);
  }
  return { url: URL.createObjectURL(drawn.blob), width: drawn.width, height: drawn.height };
}

/** Lets a loaded picture go that never reached the store (a cancelled first pick). */
export function discardLoadedPhoto(photo: LoadedPhoto): void {
  URL.revokeObjectURL(photo.url);
}
