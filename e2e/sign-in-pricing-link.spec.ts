import { expect, test, type Locator, type Page } from "@playwright/test";
import { LOCK_COPY } from "../components/locks/lock-copy";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { storedOpenBoard } from "./helpers/open-board";
import { asVisitor } from "./helpers/plan";
import { openAppSettings, openSettingsMenu, settled } from "./helpers/settings";
import { shopCards } from "./helpers/shop";
import { tierView } from "./helpers/tier";

/**
 * "See plans and pricing" under the sign-in card (Phase 27, D-30; the founder, on his walk: "as a visitor, the sign in/up
 * clerk card doesn't have a pricing link"). Once charging has started it stands under the card wherever the card opens,
 * and a press shows the pricing page with nothing left over it and the open board as it was. Until then the card has no
 * such line.
 *
 * Clerk's own script never loads under this suite's fake keys, and the top bar's Sign in and the design screens' banner
 * wait for it, so `standInClerk` plays it (`helpers/clerk.ts`): loaded, with nobody signed in.
 */

const SERVER = { timeout: 90_000 };
/** A closed window leaves the page once its short fade has finished; a busy phone page can take seconds (27-01). */
const WINDOW_GONE = { timeout: 30_000 };
const DIALOGS = '[data-slot="dialog-content"]';

async function quietPage(page: Page, { banner = false }: { banner?: boolean } = {}) {
  await page.addInitScript(
    ([bannerKey, tipKey, hideBanner]) => {
      if (hideBanner) window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY, !banner] as const,
  );
  await hideDevBadge(page);
}

const card = (page: Page) => page.locator("[data-sign-in-start]");
const pricingLink = (page: Page) => card(page).locator("[data-sign-in-pricing]");

/** Presses until the card is up: a press on a page React does not own yet reaches nothing. */
async function openCardWith(page: Page, press: () => Promise<void>): Promise<Locator> {
  await expect(async () => {
    if (!(await card(page).isVisible())) await press();
    await expect(card(page)).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
  await settled(card(page));
  return card(page);
}

/** The top bar's Sign in on a computer, or the one in the phone's menu. */
async function signInFromTheTop(page: Page, project: string): Promise<Locator> {
  if (project === "desktop") {
    const signIn = page.getByRole("navigation").getByRole("button", { name: "Sign in", exact: true });
    await expect(signIn).toBeVisible(SERVER);
    return openCardWith(page, () => signIn.click());
  }
  return openCardWith(page, async () => {
    await openSettingsMenu(page);
    await page.locator("[data-phone-menu-account]").getByRole("button", { name: "Sign in", exact: true }).click();
  });
}

/** The pricing page, with no window left over it: its heading is the topmost thing where it stands. */
async function expectPricingClear(page: Page) {
  await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE && url.hash === "", SERVER);
  await expect(page.locator(DIALOGS)).toHaveCount(0, WINDOW_GONE);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeVisible(SERVER);
  await expect(async () => {
    expect(
      await heading.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return el === top || el.contains(top);
      }),
    ).toBe(true);
  }).toPass({ timeout: 10_000 });
}

/** One nudge of the Nose Angle, so the board has an unsaved change and one step to take back. */
async function changeTheBoard(page: Page): Promise<{ changed: string }> {
  const label = page.getByText(/^Nose Angle — /);
  await expect(label).toBeVisible(SERVER);
  const before = (await label.textContent()) ?? "";
  const thumb = label.locator('xpath=ancestor::*[.//input[@type="range"]][1]').locator('[data-slot="slider-thumb"] input[type="range"]').first();
  await expect(async () => {
    await thumb.focus();
    await page.keyboard.press("ArrowRight");
    await expect(label).not.toHaveText(before, { timeout: 2_000 });
  }).toPass(SERVER);
  await expect.poll(async () => (await storedOpenBoard(page))?.dirty ?? null, SERVER).toBe(true);
  return { changed: (await label.textContent()) ?? "" };
}

