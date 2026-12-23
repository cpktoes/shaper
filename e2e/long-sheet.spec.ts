import { readFileSync } from "node:fs";
import { expect, test, type Download, type Locator, type Page, type Request } from "@playwright/test";
import { BOARD_LOCK_COPY } from "../components/design/board-lock-copy";
import { PRO_FILE_COPY } from "../components/pro-files/pro-file-copy";
import { PRO_FILE_DELIVERY_TEST_KEY } from "../components/pro-files/pro-file-delivery";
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
import { PRO_FILE_FIELDS, PRO_FILE_TIMEOUT_MS } from "../lib/pro-files/protocol";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { setMetricUnits } from "./helpers/guide";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { answerRoute, becomeNewVisitor, holdRoute, routeRequestsOf, useDelivery } from "./helpers/pro-files";
import { freshPracticeRack } from "./helpers/practice-rack";

/**
 * The One Long Sheet in the Print Template window (Phase 20, R1, R4; D-10, D-12, D-14, D-15, D-23): a fourth card, last,
 * `Full Sized Template - One Long Sheet`. A premium shaper picks it, the paper-size buttons go away, the preview is one
 * tall page at the sheet's own proportions, and Download PDF saves `{board name}-long-sheet.pdf`; the window closes. A
 * free or signed-out shaper sees the card greyed with its one premium line and cannot pick it.
 *
 * Since Phase 26 (D-01, D-02, D-04, D-09; SRV-01) the server makes the sheet. No page loads a way to make it, and the
 * page asks the server for nothing until Download PDF is pressed. The button reads "Preparing…" while the server works;
 * then the PDF saves (one tap, the way that ships) or the button reads "Save PDF" and a second tap saves it (the
 * fallback, `useDelivery(page, "blob")`). No connection, the hour's cap and a sheet that could not be made each read
 * their own line. The route is held (`holdRoute`) to read "Preparing…", and answered in the server's place
 * (`answerRoute`) for a failure or the cap; a wait that runs out is moved forward on the page's clock, never slept
 * through.
 *
 * Premium is played with the dev-only brand stand-in (`brandStandIn`: `wide` is premium, `unreadable` is premium whose
 * brand failed to load, no cookie is free). Every word comes from `lib/geometry/template.ts`, every file name from
 * `boardFileStem`, every size from `computeLongSheetLayout` and `mmToInches`, so nothing here is typed twice. The saved
 * PDF is read back from disk on all three projects — the iPhone project is WebKit, where a save that waited after the
 * tap would be blocked. Every case runs signed out.
 */

/** How long the sheet may take on the suite's development server, which compiles the route on its first ask. */
const ARRIVE_MS = 90_000;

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

/** A request for the long sheet's builder: what no page loads since Phase 26 (the server makes the sheet). */
const isBuilderRequest = (url: string) => /build-long-sheet-pdf/.test(url);

function watchRequests(page: Page): string[] {
  const urls: string[] = [];
  page.context().on("request", (request: Request) => urls.push(request.url()));
  return urls;
}

/** Every download the page starts from now on. */
function watchDownloads(page: Page): Download[] {
  const saved: Download[] = [];
  page.on("download", (download) => saved.push(download));
  return saved;
}

const dialogOf = (page: Page) => page.getByRole("dialog", { name: "Print Template" });
const cardsOf = (page: Page) => dialogOf(page).getByRole("group", { name: "What to print" });
const longSheetCard = (page: Page) => dialogOf(page).locator('[data-export-card="long-sheet"]');
const previewOf = (page: Page) => dialogOf(page).locator("[data-long-sheet-preview]");
const downloadButton = (page: Page) => dialogOf(page).getByRole("button", { name: /^(Download PDF|Preparing…)$/ });
const saveButton = (page: Page) => dialogOf(page).getByRole("button", { name: PRO_FILE_COPY.savePdf, exact: true });
const lineOf = (page: Page, text: string) => dialogOf(page).getByText(text, { exact: true });

/** The window's failed line for the long sheet, word for word as it has always read. */
const LONG_SHEET_FAILED = "Couldn't make the sheet — try again.";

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

