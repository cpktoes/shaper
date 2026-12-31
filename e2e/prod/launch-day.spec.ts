import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { NOT_FOUND_COPY } from "../../lib/error-pages/copy";
import { FAQ_ROUTE } from "../../lib/faq/faq-links";
import { LAUNCH_COPY } from "../../lib/launch/launch-copy";
import { LAUNCH_DAY_COOKIE, launchNoticeAt } from "../../lib/launch/launch-day";
import { PLAN_CHOICE_COOKIE, playedPlanChoiceOf } from "../../lib/launch/plan-choice-rule";
import { TERMS_NOTICE_COOKIE, termsNoticeAt, termsNoticeChoice } from "../../lib/launch/terms-notice";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { PRICING_ROUTE } from "../../lib/pricing/pricing-route";
import { LAUNCH_DAY_AHEAD } from "../helpers/launch-day";
import { TERMS_DAYS_AHEAD } from "../helpers/terms";

/**
 * Production-build proof (Phase 31, plan 31-07; T-31-60, T-31-61) that runs against a real `next build` and `next start`:
 * only the server's own setting can put a launch day on the live site. No visitor can, and no file they download names it.
 *
 * The built-site suite runs with no launch day. So the pricing page and the FAQ are "not found" and there is no strip, and
 * all of that holds when the browser sends the cookie the everyday suite plays a launch day with: a production build
 * never opens it.
 *
 * The notice of the new terms (Phase 32, plan 32-03; T-32-22) has a cookie of its own for the everyday suite, and the same
 * holds for it: sent to the built site, it shows no line.
 *
 * And for the choose-a-plan window (Phase 32, plan 32-06; T-32-53, T-32-56): its cookie opens no window on the built site,
 * and its own switch is named in no file a browser downloads.
 *
 * `next start` also loads this machine's own Development settings (see `playwright.prod.config.ts`). A launch day set
 * there makes the first two checks fail. That means "take it out of Development", never "weaken the check".
 */

const SERVER = { timeout: 60_000 };
const HOME = "/";
const DESIGN = "/design/outline";
/** The setting's name, put together from two parts: only its one reader names it whole (`lib/launch/launch-day-source.test.ts`). */
const SETTING = ["SHAPER", "LAUNCH_DAY"].join("_");
/** The choose-a-plan window's own switch, the same way (`lib/launch/plan-choice-rule.test.ts`). */
const WINDOW_SWITCH = ["SHAPER", "PLAN_CHOICE"].join("_");

/** An address that answers as one that never existed, under the not-found page's own title. */
async function expectNotFound(page: Page, route: string, drawn: string) {
  const response = await page.goto(route);
  expect(response?.status(), route).toBe(404);
  await expect(page.locator("[data-not-found-page]"), route).toBeVisible(SERVER);
  await expect(page.locator(drawn), route).toHaveCount(0);
  await expect(page, route).toHaveTitle(NOT_FOUND_COPY.pageTitle);
}

/** Both pages "not found", and no strip on the home page or a design page, nor a word of one in what the server sent. */
async function expectNoLaunch(page: Page) {
  await expectNotFound(page, PRICING_ROUTE, "[data-pricing-page]");
  await expectNotFound(page, FAQ_ROUTE, "[data-faq-page]");
  for (const [route, under] of [[HOME, "[data-setup-content]"], [DESIGN, "[data-viewer-panel]"]] as const) {
    const html = await (await page.goto(route))!.text();
    await expect(page.locator(under).first(), route).toBeVisible(SERVER);
    // Long enough for a page that is awake to draw one.
    await page.waitForTimeout(1_000);
    await expect(page.locator("[data-launch-strip]"), route).toHaveCount(0);
    expect(html, `${route}: the day a visitor sent is nowhere in what the server answered`).not.toContain(LAUNCH_DAY_AHEAD);
    expect(html, route).not.toContain("data-launch-strip");
  }
}

/** Everything a browser can download from the built site: the built files and the ones served as they are. */
function browserFiles(testInfo: TestInfo): { file: string; text: string }[] {
  const root = path.dirname(testInfo.config.configFile ?? path.join(process.cwd(), "playwright.prod.config.ts"));
  const found: { file: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      // Read as plain bytes, so a picture or a font is searched as well as a script.
      else if (entry.isFile()) found.push({ file: path.relative(root, full), text: readFileSync(full, "latin1") });
    }
  };
  for (const folder of [path.join(root, ".next", "static"), path.join(root, "public")]) walk(folder);
  return found;
}

