import { expect, test, type Locator, type Page, type Response } from "@playwright/test";
import { LOCK_COPY, lockedName } from "../components/locks/lock-copy";
import { BOARD_FILE_COPY } from "../components/setup/board-file-copy";
import { lockTierOf } from "../lib/entitlements/lock";
import { TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS } from "../lib/entitlements/tier-table";
import { NOT_FOUND_COPY } from "../lib/error-pages/copy";
import { brdFile } from "../lib/export/brd";
import { BRD_FIT_COPY } from "../lib/export/brd-fit-preview";
import { buildBoardSurface } from "../lib/geometry/board-surface";
import { designCrossSectionInput, designSideProfile, deriveEffectiveRails, LIVE_DESIGN_RULES } from "../lib/geometry/design";
import { buildOutline } from "../lib/geometry/outline";
import { phase16Boards } from "../lib/geometry/__fixtures__/phase16-boards";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { tierView } from "./helpers/tier";

/**
 * The tracer for the locks (Phase 27, plan 27-01): one real control carried from end to end, before any other control
 * or the full pricing page is built.
 *
 * What a shaper sees once charging has started: a FAIR shaper opens a .brd file and its preview is free; Open as a
 * Board is in its place with a small padlock, never greyed; a press opens a small window that says what it does, names
 * the plan that has it and that plan's price, and offers See Plans and Not Now; See Plans lands on the pricing page,
 * which shows the three plans and their prices. A GOOD shaper has no padlock and opens the board.
 *
 * And what the live site sees today (the switch off, which this suite's server is pinned to, or at interim): no
 * padlock, the button opens the board as it always has, and the pricing page is an address that does not exist.
 *
 * The suite's switch stays off. A test that needs the new rules plays a plan through `e2e/helpers/plan.ts`, which uses
 * the founder's own "See the app as" picker for this browser alone. Every plan name and price below is read from the
 * tier table, never typed. The .brd is made by the app's own writer from a preset board, never read from a machine.
 */

/** The preview takes about ten seconds to open on the emulated iPhone on a development server (`brd-fit-preview.spec.ts`). */
const PREVIEW_OPENS_WITHIN_MS = 60_000;
/** A screen's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
/**
 * A closed window leaves the page once its short fade has finished. In a long run the development server's page can be
 * busy for seconds (measured on the iPhone: three looks in five seconds), so the wait is generous; a window that never
 * closes still fails.
 */
const WINDOW_GONE = { timeout: 30_000 };

/** The plan that has Open as a Board, and its name and price as the tier table holds them. */
const OPEN_TIER = lockTierOf("brd-open");
const OPEN_TIER_NAME = TIER_NAMES[OPEN_TIER];

let shortboard: Buffer | null = null;
/** The Shortboard preset as a .brd file, written by the app's own writer. */
function shortboardFile(): Buffer {
  if (shortboard) return shortboard;
  const fields = phase16Boards().find((board) => board.label === "shortboard|asis|hard")!.fields;
  const geometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
  const surface = buildBoardSurface({
    sections: designCrossSectionInput(geometry, profile, rails, fields.outline.length),
    geometry,
    rockerAt: profile.rockerAt,
  });
  shortboard = Buffer.from(brdFile(surface, "Shortboard").data);
  return shortboard;
}

async function quietPage(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
  await freshPracticeRack(page);
}

/** Picks the Shortboard .brd through Open a board file…, the way a shaper does, and waits for its preview. */
async function openPreview(page: Page): Promise<Locator> {
  await page.goto("/");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: BOARD_FILE_COPY.button }).click(),
  ]);
  await chooser.setFiles({ name: "Shortboard.brd", mimeType: "application/octet-stream", buffer: shortboardFile() });
  const preview = page.locator("[data-brd-fit]");
  await expect(preview).toBeVisible({ timeout: PREVIEW_OPENS_WITHIN_MS });
  return preview;
}

const lockWindow = (page: Page) => page.locator('[data-plan-lock="brd-open"]');

