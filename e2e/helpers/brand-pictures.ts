import { writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { pngBytes } from "../../lib/brand/__fixtures__/png-bytes";

/** A picked file as Playwright's file chooser takes it: a name, a MIME type and its bytes. */
export interface FilePayload {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/**
 * The pictures YOUR BRAND's upload tests pick (Phase 19, plan 07). Every one is generated here, in node or in the page,
 * so no picture file — and never a photo of anyone — is committed (ruling 3).
 */

/** The fixture logos' teal, #0c545c. */
const TEAL: [number, number, number] = [0x0c, 0x54, 0x5c];

/** A logo `width` × `height` pixels: a teal rounded shape on a see-through background, with a margin all round. */
export function logoPng(width: number, height: number): FilePayload {
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const rx = width * 0.45;
  const ry = height * 0.4;
  const buffer = pngBytes(width, height, (x, y) => {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    return dx * dx + dy * dy <= 1 ? [...TEAL, 255] : [0, 0, 0, 0];
  });
  return { name: `logo-${width}x${height}.png`, mimeType: "image/png", buffer };
}

/** A seeded generator (mulberry32), so the noise is the same bytes on every run. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/**
 * 512 × 512 opaque colour noise: far over the 500,000-character cap at its own size, and the ladder can't shrink a raster
 * below 512 or enlarge it, so it is always refused with the too-much-detail line.
 */
export function noisePng(): FilePayload {
  const random = seeded(19_07);
  const buffer = pngBytes(512, 512, () => [
    Math.floor(random() * 256),
    Math.floor(random() * 256),
    Math.floor(random() * 256),
    255,
  ]);
  return { name: "noise.png", mimeType: "image/png", buffer };
}

/** The PNG signature, then fixed garbage: every browser refuses to decode it. */
export function damagedPng(): FilePayload {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const garbage = Buffer.alloc(4096);
  for (let i = 0; i < garbage.length; i++) garbage[i] = (i * 37 + 11) & 0xff;
  return { name: "damaged.png", mimeType: "image/png", buffer: Buffer.concat([signature, garbage]) };
}

/** Three SVGs: one that says no size at all, one with only a 4:1 `viewBox`, one with only a 2:1 `width` and `height`. */
export function svgText(kind: "nosize" | "viewbox-only" | "sized"): FilePayload {
  const size = { nosize: "", "viewbox-only": ' viewBox="0 0 400 100"', sized: ' width="120" height="60"' }[kind];
  const shape =
    kind === "sized"
      ? '<ellipse cx="60" cy="30" rx="54" ry="24" fill="#0c545c"/>'
      : '<ellipse cx="200" cy="50" rx="180" ry="40" fill="#0c545c"/>';
  const text = `<svg xmlns="http://www.w3.org/2000/svg"${size}>${shape}</svg>`;
  return { name: `${kind}.svg`, mimeType: "image/svg+xml", buffer: Buffer.from(text, "utf8") };
}

/** An APP1 EXIF segment holding one tag, Orientation = `orientation` (big-endian TIFF). */
function exifOrientationSegment(orientation: number): Buffer {
  const tiff = Buffer.from([
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // "MM", 42, first IFD at 8
    0x00, 0x01, // one entry
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00, // Orientation, SHORT, 1, value
    0x00, 0x00, 0x00, 0x00, // no next IFD
  ]);
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(body.length + 2, 0);
  return Buffer.concat([Buffer.from([0xff, 0xe1]), length, body]);
}

/**
 * A JPEG stored 400 wide and 200 tall but marked "turn a quarter clockwise to show" (EXIF orientation 6), the way a phone
 * held upright saves a photo: drawn in the page, encoded by the browser, the EXIF segment spliced in after the start marker.
 */
export async function exifRotatedJpeg(page: Page): Promise<FilePayload> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 200;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no 2d context");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 400, 200);
    context.fillStyle = "#0c545c";
    context.fillRect(20, 20, 360, 160);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("no JPEG");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = "";
    for (const byte of bytes) text += String.fromCharCode(byte);
    return btoa(text);
  });
  const jpeg = Buffer.from(base64, "base64");
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error("not a JPEG");
  const buffer = Buffer.concat([jpeg.subarray(0, 2), exifOrientationSegment(6), jpeg.subarray(2)]);
  return { name: "turned.jpg", mimeType: "image/jpeg", buffer };
}

/** A file just over 20 MB (21 × 1024 × 1024 bytes) that opens with the PNG signature, written to `path`; returns `path`. */
export function bigFile(path: string): string {
  const bytes = Buffer.alloc(21 * 1024 * 1024);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes, 0);
  writeFileSync(path, bytes);
  return path;
}

/** A text file, not a picture. */
export function textFile(): FilePayload {
  return { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a picture\n", "utf8") };
}

/**
 * Picks files through YOUR BRAND's Upload Logo… (or Replace Logo…), the way a shaper does: waits for the `filechooser`
 * event while tapping the button, then hands over the files (a path for the big file, named buffers otherwise; an empty
 * list is a cancelled picker).
 */
export async function pickLogo(page: Page, files: string | FilePayload | FilePayload[]): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "App Default Settings" });
  const button = dialog.getByRole("button", { name: /^(?:Upload|Replace) Logo…$/ });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
  await chooser.setFiles(files);
}

/**
 * Picks files through YOUR BRAND's Wall row (plan 19-09, D-26): Upload Wall Logo… (or Replace Wall Logo…), exactly as
 * `pickLogo` does for the paper logo. Each pattern is anchored, so neither helper ever taps the other row's button.
 */
export async function pickWallLogo(page: Page, files: string | FilePayload | FilePayload[]): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "App Default Settings" });
  const button = dialog.getByRole("button", { name: /^(?:Upload|Replace) Wall Logo…$/ });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
  await chooser.setFiles(files);
}
