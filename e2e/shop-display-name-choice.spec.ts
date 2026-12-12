import { expect, test, type Locator, type Page } from "@playwright/test";
import { COMMUNITY_STAND_IN_DEFAULT_NAME } from "../lib/shop/shop-stand-in";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { brandStandIn } from "./helpers/brand";
import { displayNameDialog, noDisplayName, projectName } from "./helpers/display-name";
import { openAppSettings } from "./helpers/settings";
import { quietShopPage, shopStandIn } from "./helpers/shop";

/**
 * Every signed-in shaper picks a display name, once (Phase 21, plan 21-11; D-36, D-38, D-40; UI-SPEC § K, "Amended
 * 2026-12-12"). The suite runs signed out on fake Clerk keys, so the Shop stand-in's `free` / `pro` / `founder` cookie
 * plays a signed-in shaper, and the no-name cookie (`noDisplayName`) plays one who has not picked a name yet — every other
 * stand-in session starts with `COMMUNITY_STAND_IN_DEFAULT_NAME`, so no other spec ever meets the dialog. Every name a
 * case saves comes from `projectName`, so the three projects, a rerun and a repeat never meet each other's names. Proved
 * on all three projects.
 */

const COPY = SHOP_COPY.displayNameChoice;

/** App Default Settings' Display name box, opened on the current page. */
async function settingsField(page: Page): Promise<Locator> {
  const settings = await openAppSettings(page);
  const group = settings.locator("[data-display-name-group]");
  await group.scrollIntoViewIfNeeded();
  return group.locator("[data-display-name-field]");
}

/** Waits until the last Settings save has had its answer from the server. */
async function landed(page: Page): Promise<void> {
  await expect(page.locator("[data-display-name-status]")).toHaveAttribute("data-display-name-status", "", { timeout: 60_000 });
}

test.describe("Pick a display name", () => {
  test.beforeEach(async ({ page }) => {
    await quietShopPage(page);
  });

  for (const viewer of ["free", "pro", "founder"] as const) {
    test(`a ${viewer} shaper who already has a name never meets the dialog`, async ({ page }) => {
      await shopStandIn(page, viewer);
      if (viewer === "pro") await brandStandIn(page, "wide");
      await page.goto("/");
      // App Default Settings opens, so nothing modal covers the page.
      const field = await settingsField(page);
      await expect(field).toHaveValue(COMMUNITY_STAND_IN_DEFAULT_NAME);
      await expect(displayNameDialog(page)).toHaveCount(0);
    });
  }

  test("a shaper with no name is asked once, saves one, and is never asked again", async ({ page }, testInfo) => {
    test.slow();
    await shopStandIn(page, "free");
    await noDisplayName(page);
    await page.goto("/");
    const dialog = displayNameDialog(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(COPY.dialogTitle, { exact: true })).toBeVisible();
    await expect(dialog.getByText(COPY.dialogLead, { exact: true })).toBeVisible();

    const name = projectName(testInfo, "Swell Rider");
    await dialog.locator("[data-display-name-dialog-field]").fill(name);
    await dialog.locator("[data-display-name-dialog-save]").click();
    await expect(dialog).toHaveCount(0);

    const field = await settingsField(page);
    await expect(field).toHaveValue(name);

    await page.reload();
    await expect(await settingsField(page)).toHaveValue(name);
    await expect(displayNameDialog(page)).toHaveCount(0);
  });
});
