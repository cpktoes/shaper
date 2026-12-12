import { expect, test, type Locator, type Page } from "@playwright/test";
import { BRAND_FIXTURE_LOGOS, brandFixtureLogo } from "../lib/brand/__fixtures__/brand-fixture-logos";
import { OPEN_BOARD_STORAGE_KEY } from "../lib/models/open-board";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { SHOP_LOGO_HEIGHT, SHOP_LOGO_MAX_WIDTH, shopLogoBox } from "../lib/shop/shop-logo";
import { SHOP_STAND_IN_COUNT, shopStandInLogoBoardId, standInShopRows, type ShopStandInLogoCase } from "../lib/shop/shop-stand-in";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { openAppSettings } from "./helpers/settings";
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

  for (const c of ["free", "lapsed", "off"] as const) {
    test(`l2. the ${c} board: no logo, no empty box, and no credit row unless there is a name`, async ({ page }) => {
      const preview = await openCase(page, c);
      await expect(preview.locator("[data-shop-preview-logo]")).toHaveCount(0);
      const credit = preview.locator("[data-shop-preview-credit]");
      if (caseRow(c).displayName === null) {
        await expect(credit).toHaveCount(0);
      } else {
        await expect(credit.locator("> *")).toHaveCount(1);
      }
    });
  }

  test("l3. the alone board (no display name): the logo stands alone, 32 tall at the tall logo's shape, with the plain alt", async ({ page }) => {
    const preview = await openCase(page, "alone");
    expect(caseRow("alone").displayName).toBeNull();
    const logo = preview.locator("[data-shop-preview-logo]");
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute("alt", SHOP_COPY.logo.alt);
    await expect(preview.locator("[data-shop-preview-shaped-by]")).toHaveCount(0);
    await expect(preview.locator("[data-shop-preview-credit] > *")).toHaveCount(1);
    const expected = shopLogoBox(BRAND_FIXTURE_LOGOS.tall);
    const box = (await logo.boundingBox())!;
    expect(Math.abs(box.height - SHOP_LOGO_HEIGHT)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(box.width - expected.width)).toBeLessThanOrEqual(0.5);
  });

  test("l4. the widest board: the very wide logo is capped at 160, and the long name stays inside the preview", async ({ page }) => {
    const preview = await openCase(page, "widest");
    const logo = preview.locator("[data-shop-preview-logo]");
    await expect(logo).toBeVisible();
    const box = (await logo.boundingBox())!;
    expect(Math.abs(box.width - SHOP_LOGO_MAX_WIDTH)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(box.height - shopLogoBox(BRAND_FIXTURE_LOGOS.veryWide).height)).toBeLessThanOrEqual(0.5);
    const dialog = (await preview.boundingBox())!;
    const name = (await preview.locator("[data-shop-preview-shaped-by]").boundingBox())!;
    expect(name.x + name.width).toBeLessThanOrEqual(dialog.x + dialog.width + 0.5);
  });

  test("l5. the home page and /shop carry no logo in their HTML", async ({ page }) => {
    const slices = (["wide", "tall", "veryWide"] as const).map((key) => {
      const src = brandFixtureLogo(key).src;
      const middle = Math.floor(src.length / 2);
      return src.slice(middle, middle + 64);
    });
    for (const path of ["/", "/shop"]) {
      await page.goto(path);
      await expect(shopCards(page).first()).toBeVisible({ timeout: 30_000 });
      const html = await page.content();
      for (const slice of slices) expect(html.includes(slice), `${path} holds a fixture logo`).toBe(false);
      expect(html).not.toContain("data:image/png;base64,");
    }
  });

  test("l6. on a computer the logo's arrival never makes the preview scroll", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's row of drawings is fitted to its own height");
    for (const c of ["shown", "free"] as const) {
      const preview = await openCase(page, c);
      if (c === "shown") await expect(preview.locator("[data-shop-preview-logo]")).toBeVisible();
      const body = preview.locator("[data-shop-preview-body]");
      await expect
        .poll(() => body.evaluate((el) => el.scrollHeight - el.clientHeight), { timeout: 10_000 })
        .toBeLessThanOrEqual(1);
    }
  });

  test("l7. Open as a Copy on the shown board: the kept board holds no logo", async ({ page }) => {
    const preview = await openCase(page, "shown");
    await expect(preview.locator("[data-shop-preview-logo]")).toBeVisible();
    await preview.locator("[data-shop-preview-open-copy]").click();
    await expect(page).toHaveURL(/\/design\/outline$/, { timeout: 30_000 });
    const kept = async () => page.evaluate((key) => window.localStorage.getItem(key), OPEN_BOARD_STORAGE_KEY);
    await expect.poll(async () => (await kept()) ?? "", { timeout: 30_000 }).toContain(caseRow("shown").id);
    expect(await kept()).not.toContain("data:image");
  });

  test("l8. in Slate the logo sits on a white plate", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one theme check carries the plate");
    await page.goto("/");
    const dialog = await openAppSettings(page);
    await dialog.locator('[data-theme-tile="slate"]').click();
    await expect(dialog.locator('[data-theme-tile="slate"]')).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(shopCards(page)).toHaveCount(SHOP_STAND_IN_COUNT, { timeout: 30_000 });
    const preview = await openShopCard(page, caseRow("shown").name);
    const logo = preview.locator("[data-shop-preview-logo]");
    await expect(logo).toBeVisible({ timeout: 30_000 });
    expect(await logo.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
  });
});