test.describe("the launch day on the built site (production build)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
  });

  test("pld1. with no launch day the pricing page and the FAQ are not found, and there is no strip", async ({ page }) => {
    await expectNoLaunch(page);
  });

  test("pld2. a visitor who sends the suite's own cookie, with a real day in it, sets nothing: the same three hold", async ({ page }) => {
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("the Playwright project has no baseURL");
    // The day is one the rule would show, or sending it would prove nothing.
    expect(launchNoticeAt(LAUNCH_DAY_AHEAD, false, new Date()).kind).toBe("dated");
    await page.context().addCookies([{ name: LAUNCH_DAY_COOKIE, value: LAUNCH_DAY_AHEAD, url: baseURL }]);
    await expectNoLaunch(page);
    expect((await page.context().cookies(baseURL)).find(({ name }) => name === LAUNCH_DAY_COOKIE)?.value, "the cookie was sent").toBe(LAUNCH_DAY_AHEAD);
  });

  test("pld5. a visitor who sends the cookie the everyday suite plays the notice of the new terms with sees no line", async ({ page }) => {
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("the Playwright project has no baseURL");
    const { noticeDay, newTermsDay } = TERMS_DAYS_AHEAD;
    const value = `${noticeDay}_${newTermsDay}`;
    // The two days are ones the rule would show, or sending them would prove nothing.
    const said = termsNoticeAt(termsNoticeChoice(value), noticeDay);
    expect(said).not.toBeNull();
    await page.context().addCookies([{ name: TERMS_NOTICE_COOKIE, value, url: baseURL }]);
    for (const [route, under] of [[HOME, "[data-setup-content]"], [DESIGN, "[data-viewer-panel]"]] as const) {
      const html = await (await page.goto(route))!.text();
      await expect(page.locator(under).first(), route).toBeVisible(SERVER);
      // Long enough for a page that is awake to draw one.
      await page.waitForTimeout(1_000);
      await expect(page.locator("[data-terms-notice]"), route).toHaveCount(0);
      for (const day of [newTermsDay, said!.newTermsDay]) expect(html, `${route}: the day a visitor sent is nowhere in what the server answered`).not.toContain(day);
    }
    expect((await page.context().cookies(baseURL)).find(({ name }) => name === TERMS_NOTICE_COOKIE)?.value, "the cookie was sent").toBe(value);
  });

  test("pld6. a visitor who sends the cookie the everyday suite plays the choose-a-plan window with sees no window", async ({ page }) => {
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("the Playwright project has no baseURL");
    for (const value of ["early", "everyone"]) {
      // The cookie is one the everyday suite's server would play, or sending it would prove nothing.
      expect(playedPlanChoiceOf(value)).not.toBeNull();
      await page.context().addCookies([{ name: PLAN_CHOICE_COOKIE, value, url: baseURL }]);
      for (const [route, under] of [[HOME, "[data-setup-content]"], [DESIGN, "[data-viewer-panel]"]] as const) {
        await page.goto(route);
        await expect(page.locator(under).first(), route).toBeVisible(SERVER);
        // Long enough for a page that is awake to open one.
        await page.waitForTimeout(1_000);
        await expect(page.locator("[data-choose-plan]"), `${value} on ${route}`).toHaveCount(0);
      }
      expect((await page.context().cookies(baseURL)).find(({ name }) => name === PLAN_CHOICE_COOKIE)?.value, "the cookie was sent").toBe(value);
    }
  });

  test("pld7. no file a browser can download names the choose-a-plan window's switch, though its words are there", ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the built files are the same for every device; read them once");
    const files = browserFiles(testInfo);
    expect(files.filter(({ text }) => text.includes("data-choose-plan-free")).length, "the window is in the browser's files").toBeGreaterThan(0);
    expect(files.filter(({ text }) => text.includes(WINDOW_SWITCH)).map(({ file }) => file)).toEqual([]);
  });

  test("pld3. no file a browser can download names the setting", ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the built files are the same for every device; read them once");
    const files = browserFiles(testInfo);
    expect(files.length).toBeGreaterThan(10);
    expect(files.filter(({ text }) => text.includes(SETTING)).map(({ file }) => file)).toEqual([]);
  });

  test("pld4. and that search can find a text when it is there: the strip's own button is in what a browser downloads", ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the built files are the same for every device; read them once");
    const holding = browserFiles(testInfo).filter(({ text }) => text.includes(LAUNCH_COPY.strip.button));
    expect(holding.length, `${JSON.stringify(LAUNCH_COPY.strip.button)} in the browser's files`).toBeGreaterThan(0);
  });
});
