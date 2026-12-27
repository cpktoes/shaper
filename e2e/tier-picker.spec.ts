import { expect, test, type Locator, type Page } from "@playwright/test";
import path from "node:path";
import { YOUR_BRAND_COPY } from "../components/brand/your-brand-copy";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { lockTierOf } from "../lib/entitlements/lock";
import { TIER_VIEW_COOKIE, type TierView } from "../lib/entitlements/reader";
import { TIER_NAMES } from "../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { freshPracticeRack } from "./helpers/practice-rack";
import { openAppSettings, settled } from "./helpers/settings";
import { pressUntilPicked, tierView } from "./helpers/tier";

/**
 * SEE THE APP AS (Phase 25, D-05, D-06, D-07, D-18; Phase 26, D-11; Phase 28): the founder's dev-only row in App Default
 * Settings that shows the app as a Free, low-tier or high-tier shaper, exactly as the live site is today, as the live site
 * will be until charging starts, or as a signed-in shaper whose plan can't be read, with My own account to go back. What a
 * signed-out visitor is given in the interim view is walked in `e2e/interim.spec.ts`, and what the shaper whose plan can't
 * be read is shown is walked in `e2e/unreadable.spec.ts`.
 *
 * This suite runs signed out on the dev server, with the picker's cookie honoured (`SHAPER_TIER_PICKER` in
 * `playwright.config.ts`) and the go-live switch pinned off. So a picked tier is proven here on a signed-out visitor
 * (D-07's signed-out half), on the page and in the server's own checks: YOUR BRAND, the 3D page's CAD buttons and the
 * practice rack's private boards all follow it. The signed-in half (a picked tier overrides the account's own and never
 * writes its record) is held by `lib/entitlements-server.test.ts` and by the founder's own look.
 *
 * `e2e/prod/tier-picker.spec.ts` proves the other side: a production build has no such row, ignores the cookie and
 * carries none of the row's code.
 */

const CHOICE_LABELS = [
  "My own account",
  TIER_NAMES.free,
  TIER_NAMES.low,
  TIER_NAMES.high,
  "As the live site is today",
  "As the live site will be until charging starts",
  "When my plan can't be read",
];
const CHOICE_VALUES = ["own", "free", "low", "high", "live-today", "live-interim", "unreadable"];

/** A save goes to the server, which draws the page again in its answer: on a busy dev server that can take a while. */
const SERVER = { timeout: 90_000 };

async function quietPage(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
}

const pickerRow = (dialog: Locator) => dialog.locator("[data-tier-picker]");
const choiceButton = (dialog: Locator, value: string) => pickerRow(dialog).locator(`[data-tier-choice="${value}"]`);
const brandSection = (dialog: Locator) => dialog.locator("[data-app-settings-brand]");

/** Presses a choice in the row and waits for the refreshed page to show it picked. */
async function pickInRow(dialog: Locator, value: string) {
  const button = choiceButton(dialog, value);
  await button.scrollIntoViewIfNeeded();
  await pressUntilPicked(button);
}

/*
 * YOUR BRAND has two locked lines (Phase 27, D-06), and which one shows depends on whether the new rules are on.
 * `expectBrandLocked` is today's line, for a visitor under the suite's pinned switch (nothing picked) and for As the live
 * site is today. `expectBrandComesWith` is the line that names the plan, for a picked tier, which turns the rules on.
 */
async function expectBrandLocked(dialog: Locator) {
  await expect(brandSection(dialog).locator("[data-brand-locked]")).toHaveText(YOUR_BRAND_COPY.locked.notPremium, SERVER);
}

async function expectBrandComesWith(dialog: Locator) {
  await expect(brandSection(dialog).locator("[data-brand-locked]")).toHaveText(
    YOUR_BRAND_COPY.locked.comesWith(TIER_NAMES[lockTierOf("branding")]),
    SERVER,
  );
}

async function expectBrandOpen(dialog: Locator) {
  await expect(brandSection(dialog).locator("[data-brand-locked]")).toHaveCount(0, SERVER);
}

/**
 * Goes to another page just after a pick. The pick's refresh can still be settling the address when the test moves on
 * (seen on the phone profile: the goto "interrupted by another navigation" to the same page), so the goto is retried.
 */
async function gotoAfterPick(page: Page, url: string) {
  await expect(async () => {
    await page.goto(url);
  }).toPass({ timeout: 60_000 });
}

async function tierCookie(page: Page) {
  return (await page.context().cookies()).find((cookie) => cookie.name === TIER_VIEW_COOKIE);
}

