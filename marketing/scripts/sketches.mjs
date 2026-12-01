// Builds the rough card sketches: crops the app captures, fills the logo and QR code into
// each sketch page, and renders every page to a PNG (with the trim and safe lines drawn).
//   node marketing/scripts/sketches.mjs
import sharp from "sharp";
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const CAP = path.join(ROOT, "captures");
const SK = path.join(ROOT, "sketches");
const IMG = path.join(SK, "img");
const BUILD = path.join(SK, "build");
const PNG = path.join(SK, "png");
for (const d of [IMG, BUILD, PNG]) mkdirSync(d, { recursive: true });

/** Crop a capture by fractions of its size, then trim the white around what's left. */
async function crop(src, out, box = [0, 0, 1, 1], { trim = true, pad = 0 } = {}) {
  const img = sharp(path.join(CAP, src));
  const { width, height } = await img.metadata();
  const [x0, y0, x1, y1] = box;
  let s = img.extract({ left: Math.round(x0 * width), top: Math.round(y0 * height), width: Math.round((x1 - x0) * width), height: Math.round((y1 - y0) * height) });
  let buf = await s.png().toBuffer();
  if (trim) buf = await sharp(buf).trim({ background: "#ffffff", threshold: 12 }).png().toBuffer();
  if (pad) buf = await sharp(buf).extend({ top: pad, bottom: pad, left: pad, right: pad, background: "#ffffff" }).png().toBuffer();
  await sharp(buf).toFile(path.join(IMG, out));
  const m = await sharp(buf).metadata();
  return [m.width, m.height];
}

const crops = {
  "sb-template.png": ["shortboard-template-fins.png"],
  "sb-template-plain.png": ["shortboard-template.png"],
  // the board alone (with its fins and drag points), and the board with its right-hand station callouts
  "sb-board.png": ["shortboard-template-fins.png", [0.415, 0.0, 0.632, 1]],
  "sb-board-right.png": ["shortboard-template-fins.png", [0.415, 0.0, 0.775, 1]],
  "sb-board-plain.png": ["shortboard-template.png", [0.415, 0.0, 0.632, 1]],
  "fish-board.png": ["fish-template-fins.png", [0.40, 0.0, 0.65, 1]],
  "sb-fins.png": ["shortboard-fins.png"],
  "sb-fins-card.png": ["shortboard-fins-card.png", [0.008, 0.008, 0.992, 0.992]],
  "fish-template.png": ["fish-template-fins.png"],
  "fish-fins.png": ["fish-fins.png"],
  "sb-rails.png": ["shortboard-rails.png", [0.008, 0.008, 0.992, 0.992]],
  "sb-rail-center.png": ["shortboard-rails.png", [0.008, 0.3, 0.992, 0.66]],
  "sb-rail-nose.png": ["shortboard-rails.png", [0.008, 0.02, 0.992, 0.29]],
  "sb-rail-legend.png": ["shortboard-rails.png", [0.008, 0.935, 0.992, 0.99]],
  "sb-rocker.png": ["shortboard-rocker.png", [0.008, 0.36, 0.992, 0.76]],
  "sb-bottom-view.png": ["shortboard-bottom.png", [0.12, 0.1, 0.96, 0.375]],
  "fish-bottom-view.png": ["fish-bottom.png", [0.12, 0.1, 0.96, 0.375]],
  "sb-sidebar.png": ["shortboard-template-sidebar.png", [0, 0, 1, 0.58]],
  "print-card.png": ["shortboard-print-dialog-full.png", [0.02, 0.212, 0.98, 0.305], { trim: false }],
  "print-pages.png": ["shortboard-print-dialog-full.png", [0.38, 0.49, 0.62, 0.86]],
  "print-caption.png": ["shortboard-print-dialog-full.png", [0.02, 0.865, 0.6, 0.905]],
  // the card's board (BOARDS=dq in capture.mjs): diamond tail, one set of wings, quad, single concave to spiral vee
  "dq-template-h.png": ["dq-template-horizontal.png", [0, 0.2, 1, 0.75]],
  "dq-template-h-clean.png": ["dq-template-horizontal-clean.png", [0, 0.2, 1, 0.75]],
  "dq-template-h-low.png": ["dq-template-horizontal-clean.png", [0, 0.315, 1, 0.75]],
  "dq-board-h.png": ["dq-template-horizontal-clean.png", [0.09, 0.315, 0.91, 0.58]],
  "dq-template.png": ["dq-template-fins.png"],
  "dq-bottom-view.png": ["dq-bottom.png", [0.01, 0.07, 0.99, 0.372]],
  "dq-bottom-labeled.png": ["dq-bottom.png", [0.01, 0.06, 0.99, 0.372]],
  "dq-bottom-board.png": ["dq-bottom.png", [0.04, 0.072, 0.96, 0.342]],
  "dq-bottom-section.png": ["dq-bottom.png", [0.01, 0.40, 0.99, 0.745]],
  "dq-fins.png": ["dq-fins.png"],
  // FINS as the app draws it on a 430-wide phone: the same numbers, tight round a smaller tail
  "dq-fins-phone.png": ["dq-fins-430.png"],
  // and on a 390-wide phone: heavier lines and bigger numbers for the size of the tail (the left number clips)
  "dq-fins-phone390.png": ["dq-fins-390.png"],
  "dq-vee-curve.png": ["dq-bottom-tail.png", [0.12, 0.645, 0.88, 0.745]],
  "dq-vee-section.png": ["dq-bottom-tail.png", [0.01, 0.405, 0.99, 0.75]],
  "dq-rail-center.png": ["dq-rails.png", [0.008, 0.3, 0.992, 0.66]],
  "dq-rocker.png": ["dq-rocker.png", [0.008, 0.36, 0.992, 0.76]],
  "dq-3d-bottom.png": ["dq-3d-stripes-bottom.png", [0.36, 0.3, 0.64, 1], { trim: false }],
  "sb-3d.png": ["shortboard-3d-stripes-deck.png", [0.36, 0.3, 0.64, 1], { trim: false }],
  "sb-3d-plain.png": ["shortboard-3d.png", [0.36, 0.3, 0.64, 1], { trim: false }],
};
for (const [out, [src, box, opts]] of Object.entries(crops)) {
  if (!existsSync(path.join(CAP, src))) { console.log("skip", out, "(no capture)"); continue; }
  const [w, h] = await crop(src, out, box, opts);
  console.log("crop", out, `${w}x${h}`);
}

