import { expect, test, type Locator, type Page } from "@playwright/test";
import { SALT_LINE_LINES } from "../lib/brand/brand-stand-in";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { COMMUNITY_STAND_IN_DEFAULT_NAME } from "../lib/shop/shop-stand-in";
import { brandStandIn } from "./helpers/brand";
import { appSettingsRow, openAppSettings, openSettingsMenu } from "./helpers/settings";
import { quietShopPage, shopStandIn } from "./helpers/shop";

/**
 * The display name (Phase 21, plan 21-05; D-04, D-25; UI-SPEC § K, E14, E15, E20): App Default Settings' COMMUNITY group
 * with one Display name field, checked on the server against the blocked words, and offered a premium shaper's brand name.
 * The suite is signed out on fake Clerk keys, so the Shop stand-in's `free` / `pro` cookie plays a signed-in shaper, whose
 * name lives in the dev server's memory (`lib/community-server.ts`). Proved on all three projects.
 *
 * Since 21-11 (D-36) every signed-in shaper has a name: each stand-in session starts with
 * `COMMUNITY_STAND_IN_DEFAULT_NAME`, and clearing the box is refused, so the offer cases clear the box first. The dialog
 * that asks a shaper with no name for one is `shop-display-name-choice.spec.ts`'s.
 */

const COPY = SHOP_COPY.settings;

async function openCommunity(page: Page): Promise<{ dialog: Locator; group: Locator; field: Locator }> {
  await page.goto("/design/outline");
  const dialog = await openAppSettings(page);
  const group = dialog.locator("[data-display-name-group]");
  await expect(group).toHaveCount(1);
  await group.scrollIntoViewIfNeeded();
  return { dialog, group, field: group.locator("[data-display-name-field]") };
}

/** Waits until the last save has had its answer from the server (the field's status hook leaves `saving`). */
async function landed(page: Page): Promise<void> {
  await expect(page.locator("[data-display-name-status]")).toHaveAttribute("data-display-name-status", "", { timeout: 60_000 });
}

/**
 * Opens the pop-up again after a fresh load of the page, so what shows is what the server kept. Each test that calls it
 * loads the page two or three times, so it is marked slow: a busy machine takes most of the default 30 seconds per load.
 */
async function reopenAfterReload(page: Page): Promise<Locator> {
  await page.goto("about:blank");
  const { field } = await openCommunity(page);
  return field;
}

