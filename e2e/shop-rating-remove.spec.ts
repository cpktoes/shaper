import { expect, test, type Locator, type Page } from "@playwright/test";
import { formatRatingFigures } from "../lib/shop/rating";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { standInRowsFor } from "../lib/shop/shop-stand-in";
import { hideDevBadge } from "./helpers/dev-badge";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { openShopCard, quietShopPage, rateInPreview, ratingLine, shopCard, shopCards, shopStandIn } from "./helpers/shop";

/**
 * Remove rating (quick 261213-34o, the founder's ask of 2026-12-13: "Needs a remove rating button though"): a signed-in
 * shaper who has rated a board takes the rating back from its preview with one press. The stars go white, the line shows
 * the board's own figures again, and a reload and the card on the shelf agree. Every write lands in the dev-only stand-in's
 * memory for this test's own session (`shopStandIn` starts a fresh one), never a database. The figures are worked out here
 * from the fixture's own, never typed.
 */

/** Each write is a Server Action and a fresh read of the page behind it, which a busy dev server can take seconds over. */
const settled = expect.configure({ timeout: 60_000 });

const GROM = `Grom Stick 4'0"`;

/** A stand-in board's figures after one more rating of `stars`: the plain mean over the fixture's own count plus one. */
function figuresAfter(name: string, stars: number): string {
  const row = standInRowsFor("pro").find((r) => r.name === name)!;
  const count = row.ratingCount + 1;
  const mean = ((row.ratingAverage ?? 0) * row.ratingCount + stars) / count;
  return formatRatingFigures(mean, count)!;
}

/** A stand-in board's own figures, before anyone in this session rated it — or Not rated when nobody has. */
function ownFigures(name: string): string {
  const row = standInRowsFor("pro").find((r) => r.name === name)!;
  return formatRatingFigures(row.ratingAverage, row.ratingCount) ?? SHOP_COPY.notRatedWords;
}

async function openShelf(page: Page, count = 20): Promise<void> {
  await page.goto("/");
  await settled(shopCards(page)).toHaveCount(count, { timeout: 90_000 });
}

function suffix(page: Page): Locator {
  return ratingLine(page).locator("[data-shop-rating-suffix]");
}

function figures(page: Page): Locator {
  return ratingLine(page).locator("[data-shop-rating-figures]");
}

function removeButton(page: Page): Locator {
  return page.locator("[data-shop-preview] [data-shop-rating-remove]");
}

function previewStatus(preview: Locator): Locator {
  return preview.locator("[data-shop-preview-status]");
}

/** The four facts of a board with no rating of this reader's on it. */
async function expectUnrated(page: Page, preview: Locator, name: string): Promise<void> {
  await settled(preview.locator('[data-shop-stars] [role="radio"][aria-checked="true"]')).toHaveCount(0);
  await settled(suffix(page)).toHaveText(SHOP_COPY.rating.rate);
  await settled(figures(page)).toHaveText(ownFigures(name));
  await settled(removeButton(page)).toHaveCount(0);
}

/** Rates the board 4, presses Remove rating, and proves the rating is gone in the preview, on the card and after a reload. */
async function rateThenRemove(page: Page, name: string): Promise<void> {
  await shopStandIn(page, "pro");
  await openShelf(page);
  const preview = await openShopCard(page, name);
  await settled(suffix(page)).toHaveText(SHOP_COPY.rating.rate);
  await settled(removeButton(page)).toHaveCount(0);

  await rateInPreview(page, 4);
  await settled(suffix(page)).toHaveText(SHOP_COPY.rating.yours(4));
  await settled(figures(page)).toHaveText(figuresAfter(name, 4));
  await settled(removeButton(page)).toHaveText(SHOP_COPY.rating.remove);

  await removeButton(page).click();
  await expectUnrated(page, preview, name);
  await settled(previewStatus(preview)).toBeEmpty();

  await page.keyboard.press("Escape");
  await settled(preview).toBeHidden();
  await settled(shopCard(page, name)).toContainText(ownFigures(name));

  await page.reload();
  await settled(shopCards(page)).toHaveCount(20, { timeout: 90_000 });
  await settled(shopCard(page, name)).toContainText(ownFigures(name));
  const again = await openShopCard(page, name);
  await expectUnrated(page, again, name);
}

test.describe("Remove rating, in the preview (quick 261213-34o)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await hideDevBadge(page);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  test("r1. a shaper who rated Fish presses Remove rating: the stars go white, the line reads Fish's own figures, and a reload agrees", async ({ page }) => {
    await rateThenRemove(page, "Fish");
  });

  test("r2. on a board nobody else has rated, Remove rating leaves it Not rated again, card and all", async ({ page }) => {
    expect(ownFigures(GROM)).toBe(SHOP_COPY.notRatedWords);
    await rateThenRemove(page, GROM);
  });
});