// "Template in a blank, with its bottom contours": two of the app's own drawings stacked — ROCKER's top
// view (the blank with the outline in it) and BOTTOM's view (the outline with the contours shaded).
// They are lined up by the board itself: the nose tip and tail tip (the darkest ink, the outline) of
// each are found, the BOTTOM drawing is scaled so the two lengths match, and it is laid on with a
// multiply blend so its white falls away and the blank shows round it.
async function inkTips(file, thr = 90) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let nose = null, tail = null;
  for (let x = 0; x < info.width && !nose; x++)
    for (let y = 0; y < info.height; y++) { const i = (y * info.width + x) * 3; if (data[i] < thr && data[i + 1] < thr && data[i + 2] < thr) { nose = [x, y]; break; } }
  for (let x = info.width - 1; x >= 0 && !tail; x--)
    for (let y = 0; y < info.height; y++) { const i = (y * info.width + x) * 3; if (data[i] < thr && data[i + 1] < thr && data[i + 2] < thr) { tail = [x, y]; break; } }
  return { nose, tail, width: info.width, height: info.height };
}
if (existsSync(path.join(CAP, "dq-topview.png")) && existsSync(path.join(IMG, "dq-bottom-board.png"))) {
  await crop("dq-topview.png", "dq-blank.png", [0, 0.30, 1, 0.70]);
  const top = await inkTips(path.join(IMG, "dq-blank.png"));
  const bot = await inkTips(path.join(IMG, "dq-bottom-board.png"));
  const k = (top.tail[0] - top.nose[0]) / (bot.tail[0] - bot.nose[0]);
  const w = Math.round(bot.width * k), h = Math.round(bot.height * k);
  const left = Math.round(top.nose[0] - bot.nose[0] * k), topY = Math.round(top.nose[1] - bot.nose[1] * k);
  const scaled = await sharp(path.join(IMG, "dq-bottom-board.png")).resize(w, h).png().toBuffer();
  // keep only the part that lands on the blank drawing
  const l0 = Math.max(0, -left), t0 = Math.max(0, -topY);
  const cw = Math.min(w - l0, top.width - Math.max(0, left)), ch = Math.min(h - t0, top.height - Math.max(0, topY));
  const piece = await sharp(scaled).extract({ left: l0, top: t0, width: cw, height: ch }).removeAlpha().raw().toBuffer();
  // Only inside the board (where ROCKER's drawing shows the board's mint fill), darken the blank drawing
  // by how much darker than its plain mint fill the BOTTOM drawing is there: the shading, the contour
  // lines and the fins come across, the mint stays the app's own mint, and nothing lands on the blank.
  const base = await sharp(path.join(IMG, "dq-blank.png")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(base.data);
  const MINT = [217, 242, 237];
  // CONTOUR_STRENGTH darkens the shading the BOTTOM drawing brings across: 1 is the app's own shading;
  // above 1 each shade is deepened (the ratio to plain mint is raised to that power), so the lightest
  // shading moves least and the deepest most. The contours' shapes stay the app's.
  // 1.4 is the founder's pick (2026-11-28, "a little darker"), chosen over 1.8 in sketch round 19.
  const CONTOUR_STRENGTH = Number(process.env.CONTOUR_STRENGTH ?? 1.4);
  const plain = Buffer.from(base.data); // the same overlay at strength 1, for choosing which ink to thicken
  const ox = Math.max(0, left), oy = Math.max(0, topY);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const bi = ((y + oy) * base.info.width + (x + ox)) * 3, pi = (y * cw + x) * 3;
    const r = base.data[bi], g = base.data[bi + 1], b = base.data[bi + 2];
    if (Math.abs(r - MINT[0]) + Math.abs(g - MINT[1]) + Math.abs(b - MINT[2]) > 18) continue;
    for (let c = 0; c < 3; c++) {
      const f = Math.min(1, piece[pi + c] / MINT[c]);
      out[bi + c] = Math.round(base.data[bi + c] * f ** CONTOUR_STRENGTH);
      plain[bi + c] = Math.round(base.data[bi + c] * f);
    }
  }
  await sharp(out, { raw: base.info }).png().toFile(path.join(IMG, "dq-blank-contours.png"));
  // The card's main drawing reads a touch heavier than the bubbles: only the darkest ink (the board's
  // outline, the fins and the concave's edge lines) is grown by INK_GROW pixels each way; the grey blank,
  // the station lines and the shading are left as drawn. At the card's size, 9 px of outline is about
  // 0.5 pt; grown by 3 px each way it is about 0.85 pt.
  const INK_GROW = 3, INK = [31, 42, 59];
  const { width: w0, height: h0 } = base.info;
  const dark = new Uint8Array(w0 * h0);
  for (let i = 0; i < w0 * h0; i++) dark[i] = plain[i * 3] < 100 && plain[i * 3 + 1] < 100 && plain[i * 3 + 2] < 100 ? 1 : 0;
  const horiz = new Uint8Array(w0 * h0);
  for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) {
    let m = 0; for (let k = -INK_GROW; k <= INK_GROW && !m; k++) { const xx = x + k; if (xx >= 0 && xx < w0 && dark[y * w0 + xx]) m = 1; }
    horiz[y * w0 + x] = m;
  }
  const bold = Buffer.from(out);
  for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) {
    let m = 0; for (let k = -INK_GROW; k <= INK_GROW && !m; k++) { const yy = y + k; if (yy >= 0 && yy < h0 && horiz[yy * w0 + x]) m = 1; }
    if (m && !dark[y * w0 + x]) { const i = (y * w0 + x) * 3; bold[i] = INK[0]; bold[i + 1] = INK[1]; bold[i + 2] = INK[2]; }
  }
  await sharp(bold, { raw: base.info }).png().toFile(path.join(IMG, "dq-blank-contours-bold.png"));
  console.log("blank + contours: strength", CONTOUR_STRENGTH, "scale", k.toFixed(4), "tips", JSON.stringify(top), JSON.stringify(bot));
}

