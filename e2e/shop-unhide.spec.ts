import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { RACK_COPY } from "../components/setup/rack-config";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { RACK_STAND_IN_HIDDEN_ID, RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { formatRatingFigures } from "../lib/shop/rating";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { foldRating, standInRowsFor } from "../lib/shop/shop-stand-in";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { freshPracticeRack } from "./helpers/practice-rack";
import { quietShopPage, rateInPreview, ratingLine, shopCards, shopStandIn } from "./helpers/shop";

/**
 * The founder's Unhide (quick 261213-363, the founder's ruling of 2026-12-13): a board the founder hid from the Community
 * Board Shop can be put back — from its own ⋯ menu on his rack, and from the Hidden boards section at the foot of /shop that
 * only he sees — and it stands in the Shop again exactly as it stood, with its ratings, while its copies' Started from
 * lines stay blank (D-27 is one-way). Nobody else ever sees an Unhide line or the section.
 *
 * Every write here lands in the dev server's stand-in memory for this test's own session (the practice rack's and the Shop
 * stand-in's session cookies, fresh per test) — never a database. The founder is the Shop stand-in's `founder` cookie, and
 * the premium mark the brand stand-in's; neither is honoured on a production build.
 */

const COUNT = 16;
const ROWS = standInRackRows(COUNT);
const HIDDEN = ROWS.find((row) => row.id === RACK_STAND_IN_HIDDEN_ID)!;
const RACK = `${RACK_STAND_IN_ROUTE}?boards=${COUNT}`;
/** A save goes to the server, which draws the page again in its answer: on a busy dev server that has taken half a minute
 * and more, not the default five seconds. */
const SERVER = { timeout: 90_000 };

/**
 * A picture for the founder's look (the shape of `look` in install-hint.spec.ts): nothing unless `LOOK_SHOTS` names a
 * folder, and then the window as it stands, saved there as `${name}-${project}.png`.
 */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

async function quiet(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
}

// The rack's helpers, in the shape of e2e/shop-make-public.spec.ts's (copied, not shared, so that spec stays as it is).
async function openRack(page: Page) {
  await page.goto(RACK);
  await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT, SERVER);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(COUNT, SERVER);
}

const captionFor = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });
const captionLine = (page: Page, name: string) => captionFor(page, name).locator("[data-rack-caption-line]");
const lastTouched = (row: { updatedAt: Date }) => RACK_COPY.lastTouched(row.updatedAt);
/** The Shop's mark after a caption's name (quick 261213-fah, sketch 025): the globe or the crossed eye, found by its words. */
const captionMark = (page: Page, name: string, words: string) => captionFor(page, name).getByRole("img", { name: words });

/** A caption holds the Shop's mark named `words`, with that note on hover, and its Last touched line reads Last touched
 * alone — the Shop's words left that line for the mark (sketch 025). */
async function expectCaptionShop(
  page: Page,
  name: string,
  row: { updatedAt: Date },
  words: string,
  options?: { timeout: number },
) {
  const mark = captionMark(page, name, words);
  await expect(mark).toBeVisible(options);
  // The note is drawn by the app on a computer's hover (quick 261213-nt3): the mark's own native title is empty.
  await expect(mark).toHaveAttribute("title", "");
  if (test.info().project.name === "desktop") {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await mark.hover();
    await expect(page.locator("[data-mark-note]")).toHaveCount(1);
    await expect(page.locator("[data-mark-note]")).toHaveText(words);
    await page.mouse.move(2, 2);
  }
  await expect(captionLine(page, name)).toHaveText(lastTouched(row));
}

/** Turns a board so its caption shows: a finger's rack brings a focused board to the middle; a mouse rests on it. */
async function turnBoard(page: Page, projectName: string, key: string) {
  const button = page.locator(`[data-rack-board="${key}"]`);
  if (projectName === "desktop") {
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw new Error(`no box for board ${key}`);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
  } else {
    await button.focus();
  }
  await expect(page.locator(`[data-rack-art="${key}"]`)).toHaveAttribute("data-turn", "90");
}

