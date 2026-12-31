import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page, type Request } from "@playwright/test";
import { YOUR_DATA_COPY } from "../components/account/your-data-copy";
import type { BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { TIER_NAMES, type TierId } from "../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { billingStandIn } from "./helpers/billing";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper } from "./helpers/plan";
import { tierView } from "./helpers/tier";

/**
 * Delete my account and a paid plan, walked in a browser on a computer and a phone (Phase 29, plan 29-07; BILL-04).
 *
 * Deleting an account ends its paid plan at once. So the box that asks "Delete your account for good?" says so to a
 * shaper whose plan Stripe is still running, and reads exactly as it always has for everyone else: a shaper with no
 * plan, one whose plan has stopped, one whose plan was given by Shaper Assistant, and every shaper while the new plans
 * are off or at interim, when the server is not even asked.
 *
 * The suite is signed out, has no Stripe key and never sends Stripe a request. A signed-in shaper is played by
 * `asShaper` (`e2e/helpers/plan.ts`) and Stripe by the stand-in (`e2e/helpers/billing.ts`), whose cookie says what plan
 * Stripe holds. Clerk never draws its account window under the suite's fake keys, so the real Your data page is walked
 * at `/test-your-data`, on a box painted as Clerk's card is.
 *
 * Nothing here presses the final Delete: this suite has no account to delete. That the plan is ended before anything
 * is deleted, and that a plan that can't be ended stops the delete, is proved on the action itself in
 * `lib/account/account-data.test.ts`.
 *
 * Every sentence and plan name checked here is read from the file the page itself reads, never typed.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const COPY = YOUR_DATA_COPY.delete;
const ROUTE = "/test-your-data";

const section = (page: Page) => page.locator("section[aria-labelledby='your-data-delete-title']");
const lines = (page: Page) => section(page).locator("ul > li");
const planLine = (page: Page) => section(page).locator("[data-delete-plan-line]");

/** True for a request that is one of the page's calls to the server (a Server Action). */
const isServerCall = (request: Request) => request.method() === "POST" && !!request.headers()["next-action"];
/** Which of the server's actions a call is for. */
const actionOf = (request: Request) => request.headers()["next-action"];

async function quietPage(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
}

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

type Player = TierId | "live-today" | "live-interim";

/** Plays the shaper and has Stripe hold the plan. Call before the first `goto`. */
async function play(page: Page, as: Player, holds: BillingStandInChoice): Promise<void> {
  if (as === "live-today" || as === "live-interim") {
    // The site as it is today, and as it will be until charging starts, for a signed-in shaper.
    await tierView(page, as);
    await brandStandIn(page, "wide");
  } else await asShaper(page, as);
  await billingStandIn(page, holds);
}

/**
 * Opens the page and waits for the one thing it asks the server as it opens: what the shaper told us (plan 32-07). This
 * spec plays none, so nothing is drawn for it. Answers that question's own mark, so it is never taken for one about the
 * plan: a page on the development server asks it twice, and the second may come late.
 */
async function openYourData(page: Page): Promise<string> {
  const answered = page.waitForResponse((response) => isServerCall(response.request()) && response.ok(), SERVER);
  await page.goto(ROUTE);
  await expect(page.getByRole("heading", { level: 1, name: YOUR_DATA_COPY.heading })).toBeVisible(SERVER);
  await (await answered).finished();
  return actionOf((await answered).request());
}

/**
 * Presses Delete my account… until the box is open. A press that lands before the page has woken up does nothing, and
 * once the box is open the button is gone, so pressing again is safe.
 */
async function openTheBox(page: Page): Promise<void> {
  const opener = section(page).getByRole("button", { name: COPY.button });
  await expect(async () => {
    if (await opener.isVisible()) await opener.click();
    await expect(section(page).getByRole("heading", { name: COPY.confirmHeading })).toBeVisible({ timeout: 5_000 });
  }).toPass(SERVER);
}

/** Opens the box and waits for the server's answer about the plan, which the box asks for as it opens. */
async function openTheBoxAndHearBack(page: Page, askedAtOpening: string): Promise<void> {
  const aboutThePlan = (request: Request) => isServerCall(request) && actionOf(request) !== askedAtOpening;
  const answered = page.waitForResponse((response) => aboutThePlan(response.request()) && response.ok(), SERVER);
  await openTheBox(page);
  await (await answered).finished();
}

const ALWAYS = [...COPY.consequences];

test.describe("Delete my account and a paid plan (plan 29-07)", () => {
  test.beforeEach(async ({ page }) => {
    await quietPage(page);
  });

  for (const [name, as, holds] of [
    ["a plan paid by the month", "low", "good-month"],
    ["the higher plan", "high", "epic-month"],
    ["a cancelled plan still running out its paid time", "low", "cancelling"],
    ["a plan kept while its card is failing", "low", "card-failed"],
  ] as const) {
    test(`${name}: the box says the plan ends when the account is deleted, by the plan's own name`, async ({ page }) => {
      await play(page, as, holds);
      await openYourData(page);
      // Nothing about a plan before the box is opened.
      await expect(planLine(page)).toHaveCount(0);

      await openTheBox(page);
      const wanted = COPY.planEnds(TIER_NAMES[as]);
      await expect(planLine(page)).toHaveText(wanted, SERVER);
      // One more line, after the four the box has always had.
      await expect(lines(page)).toHaveText([...ALWAYS, wanted]);
      expect(wanted).toContain(`${TIER_NAMES[as]} plan`);
      await look(page, `delete-box-${holds}`);
    });
  }

  test("the plan line fits the box, the field keeps its place under it, and Keep my account puts the box away", async ({ page }) => {
    await play(page, "low", "good-month");
    await openYourData(page);
    await openTheBox(page);
    await expect(planLine(page)).toBeVisible(SERVER);

    const inside = await section(page).boundingBox();
    const line = await planLine(page).boundingBox();
    const field = await section(page).getByLabel(COPY.fieldLabel).boundingBox();
    if (!inside || !line || !field) throw new Error("no box");
    expect(line.x).toBeGreaterThanOrEqual(inside.x);
    expect(line.x + line.width).toBeLessThanOrEqual(inside.x + inside.width + 0.5);
    expect(field.y).toBeGreaterThanOrEqual(line.y + line.height);
    // The page itself is never pushed sideways.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

    await section(page).getByRole("button", { name: COPY.cancel }).click();
    await expect(section(page).getByRole("heading", { name: COPY.title })).toBeVisible();
    await expect(planLine(page)).toHaveCount(0);

    // Opened again, the plan is asked about again.
    await openTheBox(page);
    await expect(planLine(page)).toHaveText(COPY.planEnds(TIER_NAMES.low), SERVER);
  });

  for (const [name, as, holds] of [
    ["a shaper with no paid plan", "free", "none"],
    ["a shaper whose plan has stopped", "free", "stopped"],
    ["a shaper whose plan was given by Shaper Assistant", "high", "none"],
  ] as const) {
    test(`${name}: the server is asked, and the box reads exactly as it always has`, async ({ page }) => {
      await play(page, as, holds);
      const askedAtOpening = await openYourData(page);
      await openTheBoxAndHearBack(page, askedAtOpening);
      await expect(lines(page)).toHaveText(ALWAYS);
      await expect(planLine(page)).toHaveCount(0);
      await look(page, `delete-box-${as}-${holds}`);
    });
  }

  for (const as of ["live-today", "live-interim"] as const) {
    test(`${as}, with a paid plan at Stripe: the server is not asked, and the box reads exactly as it does today`, async ({ page }) => {
      await play(page, as, "good-month");
      const calls: Request[] = [];
      page.on("request", (request) => {
        if (isServerCall(request)) calls.push(request);
      });
      const askedAtOpening = await openYourData(page);
      await openTheBox(page);
      await expect(section(page).getByLabel(COPY.fieldLabel)).toBeFocused();
      await expect(lines(page)).toHaveText(ALWAYS);
      // Long enough for a call to have left and its answer to have been drawn, had one been made.
      await page.waitForTimeout(2_000);
      expect(calls.filter((request) => actionOf(request) !== askedAtOpening).map((request) => request.url())).toEqual([]);
      await expect(lines(page)).toHaveText(ALWAYS);
      await expect(planLine(page)).toHaveCount(0);
      await look(page, `delete-box-${as}`);
    });
  }
});
