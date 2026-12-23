import { readFileSync } from "node:fs";
import { expect, test, type Download, type Locator, type Page, type Request } from "@playwright/test";
import { BOARD_LOCK_COPY } from "../components/design/board-lock-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { presetDesignFields } from "../lib/blanks/preset-blanks";
import { buildOutline } from "../lib/geometry/outline";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import {
  computeLongSheetLayout,
  LONG_SHEET_LOCKED_CAPTION,
  LONG_SHEET_PREVIEW_NAME,
  LONG_SHEET_WIDTH_MM,
  longSheetCaption,
  longSheetPreviewCaption,
} from "../lib/geometry/template";
import { inchesToMm, mmToInches } from "../lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "../lib/geometry/volume";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { boardFileStem } from "../lib/models/board-file";
import type { DesignSnapshotFields } from "../lib/models/design-snapshot";
import { OPEN_BOARD_STORAGE_KEY, openBoardCopyJson } from "../lib/models/open-board";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { setMetricUnits } from "./helpers/guide";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { becomeNewVisitor } from "./helpers/pro-files";
import { freshPracticeRack } from "./helpers/practice-rack";

/**
 * The One Long Sheet in the Print Template window (Phase 20, R1, R4; D-10, D-12, D-14, D-15, D-23): a fourth card, last,
 * `Full Sized Template - One Long Sheet`. A premium shaper picks it, the paper-size buttons go away, the preview is one
 * tall page at the sheet's own proportions, and Download PDF saves `{board name}-long-sheet.pdf` inside the tap; the
 * window closes. A free or signed-out shaper sees the card greyed with its one premium line, cannot pick it, and the page
 * never asks for the sheet's builder.
 *
 * Premium is played with the dev-only brand stand-in (`brandStandIn`: `wide` is premium, `unreadable` is premium whose
 * brand failed to load, no cookie is free). Every word comes from `lib/geometry/template.ts`, every file name from
 * `boardFileStem`, every size from `computeLongSheetLayout` and `mmToInches`, so nothing here is typed twice. The saved
 * PDF is read back from disk on all three projects — the iPhone project is WebKit, where a save that waited after the
 * tap would be blocked. Every case runs signed out.
 */

/** How long the builder's code may take to arrive on the suite's development server, which compiles it on first ask. */
const ARRIVE_MS = 60_000;

const DIAGRAM_MAX_CELL_WIDTH_PX = 56;
const DIAGRAM_MIN_CELL_WIDTH_PX = 14;
const DIAGRAM_MAX_HEIGHT_PX = 280;

async function dismissStrips(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
}

/** A preset as its card opens it, named, at its own length or another, kept in this browser as an earlier visit left
 * it. Answers the board's fields, so the test works out the sheet's size from the very outline the page draws. */
async function keepBoard(page: Page, presetName: string, boardName: string, lengthMm?: number): Promise<DesignSnapshotFields> {
  const preset = BOARD_PRESETS.find((p) => p.name === presetName);
  if (!preset) throw new Error(`no ${presetName} preset`);
  const base = presetDesignFields(preset);
  const fields: DesignSnapshotFields = {
    ...base,
    outline: lengthMm === undefined ? base.outline : { ...base.outline, length: lengthMm as typeof base.outline.length },
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName,
    finSystem: "fcs2",
  };
  const raw = openBoardCopyJson(fields, { modelId: null, ownerId: null, locked: false, dirty: true });
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [OPEN_BOARD_STORAGE_KEY, raw] as const);
  return fields;
}

/** The preview cell's size, worked out as the window works it out: as wide as the widest preview cell unless that
 * would pass the height budget, never narrower than the narrowest. */
function expectedCell(fields: DesignSnapshotFields) {
  const layout = computeLongSheetLayout(buildOutline(fields.outline));
  const aspect = layout.heightMm / layout.widthMm;
  const width = Math.max(DIAGRAM_MIN_CELL_WIDTH_PX, Math.min(DIAGRAM_MAX_CELL_WIDTH_PX, DIAGRAM_MAX_HEIGHT_PX / aspect));
  return { width, height: width * aspect, layout };
}