// The FIN PLACEMENT bubble's drawing, a touch bolder: the same capture with every dark line and number
// thickened by a few pixels (in sharp, dilate is the one that grows the dark lines here). Nothing moves.
if (existsSync(path.join(IMG, "dq-fins-phone390.png"))) {
  await sharp(path.join(IMG, "dq-fins-phone390.png")).dilate(2).png().toFile(path.join(IMG, "dq-fins-phone390-bold.png"));
  console.log("fins bold made");
}

// See-through copies of the two big drawings: the white round them (everything white that touches the
// picture's edge) becomes transparent, so a coloured band behind shows through without tinting the
// drawing itself — unlike the multiply blend, which darkens the whole drawing by the band's colour.
async function clearOutside(src, out) {
  const { data, info } = await sharp(path.join(IMG, src)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const white = (i) => data[i * 3] >= 245 && data[i * 3 + 1] >= 245 && data[i * 3 + 2] >= 245;
  const outside = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop();
    if (outside[i] || !white(i)) continue;
    outside[i] = 1;
    const x = i % w, y = (i - x) / w;
    if (x > 0) stack.push(i - 1); if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w); if (y < h - 1) stack.push(i + w);
  }
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = data[i * 3]; rgba[i * 4 + 1] = data[i * 3 + 1]; rgba[i * 4 + 2] = data[i * 3 + 2];
    rgba[i * 4 + 3] = outside[i] ? 0 : 255;
  }
  await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toFile(path.join(IMG, out));
  console.log("clear", out);
}
if (existsSync(path.join(IMG, "dq-blank-contours-bold.png"))) await clearOutside("dq-blank-contours-bold.png", "dq-blank-contours-bold-clear.png");
if (existsSync(path.join(IMG, "dq-rocker.png"))) await clearOutside("dq-rocker.png", "dq-rocker-clear.png");

