import { expect, test, type Browser, type Locator, type Page, type TestInfo } from "@playwright/test";
import { SALT_LINE_LINES } from "../lib/brand/brand-stand-in";
import { DISPLAY_NAME_MAX } from "../lib/shop/display-name-limit";
import { COMMUNITY_STAND_IN_DEFAULT_NAME, SHOP_STAND_IN_DISPLAY_NAMES } from "../lib/shop/shop-stand-in";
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

/** App Default Settings' Display name group, opened on the current page. */
async function settingsGroup(page: Page): Promise<Locator> {
  const settings = await openAppSettings(page);
  const group = settings.locator("[data-display-name-group]");
  await group.scrollIntoViewIfNeeded();
  return group;
}

/** App Default Settings' Display name box, opened on the current page. */
async function settingsField(page: Page): Promise<Locator> {
  return (await settingsGroup(page)).locator("[data-display-name-field]");
}

/** Waits until the last Settings save has had its answer from the server. */
async function landed(page: Page): Promise<void> {
  await expect(page.locator("[data-display-name-status]")).toHaveAttribute("data-display-name-status", "", { timeout: 60_000 });
}

/** The dialog's box, Save button and error line. */
function parts(dialog: Locator): { field: Locator; save: Locator; error: Locator } {
  return {
    field: dialog.locator("[data-display-name-dialog-field]"),
    save: dialog.locator("[data-display-name-dialog-save]"),
    error: dialog.locator("[data-display-name-dialog-error]"),
  };
}

/** A shaper of this kind with no name yet, on this page, with the dialog up. */
async function askedOn(page: Page, viewer: "free" | "pro" | "founder", path = "/"): Promise<Locator> {
  await shopStandIn(page, viewer);
  await noDisplayName(page);
  await page.goto(path);
  const dialog = displayNameDialog(page);
  // The dialog is drawn once the page has come alive in the browser, which a busy machine can take a while over.
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  return dialog;
}

