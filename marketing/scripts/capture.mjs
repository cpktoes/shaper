// Captures the live app's own drawings at print resolution for the marketing card.
// Run from the repo root:  node marketing/scripts/capture.mjs
//
// It opens https://www.shaperassistant.com in a hidden browser, builds the card's board through the
// app's own controls, and saves a tight crop of each screen's drawing into marketing/captures/.
// Nothing is redrawn: these are screenshots of the real app at 4x pixel density, so a crop printed
// several inches wide still has well over 300 dots per inch. Only the zoom/print buttons that float
// over a drawing are hidden.
//
// BOARDS picks which boards to shoot (default "dq"):
//   dq          the card's board — Shortboard, diamond tail, one set of wings (3/8" deep), quad fins,
//               Deep Single Concave in the center running into a Spiral Vee in the tail
//   shortboard  the Shortboard preset as it comes
//   fish        the Fish preset as it comes
//
// COLOR_SCHEME=dark draws every screen in the app's dark scheme (Slate, which the app picks for a dark
// system setting when nobody has chosen a scheme); those captures are saved as <board>-slate-*.png.
// FINS_WIDTHS (default "390") lists the phone widths for the FINS close-ups.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";

const SITE = process.env.SITE ?? "https://www.shaperassistant.com";
const SCALE = Number(process.env.SCALE ?? 4);
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "captures");
const BOARDS = (process.env.BOARDS ?? "dq").split(",");
const SCHEME = process.env.COLOR_SCHEME === "dark" ? "dark" : "light";
const FINS_WIDTHS = (process.env.FINS_WIDTHS ?? "390").split(",").map(Number);

async function settle(page, ms = 1500) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(ms);
}

async function dismissBanner(page) {
  const d = page.getByRole("button", { name: "Dismiss" });
  if (await d.count()) await d.first().click().catch(() => {});
}

async function go(page, route) {
  await page.goto(SITE + route, { waitUntil: "networkidle" });
  await dismissBanner(page);
  await settle(page);
}

/** Hide the viewer's floating button bars (zoom, print, rotate…) so the drawing stands alone. */
async function hideViewerButtons(page) {
  await page.evaluate(() => {
    for (const b of document.querySelectorAll("button[aria-label]")) {
      const bar = b.parentElement;
      if (bar && /absolute/.test(bar.className) && /right-0/.test(bar.className)) bar.style.visibility = "hidden";
    }
  });
}
async function showViewerButtons(page) {
  await page.evaluate(() => { for (const b of document.querySelectorAll("button[aria-label]")) b.parentElement.style.visibility = ""; });
}

/** The white viewer card that holds a screen's drawing (under the VIEWER / DATA tabs). */
const card = (page) => page.locator("main div.rounded-lg.border.bg-surf-panel").first();
const drawing = (page) => page.locator("svg.absolute.inset-0").first();

async function shot(page, name, target) {
  await (target ?? drawing(page)).screenshot({ path: path.join(OUT, `${name}.png`), animations: "disabled" });
  console.log("saved", name);
}