/** A request for the long sheet's builder: what a free page must never make. */
const isBuilderRequest = (url: string) => /build-long-sheet-pdf/.test(url);

function watchRequests(page: Page): string[] {
  const urls: string[] = [];
  page.context().on("request", (request: Request) => urls.push(request.url()));
  return urls;
}

const dialogOf = (page: Page) => page.getByRole("dialog", { name: "Print Template" });
const cardsOf = (page: Page) => dialogOf(page).getByRole("group", { name: "What to print" });
const longSheetCard = (page: Page) => dialogOf(page).locator('[data-export-card="long-sheet"]');
const previewOf = (page: Page) => dialogOf(page).locator("[data-long-sheet-preview]");
const downloadButton = (page: Page) => dialogOf(page).getByRole("button", { name: /^(Download PDF|Preparing…)$/ });

/** The window's opening line: the three printouts open the print window, so it says how to keep a file from there;
 * the One Long Sheet saves a file itself, so with it picked the line is the first sentence alone (the founder,
 * 2026-12-09). */
const PRINT_INTRO = "Choose what to print. To keep a file, pick Save as PDF in the print window.";
const LONG_SHEET_INTRO = "Choose what to print.";
const introOf = (page: Page, text: string) => dialogOf(page).getByText(text, { exact: true });

/** Waits until React owns the element, so a tap right after the page loads never lands on server HTML. */
async function waitForReactOwned(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), { timeout: 30_000 })
    .toBe(true);
}

/** Opens TEMPLATE's Print Template window and answers when it opened (the clock for the builder's arrival). */
async function openPrintTemplate(page: Page): Promise<number> {
  const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
  await expect(trigger).toBeVisible({ timeout: 30_000 });
  await waitForReactOwned(trigger);
  await trigger.click();
  await expect(dialogOf(page)).toBeVisible();
  return Date.now();
}

/** Picks the fourth card and waits for Download PDF to go live, answering how long after the window opened it did. */
async function pickLongSheet(page: Page, openedAt: number): Promise<number> {
  const card = longSheetCard(page);
  await card.click();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await expect(downloadButton(page)).toHaveText("Download PDF", { timeout: ARRIVE_MS });
  await expect(downloadButton(page)).toBeEnabled();
  return Date.now() - openedAt;
}