test.describe("See plans and pricing under the sign-in card (D-30)", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  test("sp1. from the top bar or the phone's menu: the words, one press to the pricing page, and the open board as it was", async ({
    page,
  }, testInfo) => {
    await standInClerk(page, { signedIn: false });
    await asVisitor(page);
    await quietPage(page);
    await page.goto("/design/outline");
    const { changed } = await changeTheBoard(page);
    const before = await storedOpenBoard(page);

    await signInFromTheTop(page, testInfo.project.name);
    const link = pricingLink(page);
    await expect(link).toHaveText(PRICING_COPY.signInCardLink);
    // Under the consent line, and outside the box Clerk draws in.
    const consent = await card(page).locator("[data-sign-up-consent]").boundingBox();
    const linkBox = await link.boundingBox();
    expect(linkBox!.y).toBeGreaterThanOrEqual(consent!.y + consent!.height - 1);
    await expect(card(page).locator("[data-stand-in-sign-in] [data-sign-in-pricing]")).toHaveCount(0);
    if (testInfo.project.name !== "desktop") expect(linkBox!.height, "a finger gets 44 dots").toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: testInfo.outputPath("card.png") });

    await link.click();
    await expectPricingClear(page);

    // Back to the board: the change is there, still unsaved, and can still be taken back.
    await page.goBack();
    await expect(page).toHaveURL(/\/design\/outline$/, SERVER);
    await expect(page.getByText(/^Nose Angle — /)).toHaveText(changed, SERVER);
    expect(await storedOpenBoard(page)).toEqual(before);
    const undo = page.locator("[data-phone-undo-bar]").getByRole("button", { name: "Undo" });
    await undo.click();
    await expect(page.getByText(/^Nose Angle — /)).not.toHaveText(changed);
  });

  const DESIGN_OPENERS: { name: string; banner: boolean; press: (page: Page) => Promise<void> }[] = [
    { name: "Save", banner: false, press: (page) => page.getByRole("button", { name: "Save Board" }).filter({ visible: true }).click() },
    { name: "the board's name in the tab band", banner: false, press: (page) => page.locator("[data-board-name-band]").click() },
    { name: "the sign-in banner", banner: true, press: (page) => page.getByRole("button", { name: "Sign In", exact: true }).filter({ visible: true }).click() },
  ];
  for (const { name, banner, press } of DESIGN_OPENERS) {
    test(`sp2. from ${name}: one press to the pricing page, with nothing left over it`, async ({ page }) => {
      await standInClerk(page, { signedIn: false });
      await asVisitor(page);
      await quietPage(page, { banner });
      await page.goto("/design/outline");
      await openCardWith(page, () => press(page));
      await pricingLink(page).click();
      await expectPricingClear(page);
    });
  }

  test("sp3. from a lock window: the card and the window both close", async ({ page }) => {
    await asVisitor(page);
    await quietPage(page);
    await page.goto("/design/outline");
    const lock = page.locator('[data-plan-lock="photo-trace"]');
    await expect(async () => {
      if (!(await lock.isVisible())) await page.locator("[data-photo-guide-button]").click();
      await expect(lock).toBeVisible({ timeout: 3_000 });
    }).toPass(SERVER);
    await openCardWith(page, () => lock.locator("[data-plan-lock-sign-in]").click());
    await pricingLink(page).click();
    await expectPricingClear(page);
  });

  for (const from of ["/design/outline", PRICING_ROUTE]) {
    test(`sp4. from Add Your Logo in App Default Settings, opened on ${from}: the card, the window and the settings all close`, async ({ page }) => {
      await standInClerk(page, { signedIn: false });
      await asVisitor(page);
      await quietPage(page);
      await page.goto(from);
      const settings = await openAppSettings(page);
      const add = settings.locator("[data-brand-add-logo]");
      await add.scrollIntoViewIfNeeded(SERVER);
      const lock = page.locator('[data-plan-lock="branding"]');
      await expect(async () => {
        if (!(await lock.isVisible())) await add.click();
        await expect(lock).toBeVisible({ timeout: 3_000 });
      }).toPass(SERVER);
      await openCardWith(page, () => lock.locator("[data-plan-lock-sign-in]").click());
      await pricingLink(page).click();
      await expectPricingClear(page);
    });
  }

  test("sp5. from the window that asks for an account at Print", async ({ page }) => {
    await asVisitor(page);
    await quietPage(page);
    await page.goto("/design/summary");
    const account = page.locator("[data-print-account]");
    await expect(async () => {
      if (!(await account.isVisible())) await page.locator("[data-print-pdf-button]").click();
      await expect(account).toBeVisible({ timeout: 3_000 });
    }).toPass(SERVER);
    await openCardWith(page, () => account.locator("[data-print-account-sign-up]").click());
    await expect(page.getByRole("dialog", { name: LOCK_COPY.print.signUpHeading })).toBeVisible();
    await pricingLink(page).click();
    await expectPricingClear(page);
  });

  test("sp6. from a board's preview in the Shop", async ({ page }) => {
    await asVisitor(page);
    await quietPage(page);
    await page.goto("/shop");
    const preview = page.locator("[data-shop-preview]");
    await expect(async () => {
      if (!(await preview.isVisible())) await shopCards(page).first().click();
      await expect(preview).toBeVisible({ timeout: 5_000 });
    }).toPass(SERVER);
    await openCardWith(page, () => preview.locator("[data-shop-sign-in-to-rate]").click());
    await expect(page.getByRole("dialog", { name: SHOP_COPY.rating.signInTitle })).toBeVisible();
    await pricingLink(page).click();
    await expectPricingClear(page);
  });

  test("sp7. already on the pricing page: the card closes and the page is there to read", async ({ page }, testInfo) => {
    await standInClerk(page, { signedIn: false });
    await asVisitor(page);
    await quietPage(page);
    await page.goto(PRICING_ROUTE);
    await signInFromTheTop(page, testInfo.project.name);
    await pricingLink(page).click();
    await expect(card(page)).toHaveCount(0, WINDOW_GONE);
    await expectPricingClear(page);
  });

  for (const view of [null, "live-interim"] as const) {
    test(`sp8. ${view === null ? "nothing picked (the switch off, as the live site)" : "until charging starts (interim)"}: the card has no such line`, async ({
      page,
    }, testInfo) => {
      await standInClerk(page, { signedIn: false });
      if (view !== null) await tierView(page, view);
      await quietPage(page);
      await page.goto("/design/outline");
      await signInFromTheTop(page, testInfo.project.name);
      await expect(card(page).locator("[data-sign-up-consent]")).toBeVisible();
      await expect(pricingLink(page)).toHaveCount(0);
      await expect(card(page)).not.toContainText(/pricing/i);
    });
  }

  for (const size of [
    { width: 360, height: 640 },
    { width: 844, height: 340 },
  ]) {
    test(`sp9. at ${size.width} by ${size.height} the card scrolls inside the screen and the line is reached`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name === "desktop", "a phone's sizes");
      await standInClerk(page, { signedIn: false });
      await asVisitor(page);
      await quietPage(page);
      await page.setViewportSize(size);
      await page.goto("/design/outline");
      await signInFromTheTop(page, testInfo.project.name);
      const box = await card(page).boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(size.height);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
      expect(await card(page).evaluate((el) => el.scrollWidth - el.clientWidth), "nothing slides sideways").toBeLessThanOrEqual(0);
      await pricingLink(page).scrollIntoViewIfNeeded();
      const link = (await pricingLink(page).boundingBox())!;
      expect(link.y + link.height).toBeLessThanOrEqual(box!.y + box!.height + 0.5);
      await page.screenshot({ path: testInfo.outputPath("card.png") });
      await pricingLink(page).click();
      await expectPricingClear(page);
    });
  }
});