async function startPreset(page, preset) {
  await page.goto(SITE + "/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: new RegExp(`^${preset}`) }).first().click();
  await settle(page);
}

/** The card's board, built with the app's own controls. */
async function buildDiamondQuad(page) {
  await startPreset(page, "Shortboard");
  await go(page, "/design/outline");
  await page.getByRole("button", { name: /^diamond$/i }).click();
  await settle(page, 800);
  await page.getByRole("tab", { name: "ADD WINGS" }).click();
  await settle(page, 800);
  await page.getByRole("button", { name: "+ Add a wing" }).click();
  await settle(page, 800);
  const gotIt = page.getByRole("button", { name: "Got it" });
  if (await gotIt.count()) await gotIt.click();
  // The app starts a wing at 3/16" deep; 3/8" reads on a 4" card. Three 1/16" steps.
  const depth = page.getByRole("slider", { name: "Wing 1 depth" });
  await depth.focus();
  for (let i = 0; i < 3; i++) await depth.press("ArrowRight");
  await settle(page, 800);
  console.log("wing depth:", await depth.getAttribute("aria-valuetext"));

  await go(page, "/design/fins");
  await page.getByRole("button", { name: "Quad", exact: true }).click();
  await settle(page, 800);

  await go(page, "/design/bottom");
  await page.getByRole("combobox", { name: "Center Cut" }).click();
  await page.getByRole("option", { name: "Deep Single Concave" }).click();
  await settle(page, 800);
  await page.getByRole("combobox", { name: "Tail Cut" }).click();
  await page.getByRole("option", { name: "Spiral Vee" }).click();
  await settle(page, 1200);
}

/** BOTTOM — bottom view (nose left), cross-section and side view; the section first where the app
 * opens it (the wide point), then 10" from the tail, through the front fins, where a vee shows. */
async function captureBottom(page, slug) {
  await go(page, "/design/bottom");
  await hideViewerButtons(page);
  await shot(page, `${slug}-bottom`, card(page));
  const at = page.getByRole("slider", { name: "Section at" });
  const length = Number(await at.getAttribute("max"));
  await at.fill(String(length - 10));
  await settle(page, 1200);
  console.log("section:", await at.getAttribute("aria-valuetext"));
  await hideViewerButtons(page);
  await shot(page, `${slug}-bottom-tail`, card(page));
}

async function captureBoard(page, slug) {
  // TEMPLATE — outline with drag points and the 12" station marks, nose up, then with the fins on it,
  // then the app's own horizontal view (nose left).
  await go(page, "/design/outline");
  await hideViewerButtons(page);
  await shot(page, `${slug}-template`);
  await showViewerButtons(page);
  const finsBtn = page.getByRole("button", { name: "Show fin placement" });
  if (await finsBtn.count()) { await finsBtn.click(); await settle(page, 800); }
  await hideViewerButtons(page);
  await shot(page, `${slug}-template-fins`);
  await showViewerButtons(page);
  const rotate = page.getByRole("button", { name: "Rotate the board to horizontal" });
  if (await rotate.count()) { await rotate.click(); await settle(page, 1200); }
  await hideViewerButtons(page);
  await shot(page, `${slug}-template-horizontal`);
  await showViewerButtons(page);
  const hidePts = page.getByRole("button", { name: /^Hide drag points/ });
  if (await hidePts.count()) { await hidePts.first().click(); await settle(page, 800); }
  await hideViewerButtons(page);
  await shot(page, `${slug}-template-horizontal-clean`);
  await showViewerButtons(page);
  // put the page back as it was, so the next run starts the same way
  const back = page.getByRole("button", { name: /Rotate the board to vertical|Rotate the board/ });
  if (await back.count()) await back.first().click().catch(() => {});
  const showPts = page.getByRole("button", { name: /^Show drag points/ });
  if (await showPts.count()) await showPts.first().click().catch(() => {});

  // FINS — the tail with every placement callout, and the DATA tab.
  await go(page, "/design/fins");
  await hideViewerButtons(page);
  await shot(page, `${slug}-fins`);
  await shot(page, `${slug}-fins-card`, card(page));
  const fdata = page.getByRole("tab", { name: "DATA" });
  if (await fdata.count()) { await fdata.click(); await settle(page, 800); await shot(page, `${slug}-fins-data`, card(page)); }

  await captureBottom(page, slug);

  // RAILS — nose, center and tail cross-sections with the band marks.
  await go(page, "/design/rails");
  await hideViewerButtons(page);
  await shot(page, `${slug}-rails`, card(page));

  // ROCKER — side profile with thickness and rocker callouts.
  await go(page, "/design/rocker");
  await hideViewerButtons(page);
  await shot(page, `${slug}-rocker`, card(page));

  // VOLUME — the estimate card.
  await go(page, "/design/volume");
  await shot(page, `${slug}-volume`, card(page));

  // 3D — the finished board, plain and with the contour stripes, deck and bottom.
  await go(page, "/design/3d");
  await settle(page, 3000);
  const canvas = page.locator("canvas").first();
  await hideViewerButtons(page);
  await shot(page, `${slug}-3d`, canvas);
  await showViewerButtons(page);
  await page.getByRole("button", { name: "Contour Stripes", exact: true }).click();
  await settle(page, 2000);
  for (const view of ["Bottom", "Deck"]) {
    await showViewerButtons(page);
    await page.getByRole("button", { name: view, exact: true }).click();
    await settle(page, 2500);
    await hideViewerButtons(page);
    await shot(page, `${slug}-3d-stripes-${view.toLowerCase()}`, canvas);
  }
}

/** The phone menu's eight screen tiles, each drawn by the app from the current board. The board is
 * handed over from the desktop page through the app's own saved open board (localStorage
 * `shaper-open-board`), so the phone page shows exactly the board the desktop page built. */
async function captureTiles(browser, slug, openBoard) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 6, colorScheme: SCHEME, isMobile: true, hasTouch: true });
  await ctx.addInitScript((board) => { try { localStorage.setItem("shaper-open-board", board); } catch {} }, openBoard);
  const page = await ctx.newPage();
  await go(page, "/design/outline");
  await page.getByRole("button", { name: "Menu" }).first().click();
  await settle(page, 1200);
  await shot(page, `${slug}-tiles-sheet`, page.locator("[role=menu]").first());
  await ctx.close();
}