async function openMenu(page: Page, name: string) {
  await page.getByRole("button", { name: `Board actions for ${name}` }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  return menu;
}

async function closeMenu(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

test.describe("the founder's own hidden board, from its ⋯ menu on his rack", () => {
  test.beforeEach(async ({ page }) => {
    await hideDevBadge(page);
    await quiet(page);
    await freshPracticeRack(page);
    await brandStandIn(page, "wide");
    await shopStandIn(page, "founder");
  });

  test("u1. a board he hid offers Unhide, and one press puts it back in the Shop, where the menu says Board is public - Make private, after a reload too", async ({
    page,
  }, testInfo) => {
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await expectCaptionShop(page, HIDDEN.name, HIDDEN, SHOP_COPY.mark.hidden);

    let menu = await openMenu(page, HIDDEN.name);
    const unhide = menu.locator("[data-rack-unhide]");
    await expect(unhide).toHaveText(SHOP_COPY.rack.unhide);
    await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
    // It stands where the Shop row would: after Save board as file…, before the lock row.
    const rows = (await menu.locator('[role="menuitem"], [role="menuitemcheckbox"]').allTextContents()).map((row) => row.trim());
    const at = rows.indexOf(SHOP_COPY.rack.unhide);
    expect(rows[at - 1]).toBe(RACK_COPY.saveAsFile);
    expect(rows[at + 1]).toBe("Lock board");
    await look(page, "rack-unhide-menu");
    await unhide.click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expectCaptionShop(page, HIDDEN.name, HIDDEN, SHOP_COPY.mark.public, SERVER);
    await look(page, "rack-after-unhide");

    menu = await openMenu(page, HIDDEN.name);
    await expect(menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePrivate })).toHaveCount(1);
    await expect(menu.locator("[data-rack-unhide]")).toHaveCount(0);
    await closeMenu(page);

    // The server kept it: after a reload the board still stands in the Shop, and its menu says so.
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await expectCaptionShop(page, HIDDEN.name, HIDDEN, SHOP_COPY.mark.public, SERVER);
    menu = await openMenu(page, HIDDEN.name);
    await expect(menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePrivate })).toHaveCount(1);
    await expect(menu.locator("[data-rack-unhide]")).toHaveCount(0);
    await closeMenu(page);
  });
});

/** Each write is a Server Action and a fresh read of the page behind it, which a busy dev server can take seconds over. */
const settled = expect.configure({ timeout: 60_000 });

/** The founder's Hidden boards section, and its cards. */
const hiddenSection = (page: Page) => page.locator("[data-shop-hidden]");
const hiddenCard = (page: Page, name: string) =>
  hiddenSection(page).locator(`[data-shop-card][title="${name.replace(/"/g, '\\"')}"]`);
/** A card in the Shop's own grid (never the Hidden boards). */
const gridCard = (page: Page, name: string) =>
  page.locator(`[data-shop-grid] [data-shop-card][title="${name.replace(/"/g, '\\"')}"]`);

/** A stand-in board's figures after the session's own rating of `stars`, worked out from the fixture — never typed. */
function figuresWith(name: string, stars: number): string {
  const row = standInRowsFor("founder").find((r) => r.name === name)!;
  const folded = foldRating(row.ratingAverage, row.ratingCount, stars);
  return formatRatingFigures(folded.ratingAverage, folded.ratingCount)!;
}

/** Presses a card inside `scope` once React owns it, until the preview shows (the shape of `openShopCard`, scoped). */
async function openCardIn(page: Page, card: Locator): Promise<Locator> {
  const preview = page.locator("[data-shop-preview]");
  await card.scrollIntoViewIfNeeded();
  await expect(async () => {
    if (await preview.isVisible()) return;
    await card.evaluate((el) => {
      if (!Object.keys(el).some((key) => key.startsWith("__reactFiber"))) throw new Error("the card is not hydrated yet");
    });
    await card.click({ timeout: 5_000 });
    await expect(preview).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 45_000 });
  return preview;
}

