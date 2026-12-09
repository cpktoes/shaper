import { expect, test } from "@playwright/test";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { BRAND_STAND_IN_COOKIE } from "../../lib/brand/brand-stand-in";
import { YOUR_BRAND_COPY } from "../../components/brand/your-brand-copy";
import { THREE_D_COPY } from "../../components/3d/three-d-copy";
import { openAppSettings } from "../helpers/settings";

/**
 * Production-build proof (Phase 19, D-02, T-19-01) that runs against a real `next start`, never the dev server — the same
 * reason `e2e/prod/test-rack.spec.ts` exists.
 *
 * The premium stand-in (a fixture brand handed to a signed-out visitor, so the browser suite can see a premium shaper's
 * order form) is dead in a production build: `playwright.prod.config.ts` strips the dev-only flag, and `lib/brand-server.ts`
 * reads the literal `process.env.NODE_ENV`, which Next inlines as "production" at build time. So even with the stand-in's
 * cookie set, SUMMARY's page 1 keeps today's wordmark and draws nothing of a brand, and App Default Settings' YOUR BRAND
 * shows the locked line a free shaper sees (19-06), and the 3D page's Export STEP File is the free shaper's greyed button
 * with its one premium line (Phase 20, D-15).
 */

async function dismissPhoneBanners(page: import("@playwright/test").Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

test.describe("the premium stand-in (production build)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissPhoneBanners(page);
  });

  test("the stand-in's cookie changes nothing: page 1 keeps today's wordmark", async ({ page }) => {
    test.setTimeout(90_000);
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("the Playwright project has no baseURL");
    await page.context().addCookies([{ name: BRAND_STAND_IN_COOKIE, value: "wide", url: baseURL }]);

    await page.goto("/design/summary");
    const first = page.locator("svg[data-sheet-page]").first();
    await expect(first).toBeVisible({ timeout: 60_000 });
    await expect(first.locator('[data-sheet-part="logo"]')).toHaveCount(1);
    await expect(first.locator('[data-sheet-part="logo-box"]')).toHaveCount(1);
    await expect(first.locator('[data-sheet-part^="brand-"]')).toHaveCount(0);
  });

  test("the stand-in's cookie changes nothing: App Default Settings' YOUR BRAND stays locked", async ({ page }) => {
    test.setTimeout(90_000);
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("the Playwright project has no baseURL");
    await page.context().addCookies([{ name: BRAND_STAND_IN_COOKIE, value: "wide", url: baseURL }]);

    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    const section = dialog.locator("[data-app-settings-brand]");
    await expect(section.locator("[data-brand-locked]")).toHaveText(YOUR_BRAND_COPY.locked.notPremium);
    await expect(section.locator("input, button, svg, img")).toHaveCount(0);
  });

  test("the stand-in's cookie changes nothing: the 3D page's two CAD buttons stay locked (Phase 20, D-15)", async ({ page }) => {
    test.setTimeout(90_000);
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("the Playwright project has no baseURL");
    await page.context().addCookies([{ name: BRAND_STAND_IN_COOKIE, value: "wide", url: baseURL }]);

    await page.goto("/design/3d");
    const step = page.locator("[data-three-d-step]");
    const dxf = page.locator("[data-three-d-dxf]");
    await expect(step).toBeVisible({ timeout: 60_000 });
    await expect(step).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(dxf).toHaveText(THREE_D_COPY.exportDxfButton);
    for (const button of [step, dxf]) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
      await expect(button).toHaveAttribute("aria-describedby", "three-d-cad-locked");
    }
    // One line for the pair, and no status lines.
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveCount(1);
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveText(THREE_D_COPY.exportCadLocked);
    await expect(page.locator("[data-three-d-cad-export] [role='status']")).toHaveCount(0);
  });
});