// The phone menu's eight tiles: just each tile's picture (its words are set in type on the card).
const TILE_COLS = [[0.040, 0.245], [0.282, 0.483], [0.521, 0.723], [0.762, 0.961]];
const TILE_ROWS_PX = [[178, 382], [884, 1160]];
const tiles = ["template", "rocker", "bottom", "rails", "volume", "fins", "summary", "3d"];
for (const [sheet, prefix] of [["tiles-sheet.png", "tile-"], ["dq-tiles-sheet.png", "dq-tile-"]]) {
  if (!existsSync(path.join(CAP, sheet))) continue;
  const meta = await sharp(path.join(CAP, sheet)).metadata();
  for (let i = 0; i < tiles.length; i++) {
    const [c0, c1] = TILE_COLS[i % 4];
    const [r0, r1] = TILE_ROWS_PX[Math.floor(i / 4)];
    const left = Math.round(c0 * meta.width) + 14, right = Math.round(c1 * meta.width) - 14;
    let buf = await sharp(path.join(CAP, sheet)).extract({ left, top: r0, width: right - left, height: r1 - r0 }).png().toBuffer();
    buf = await sharp(buf).trim({ background: "#ffffff", threshold: 12 }).png().toBuffer();
    await sharp(buf).toFile(path.join(IMG, `${prefix}${tiles[i]}.png`));
  }
  console.log("tiles cropped", sheet);
}

// Logo and QR code, inlined into each page.
// IMAGES_ONLY=1 stops here: the pictures are rebuilt, the past sketch rounds are left as they were drawn.
if (process.env.IMAGES_ONLY) { console.log("pictures rebuilt; sketch rounds left as they were"); process.exit(0); }

const wordmark = readFileSync(path.join(ROOT, "..", "brand", "wordmark.svg"), "utf8").replace(/<\?xml[^>]*>/, "");
const qr = readFileSync(path.join(ROOT, "qr", "qr.svg"), "utf8");
const qrSmall = readFileSync(path.join(ROOT, "qr", "qr-small.svg"), "utf8");

const pages = readdirSync(path.join(SK, "src")).filter((f) => f.endsWith(".html")).sort();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 408, height: 600 }, deviceScaleFactor: 200 / 96 });
for (const f of pages) {
  const html = readFileSync(path.join(SK, "src", f), "utf8")
    .replaceAll("{{WORDMARK}}", wordmark)
    .replaceAll("{{QR_SMALL}}", qrSmall)
    .replaceAll("{{QR}}", qr)
    .replaceAll('href="card.css"', 'href="../src/card.css"')
    .replaceAll('src="img/', 'src="../img/');
  const built = path.join(BUILD, f);
  writeFileSync(built, html.replace("<body", '<body class="guides"'));
  await page.goto(pathToFileURL(built).href);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  // a sketch must not use type under 9 pt: list any text node set smaller
  const small = await page.evaluate(() => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (!n.textContent.trim()) continue;
      const pt = parseFloat(getComputedStyle(n.parentElement).fontSize) * 0.75;
      if (pt < 8.99) out.push(`${pt.toFixed(1)}pt "${n.textContent.trim().slice(0, 30)}"`);
    }
    return out;
  });
  if (small.length) console.log("  SMALL TEXT in", f, small);
  // every word set on the card must sit inside the safe line, 1/4" inside the cut (3/8" from the sheet edge)
  const outside = await page.evaluate(() => {
    const IN = 96, lo = 0.375 * IN, hiX = 3.875 * IN, hiY = 5.875 * IN, out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (!n.textContent.trim()) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) {
        if (b.left < lo - 0.5 || b.top < lo - 0.5 || b.right > hiX + 0.5 || b.bottom > hiY + 0.5) {
          out.push(`"${n.textContent.trim().slice(0, 24)}" (${(b.left / IN).toFixed(2)}, ${(b.top / IN).toFixed(2)})-(${(b.right / IN).toFixed(2)}, ${(b.bottom / IN).toFixed(2)}) in`);
          break;
        }
      }
    }
    return out;
  });
  if (outside.length) console.log("  OUTSIDE SAFE LINE in", f, outside);
  await page.screenshot({ path: path.join(PNG, f.replace(".html", ".png")) });
  console.log("rendered", f);
}