/** /shop with its twenty stand-in boards. */
async function openShop(page: Page, count = 20): Promise<void> {
  await page.goto("/shop");
  await settled(page.locator("[data-shop-grid] [data-shop-card]")).toHaveCount(count, { timeout: 90_000 });
}

/** Hides a board from its preview in the Shop's grid: the preview's Hide from the Shop, then the confirm's Hide Board. */
async function hideFromPreview(page: Page, preview: Locator): Promise<void> {
  await preview.locator("[data-shop-preview-hide]").click();
  await page.locator("[data-shop-hide-dialog] [data-shop-hide-confirm]").click();
  await settled(preview).toBeHidden();
}

test.describe("the founder's Hidden boards at the foot of /shop", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await hideDevBadge(page);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
    await shopStandIn(page, "founder");
  });

  test("h1. a rated board, hidden, stands in the section with its figures; its preview offers Unhide alone; one press puts it back in the Shop and on the shelf with the same figures", async ({
    page,
  }) => {
    await openShop(page);
    const section = hiddenSection(page);
    await settled(section.locator("[data-shop-hidden-empty]")).toHaveText(SHOP_COPY.hidden.empty);
    await section.scrollIntoViewIfNeeded();
    await look(page, "hidden-empty");

    // Rate Fish 5, then hide it from the same preview.
    let preview = await openCardIn(page, gridCard(page, "Fish"));
    await rateInPreview(page, 5);
    await settled(ratingLine(page).locator("[data-shop-rating-suffix]")).toHaveText(SHOP_COPY.rating.yours(5));
    const figures = figuresWith("Fish", 5);
    await settled(ratingLine(page).locator("[data-shop-rating-figures]")).toHaveText(figures);
    await hideFromPreview(page, preview);
    await settled(gridCard(page, "Fish")).toHaveCount(0);
    await settled(page.locator("[data-shop-grid] [data-shop-card]")).toHaveCount(19);

    // The section holds it, on the Shop's own card, with the same figures.
    const card = hiddenCard(page, "Fish");
    await settled(card).toHaveCount(1);
    await settled(section.locator("[data-shop-hidden-empty]")).toHaveCount(0);
    await expect(card.locator("[data-shop-card-rating]")).toContainText(figures);
    await section.scrollIntoViewIfNeeded();
    await look(page, "hidden-section");

    // Its preview: the board lands, Unhide stands where Hide would, and there is no Hide and no Report.
    preview = await openCardIn(page, card);
    await settled(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled();
    await expect(preview.locator("[data-shop-preview-status]")).not.toContainText(SHOP_COPY.preview.loadFailed);
    const unhide = preview.locator("[data-shop-preview-unhide]");
    await expect(unhide).toHaveText(SHOP_COPY.preview.unhide);
    await expect(preview.locator("[data-shop-preview-hide]")).toHaveCount(0);
    await expect(preview.locator("[data-shop-preview-report]")).toHaveCount(0);
    // The picture waits for the 3D drawing, so it shows the whole preview the founder will see.
    await settled(preview.locator("[data-shop-wire-solid]")).toHaveCount(1);
    await look(page, "hidden-preview");

    await unhide.click();
    await settled(preview).toBeHidden();
    await settled(section.locator("[data-shop-hidden-empty]")).toHaveText(SHOP_COPY.hidden.empty);
    await settled(hiddenCard(page, "Fish")).toHaveCount(0);
    await settled(gridCard(page, "Fish")).toHaveCount(1);
    await expect(gridCard(page, "Fish").locator("[data-shop-card-rating]")).toContainText(figures);
    preview = await openCardIn(page, gridCard(page, "Fish"));
    await settled(ratingLine(page).locator("[data-shop-rating-suffix]")).toHaveText(SHOP_COPY.rating.yours(5));
    await settled(ratingLine(page).locator("[data-shop-rating-figures]")).toHaveText(figures);
    await page.keyboard.press("Escape");
    await settled(preview).toBeHidden();

    // And on the home page's shelf, with the same figures.
    await page.goto("/");
    await settled(shopCards(page)).toHaveCount(20, { timeout: 90_000 });
    const shelfFish = page.locator('[data-shop-row] [data-shop-card][title="Fish"]');
    await expect(shelfFish.locator("[data-shop-card-rating]")).toContainText(figures);
    await expect(page.locator("[data-shop-hidden]")).toHaveCount(0);
  });

  test("h2. /shop#hidden lands with the section's heading in view", async ({ page }) => {
    await page.goto("/shop#hidden");
    const heading = hiddenSection(page).getByRole("heading", { name: SHOP_COPY.hidden.heading });
    await settled(heading).toBeVisible();
    await settled(heading).toBeInViewport();
  });
});

