import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { FAQ_LINKS, FAQ_ROUTE } from "../lib/faq/faq-links";
import { TERMS_ROUTE } from "../lib/legal/documents";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { PRIVACY_ROUTE } from "../lib/privacy/copy";
import { billingStandIn, openYourPlan, yourPlan } from "./helpers/billing";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { LAUNCH_DAY_AHEAD, LAUNCH_DAY_PAST, launchDay } from "./helpers/launch-day";
import { asShaper, asVisitor } from "./helpers/plan";
import { tierView } from "./helpers/tier";

/**
 * The foot's links to Pricing and the FAQ, and the FAQ link on Your plan (Phase 31, plan 31-06; D-10), on a computer, an
 * iPhone and an Android phone.
 *
 * The foot of every page offers the two exactly while their pages can be opened: a launch notice is showing, or plans
 * are on. The suite's server has no launch day and plans off, as the live site does until the founder sets a day, so a
 * test that needs a day or a plan plays it for its own browser. The two new links' words and addresses are read from the
 * files the foot reads, never typed.
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };

const PRICING = [PRICING_COPY.footerLink, PRICING_ROUTE];
const FAQ = [FAQ_LINKS.footerLink, FAQ_ROUTE];
const LEGAL = [
  ["Terms", TERMS_ROUTE],
  ["Privacy", PRIVACY_ROUTE],
];
const TODAY = LEGAL;
const ALL_FOUR = [PRICING, FAQ, ...LEGAL];

const HOME = "/";
const DESIGN = "/design/outline";
/** A page whose foot ends a design screen's controls, one the server draws, and the home page. */
const THREE_PAGES = [HOME, DESIGN, TERMS_ROUTE];

const foot = (page: Page) => page.locator("[data-site-footer]");
const footPricing = (page: Page) => foot(page).locator("[data-footer-pricing]");
const footFaq = (page: Page) => foot(page).locator("[data-footer-faq]");

/**
 * Opens a page and answers its foot, scrolled into view. The visit is tried again if it is cut off: in WebKit the
 * development server can load the page before it once more, just as this one is asked for (`e2e/phone-chrome.spec.ts`).
 */
async function openFoot(page: Page, route: string): Promise<Locator> {
  await expect(async () => {
    await page.goto(route);
  }).toPass(SERVER);
  await expect(foot(page), route).toHaveCount(1, SERVER);
  await foot(page).scrollIntoViewIfNeeded();
  await expect(foot(page), route).toBeInViewport();
  return foot(page);
}

/** The foot's links, in order, each with its words and its address, and no other. */
async function expectFootLinks(page: Page, route: string, links: string[][]) {
  const drawn = (await openFoot(page, route)).getByRole("link");
  await expect(drawn, route).toHaveText(links.map(([words]) => words));
  expect(await drawn.evaluateAll((all) => all.map((link) => link.getAttribute("href"))), route).toEqual(links.map(([, address]) => address));
}

/** Presses a link in the foot, again if the press came before the page could take it, until its page has opened. */
async function pressInFoot(page: Page, link: Locator, route: string) {
  await expect(async () => {
    if (new URL(page.url()).pathname !== route) await link.click({ timeout: 5_000 });
    await expect(page).toHaveURL((url) => url.pathname === route, { timeout: 15_000 });
  }).toPass(SERVER);
}

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