/** ROCKER's top view: the picked blank seen from above with the board's outline in it. Below the
 * 820-dot line the app gives it its own TOP tab, drawn larger than the desktop's corner plate. */
async function captureTopView(browser, slug, openBoard) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 1000 }, deviceScaleFactor: 6, colorScheme: SCHEME });
  await ctx.addInitScript((board) => { try { localStorage.setItem("shaper-open-board", board); } catch {} }, openBoard);
  const page = await ctx.newPage();
  await go(page, "/design/rocker");
  await page.getByRole("tab", { name: /^TOP/ }).first().click();
  await settle(page, 1500);
  await hideViewerButtons(page);
  const svgs = page.locator("main svg");
  let best = null, bestArea = 0;
  for (let i = 0; i < await svgs.count(); i++) {
    const b = await svgs.nth(i).boundingBox();
    if (b && b.width * b.height > bestArea) { bestArea = b.width * b.height; best = svgs.nth(i); }
  }
  await shot(page, `${slug}-topview`, best);
  await ctx.close();
}

/** FINS at phone width: the same callouts drawn round a smaller board, so the numbers sit closer to it. */
async function captureFinsNarrow(browser, slug, openBoard, width = 390) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 8, colorScheme: SCHEME, isMobile: width < 600, hasTouch: width < 600 });
  await ctx.addInitScript((board) => { try { localStorage.setItem("shaper-open-board", board); } catch {} }, openBoard);
  const page = await ctx.newPage();
  await go(page, "/design/fins");
  await hideViewerButtons(page);
  const svgs = page.locator("main svg");
  let best = null, bestArea = 0;
  for (let i = 0; i < await svgs.count(); i++) {
    const b = await svgs.nth(i).boundingBox();
    if (b && b.width * b.height > bestArea) { bestArea = b.width * b.height; best = svgs.nth(i); }
  }
  await shot(page, `${slug}-fins-${width}`, best);
  await ctx.close();
}

/** TEMPLATE's Print Template window, Full Sized Template picked, with the tiled pages. */
async function capturePrintDialog(page, slug) {
  await go(page, "/design/outline");
  await page.getByRole("button", { name: "Print Template" }).first().click();
  await settle(page, 2500);
  const full = page.getByRole("button", { name: /^Full Sized Template\b/ }).first();
  if (await full.count()) { await full.click(); await settle(page, 2000); }
  await shot(page, `${slug}-print-dialog-full`, page.locator("[role=dialog]").first());
}

const builders = {
  dq: buildDiamondQuad,
  shortboard: (page) => startPreset(page, "Shortboard"),
  fish: (page) => startPreset(page, "Fish"),
};

const browser = await chromium.launch();
for (const board of BOARDS) {
  const build = builders[board];
  if (!build) throw new Error(`unknown board "${board}"`);
  const slug = SCHEME === "dark" ? `${board}-slate` : board;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: SCALE, colorScheme: SCHEME });
  const page = await ctx.newPage();
  await build(page);
  if (process.env.ONLY === "bottom") { await captureBottom(page, slug); await ctx.close(); continue; }
  if (process.env.ONLY === "fins") {
    const ob = await page.evaluate(() => localStorage.getItem("shaper-open-board"));
    await ctx.close();
    for (const w of FINS_WIDTHS) await captureFinsNarrow(browser, slug, ob, w);
    continue;
  }
  if (process.env.ONLY === "topview") {
    const ob = await page.evaluate(() => localStorage.getItem("shaper-open-board"));
    await ctx.close(); await captureTopView(browser, slug, ob); continue;
  }
  if (process.env.ONLY !== "tiles") {
    await captureBoard(page, slug);
    await capturePrintDialog(page, slug);
  }
  const openBoard = await page.evaluate(() => localStorage.getItem("shaper-open-board"));
  await ctx.close();
  await captureTiles(browser, slug, openBoard);
  await captureTopView(browser, slug, openBoard);
  for (const w of FINS_WIDTHS) await captureFinsNarrow(browser, slug, openBoard, w);
}
await browser.close();