test.describe("the locks' tracer: Open as a Board, its window and the way to the pricing page (plan 27-01)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await quietPage(page);
  });

  test("t1. a FAIR shaper: the preview is free; Open as a Board has a padlock and can be pressed; its window names the plan and its price; Escape closes the window alone; See Plans lands on the pricing page", async ({
    page,
  }) => {
    if (OPEN_TIER === "free") throw new Error("Open as a Board is free in the tier table, so there is no lock to trace");
    await asShaper(page, "free");
    const preview = await openPreview(page);

    // The preview itself is free: its drawings, its Print Overview and its Close are all there, and none carries a padlock.
    await expect(preview.locator("[data-brd-fit-top]")).toBeVisible();
    await expect(preview.getByRole("button", { name: BRD_FIT_COPY.print, exact: true })).toBeEnabled();
    await expect(preview.getByRole("button", { name: BRD_FIT_COPY.close, exact: true })).toBeEnabled();
    await expect(preview.locator("[data-padlock]")).toHaveCount(1);

    // Open as a Board: in its place, with the padlock, named for the plan, not greyed and not blocked.
    const open = preview.locator("[data-brd-fit-open]");
    await expect(open).toHaveAccessibleName(`${BRD_FIT_COPY.openBoard}, ${OPEN_TIER_NAME}`);
    expect(lockedName(BRD_FIT_COPY.openBoard, "brd-open")).toBe(`${BRD_FIT_COPY.openBoard}, ${OPEN_TIER_NAME}`);
    await expect(open).toContainText(BRD_FIT_COPY.openBoard);
    await expect(open.locator("[data-padlock]")).toHaveCount(1);
    await expect(open).toBeEnabled();
    await expect(open).not.toHaveAttribute("aria-disabled", /.*/);
    expect(await open.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    expect(await open.evaluate((el) => getComputedStyle(el).pointerEvents)).not.toBe("none");

    // A press opens the window, and the address stays where it was.
    await open.click();
    const dialog = lockWindow(page);
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === "/");
    await expect(dialog.locator("[data-plan-lock-title]")).toContainText(OPEN_TIER_NAME);
    const body = dialog.locator("[data-plan-lock-body]");
    await expect(body).toContainText(`${OPEN_TIER_NAME} is ${priceText(TIER_PRICE_CENTS[OPEN_TIER].month)} a month`);
    await expect(body).toContainText(`${priceText(TIER_PRICE_CENTS[OPEN_TIER].year)} a year`);
    await expect(dialog.locator("[data-plan-lock-see-plans]")).toHaveText(LOCK_COPY.seePlans);
    const notNow = dialog.locator("[data-plan-lock-not-now]");
    await expect(notNow).toHaveText(LOCK_COPY.notNow);
    await expect(notNow).toBeFocused();

    // Escape closes the top window only: the preview is still open under it, and no board was opened.
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0, WINDOW_GONE);
    await expect(preview).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === "/");

    // Not Now does the same.
    await open.click();
    await expect(dialog).toBeVisible();
    await notNow.click();
    await expect(dialog).toHaveCount(0, WINDOW_GONE);
    await expect(preview).toBeVisible();

    // See Plans goes to the pricing page, which shows the three plans and their prices from the table.
    await open.click();
    await expect(dialog).toBeVisible();
    await dialog.locator("[data-plan-lock-see-plans]").click();
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, SERVER);
    const pricing = page.locator("[data-pricing-page]");
    await expect(pricing).toBeVisible(SERVER);
    await expect(page).toHaveTitle(PRICING_COPY.pageTitle);
    await expect(pricing.locator("[data-pricing-tier]")).toHaveCount(TIER_IDS.length);
    for (const tier of TIER_IDS) {
      const card = pricing.locator(`[data-pricing-tier="${tier}"]`);
      await expect(card.locator("[data-pricing-name]")).toHaveText(TIER_NAMES[tier]);
      if (tier === "free") {
        await expect(card.locator("[data-pricing-price]")).toHaveText(PRICING_COPY.free);
      } else {
        await expect(card.locator("[data-pricing-month]")).toHaveText(priceText(TIER_PRICE_CENTS[tier].month));
        await expect(card.locator("[data-pricing-year]")).toHaveText(PRICING_COPY.orAYear(priceText(TIER_PRICE_CENTS[tier].year)));
      }
    }
  });

  test("t2. a GOOD shaper: no padlock, and Open as a Board opens the board", async ({ page }) => {
    await asShaper(page, OPEN_TIER);
    const preview = await openPreview(page);
    const open = preview.locator("[data-brd-fit-open]");
    await expect(open).toHaveAccessibleName(BRD_FIT_COPY.openBoard);
    await expect(preview.locator("[data-padlock]")).toHaveCount(0);
    await open.click();
    await expect(page).toHaveURL(/\/design\/outline$/, SERVER);
    await expect(lockWindow(page)).toHaveCount(0);
  });

  test("t3. nothing picked (the switch off, as the live site): no padlock, the button opens the board as today, and the pricing page is not found", async ({
    page,
  }) => {
    const preview = await openPreview(page);
    const open = preview.locator("[data-brd-fit-open]");
    await expect(open).toHaveAccessibleName(BRD_FIT_COPY.openBoard);
    await expect(open).not.toHaveAttribute("title", /.*/);
    await expect(preview.locator("[data-padlock]")).toHaveCount(0);
    await open.click();
    await expect(page).toHaveURL(/\/design\/outline$/, SERVER);
    await expect(lockWindow(page)).toHaveCount(0);

    await expectPricingNotFound(page);
  });

  test("t4. seen as the live site until charging starts (interim), and as the live site today: the pricing page is not found either way", async ({
    page,
  }) => {
    await tierView(page, "live-interim");
    await expectPricingNotFound(page);
    await tierView(page, "live-today");
    await expectPricingNotFound(page);
  });
});

/**
 * The pricing address answers as an address that does not exist: the app's not-found page, a 404, and no title of its
 * own. (The tab then reads the site's own name, as every page with no title of its own does; never the word Pricing.)
 */
async function expectPricingNotFound(page: Page) {
  // On this suite's development server a move made a moment after the app's own move to a design screen can be
  // overtaken by it (the iPhone, measured in plan 26-08, `gotoLanded` in brd-fit-preview.spec.ts); such a move is made
  // again. A production build has no live reload, so a shaper never meets this.
  let response: Response | null = null;
  await expect(async () => {
    response = await page.goto(PRICING_ROUTE);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, { timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  await expect(page.locator("[data-not-found-page]")).toBeVisible(SERVER);
  await expect(page.locator("[data-pricing-page]")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: NOT_FOUND_COPY.heading })).toBeVisible();
  await expect(page).not.toHaveTitle(PRICING_COPY.pageTitle);
  await expect(page).not.toHaveTitle(/pricing/i);
  await expect(page.getByText(PRICING_COPY.headline)).toHaveCount(0);
  for (const tier of TIER_IDS) await expect(page.locator(`[data-pricing-tier="${tier}"]`)).toHaveCount(0);
  expect((response as Response | null)?.status()).toBe(404);
}
