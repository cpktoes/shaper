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
import { THEME_STORAGE_KEY } from "../lib/theme";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper, asVisitor } from "./helpers/plan";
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
 * A visitor, once charging has started, is asked for a free account before printing: Print Overview opens the small
 * "Printing is free with an account" window and opens no tab. Its Sign In and Sign Up, and the Sign in line a visitor
 * gets in the lock window, each open the app's one sign-in card inside the window that asked. A signed-in FAIR shaper
 * prints as today and sees no sign-in line.
 *
 * And what the live site sees today (the switch off, which this suite's server is pinned to, or at interim): no
 * padlock, the button opens the board as it always has, a visitor prints as always, and the pricing page is an address
 * that does not exist.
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
const printWindow = (page: Page) => page.locator("[data-print-account]");
/** The app's one sign-in card, as the opener asked for it: its sign-in side or its create-account side. */
const signInCard = (page: Page, start: "sign-in" | "sign-up") => page.locator(`[data-sign-in-start="${start}"]`);
/** Every sign-in card on the page, whichever way it was opened. There is never more than one. */
const anySignInCard = (page: Page) => page.locator("[data-sign-in-start]");

/**
 * Presses Print Overview and proves it printed the way it always has on this device: a hidden print frame holding a
 * PDF on a computer, a tab on an iPhone, a download on Android (`brd-fit-preview.spec.ts` b9 reads the PDF itself).
 */
async function expectPrintsAsToday(page: Page, preview: Locator, project: string) {
  const print = preview.getByRole("button", { name: BRD_FIT_COPY.print, exact: true });
  await expect(print).toBeEnabled();
  if (project === "android") {
    const [download] = await Promise.all([page.waitForEvent("download"), print.click()]);
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  } else if (project === "iphone") {
    const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
    await expect.poll(() => tab.url(), { message: "the overview opens in a tab to print from" }).toMatch(/^blob:/);
    await tab.close();
  } else {
    await print.click();
    await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(1, SERVER);
  }
  await expect(printWindow(page)).toHaveCount(0);
  await expect(preview.locator("[data-brd-fit-print-problem]")).toHaveCount(0);
  await expect(print).toBeEnabled(SERVER);
}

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
    await expect(open).toHaveAccessibleName(`${BRD_FIT_COPY.openBoard}, ${OPEN_TIER_NAME} plan`);
    expect(lockedName(BRD_FIT_COPY.openBoard, "brd-open")).toBe(`${BRD_FIT_COPY.openBoard}, ${OPEN_TIER_NAME} plan`);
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
    await expect(body).toContainText(`The ${OPEN_TIER_NAME} plan is ${priceText(TIER_PRICE_CENTS[OPEN_TIER].month)} a month`);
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

  test("t5. a visitor presses Print Overview: Printing is free with an account opens, with Sign In and Sign Up, and no tab opens and nothing prints; each button opens the one sign-in card inside the window", async ({
    page,
  }) => {
    await asVisitor(page);
    const preview = await openPreview(page);
    // By its own marker, not by its name: with a window open over the preview, the preview is out of a reader's reach.
    const print = preview.locator("[data-brd-fit-print]");
    // Print Overview is free on every plan: it keeps its own name and carries no padlock.
    await expect(print).toHaveAccessibleName(BRD_FIT_COPY.print);
    await expect(print).toBeEnabled();
    await expect(print.locator("[data-padlock]")).toHaveCount(0);

    const tabs: Page[] = [];
    const downloads: string[] = [];
    page.context().on("page", (tab) => tabs.push(tab));
    page.on("download", (download) => downloads.push(download.suggestedFilename()));

    await print.click();
    const account = printWindow(page);
    await expect(account).toBeVisible();
    await expect(account.locator("[data-print-account-title]")).toHaveText(LOCK_COPY.print.title);
    await expect(account.locator("[data-print-account-body]")).toHaveText(LOCK_COPY.print.body);
    const signIn = account.locator("[data-print-account-sign-in]");
    const signUp = account.locator("[data-print-account-sign-up]");
    await expect(signIn).toHaveText(LOCK_COPY.print.signIn);
    await expect(signUp).toHaveText(LOCK_COPY.print.signUp);
    await expect(signIn).toBeFocused();
    // No plan is named and no price is quoted: printing what FAIR includes is free.
    for (const tier of TIER_IDS) await expect(account).not.toContainText(TIER_NAMES[tier]);
    await expect(account.locator("[data-padlock]")).toHaveCount(0);

    // Nothing printed and nothing opened: no tab, no download, no print frame, no Preparing… on the button.
    await page.waitForTimeout(1_500);
    expect(tabs, "no browser tab may open for a visitor who is only being asked to sign in").toHaveLength(0);
    expect(downloads).toEqual([]);
    await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(0);
    await expect(print).toHaveText(BRD_FIT_COPY.print);
    await expect(page).toHaveURL((url) => url.pathname === "/");

    // Sign In opens the one card, inside this window, under its own heading. Escape closes the card alone.
    await signIn.click();
    const card = signInCard(page, "sign-in");
    await expect(card).toBeVisible();
    await expect(anySignInCard(page)).toHaveCount(1);
    await expect(page.getByRole("dialog", { name: LOCK_COPY.print.signInHeading })).toBeVisible();
    await expect(card).toHaveAttribute("data-nested", /.*/);
    await expect(account).toHaveAttribute("data-nested-dialog-open", /.*/);
    await page.keyboard.press("Escape");
    await expect(anySignInCard(page)).toHaveCount(0, WINDOW_GONE);
    await expect(account).toBeVisible();
    await expect(preview).toBeVisible();

    // Sign Up opens the same one card, asked for on its create-account side, under its own heading.
    await signUp.click();
    const create = signInCard(page, "sign-up");
    await expect(create).toBeVisible();
    await expect(anySignInCard(page)).toHaveCount(1);
    await expect(page.getByRole("dialog", { name: LOCK_COPY.print.signUpHeading })).toBeVisible();
    await expect(create).toHaveAttribute("data-nested", /.*/);
    await create.locator('[data-slot="dialog-close"]').click();
    await expect(anySignInCard(page)).toHaveCount(0, WINDOW_GONE);
    await expect(account).toBeVisible();

    // Closing the window leaves the preview open, and still nothing has printed.
    await account.locator('[data-slot="dialog-close"]').click();
    await expect(account).toHaveCount(0, WINDOW_GONE);
    await expect(preview).toBeVisible();
    expect(tabs).toHaveLength(0);
    await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(0);

    // A second press asks again: a visitor never prints.
    await print.click();
    await expect(account).toBeVisible();
    expect(tabs).toHaveLength(0);
  });

  test("t6. a visitor presses Open as a Board: the lock window comes first, and carries Already have a plan? Sign in, which opens the one sign-in card inside it", async ({
    page,
  }) => {
    if (OPEN_TIER === "free") throw new Error("Open as a Board is free in the tier table, so there is no lock to trace");
    await asVisitor(page);
    const preview = await openPreview(page);
    const open = preview.locator("[data-brd-fit-open]");
    // A visitor sees a FAIR shaper's locks.
    await expect(open).toHaveAccessibleName(`${BRD_FIT_COPY.openBoard}, ${OPEN_TIER_NAME} plan`);
    await expect(open.locator("[data-padlock]")).toHaveCount(1);

    await open.click();
    const dialog = lockWindow(page);
    await expect(dialog).toBeVisible();
    // The paid lock, not the account window: an account alone would not open a board.
    await expect(printWindow(page)).toHaveCount(0);
    await expect(dialog.locator("[data-plan-lock-title]")).toContainText(OPEN_TIER_NAME);
    await expect(dialog.locator("[data-plan-lock-see-plans]")).toHaveText(LOCK_COPY.seePlans);
    await expect(dialog.locator("[data-plan-lock-not-now]")).toBeFocused();

    const line = dialog.locator("[data-plan-lock-visitor]");
    await expect(line).toContainText(LOCK_COPY.visitor.question);
    const signIn = dialog.locator("[data-plan-lock-sign-in]");
    await expect(signIn).toHaveText(LOCK_COPY.visitor.signIn);
    await expect(signIn).toBeEnabled();

    await signIn.click();
    await expect(anySignInCard(page)).toHaveCount(1);
    const card = signInCard(page, "sign-in");
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("data-nested", /.*/);
    await expect(dialog).toHaveAttribute("data-nested-dialog-open", /.*/);
    await expect(page).toHaveURL((url) => url.pathname === "/");

    // Escape closes the card alone; the lock window and the preview are still there, and no board was opened.
    await page.keyboard.press("Escape");
    await expect(anySignInCard(page)).toHaveCount(0, WINDOW_GONE);
    await expect(dialog).toBeVisible();
    await expect(preview).toBeVisible();
    await dialog.locator("[data-plan-lock-not-now]").click();
    await expect(dialog).toHaveCount(0, WINDOW_GONE);
    await expect(preview).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === "/");
  });

  test("t7. a signed-in FAIR shaper presses Print Overview: it prints as today, and the lock window shows no sign-in line", async ({
    page,
  }, testInfo) => {
    await asShaper(page, "free");
    const preview = await openPreview(page);
    await expectPrintsAsToday(page, preview, testInfo.project.name);

    await preview.locator("[data-brd-fit-open]").click();
    const dialog = lockWindow(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("[data-plan-lock-title]")).toContainText(OPEN_TIER_NAME);
    await expect(dialog.locator("[data-plan-lock-visitor]")).toHaveCount(0);
    await expect(dialog.locator("[data-plan-lock-sign-in]")).toHaveCount(0);
    await expect(dialog).not.toContainText(LOCK_COPY.visitor.question);
    await expect(anySignInCard(page)).toHaveCount(0);
  });

  test("t8. nothing picked (the switch off, as the live site): a visitor presses Print Overview and it prints as today, with no window", async ({
    page,
  }, testInfo) => {
    const preview = await openPreview(page);
    await expectPrintsAsToday(page, preview, testInfo.project.name);
    await expect(printWindow(page)).toHaveCount(0);
    await expect(anySignInCard(page)).toHaveCount(0);
  });

  test("t9. seen as the live site until charging starts (interim): a visitor still prints as today, with no window", async ({ page }, testInfo) => {
    await tierView(page, "live-interim");
    const preview = await openPreview(page);
    await expect(preview.locator("[data-padlock]")).toHaveCount(0);
    await expectPrintsAsToday(page, preview, testInfo.project.name);
    await expect(printWindow(page)).toHaveCount(0);
  });

  test("t10. in the two dark themes, See Plans and Sign Up are the accent colour, never grey", async ({ page }) => {
    await asVisitor(page);
    const seen: string[] = [];
    for (const theme of ["slate", "phosphor"]) {
      await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
      const preview = await openPreview(page);
      await expect(page.locator("html")).toHaveClass(new RegExp(`\\btheme-${theme}\\b`));
      const accent = await paintedAs(page, "--surf-accent");
      const letters = await paintedAs(page, "--surf-on-accent");
      seen.push(accent);

      await preview.locator("[data-brd-fit-open]").click();
      const seePlans = lockWindow(page).locator("[data-plan-lock-see-plans]");
      await expect(seePlans).toHaveCSS("background-color", accent);
      await expect(seePlans).toHaveCSS("color", letters);
      await page.keyboard.press("Escape");
      await expect(lockWindow(page)).toHaveCount(0, WINDOW_GONE);

      await preview.locator("[data-brd-fit-print]").click();
      const signUp = printWindow(page).locator("[data-print-account-sign-up]");
      await expect(signUp).toHaveCSS("background-color", accent);
      await expect(signUp).toHaveCSS("color", letters);
    }
    expect(new Set(seen).size, "the two themes were really worn").toBe(2);
  });

  test("t11. a lock window opened over the preview dims it; a press on the dimmed ground closes the lock window alone", async ({
    page,
  }, testInfo) => {
    await asVisitor(page);
    const preview = await openPreview(page);
    // The preview is an ordinary window: one ground behind it, the shared one.
    const grounds = page.locator('[data-slot="dialog-overlay"]');
    await expect(grounds).toHaveCount(1);
    const shared = await grounds.evaluate((el) => getComputedStyle(el).backgroundColor);

    for (const [opener, small] of [
      ["[data-brd-fit-open]", lockWindow(page)],
      ["[data-brd-fit-print]", printWindow(page)],
    ] as const) {
      await preview.locator(opener).click();
      await expect(small).toBeVisible();
      await expect(grounds).toHaveCount(2);
      const dimmed = grounds.nth(1);
      await expect(dimmed).toHaveCSS("opacity", "1");
      expect(await dimmed.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(shared);

      // A spot on the preview, above the small window. Topmost there is the dimmed ground, and in the small window's
      // own middle the topmost thing is the small window: the ground lies between the two.
      const [under, over] = [(await preview.boundingBox())!, (await small.boundingBox())!];
      const spot = { x: under.x + under.width / 2, y: under.y + 10 };
      expect(spot.y).toBeLessThan(over.y - 5);
      const topmost = (at: { x: number; y: number }) =>
        page.evaluate(
          ({ x, y }) =>
            document.elementFromPoint(x, y)?.closest('[data-slot="dialog-overlay"], [data-slot="dialog-content"]')?.getAttribute("data-slot") ?? null,
          at,
        );
      expect(await topmost(spot)).toBe("dialog-overlay");
      expect(await topmost({ x: over.x + over.width / 2, y: over.y + over.height / 2 })).toBe("dialog-content");

      if (testInfo.project.name === "desktop") await page.mouse.click(spot.x, spot.y);
      else await page.touchscreen.tap(spot.x, spot.y);
      await expect(small).toHaveCount(0, WINDOW_GONE);
      await expect(preview).toBeVisible();
      await expect(grounds).toHaveCount(1);
    }
  });

  test("t12. the sign-in card over a lock window dims it and wears its edge; Escape, a press on the ground and its close button close the card alone, with focus back on what opened it", async ({
    page,
  }, testInfo) => {
    await asVisitor(page);
    const preview = await openPreview(page);
    const grounds = page.locator('[data-slot="dialog-overlay"]');
    /** A finger on a phone, so that Safari's engine is asked what it does with focus after a tap. */
    const press = (target: Locator) => (testInfo.project.name === "desktop" ? target.click() : target.tap());

    for (const [opener, small, buttons] of [
      ["[data-brd-fit-open]", lockWindow(page), ["[data-plan-lock-sign-in]"]],
      ["[data-brd-fit-print]", printWindow(page), ["[data-print-account-sign-in]", "[data-print-account-sign-up]"]],
    ] as const) {
      await press(preview.locator(opener));
      await expect(small).toBeVisible();
      await expect(grounds).toHaveCount(2);
      const edge = await small.evaluate((el) => getComputedStyle(el).boxShadow);

      for (const button of buttons) {
        const from = small.locator(button);
        for (const way of ["Escape", "the ground", "its close button"] as const) {
          const what = `${button}, closed by ${way}`;
          await press(from);
          const card = anySignInCard(page);
          await expect(card, what).toBeVisible();
          // A ground of its own, between the small window and the card, and the small window's own edge.
          await expect(grounds, what).toHaveCount(3);
          await expect(grounds.nth(2), what).toHaveCSS("opacity", "1");
          await expect(card, what).toHaveCSS("box-shadow", edge);
          // On the small window where it stands above the card. The print window is no taller than a card that carries
          // "See plans and pricing" (D-30), so there the spot is above the card, on the same ground, and far enough off
          // that a phone does not take the tap for one meant for the card.
          const above = await spotNearTop(small);
          const cardTop = (await card.boundingBox())!.y;
          const spot = above.y < cardTop - 2 ? above : { x: above.x, y: cardTop - 30 };
          expect(await topmostAt(page, spot), what).toBe("dialog-overlay");

          if (way === "Escape") await page.keyboard.press("Escape");
          else if (way === "its close button") await press(card.locator('[data-slot="dialog-close"]'));
          else if (testInfo.project.name === "desktop") await page.mouse.click(spot.x, spot.y);
          else await page.touchscreen.tap(spot.x, spot.y);
          await expect(anySignInCard(page), what).toHaveCount(0, WINDOW_GONE);
          await expect(small, what).toBeVisible();
          await expect(from, what).toBeFocused();
          await expect(grounds, what).toHaveCount(2);
        }
      }
      await page.keyboard.press("Escape");
      await expect(small).toHaveCount(0, WINDOW_GONE);
      await expect(preview).toBeVisible();
    }
  });
});

/** The middle of an element's top edge, a few dots in: a spot on a window that a smaller card over it does not cover. */
async function spotNearTop(of: Locator): Promise<{ x: number; y: number }> {
  const box = (await of.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + 6 };
}

/** What is on top at a spot: a window's dimmed ground, or a window itself. */
function topmostAt(page: Page, at: { x: number; y: number }): Promise<string | null> {
  return page.evaluate(
    ({ x, y }) =>
      document.elementFromPoint(x, y)?.closest('[data-slot="dialog-overlay"], [data-slot="dialog-content"]')?.getAttribute("data-slot") ?? null,
    at,
  );
}

/** A theme colour as the browser paints it, read off a throwaway box. */
function paintedAs(page: Page, name: string): Promise<string> {
  return page.evaluate((token) => {
    const box = document.body.appendChild(document.createElement("div"));
    box.style.backgroundColor = `var(${token})`;
    const painted = getComputedStyle(box).backgroundColor;
    box.remove();
    return painted;
  }, name);
}

/**
 * The pricing address answers as an address that does not exist: the app's not-found page, a 404, and the not-found
 * page's own tab title, never the word Pricing.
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
