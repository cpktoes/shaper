import { expect, test } from "@playwright/test";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { BRAND_STAND_IN_COOKIE } from "../../lib/brand/brand-stand-in";
import { LONG_SHEET_LOCKED_CAPTION } from "../../lib/geometry/template";
import { routeRequestsOf } from "../helpers/pro-files";

/**
 * Production-build proof (Phase 20, R4, D-15; T-20-03) that runs against a real `next start`, never the dev server — the
 * reason `e2e/prod/brand-stand-in.spec.ts` exists, and its shape.
 *
 * The premium stand-in (the cookie that makes a signed-out visitor premium so the browser suite can see a premium
 * shaper's page) is dead in a production build: `playwright.prod.config.ts` strips the dev-only flag, and
 * `lib/brand-server.ts` reads the literal `process.env.NODE_ENV`, which Next inlines as "production" at build time. So
 * even with the cookie set, the Print Template window's fourth card, Full Sized Template - One Long Sheet, is the free
 * shaper's locked card with its one premium line. And since Phase 26, when the server makes the sheet, the window asks
 * the server for nothing.
 */

async function dismissPhoneBanners(page: import("@playwright/test").Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

test.describe("the One Long Sheet's card (production build)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissPhoneBanners(page);
  });

  test("the stand-in's cookie changes nothing: the Print Template window's One Long Sheet stays locked (Phase 20, D-15)", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("the Playwright project has no baseURL");
    await page.context().addCookies([{ name: BRAND_STAND_IN_COOKIE, value: "wide", url: baseURL }]);
    const asked = routeRequestsOf(page);

    await page.goto("/design/outline");
    const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
    await expect(trigger).toBeVisible({ timeout: 60_000 });
    const dialog = page.getByRole("dialog", { name: "Print Template" });
    // A tap that lands before React owns the button does nothing, so tap until the window opens.
    await expect(async () => {
      if (!(await dialog.isVisible())) await trigger.click();
      await expect(dialog).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });

    const card = dialog.locator('[data-export-card="long-sheet"]');
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("aria-disabled", "true");
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await expect(card).toContainText(LONG_SHEET_LOCKED_CAPTION);
    await expect(dialog.getByRole("group", { name: "Paper size" })).toBeVisible();
    // Phase 26: no request to the route that makes Pro files was sent.
    expect(asked).toHaveLength(0);
  });
});
