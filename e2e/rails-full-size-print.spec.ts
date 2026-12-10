import { expect, test, type Page } from "@playwright/test";
import { dismissChrome, pdfPageCount } from "./helpers/sheet-pages";
import { brandStandIn } from "./helpers/brand";

/** How many pictures a PDF holds: a picture with a see-through background is stored as the picture and its mask. */
function pdfPictures(pdf: string): number {
  const count = (pattern: RegExp) => pdf.match(pattern)?.length ?? 0;
  return count(/\/Subtype\s*\/Image/g) - count(/\/SMask\s+\d+/g);
}

/**
 * RAILS' View Full Sized, on the real Print button (quick 261202-v6c, plan 09, D-06).
 *
 * Print builds a PDF of the section on screen at true size — one inch of the board is one inch on the paper — and sends it down
 * each device's own path: an invisible print frame on a computer (which prints itself), a new tab holding the PDF on an iPhone or
 * iPad (Share, then Print — the browser's own print is never called, because a Home Screen web app silently ignores it), a
 * download on Android. The page's own print is never called anywhere.
 */

/** Records every blob the page makes and every call of the browser's own print, before anything runs. */
async function recordPrints(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __printCalls: number; __blobs: Blob[] };
    w.__printCalls = 0;
    w.__blobs = [];
    window.print = () => {
      w.__printCalls += 1;
    };
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (object: Blob | MediaSource) => {
      if (object instanceof Blob) w.__blobs.push(object);
      return original(object);
    };
  });
}

async function printCalls(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls);
}

/** The PDF the computer's print frame holds, as latin1 text. */
async function framePdf(page: Page): Promise<string> {
  const frame = page.locator("iframe[data-print-pdf]");
  await expect(frame).toHaveCount(1, { timeout: 60_000 });
  return frame.evaluate(async (el) => {
    const bytes = new Uint8Array(await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer());
    return new TextDecoder("latin1").decode(bytes);
  });
}

/** Opens RAILS and its View Full Sized dialog, and returns the dialog's Print button. */
async function openDialog(page: Page) {
  await page.goto("/design/rails");
  await page.getByRole("button", { name: "View Full Sized" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return { dialog, print: dialog.getByRole("button", { name: /^Print$|^Preparing/ }) };
}

test.describe("RAILS' View Full Sized prints a PDF of the open section", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
    await recordPrints(page);
  });

  test("on a computer the PDF is one landscape page of true-size rail in the print frame, and the page's own print is never called", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's print frame is the one whose bytes are read here");
    const { dialog, print } = await openDialog(page);
    await expect(print).toHaveText("Print");
    await print.click();

    const pdf = await framePdf(page);
    expect(pdf.slice(0, 5)).toBe("%PDF-");
    expect(pdfPageCount(pdf), "one page: the open section's rail").toBe(1);
    expect(pdf).toContain("/FontFile2");
    // Landscape, 279.4 x 210 mm: 792 x 595.28 points, which prints at 100% on Letter or A4.
    const box = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
    if (!box) throw new Error("the PDF has no MediaBox");
    expect(Number(box[1])).toBeCloseTo(792, 1);
    expect(Number(box[2])).toBeCloseTo(595.28, 1);
    // The Shaper Assistant mark under the rail prints our wordmark for a free shaper: no picture (quick 261209-keo).
    expect(pdf).not.toMatch(/\/Subtype\s*\/Image/);
    // The label comes back once the PDF has been handed over.
    await expect(print).toHaveText("Print");
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    expect(await printCalls(page)).toBe(0);
  });

  test("a premium shaper's logo takes our wordmark's place in the mark under the rail: exactly one picture", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's print frame is the one whose bytes are read here");
    await brandStandIn(page, "wide");
    const { print } = await openDialog(page);
    await print.click();
    const pdf = await framePdf(page);
    expect(pdf.slice(0, 5)).toBe("%PDF-");
    expect(pdfPictures(pdf)).toBe(1);
  });

  test("the Print button reads Preparing… while the PDF is built, and the dialog stays as it was", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one engine is enough for the busy label");
    const { dialog, print } = await openDialog(page);
    // Hold the fonts back so the busy state can be seen.
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/fonts/sheet/*.ttf", async (route) => {
      await held;
      await route.continue();
    });
    await print.click();
    await expect(dialog.getByRole("button", { name: /^Preparing/ })).toBeDisabled();
    release();
    await expect(dialog.getByRole("button", { name: "Print" })).toBeEnabled({ timeout: 60_000 });
    await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(1);
  });

  test("when the fonts cannot be fetched it says so in one line and prints nothing", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one engine is enough for the failure line");
    const { dialog, print } = await openDialog(page);
    await page.route("**/fonts/sheet/*.ttf", (route) => route.abort());
    await print.click();
    await expect(dialog.getByRole("alert")).toHaveText(/could not be loaded/);
    await expect(print).toHaveText("Print");
    await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(0);
    expect(await printCalls(page)).toBe(0);
  });

  test("on this device it goes down its own path: a tab on an iPhone, a download on Android", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "the phone paths");
    const { print } = await openDialog(page);
    if (testInfo.project.name === "android") {
      // Android cannot show a PDF in a tab, so it downloads and prints from the phone's own viewer.
      const [download] = await Promise.all([page.waitForEvent("download"), print.click()]);
      expect(download.suggestedFilename()).toMatch(/^(nose|center|tail)-rail-full-size\.pdf$/);
    } else {
      // An iPhone or iPad gets a tab holding the PDF; a tab must be opened inside the tap.
      const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
      await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from" }).toMatch(/^blob:/);
      const blobs = await page.evaluate(async () => {
        const recorded = (window as unknown as { __blobs: Blob[] }).__blobs;
        return Promise.all(recorded.map(async (blob) => ({ type: blob.type, head: await blob.slice(0, 5).text() })));
      });
      expect(blobs.some((blob) => blob.type === "application/pdf" && blob.head === "%PDF-")).toBe(true);
      await tab.close();
    }
    // The browser's own print is never called on a phone: a Home Screen app ignores it.
    expect(await printCalls(page)).toBe(0);
    await expect(print).toHaveText("Print");
  });
});
