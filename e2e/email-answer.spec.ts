import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { YOUR_DATA_COPY } from "../components/account/your-data-copy";
import { TIER_NAMES } from "../lib/entitlements/tier-table";
import { shortDayText } from "../lib/launch/calendar-day";
import { CHOOSE_PLAN_COPY } from "../lib/launch/choose-plan-copy";
import { hideDevBadge } from "./helpers/dev-badge";
import { keptAnswers, playAnswers } from "./helpers/email-answer";
import { dismissStrips } from "./helpers/guide";
import { asShaper, asVisitor } from "./helpers/plan";
import { openAppSettings } from "./helpers/settings";

/**
 * What a shaper told us (Phase 32, plan 32-07; D-11, D-12), on a computer, an iPhone and an Android phone: the email
 * question's switch in App Default Settings, and the lines on the Your data page that say what is kept. Clerk never draws
 * its account window under the suite's fake keys, so that page is walked at `/test-your-data`, as `your-data-plan.spec.ts` does.
 *
 * The suite is signed out and has no database, so a stand-in cookie holds the answer
 * (`e2e/helpers/email-answer.ts`). What a real account's press writes is held in `lib/launch/email-answer-action.test.ts`.
 *
 * Every sentence checked here is read from the words file the app reads, never typed.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const COPY = CHOOSE_PLAN_COPY.email;
/** Noon in California, which is the same day anywhere from there to Europe. */
const ASKED = new Date("2027-01-14T20:00:00.000Z");
const CHOSEN = new Date("2027-01-12T20:00:00.000Z");

const row = (page: Page) => page.locator("[data-email-answer]");
const theSwitch = (page: Page) => row(page).getByRole("switch", { name: COPY.label, exact: true });
const notSaved = (page: Page) => row(page).locator("[data-email-answer-not-saved]");

const onPhone = () => test.info().project.name !== "desktop";
const press = (control: Locator) => (onPhone() ? control.tap() : control.click());

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

/** Opens App Default Settings on the home page and answers once the server has said what is kept. */
async function openSettings(page: Page): Promise<Locator> {
  const answered = page.waitForResponse((response) => response.request().method() === "POST" && "next-action" in response.request().headers(), SERVER);
  const dialog = await openAppSettings(page);
  await (await answered).finished();
  return dialog;
}

async function closeSettings(page: Page, dialog: Locator): Promise<void> {
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(dialog).toBeHidden();
}

test.describe("the email question's switch in App Default Settings (plan 32-07)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await dismissStrips(page);
    await hideDevBadge(page);
  });

  test("ea3, ea4. off for a shaper never asked; a press turns it on, and it is still on after closing and after a reload; off again the same way", async ({ page }) => {
    await asShaper(page, "free");
    await playAnswers(page);
    await page.goto("/");
    let dialog = await openSettings(page);
    await expect(theSwitch(page)).toHaveAttribute("aria-checked", "false", SERVER);
    await expect(row(page)).toContainText(COPY.settingsLine);
    await expect(notSaved(page)).toBeEmpty();

    for (const saidYes of [true, false]) {
      await press(theSwitch(page));
      await expect(theSwitch(page)).toHaveAttribute("aria-checked", String(saidYes));
      await expect.poll(async () => (await keptAnswers(page))?.email?.saidYes, SERVER).toBe(saidYes);
      if (saidYes) {
        await row(page).scrollIntoViewIfNeeded();
        await look(page, "app-default-settings-switch-on");
      }
      await closeSettings(page, dialog);
      dialog = await openSettings(page);
      await expect(theSwitch(page), "after closing").toHaveAttribute("aria-checked", String(saidYes));
      await page.reload();
      dialog = await openSettings(page);
      await expect(theSwitch(page), "after a reload").toHaveAttribute("aria-checked", String(saidYes));
    }
  });

  for (const saidYes of [true, false]) {
    test(`ea3, ea5. ${saidYes ? "on for a yes" : "off for a no"}; a press that can't be saved puts it back and says so`, async ({ page }) => {
      await asShaper(page, "low");
      await playAnswers(page, { email: { saidYes, answeredAt: ASKED }, savesFail: true });
      await page.goto("/");
      await openSettings(page);
      await expect(theSwitch(page)).toHaveAttribute("aria-checked", String(saidYes), SERVER);
      await press(theSwitch(page));
      await expect(notSaved(page)).toHaveText(COPY.notSaved, SERVER);
      await expect(theSwitch(page)).toHaveAttribute("aria-checked", String(saidYes));
      expect((await keptAnswers(page))?.email).toEqual({ saidYes, answeredAt: ASKED });
      await row(page).scrollIntoViewIfNeeded();
      if (saidYes) await look(page, "app-default-settings-not-saved");
    });
  }

  test("ea6. a visitor has no row, whatever the cookie says, and neither has a shaper whose answer isn't known", async ({ page }) => {
    await asVisitor(page);
    await playAnswers(page, { email: { saidYes: true, answeredAt: ASKED } });
    await page.goto("/");
    const dialog = await openAppSettings(page);
    await page.waitForTimeout(1_500);
    await expect(row(page)).toHaveCount(0);
    await expect(dialog.getByRole("heading", { name: "NEW BOARDS START WITH" })).toBeAttached();
    await expect(dialog.getByRole("alert")).toHaveCount(0);

    await page.context().clearCookies();
    await asShaper(page, "free");
    await page.goto("/");
    await openSettings(page);
    await page.waitForTimeout(500);
    await expect(row(page)).toHaveCount(0);
    await expect(dialog.getByRole("alert")).toHaveCount(0);
  });

  test("ea8. the row fits the pop-up, takes a 44-dot touch on a phone, and pushes nothing sideways", async ({ page }) => {
    await asShaper(page, "free");
    await playAnswers(page);
    await page.goto("/");
    const dialog = await openSettings(page);
    await theSwitch(page).scrollIntoViewIfNeeded();
    const [outer, control] = [await dialog.boundingBox(), await theSwitch(page).boundingBox()];
    if (!outer || !control) throw new Error("no box");
    expect(control.x).toBeGreaterThanOrEqual(outer.x);
    expect(control.x + control.width).toBeLessThanOrEqual(outer.x + outer.width);
    if (onPhone()) expect(control.height).toBeGreaterThanOrEqual(44);
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    // Everything else is still there and can be reached: the last button of the pop-up is under the row, on the screen.
    const done = dialog.getByRole("button", { name: "Done", exact: true });
    await done.scrollIntoViewIfNeeded();
    // All of it but a rounding: an iPhone scrolls to a whole dot, and the button may end on a part of one.
    await expect(done).toBeInViewport({ ratio: 0.99 });
    expect((await done.boundingBox())!.y).toBeGreaterThan((await row(page).boundingBox())!.y);
    await look(page, "app-default-settings-switch-off");
  });
});

