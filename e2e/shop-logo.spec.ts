import { expect, test, type Locator, type Page } from "@playwright/test";
import { BRAND_STAND_IN_SAVE_COOKIE } from "../lib/brand/brand-stand-in";
import { BRAND_FIXTURE_LOGOS, brandFixtureLogo } from "../lib/brand/__fixtures__/brand-fixture-logos";
import { OPEN_BOARD_STORAGE_KEY } from "../lib/models/open-board";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { SHOP_LOGO_HEIGHT, SHOP_LOGO_MAX_WIDTH, shopLogoBox } from "../lib/shop/shop-logo";
import { SHOP_STAND_IN_COUNT, shopStandInLogoBoardId, standInShopRows, type ShopStandInLogoCase } from "../lib/shop/shop-stand-in";
import { brandStandIn } from "./helpers/brand";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { openAppSettings } from "./helpers/settings";
import { openShopCard, quietShopPage, shopCards, shopStandIn } from "./helpers/shop";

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

/** The stand-in viewer's own board: the recipe marked own (seen as theirs only when the Shop cookie signs them in). */
function ownRow() {
  const row = standInShopRows(SHOP_STAND_IN_COUNT).find((r) => r.own);
  if (!row) throw new Error("no own stand-in board");
  return row;
}

/** Opens a board from the home shelf by name and waits for the full board (and with it any logo) to land. */
async function openBoard(page: Page, name: string): Promise<Locator> {
  await page.goto("/");
  await expect(shopCards(page)).toHaveCount(SHOP_STAND_IN_COUNT, { timeout: 30_000 });
  const preview = await openShopCard(page, name);
  await expect(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled({ timeout: 30_000 });
  return preview;
}

/** Opens a case's board (`shopStandInLogoBoardId`) from the home shelf. */
async function openCase(page: Page, c: ShopStandInLogoCase): Promise<Locator> {
  return openBoard(page, caseRow(c).name);
}

/** App Default Settings' COMMUNITY group on a fresh load, scrolled into view. */
async function openCommunity(page: Page): Promise<{ dialog: Locator; group: Locator }> {
  await page.goto("/design/outline");
  const dialog = await openAppSettings(page);
  const group = dialog.locator("[data-display-name-group]");
  await group.scrollIntoViewIfNeeded();
  return { dialog, group };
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
      // Plan 26-08: on this suite's development server the first visit to /shop builds it, and that build makes the server's
      // live reload reload the home page being left, which overtook this move on the iPhone ("interrupted by another
      // navigation to /"). A move overtaken that way is made again; a production build has no live reload.
      await expect(async () => {
        await page.goto(path);
        await expect(page).toHaveURL((url) => url.pathname === path, { timeout: 5_000 });
      }).toPass({ timeout: 60_000 });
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

test.describe("Show my logo in the Shop, in App Default Settings", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120_000);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  test("w1. a Pro with a logo: the box sits ticked under Display name, and unticking it takes the logo off their own board until ticked again", async ({ page }) => {
    test.slow();
    await shopStandIn(page, "pro");
    await brandStandIn(page, "wide");
    let { dialog, group } = await openCommunity(page);
    const field = group.locator("[data-brand-in-shop-field]");
    await expect(field).toHaveCount(1);
    await expect(field).toContainText(SHOP_COPY.logo.settingsLabel);
    await expect(group.getByText(SHOP_COPY.logo.settingsHelp, { exact: true })).toBeVisible();
    // Below the Display name field.
    const nameBox = (await group.locator("[data-display-name-field]").boundingBox())!;
    const switchBox = (await field.boundingBox())!;
    expect(switchBox.y).toBeGreaterThan(nameBox.y + nameBox.height);
    const box = field.getByRole("checkbox");
    await expect(box).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    let preview = await openBoard(page, ownRow().name);
    await expect(preview.locator("[data-shop-preview-logo]")).toBeVisible();

    // Untick: kept across a reload; the own board shows no logo, while another Pro's still shows theirs.
    ({ dialog, group } = await openCommunity(page));
    await group.locator("[data-brand-in-shop-field]").getByRole("checkbox").click();
    await expect(group.locator("[data-brand-in-shop-field]")).toHaveAttribute("data-brand-in-shop-field", "idle", { timeout: 60_000 });
    await expect(group.locator("[data-brand-in-shop-field]").getByRole("checkbox")).toHaveAttribute("aria-checked", "false");
    ({ dialog, group } = await openCommunity(page));
    await expect(group.locator("[data-brand-in-shop-field]").getByRole("checkbox")).toHaveAttribute("aria-checked", "false");
    preview = await openBoard(page, ownRow().name);
    await expect(preview.locator("[data-shop-preview-logo]")).toHaveCount(0);
    preview = await openCase(page, "shown");
    await expect(preview.locator("[data-shop-preview-logo]")).toBeVisible();

    // Tick again: the logo is back.
    ({ dialog, group } = await openCommunity(page));
    await group.locator("[data-brand-in-shop-field]").getByRole("checkbox").click();
    await expect(group.locator("[data-brand-in-shop-field]")).toHaveAttribute("data-brand-in-shop-field", "idle", { timeout: 60_000 });
    preview = await openBoard(page, ownRow().name);
    await expect(preview.locator("[data-shop-preview-logo]")).toBeVisible();
  });

  test("w2. a Pro with no paper logo sees no switch", async ({ page }) => {
    await shopStandIn(page, "pro");
    await brandStandIn(page, "lines-only");
    const { group } = await openCommunity(page);
    await expect(group).toHaveCount(1);
    await expect(group.locator("[data-brand-in-shop-field]")).toHaveCount(0);
  });

  test("w3. a free shaper sees no switch", async ({ page }) => {
    await shopStandIn(page, "free");
    const { group } = await openCommunity(page);
    await expect(group).toHaveCount(1);
    await expect(group.locator("[data-brand-in-shop-field]")).toHaveCount(0);
  });

  test("w4. signed out: no COMMUNITY group and so no switch", async ({ page }) => {
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    await expect(dialog.locator("[data-display-name-group]")).toHaveCount(0);
    await expect(dialog.locator("[data-brand-in-shop-field]")).toHaveCount(0);
  });

  test("w5. a save the server declines says so in the warning line", async ({ page }) => {
    await shopStandIn(page, "pro");
    await brandStandIn(page, "wide");
    const baseURL = test.info().project.use.baseURL!;
    await page.context().addCookies([{ name: BRAND_STAND_IN_SAVE_COOKIE, value: "refuse", url: baseURL }]);
    const { group } = await openCommunity(page);
    await group.locator("[data-brand-in-shop-field]").getByRole("checkbox").click();
    const status = group.locator("[data-brand-in-shop-status]");
    await expect(status).toBeVisible({ timeout: 30_000 });
    await expect(status).toHaveText(SHOP_COPY.logo.saveFailed);
    expect(await status.getAttribute("class")).toContain("text-surf-warning-ink");
  });
});
