import { expect, test, type Locator, type Page } from "@playwright/test";
import { YOUR_DATA_COPY } from "../components/account/your-data-copy";
import type { BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { HOME_PATH, PLAN_MARK, PLAN_MARK_WELCOME } from "../lib/billing/return-path";
import type { PaidTierId, TierId } from "../lib/entitlements/tier-table";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { billingStandIn, builtOnce, openYourPlan, yourPlan } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips } from "./helpers/guide";
import { asShaper, asUnreadable, asVisitor } from "./helpers/plan";
import { screenHref } from "./helpers/screens";

/**
 * A picture of every new screen of Phase 29, for the founder's look (plan 29-08): the window before Stripe's page for
 * each paid plan and for moving up, the note on the way back, every view of Your plan, the strip that says a card
 * failed on RAILS and over the Board Rack, and the delete box with its line about the plan. A computer, an iPhone and
 * an Android phone, in a light theme and a dark one, and the strip on a phone held sideways as well.
 *
 * It only takes pictures. It holds nothing about how a screen looks or what it says: `billing.spec.ts`,
 * `your-plan.spec.ts`, `move-up.spec.ts`, `card-failed-strip.spec.ts` and `your-data-plan.spec.ts` do that. It waits
 * for each screen to be there and still, and saves it in the run's own output folder, which is never committed:
 *
 *     npx playwright test e2e/phase29-pictures.spec.ts --project=desktop --output=<a folder of your own>
 *
 * A screen taller than the window is taken twice, from its top and from its end.
 *
 * Signed out, with the suite's pretend shaper and its stand-in for Stripe, like every other spec here.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const RAILS = screenHref("RAILS");
const YOUR_DATA = "/test-your-data";
const THEMES = ["daylight", "slate"] as const;
type Theme = (typeof THEMES)[number];

const agreement = (page: Page) => page.locator("[data-agreement]");
const choose = (page: Page, tier: PaidTierId) => page.locator(`[data-pricing-choose="${tier}"]`);
const strip = (page: Page) => page.locator("[data-card-failed-strip]");

/** The next page to load is drawn in this theme. */
const wear = (page: Page, theme: Theme) =>
  page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);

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

/** A window's picture, and a second one of its end where it is taller than the screen lets it be. */
async function windowPicture(page: Page, window: Locator, name: string): Promise<void> {
  await still(window);
  await picture(page, name);
  const scrolled = await window.evaluate((el) => {
    if (el.scrollHeight - el.clientHeight <= 1) return false;
    el.scrollTop = el.scrollHeight;
    return true;
  });
  if (scrolled) await picture(page, `${name}-end`);
}

/** Opens the pricing page and waits until React owns its switch, so a press is never lost. */
async function openPricing(page: Page): Promise<void> {
  await page.goto(PRICING_ROUTE);
  await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
  await page.waitForFunction(() => {
    const button = document.querySelector("[data-pricing-interval]");
    return !!button && Object.keys(button).some((key) => key.startsWith("__reactFiber"));
  });
}

test.describe("pictures of every new screen of Phase 29 (plan 29-08)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(420_000);
    await dismissStrips(page);
    await hideDevBadge(page);
  });

  test("the window before Stripe's page: each paid plan, and moving up", async ({ page }) => {
    for (const theme of THEMES) {
      await wear(page, theme);
      for (const [name, as, holds, pressed] of [
        ["agreement-lower-plan", "free", "none", "low"],
        ["agreement-higher-plan", "free", "none", "high"],
        ["move-up", "low", "good-month", "high"],
      ] as const) {
        await asShaper(page, as);
        await billingStandIn(page, holds);
        await openPricing(page);
        await choose(page, pressed).click();
        await windowPicture(page, agreement(page), `${name}-${theme}`);
      }
    }
  });

  test("back from Stripe's page: the note that says which plan it is, and the one while Stripe is still checking", async ({ page }) => {
    await builtOnce(page, RAILS);
    for (const theme of THEMES) {
      await wear(page, theme);
      for (const [name, as, holds] of [
        ["note-on-plan", "low", "good-month"],
        ["note-still-checking", "free", "none"],
      ] as const) {
        await asShaper(page, as);
        await billingStandIn(page, holds);
        await page.goto(`${RAILS}?${PLAN_MARK}=${PLAN_MARK_WELCOME}`);
        await still(page.locator("[data-plan-note]"));
        await expect(page.locator("[data-viewer-panel]").first()).toBeVisible(SERVER);
        await picture(page, `${name}-${theme}`);
      }
    }
  });

  test("every view of Your plan", async ({ page }) => {
    const views: [name: string, as: TierId | "unreadable" | "visitor", holds: BillingStandInChoice][] = [
      ["free", "free", "none"],
      ["paid-month", "low", "good-month"],
      ["paid-year", "low", "good-year"],
      ["paid-higher", "high", "epic-month"],
      ["cancelled", "low", "cancelling"],
      ["card-failed", "low", "card-failed"],
      ["stopped", "free", "stopped"],
      ["given", "high", "none"],
      ["unreadable", "unreadable", "good-month"],
      ["not-open", "low", "no-key"],
      ["signed-out", "visitor", "none"],
    ];
    for (const theme of THEMES) {
      await wear(page, theme);
      for (const [name, as, holds] of views) {
        await page.context().clearCookies();
        if (as === "unreadable") await asUnreadable(page);
        else if (as === "visitor") await asVisitor(page);
        else await asShaper(page, as);
        await billingStandIn(page, holds);
        await openYourPlan(page);
        await still(yourPlan(page));
        await picture(page, `your-plan-${name}-${theme}`);
      }
    }
  });

  test("the strip that says a card failed, on RAILS and over the Board Rack, and a phone on its side", async ({ page }) => {
    await builtOnce(page, RAILS, HOME_PATH);
    await asShaper(page, "low");
    await billingStandIn(page, "card-failed");
    const own = page.viewportSize();
    const sizes = test.info().project.name === "desktop" || own === null ? [{ name: "computer", size: own }] : [{ name: "upright", size: own }, { name: "sideways", size: { width: 844, height: 340 } }];
    for (const theme of THEMES) {
      await wear(page, theme);
      for (const { name, size } of sizes) {
        if (size !== null) await page.setViewportSize(size);
        for (const [where, path] of [["rails", RAILS], ["rack", HOME_PATH]] as const) {
          await page.goto(path);
          await still(strip(page));
          await expect(page.locator(where === "rails" ? "[data-viewer-panel]" : "[data-setup-content]").first()).toBeVisible(SERVER);
          await picture(page, `strip-${where}-${name}-${theme}`);
        }
      }
    }
  });

  test("the delete box with its line about the plan", async ({ page }) => {
    await asShaper(page, "low");
    await billingStandIn(page, "good-month");
    for (const theme of THEMES) {
      await wear(page, theme);
      await page.goto(YOUR_DATA);
      const opener = page.getByRole("button", { name: YOUR_DATA_COPY.delete.button });
      const line = page.locator("[data-delete-plan-line]");
      // A press that lands before the page has woken up does nothing, and the button is gone once the box is open.
      await expect(async () => {
        if (await opener.isVisible()) await opener.click();
        await expect(line).toBeVisible({ timeout: 5_000 });
      }).toPass(SERVER);
      await page.locator("section[aria-labelledby='your-data-delete-title']").evaluate((el) => el.scrollIntoView({ block: "end" }));
      await still(line);
      await picture(page, `delete-box-${theme}`);
    }
  });
});
