import { expect, test, type Page } from "@playwright/test";
import { offeredLookupKey } from "../lib/billing/billing-copy";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { billingStandIn } from "./helpers/billing";
import { cardProps, finishSignIn, standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { storedOpenBoard } from "./helpers/open-board";
import { asShaper, asVisitor } from "./helpers/plan";
import { openSettingsMenu } from "./helpers/settings";
import { shopStandIn } from "./helpers/shop";

/**
 * Signing in or signing up leaves the shaper on the page they were on (quick 261229-1a8). On the founder's paying walk a
 * visitor who pressed Choose and signed up was on the home page, on the free plan, and nothing asked for payment.
 *
 * Clerk's own card never draws under this suite's fake keys, so `helpers/clerk.ts` plays Clerk's part: it remembers the
 * addresses the app hands the card, and finishes a sign-in in Clerk's own order, through the same router Clerk's package
 * uses. So this proves what the app does with a sign-in, and that going to the page already open keeps the board. That
 * Clerk's real card goes where it is told is the founder's to see.
 */

const SERVER = { timeout: 90_000 };
const card = (page: Page) => page.locator("[data-sign-in-start]");

async function visitorOn(page: Page, address: string): Promise<void> {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
  await standInClerk(page, { signedIn: false });
  await asVisitor(page);
  await page.goto(address);
}

/** Presses until the card is up: a press on a page React does not own yet reaches nothing. */
async function openCardWith(page: Page, press: () => Promise<void>): Promise<void> {
  await expect(async () => {
    if (!(await card(page).isVisible())) await press();
    await expect(card(page)).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
}

/** The top bar's Sign in on a computer, or the one in the phone's menu. */
async function openCardFromTheTop(page: Page): Promise<void> {
  const desktop = test.info().project.name === "desktop";
  await openCardWith(page, async () => {
    if (!desktop) await openSettingsMenu(page);
    const place = desktop ? page.getByRole("navigation") : page.locator("[data-phone-menu-account]");
    await place.getByRole("button", { name: "Sign in", exact: true }).click();
  });
}

/** Signs in through the card, and waits until it has gone. `address` is the page it must have been told to stay on. */
async function signIn(page: Page, half: "sign-in" | "sign-up", address: string): Promise<{ loads: () => number }> {
  expect(await cardProps(page)).toMatchObject({ forceRedirectUrl: address, signUpForceRedirectUrl: address });
  let loads = 0;
  page.on("load", () => {
    loads += 1;
  });
  await asShaper(page, "free");
  await finishSignIn(page, half);
  await expect(card(page)).toHaveCount(0, { timeout: 30_000 });
  // The card's own step is off the address as well.
  await expect(page).toHaveURL((url) => url.pathname + url.search + url.hash === address, SERVER);
  return { loads: () => loads };
}

test.describe("signing in keeps a shaper on the page they were on", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  for (const half of ["sign-in", "sign-up"] as const) {
    test(`ss1. ${half} on a design screen: the unsaved change is still there, and can still be taken back`, async ({ page }) => {
      await visitorOn(page, "/design/outline");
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
      const changed = (await label.textContent()) ?? "";

      await openCardFromTheTop(page);
      const { loads } = await signIn(page, half, "/design/outline");

      // Time for the page to have been read again, and for anything else to have moved it.
      await page.waitForTimeout(1_500);
      await expect(page).toHaveURL((url) => url.pathname === "/design/outline" && url.hash === "");
      expect(loads(), "the page was never loaded again").toBe(0);
      await expect(label).toHaveText(changed);
      await page.locator("[data-phone-undo-bar]").getByRole("button", { name: "Undo" }).click();
      await expect(label).toHaveText(before);
    });

    test(`ss2. ${half} from Choose: the plan's window opens by itself, with nothing ticked`, async ({ page }) => {
      await visitorOn(page, PRICING_ROUTE);
      await expect(async () => {
        await page.locator('[data-pricing-interval="year"]').click();
        await expect(page.locator('[data-pricing-interval="year"]')).toHaveAttribute("aria-pressed", "true", { timeout: 2_000 });
      }).toPass(SERVER);
      await openCardWith(page, () => page.locator('[data-pricing-choose="low"]').click());
      await billingStandIn(page, "none");
      await signIn(page, half, PRICING_ROUTE);
      const agreement = page.locator("[data-agreement]");
      await expect(agreement).toBeVisible(SERVER);
      await expect(agreement).toHaveAttribute("data-agreement", offeredLookupKey("low", "year"));
      await expect(page.locator("[data-agreement-tick]")).not.toBeChecked();
    });
  }

  test("ss3. on the Shop's second page: still the second page", async ({ page }) => {
    await shopStandIn(page, "many");
    await visitorOn(page, "/shop?page=2");
    await openCardFromTheTop(page);
    await signIn(page, "sign-in", "/shop?page=2");
    await expect(page.locator("[data-shop-previous]")).toBeVisible(SERVER);
  });

  test("ss4. from a lock window over a board: the card goes, the page is read again for the shaper, and it is the same page", async ({ page }) => {
    await visitorOn(page, "/design/outline");
    const lock = page.locator('[data-plan-lock="photo-trace"]');
    await expect(async () => {
      if (!(await lock.isVisible())) await page.locator("[data-photo-guide-button]").click();
      await expect(lock).toBeVisible({ timeout: 3_000 });
    }).toPass(SERVER);
    await openCardWith(page, () => lock.locator("[data-plan-lock-sign-in]").click());
    const { loads } = await signIn(page, "sign-in", "/design/outline");
    // The lock window asked a visitor to sign in. Read again for the shaper, nothing on the page asks that.
    await expect(page.locator("[data-plan-lock-sign-in]")).toHaveCount(0, SERVER);
    expect(loads()).toBe(0);
  });
});