test.describe("nobody but the founder sees any of it", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await hideDevBadge(page);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  for (const who of ["signed out", "free", "pro"] as const) {
    test(`n1. ${who}: /shop and /shop#hidden carry no Hidden boards section and no Unhide`, async ({ page }) => {
      if (who !== "signed out") await shopStandIn(page, who);
      for (const address of ["/shop", "/shop#hidden"]) {
        await page.goto(address);
        await settled(page.locator("[data-shop-grid] [data-shop-card]")).toHaveCount(20, { timeout: 90_000 });
        await expect(page.locator("[data-shop-hidden]")).toHaveCount(0);
        await expect(page.getByText(SHOP_COPY.hidden.heading, { exact: true })).toHaveCount(0);
        await expect(page.locator("[data-shop-hidden-grid]")).toHaveCount(0);
      }
      // And the HTML the server sent carries none of the section's words.
      const html = await (await page.request.get("/shop")).text();
      expect(html).not.toContain("data-shop-hidden");
      expect(html).not.toContain(SHOP_COPY.hidden.lead);
    });
  }

  test("n2. the founder's own preview of a board in the Shop offers Hide from the Shop and no Unhide", async ({ page }) => {
    await shopStandIn(page, "founder");
    await openShop(page);
    const preview = await openCardIn(page, gridCard(page, "Fish"));
    await settled(preview.locator("[data-shop-preview-hide]")).toHaveText(SHOP_COPY.preview.hide);
    await expect(preview.locator("[data-shop-preview-report]")).toBeVisible();
    await expect(preview.locator("[data-shop-preview-unhide]")).toHaveCount(0);
  });
});

test.describe("on the rack, nobody but the founder gets Unhide", () => {
  test.beforeEach(async ({ page }) => {
    await quiet(page);
    await freshPracticeRack(page);
  });

  test("n3. a signed-out visitor without the premium mark: the crossed eye, and no Unhide or Shop row", async ({
    page,
  }, testInfo) => {
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await expectCaptionShop(page, HIDDEN.name, HIDDEN, SHOP_COPY.mark.hidden);
    const menu = await openMenu(page, HIDDEN.name);
    await expect(menu.locator("[data-rack-unhide]")).toHaveCount(0);
    await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
    // And no words about where it stands: the crossed eye says that.
    await expect(menu.locator("[data-rack-shop-state]")).toHaveCount(0);
    await closeMenu(page);
  });

  test("n4. a premium shaper who is not the founder: the crossed eye, and no Unhide or Shop row", async ({
    page,
  }, testInfo) => {
    await brandStandIn(page, "wide");
    await shopStandIn(page, "pro");
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await expectCaptionShop(page, HIDDEN.name, HIDDEN, SHOP_COPY.mark.hidden);
    const menu = await openMenu(page, HIDDEN.name);
    await expect(menu.locator("[data-rack-unhide]")).toHaveCount(0);
    await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
    // And no words about where it stands: the crossed eye says that.
    await expect(menu.locator("[data-rack-shop-state]")).toHaveCount(0);
    await closeMenu(page);
  });
});