/** A second browser for this project's device: another account, with its own cookies. */
async function secondPage(browser: Browser, testInfo: TestInfo): Promise<{ page: Page; close: () => Promise<void> }> {
  const { baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = testInfo.project.use;
  const context = await browser.newContext({ baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });
  const page = await context.newPage();
  await quietShopPage(page);
  return { page, close: () => context.close() };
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
    const dialog = await askedOn(page, "free");
    await expect(dialog.getByText(COPY.dialogTitle, { exact: true })).toBeVisible();
    await expect(dialog.getByText(COPY.dialogLead, { exact: true })).toBeVisible();

    const name = projectName(testInfo, "Swell Rider");
    const { field, save } = parts(dialog);
    await field.fill(name);
    await save.click();
    await expect(dialog).toHaveCount(0);

    await expect(await settingsField(page)).toHaveValue(name);

    await page.reload();
    await expect(await settingsField(page)).toHaveValue(name);
    await expect(displayNameDialog(page)).toHaveCount(0);
  });

  test("it cannot be dismissed: Escape and a tap outside leave it open, and it has no close button", async ({ page }) => {
    const dialog = await askedOn(page, "free");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(dialog).toBeVisible();
    // One action, Save, and the founder's quiet Sign out line (2026-12-12) — no Close, no Cancel.
    const buttons = dialog.getByRole("button");
    await expect(buttons).toHaveCount(2);
    await expect(dialog.getByRole("button", { name: COPY.save, exact: true })).toHaveCount(1);
    await expect(dialog.locator("[data-display-name-dialog-sign-out]")).toHaveText(COPY.signOut);
    await expect(dialog.getByRole("button", { name: "Close" })).toHaveCount(0);
  });

  test("Save is off while the box holds nothing but spaces", async ({ page }) => {
    const { field, save } = parts(await askedOn(page, "free"));
    await expect(field).toHaveValue("");
    await expect(save).toBeDisabled();
    await field.fill("   ");
    await expect(save).toBeDisabled();
    await field.fill("K");
    await expect(save).toBeEnabled();
  });

  test("a name another shaper holds, in other capitals and spacing, is refused as taken and the box keeps it", async ({ page }) => {
    const dialog = await askedOn(page, "free");
    const { field, save, error } = parts(dialog);
    const typed = `  ${SHOP_STAND_IN_DISPLAY_NAMES[0].toUpperCase().replace(/ /g, "  ")}  `;
    await field.fill(typed);
    await save.click();
    await expect(dialog.locator('[data-display-name-dialog-error][data-reason="taken"]')).toHaveText(COPY.taken);
    await expect(dialog).toBeVisible();
    await expect(field).toHaveValue(typed);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await field.press("End");
    await expect(error).toHaveCount(1);
    await field.pressSequentially("x");
    await expect(error).toHaveCount(0);
  });

  test("a name another shaper holds, with its spaces taken out or moved, is refused as taken (quick 261214-kh5)", async ({ page }) => {
    const held = SHOP_STAND_IN_DISPLAY_NAMES.find((name) => name.includes(" "));
    expect(held, "a stand-in name with a space in it").toBeDefined();
    const dialog = await askedOn(page, "free");
    const { field, save, error } = parts(dialog);
    const taken = dialog.locator('[data-display-name-dialog-error][data-reason="taken"]');

    const spacesOut = held!.replace(/ /g, "");
    await field.fill(spacesOut);
    await save.click();
    await expect(taken).toHaveText(COPY.taken);
    await expect(dialog).toBeVisible();
    await expect(field).toHaveValue(spacesOut);

    const spaceMoved = `${spacesOut.slice(0, 2)} ${spacesOut.slice(2)}`;
    await field.fill(spaceMoved);
    await expect(error).toHaveCount(0);
    await save.click();
    await expect(taken).toHaveText(COPY.taken);
    await expect(dialog).toBeVisible();
    await expect(field).toHaveValue(spaceMoved);
  });

  test("a blocked word is refused in the house's one sentence", async ({ page }) => {
    const dialog = await askedOn(page, "free");
    const { field, save } = parts(dialog);
    await field.fill("Sh1t");
    await save.click();
    await expect(dialog.locator('[data-display-name-dialog-error][data-reason="blocked-name"]')).toHaveText(
      SHOP_COPY.blockedName,
    );
    await expect(dialog).toBeVisible();
  });

  test("one name, two accounts: the second is refused until the first moves to another name", async ({ page, browser }, testInfo) => {
    test.slow();
    const name = projectName(testInfo, "Twin Fin");
    const a = parts(await askedOn(page, "free"));
    await a.field.fill(name);
    await a.save.click();
    await expect(displayNameDialog(page)).toHaveCount(0);

    const other = await secondPage(browser, testInfo);
    try {
      const dialogB = await askedOn(other.page, "free");
      const b = parts(dialogB);
      await b.field.fill(name.toLowerCase().replace(/ /g, "  "));
      await b.save.click();
      await expect(dialogB.locator('[data-display-name-dialog-error][data-reason="taken"]')).toHaveText(COPY.taken);

      // A takes another name in App Default Settings, which lets the first one go.
      const settings = await settingsField(page);
      await settings.fill(projectName(testInfo, "Quad Fin"));
      await settings.press("Enter");
      await landed(page);
      await expect(page.locator("[data-display-name-error]")).toHaveCount(0);

      await b.save.click();
      await expect(displayNameDialog(other.page)).toHaveCount(0);
    } finally {
      await other.close();
    }
  });

  test("Shaper Assistant is reserved, and the founder's account takes it", async ({ page, browser }, testInfo) => {
    test.slow();
    const free = await askedOn(page, "free");
    const { field, save } = parts(free);
    await field.fill("Shaper-Assistant");
    await save.click();
    await expect(free.locator('[data-display-name-dialog-error][data-reason="reserved"]')).toHaveText(COPY.reserved);
    await expect(free).toBeVisible();

    const other = await secondPage(browser, testInfo);
    try {
      const founder = parts(await askedOn(other.page, "founder"));
      await founder.field.fill(projectName(testInfo, "Shaper Assistant"));
      await founder.save.click();
      await expect(displayNameDialog(other.page)).toHaveCount(0);
    } finally {
      await other.close();
    }
  });

  test("it asks on a design page as well as the home page", async ({ page }) => {
    const dialog = await askedOn(page, "free", "/design/outline");
    await expect(dialog.getByText(COPY.dialogTitle, { exact: true })).toBeVisible();
  });

  test("a Pro shaper finds their brand name already in the box; a free shaper's box is empty", async ({ page, browser }, testInfo) => {
    await brandStandIn(page, "wide");
    const pro = parts(await askedOn(page, "pro"));
    await expect(pro.field).toHaveValue(SALT_LINE_LINES.name.slice(0, DISPLAY_NAME_MAX));
    await expect(pro.save).toBeEnabled();

    const other = await secondPage(browser, testInfo);
    try {
      await brandStandIn(other.page, "wide");
      const free = parts(await askedOn(other.page, "free"));
      await expect(free.field).toHaveValue("");
    } finally {
      await other.close();
    }
  });

  test("a signed-out visitor is never asked", async ({ page }) => {
    await noDisplayName(page);
    await page.goto("/");
    // App Default Settings opens, so the page is live and nothing modal covers it.
    await openAppSettings(page);
    await expect(displayNameDialog(page)).toHaveCount(0);
  });
});