/** Opens TEMPLATE's Print Template window. */
async function openPrintTemplate(page: Page): Promise<void> {
  const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
  await expect(trigger).toBeVisible({ timeout: 30_000 });
  await waitForReactOwned(trigger);
  await trigger.click();
  await expect(dialogOf(page)).toBeVisible();
}

/** Picks the fourth card: Download PDF is live at once, with nothing to wait for. */
async function pickLongSheet(page: Page): Promise<void> {
  const card = longSheetCard(page);
  await card.click();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await expect(downloadButton(page)).toHaveText("Download PDF");
  await expect(downloadButton(page)).toBeEnabled();
}

/** The saved PDF's page box, in points. */
function mediaBox(pdf: string): { width: number; height: number } {
  const match = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
  if (!match) throw new Error("the PDF has no page box");
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** Reads a saved sheet back and checks it is the one long page, named for the board; the window has closed. */
async function readSavedSheet(page: Page, download: Download, boardName: string) {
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

/** Taps Download PDF (one tap, the way that ships) and reads the saved sheet back. */
async function saveLongSheet(page: Page, boardName: string) {
  const [download] = (await Promise.all([
    page.waitForEvent("download", { timeout: ARRIVE_MS }),
    downloadButton(page).click(),
  ])) as [Download, void];
  return readSavedSheet(page, download, boardName);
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

/** Prints the Overview Sheet from the open window the way each project prints (`e2e/board-lock-screens.spec.ts`): the
 * page's own print frame on a computer, a tab on an iPhone, a download on Android. The window closes itself, with no
 * failure line. `offline`: Playwright's WebKit, told it has no connection, never loads even a local PDF address into the
 * new tab (it stays `about:blank`), so offline on the iPhone project the tab's opening is what is checked. */
async function printOverview(page: Page, project: string, offline = false) {
  await cardsOf(page).getByRole("button", { name: /^Overview Sheet/ }).click();
  const print = dialogOf(page).getByRole("button", { name: "Print", exact: true });
  await expect(print).toBeEnabled();
  if (project === "android") {
    const [file] = await Promise.all([page.waitForEvent("download"), print.click()]);
    expect(file.suggestedFilename()).toMatch(/\.pdf$/i);
  } else if (project === "desktop") {
    await print.click();
    const frame = page.locator("iframe[data-print-pdf]");
    await expect(frame).toHaveCount(1);
    const head = await frame.evaluate(async (el) => {
      const bytes = await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer();
      return new TextDecoder().decode(bytes.slice(0, 5));
    });
    expect(head).toBe("%PDF-");
  } else {
    const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
    if (!offline) await expect.poll(() => tab.url()).toMatch(/^blob:/);
    await tab.close();
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Couldn't get the pages ready to print — try again.", { exact: true })).toHaveCount(0);
}

test.describe("the One Long Sheet in the Print Template window", () => {
  test("free: the fourth card is greyed with the premium line, cannot be picked, and the page never asks the server", async ({
    page,
  }) => {
    const urls = watchRequests(page);
    const asked = routeRequestsOf(page);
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
    // A tap on the locked card picks nothing.
    await card.click({ force: true });
    await expect(card).toHaveAttribute("aria-pressed", "false");
    // A moment more for anything late, then: the server was never asked, and no builder was ever fetched.
    await page.waitForTimeout(2_000);
    expect(asked).toHaveLength(0);
    expect(urls.filter(isBuilderRequest)).toEqual([]);
  });

  test("premium, never before the tap: opening, picking, changing paper and changing the board ask the server nothing", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    const urls = watchRequests(page);
    const asked = routeRequestsOf(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");

    await openPrintTemplate(page);
    // Paper is changed on a printout's card (the long sheet has no paper to pick), then the long sheet is picked.
    await dialogOf(page).getByRole("group", { name: "Paper size" }).getByRole("button", { name: "A4", exact: true }).click();
    await pickLongSheet(page);
    await cardsOf(page).getByRole("button", { name: /^Full Sized Template(?! - )/ }).click();
    await dialogOf(page).getByRole("group", { name: "Paper size" }).getByRole("button", { name: "Letter", exact: true }).click();
    await pickLongSheet(page);
    await dialogOf(page).getByRole("button", { name: "Cancel" }).click();
    await expect(dialogOf(page)).toHaveCount(0);

    // The board changes on TEMPLATE: an inch off its length.
    const slider = page.getByRole("slider", { name: "Board Length" }).first();
    const before = await slider.getAttribute("aria-valuenow");
    await expect(async () => {
      await slider.focus();
      await page.keyboard.press("ArrowLeft");
      expect(await slider.getAttribute("aria-valuenow")).not.toBe(before);
    }).toPass({ timeout: 30_000 });

    // The window again, on the changed board, with the long sheet picked.
    await openPrintTemplate(page);
    if ((await longSheetCard(page).getAttribute("aria-pressed")) !== "true") await pickLongSheet(page);
    await expect(downloadButton(page)).toHaveText("Download PDF");
    await page.waitForTimeout(2_000);
    expect(asked).toHaveLength(0);
    // And no page carries the sheet's builder any more, a premium one included.
    expect(urls.filter(isBuilderRequest)).toEqual([]);
  });

  test("premium, one tap: Download PDF reads Preparing… while the server works, then the long sheet saves and the window closes", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    const asked = routeRequestsOf(page);
    const fields = await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");
    await openPrintTemplate(page);

    const card = longSheetCard(page);
    await expect(card).not.toHaveAttribute("aria-disabled");
    await expect(card).toContainText(longSheetCaption("imperial"));
    // Full Sized Template is picked: the line says how to keep a file from the print window.
    await expect(introOf(page, PRINT_INTRO)).toBeVisible();
    await pickLongSheet(page);
    // The long sheet is picked: it saves a file itself, so the line is the first sentence alone.
    await expect(introOf(page, LONG_SHEET_INTRO)).toBeVisible();
    await expect(introOf(page, PRINT_INTRO)).toHaveCount(0);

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

    // The server is held: the button reads Preparing… and takes no second tap.
    const hold = await holdRoute(page);
    const download = page.waitForEvent("download", { timeout: ARRIVE_MS });
    await downloadButton(page).click();
    await expect(downloadButton(page)).toHaveText("Preparing…");
    await expect(downloadButton(page)).toBeDisabled();
    await expect.poll(() => hold.held()).toBe(1);
    await hold.release();

    const { box: page1, pdf } = await readSavedSheet(page, await download, "Shortboard");
    expect(Math.abs(page1.height - mmToInches(cell.layout.heightMm) * 72)).toBeLessThan(0.05);
    // The Shaper Assistant mark (quick 261209-keo): the credit line, and the shaper's logo in our wordmark's place,
    // read by the server: the page never sent it.
    expect(pdf).toContain(MARK_LINE_IN_PDF);
    expect(pdf).toMatch(/\/Subtype\s*\/Image/);

    // The tap asked once, with exactly the four fields: no logo, no sizes, no tier.
    expect(asked).toHaveLength(1);
    expect(asked[0].method()).toBe("POST");
    const sent = new URLSearchParams(asked[0].postData() ?? "");
    expect([...sent.keys()].sort()).toEqual(Object.values(PRO_FILE_FIELDS).sort());
    expect(sent.get(PRO_FILE_FIELDS.kind)).toBe("long-sheet");
    expect(sent.get(PRO_FILE_FIELDS.system)).toBe("imperial");
    expect((JSON.parse(sent.get(PRO_FILE_FIELDS.payload) ?? "null") as DesignSnapshotFields).boardName).toBe("Shortboard");
    expect(asked[0].postData() ?? "").not.toContain("data%3Aimage");
  });

  test("premium, two taps: Preparing…, then Save PDF, and the second tap saves the same sheet; closing drops it", async ({ page }) => {
    await brandStandIn(page, "wide");
    await useDelivery(page, "blob");
    const asked = routeRequestsOf(page);
    const fields = await keepBoard(page, "Shortboard", "Shortboard");
    const saved = watchDownloads(page);
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await pickLongSheet(page);

    const hold = await holdRoute(page);
    await downloadButton(page).click();
    await expect(downloadButton(page)).toHaveText("Preparing…");
    await expect(downloadButton(page)).toBeDisabled();
    await expect.poll(() => hold.held()).toBe(1);
    await hold.release();

    // The sheet is in the page: the button reads Save PDF and nothing has saved yet.
    await expect(saveButton(page)).toBeVisible({ timeout: ARRIVE_MS });
    await expect(saveButton(page)).toBeEnabled();
    await expect(downloadButton(page)).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(saved).toEqual([]);

    const [download] = (await Promise.all([page.waitForEvent("download"), saveButton(page).click()])) as [Download, void];
    const { box: page1, pdf } = await readSavedSheet(page, download, "Shortboard");
    expect(Math.abs(page1.height - mmToInches(expectedCell(fields).layout.heightMm) * 72)).toBeLessThan(0.05);
    expect(pdf).toContain(MARK_LINE_IN_PDF);
    expect(pdf).toMatch(/\/Subtype\s*\/Image/);
    expect(asked).toHaveLength(1);
    expect([...new URLSearchParams(asked[0].postData() ?? "").keys()].sort()).toEqual(Object.values(PRO_FILE_FIELDS).sort());

    // Again, and this time the window is closed while Save PDF shows: the held sheet is dropped.
    await openPrintTemplate(page);
    if ((await longSheetCard(page).getAttribute("aria-pressed")) !== "true") await pickLongSheet(page);
    await downloadButton(page).click();
    await expect(saveButton(page)).toBeVisible({ timeout: ARRIVE_MS });
    await dialogOf(page).getByRole("button", { name: "Cancel" }).click();
    await expect(dialogOf(page)).toHaveCount(0);
    await openPrintTemplate(page);
    await longSheetCard(page).click();
    await expect(longSheetCard(page)).toHaveAttribute("aria-pressed", "true");
    await expect(downloadButton(page)).toHaveText("Download PDF");
    await expect(downloadButton(page)).toBeEnabled();
    await expect(saveButton(page)).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(saved).toHaveLength(1);
  });

  // Code review IN-04: the second tap's save was called bare, so a save that threw left the window open with no line.
  test("premium, two taps: a save the browser refuses keeps the window open with the failed line, and Download PDF is the retry", async ({ page }) => {
    await brandStandIn(page, "wide");
    await useDelivery(page, "blob");
    await keepBoard(page, "Shortboard", "Shortboard");
    const saved = watchDownloads(page);
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await pickLongSheet(page);
    await downloadButton(page).click();
    await expect(saveButton(page)).toBeVisible({ timeout: ARRIVE_MS });

    // The browser refuses to hold the file for a save: the one call every download in the app starts with throws.
    await page.evaluate(() => {
      const held = URL.createObjectURL;
      (window as unknown as { restoreSave: () => void }).restoreSave = () => {
        URL.createObjectURL = held;
      };
      URL.createObjectURL = () => {
        throw new Error("refused by the test");
      };
    });
    await saveButton(page).click();
    await expect(lineOf(page, LONG_SHEET_FAILED)).toBeVisible();
    await expect(dialogOf(page)).toBeVisible();
    await expect(saveButton(page)).toHaveCount(0);
    await expect(downloadButton(page)).toHaveText("Download PDF");
    await expect(downloadButton(page)).toBeEnabled();
    await page.waitForTimeout(500);
    expect(saved).toEqual([]);

    // With the browser willing again, Download PDF asks afresh, and Save PDF saves the sheet.
    await page.evaluate(() => (window as unknown as { restoreSave: () => void }).restoreSave());
    await downloadButton(page).click();
    await expect(lineOf(page, LONG_SHEET_FAILED)).toHaveCount(0);
    await expect(saveButton(page)).toBeVisible({ timeout: ARRIVE_MS });
    const [download] = (await Promise.all([page.waitForEvent("download"), saveButton(page).click()])) as [Download, void];
    await readSavedSheet(page, download, "Shortboard");
    await expect(dialogOf(page)).toHaveCount(0);
  });

  test(`premium: a name with ' and " saves as a safe file name`, async ({ page }) => {
    const name = `Fish 5'10"`;
    await brandStandIn(page, "wide");
    await keepBoard(page, "Fish", name);
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await pickLongSheet(page);
    const { fileName } = await saveLongSheet(page, name);
    expect(fileName).toBe("Fish 5'10-long-sheet.pdf");
  });

  test("premium, Metric: the card and the caption read in millimetres", async ({ page }) => {
    await brandStandIn(page, "wide");
    await setMetricUnits(page);
    const asked = routeRequestsOf(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await expect(longSheetCard(page)).toContainText(longSheetCaption("metric"));
    await pickLongSheet(page);
    await expect(dialogOf(page).getByText(longSheetPreviewCaption("metric"), { exact: true })).toBeVisible();
    await saveLongSheet(page, "Shortboard");
    expect(new URLSearchParams(asked[0].postData() ?? "").get(PRO_FILE_FIELDS.system)).toBe("metric");
  });

  test(`premium, 12'0" Longboard: a narrower, taller sliver, and the page stays inside a PDF reader's limit`, async ({ page }) => {
    await brandStandIn(page, "wide");
    const fields = await keepBoard(page, "Longboard", "Longboard 12ft", inchesToMm(144));
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await pickLongSheet(page);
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

  test("premium with a brand the server could not read: the card is live, and Download PDF ends in the failed line", async ({
    page,
  }) => {
    await brandStandIn(page, "unreadable");
    const asked = routeRequestsOf(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    const saved = watchDownloads(page);
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await expect(longSheetCard(page)).not.toHaveAttribute("aria-disabled");
    await expect(longSheetCard(page)).toContainText(longSheetCaption("imperial"));
    await pickLongSheet(page);
    await downloadButton(page).click();
    // The server refuses rather than print the sheet without the shaper's logo (Phase 26).
    await expect(lineOf(page, LONG_SHEET_FAILED)).toBeVisible({ timeout: ARRIVE_MS });
    await expect(downloadButton(page)).toHaveText("Download PDF");
    await expect(downloadButton(page)).toBeEnabled();
    await expect(dialogOf(page)).toBeVisible();
    expect(asked).toHaveLength(1);
    await page.waitForTimeout(1_000);
    expect(saved).toEqual([]);
  });

  test("premium: a sheet the server could not make reads the failed line, and the next press saves it", async ({ page }) => {
    await brandStandIn(page, "wide");
    await keepBoard(page, "Shortboard", "Shortboard");
    const saved = watchDownloads(page);
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await pickLongSheet(page);

    const answer = await answerRoute(page, { status: 500, result: "err:fail" });
    await downloadButton(page).click();
    const failure = lineOf(page, LONG_SHEET_FAILED);
    await expect(failure).toBeVisible({ timeout: 30_000 });
    expect(answer.answered()).toBe(1);
    await expect(downloadButton(page)).toHaveText("Download PDF");
    await expect(downloadButton(page)).toBeEnabled();
    // The line belongs to the long sheet's tap: another card clears it, and the opening line is the printouts' again.
    await cardsOf(page).getByRole("button", { name: /^Full Sized Template(?! - )/ }).click();
    await expect(failure).toHaveCount(0);
    await expect(introOf(page, PRINT_INTRO)).toBeVisible();
    await pickLongSheet(page);
    await expect(introOf(page, LONG_SHEET_INTRO)).toBeVisible();
    await page.waitForTimeout(500);
    expect(saved).toEqual([]);

    // Let through, the next press saves.
    await answer.stop();
    await saveLongSheet(page, "Shortboard");
  });

  test("premium, no connection (D-04): the offline line at once and nothing asked; the Overview Sheet still prints", async ({
    page,
  }, info) => {
    await brandStandIn(page, "wide");
    const asked = routeRequestsOf(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await pickLongSheet(page);

    await page.context().setOffline(true);
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
    await downloadButton(page).click();
    await expect(lineOf(page, PRO_FILE_COPY.offline)).toBeVisible();
    await expect(lineOf(page, "Needs a connection, try again when you're online.")).toBeVisible();
    await expect(downloadButton(page)).toHaveText("Download PDF");
    await expect(downloadButton(page)).toBeEnabled();
    expect(asked).toHaveLength(0);

    // The two-tap way says the same and asks nothing either.
    await page.evaluate(([key]) => window.sessionStorage.setItem(key, "blob"), [PRO_FILE_DELIVERY_TEST_KEY] as const);
    await downloadButton(page).click();
    await expect(lineOf(page, PRO_FILE_COPY.offline)).toBeVisible();
    expect(asked).toHaveLength(0);

    // Every other print in the window still works with no connection.
    await printOverview(page, info.project.name, true);
    await page.context().setOffline(false);
  });

  test("premium, the server never answers: after the wait, the failed line (moved forward on the page's clock)", async ({ page }) => {
    await brandStandIn(page, "wide");
    await keepBoard(page, "Shortboard", "Shortboard");
    const saved = watchDownloads(page);
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await pickLongSheet(page);
    // The page's clock is the test's from here: the wait is moved forward, never slept through.
    await page.clock.install();

    const hold = await holdRoute(page);
    await downloadButton(page).click();
    await expect(downloadButton(page)).toHaveText("Preparing…");
    await expect.poll(() => hold.held()).toBe(1);
    // Short of the wait, still Preparing…
    await page.clock.fastForward(PRO_FILE_TIMEOUT_MS - 5_000);
    await expect(downloadButton(page)).toHaveText("Preparing…");
    await page.clock.fastForward(6_000);
    await expect(lineOf(page, LONG_SHEET_FAILED)).toBeVisible();
    await expect(downloadButton(page)).toHaveText("Download PDF");
    await expect(downloadButton(page)).toBeEnabled();
    await hold.drop();
    expect(saved).toEqual([]);
  });

  test("premium, the hour's cap (D-09): the line reads the server's own minutes, and one minute in the singular", async ({ page }) => {
    await brandStandIn(page, "wide");
    await keepBoard(page, "Shortboard", "Shortboard");
    const saved = watchDownloads(page);
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await pickLongSheet(page);

    const twelve = await answerRoute(page, { status: 429, result: "err:cap:12" });
    await downloadButton(page).click();
    await expect(lineOf(page, "You've made a lot of files in the last hour, try again in 12 minutes.")).toBeVisible({ timeout: 30_000 });
    await expect(downloadButton(page)).toHaveText("Download PDF");
    await expect(downloadButton(page)).toBeEnabled();
    await twelve.stop();

    // The two-tap way reads the same line from its own fetch.
    await page.evaluate(([key]) => window.sessionStorage.setItem(key, "blob"), [PRO_FILE_DELIVERY_TEST_KEY] as const);
    const one = await answerRoute(page, { status: 429, result: "err:cap:1" });
    await downloadButton(page).click();
    await expect(lineOf(page, "You've made a lot of files in the last hour, try again in 1 minute.")).toBeVisible({ timeout: 30_000 });
    await expect(lineOf(page, PRO_FILE_COPY.cap(12))).toHaveCount(0);
    await one.stop();
    await expect(dialogOf(page)).toBeVisible();
    await page.waitForTimeout(500);
    expect(saved).toEqual([]);
  });

  test("premium turns off while the long sheet is picked: the window is the free window again, and nothing saves", async ({ page }) => {
    await brandStandIn(page, "wide");
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/outline");
    await openPrintTemplate(page);
    await pickLongSheet(page);
    await expect(downloadButton(page)).toBeEnabled();

    // The server's answer changes under an open window (a sign-out or a lapse reaching the layout): the stand-in
    // cookie goes and the layout is asked again, the way a refresh of the route's data does it.
    const saved = watchDownloads(page);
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
    await openPrintTemplate(page);
    await pickLongSheet(page);
    await saveLongSheet(page, board1.name);
  });
});
