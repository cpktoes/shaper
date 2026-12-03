import { expect, test, type Page } from "@playwright/test";

/**
 * The printed order form's own pages, on the temporary preview page `/design/summary/pdf-pages` (quick 261202-v6c).
 *
 * Proves, in a real browser: the page is drawn on screen from the description the PDF is drawn from, a word is as wide on
 * screen as the description says it is (so the screen and the paper agree), and Print PDF goes down each device's own
 * path — an invisible print frame on a computer, a tab holding the PDF on an iPhone (never the browser's own print, which
 * a Home Screen app ignores), a download on Android.
 */

const PAGE = "/design/summary/pdf-pages";
const PRINT_BUTTON = { name: /^Print PDF$|^Preparing/ };

/** Waits for the page's own Inter to load (the four weights), so widths are measured in the real face. */
async function fontsReady(page: Page) {
  await page.evaluate(async () => {
    await Promise.all(
      [400, 500, 700, 800].map((weight) => document.fonts.load(`${weight} 16px "Sheet Inter"`)),
    );
    await document.fonts.ready;
  });
}

test.describe("the order form's printed pages", () => {
  test("the page is drawn from the description: border, strip and page mark", async ({ page }) => {
    await page.goto(PAGE);
    const sheet = page.locator("svg[data-sheet-page]").first();
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute("aria-label", /Page 2 of 2 — Shaper Reference/);
    await fontsReady(page);

    const strip = sheet.locator('[data-sheet-part="strip-name"]');
    await expect(strip).toHaveText("Unnamed board");
    // The figures are the words module's line: four figures joined with a middle dot, litres last.
    await expect(sheet.locator('[data-sheet-part="strip-figures"]')).toHaveText(/ · .* · .* · \d+\.\d L$/);
    await expect(sheet.locator('[data-sheet-part="page-mark-title"]')).toHaveText("SHAPER REFERENCE");
    await expect(sheet.locator('[data-sheet-part="page-mark-page"]')).toHaveText("· Page 2 of 2");
    const link = sheet.locator("a");
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute("href", "https://www.ShaperAssistant.com");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("every text is as wide on screen as the description says, within half a percent", async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator("svg[data-sheet-page]").first()).toBeVisible();
    await fontsReady(page);
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll<SVGTextElement>("svg[data-sheet-page] text[data-sheet-text]")].map((el) => {
        // From the first letter's start to the last letter's end, as the browser actually laid the letters out. (Not
        // getComputedTextLength: WebKit leaves the tracking out of that figure although it draws it. And Chromium counts
        // the tracking after the last letter, WebKit does not — so a run is allowed either figure below.)
        const first = el.getStartPositionOfChar(0);
        const last = el.getEndPositionOfChar(el.getNumberOfChars() - 1);
        return {
          text: el.textContent,
          measured: Math.hypot(last.x - first.x, last.y - first.y),
          expected: Number(el.dataset.sheetWidthMm),
          withTrailing: Number(el.dataset.sheetWidthMm) + Number(el.dataset.sheetTrackingMm),
        };
      }),
    );
    expect(rows.length).toBeGreaterThanOrEqual(5);
    // A run under 3 mm (the one non-breaking space that keeps PLANING's caption row tall) is under the browser's own
    // 1/64-unit rounding of a letter's position, which is more than half a percent of it.
    for (const row of rows.filter((r) => r.expected >= 3)) {
      const off = Math.min(Math.abs(row.measured - row.expected), Math.abs(row.measured - row.withTrailing)) / row.expected;
      expect(off, `${row.text}: ${row.measured} on screen against ${row.expected} described`).toBeLessThanOrEqual(0.005);
    }
  });

  test("Print PDF goes down this device's own path", async ({ page }, testInfo) => {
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
    await page.goto(PAGE);
    const button = page.getByRole("button", PRINT_BUTTON);
    await expect(button).toBeVisible();
    await expect(button).toHaveText("Print PDF");

    if (testInfo.project.name === "android") {
      // Android cannot show a PDF in a tab, so it downloads and prints from the phone's own viewer.
      const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
      expect(download.suggestedFilename()).toMatch(/-order-form\.pdf$/);
    } else if (testInfo.project.name === "iphone") {
      const [tab] = await Promise.all([page.waitForEvent("popup"), button.click()]);
      await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from" }).toMatch(/^blob:/);
      const blobs = await page.evaluate(async () => {
        const recorded = (window as unknown as { __blobs: Blob[] }).__blobs;
        return Promise.all(recorded.map(async (blob) => ({ type: blob.type, head: await blob.slice(0, 5).text() })));
      });
      expect(blobs.some((blob) => blob.type === "application/pdf" && blob.head === "%PDF-")).toBe(true);
      // The browser's own print is never called on an iPhone: a Home Screen app ignores it.
      expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(0);
      await tab.close();
    } else {
      await button.click();
      const frame = page.locator("iframe[data-print-pdf]");
      await expect(frame).toHaveCount(1);
      const pdf = await frame.evaluate(async (el) => {
        const bytes = new Uint8Array(await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer());
        return new TextDecoder("latin1").decode(bytes);
      });
      expect(pdf.slice(0, 5)).toBe("%PDF-");
      expect(pdf.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(1);
      expect(pdf).toContain("/FontFile2");
      expect(pdf.match(/\/URI \(https:\/\/www\.ShaperAssistant\.com\)/g)).toHaveLength(1);
      const box = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
      if (!box) throw new Error("the PDF has no MediaBox");
      expect(Number(box[1])).toBeCloseTo(595.28, 1);
      expect(Number(box[2])).toBeCloseTo(792, 1);
    }
    // The label comes back once the PDF has been handed over.
    await expect(button).toHaveText("Print PDF");
  });
});