// Overview sheets to choose from: every sketch in colour, and the same in grayscale underneath.
const NAMES = {
  "front-1": "1 · Diagonal", "front-2": "2 · Magazine collage", "front-3": "3 · Rocker curve",
  "front-4": "4 · Callouts", "front-5": "5 · Speed stripes",
  "back-1": "A · Order of operations", "back-2": "B · Rail bands + fin marks", "back-3": "C · Pre-cut checklist",
  "r2-front-4a": "4A · Bottom view", "r2-front-4b": "4B · Template view", "r2-front-4c": "4C · Thrown sheet",
  "r2-back-c1": "C1 · Checklist", "r2-back-c2": "C2 · Numbered checklist",
  "r4-front-c": "Front C, revised", "r4-back-c2": "Back C2",
  "r5-front-c": "Front C", "r5-back-c2": "Back C2",
  "r6-back": "Back", "r6-front": "Front (unchanged)",
  "r7-front": "Front", "r7-back": "Back",
  "r8-front": "Front", "r8-back": "Back",
  "r3-front-a": "A · Outline in the blank", "r3-front-b": "B · Blank with contours", "r3-front-c": "C · Big diagonal", "r3-back-c2": "C2 · Green top bar",
};
for (const [set, title] of [["front", "Front sketches"], ["back", "Back sketches"], ["r2", "Round 2: Front 4 and Back C, diamond quad board"], ["r3", "Round 3: editorial fronts and Back C2"], ["r4", "Round 4: Front C revised, with Back C2"], ["r5", "Round 5: Front C and Back C2"], ["r6", "Round 6: the back, original checklist wording"], ["r7", "Round 7"], ["r8", "Round 8"]]) {
  const files = pages.filter((f) => f.startsWith(set)).map((f) => f.replace(".html", ""));
  const cell = (f, gray) => `<figure><img src="../png/${f}.png" style="${gray ? "filter:grayscale(1)" : ""}"><figcaption>${gray ? "grayscale" : NAMES[f]}</figcaption></figure>`;
  const html = `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Inter; src: url("../../fonts/inter-latin-var.woff2"); font-weight: 100 900; }
    body { margin: 0; padding: 28px; font-family: Inter; background: #dfdcd3; color: #1f2a3b; width: max-content; }
    h1 { font-size: 26px; margin: 0 0 6px; letter-spacing: -0.01em; } p { margin: 0 0 18px; color: #566171; font-size: 14px; }
    .row { display: flex; gap: 22px; margin-bottom: 18px; } figure { margin: 0; }
    figure img { width: 340px; display: block; box-shadow: 0 2px 10px rgba(0,0,0,.18); }
    .gray figure img { width: 170px; } figcaption { font-size: 16px; font-weight: 700; margin-top: 8px; }
    .gray figcaption { font-size: 12px; font-weight: 500; color: #566171; }
    .gray { gap: 192px; }
  </style><h1>${title}</h1><p>Red dashes = where the card is cut (4" x 6"). Blue dashes = the safe line, 1/4" inside; all words stay inside it. Neither line prints.</p>
  <div class="row">${files.map((f) => cell(f, false)).join("")}</div>
  <div class="row gray">${files.map((f) => cell(f, true)).join("")}</div>`;
  const out = path.join(BUILD, `overview-${set}s.html`);
  writeFileSync(out, html);
  const p2 = await browser.newPage({ deviceScaleFactor: 2 });
  await p2.goto(pathToFileURL(out).href);
  await p2.evaluate(() => document.fonts.ready);
  await p2.waitForTimeout(200);
  await p2.screenshot({ path: path.join(SK, set.startsWith("r") ? `round${set.slice(1)}-overview.png` : `${set}s-overview.png`), fullPage: true });
  await p2.close();
  console.log("overview", set);
}
await browser.close();
