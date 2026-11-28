// Makes print-colour (CMYK) copies of the GotPrint PDFs, for printers that want CMYK rather than RGB.
//   node marketing/scripts/build-cmyk.mjs          (after build-final.mjs)
//
// Needs Ghostscript (GS, default ~/.local/ghostscript/bin/gs) and the Coated GRACoL 2006 profile GotPrint
// names (ICC, default: the Adobe copy on this Mac). For each side it:
//   1. rewrites the RGB PDF with its page contents left readable;
//   2. marks the one pure black in the artwork — the QR code's squares — as plain black ink, so the
//      conversion prints it on the black plate alone (a four-ink "rich black" can fringe on fine squares);
//   3. converts every colour to CMYK through the GRACoL profile;
//   4. puts the 4 x 6 cut line (trim box) back in;
//   5. splits the result into its four ink plates and fails unless no cyan, magenta or yellow lies under
//      either QR code, then reads the QR code back and draws a preview.
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { QR_URL } from "../card-config.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const GS = process.env.GS ?? path.join(os.homedir(), ".local", "ghostscript", "bin", "gs");
const ICC = process.env.ICC ?? "/Library/Application Support/Adobe/Color/Profiles/Recommended/CoatedGRACoL2006.icc";
const SRC = path.join(ROOT, "print", "gotprint");
const TMP = path.join(os.tmpdir(), "shaper-card-cmyk");
const PREVIEW = path.join(ROOT, "print", "preview");
for (const f of [GS, ICC]) if (!existsSync(f)) { console.error("missing:", f); process.exit(1); }
mkdirSync(TMP, { recursive: true });

// -dSAFER limits what Ghostscript may read; the colour profile's folder is let in by name.
const gs = (args) => execFileSync(GS, ["-dSAFER", `--permit-file-read=${path.dirname(ICC)}/`, "-dBATCH", "-dNOPAUSE", "-dQUIET", ...args], { stdio: ["ignore", "inherit", "inherit"] });

// Where the QR codes sit on the 4.1 x 6.1 GotPrint sheet, in inches from the top-left (from card/*.html:
// the front's 1.403" box sits 0.223" in from the full sheet's right and bottom edges, the back's 0.66" box
// 0.295" in; the GotPrint sheet is the full sheet less 0.075" each side). Only the black squares' area is
// tested, 4 squares in from the box edge.
const QR_BOXES = {
  front: { right: 0.223 - 0.075, bottom: 0.223 - 0.075, size: 1.403, quiet: 1.403 * 4 / 37 },
  back: { right: 0.295 - 0.075, bottom: 0.295 - 0.075, size: 0.66, quiet: 0.66 * 4 / 33 },
};
const DPI = 300, SHEET_W = 4.1, SHEET_H = 6.1;
// pictures at 600 ppi, kept lossless (no JPEG) so the drawings' fine lines stay crisp
const PICTURES_600 = ["-dDownsampleColorImages=true", "-dColorImageResolution=600", "-dColorImageDownsampleThreshold=1.0",
  "-dColorImageDownsampleType=/Bicubic", "-dAutoFilterColorImages=false", "-dColorImageFilter=/FlateEncode"];

for (const side of ["front", "back"]) {
  const src = path.join(SRC, `shaper-card-${side}-gotprint.pdf`);
  const open = path.join(TMP, `${side}-open.pdf`);
  const marked = path.join(TMP, `${side}-marked.pdf`);
  const out = path.join(SRC, `shaper-card-${side}-gotprint-cmyk.pdf`);

  // 1. Same artwork, page contents written out uncompressed so the colour operators can be read.
  //    The pictures come down to 600 ppi here, while they are still separate pictures (GotPrint asks for
  //    350); the conversion below writes them into the page itself, where Ghostscript no longer resamples.
  gs(["-sDEVICE=pdfwrite", "-dCompressPages=false", "-sColorConversionStrategy=LeaveColorUnchanged", ...PICTURES_600, "-o", open, src]);

  // 2. "0 0 0 rg" (fill with RGB black) becomes "0 g" (fill with grey 0, i.e. black) padded to the same
  //    length, so no byte offset in the file moves. Ghostscript maps grey to the black plate alone.
  const bytes = readFileSync(open);
  const text = bytes.toString("latin1");
  let count = 0;
  const swapped = text.replace(/(^|[\s])0 0 0 rg(?=[\s])/g, (m, pre) => { count++; return pre + "0 g     "; });
  if (count === 0) { console.error(side, ": found no pure black to mark — has the QR colour changed?"); process.exit(1); }
  writeFileSync(marked, Buffer.from(swapped, "latin1"));

  // 3. RGB -> CMYK through the GRACoL profile; grey stays on the black plate (DeviceGrayToK is GS's default).
  gs(["-sDEVICE=pdfwrite", "-dPDFSETTINGS=/prepress", "-sColorConversionStrategy=CMYK", "-sProcessColorModel=DeviceCMYK",
      `-sOutputICCProfile=${ICC}`, "-dDeviceGrayToK=true", "-dRenderIntent=1", "-dBlackPtComp=1",
      ...PICTURES_600, "-o", out, marked]);

  // 4. Boxes: the sheet is the bleed, the 4 x 6 cut sits 0.05" in from each edge.
  const doc = await PDFDocument.load(readFileSync(out));
  const pg = doc.getPage(0);
  const { width, height } = pg.getMediaBox();
  pg.setBleedBox(0, 0, width, height);
  pg.setTrimBox(0.05 * 72, 0.05 * 72, 4 * 72, 6 * 72);
  doc.setTitle(`Shaper Assistant card — ${side} (CMYK, Coated GRACoL 2006)`);
  writeFileSync(out, await doc.save());

  // 5. The four ink plates at 300 dpi; under each QR code's squares, cyan, magenta and yellow must be empty.
  const sepBase = path.join(TMP, `${side}-sep.tif`);
  gs(["-sDEVICE=tiffsep", `-r${DPI}`, "-o", sepBase, out]);
  const q = QR_BOXES[side];
  const left = Math.round((SHEET_W - q.right - q.size + q.quiet) * DPI), top = Math.round((SHEET_H - q.bottom - q.size + q.quiet) * DPI);
  const span = Math.round((q.size - 2 * q.quiet) * DPI);
  const report = {};
  for (const plate of ["Cyan", "Magenta", "Yellow", "Black"]) {
    const file = sepBase.replace(/\.tif$/, `(${plate}).tif`);
    const { data } = await sharp(file).extract({ left, top, width: span, height: span }).greyscale().raw().toBuffer({ resolveWithObject: true });
    // tiffsep plates are drawn as ink coverage: white paper = 255, full ink = 0
    let inked = 0;
    for (const v of data) if (v < 250) inked++;
    report[plate] = (inked / data.length * 100).toFixed(1) + "% of the QR area";
  }
  console.log(side, "ink under the QR code:", JSON.stringify(report));
  if (["Cyan", "Magenta", "Yellow"].some((p) => parseFloat(report[p]) > 0.5)) { console.error(side, ": the QR code is not black-plate only"); process.exit(1); }

  // preview, drawn from the CMYK file by the Mac's own PDF engine
  const png = path.join(PREVIEW, `${side}-gotprint-cmyk.png`);
  execFileSync("swift", [path.join(ROOT, "scripts", "render-pdf.swift"), "300", out, png], { stdio: "inherit" });
  execFileSync("swift", [path.join(ROOT, "scripts", "check-qr.swift"), QR_URL, out, png], { stdio: "inherit" });
  console.log("wrote", path.relative(ROOT, out));
}
rmSync(TMP, { recursive: true, force: true });