test.describe("COMMUNITY's Display name in App Default Settings", () => {
  test.beforeEach(async ({ page }) => {
    await quietShopPage(page);
  });

  test("a signed-out visitor sees no COMMUNITY group", async ({ page }) => {
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    await expect(dialog.locator("[data-app-settings-brand]")).toHaveCount(1);
    await expect(dialog.locator("[data-display-name-group]")).toHaveCount(0);
    await expect(dialog.getByText(COPY.label, { exact: true })).toHaveCount(0);
  });

  test("the group sits before YOUR BRAND with its label, the shaper's name in the field, and the help line", async ({ page }) => {
    await shopStandIn(page, "free");
    const { dialog, group, field } = await openCommunity(page);
    await expect(group.getByRole("heading", { name: COPY.group })).toBeVisible();
    await expect(group.getByText(COPY.label, { exact: true })).toBeVisible();
    await expect(group.getByText(COPY.help, { exact: true })).toBeVisible();
    await expect(field).toHaveValue(COMMUNITY_STAND_IN_DEFAULT_NAME);
    await expect(field).toHaveAttribute("maxlength", "32");
    await expect(group.locator("[data-display-name-error]")).toHaveCount(0);
    await expect(group.locator("[data-display-name-use-brand]")).toHaveCount(0);
    // After the fit groups, directly before YOUR BRAND.
    const order = await dialog.evaluate((el) => {
      const community = el.querySelector("[data-display-name-group]");
      const brand = el.querySelector("[data-app-settings-brand]");
      return community && brand ? community.compareDocumentPosition(brand) & Node.DOCUMENT_POSITION_FOLLOWING : 0;
    });
    expect(order).toBeTruthy();
  });

  test("a name typed and entered is kept on the account, and clearing it is refused with the name kept", async ({ page }) => {
    test.slow();
    await shopStandIn(page, "free");
    const { field } = await openCommunity(page);
    await field.fill("Chris K");
    await field.press("Enter");
    await expect(field).toHaveValue("Chris K");
    await landed(page);
    await expect(field).toBeFocused();

    const again = await reopenAfterReload(page);
    await expect(again).toHaveValue("Chris K");

    // Cleared and left: refused (D-36), and the name is still there after a reload.
    await again.fill("");
    await again.blur();
    await expect(page.locator('[data-display-name-error][data-reason="empty"]')).toHaveText(SHOP_COPY.displayNameChoice.empty);
    await expect(again).toHaveValue("");
    const kept = await reopenAfterReload(page);
    await expect(kept).toHaveValue("Chris K");
  });

  test("a blocked word is refused in the house's one sentence, and the typed text stays for fixing", async ({ page }) => {
    test.slow();
    await shopStandIn(page, "free");
    const { group, field } = await openCommunity(page);
    await field.fill("Sh1t");
    await field.press("Enter");
    const error = group.locator("[data-display-name-error]");
    await expect(error).toHaveText(SHOP_COPY.blockedName);
    await expect(error).toHaveAttribute("data-reason", "blocked-name");
    await expect(field).toHaveValue("Sh1t");

    // The next keystroke clears the line.
    await field.press("End");
    await field.pressSequentially("x");
    await expect(error).toHaveCount(0);

    // Nothing was stored: the shaper's name is still the one they had.
    const after = await reopenAfterReload(page);
    await expect(after).toHaveValue(COMMUNITY_STAND_IN_DEFAULT_NAME);
  });

  test("the field holds 32 characters at most", async ({ page }) => {
    await shopStandIn(page, "free");
    const { field } = await openCommunity(page);
    await field.fill("");
    await field.pressSequentially("W".repeat(40));
    await expect(field).toHaveValue("W".repeat(32));
  });

  test("a premium shaper with a brand name who empties the field is offered it, and one press uses it", async ({ page }) => {
    test.slow();
    await shopStandIn(page, "pro");
    await brandStandIn(page, "wide");
    const { group, field } = await openCommunity(page);
    const offer = group.locator("[data-display-name-use-brand]");
    await expect(offer).toHaveCount(0);
    await field.fill("");
    await expect(offer).toHaveText(COPY.useBrandName);
    await offer.click();
    await landed(page);
    await expect(field).toHaveValue(SALT_LINE_LINES.name);
    await expect(offer).toHaveCount(0);

    const again = await reopenAfterReload(page);
    await expect(again).toHaveValue(SALT_LINE_LINES.name);
    await expect(page.locator("[data-display-name-use-brand]")).toHaveCount(0);
  });

  test("typing in the emptied field hides the offer", async ({ page }) => {
    await shopStandIn(page, "pro");
    await brandStandIn(page, "wide");
    const { group, field } = await openCommunity(page);
    const offer = group.locator("[data-display-name-use-brand]");
    await field.fill("");
    await expect(offer).toBeVisible();
    await field.pressSequentially("C");
    await expect(offer).toHaveCount(0);
  });

  test("a shaper who is not premium is never offered a brand name, even with the field emptied", async ({ page }) => {
    await shopStandIn(page, "free");
    await brandStandIn(page, "wide");
    const { group, field } = await openCommunity(page);
    await field.fill("");
    await expect(field).toHaveValue("");
    await expect(group.locator("[data-display-name-use-brand]")).toHaveCount(0);
  });

  test("the gear menu's second line reads name in place of tips, on one line", async ({ page }) => {
    await page.goto("/design/outline");
    await openSettingsMenu(page);
    const row = appSettingsRow(page);
    const subtitle = row.getByText(COPY.menuSubtitle, { exact: true });
    await expect(subtitle).toBeVisible();
    await expect(row).not.toContainText("tips");
    const fit = await subtitle.evaluate((el) => ({
      scroll: el.scrollWidth,
      client: el.clientWidth,
      height: el.getBoundingClientRect().height,
      font: parseFloat(getComputedStyle(el).fontSize),
    }));
    expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    expect(fit.height).toBeLessThanOrEqual(fit.font * 1.6);
  });
});
