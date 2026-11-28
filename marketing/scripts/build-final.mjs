// Builds the final print files from the approved designs in marketing/card/ (front.html, back.html), in two
// sizes from the same two designs:
//   node marketing/scripts/build-final.mjs
//
// The 4 x 6 handout card, into marketing/print/:
//   shaper-card-front.pdf, shaper-card-back.pdf      4.25 x 6.25 in: the 4 x 6 card + 1/8" bleed each side
//   vistaprint/…-vistaprint.pdf                      4.12 x 6.12 in (Vistaprint's 4x6 file size)
//   gotprint/…-gotprint.pdf                          4.10 x 6.10 in (GotPrint's 4x6 file size)
//   preview/                                         PNGs drawn from the PDFs above (see the README)
// The counter display (DISPLAY in card-config.mjs, 5 x 7 unless changed), into marketing/print/display-5x7/:
//   shaper-display-5x7-front.pdf, …-back.pdf         the display + 1/8" bleed each side
//   preview/                                         the same kinds of PNGs
// The display is the 4 x 6 design enlarged until it fills the display's height (or width, for a sheet
// narrower than 2:3); the edge-to-edge parts (the front's sandy lines, the back's top bar) are drawn long
// enough to reach the wider sheet's edges, and everything else keeps its place on the 4 x 6 layout, centred.
// It stops with an error if any word would print under 9 pt or outside the safe line (1/4" inside the 4 x 6
// cut, enlarged with the design), or if a picture would print under 350 dpi. The QR codes are then read back
// from every file (scripts/check-qr.swift).
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { QR_URL, DISPLAY } from "../card-config.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const CARD = path.join(ROOT, "card");
const OUT = path.join(ROOT, "print");
const BLEED = 0.125; // inches, every side, every size
// The design: a 4 x 6 card drawn on a 4.25 x 6.25 sheet, every measurement in inches.
const DESIGN = { trimW: 4, trimH: 6, sheetW: 4.25, sheetH: 6.25 };
const MIN_PT = 9, MIN_PPI = 350, PRINT_PPI = 700, PREVIEW_DPI = 400;

const displayKey = `display-${DISPLAY.w}x${DISPLAY.h}`;
const FORMATS = [
  {
    key: "card", label: "4 x 6 card", trimW: 4, trimH: 6, dir: OUT, name: (side) => `shaper-card-${side}`,
    cuts: [
      { key: "master", dir: OUT, suffix: "", w: 4.25, h: 6.25 },
      { key: "vistaprint", dir: path.join(OUT, "vistaprint"), suffix: "-vistaprint", w: 4.12, h: 6.12 },
      { key: "gotprint", dir: path.join(OUT, "gotprint"), suffix: "-gotprint", w: 4.1, h: 6.1 },
    ],
    preview: path.join(OUT, "preview"),
  },
  {
    key: displayKey, label: `${DISPLAY.w} x ${DISPLAY.h} display`, trimW: DISPLAY.w, trimH: DISPLAY.h,
    dir: path.join(OUT, displayKey), name: (side) => `shaper-${displayKey}-${side}`,
    cuts: [{ key: "master", dir: path.join(OUT, displayKey), suffix: "", w: DISPLAY.w + 2 * BLEED, h: DISPLAY.h + 2 * BLEED }],
    preview: path.join(OUT, displayKey, "preview"),
  },
];

const wordmark = readFileSync(path.join(ROOT, "..", "brand", "wordmark.svg"), "utf8").replace(/<\?xml[^>]*>/, "");
const qr = readFileSync(path.join(ROOT, "qr", "qr.svg"), "utf8");
const qrSmall = readFileSync(path.join(ROOT, "qr", "qr-small.svg"), "utf8");

const browser = await chromium.launch();
const page = await browser.newPage();
// Drawn at 8 screen pixels per CSS pixel = 768 per inch, for merging layers into one picture (below).
const sharpPage = await browser.newPage({ deviceScaleFactor: 8 });
const made = [];
const load = async (p, file) => { await p.goto(pathToFileURL(file).href); await p.evaluate(() => document.fonts.ready); };