test.describe("the foot's links to Pricing and the FAQ", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await page.addInitScript(
      ([bannerKey, tipKey]) => {
        window.sessionStorage.setItem(bannerKey, "true");
        window.localStorage.setItem(tipKey, "true");
      },
      [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
    );
    await hideDevBadge(page);
  });

  test("fl1. with no launch day and plans off, or at interim, the foot is Terms and Privacy and no other link", async ({ page }) => {
    for (const view of [null, "live-interim"] as const) {
      if (view) await tierView(page, view);
      for (const route of THREE_PAGES) {
        await expectFootLinks(page, route, TODAY);
        // Nothing else on the page leads to an address that is not found.
        await expect(page.locator(`a[href="${PRICING_ROUTE}"], a[href="${FAQ_ROUTE}"]`), route).toHaveCount(0);
      }
    }
  });

  test("fl2. with a launch day ahead and plans off, the foot reads Pricing, FAQ, Terms, Privacy on every page, and FAQ opens the FAQ", async ({ page }) => {
    await launchDay(page, LAUNCH_DAY_AHEAD);
    // The pricing page's own address is walked too. Until plan 31-05 it answers "not found" before plans are on, and
    // the foot under that page is the same one, so the links are read either way.
    for (const route of [...THREE_PAGES, FAQ_ROUTE, PRICING_ROUTE]) await expectFootLinks(page, route, ALL_FOUR);
    // For the same reason the Pricing link's address is read here and not pressed; fl4 presses it.
    await openFoot(page, HOME);
    await look(page, "foot-home");
    await pressInFoot(page, footFaq(page), FAQ_ROUTE);
    await expect(page.locator("[data-faq-page]")).toBeVisible(SERVER);
    await openFoot(page, DESIGN);
    await look(page, "foot-design");
  });

  test("fl2b. at interim, as the live site is, a launch day ahead draws the same four links", async ({ page }) => {
    await tierView(page, "live-interim");
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await expectFootLinks(page, HOME, ALL_FOUR);
  });

  test("fl3. with the launch day past and plans still off, the same four links", async ({ page }) => {
    await launchDay(page, LAUNCH_DAY_PAST);
    for (const route of THREE_PAGES) await expectFootLinks(page, route, ALL_FOUR);
  });

  test("fl4. with plans on and no launch day, the same four links, and both pages open", async ({ page }) => {
    await asVisitor(page);
    for (const route of THREE_PAGES) await expectFootLinks(page, route, ALL_FOUR);
    await pressInFoot(page, footPricing(page), PRICING_ROUTE);
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await pressInFoot(page, footFaq(page), FAQ_ROUTE);
    await expect(page.locator("[data-faq-page]")).toBeVisible(SERVER);
  });

  test("fl5. on a phone 360 dots wide the four links fit: nothing runs off the side, the foot ends its scroller, and each has a finger's box", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "a phone's width");
    await page.setViewportSize({ width: 360, height: 640 });
    await launchDay(page, LAUNCH_DAY_AHEAD);
    for (const route of THREE_PAGES) {
      const footer = await openFoot(page, route);
      await expect(footer.getByRole("link"), route).toHaveCount(ALL_FOUR.length);
      const read = await footer.evaluate((el) => {
        let scroller: HTMLElement | null = el.parentElement;
        while (scroller && !/^(auto|scroll)$/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
        // Anything with a height that comes after the foot, on the way up to its scroller.
        const after: string[] = [];
        for (let node: Element | null = el; node && node !== scroller; node = node.parentElement) {
          for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
            if (next.getBoundingClientRect().height > 0) after.push(`${next.tagName} ${next.textContent?.slice(0, 40)}`);
          }
        }
        const links = [...el.querySelectorAll("a")];
        return {
          pageWidth: document.documentElement.scrollWidth,
          scrolls: scroller !== null,
          spill: scroller === null ? null : scroller.scrollWidth - scroller.clientWidth,
          edges: links.map((link) => link.getBoundingClientRect()).map(({ left, right }) => [left, right]),
          rows: new Set(links.map((link) => Math.round(link.getBoundingClientRect().top))).size,
          boxes: links.map((link) => parseFloat(getComputedStyle(link, "::after").height)),
          after,
        };
      });
      expect(read.pageWidth, route).toBeLessThanOrEqual(360);
      expect(read.scrolls, route).toBe(true);
      expect(read.spill, route).toBe(0);
      expect(read.rows, `${route}: the four links stand in one row`).toBe(1);
      for (const [left, right] of read.edges) {
        expect(left, route).toBeGreaterThanOrEqual(0);
        expect(right, route).toBeLessThanOrEqual(360);
      }
      for (const height of read.boxes) expect(height, route).toBeGreaterThanOrEqual(44);
      expect(read.after, `${route}: nothing comes after the foot`).toEqual([]);
    }
  });

  test("fl6. Your plan ends with one link to the FAQ, outside the plan's own words and buttons, and it opens the FAQ", async ({ page }, testInfo) => {
    await asShaper(page, "low");
    await billingStandIn(page, "good-month");
    await openYourPlan(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "paid", SERVER);
    const panel = page.locator("[data-your-plan-stand-in-panel]");
    const link = panel.locator(`a[href="${FAQ_ROUTE}"]`);
    await expect(link).toHaveCount(1);
    await expect(link).toHaveText(FAQ_LINKS.link);
    await expect(link).toHaveAttribute("data-your-plan-faq");
    await expect(yourPlan(page).locator("[data-your-plan-faq]")).toHaveCount(0);
    // The page's last line: no words and no button come after it.
    const last = await panel.evaluate((el) => {
      const links = [...el.querySelectorAll("p, a, button, h1, h2")];
      return links.at(-1)?.hasAttribute("data-your-plan-faq") ?? false;
    });
    expect(last).toBe(true);
    if (testInfo.project.name !== "desktop") expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await look(page, "your-plan");
    await link.click();
    await expect(page.locator("[data-faq-page]")).toBeVisible(SERVER);
  });

  test("fl7. with plans off and no launch day, Your plan has no link to a page that is not found", async ({ page }) => {
    await tierView(page, "live-today");
    await brandStandIn(page, "wide");
    await billingStandIn(page, "good-month");
    await openYourPlan(page);
    await expect(yourPlan(page)).not.toHaveAttribute("data-your-plan", "checking", SERVER);
    await expect(page.locator("[data-your-plan-faq]")).toHaveCount(0);
  });
});
