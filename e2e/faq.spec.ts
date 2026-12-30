import { expect, test, type Locator, type Page } from "@playwright/test";
import { LIMITS, TIER_PRICE_CENTS } from "../lib/entitlements/tier-table";
import { NOT_FOUND_COPY } from "../lib/error-pages/copy";
import { faqEntries } from "../lib/faq/faq-copy";
import { FAQ_LINKS, FAQ_ROUTE, faqTopLine } from "../lib/faq/faq-links";
import { launchDatesOf, launchNoticeAt } from "../lib/launch/launch-day";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { hideDevBadge } from "./helpers/dev-badge";
import { LAUNCH_DAY_AHEAD, LAUNCH_DAY_PAST, launchDay } from "./helpers/launch-day";
import { asVisitor } from "./helpers/plan";
import { tierView } from "./helpers/tier";

/**
 * The FAQ page (Phase 31, LEGAL-03, D-10), signed out, on a computer, an iPhone and an Android phone. The suite's server
 * has no launch day and plans off, as the live site does until the founder sets a day; a test that needs one plays it
 * for its own browser. Every expected word, price and day is read from the app's own files, never typed.
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
/** Any day written the way the app writes one, or with its month in full. */
const WRITTEN_DAY = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}, \d{4}\b/;

const topLineFor = (day: string) => faqTopLine(launchNoticeAt(day, false, new Date()))!;

async function openFaq(page: Page): Promise<Locator> {
  await page.goto(FAQ_ROUTE);
  const faq = page.locator("[data-faq-page]");
  await expect(faq).toBeVisible(SERVER);
  await expect(page).toHaveTitle(FAQ_LINKS.pageTitle);
  await expect(faq.getByRole("heading", { level: 1 })).toHaveText(FAQ_LINKS.heading);
  return faq;
}

async function expectNotFound(page: Page) {
  const response = await page.goto(FAQ_ROUTE);
  await expect(page.locator("[data-not-found-page]")).toBeVisible(SERVER);
  await expect(page.locator("[data-faq-page]")).toHaveCount(0);
  await expect(page).toHaveTitle(NOT_FOUND_COPY.pageTitle);
  expect(response?.status()).toBe(404);
}

/** The twelve questions as headings, in order, each with its own answer under it. */
async function expectTheTwelve(faq: Locator) {
  const entries = faqEntries();
  await expect(faq.getByRole("heading", { level: 2 })).toHaveText(entries.map(({ question }) => question));
  const drawn = faq.locator("[data-faq-entry]");
  await expect(drawn).toHaveCount(entries.length);
  for (const [at, { answer }] of entries.entries()) await expect(drawn.nth(at).locator("p")).toHaveText([...answer]);
}

test.describe("the FAQ page", () => {
  test.beforeEach(async ({ page }) => {
    await hideDevBadge(page);
  });

  test("f1. with no launch day it is an address that does not exist: plans off, at interim, and with a mistyped day", async ({ page }) => {
    await expectNotFound(page);
    await launchDay(page, "2098-6-15");
    await expectNotFound(page);
    await page.context().clearCookies();
    await tierView(page, "live-interim");
    await expectNotFound(page);
  });

  test("f2. with a launch day ahead it opens signed out: the day in its top line, the twelve answers, and the link to the plans", async ({ page }) => {
    await launchDay(page, LAUNCH_DAY_AHEAD);
    const faq = await openFaq(page);
    expect(topLineFor(LAUNCH_DAY_AHEAD)).toContain(launchDatesOf(LAUNCH_DAY_AHEAD)!.launchDay);
    await expect(faq.locator("[data-faq-top]")).toHaveText(topLineFor(LAUNCH_DAY_AHEAD));
    await expectTheTwelve(faq);

    for (const { month, year } of Object.values(TIER_PRICE_CENTS)) {
      await expect(faq).toContainText(`${priceText(month)} a month or ${priceText(year)} a year`);
    }
    for (const { savedBoards } of Object.values(LIMITS)) await expect(faq).toContainText(`saves up to ${savedBoards} boards`);

    const link = faq.locator("[data-faq-pricing]");
    await expect(link).toHaveText(FAQ_LINKS.toPricing);
    await expect(link).toHaveAttribute("href", PRICING_ROUTE);
    await expect(faq.locator(`a[href="${PRICING_ROUTE}"]:not([data-site-footer] a)`)).toHaveCount(1);
  });

  test("f3. at interim, as the live site is, a launch day ahead opens it too", async ({ page }) => {
    await tierView(page, "live-interim");
    await launchDay(page, LAUNCH_DAY_AHEAD);
    const faq = await openFaq(page);
    await expect(faq.locator("[data-faq-top]")).toHaveText(topLineFor(LAUNCH_DAY_AHEAD));
  });

  test("f4. with the launch day past and plans still off, it says soon, and names no day anywhere", async ({ page }) => {
    await launchDay(page, LAUNCH_DAY_PAST);
    const faq = await openFaq(page);
    await expect(faq.locator("[data-faq-top]")).toHaveText(topLineFor(LAUNCH_DAY_PAST));
    await expect(faq).not.toContainText("Plans start on");
    await expectTheTwelve(faq);
    expect(await faq.innerText()).not.toMatch(WRITTEN_DAY);
  });

  test("f5. with plans on it is open with no top line, whatever the launch day, and its link lands on the pricing page", async ({ page }) => {
    await asVisitor(page);
    await launchDay(page, LAUNCH_DAY_AHEAD);
    const faq = await openFaq(page);
    await expect(faq.locator("[data-faq-top]")).toHaveCount(0);
    await expectTheTwelve(faq);
    expect(await faq.innerText()).not.toMatch(WRITTEN_DAY);
    await faq.locator("[data-faq-pricing]").click();
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
  });

  test("f6. on a phone 360 dots wide nothing runs off the side", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "a phone's width");
    await page.setViewportSize({ width: 360, height: 640 });
    await launchDay(page, LAUNCH_DAY_AHEAD);
    const faq = await openFaq(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const wide = await faq.evaluate((main) =>
      [main, ...main.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().right > 360.5 || (el === main && el.scrollWidth > el.clientWidth)).map((el) => `${el.tagName} ${el.textContent?.slice(0, 40)}`),
    );
    expect(wide).toEqual([]);
    const link = faq.locator("[data-faq-pricing]");
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport();
  });
});