test.describe("App Default Settings never keeps an empty name (D-36)", () => {
  test.beforeEach(async ({ page }) => {
    await quietShopPage(page);
  });

  test("clearing the name is refused on Enter and on leaving the box, and the name stays", async ({ page }) => {
    test.slow();
    await shopStandIn(page, "free");
    await page.goto("/design/outline");
    const group = await settingsGroup(page);
    const field = group.locator("[data-display-name-field]");
    const empty = group.locator('[data-display-name-error][data-reason="empty"]');
    await expect(group.getByText(SHOP_COPY.settings.help, { exact: true })).toBeVisible();

    await field.fill("");
    await field.press("Enter");
    await expect(empty).toHaveText(COPY.empty);
    await expect(field).toHaveAttribute("aria-invalid", "true");

    // A key clears the line; cleared again and left with Tab, refused the same way.
    await field.fill("x");
    await expect(empty).toHaveCount(0);
    await field.fill("");
    await field.press("Tab");
    await expect(empty).toHaveText(COPY.empty);

    await page.reload();
    await expect(await settingsField(page)).toHaveValue(COMMUNITY_STAND_IN_DEFAULT_NAME);
  });

  test("a name another shaper holds, and the reserved name, are refused there too", async ({ page }) => {
    test.slow();
    await shopStandIn(page, "free");
    await page.goto("/design/outline");
    const group = await settingsGroup(page);
    const field = group.locator("[data-display-name-field]");

    await field.fill(SHOP_STAND_IN_DISPLAY_NAMES[0]);
    await field.press("Enter");
    await expect(group.locator('[data-display-name-error][data-reason="taken"]')).toHaveText(COPY.taken);

    // Quick 261214-kh5: the held name with its spaces taken out is the same name.
    const held = SHOP_STAND_IN_DISPLAY_NAMES.find((name) => name.includes(" "));
    expect(held, "a stand-in name with a space in it").toBeDefined();
    await field.fill(held!.replace(/ /g, ""));
    await field.press("Enter");
    await expect(group.locator('[data-display-name-error][data-reason="taken"]')).toHaveText(COPY.taken);

    await field.fill("Shaper Assistant");
    await field.press("Enter");
    await expect(group.locator('[data-display-name-error][data-reason="reserved"]')).toHaveText(COPY.reserved);

    await page.reload();
    await expect(await settingsField(page)).toHaveValue(COMMUNITY_STAND_IN_DEFAULT_NAME);
  });

  test("a shaper's own name in new capitals is theirs to keep", async ({ page }, testInfo) => {
    test.slow();
    const name = projectName(testInfo, "Long Board");
    const { field: dialogField, save } = parts(await askedOn(page, "free"));
    await dialogField.fill(name);
    await save.click();
    await expect(displayNameDialog(page)).toHaveCount(0);

    const group = await settingsGroup(page);
    const field = group.locator("[data-display-name-field]");
    await field.fill(name.toUpperCase());
    await field.press("Enter");
    await landed(page);
    await expect(group.locator("[data-display-name-error]")).toHaveCount(0);

    await page.reload();
    await expect(await settingsField(page)).toHaveValue(name.toUpperCase());
  });
});
