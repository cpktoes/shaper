import { expect, test, type Page } from "@playwright/test";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { SHOP_COPY } from "../../lib/shop/shop-copy";
import { SHOP_STAND_IN_COOKIE, type ShopStandInChoice } from "../../lib/shop/shop-stand-in";
import { openAppSettings } from "../helpers/settings";

/**
 * Production-build proof (Phase 21, D-22, T-21-03) that runs against a real `next start`, never the dev server — the same
 * reason `e2e/prod/brand-stand-in.spec.ts` and `e2e/prod/test-rack.spec.ts` exist.
 *
 * The Community Board Shop's stand-in (twenty made-up boards, a made-up signed-in shaper, a made-up founder, a made-up
 * failure, a made-up 51-board shelf) is dead on the live site. What THIS spec proves is the first of its two locks:
 * `playwright.prod.config.ts` strips the dev-only `SHAPER_SHOP_STAND_IN` flag, so under `next start` the flag is simply
 * absent. With the flag absent and the stand-in's cookie set to each of its values, a visitor sees only what the real
 * database holds — no board whose id starts `stand-in-shop-`, no made-up error, no made-up founder's Hide button, no
 * COMMUNITY group in App Default Settings for a visitor who is not signed in, and a page number past the end lands on a
 * page that exists. Every case here would pass just the same if the `NODE_ENV` comparison were deleted.
 *
 * The second lock — `lib/shop-stand-in-server.ts` and `lib/community-server.ts` read the literal `process.env.NODE_ENV`,
 * which Next inlines as "production" at build time, so even a flag set by mistake on the live site changes nothing — is
 * proven by `lib/shop-stand-in-server.test.ts` (the flag "1", the founder's cookie and NODE_ENV production, through the
 * real server files) beside the pure table in `lib/shop/shop-stand-in.test.ts`, and the literal form is pinned by
 * `lib/shop/shop-stand-in.test.ts`'s boundary tests. This file does not claim it.
 *
 * The real read runs against the development branch the machine's own environment points at, which can hold any number
 * of public boards (a "Reset from parent" copies production's across), so every case below is written to hold whether the
 * Shop is empty, fits one page or fills several.
 */

async function dismissPhoneBanners(page: Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

async function playStandIn(page: Page, choice: ShopStandInChoice) {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: SHOP_STAND_IN_COOKIE, value: choice, url: baseURL }]);
}

const STAND_IN_CARDS = '[data-shop-card-id^="stand-in-shop-"]';

test.describe("the Shop's stand-in (production build)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissPhoneBanners(page);
  });

  test("the cookie `many` changes nothing: no stand-in board on the home page or on /shop", async ({ page }) => {
    test.setTimeout(90_000);
    await playStandIn(page, "many");

    await page.goto("/");
    await expect(page.locator("[data-shop-section]").first()).toBeAttached({ timeout: 60_000 });
    await expect(page.locator(STAND_IN_CARDS)).toHaveCount(0);

    await page.goto("/shop");
    await expect(page.locator("[data-shop-page]")).toBeAttached({ timeout: 60_000 });
    await expect(page.locator(STAND_IN_CARDS)).toHaveCount(0);
  });

  test("the cookie `error` changes nothing: the real read ran, so /shop shows no made-up failure", async ({ page }) => {
    test.setTimeout(90_000);
    await playStandIn(page, "error");

    await page.goto("/shop");
    await expect(page.locator("[data-shop-page]")).toBeAttached({ timeout: 60_000 });
    await expect(page.locator("[data-shop-error]")).toHaveCount(0);
    // Either real boards or the honest empty line: the read itself happened.
    await expect(page.locator("[data-shop-grid], [data-shop-empty]").first()).toBeAttached();
  });

  test("the cookie `founder` changes nothing: a visitor never gets the founder's Hide button", async ({ page }) => {
    test.setTimeout(90_000);
    await playStandIn(page, "founder");

    await page.goto("/shop");
    await expect(page.locator("[data-shop-page]")).toBeAttached({ timeout: 60_000 });
    const cards = page.locator("[data-shop-card]");
    if ((await cards.count()) > 0) {
      await cards.first().click();
      await expect(page.locator("[data-shop-preview]")).toBeVisible({ timeout: 60_000 });
      await expect(page.locator("[data-shop-preview-hide]")).toHaveCount(0);
    } else {
      await expect(page.locator("[data-shop-empty]")).toBeVisible();
    }
  });

  test("the cookie `founder` changes nothing: /shop and /shop#hidden carry no Hidden boards section (quick 261213-363)", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await playStandIn(page, "founder");

    for (const address of ["/shop", "/shop#hidden"]) {
      await page.goto(address);
      await expect(page.locator("[data-shop-page]")).toBeAttached({ timeout: 60_000 });
      await expect(page.locator("[data-shop-hidden]")).toHaveCount(0);
      await expect(page.getByText(SHOP_COPY.hidden.heading, { exact: true })).toHaveCount(0);
      await expect(page.locator("[data-shop-preview-unhide]")).toHaveCount(0);
    }
  });

  test("the cookie `free` changes nothing: App Default Settings has no COMMUNITY group", async ({ page }) => {
    test.setTimeout(90_000);
    await playStandIn(page, "free");

    await page.goto("/");
    const dialog = await openAppSettings(page);
    await expect(dialog.locator("[data-display-name-group]")).toHaveCount(0);
  });

  test("a page number past the end lands on a page that exists", async ({ page }) => {
    test.setTimeout(90_000);
    await playStandIn(page, "many");

    await page.goto("/shop?page=999");
    await expect(page.locator("[data-shop-page]")).toBeAttached({ timeout: 60_000 });
    // The clamp, not a page number: however many public boards the development branch holds, the address lands on the
    // LAST page — the figure the pager itself prints ("Page 2 of 2"), or page 1 when the Shop fits one page and draws no
    // pager (the read failing would leave 999 in the address and fail this on purpose).
    await expect(page.locator("[data-shop-error]")).toHaveCount(0);
    await expect(page).toHaveURL(/\/shop(\?page=\d+)?$/);
    const pager = page.locator("[data-shop-page-of]");
    const lastPage = (await pager.count()) > 0 ? Number(/of (\d+)/.exec((await pager.textContent()) ?? "")?.[1]) : 1;
    const landed = Number(new URL(page.url()).searchParams.get("page") ?? "1");
    expect(landed).toBe(lastPage);
    expect(landed).toBeLessThan(999);
  });
});
