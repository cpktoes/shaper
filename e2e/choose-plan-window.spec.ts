import { expect, test, type Locator, type Page } from "@playwright/test";
import { billingStandInLaunch } from "../lib/billing/billing-stand-in";
import { foundingDates, lastWholeDayText } from "../lib/entitlements/founding";
import { CHOOSE_PLAN_COPY } from "../lib/launch/choose-plan-copy";
import { noLiveReload } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser } from "./helpers/early";
import { dismissStrips, openPreset } from "./helpers/guide";
import { storedOpenBoard } from "./helpers/open-board";
import { expectKept, freeChoice, planChoice, planWindow } from "./helpers/plan-choice";
import { goToScreen, screenHref } from "./helpers/screens";

/**
 * The choose-a-plan window (Phase 32, plan 32-06; D-11, D-12, D-14), on a computer, an iPhone and an Android phone. From
 * launch day it stands in front of every signed-in shaper once, so what matters most here is that it can always be
 * answered in one press, that it never comes back once it is, and that the board beneath is as it was.
 *
 * This suite has no real session, so the window is only ever there for a test that plays it (`planChoice` in
 * `e2e/helpers/plan-choice.ts`). Who is asked on the live site is held in `lib/launch/plan-choice-rule.test.ts`, what is
 * kept in `lib/launch/plan-choice-action.test.ts`, and the words in `lib/launch/words-page-32.test.ts`. The names cw4 to
 * cw18 are the plan's.
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
const HOME = "/";
const TEMPLATE = screenHref("TEMPLATE");
const RAILS = screenHref("RAILS");
const { early: EARLY } = CHOOSE_PLAN_COPY;

const line = (page: Page) => page.locator("[data-choose-plan-line]");
/** What stands under the window: the rack page's own content, or a design page's drawing. */
const under = (page: Page, path: string) => (path === HOME ? page.locator("[data-setup-content]") : page.locator("[data-viewer-panel]").first());

const onPhone = () => test.info().project.name !== "desktop";
const press = (control: Locator) => (onPhone() ? control.tap() : control.click());

/** Loads a page and waits for what stands on it. */
async function open(page: Page, path: string): Promise<void> {
  await expect(async () => {
    await page.goto(path);
  }).toPass(SERVER);
  await expect(under(page, path)).toBeVisible(SERVER);
}

/** Loads a page and waits for the window over it. */
async function openAsked(page: Page, path: string): Promise<void> {
  await open(page, path);
  await expect(planWindow(page)).toBeVisible(SERVER);
}

/** No window, once the page has had time to draw one. */
async function expectNoWindow(page: Page, why: string): Promise<void> {
  await page.waitForTimeout(1_000);
  await expect(planWindow(page), why).toHaveCount(0);
}

/** A new visit in the same browser: a tab of its own, with its cookies and none of its visit's memory. */
async function nextVisit(page: Page): Promise<Page> {
  const next = await page.context().newPage();
  await quiet(next);
  return next;
}

async function quiet(page: Page): Promise<void> {
  await dismissStrips(page);
  await hideDevBadge(page);
  await noLiveReload(page);
}

/** The last whole day of the pretend early user's free month and of their 60 days, in this browser's own time zone. */
async function daysOf(page: Page): Promise<{ free: string; half: string }> {
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const dates = foundingDates(billingStandInLaunch("early-free", new Date()))!;
  return { free: lastWholeDayText(dates.freeUntil, zone)!, half: lastWholeDayText(dates.halfPriceUntil, zone)! };
}

test.describe("the choose-a-plan window (plan 32-06)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await quiet(page);
  });

  test("cw4. an early user is thanked, with their own two days, on the home page and on a design page, and only an answer closes it", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await planChoice(page, "early");
    for (const path of [HOME, RAILS]) {
      await openAsked(page, path);
      const { free, half } = await daysOf(page);
      const window = planWindow(page);
      await expect(window).toHaveAccessibleName(EARLY.title);
      await expect(line(page)).toHaveText([EARLY.freeMonth(free), EARLY.halfPrice(half), EARLY.boards, EARLY.afterFree(free)]);
      await expect(freeChoice(page)).toHaveText(EARLY.keepFree);
      await expect(window.getByRole("button", { name: "Close" })).toHaveCount(0);
      await page.keyboard.press("Escape");
      await page.mouse.click(5, 5);
      await expectStays(page);
    }
  });

  test("cw5. one press keeps the plan and closes it, the board beneath is as it was, and it never comes back", async ({ page }) => {
    await openPreset(page, "fish", "TEMPLATE");
    const slider = page.getByRole("slider").first();
    await slider.focus();
    await slider.press("ArrowRight");
    await slider.press("ArrowRight");
    const outline = page.locator("[data-board-silhouette='outline']").first();
    const drawn = (await outline.getAttribute("d"))!;
    await expect.poll(async () => (await storedOpenBoard(page))?.dirty, SERVER).toBe(true);
    await page.waitForTimeout(1_000);
    const board = (await storedOpenBoard(page))!;

    await asEarlyUser(page, "early-free");
    await planChoice(page, "early");
    await openAsked(page, TEMPLATE);
    await expect(outline).toHaveAttribute("d", drawn, SERVER);
    // Read by its mark and not by its role: while the window is up, the page beneath is hidden from a screen reader.
    const openTab = page.locator('[role="tab"][aria-selected="true"]');
    const tab = await openTab.allTextContents();
    expect(tab.length).toBeGreaterThan(0);
    await page.evaluate(() => Object.assign(window, { sameLoad: true }));

    await press(freeChoice(page));
    await expect(planWindow(page)).toHaveCount(0);
    await expectKept(page, "answered", false);
    await page.waitForTimeout(1_000);
    await expect(outline).toHaveAttribute("d", drawn);
    expect((await storedOpenBoard(page))!.snapshot).toEqual(board.snapshot);
    expect(await openTab.allTextContents()).toEqual(tab);
    expect(page.url()).toContain(TEMPLATE);
    expect(await page.evaluate(() => "sameLoad" in window), "nothing was loaded again").toBe(true);

    await goToScreen(page, "RAILS");
    await expectNoWindow(page, "the next page");
    for (const path of [RAILS, HOME]) {
      await open(page, path);
      await expectNoWindow(page, `${path}, loaded again`);
    }
    const next = await nextVisit(page);
    await open(next, HOME);
    await expectNoWindow(next, "the next visit");
  });

  test("cw7. an answer that can't be kept lets the shaper through for the visit, and it asks again at the next", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await planChoice(page, "save-fails");
    await openAsked(page, RAILS);
    await press(freeChoice(page));
    await expect(planWindow(page)).toHaveCount(0);
    for (const path of [RAILS, HOME]) {
      await open(page, path);
      await expectNoWindow(page, `${path}, the same visit`);
    }
    const next = await nextVisit(page);
    await openAsked(next, HOME);
  });

  test("cw8. with nothing to ask there is no window, for a visitor, for a shaper and for one who has answered", async ({ page }) => {
    const none = async (who: string) => {
      for (const path of [HOME, RAILS]) {
        await open(page, path);
        await expectNoWindow(page, `${who} on ${path}`);
      }
    };
    await none("a visitor");
    await asEarlyUser(page, "early-free");
    await none("an early user the server does not ask");
    await planChoice(page, "answered");
    await none("one who has answered");
  });
});

/** The window is still there, once it has had time to go. */
async function expectStays(page: Page): Promise<void> {
  await page.waitForTimeout(600);
  await expect(planWindow(page)).toBeVisible();
}