/** The saved PDF's page box, in points. */
function mediaBox(pdf: string): { width: number; height: number } {
  const match = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
  if (!match) throw new Error("the PDF has no page box");
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** Taps Download PDF, reads the saved file back and checks it is the one long page; the window has closed. */
async function saveLongSheet(page: Page, boardName: string) {
  const [download] = (await Promise.all([page.waitForEvent("download"), downloadButton(page).click()])) as [Download, void];
  const fileName = `${boardFileStem(boardName)}-long-sheet.pdf`;
  expect(download.suggestedFilename()).toBe(fileName);
  const path = await download.path();
  if (!path) throw new Error("the download has no file");
  const pdf = readFileSync(path).toString("latin1");
  expect(pdf.startsWith("%PDF-")).toBe(true);
  expect(pdf).toContain("/Count 1");
  const box = mediaBox(pdf);
  expect(Math.abs(box.width - mmToInches(LONG_SHEET_WIDTH_MM) * 72)).toBeLessThan(0.05);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  return { fileName, box, pdf };
}

/** The Shaper Assistant mark's credit line, as jsPDF writes it into the saved file (quick 261209-keo). */
const MARK_LINE_IN_PDF = "(Designed and printed with www.ShaperAssistant.com) Tj";

test.beforeEach(async ({ page }) => {
  test.setTimeout(180_000);
  await dismissStrips(page);
  // Since Phase 26 the server makes the sheet and counts it: every test is its own visitor, so one test's files never
  // count against another's 25 an hour.
  await becomeNewVisitor(page);
});

test.describe("the One Long Sheet in the Print Template window", () => {
  test("free: the fourth card is greyed with the premium line, cannot be picked, and the page never asks for the builder", async ({
    page,
  }) => {
    const urls = watchRequests(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");
    await openPrintTemplate(page);

    await expect(cardsOf(page).getByRole("button")).toHaveCount(4);
    const card = longSheetCard(page);
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute("aria-disabled", "true");
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await expect(card).not.toHaveAttribute("disabled");
    await expect(card).toContainText(LONG_SHEET_LOCKED_CAPTION);
    await expect(card).toContainText("Full Sized Template - One Long Sheet");
    // It is the last card, and Full Sized Template is still the picked one.
    await expect(cardsOf(page).getByRole("button").last()).toHaveAttribute("data-export-card", "long-sheet");
    await expect(cardsOf(page).getByRole("button", { name: /^Full Sized Template(?! - )/ })).toHaveAttribute("aria-pressed", "true");
    await expect(dialogOf(page).getByRole("group", { name: "Paper size" })).toBeVisible();
    await expect(dialogOf(page).getByRole("button", { name: "Print", exact: true })).toBeVisible();
    await expect(previewOf(page)).toHaveCount(0);
    await expect(introOf(page, PRINT_INTRO)).toBeVisible();
    // A moment more for anything late, then: the builder was never asked for.
    await page.waitForTimeout(2_000);
    expect(urls.filter(isBuilderRequest)).toEqual([]);
  });

  test("premium: pick the card, see one tall page, and Download PDF saves the long sheet", async ({ page }, info) => {
    await brandStandIn(page, "wide");
    const urls = watchRequests(page);
    const fields = await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");
    const openedAt = await openPrintTemplate(page);

    const card = longSheetCard(page);
    await expect(card).not.toHaveAttribute("aria-disabled");
    await expect(card).toContainText(longSheetCaption("imperial"));
    // Full Sized Template is picked: the line says how to keep a file from the print window.
    await expect(introOf(page, PRINT_INTRO)).toBeVisible();
    const liveMs = await pickLongSheet(page, openedAt);
    // The long sheet is picked: it saves a file itself, so the line is the first sentence alone.
    await expect(introOf(page, LONG_SHEET_INTRO)).toBeVisible();
    await expect(introOf(page, PRINT_INTRO)).toHaveCount(0);
    console.log(`[long-sheet] ${info.project.name}: dialog open → Download PDF live in ${liveMs} ms`);

    // Four cards, one long sheet, and no chooser of paper, roll or page width (D-09).
    await expect(cardsOf(page).getByRole("button")).toHaveCount(4);
    await expect(dialogOf(page).locator('[data-export-card="long-sheet"]')).toHaveCount(1);
    await expect(dialogOf(page).getByRole("group", { name: "Paper size" })).toHaveCount(0);
    await expect(dialogOf(page).locator('[role="group"], [role="radiogroup"]')).toHaveCount(1);
    await expect(dialogOf(page).getByRole("button", { name: "Print", exact: true })).toHaveCount(0);

    // The preview: one tall page at the sheet's proportions, named and captioned.
    const preview = previewOf(page);
    await expect(preview).toHaveAttribute("role", "img");
    await expect(preview).toHaveAccessibleName(LONG_SHEET_PREVIEW_NAME);
    const box = await preview.boundingBox();
    const cell = expectedCell(fields);
    expect(Math.abs((box?.width ?? 0) - cell.width)).toBeLessThanOrEqual(1);
    expect(Math.abs((box?.height ?? 0) - cell.height)).toBeLessThanOrEqual(1);
    await expect(dialogOf(page).getByText(longSheetPreviewCaption("imperial"), { exact: true })).toBeVisible();

    const { box: page1, pdf } = await saveLongSheet(page, "Shortboard");
    expect(Math.abs(page1.height - mmToInches(cell.layout.heightMm) * 72)).toBeLessThan(0.05);
    // The Shaper Assistant mark (quick 261209-keo): the credit line, and the shaper's logo in our wordmark's place.
    expect(pdf).toContain(MARK_LINE_IN_PDF);
    expect(pdf).toMatch(/\/Subtype\s*\/Image/);
    // The page did ask for the builder (so the free case's watch would have seen it).
    expect(urls.some(isBuilderRequest), `requests: ${urls.filter((u) => /chunks/.test(u)).join(" ")}`).toBe(true);
  });

  test(`premium: a name with ' and " saves as a safe file name`, async ({ page }) => {
    const name = `Fish 5'10"`;
    await brandStandIn(page, "wide");
    await keepBoard(page, "Fish", name);
    await page.goto("/design/outline");
    const openedAt = await openPrintTemplate(page);
    await pickLongSheet(page, openedAt);
    const { fileName } = await saveLongSheet(page, name);
    expect(fileName).toBe("Fish 5'10-long-sheet.pdf");
  });

  test("premium, Metric: the card and the caption read in millimetres", async ({ page }) => {
    await brandStandIn(page, "wide");
    await setMetricUnits(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");
    const openedAt = await openPrintTemplate(page);
    await expect(longSheetCard(page)).toContainText(longSheetCaption("metric"));
    await pickLongSheet(page, openedAt);
    await expect(dialogOf(page).getByText(longSheetPreviewCaption("metric"), { exact: true })).toBeVisible();
    await saveLongSheet(page, "Shortboard");
  });

  test(`premium, 12'0" Longboard: a narrower, taller sliver, and the page stays inside a PDF reader's limit`, async ({ page }) => {
    await brandStandIn(page, "wide");
    const fields = await keepBoard(page, "Longboard", "Longboard 12ft", inchesToMm(144));
    await page.goto("/design/outline");
    const openedAt = await openPrintTemplate(page);
    await pickLongSheet(page, openedAt);
    const cell = expectedCell(fields);
    // The height budget binds: the cell is as tall as the budget allows and narrower than the widest cell.
    expect(cell.height).toBeCloseTo(DIAGRAM_MAX_HEIGHT_PX, 6);
    expect(cell.width).toBeLessThan(DIAGRAM_MAX_CELL_WIDTH_PX);
    const box = await previewOf(page).boundingBox();
    expect(Math.abs((box?.width ?? 0) - cell.width)).toBeLessThanOrEqual(1);
    expect(Math.abs((box?.height ?? 0) - cell.height)).toBeLessThanOrEqual(1);
    const { box: page1 } = await saveLongSheet(page, "Longboard 12ft");
    expect(page1.height).toBeLessThan(14_400);
    expect(Math.abs(page1.height - mmToInches(cell.layout.heightMm) * 72)).toBeLessThan(0.05);
  });

  // Since Phase 26 the server makes the sheet, and it refuses when it cannot read the brand; plan 26-04 rewrites this spec.
  test.fixme("premium with a brand that failed to load: the card is still live", async ({ page }) => {
    await brandStandIn(page, "unreadable");
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");
    const openedAt = await openPrintTemplate(page);
    await expect(longSheetCard(page)).not.toHaveAttribute("aria-disabled");
    await expect(longSheetCard(page)).toContainText(longSheetCaption("imperial"));
    await pickLongSheet(page, openedAt);
    // The Shaper Assistant mark still prints its line and our wordmark; no picture (quick 261209-keo).
    const { pdf } = await saveLongSheet(page, "Shortboard");
    expect(pdf).toContain(MARK_LINE_IN_PDF);
    expect(pdf).not.toMatch(/\/Subtype\s*\/Image/);
  });

  // Since Phase 26 a press asks the server and no longer the page's own builder; plan 26-04 rewrites this spec.
  test.fixme("premium: a builder that fails to arrive says so, and the next press fetches it again", async ({ page }) => {
    await brandStandIn(page, "wide");
    await keepBoard(page, "Shortboard", "Shortboard");
    const pattern = /build-long-sheet-pdf/;
    await page.route(pattern, (route) => route.abort());
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await longSheetCard(page).click();
    const failure = dialogOf(page).getByText("Couldn't make the sheet — try again.", { exact: true });
    await expect(failure).toBeVisible({ timeout: ARRIVE_MS });
    await expect(downloadButton(page)).toHaveText("Download PDF");
    await expect(downloadButton(page)).toBeEnabled();
    // The line belongs to the long sheet: it is gone under another card and back under this one.
    await cardsOf(page).getByRole("button", { name: /^Full Sized Template(?! - )/ }).click();
    await expect(failure).toHaveCount(0);
    // Back on a printout, the opening line says how to keep a file again.
    await expect(introOf(page, PRINT_INTRO)).toBeVisible();
    await longSheetCard(page).click();
    await expect(failure).toBeVisible();
    await expect(introOf(page, LONG_SHEET_INTRO)).toBeVisible();

    await page.unroute(pattern);
    await downloadButton(page).click();
    await expect(failure).toHaveCount(0);
    await expect(downloadButton(page)).toHaveText("Download PDF", { timeout: ARRIVE_MS });
    await expect(downloadButton(page)).toBeEnabled();
    await saveLongSheet(page, "Shortboard");
  });

  test("premium turns off while the long sheet is picked: the window is the free window again, and nothing saves", async ({ page }) => {
    await brandStandIn(page, "wide");
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");
    const openedAt = await openPrintTemplate(page);
    await pickLongSheet(page, openedAt);
    await expect(downloadButton(page)).toBeEnabled();

    // The server's answer changes under an open window (a sign-out or a lapse reaching the layout): the stand-in
    // cookie goes and the layout is asked again, the way a refresh of the route's data does it.
    const saved: Download[] = [];
    page.on("download", (download) => saved.push(download));
    await page.context().clearCookies();
    await page.evaluate(() => (window as unknown as { next: { router: { refresh: () => void } } }).next.router.refresh());

    // Exactly as for a free visitor: the card locked, the Full Sized Template picked, its paper row and Print button.
    await expect(longSheetCard(page)).toHaveAttribute("aria-disabled", "true", { timeout: 30_000 });
    await expect(longSheetCard(page)).toContainText(LONG_SHEET_LOCKED_CAPTION);
    await expect(dialogOf(page).getByRole("group", { name: "Paper size" })).toBeVisible();
    await expect(dialogOf(page).getByRole("button", { name: "Print", exact: true })).toBeVisible();
    await expect(downloadButton(page)).toHaveCount(0);
    await expect(introOf(page, PRINT_INTRO)).toBeVisible();
    await expect(dialogOf(page).locator("[data-long-sheet-preview]")).toHaveCount(0);
    expect(saved).toEqual([]);
  });

  test("premium on a locked board: the long sheet still downloads", async ({ page }) => {
    await brandStandIn(page, "wide");
    await forgetOpenBoardOnEveryLoad(page);
    await freshPracticeRack(page);
    const board1 = standInRackRows(5)[0];
    await page.goto(`${RACK_STAND_IN_ROUTE}?boards=5`);
    await expect(page.locator("[data-rack-board]")).toHaveCount(5);
    await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(5);
    await page.getByRole("button", { name: `Board actions for ${board1.name}` }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.getByRole("menu").getByRole("menuitemcheckbox", { name: BOARD_LOCK_COPY.lockBoard }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    const open = page.getByRole("group", { name: RACK_COPY.captionGroup(board1.name) }).getByRole("button", { name: RACK_COPY.open });
    await expect(open).toBeVisible();
    await waitForReactOwned(open);
    await open.click();
    await page.waitForURL("**/design/outline");
    await expect(page.getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel }).filter({ visible: true })).toHaveCount(1, {
      timeout: 20_000,
    });
    const openedAt = await openPrintTemplate(page);
    await pickLongSheet(page, openedAt);
    await saveLongSheet(page, board1.name);
  });
});
