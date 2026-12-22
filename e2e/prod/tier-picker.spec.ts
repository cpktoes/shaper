import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { TIER_VIEW_COOKIE } from "../../lib/entitlements/reader";
import { YOUR_BRAND_COPY } from "../../components/brand/your-brand-copy";
import { THREE_D_COPY } from "../../components/3d/three-d-copy";
import { openAppSettings } from "../helpers/settings";

/**
 * Production-build proof (Phase 25, D-05, T-25-02, T-25-23) that runs against a real `next start`, never the dev
 * server — the same reason `e2e/prod/brand-stand-in.spec.ts` exists.
 *
 * The founder's "See the app as" row (`components/tier-picker.tsx`) shows him the app as any tier before the tiers go
 * live. It must never exist on the live site, in three ways at once:
 *
 * - No row: App Default Settings draws no `[data-tier-picker]`.
 * - No effect: the picker's cookie set to `high` changes nothing. `lib/entitlements-server.ts` reads the literal
 *   `process.env.NODE_ENV`, which Next inlines as "production" at build time, and answers before the cookie is ever
 *   opened. So YOUR BRAND keeps the free shaper's locked line, the 3D page's CAD buttons stay greyed, and SUMMARY's
 *   first page keeps today's wordmark.
 * - No code: the dialog loads the row lazily behind that same literal check, so the build leaves it out. Every `.js`
 *   file under `.next/static` (what a browser downloads) is read and none may carry the row's marker; a control marker
 *   that IS in the build (`data-app-settings-brand`) and a file count prove the scan reads real bundles.
 *
 * `next start` loads this machine's own Development settings, and the founder's Development settings may turn the
 * picker's own setting (`SHAPER_TIER_PICKER`) on for this local server. That is exactly why this spec is a real test
 * of the build-time guard, rather than of a setting that happens to be missing.
 */

async function dismissPhoneBanners(page: Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

async function pickHighTier(page: Page) {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: TIER_VIEW_COOKIE, value: "high", url: baseURL }]);
}

/** Every `.js` file under a folder, however deep. */
function javascriptFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...javascriptFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".js")) found.push(full);
  }
  return found;
}

test.describe("See the app as (production build)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissPhoneBanners(page);
  });

  test("tpp1. with the picker's cookie set to high, App Default Settings has no row and YOUR BRAND stays locked", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    await pickHighTier(page);
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    const section = dialog.locator("[data-app-settings-brand]");
    await expect(section.locator("[data-brand-locked]")).toHaveText(YOUR_BRAND_COPY.locked.notPremium);
    await expect(dialog.locator("[data-tier-picker]")).toHaveCount(0);
    await expect(dialog.getByText("SEE THE APP AS")).toHaveCount(0);

    const dir = process.env.TIER_PICTURES_DIR;
    if (dir && testInfo.project.name === "desktop") {
      // Scrolled to the foot, where the row would sit after YOUR BRAND on the founder's dev server.
      await dialog.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      await expect(section).toBeInViewport();
      await page.screenshot({ path: path.join(dir, "prod-no-picker.png") });
    }
  });

  test("tpp2. with the same cookie, the 3D page's CAD buttons stay locked and SUMMARY keeps today's wordmark", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await pickHighTier(page);

    await page.goto("/design/3d");
    const step = page.locator("[data-three-d-step]");
    await expect(step).toBeVisible({ timeout: 60_000 });
    await expect(step).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(step).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveText(THREE_D_COPY.exportCadLocked);

    await page.goto("/design/summary");
    const first = page.locator("svg[data-sheet-page]").first();
    await expect(first).toBeVisible({ timeout: 60_000 });
    await expect(first.locator('[data-sheet-part="logo"]')).toHaveCount(1);
    await expect(first.locator('[data-sheet-part^="brand-"]')).toHaveCount(0);
  });

  test("tpp3. no file a browser downloads carries the row's code", async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the built files are the same for every device; read them once");
    const root = path.dirname(testInfo.config.configFile ?? path.join(process.cwd(), "playwright.prod.config.ts"));
    const files = javascriptFiles(path.join(root, ".next", "static"));
    const withPicker: string[] = [];
    let withControl = 0;
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      if (text.includes("data-tier-picker")) withPicker.push(path.relative(root, file));
      if (text.includes("data-app-settings-brand")) withControl += 1;
    }
    console.log(`tier picker scan: ${files.length} files read, control marker in ${withControl}, picker marker in ${withPicker.length}`);
    // The scan read the real build: many files, and the settings dialog's own brand marker among them.
    expect(files.length).toBeGreaterThan(10);
    expect(withControl).toBeGreaterThan(0);
    // And the picker's marker is in none of them.
    expect(withPicker).toEqual([]);
  });
});
