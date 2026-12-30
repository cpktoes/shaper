import { expect, test, type Locator, type Page } from "@playwright/test";
import type { BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { HOME_PATH } from "../lib/billing/return-path";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { billingStandIn, builtOnce, noLiveReload, openYourPlan, yourPlan } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser, type EarlyChoice } from "./helpers/early";
import { dismissStrips } from "./helpers/guide";
import { asShaper } from "./helpers/plan";
import { screenHref } from "./helpers/screens";

/**
 * A picture of every screen Phase 30 changes for an early user, for the founder's look (plan 30-07): the pricing page and
 * Your plan in every early state and as the site owner sees them, and the strip above the rack and above a drawing. A
 * computer, an iPhone and an Android phone, each phone upright and on its side, in a light theme and a dark one. The
 * agreement window's own pictures are plan 30-06's.
 *
 * It only takes pictures. It holds nothing about how a screen looks or what it says: `pricing-early.spec.ts`,
 * `your-plan-early.spec.ts` and `early-user-strip.spec.ts` do that. It waits for each screen to be there and still, and
 * saves it in the run's own output folder, which is never committed:
 *
 *     npx playwright test e2e/phase30-pictures.spec.ts --project=desktop --output=<a folder of your own>
 *
 * The pricing page scrolls inside itself, so on a phone it is taken twice: from its top, and from its first paid card.
 *
 * Signed out, with the suite's pretend shaper and its stand-in for Stripe, like every other spec here.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const RAILS = screenHref("RAILS");
const THEMES = ["daylight", "slate"] as const;
type Theme = (typeof THEMES)[number];

/** Every state an early user can be in, and the site owner's own account, held on the higher plan for good. */
const STATES: readonly { name: string; play: (page: Page) => Promise<void> }[] = [
  ...(
    [
      ["free-month", "early-free"],
      ["free-month-last-week", "early-last-week"],
      ["free-month-over", "early-after-free"],
      ["paying-half-price", "early-good-month"],
      ["paying-half-price-after-60-days", "early-good-late"],
      ["after-60-days", "early-after-60"],
    ] as const satisfies readonly (readonly [string, EarlyChoice])[]
  ).map(([name, choice]) => ({ name, play: (page: Page) => asEarlyUser(page, choice) })),
  {
    name: "site-owner",
    play: async (page: Page) => {
      await asShaper(page, "high");
      await billingStandIn(page, "early-free" satisfies BillingStandInChoice);
    },
  },
];

/** The next page to load is drawn in this theme. */
const wear = (page: Page, theme: Theme) =>
  page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);

/** The screens this project is looked at on: a computer's own window, or a phone upright and on its side. Asked once in a
 * test, before anything turns the phone: its own size is read from the page. */
function screens(page: Page) {
  const own = page.viewportSize()!;
  return test.info().project.name === "desktop"
    ? [{ name: "computer", size: own }]
    : [
        { name: "upright", size: own },
        { name: "sideways", size: { width: 844, height: 340 } },
      ];
}

async function picture(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: test.info().outputPath(`${name}-${test.info().project.name}.png`), animations: "disabled" });
}

/** Waits until something has finished arriving and stands still. */
async function still(locator: Locator): Promise<void> {
  await expect(locator).toBeVisible(SERVER);
  await expect
    .poll(async () => {
      const first = JSON.stringify(await locator.boundingBox());
      await locator.page().waitForTimeout(150);
      return first !== "null" && first === JSON.stringify(await locator.boundingBox());
    }, SERVER)
    .toBe(true);
}

/** The page has woken up: an early user's days are written only then. */
async function openPricing(page: Page): Promise<void> {
  await page.goto(PRICING_ROUTE);
  await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
  await page.waitForFunction(() => {
    const button = document.querySelector("[data-pricing-interval]");
    return !!button && Object.keys(button).some((key) => key.startsWith("__reactFiber"));
  });
  await still(page.locator("[data-pricing-cards]"));
}

test.describe("pictures of every early user's screen of Phase 30 (plan 30-07)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(420_000);
    await dismissStrips(page);
    await hideDevBadge(page);
    await noLiveReload(page);
  });

  for (const theme of THEMES) {
    test(`the pricing page in every state, ${theme}`, async ({ page }) => {
      await wear(page, theme);
      const all = screens(page);
      for (const { name, play } of STATES) {
        await play(page);
        for (const screen of all) {
          await page.setViewportSize(screen.size);
          await openPricing(page);
          await picture(page, `pricing-${name}-${screen.name}-${theme}`);
          if (screen.name !== "computer") {
            await page.locator('[data-pricing-card="low"]').evaluate((el) => el.scrollIntoView({ block: "start" }));
            await picture(page, `pricing-${name}-${screen.name}-cards-${theme}`);
          }
        }
        await page.setViewportSize(all[0].size);
      }
    });

    test(`the pricing page by the year, in the free month, ${theme}`, async ({ page }) => {
      await wear(page, theme);
      await asEarlyUser(page, "early-free");
      await openPricing(page);
      await page.locator('[data-pricing-interval="year"]').click();
      await expect(page.locator("[data-pricing-month-worth]").first()).toBeVisible();
      if (test.info().project.name !== "desktop") await page.locator('[data-pricing-card="low"]').evaluate((el) => el.scrollIntoView({ block: "start" }));
      await picture(page, `pricing-by-the-year-${theme}`);
    });

    test(`Your plan in every state, ${theme}`, async ({ page }) => {
      await wear(page, theme);
      const all = screens(page);
      for (const { name, play } of STATES) {
        await play(page);
        for (const screen of all) {
          await page.setViewportSize(screen.size);
          await openYourPlan(page);
          await still(yourPlan(page));
          await picture(page, `your-plan-${name}-${screen.name}-${theme}`);
        }
        await page.setViewportSize(all[0].size);
      }
    });

    test(`the strip above the rack and above a drawing, ${theme}`, async ({ page }) => {
      await builtOnce(page, RAILS, HOME_PATH);
      await wear(page, theme);
      const all = screens(page);
      await asEarlyUser(page, "early-last-week");
      for (const screen of all) {
        await page.setViewportSize(screen.size);
        for (const [where, path] of [["drawing", RAILS], ["rack", HOME_PATH]] as const) {
          await page.goto(path);
          await still(page.locator("[data-early-user-strip]"));
          await expect(page.locator(where === "drawing" ? "[data-viewer-panel]" : "[data-setup-content]").first()).toBeVisible(SERVER);
          await picture(page, `strip-${where}-${screen.name}-${theme}`);
        }
      }
    });
  }
});
