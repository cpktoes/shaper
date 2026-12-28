import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { RACK_COPY } from "../components/setup/rack-config";
import { PRIVATE_BOARDS_URL } from "../components/setup/use-private-count";
import { LIMITS, TIER_NAMES, type TierId } from "../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { RACK_STAND_IN_ROUTE } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { settled } from "./helpers/settings";
import { tierView } from "./helpers/tier";

/**
 * The save box's one line, plan by plan (Phase 27, D-31, D-32): where a new board goes. The box opens only for somebody
 * Clerk says is signed in, so `standInClerk` plays that in the browser and `asShaper` plays the plan on the server. The
 * private boards counted are the practice rack's, through the real route. The server still has no session, so a Save
 * pressed here is sent and refused, which is all these tests need of it.
 */

const SERVER = { timeout: 90_000 };
const ALLOWANCE = LIMITS.low.privateBoards!;
const LINK = SHOP_COPY.saveBox.link;
const COUNT_ROUTE = `**${PRIVATE_BOARDS_URL}`;

const box = (page: Page) => page.getByRole("dialog", { name: "Name this board" });
const line = (page: Page) => box(page).locator("[data-save-box-shop-line]");
const answer = (used: number | null) => (route: Route) => route.fulfill({ json: { used } });

/** Every ask for the count this page makes, from now on. */
function countsAsked(page: Page): string[] {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === PRIVATE_BOARDS_URL) asked.push(request.url());
  });
  return asked;
}