for (const f of FORMATS) {
  // How the 4 x 6 design sits on this sheet: enlarged by `scale` until it fills the sheet's height (or its
  // width), centred. Before enlarging, the design's sheet is cardW x cardH inches, which is wider (or taller)
  // than 4.25 x 6.25 by extX (extY) on each side when the sheet's shape differs from 2:3, and narrower when
  // the bleed is cropped. extX = extY = 0 and scale = 1 for the 4 x 6 itself.
  const sheetW = f.trimW + 2 * BLEED, sheetH = f.trimH + 2 * BLEED;
  const scale = f.trimW / f.trimH >= DESIGN.trimW / DESIGN.trimH ? f.trimH / DESIGN.trimH : f.trimW / DESIGN.trimW;
  const cardW = sheetW / scale, cardH = sheetH / scale;
  const extX = (cardW - DESIGN.sheetW) / 2, extY = (cardH - DESIGN.sheetH) / 2;
  const resized = Math.abs(scale - 1) > 1e-9 || Math.abs(extX) > 1e-9 || Math.abs(extY) > 1e-9;
  const viewport = { width: Math.ceil(Math.max(cardW, DESIGN.sheetW) * 96), height: Math.ceil(Math.max(cardH, DESIGN.sheetH) * 96) };
  await page.setViewportSize(viewport);
  await sharpPage.setViewportSize(viewport);

  const build = path.join(CARD, "build", f.key), buildImg = path.join(build, "img");
  for (const d of [build, buildImg, f.dir, f.preview, ...f.cuts.map((c) => c.dir)]) mkdirSync(d, { recursive: true });
  const cssHref = path.relative(build, path.join(ROOT, "sketches", "src", "card.css"));
  const imgPrefix = path.relative(build, path.join(ROOT, "sketches", "img")) + "/";

  for (const side of ["front", "back"]) {
    let html = readFileSync(path.join(CARD, `${side}.html`), "utf8")
      .replaceAll("{{WORDMARK}}", wordmark)
      .replaceAll("{{QR_SMALL}}", qrSmall)
      .replaceAll("{{QR}}", qr)
      .replaceAll('href="card.css"', `href="${cssHref}"`)
      .replaceAll('src="img/', `src="${imgPrefix}`);
    const built = path.join(build, `${side}.html`);
    writeFileSync(built, html);
    await load(page, built);

    // A resized sheet: the design moves, as it is, into a frame placed extX/extY in from the sheet's edge,
    // and the sheet becomes cardW x cardH. The frame lets the long edge-to-edge parts show past it.
    if (resized) {
      html = await page.evaluate(({ cardW, cardH, extX, extY }) => {
        const card = document.querySelector(".card");
        const frame = document.createElement("div");
        frame.className = "frame";
        frame.setAttribute("style", `position:absolute;left:${extX}in;top:${extY}in;width:4.25in;height:6.25in;overflow:visible`);
        while (card.firstChild) frame.appendChild(card.firstChild);
        card.appendChild(frame);
        card.style.width = `${cardW}in`; card.style.height = `${cardH}in`;
        document.body.style.width = `${cardW}in`; document.body.style.height = `${cardH}in`;
        return "<!doctype html>" + document.documentElement.outerHTML;
      }, { cardW, cardH, extX, extY });
      writeFileSync(built, html);
      await load(page, built);
    }

    // Layers marked data-flatten are merged into one solid picture, drawn by Chrome exactly as they stack,
    // and put back in their place. Ghostscript's PDF writer (build-cmyk.mjs) drops pictures with
    // see-through edges, and a solid picture is the safest thing to hand any print shop's software.
    if (await page.locator("[data-flatten]").count()) {
      const flatName = `${side}-flattened.png`;
      const box = await page.evaluate(() => {
        const card = document.querySelector(".card").getBoundingClientRect();
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const el of document.querySelectorAll("[data-flatten]")) {
          // an <svg> layer counts only where it draws (its shapes, plus 2 px for the stroke), not its whole box
          for (const part of el.tagName.toLowerCase() === "svg" ? [...el.children] : [el]) {
            const r = part.getBoundingClientRect(), pad = part === el ? 0 : 2;
            x0 = Math.min(x0, r.left - pad); y0 = Math.min(y0, r.top - pad); x1 = Math.max(x1, r.right + pad); y1 = Math.max(y1, r.bottom + pad);
          }
        }
        // whole CSS pixels, so the picture lands on exactly the pixels it was drawn from; kept on the sheet
        x0 = Math.max(card.left, Math.floor(x0)); y0 = Math.max(card.top, Math.floor(y0));
        x1 = Math.min(card.right, Math.ceil(x1)); y1 = Math.min(card.bottom, Math.ceil(y1));
        return { x: x0, y: y0, width: x1 - x0, height: y1 - y0, left: x0 - card.left, top: y0 - card.top };
      });
      await load(sharpPage, built);
      await sharpPage.addStyleTag({ content: ".card > :not([data-flatten]):not(.frame), .frame > :not([data-flatten]) { visibility: hidden !important; }" });
      await sharpPage.screenshot({ path: path.join(buildImg, flatName), clip: { x: box.x, y: box.y, width: box.width, height: box.height } });
      html = await page.evaluate(({ flatName, box }) => {
        const layers = [...document.querySelectorAll("[data-flatten]")];
        const img = document.createElement("img");
        img.setAttribute("src", `img/${flatName}`);
        img.setAttribute("style", `position:absolute;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`);
        document.querySelector(".card").prepend(img); // under everything, where the merged layers sat
        for (const el of layers) el.remove();
        return "<!doctype html>" + document.documentElement.outerHTML;
      }, { flatName, box });
      writeFileSync(built, html);
      await load(page, built);
      console.log(`${f.key} ${side}: merged the marked layers into img/${flatName} (${(box.width / 96).toFixed(2)} x ${(box.height / 96).toFixed(2)} in before enlarging)`);
    }

    // The print rules, measured on the 4 x 6 layout (the frame, when there is one) and enlarged by `scale`.
    const report = await page.evaluate(({ MIN_PT, scale }) => {
      const IN = 96, lo = 0.375 * IN, hiX = 3.875 * IN, hiY = 5.875 * IN;
      const frame = (document.querySelector(".frame") ?? document.querySelector(".card")).getBoundingClientRect();
      const small = [], outside = [], pictures = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let smallest = 99;
      while (walker.nextNode()) {
        const n = walker.currentNode;
        if (!n.textContent.trim()) continue;
        const pt = parseFloat(getComputedStyle(n.parentElement).fontSize) * 0.75 * scale;
        smallest = Math.min(smallest, pt);
        if (pt < MIN_PT - 0.01) small.push(`${pt.toFixed(1)} pt "${n.textContent.trim().slice(0, 30)}"`);
        const r = document.createRange(); r.selectNodeContents(n);
        for (const b of r.getClientRects()) {
          const L = b.left - frame.left, T = b.top - frame.top, R = b.right - frame.left, B = b.bottom - frame.top;
          if (L < lo - 0.5 || T < lo - 0.5 || R > hiX + 0.5 || B > hiY + 0.5) { outside.push(n.textContent.trim().slice(0, 30)); break; }
        }
      }
      for (const img of document.querySelectorAll("img")) {
        const inches = (img.offsetWidth / IN) * scale; // as printed
        pictures.push({ srcAttr: img.getAttribute("src"), src: img.getAttribute("src").split("/").pop(), inches, ppi: Math.round(img.naturalWidth / inches) });
      }
      return { smallest, small, outside, pictures };
    }, { MIN_PT, scale });

    // Each picture is resampled to PRINT_PPI at the width it prints, so the PDFs stay a sensible size: the
    // captures are up to 1,400 ppi as printed, and a CMYK copy of that runs to 35 MB. 700 ppi is twice what
    // the printers ask for. A picture with fewer pixels than that keeps the ones it has.
    for (const p of report.pictures) {
      const target = Math.ceil(p.inches * PRINT_PPI);
      const source = readFileSync(path.resolve(build, p.srcAttr)); // read whole first: a merged picture is rewritten in place
      const meta = await sharp(source).metadata();
      const pipe = sharp(source);
      await (meta.width > target * 1.05 ? pipe.resize({ width: target, kernel: "lanczos3" }) : pipe).png().toFile(path.join(buildImg, p.src));
      p.ppi = Math.round(Math.min(meta.width, target) / p.inches);
    }
    html = html.replaceAll(`src="${imgPrefix}`, 'src="img/');
    // Enlarging: the whole card is scaled from its top-left corner to exactly the sheet's size.
    if (resized) html = html.replace("</head>", `<style>@page { size: ${sheetW}in ${sheetH}in; margin: 0; } ` +
      `html, body { width: ${sheetW}in !important; height: ${sheetH}in !important; overflow: hidden; } ` +
      `.card { transform-origin: 0 0; transform: scale(${scale}); }</style></head>`);
    writeFileSync(built, html);
    await load(page, built);
    const lowRes = report.pictures.filter((p) => p.ppi < MIN_PPI);
    if (report.small.length || report.outside.length || lowRes.length) {
      console.error(f.key, side, "FAILED the print rules:", JSON.stringify({ small: report.small, outside: report.outside, lowRes }, null, 1));
      process.exit(1);
    }
    console.log(`${f.key} ${side}: smallest type ${report.smallest.toFixed(1)} pt; every word inside the safe line; pictures ${report.pictures.map((p) => `${p.src} ${p.ppi} ppi`).join(", ") || "none"}`);

    // Chrome writes the full sheet; every other size is cut from that same file below, so all of them
    // carry identical artwork and their sizes are exact (Chrome rounds a page to whole pixels).
    const master = path.join(f.dir, `${f.name(side)}.pdf`);
    await page.pdf({ path: master, width: `${sheetW}in`, height: `${sheetH}in`, printBackground: true, preferCSSPageSize: true, pageRanges: "1" });
    const bytes = readFileSync(master);
    for (const c of f.cuts) {
      const doc = await PDFDocument.load(bytes);
      const pg = doc.getPage(0);
      const ox = ((sheetW - c.w) / 2) * 72, oy = ((sheetH - c.h) / 2) * 72; // points trimmed off each edge of the full sheet
      pg.setMediaBox(ox, oy, c.w * 72, c.h * 72);
      pg.setCropBox(ox, oy, c.w * 72, c.h * 72);
      pg.setBleedBox(ox, oy, c.w * 72, c.h * 72);
      pg.setTrimBox(BLEED * 72, BLEED * 72, f.trimW * 72, f.trimH * 72); // the cut, 1/8" in from the full sheet's edge
      doc.setTitle(`Shaper Assistant ${f.label} — ${side}`);
      doc.setProducer("marketing/scripts/build-final.mjs");
      const file = path.join(c.dir, `${f.name(side)}${c.suffix}.pdf`);
      writeFileSync(file, await doc.save());
      made.push({ format: f.key, side, size: c.key, file });
      console.log("wrote", path.relative(ROOT, file), `${c.w} x ${c.h} in`);
    }
  }

  // Previews, drawn from the master PDFs by the Mac's own PDF engine.
  const px = (inches) => Math.round(inches * PREVIEW_DPI);
  const fullW = px(sheetW), fullH = px(sheetH), bleedPx = px(BLEED), trimW = px(f.trimW), trimH = px(f.trimH);
  // the safe line sits 1/4" inside the 4 x 6 cut, enlarged with the design and centred like it
  const safeX = px(sheetW / 2 - (DESIGN.trimW / 2 - 0.25) * scale), safeY = px(sheetH / 2 - (DESIGN.trimH / 2 - 0.25) * scale);
  const guides = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fullW}" height="${fullH}">` +
    `<rect x="${bleedPx}" y="${bleedPx}" width="${trimW}" height="${trimH}" fill="none" stroke="#e0218a" stroke-width="3" stroke-dasharray="14 9"/>` +
    `<rect x="${safeX}" y="${safeY}" width="${fullW - 2 * safeX}" height="${fullH - 2 * safeY}" fill="none" stroke="#1d8fe0" stroke-width="3" stroke-dasharray="14 9"/></svg>`,
  );
  for (const side of ["front", "back"]) {
    const full = path.join(f.preview, `${side}-full-sheet.png`);
    execFileSync("swift", [path.join(ROOT, "scripts", "render-pdf.swift"), String(PREVIEW_DPI), path.join(f.dir, `${f.name(side)}.pdf`), full], { stdio: "inherit" });
    await sharp(full).extract({ left: bleedPx, top: bleedPx, width: trimW, height: trimH }).png().toFile(path.join(f.preview, `${side}.png`));
    await sharp(full).extract({ left: bleedPx, top: bleedPx, width: trimW, height: trimH }).grayscale().png().toFile(path.join(f.preview, `${side}-grayscale.png`));
    await sharp(full).composite([{ input: guides }]).png().toFile(path.join(f.preview, `${side}-cut-and-safe-lines.png`));
    made.push({ format: f.key, side, size: "preview", file: path.join(f.preview, `${side}.png`) }, { format: f.key, side, size: "preview", file: path.join(f.preview, `${side}-grayscale.png`) });
  }
}
await browser.close();

// Read the QR code back out of every final file, with the Mac's own barcode reader.
execFileSync("swift", [path.join(ROOT, "scripts", "check-qr.swift"), QR_URL, ...made.map((m) => m.file)], { stdio: "inherit" });
console.log("all done");