test.describe("D-27 stays one-way", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await hideDevBadge(page);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
    await shopStandIn(page, "founder");
  });

  test("d1. a copy's Started from line, blanked by the hide, stays blank after the Unhide", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one walk of the rule is enough; the phones walk the same server");
    await openShop(page);
    let preview = await openCardIn(page, gridCard(page, "Keel Twin"));
    await settled(preview.locator("[data-shop-preview-started-from]")).toHaveText(SHOP_COPY.preview.startedFrom("Fish"));
    await page.keyboard.press("Escape");
    await settled(preview).toBeHidden();

    preview = await openCardIn(page, gridCard(page, "Fish"));
    await hideFromPreview(page, preview);
    preview = await openCardIn(page, hiddenCard(page, "Fish"));
    await preview.locator("[data-shop-preview-unhide]").click();
    await settled(preview).toBeHidden();
    await settled(gridCard(page, "Fish")).toHaveCount(1);

    // A fresh visit, read again from the server: Fish is back, and Keel Twin still names nothing.
    await openShop(page);
    preview = await openCardIn(page, gridCard(page, "Keel Twin"));
    await settled(preview.locator("[data-shop-preview-name]")).toHaveText("Keel Twin");
    await settled(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled();
    await expect(preview.locator("[data-shop-preview-started-from]")).toHaveCount(0);
  });
});

test.describe("an Unhide that does not land", () => {
  test("f1. on the rack: the caption's mark goes back to the crossed eye and the status pill says so", async ({ page }, testInfo) => {
    await quiet(page);
    await freshPracticeRack(page, "fail");
    await brandStandIn(page, "wide");
    await shopStandIn(page, "founder");
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    const menu = await openMenu(page, HIDDEN.name);
    await menu.locator("[data-rack-unhide]").click();
    await expect(page.locator("[data-rack-status]")).toHaveText(SHOP_COPY.hidden.unhideFailed, SERVER);
    await expectCaptionShop(page, HIDDEN.name, HIDDEN, SHOP_COPY.mark.hidden);
    await expect(captionMark(page, HIDDEN.name, SHOP_COPY.mark.public)).toHaveCount(0);
    const again = await openMenu(page, HIDDEN.name);
    await expect(again.locator("[data-rack-unhide]")).toHaveText(SHOP_COPY.rack.unhide);
    await closeMenu(page);
  });

  test("f2. in the preview: the status line says so, Unhide can be pressed again, and the board stays in the section", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the preview's footer is the same on every screen; one walk is enough");
    test.setTimeout(240_000);
    await hideDevBadge(page);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
    await shopStandIn(page, "founder");
    await openShop(page);
    let preview = await openCardIn(page, gridCard(page, "Fish"));
    await hideFromPreview(page, preview);
    preview = await openCardIn(page, hiddenCard(page, "Fish"));
    await settled(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled();

    // The next Server Action call never reaches the server.
    let aborted = 0;
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (aborted === 0 && request.method() === "POST" && "next-action" in request.headers()) {
        aborted += 1;
        await route.abort();
        return;
      }
      await route.continue();
    });
    const unhide = preview.locator("[data-shop-preview-unhide]");
    await unhide.click();
    await settled(preview.locator("[data-shop-preview-status]")).toHaveText(SHOP_COPY.hidden.unhideFailed);
    expect(aborted).toBe(1);
    await expect(unhide).toBeEnabled();
    await expect(preview).toBeVisible();
    await page.unroute("**/*");
    await page.keyboard.press("Escape");
    await settled(preview).toBeHidden();
    await expect(hiddenCard(page, "Fish")).toHaveCount(1);
  });
});
