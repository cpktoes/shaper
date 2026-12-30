import { expect, test, type Locator, type Page } from "@playwright/test";
import { BILLING_STAND_IN_CHOICES, billingStandInLaunch, type BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { EARLY_USER_COPY } from "../lib/billing/early-user-copy";
import { foundersCents } from "../lib/billing/founders-guard";
import { HOME_PATH } from "../lib/billing/return-path";
import { foundingDates, lastWholeDayText } from "../lib/entitlements/founding";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { billingStandIn, builtOnce, noLiveReload } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser, type EarlyChoice } from "./helpers/early";
import { dismissStrips } from "./helpers/guide";
import { asShaper } from "./helpers/plan";
import { goToScreen, screenHref } from "./helpers/screens";
import { tierView } from "./helpers/tier";

/**
 * The strip in the last week of an early user's free month (Phase 30, plan 30-07; D-12, D-21), on a computer, an iPhone
 * and an Android phone: above the rack and on the design pages, for that one week and for nobody else. The week's edges,
 * to the second, are held in `lib/early-user-server.test.ts`.
 *
 * Every word is read from the file the strip itself reads, and the price from the price list, never typed.
 */

const SERVER = { timeout: 90_000 };
const COPY = EARLY_USER_COPY.strip;
const RAILS = screenHref("RAILS");

const strip = (page: Page) => page.locator("[data-early-user-strip]");
const words = (page: Page) => page.locator("[data-early-user-strip-words]");
const seePlans = (page: Page) => page.locator("[data-early-user-strip-plans]");
const cross = (page: Page) => page.locator("[data-early-user-strip-dismiss]");
const failedCardStrip = (page: Page) => page.locator("[data-card-failed-strip]");
const rackPage = (page: Page) => page.locator("[data-setup-content]");
const drawing = (page: Page) => page.locator("[data-viewer-panel]");

const onPhone = () => test.info().project.name !== "desktop";
const press = (control: Locator) => (onPhone() ? control.tap() : control.click());

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

const monthCents = foundersCents("low", "month")!;

/** The strip's sentence, with the last whole day of the pretend shaper's free month in this browser's own time zone. */
async function sentence(page: Page): Promise<string> {
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const { freeUntil } = foundingDates(billingStandInLaunch("early-last-week", new Date()))!;
  return COPY.sentence(lastWholeDayText(freeUntil, zone)!, monthCents);
}

/** Loads RAILS and the rack and finds no strip, once each page has had time to draw one. */
async function expectNoStrip(page: Page, who: string): Promise<void> {
  for (const path of [RAILS, HOME_PATH]) {
    const html = await (await page.goto(path))!.text();
    expect(html, `${who} on ${path}: nothing of it in what the server sent`).not.toContain("freeMonthEnds");
    await expect(path === RAILS ? drawing(page).first() : rackPage(page)).toBeVisible(SERVER);
    await page.waitForTimeout(500);
    await expect(strip(page), `${who} on ${path}`).toHaveCount(0);
  }
}

