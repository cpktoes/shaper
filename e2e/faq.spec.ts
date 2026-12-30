import { expect, test, type Page } from "@playwright/test";
import { NOT_FOUND_COPY } from "../lib/error-pages/copy";
import { FAQ_LINKS, FAQ_ROUTE, faqTopLine } from "../lib/faq/faq-links";
import { LAUNCH_DAY_COOKIE, launchDatesOf, launchNoticeAt } from "../lib/launch/launch-day";

/**
 * The FAQ page (Phase 31, LEGAL-03), signed out. The suite's server has no launch day, as the live site has none until
 * the founder sets one; a test that needs one plays it for its own browser. Every expected word is built from the app's
 * own files, never typed.
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
const DAY_AHEAD = "2098-06-15";
const DAY_PAST = "2026-01-15";

async function launchDay(page: Page, day: string) {
  await page.context().addCookies([{ name: LAUNCH_DAY_COOKIE, value: day, url: test.info().project.use.baseURL! }]);
}

test.describe("the FAQ page", () => {
  test("f1. with no launch day and plans off it is an address that does not exist", async ({ page }) => {
    const response = await page.goto(FAQ_ROUTE);
    await expect(page.locator("[data-not-found-page]")).toBeVisible(SERVER);
    await expect(page.locator("[data-faq-page]")).toHaveCount(0);
    await expect(page).toHaveTitle(NOT_FOUND_COPY.pageTitle);
    expect(response?.status()).toBe(404);
  });

  test("f2. with a launch day ahead it opens signed out, and its top line names the day", async ({ page }) => {
    await launchDay(page, DAY_AHEAD);
    await page.goto(FAQ_ROUTE);
    const faq = page.locator("[data-faq-page]");
    await expect(faq).toBeVisible(SERVER);
    await expect(page).toHaveTitle(FAQ_LINKS.pageTitle);
    await expect(faq.getByRole("heading", { level: 1 })).toHaveText(FAQ_LINKS.heading);
    const expected = faqTopLine(launchNoticeAt(DAY_AHEAD, false, new Date()));
    expect(expected).toContain(launchDatesOf(DAY_AHEAD)!.launchDay);
    await expect(faq.locator("[data-faq-top]")).toHaveText(expected!);
  });

  test("f3. with the launch day past and plans still off, its top line says soon and names no day", async ({ page }) => {
    await launchDay(page, DAY_PAST);
    await page.goto(FAQ_ROUTE);
    const faq = page.locator("[data-faq-page]");
    await expect(faq).toBeVisible(SERVER);
    await expect(faq.locator("[data-faq-top]")).toHaveText(faqTopLine(launchNoticeAt(DAY_PAST, false, new Date()))!);
    await expect(faq).not.toContainText("Plans start on");
  });
});
