import { expect, test, type Locator, type Page } from "@playwright/test";
import { brandFixtureLogo } from "../lib/brand/__fixtures__/brand-fixture-logos";
import { KONTOES_LINES, SALT_LINE_LINES } from "../lib/brand/brand-stand-in";
import { brandStandIn } from "./helpers/brand";
import {
  clean,
  dismissChrome,
  instructionsPreference,
  partsOn,
  pdfLinks,
  pdfPageCount,
  printedPdf,
  sheetPages,
  SITE_LINK,
} from "./helpers/sheet-pages";

/**
 * A premium shaper's brand on SUMMARY's page 1 (Phase 19, R2, R5). The suite runs signed out, so a premium shaper is played
 * by the dev-only stand-in (`e2e/helpers/brand.ts`): the server hands the page a fixture brand through the real handoff and
 * provider, and page 1's logo box draws the shaper's logo (part `brand-logo`) and their five lines in place of the
 * wordmark (part `logo`). Without the stand-in, a premium shaper with no logo, or a brand that could not be read, the page
 * is today's. Every page's foot reads `Made with` before the address either way (Phase 27, D-26).
 */

const LINE_PARTS = [
  ["brand-name", SALT_LINE_LINES.name],
  ["brand-phone", SALT_LINE_LINES.phone],
  ["brand-address-1", SALT_LINE_LINES.address1],
  ["brand-address-2", SALT_LINE_LINES.address2],
  ["brand-contact", SALT_LINE_LINES.contact],
] as const;

async function openSummary(page: Page): Promise<Locator> {
  await dismissChrome(page);
  await instructionsPreference(page, false);
  await page.goto("/design/summary");
  await expect(sheetPages(page)).toHaveCount(2);
  return sheetPages(page).nth(0);
}

/**
 * A part's box as the DOM reports it. Not Playwright's `boundingBox()`, which in WebKit gives one stale box for every piece of
 * SVG text on a page.
 */
async function box(locator: Locator) {
  const b = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  if (b.width === 0 && b.height === 0) throw new Error("no bounding box");
  return b;
}

/** How many parts on a page have a name starting `brand-`. */
function brandParts(sheet: Locator): Locator {
  return sheet.locator('[data-sheet-part^="brand-"]');
}

