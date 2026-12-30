import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { CHOOSE_PLAN_COPY } from "../lib/launch/choose-plan-copy";
import { hideDevBadge } from "./helpers/dev-badge";
import { keptAnswers, playAnswers } from "./helpers/email-answer";
import { dismissStrips } from "./helpers/guide";
import { asShaper, asVisitor } from "./helpers/plan";
import { openAppSettings } from "./helpers/settings";

/**
 * The email question's switch in App Default Settings (Phase 32, plan 32-07; D-12), on a computer, an iPhone and an
 * Android phone. The suite is signed out and has no database, so a stand-in cookie holds the answer
 * (`e2e/helpers/email-answer.ts`). What a real account's press writes is held in `lib/launch/email-answer-action.test.ts`.
 *
 * Every sentence checked here is read from the words file the app reads, never typed.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const COPY = CHOOSE_PLAN_COPY.email;
/** Noon in California, so the day is the same one wherever this runs. */
const ASKED = new Date("2027-01-14T20:00:00.000Z");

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
    await expect(done).toBeInViewport({ ratio: 1 });
    expect((await done.boundingBox())!.y).toBeGreaterThan((await row(page).boundingBox())!.y);
    await look(page, "app-default-settings-switch-off");
  });
});
