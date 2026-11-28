// Makes the card's static QR code, locally, with the `qrcode` library — no online service,
// nothing that can expire. Black on white, nothing in the middle.
// Writes marketing/qr/qr.svg (vector, for print) and marketing/qr/qr.png (a check image),
// then reads the PNG back with jsQR and stops with an error if it doesn't say QR_URL exactly.
import QRCode from "qrcode";
import jsQR from "jsqr";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { QR_URL, QR_ERROR_CORRECTION, QR_QUIET_MODULES, QR_SMALL_ERROR_CORRECTION } from "../card-config.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "qr");
mkdirSync(OUT, { recursive: true });

/** Make one code: an exact-grid SVG with its quiet zone, a PNG to check, and a read-back that must match. */
async function makeCode(name, errorCorrectionLevel) {
  const qr = QRCode.create(QR_URL, { errorCorrectionLevel });
  const n = qr.modules.size;
  const total = n + 2 * QR_QUIET_MODULES;
  // One square path per dark module, on a whole-module grid, so every edge is exact in print.
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (qr.modules.get(y, x)) d += `M${x + QR_QUIET_MODULES} ${y + QR_QUIET_MODULES}h1v1h-1z`;
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">` +
    `<rect width="${total}" height="${total}" fill="#ffffff"/>` +
    `<path fill="#000000" d="${d}"/></svg>`;
  writeFileSync(path.join(OUT, `${name}.svg`), svg);
  writeFileSync(
    path.join(OUT, `${name}.json`),
    JSON.stringify({ url: QR_URL, version: qr.version, modules: n, quietModules: QR_QUIET_MODULES, totalModules: total, errorCorrection: errorCorrectionLevel }, null, 2) + "\n",
  );
  const png = path.join(OUT, `${name}.png`);
  await sharp(Buffer.from(svg), { density: 600 }).resize(total * 20, total * 20, { kernel: "nearest" }).png().toFile(png);
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const read = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  if (!read || read.data !== QR_URL) {
    console.error(`${name}: QR CHECK FAILED — read back:`, read?.data);
    process.exit(1);
  }
  console.log(`${name}: version ${qr.version}, ${n}x${n} squares + ${QR_QUIET_MODULES}-square quiet zone, error correction ${errorCorrectionLevel}. Reads back: ${read.data}`);
}

await makeCode("qr", QR_ERROR_CORRECTION);
await makeCode("qr-small", QR_SMALL_ERROR_CORRECTION);
