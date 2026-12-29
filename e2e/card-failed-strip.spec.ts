import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { BILLING_COPY } from "../lib/billing/billing-copy";
import { BILLING_STAND_IN_CHOICES, BILLING_STAND_IN_TO, billingStandInFacts, type BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { planViewDayText, planViewOf } from "../lib/billing/plan-view";
import { HOME_PATH } from "../lib/billing/return-path";
import { LIMITS, TIER_NAMES } from "../lib/entitlements/tier-table";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { billingStandIn, builtOnce, standInNowHolds, standInPage, standInPaid } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips, openPreset } from "./helpers/guide";
import { practiceCounts } from "./helpers/limits";
import { asShaper, asUnreadable, asVisitor } from "./helpers/plan";
import { goToScreen, screenHref } from "./helpers/screens";
import { tierView } from "./helpers/tier";

/**
 * The strip that tells a shaper their card failed, walked in a browser on a computer, an iPhone and an Android phone
 * (Phase 29, plan 29-12; D-06, BILL-06): on the design pages and above the rack, with the day to fix it by, Fix Card out
 * to Stripe's page, and a cross that puts it away for the visit.
 *
 * The suite is signed out and never sends Stripe a request. `asShaper` plays a signed-in shaper on the lower paid plan and
 * the stand-in (`e2e/helpers/billing.ts`) says what Stripe holds, so `card-failed` is a plan whose card failed two days
 * ago. The rule itself, day by day and from a real record, is held in `lib/billing/card-failed-server.test.ts`.
 *
 * Every word checked here is read from the file the page itself reads, never typed.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const COPY = BILLING_COPY.cardFailedStrip;
const REFUSALS = BILLING_COPY.yourPlan.refusals;
const RAILS = screenHref("RAILS");

const strip = (page: Page) => page.locator("[data-card-failed-strip]");
const fixCard = (page: Page) => page.locator("[data-card-failed-fix]");
const cross = (page: Page) => page.locator("[data-card-failed-dismiss]");
const fullRackStrip = (page: Page) => page.locator("[data-rack-full-strip]");
/** The rack page's own scroller content, and a design page's drawing. */
const rackPage = (page: Page) => page.locator("[data-setup-content]");
const drawing = (page: Page) => page.locator("[data-viewer-panel]");

/** A finger's project: its controls draw 44 dots tall. */
const onPhone = () => test.info().project.name !== "desktop";

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/** A shaper on the lower paid plan whose card failed two days ago. */
async function cardFailed(page: Page) {
  await asShaper(page, "low");
  await billingStandIn(page, "card-failed");
}

/** The strip's sentence, with the same day Your plan names, in this browser's own time zone. */
async function sentence(page: Page): Promise<string> {
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const now = new Date();
  const day = planViewDayText(planViewOf(billingStandInFacts("card-failed", now), null, now), zone);
  if (day === null) throw new Error("the card-failed choice names no day");
  return COPY.sentence(TIER_NAMES.low, day);
}

/** Presses with a finger on a phone and with the mouse on a computer. */
const press = (control: Locator) => (onPhone() ? control.tap() : control.click());

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