test.describe("See the app as (dev server)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(!["desktop", "iphone"].includes(testInfo.project.name), "desktop and iPhone only");
    test.setTimeout(180_000);
    await quietPage(page);
    // The dev server's corner badge sits over the row's first choice on a phone (and in the founder's pictures).
    await hideDevBadge(page);
  });

  test("tp1. with no cookie the row shows seven choices, My own account first and picked, and the switch pinned off", async ({
    page,
  }) => {
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    const row = pickerRow(dialog);
    await row.scrollIntoViewIfNeeded();
    await expect(row).toBeVisible();
    await expect(row.getByRole("heading")).toHaveText("SEE THE APP AS");
    const buttons = row.locator("[data-tier-choice]");
    await expect(buttons).toHaveText(CHOICE_LABELS);
    expect(await buttons.evaluateAll((els) => els.map((el) => el.getAttribute("data-tier-choice")))).toEqual(CHOICE_VALUES);
    await expect(choiceButton(dialog, "own")).toHaveAttribute("aria-pressed", "true");
    await expect(row.locator('[aria-pressed="true"]')).toHaveCount(1);
    // The standing proof that the suite's pinned switch (SHAPER_TIERS_LIVE "0" in playwright.config.ts) beats whatever
    // the machine's own Development settings say: the server reports the switch it actually decided with.
    await expect(row).toHaveAttribute("data-tier-switch", "off");
    // The row sits after YOUR BRAND, the last group above the footer.
    const order = await dialog.evaluate((el) => {
      const brand = el.querySelector("[data-app-settings-brand]");
      const picker = el.querySelector("[data-tier-picker]");
      return brand && picker ? brand.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING : 0;
    });
    expect(order).toBeTruthy();
  });

  test("tp2. on a phone each choice is at least 44 dots tall", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "iphone", "a finger's touch size");
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    const buttons = pickerRow(dialog).locator("[data-tier-choice]");
    await expect(buttons).toHaveCount(CHOICE_VALUES.length);
    for (const value of CHOICE_VALUES) {
      const box = await choiceButton(dialog, value).boundingBox();
      expect(box, value).not.toBeNull();
      expect(box!.height, value).toBeGreaterThanOrEqual(44);
    }
  });

  test("tp2b. the last two choices each take a whole line, like My own account, and their words sit whole on them", async ({
    page,
  }, testInfo) => {
    // On the phone, the narrowest phone the app is held to (360 dots), where the long label is most likely to be cut.
    if (testInfo.project.name === "iphone") await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    const row = pickerRow(dialog);
    await row.scrollIntoViewIfNeeded();
    const own = await choiceButton(dialog, "own").boundingBox();
    const today = await choiceButton(dialog, "live-today").boundingBox();
    expect(own).not.toBeNull();
    expect(today).not.toBeNull();
    // Each as wide as My own account, starting where it starts, on a line of its own below the one before it: the
    // interim view under the four two-a-line choices, and the plan that can't be read (Phase 28) under the interim view.
    let above = today!;
    for (const value of ["live-interim", "unreadable"]) {
      const box = await choiceButton(dialog, value).boundingBox();
      expect(box, value).not.toBeNull();
      expect(Math.abs(box!.x - own!.x), value).toBeLessThanOrEqual(1);
      expect(Math.abs(box!.width - own!.width), value).toBeLessThanOrEqual(1);
      expect(box!.y, value).toBeGreaterThanOrEqual(above.y + above.height);
      // Its words are never cut.
      const fits = await choiceButton(dialog, value).evaluate((el) => ({
        wide: el.scrollWidth <= el.clientWidth,
        tall: el.scrollHeight <= el.clientHeight,
      }));
      expect(fits, value).toEqual({ wide: true, tall: true });
      above = box!;
    }
    // The plan that can't be read is the row's last choice.
    expect(await row.locator("[data-tier-choice]").last().getAttribute("data-tier-choice")).toBe("unreadable");
    // And the dialog is never pushed sideways.
    const dialogFits = await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(dialogFits).toBe(true);
  });

  test("tp2c. each choice picked in the row is the one pressed, and its view is the cookie", async ({ page }) => {
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    const row = pickerRow(dialog);
    // Every view in the row's order, then back to My own account.
    for (const value of [...CHOICE_VALUES.slice(1), "own"]) {
      await pickInRow(dialog, value);
      await expect(row.locator('[aria-pressed="true"]')).toHaveCount(1);
      expect((await tierCookie(page))?.value).toBe(value === "own" ? undefined : value);
      // A view is never the switch: under the suite's pinned switch the row reads off whatever is picked.
      await expect(row).toHaveAttribute("data-tier-switch", "off");
    }
  });

  test("tp3. High tier picked in the row opens YOUR BRAND and the 3D page's CAD buttons", async ({ page }) => {
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    await expectBrandLocked(dialog);
    await pickInRow(dialog, "high");
    await expect(choiceButton(dialog, "own")).toHaveAttribute("aria-pressed", "false");
    await expectBrandOpen(dialog);
    expect((await tierCookie(page))?.value).toBe("high");

    await gotoAfterPick(page, "/design/3d");
    const step = page.locator("[data-three-d-step]");
    await expect(step).toBeVisible({ timeout: 60_000 });
    // An open button reads Preparing… while the board's solid is worked out (a locked one never does), then its name.
    await expect(step).toHaveText(THREE_D_COPY.exportStepButton, { timeout: 60_000 });
    await expect(step).not.toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveCount(0);
  });

  test("tp4. My own account removes the cookie and puts back the visitor's own answer", async ({ page }) => {
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    await pickInRow(dialog, "high");
    await expectBrandOpen(dialog);
    await pickInRow(dialog, "own");
    expect(await tierCookie(page)).toBeUndefined();
    await expect(pickerRow(dialog).locator('[aria-pressed="true"]')).toHaveCount(1);
    // A signed-out visitor's own answer under the pinned switch: today's site, no branding.
    await expectBrandLocked(dialog);
  });

  test("tp4b. with the brand stand-in, High tier then My own account brings the stand-in's own brand back", async ({ page }) => {
    await brandStandIn(page, "wide");
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    await expectBrandOpen(dialog);
    await pickInRow(dialog, "high");
    await expectBrandOpen(dialog);
    await pickInRow(dialog, "own");
    expect(await tierCookie(page)).toBeUndefined();
    // The stand-in's pretend Pro shaper decides again: YOUR BRAND is open with its fields.
    await expectBrandOpen(dialog);
    await expect(brandSection(dialog).locator('input:not([type="file"])').first()).toBeVisible(SERVER);
  });

  test("tp5. Free picked over a brand stand-in locks YOUR BRAND: the picker wins", async ({ page }) => {
    await brandStandIn(page, "wide");
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    await expectBrandOpen(dialog);
    await pickInRow(dialog, "free");
    await expectBrandComesWith(dialog);
  });

  test("tp6. As the live site is today: a plain visitor is locked, the brand stand-in's pretend Pro shaper is not", async ({
    page,
  }) => {
    await tierView(page, "live-today");
    await page.goto("/design/outline");
    let dialog = await openAppSettings(page);
    await expect(choiceButton(dialog, "live-today")).toHaveAttribute("aria-pressed", "true");
    await expectBrandLocked(dialog);

    await brandStandIn(page, "wide");
    await page.goto("/design/outline");
    dialog = await openAppSettings(page);
    await expect(choiceButton(dialog, "live-today")).toHaveAttribute("aria-pressed", "true");
    await expectBrandOpen(dialog);
  });

  test("tp7. Low tier on the practice rack: a board goes public and private again from its menu, while YOUR BRAND stays locked", async ({ page }) => {
    const COUNT = 16;
    const FIRST = standInRackRows(COUNT)[0];
    await freshPracticeRack(page);
    await tierView(page, "low");
    await page.goto(`${RACK_STAND_IN_ROUTE}?boards=${COUNT}`);
    await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT, SERVER);
    await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(COUNT, SERVER);
    const caption = page.getByRole("group", { name: RACK_COPY.captionGroup(FIRST.name) });

    const openMenu = async () => {
      await page.getByRole("button", { name: `Board actions for ${FIRST.name}` }).click();
      const menu = page.getByRole("menu");
      await expect(menu).toBeVisible();
      return menu;
    };

    // The low tier has private boards: the row that goes both ways, not the one-way Make public…
    let menu = await openMenu();
    await expect(menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots })).toHaveCount(0);
    const row = menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublic });
    await expect(row).toHaveCount(1);
    await row.click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(caption.getByRole("img", { name: SHOP_COPY.mark.public })).toBeVisible(SERVER);

    // And back: the server's own check lets the low tier make it private again.
    menu = await openMenu();
    const back = menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePrivate });
    await expect(back).toHaveCount(1);
    await back.click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    // Private again: the PRIVATE tag in the globe's place (Phase 27, D-28).
    await expect(caption.locator("[data-shop-mark]")).toHaveCount(1);
    await expect(caption.locator('[data-shop-mark="private"]')).toBeVisible(SERVER);

    // Branding is the high tier's: YOUR BRAND stays locked.
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    await expect(choiceButton(dialog, "low")).toHaveAttribute("aria-pressed", "true");
    await expectBrandComesWith(dialog);
  });

  test("tp9. When my plan can't be read, picked in the row, over a signed-in shaper: YOUR BRAND reads couldn't be loaded, with no padlock and no plan named; My own account brings the shaper's brand back", async ({
    page,
  }) => {
    // The brand stand-in plays a signed-in shaper with a brand: the view needs somebody whose record can fail to read.
    await brandStandIn(page, "wide");
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    await expectBrandOpen(dialog);

    await pickInRow(dialog, "unreadable");
    expect((await tierCookie(page))?.value).toBe("unreadable");
    await expect(choiceButton(dialog, "own")).toHaveAttribute("aria-pressed", "false");
    await expect(pickerRow(dialog).locator('[aria-pressed="true"]')).toHaveCount(1);
    const locked = brandSection(dialog).locator("[data-brand-locked]");
    await expect(locked).toHaveText(YOUR_BRAND_COPY.locked.unreadable, SERVER);
    await expect(brandSection(dialog).locator("[data-padlock]")).toHaveCount(0);
    await expect(brandSection(dialog).locator("[data-brand-add-logo]")).toHaveCount(0);
    for (const name of Object.values(TIER_NAMES)) await expect(locked).not.toContainText(name);
    // A view is never the switch.
    await expect(pickerRow(dialog)).toHaveAttribute("data-tier-switch", "off");

    await pickInRow(dialog, "own");
    expect(await tierCookie(page)).toBeUndefined();
    await expectBrandOpen(dialog);
  });

  test("tp10. When my plan can't be read, with nobody signed in, is a visitor once charging has started: YOUR BRAND names the plan that has a logo", async ({
    page,
  }) => {
    await tierView(page, "unreadable");
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    await expect(choiceButton(dialog, "unreadable")).toHaveAttribute("aria-pressed", "true");
    // There is no record to fail to read, so nothing reads "couldn't be loaded": the visitor's ordinary line.
    await expectBrandComesWith(dialog);
  });

  test("tp8. the founder's pictures of the row (only when TIER_PICTURES_DIR is set)", async ({ page }, testInfo) => {
    const dir = process.env.TIER_PICTURES_DIR;
    test.skip(!dir, "pictures only on request");
    const shoot = async (choice: TierView | null, file: string) => {
      if (choice !== null) await tierView(page, choice);
      await page.goto("/design/outline");
      // A tier's first load on a busy dev server can take longer than the settings helper waits for React to own the
      // page (seen on the high tier, whose brand handoff is the open one): wait for it here, on a longer clock.
      await page.waitForFunction(
        () =>
          Array.from(document.querySelectorAll("nav button, header button")).some((el) =>
            Object.keys(el).some((key) => key.startsWith("__reactFiber")),
          ),
        undefined,
        { timeout: 90_000 },
      );
      const dialog = await openAppSettings(page);
      const row = pickerRow(dialog);
      await expect(choiceButton(dialog, choice ?? "own")).toHaveAttribute("aria-pressed", "true");
      // Scrolled to the foot, so YOUR BRAND above it and the footer below it show with the row. Again until it holds:
      // an open YOUR BRAND loads its fields after the dialog opens and grows the scroll under it.
      await expect(async () => {
        await dialog.evaluate((el) => {
          el.scrollTop = el.scrollHeight;
        });
        await expect(row).toBeInViewport({ ratio: 1, timeout: 1_000 });
      }).toPass({ timeout: 30_000 });
      await settled(dialog);
      await page.screenshot({ path: path.join(dir!, file) });
    };
    if (testInfo.project.name === "desktop") {
      await shoot(null, "picker-computer.png");
      // Phase 26 (D-11): the interim line, picked, at 1280 dots wide.
      await shoot("live-interim", "picker-interim-1280.png");
      // Phase 28: the new last line, picked.
      await shoot("unreadable", "picker-unreadable-1280.png");
      // The three tiers as the founder would see them picked: YOUR BRAND locked for Free and the low tier, open for high.
      await shoot("free", "picker-free.png");
      await shoot("low", "picker-low.png");
      await shoot("high", "picker-high.png");
    } else {
      await shoot(null, "picker-phone.png");
      // Phase 26 (D-11): the interim line, picked, at 360 dots wide (the narrowest phone the app is held to).
      await page.setViewportSize({ width: 360, height: 780 });
      await shoot("live-interim", "picker-interim-360.png");
      // Phase 28: the new last line, picked, at the same width.
      await shoot("unreadable", "picker-unreadable-360.png");
    }
  });
});