test.describe("a premium shaper's brand on SUMMARY's page 1", () => {
  test("a wide logo prints across the top of the logo box with the five lines under it", async ({ page }) => {
    await brandStandIn(page, "wide");
    const first = await openSummary(page);
    const logo = partsOn(first, "brand-logo");
    await expect(logo).toHaveCount(1);
    expect(await logo.getAttribute("href")).toMatch(/^data:image\/png;base64,/);
    for (const [part, words] of LINE_PARTS) {
      await expect(partsOn(first, part)).toHaveCount(1);
      expect(clean(await partsOn(first, part).textContent())).toBe(words);
    }
    await expect(partsOn(first, "logo-box")).toHaveCount(1);
    await expect(partsOn(first, "logo")).toHaveCount(0);

    // Everything the brand draws stands inside the logo box.
    const b = await box(partsOn(first, "logo-box"));
    for (const part of ["brand-logo", ...LINE_PARTS.map(([name]) => name)]) {
      const p = await box(partsOn(first, part));
      expect(p.x, `${part} left`).toBeGreaterThanOrEqual(b.x - 0.5);
      expect(p.x + p.width, `${part} right`).toBeLessThanOrEqual(b.x + b.width + 0.5);
      expect(p.y, `${part} top`).toBeGreaterThanOrEqual(b.y - 0.5);
      expect(p.y + p.height, `${part} bottom`).toBeLessThanOrEqual(b.y + b.height + 0.5);
    }
    // Logo on Top: the name stands under the logo.
    const l = await box(logo);
    const name = await box(partsOn(first, "brand-name"));
    expect(name.y).toBeGreaterThanOrEqual(l.y + l.height - 0.5);
  });

  test("the printed PDF carries the logo with its see-through background", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's print frame is the one whose bytes are read here");
    await brandStandIn(page, "wide");
    await openSummary(page);
    const pdf = await printedPdf(page);
    expect(pdf).toContain("/SMask");
  });

  test("a square logo prints at the left with the lines beside it", async ({ page }) => {
    await brandStandIn(page, "square");
    const first = await openSummary(page);
    const logo = partsOn(first, "brand-logo");
    await expect(logo).toHaveCount(1);
    const l = await box(logo);
    expect(l.width, "no wider than tall").toBeLessThanOrEqual(l.height * 1.01);
    const phone = await box(partsOn(first, "brand-phone"));
    expect(phone.x, "the lines stand right of the logo").toBeGreaterThan(l.x + l.width);
    await expect(partsOn(first, "logo")).toHaveCount(0);
  });

  test("page 2's strip carries the shaper's logo and every page's foot credits Shaper Assistant (D-12, D-13)", async ({ page }) => {
    await brandStandIn(page, "wide");
    await openSummary(page);
    const second = sheetPages(page).nth(1);
    await expect(partsOn(second, "strip-brand-logo")).toHaveCount(1);
    expect(await partsOn(second, "strip-brand-logo").getAttribute("href")).toMatch(/^data:image\/png;base64,/);
    await expect(partsOn(second, "strip-logo")).toHaveCount(0);
    for (const index of [0, 1]) {
      const sheet = sheetPages(page).nth(index);
      await expect(partsOn(sheet, "page-mark-credit")).toHaveCount(1);
      expect(clean(await partsOn(sheet, "page-mark-credit").textContent())).toBe("Made with");
      await expect(partsOn(sheet, "page-mark-site")).toHaveCount(1);
    }
  });

  test("a branded PDF still has one link on each page, all to the site", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's print frame is the one whose bytes are read here");
    await brandStandIn(page, "wide");
    await openSummary(page);
    const pdf = await printedPdf(page);
    expect(pdfPageCount(pdf)).toBe(2);
    const addresses = pdfLinks(pdf);
    expect(addresses).toHaveLength(2);
    for (const address of addresses) expect(address.toLowerCase().replace(/\/$/, "")).toBe(SITE_LINK.toLowerCase());
  });

  test("a long address beside a square logo prints whole, the block drawn smaller, never cut (D-25, fast 229)", async ({ page }) => {
    await brandStandIn(page, "square-long");
    const first = await openSummary(page);
    expect(clean(await partsOn(first, "brand-address-1").textContent())).toBe(KONTOES_LINES.address1);
    expect(clean(await partsOn(first, "brand-name").textContent())).toBe(KONTOES_LINES.name);
    for (const part of ["brand-name", "brand-phone", "brand-address-1", "brand-address-2", "brand-contact"]) {
      expect(await partsOn(first, part).textContent()).not.toContain("…");
    }
  });

  test("a free visitor's strip keeps the wordmark, and every page's foot has the credit too (Phase 27, D-26)", async ({ page }) => {
    await openSummary(page);
    await expect(partsOn(sheetPages(page).nth(1), "strip-logo")).toHaveCount(1);
    for (const index of [0, 1]) {
      await expect(partsOn(sheetPages(page).nth(index), "page-mark-credit")).toHaveCount(1);
      expect(clean(await partsOn(sheetPages(page).nth(index), "page-mark-credit").textContent())).toBe("Made with");
    }
    await expect(page.locator('[data-sheet-part="strip-brand-logo"]')).toHaveCount(0);
  });

  test("with a wall logo stored too, page 1 prints the paper logo, never the wall logo (D-26)", async ({ page }) => {
    await brandStandIn(page, "wide-white-wall");
    const first = await openSummary(page);
    const logo = partsOn(first, "brand-logo");
    await expect(logo).toHaveCount(1);
    expect(await logo.getAttribute("href")).toBe(brandFixtureLogo("wide").src);
    expect(await logo.getAttribute("href")).not.toBe(brandFixtureLogo("wallWhite").src);
  });

  for (const [name, choice] of [
    ["lines typed but no logo", "lines-only"],
    ["only a wall logo", "wall-only"],
    ["a brand that could not be read", "unreadable"],
    ["a free visitor", null],
  ] as const) {
    test(`${name} gets today's page 1, the wordmark and nothing of a brand`, async ({ page }) => {
      if (choice) await brandStandIn(page, choice);
      const first = await openSummary(page);
      await expect(partsOn(first, "logo")).toHaveCount(1);
      await expect(partsOn(first, "logo-box")).toHaveCount(1);
      await expect(brandParts(first)).toHaveCount(0);
    });
  }
});