test.describe("the strip that says a card failed (plan 29-12)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await dismissStrips(page);
    await hideDevBadge(page);
    // The development server builds a page the first time it is asked for, and a page being left can load itself again
    // meanwhile. Every walk here moves between these two.
    await builtOnce(page, RAILS, HOME_PATH);
  });

  test("cf1. on every design page and above the rack: the card, the day and the plan, in the page's own flow with nothing under it covered", async ({ page }) => {
    await cardFailed(page);
    await page.goto(RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await expect(strip(page).locator("p")).toHaveText(await sentence(page));
    await expect(fixCard(page)).toHaveText(COPY.fix);
    await expect(cross(page)).toHaveAccessibleName(COPY.dismiss);

    // Under the top bar, over the drawing, overlapping neither.
    const bar = await box(page.locator("nav[data-print-hide], header[data-print-hide]").filter({ visible: true }).first());
    const over = await box(strip(page));
    expect(over.y).toBeGreaterThanOrEqual(bar.y + bar.height - 0.5);
    expect((await box(drawing(page).first())).y).toBeGreaterThanOrEqual(over.y + over.height);
    if (!onPhone()) expect(over.height, "one line on a computer").toBeLessThanOrEqual(37);

    // Walked from page to page it stays.
    await goToScreen(page, "FINS");
    await expect(page).toHaveURL((url) => url.pathname === screenHref("FINS"), SERVER);
    await expect(strip(page)).toBeVisible();

    // The rack, with a board on it: the strip stands above the rack's own scroller.
    await openPreset(page, "fish", "TEMPLATE");
    await page.goto(HOME_PATH);
    await expect(strip(page)).toHaveCount(1, SERVER);
    await expect(strip(page).locator("p")).toHaveText(await sentence(page));
    const above = await box(strip(page));
    expect((await box(rackPage(page))).y).toBeGreaterThanOrEqual(above.y + above.height - 0.5);
  });

  test("cf2. Fix Card leaves for Stripe's page once however fast it is pressed, and the way back is the page it was pressed on; the card mended, the strip is gone", async ({ page }) => {
    for (const from of [RAILS, HOME_PATH]) {
      await cardFailed(page);
      await page.goto(from);
      await expect(strip(page)).toBeVisible(SERVER);
      const asked: string[] = [];
      const listen = (request: { method(): string; headers(): Record<string, string>; postData(): string | null }) => {
        if (request.method() === "POST" && request.headers()["next-action"] && (request.postData() ?? "").includes('"card"')) asked.push(request.postData() ?? "");
      };
      page.on("request", listen);
      await fixCard(page).dblclick();
      await expect(standInPage(page)).toBeVisible(SERVER);
      page.off("request", listen);
      // One ask, and all it says is which of Stripe's pages and where the shaper was.
      expect(asked.map((body) => JSON.parse(body))).toEqual([["card", from]]);
      expect(new URL(page.url()).searchParams.get(BILLING_STAND_IN_TO)).toMatch(new RegExp(`^${from}\\?`));

      // A new card saved on Stripe's page pays what is owed: the plan is paid up again.
      await standInNowHolds(page, "good-month");
      await standInPaid(page).click();
      await expect(page).toHaveURL((url) => url.pathname === from && url.search === "", SERVER);
      await expect(from === RAILS ? drawing(page).first() : rackPage(page)).toBeVisible(SERVER);
      await expect(strip(page)).toHaveCount(0);
    }
  });

  test("cf3. put away with its cross: gone from the design pages and the rack and after a reload, and back on a new visit", async ({ page, context }) => {
    await cardFailed(page);
    await page.goto(RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await press(cross(page));
    await expect(strip(page)).toHaveCount(0);

    await goToScreen(page, "FINS");
    await expect(strip(page)).toHaveCount(0);
    for (const path of [RAILS, HOME_PATH]) {
      // The server still says the card failed; the browser remembers it was put away.
      const html = await (await page.goto(path))!.text();
      expect(html, path).toContain("fixBy");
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

  test("cf4. a press that has nowhere to go says so in the sentence's place, and Fix Card wakes again", async ({ page }) => {
    await cardFailed(page);
    await page.goto(RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    const height = (await box(strip(page))).height;

    // The plan ended while the page was open, then payment was switched off on the server.
    await billingStandIn(page, "none");
    await press(fixCard(page));
    await expect(strip(page).locator("p")).toHaveText(REFUSALS.noPlan, SERVER);
    await expect(fixCard(page)).toBeEnabled();
    expect((await box(strip(page))).height).toBeLessThanOrEqual(height + 0.5);
    await billingStandIn(page, "no-key");
    await press(fixCard(page));
    await expect(strip(page).locator("p")).toHaveText(REFUSALS.notOpen, SERVER);
    await expect(fixCard(page)).toBeEnabled();
    expect(new URL(page.url()).pathname).toBe(RAILS);
  });

  /** Loads RAILS and the rack and finds no strip, and no word of one in what the server sent. */
  async function expectNoStrip(page: Page, who: string) {
    for (const path of [RAILS, HOME_PATH]) {
      const html = await (await page.goto(path))!.text();
      expect(html, `${who} on ${path}`).not.toContain("fixBy");
      await expect(path === RAILS ? drawing(page).first() : rackPage(page)).toBeVisible(SERVER);
      await page.waitForTimeout(500);
      await expect(strip(page), `${who} on ${path}`).toHaveCount(0);
    }
  }

  test("cf5. every other answer Stripe can give, and no answer at all: no strip", async ({ page }) => {
    await asShaper(page, "low");
    await expectNoStrip(page, "a shaper with no answer from Stripe");
    const others = (Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]).filter((choice) => choice !== "card-failed");
    expect(others.length).toBeGreaterThanOrEqual(6);
    for (const choice of others) {
      await billingStandIn(page, choice);
      await expectNoStrip(page, choice);
    }
  });

  test("cf6. with a failed card and the plans switched off, at interim, a plan that can't be read, the free plan, and a visitor: no strip", async ({ page }) => {
    await cardFailed(page);
    for (const view of ["live-today", "live-interim", "free"] as const) {
      await tierView(page, view);
      await expectNoStrip(page, view);
    }
    await asUnreadable(page);
    await expectNoStrip(page, "unreadable");
    await page.context().clearCookies();
    await asVisitor(page, "low");
    await billingStandIn(page, "card-failed");
    await expectNoStrip(page, "a visitor");
  });

  test("cf7. the strip is never on paper", async ({ page }) => {
    await cardFailed(page);
    await page.goto(RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await expect(strip(page)).toHaveAttribute("data-print-hide");
    await page.emulateMedia({ media: "print" });
    await expect(strip(page)).toBeHidden();
  });

  test("cf8. it fits a small phone, a phone upright, a phone on its side and a computer, in a light theme and a dark one, and the drawing is still there", async ({ page }) => {
    const sizes = onPhone()
      ? [
          { name: "small", width: 360, height: 640 },
          { name: "upright", width: 390, height: 844 },
          { name: "sideways", width: 844, height: 340 },
        ]
      : [{ name: "computer", width: 1280, height: 800 }];
    await cardFailed(page);
    for (const theme of ["daylight", "slate"] as const) {
      await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
      for (const size of sizes) {
        await page.setViewportSize(size);
        for (const path of [RAILS, HOME_PATH]) {
          const at = `${path} in ${theme}, ${size.name}`;
          await page.goto(path);
          await expect(page.locator("html"), at).toHaveClass(new RegExp(`(^| )theme-${theme}( |$)`));
          await expect(strip(page), at).toBeVisible(SERVER);
          await expect(path === RAILS ? drawing(page).first() : rackPage(page), at).toBeVisible(SERVER);
          await look(page, `card-failed-${path === RAILS ? "rails" : "rack"}-${theme}-${size.name}`);

          // Whole on the screen, with every word of the sentence and nothing pushed out of the side.
          const over = await box(strip(page));
          for (const piece of [strip(page), strip(page).locator("p"), fixCard(page), cross(page)]) {
            const where = await box(piece);
            expect(where.x, at).toBeGreaterThanOrEqual(0);
            expect(where.x + where.width, at).toBeLessThanOrEqual(size.width + 0.5);
            expect(await piece.evaluate((el) => el.scrollWidth - el.clientWidth), at).toBeLessThanOrEqual(1);
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), at).toBeLessThanOrEqual(0);
          // One line on its side and on a computer, two upright: every dot is taken from the drawing.
          expect(over.height, at).toBeLessThanOrEqual(size.width > size.height ? 37 : 57);
          expect((await box(strip(page).locator("p span"))).height, `${at}: the day on one line`).toBeLessThanOrEqual(21);

          if (onPhone()) {
            for (const control of [fixCard(page), cross(page)]) {
              const where = await box(control);
              expect(where.height, at).toBeGreaterThanOrEqual(44);
              expect(where.width, at).toBeGreaterThanOrEqual(44);
            }
          }
          // The widest days and the longest thing a press can answer take no more room than that either.
          const paragraph = strip(page).locator("p");
          for (const words of [...["Sep 28, 2026", "Nov 30, 2028"].map((day) => COPY.sentence(TIER_NAMES.low, day)), ...Object.values(REFUSALS)]) {
            const lines = await paragraph.evaluate((el, text) => {
              // Measured on a copy, so the page's own words are left alone.
              const copy = el.cloneNode(false) as HTMLElement;
              copy.innerHTML = text.replace(/[A-Z][a-z]{2} \d+, \d{4}/, (day) => `<span style="white-space:nowrap">${day}</span>`);
              const own = el as HTMLElement;
              own.style.display = "none";
              own.after(copy);
              const height = copy.closest("[data-card-failed-strip]")!.getBoundingClientRect().height;
              copy.remove();
              own.style.display = "";
              return height;
            }, words);
            expect(lines, `${at}: ${words}`).toBeLessThanOrEqual(size.width > size.height ? 37 : 57);
          }
          if (path === RAILS) {
            // The drawing starts under the strip and well inside the screen.
            const drawn = await box(drawing(page).first());
            expect(drawn.y, at).toBeGreaterThanOrEqual(over.y + over.height);
            expect(size.height - drawn.y, `${at}: dots of drawing on the screen`).toBeGreaterThanOrEqual(150);
          }
        }
      }
    }
  });

  test("cf9. a full rack as well as a failed card: both strips, one over the other, and the drawing still under them", async ({ page }) => {
    if (onPhone()) await page.setViewportSize({ width: 844, height: 340 });
    await cardFailed(page);
    await practiceCounts(page, { saved: LIMITS.low.savedBoards });
    await page.goto(RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await expect(fullRackStrip(page)).toBeVisible(SERVER);
    const first = await box(fullRackStrip(page));
    const second = await box(strip(page));
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height - 0.5);
    const drawn = await box(drawing(page).first());
    expect(drawn.y).toBeGreaterThanOrEqual(second.y + second.height);
    expect(page.viewportSize()!.height - drawn.y).toBeGreaterThanOrEqual(120);
    await look(page, "card-failed-with-full-rack");
    // Each has its own cross.
    await press(cross(page));
    await expect(strip(page)).toHaveCount(0);
    await expect(fullRackStrip(page)).toBeVisible();
  });
});