async function openBox(page: Page): Promise<Locator> {
  const save = page.getByRole("button", { name: "Save Board", exact: true });
  await expect(save).toBeVisible(SERVER);
  await expect(async () => {
    if (!(await box(page).isVisible())) await save.click();
    await expect(box(page)).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
  await settled(box(page));
  return box(page);
}

async function start(page: Page, tier: TierId | null) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
  await standInClerk(page, { signedIn: true });
  await freshPracticeRack(page);
  if (tier) await asShaper(page, tier);
}

test.describe("the save box says where a new board goes (D-31, D-32)", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  test("sb1. the plan with some private boards: the box reads the same number as the Board Rack's heading", async ({ page }, testInfo) => {
    await start(page, "low");
    const asked = countsAsked(page);
    await page.goto(RACK_STAND_IN_ROUTE);
    const heading = page.locator("[data-rack-private-count]");
    await expect(heading).toBeVisible(SERVER);
    const used = Number(/^\d+/.exec((await heading.textContent()) ?? "")?.[0]);
    expect(used).toBeGreaterThan(0);
    await expect(heading).toHaveText(RACK_COPY.privateUsed(used, ALLOWANCE));
    expect(asked, "the rack asks nothing as it loads").toEqual([]);

    await page.goto("/design/outline");
    await expect(page.getByRole("button", { name: "Save Board", exact: true })).toBeVisible(SERVER);
    await expect.poll(() => asked.length, SERVER).toBe(1);
    await page.waitForTimeout(500);
    expect(asked, "a design page asks once as it loads, for the strip").toHaveLength(1);
    await openBox(page);
    await expect(line(page)).toHaveText(`${SHOP_COPY.saveBox.leadAllowance(ALLOWANCE, used)}${LINK}`, SERVER);
    await expect(line(page).getByRole("link", { name: LINK })).toHaveAttribute("href", "/privacy");
    await box(page).screenshot({ path: testInfo.outputPath("box.png"), animations: "disabled" });
  });

  test("sb2. none used yet, some used, and more than the plan has; each opening asks again", async ({ page }) => {
    await start(page, "low");
    await page.goto("/design/outline");
    for (const used of [0, 2, ALLOWANCE + 2]) {
      await page.unroute(COUNT_ROUTE);
      await page.route(COUNT_ROUTE, answer(used));
      await openBox(page);
      await expect(line(page)).toHaveText(`${SHOP_COPY.saveBox.leadAllowance(ALLOWANCE, used)}${LINK}`);
      await page.keyboard.press("Escape");
      await expect(box(page)).toHaveCount(0, { timeout: 30_000 });
    }
  });

  test("sb3. a count that can't be read: the line stops after the rack, with no error, and Save is there to press", async ({ page }) => {
    await start(page, "low");
    await page.goto("/design/outline");
    const short = `${SHOP_COPY.saveBox.leadAllowance(ALLOWANCE, null)}${LINK}`;
    const failures: ((route: Route) => Promise<void>)[] = [
      (route) => route.abort(),
      (route) => route.fulfill({ status: 500, body: "no" }),
      answer(null),
    ];
    for (const failure of failures) {
      await page.unroute(COUNT_ROUTE);
      await page.route(COUNT_ROUTE, failure);
      const done = page.waitForEvent("requestfinished", { predicate: (r) => r.url().endsWith(PRIVATE_BOARDS_URL), timeout: 60_000 }).catch(() => null);
      const failed = page.waitForEvent("requestfailed", { predicate: (r) => r.url().endsWith(PRIVATE_BOARDS_URL), timeout: 60_000 }).catch(() => null);
      await openBox(page);
      await Promise.race([done, failed]);
      await expect(line(page)).toHaveText(short);
      await expect(box(page).locator(".text-destructive")).toHaveCount(0);
      await expect(box(page).getByRole("button", { name: "Save", exact: true })).toBeEnabled();
      await page.keyboard.press("Escape");
      await expect(box(page)).toHaveCount(0, { timeout: 30_000 });
    }
  });

  test("sb4. a slow count never holds Save back, and the box stays the same size when the number lands", async ({ page }) => {
    await start(page, "low");
    let land: () => void = () => undefined;
    const landed = new Promise<void>((resolve) => (land = resolve));
    await page.route(COUNT_ROUTE, async (route) => {
      await landed;
      await answer(0)(route);
    });
    await page.goto("/design/outline");
    const asked = page.waitForRequest((request) => request.url().endsWith(PRIVATE_BOARDS_URL), SERVER);
    // 360 is where the short sentence and the long one differ by a whole line on a phone.
    await page.setViewportSize({ width: 360, height: 740 });
    await openBox(page);
    await asked;
    await expect(line(page)).toHaveText(`${SHOP_COPY.saveBox.leadAllowance(ALLOWANCE, null)}${LINK}`);

    // The save is sent and answered while the count is still out. (The answer is a refusal: the server has no session.)
    await box(page).getByLabel("Board name").fill("Fish");
    const sent = page.waitForRequest((request) => request.method() === "POST" && "next-action" in request.headers(), { timeout: 30_000 });
    await box(page).getByRole("button", { name: "Save", exact: true }).click();
    await sent;
    await expect(box(page).locator(".text-destructive")).toBeVisible(SERVER);
    await expect(line(page)).toHaveText(`${SHOP_COPY.saveBox.leadAllowance(ALLOWANCE, null)}${LINK}`);

    const before = await box(page).boundingBox();
    land();
    await expect(line(page)).toHaveText(`${SHOP_COPY.saveBox.leadAllowance(ALLOWANCE, 0)}${LINK}`);
    expect(await box(page).boundingBox()).toEqual(before);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBe(360);
  });

  test("sb5. the plan whose boards start private: the box says so by the plan's name, and only the board-number line asks for a count", async ({ page }, testInfo) => {
    await start(page, "high");
    const asked = countsAsked(page);
    await page.goto("/design/outline");
    await expect.poll(() => asked.length, SERVER).toBe(1);
    await openBox(page);
    await expect(line(page)).toHaveText(`${SHOP_COPY.saveBox.leadStartsPrivate(TIER_NAMES.high)}${LINK}`);
    await expect(line(page).getByRole("link", { name: LINK })).toHaveAttribute("href", "/privacy");
    await expect.poll(() => asked.length, SERVER).toBe(2);
    await page.waitForTimeout(500);
    expect(asked, "the strip's as the page loaded, and the board-number line's as the box opened").toHaveLength(2);
    await box(page).screenshot({ path: testInfo.outputPath("box.png"), animations: "disabled" });
  });

  test("sb6. the free plan's line is as it was, and only the board-number line asks for a count", async ({ page }) => {
    await start(page, "free");
    const asked = countsAsked(page);
    await page.goto("/design/outline");
    await expect.poll(() => asked.length, SERVER).toBe(1);
    await openBox(page);
    await expect(line(page)).toHaveText(`${SHOP_COPY.saveBox.leadComesWith(TIER_NAMES.low)}${LINK}`);
    await expect.poll(() => asked.length, SERVER).toBe(2);
    await page.waitForTimeout(500);
    expect(asked, "the strip's as the page loaded, and the board-number line's as the box opened").toHaveLength(2);
  });

  for (const view of [null, "live-interim"] as const) {
    test(`sb7. ${view ?? "nothing picked"}: today's line, and no count asked for`, async ({ page }) => {
      await start(page, null);
      if (view) await tierView(page, view);
      const asked = countsAsked(page);
      await page.goto("/design/outline");
      await openBox(page);
      await expect(line(page)).toHaveText(`${SHOP_COPY.saveBox.lead}${LINK}`);
      expect(asked).toEqual([]);
    });
  }
});