test.describe("what we keep, on the Your data page (plan 32-07)", () => {
  const WORDS = CHOOSE_PLAN_COPY.yourData;
  const lines = (page: Page) => page.locator("[data-kept-answers] > p");

  /** Opens the page and, for a signed-in shaper, waits for the server's word on what is kept. */
  async function openYourData(page: Page, { asked }: { asked: boolean }): Promise<void> {
    const answered = asked ? page.waitForResponse((response) => response.request().method() === "POST" && "next-action" in response.request().headers(), SERVER) : null;
    await page.goto("/test-your-data");
    await expect(page.getByRole("heading", { level: 1, name: YOUR_DATA_COPY.heading })).toBeVisible(SERVER);
    if (answered) await (await answered).finished();
  }

  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await dismissStrips(page);
    await hideDevBadge(page);
  });

  for (const [name, answers, wanted] of [
    ["a yes and a plan", { email: { saidYes: true, answeredAt: ASKED }, plan: { choice: "good", chosenAt: CHOSEN } }, [WORDS.emailYes(shortDayText("2027-01-14")), WORDS.plan(TIER_NAMES.low, shortDayText("2027-01-12"))]],
    ["a no alone", { email: { saidYes: false, answeredAt: ASKED } }, [WORDS.emailNo]],
    ["a plan alone", { plan: { choice: "fair", chosenAt: CHOSEN } }, [WORDS.plan(TIER_NAMES.free, shortDayText("2027-01-12"))]],
    ["neither", {}, [WORDS.nothing]],
  ] as const) {
    test(`yd1. ${name}: the page says exactly that, under its first words, and nothing is pushed sideways`, async ({ page }) => {
      await asShaper(page, "low");
      await playAnswers(page, answers);
      await openYourData(page, { asked: true });
      await expect(lines(page)).toHaveText([...wanted], SERVER);
      const block = await page.locator("[data-kept-answers]").boundingBox();
      const exportTitle = await page.getByRole("heading", { name: YOUR_DATA_COPY.export.title }).boundingBox();
      if (!block || !exportTitle) throw new Error("no box");
      expect(block.y + block.height).toBeLessThanOrEqual(exportTitle.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await look(page, `your-data-${name.replaceAll(" ", "-")}`);
    });
  }

  test("yd2. nothing is drawn while the server is asked, for an answer it can't give, and for a visitor", async ({ page }) => {
    await asShaper(page, "low");
    await playAnswers(page);
    let letGo = () => {};
    const held = new Promise<void>((resolve) => (letGo = resolve));
    await page.route("**/test-your-data", async (route) => {
      if (route.request().method() === "POST") await held;
      await route.continue();
    });
    await page.goto("/test-your-data");
    await expect(page.getByRole("heading", { level: 1, name: YOUR_DATA_COPY.heading })).toBeVisible(SERVER);
    await page.waitForTimeout(1_000);
    await expect(lines(page)).toHaveCount(0);
    letGo();
    await expect(lines(page)).toHaveText([WORDS.nothing], SERVER);
    await page.unrouteAll({ behavior: "ignoreErrors" });

    await page.context().clearCookies();
    await asShaper(page, "low");
    await openYourData(page, { asked: true });
    await page.waitForTimeout(500);
    await expect(lines(page)).toHaveCount(0);

    await page.context().clearCookies();
    await asVisitor(page);
    await playAnswers(page, { email: { saidYes: true, answeredAt: ASKED } });
    await openYourData(page, { asked: false });
    await page.waitForTimeout(1_000);
    await expect(lines(page)).toHaveCount(0);
  });
});
