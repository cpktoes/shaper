import { expect, test } from "@playwright/test";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { expectEightTilesInMenu } from "./helpers/screens";
import { quietShopPage, shopCardBoxes, shopCards, shopStandIn } from "./helpers/shop";

/**
 * The Community Board Shop's View all page, `/shop` (Phase 21, 21-01): fifty boards a page, the page turner, Back to the
 * home page, a bad page number never an error, and the grid's columns on a phone and a computer. Every board is the
 * dev-only Shop stand-in's.
 */

/** Cards sharing the first card's row. */
async function firstRowCount(page: import("@playwright/test").Page): Promise<number> {
  const boxes = await shopCardBoxes(page);
  return boxes.filter((box) => Math.abs(box.y - boxes[0].y) < 1).length;
}

test.describe("the Community Board Shop's View all page", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  test("p1. the page is titled, goes Back to the home page, and its own box scrolls", async ({ page }) => {
    await page.goto("/shop");
    await expect(page).toHaveTitle(SHOP_COPY.page.title);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHOP_COPY.heading);
    await expect(page.locator("[data-shop-page]")).toContainText(SHOP_COPY.page.line);
    const back = page.getByRole("link", { name: SHOP_COPY.page.backLabel });
    await expect(back).toHaveAttribute("href", "/");
    await expect(back).toHaveText(SHOP_COPY.page.back);
    expect(await page.locator("[data-shop-page]").evaluate((el) => getComputedStyle(el).overflowY)).toBe("auto");
    // Twenty boards make one page: no page turner.
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    await expect(page.locator("[data-shop-pager]")).toHaveCount(0);
  });

  test("p2. fifty-one boards make two pages: fifty, then one; a page past the end goes to the last", async ({ page }) => {
    await shopStandIn(page, "many");
    await page.goto("/shop");
    await expect(shopCards(page)).toHaveCount(50, { timeout: 30_000 });
    const pager = page.locator("[data-shop-pager]");
    await expect(pager.locator("[data-shop-page-of]")).toHaveText(SHOP_COPY.page.pageOf(1, 2));
    await expect(pager.locator("[data-shop-previous]")).toHaveAttribute("aria-disabled", "true");
    await expect(pager.locator("[data-shop-next]")).toHaveAttribute("href", "/shop?page=2");

    await page.goto("/shop?page=2");
    await expect(shopCards(page)).toHaveCount(1, { timeout: 30_000 });
    await expect(pager.locator("[data-shop-page-of]")).toHaveText(SHOP_COPY.page.pageOf(2, 2));
    await expect(pager.locator("[data-shop-next]")).toHaveAttribute("aria-disabled", "true");
    await expect(pager.locator("[data-shop-previous]")).toHaveAttribute("href", "/shop?page=1");

    await page.goto("/shop?page=7");
    await expect(page).toHaveURL(/\/shop\?page=2$/);
    await expect(shopCards(page)).toHaveCount(1, { timeout: 30_000 });

    for (const address of ["/shop?page=0", "/shop?page=abc", "/shop?page=1&page=2"]) {
      await page.goto(address);
      expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(address);
      await expect(pager.locator("[data-shop-page-of]")).toHaveText(SHOP_COPY.page.pageOf(1, 2));
      await expect(shopCards(page)).toHaveCount(50);
    }
  });

  test("p3. an empty Shop shows its line, and a failed read its own", async ({ page }) => {
    await shopStandIn(page, "empty");
    await page.goto("/shop");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHOP_COPY.heading);
    await expect(page.locator("[data-shop-empty]")).toHaveText(SHOP_COPY.empty);
    await expect(page.locator("[data-shop-pager]")).toHaveCount(0);

    await shopStandIn(page, "error");
    await page.goto("/shop");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHOP_COPY.heading);
    await expect(page.locator("[data-shop-error]")).toHaveText(SHOP_COPY.error);
  });

  test("p4. the grid stands two a row on a phone (173-dot cards at 390, sketch 024), and ten on a 1600-dot computer", async ({ page }, testInfo) => {
    const sizes: [number, number, number][] =
      testInfo.project.name === "desktop"
        ? [[1600, 1000, 10]]
        : testInfo.project.name === "iphone"
          ? [
              [390, 844, 2],
              [320, 568, 2],
            ]
          : [];
    test.skip(sizes.length === 0, "the iPhone and the computer measure the grid");
    for (const [width, height, perRow] of sizes) {
      await page.setViewportSize({ width, height });
      await page.goto("/shop");
      await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
      expect(await firstRowCount(page), `${width} dots`).toBe(perRow);
      if (width === 390) expect(Math.abs((await shopCardBoxes(page))[0].width - 173)).toBeLessThanOrEqual(1);
    }
  });

  test("p5. the ☰ sheet still holds the eight screens, none of them the Shop", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "the ☰ sheet is the phone's top bar");
    await page.goto("/shop");
    await expectEightTilesInMenu(page, null);
  });
});