test.describe("the strip in the free month's last week (plan 30-07)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await dismissStrips(page);
    await hideDevBadge(page);
    await noLiveReload(page);
    await builtOnce(page, RAILS, HOME_PATH, PRICING_ROUTE);
  });

  test("es1. in the last week it stands above the drawing and above the rack: the plan, its last whole day and the early price, with nothing under it covered", async ({ page }) => {
    await asEarlyUser(page, "early-last-week");
    for (const path of [RAILS, HOME_PATH]) {
      await page.goto(path);
      await expect(strip(page)).toHaveCount(1, SERVER);
      await expect(words(page)).toHaveText(await sentence(page));
      await expect(seePlans(page)).toHaveText(COPY.seePlans);
      await expect(cross(page)).toHaveAccessibleName(COPY.dismiss);
      await expect(failedCardStrip(page)).toHaveCount(0);
      const over = await box(strip(page));
      const under = await box(path === RAILS ? drawing(page).first() : rackPage(page));
      expect(under.y).toBeGreaterThanOrEqual(over.y + over.height - 0.5);
      if (!onPhone()) expect(over.height).toBeCloseTo(36, 0);
    }
    // Walked from page to page it stays.
    await page.goto(RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await goToScreen(page, "FINS");
    await expect(page).toHaveURL((url) => url.pathname === screenHref("FINS"), SERVER);
    await expect(strip(page)).toBeVisible();
  });

  test("es2. See Plans leads to the pricing page, from the drawing and from the rack", async ({ page }) => {
    await asEarlyUser(page, "early-last-week");
    for (const path of [RAILS, HOME_PATH]) {
      await page.goto(path);
      await expect(strip(page)).toBeVisible(SERVER);
      await press(seePlans(page));
      await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, SERVER);
      await expect(page.locator("[data-pricing-early]")).toBeVisible(SERVER);
    }
  });

  test("es3. put away with its cross: gone from the design pages and the rack for the rest of the visit, and back on the next", async ({ page, context }) => {
    await asEarlyUser(page, "early-last-week");
    await page.goto(RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await press(cross(page));
    await expect(strip(page)).toHaveCount(0);
    for (const path of [RAILS, HOME_PATH]) {
      // The server still has it to say; the browser remembers it was put away.
      const html = await (await page.goto(path))!.text();
      expect(html, path).toContain("freeMonthEnds");
      await page.waitForTimeout(1_000);
      await expect(strip(page), path).toHaveCount(0);
    }
    // A new tab is a new visit: the browser keeps the dismissal for the one tab only.
    const again = await context.newPage();
    await dismissStrips(again);
    await again.goto(RAILS);
    await expect(strip(again)).toBeVisible(SERVER);
    await again.close();
  });

  test("es4. no other choice shows it, and nor does an account held on the higher plan for good beside the last week", async ({ page }) => {
    for (const choice of Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]) {
      if (choice === "early-last-week") continue;
      if (choice.startsWith("early-")) await asEarlyUser(page, choice as EarlyChoice);
      else {
        await asShaper(page, "low");
        await billingStandIn(page, choice);
      }
      await expectNoStrip(page, choice);
    }
    await asShaper(page, "high");
    await billingStandIn(page, "early-last-week");
    await expectNoStrip(page, "held for good");
    // And while charging has not started, nobody is told anything.
    await asEarlyUser(page, "early-last-week");
    for (const view of ["live-today", "live-interim"] as const) {
      await tierView(page, view);
      await expectNoStrip(page, view);
    }
  });

  test("es5. it is never on paper", async ({ page }) => {
    await asEarlyUser(page, "early-last-week");
    await page.goto(RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await expect(strip(page)).toHaveAttribute("data-print-hide");
    await page.emulateMedia({ media: "print" });
    await expect(strip(page)).toBeHidden();
  });

  test("es6. it fits a small phone, a phone upright, a phone on its side and a computer, in a light theme and a dark one, and the drawing is still there", async ({ page }) => {
    const sizes = onPhone()
      ? [
          { name: "small", width: 360, height: 640 },
          { name: "upright", width: 390, height: 844 },
          { name: "sideways", width: 844, height: 340 },
        ]
      : [{ name: "computer", width: 1280, height: 800 }];
    await asEarlyUser(page, "early-last-week");
    for (const theme of ["daylight", "slate"] as const) {
      await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
      for (const size of sizes) {
        await page.setViewportSize(size);
        for (const path of [RAILS, HOME_PATH]) {
          const at = `${path} in ${theme}, ${size.name}`;
          await page.goto(path);
          await expect(strip(page), at).toBeVisible(SERVER);
          const over = await box(strip(page));
          for (const piece of [strip(page), strip(page).locator("p"), seePlans(page), cross(page)]) {
            const where = await box(piece);
            expect(where.x, at).toBeGreaterThanOrEqual(0);
            expect(where.x + where.width, at).toBeLessThanOrEqual(size.width + 0.5);
            expect(await piece.evaluate((el) => el.scrollWidth - el.clientWidth), at).toBeLessThanOrEqual(1);
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), at).toBeLessThanOrEqual(0);
          // One line on its side and on a computer, two upright, and the day never split across them.
          expect(over.height, at).toBeLessThanOrEqual(size.width > size.height ? 37 : 57);
          expect((await box(page.locator("[data-early-user-strip-day]"))).height, `${at}: the day on one line`).toBeLessThanOrEqual(21);
          // The widest days take no more room than that either. The page's own words are put back afterwards.
          for (const day of ["Sep 28, 2026", "Nov 30, 2028"]) {
            const [before, after] = COPY.sentence(day, monthCents).split(day);
            const tall = await words(page).evaluate(
              (el, [first, middle, last]) => {
                const own = el.innerHTML;
                el.innerHTML = `${first}<span style="white-space:nowrap">${middle}</span>${last}`;
                const { height } = el.closest("[data-early-user-strip]")!.getBoundingClientRect();
                el.innerHTML = own;
                return height;
              },
              [before, day, after],
            );
            expect(tall, `${at}: ${day}`).toBeLessThanOrEqual(size.width > size.height ? 37 : 57);
          }
          if (onPhone()) {
            for (const control of [seePlans(page), cross(page)]) {
              const where = await box(control);
              expect(where.height, at).toBeGreaterThanOrEqual(44);
              expect(where.width, at).toBeGreaterThanOrEqual(44);
            }
          }
          if (path === RAILS) {
            const drawn = await box(drawing(page).first());
            expect(drawn.y, at).toBeGreaterThanOrEqual(over.y + over.height);
            expect(size.height - drawn.y, `${at}: dots of drawing on the screen`).toBeGreaterThanOrEqual(150);
          }
        }
      }
    }
  });
});
