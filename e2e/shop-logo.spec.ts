import { expect, test, type Locator, type Page } from "@playwright/test";
import { BRAND_FIXTURE_LOGOS } from "../lib/brand/__fixtures__/brand-fixture-logos";
import { shopLogoBox } from "../lib/shop/shop-logo";
import { SHOP_STAND_IN_COUNT, shopStandInLogoBoardId, standInShopRows, type ShopStandInLogoCase } from "../lib/shop/shop-stand-in";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { openShopCard, quietShopPage, shopCards } from "./helpers/shop";

/**
 * A Pro shaper's logo on the Shop preview of their public boards (Phase 21, plan 21-10, D-30 to D-34): the logo shown
 * beside "Shaped by …", every way it stays away, and the shaper's own `Show my logo in the Shop` switch. Every board is
 * the dev-only Shop stand-in's, found by its logo case (`shopStandInLogoBoardId`), never by a typed name.
 */

/** The stand-in board carrying this logo case, as the shelf reads it. */
function caseRow(c: ShopStandInLogoCase) {
  const id = shopStandInLogoBoardId(c);
  const row = standInShopRows(SHOP_STAND_IN_COUNT).find((r) => r.id === id);
  if (!row) throw new Error(`no stand-in row for ${c}`);
  return row;
}

/** Opens a case's board from the home shelf and waits for the full board (and with it any logo) to land. */
async function openCase(page: Page, c: ShopStandInLogoCase): Promise<Locator> {
  await page.goto("/");
  await expect(shopCards(page)).toHaveCount(SHOP_STAND_IN_COUNT, { timeout: 30_000 });
  const preview = await openShopCard(page, caseRow(c).name);
  await expect(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled({ timeout: 30_000 });
  return preview;
}

test.describe("a Pro shaper's logo on the Shop preview", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  test("l1. the shown board: the wide logo, 32 tall, left of Shaped by in the same row, a PNG data URL", async ({ page }) => {
    const preview = await openCase(page, "shown");
    const row = caseRow("shown");
    const logo = preview.locator("[data-shop-preview-logo]");
    await expect(logo).toBeVisible();
    const expected = shopLogoBox(BRAND_FIXTURE_LOGOS.wide);
    const box = (await logo.boundingBox())!;
    expect(Math.abs(box.height - expected.height)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(box.width - expected.width)).toBeLessThanOrEqual(0.5);
    await expect(logo).toHaveAttribute("alt", row.displayName!);
    expect(await logo.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
    const shapedBy = (await preview.locator("[data-shop-preview-shaped-by]").boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(shapedBy.x);
    expect(Math.abs(box.y + box.height / 2 - (shapedBy.y + shapedBy.height / 2))).toBeLessThanOrEqual(2);
  });
});
