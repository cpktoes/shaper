import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { STAND_IN_LONG_NAME } from "../lib/models/rack-stand-in";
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

/**
 * Pictures for the founder's look (install-hint.spec.ts's shape): nothing unless `LOOK_SHOTS` names a folder; then, after
 * two animation frames, the window as `${name}-${project}.png` and, given the rating row, that row alone as
 * `${name}-row-${project}.png`.
 */
async function look(page: Page, name: string, row?: Locator): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const project = test.info().project.name;
  await page.screenshot({ path: join(folder, `${name}-${project}.png`), animations: "disabled" });
  if (row) await row.screenshot({ path: join(folder, `${name}-row-${project}.png`), animations: "disabled" });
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

  test("r3. a removal that can't reach the server puts the rating back and says so; pressed again once the connection is back, it goes", async ({ page }) => {
    await shopStandIn(page, "pro");
    await openShelf(page);
    const preview = await openShopCard(page, "Fish");
    await rateInPreview(page, 4);
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.yours(4));
    await settled(figures(page)).toHaveText(figuresAfter("Fish", 4));

    // Every Server Action's POST is lost on the way, as a dropped connection would lose it (board-lock.spec.ts's shape).
    const loseActions = async (route: Parameters<Parameters<Page["route"]>[1]>[0]) => {
      const request = route.request();
      if (request.method() === "POST" && (await request.allHeaders())["next-action"] !== undefined) {
        await route.abort("connectionfailed");
        return;
      }
      await route.fallback();
    };
    await page.route("**/*", loseActions);
    await removeButton(page).click();
    await settled(previewStatus(preview)).toHaveText(SHOP_COPY.rating.removeFailed);
    await settled(preview.locator('[data-shop-stars] [role="radio"][aria-checked="true"]')).toHaveAttribute("data-shop-star", "4");
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.yours(4));
    await settled(removeButton(page)).toHaveText(SHOP_COPY.rating.remove);

    await page.unroute("**/*", loseActions);
    await removeButton(page).click();
    await expectUnrated(page, preview, "Fish");
    await settled(previewStatus(preview)).toBeEmpty();
  });

  test("r4. nobody sees Remove rating signed out, on their own board, or before they have rated", async ({ page }) => {
    // Signed out: the stars are drawn, Sign in to rate is offered, and there is nothing to remove.
    await openShelf(page);
    const signedOut = await openShopCard(page, "Fish");
    await settled(signedOut.locator("[data-shop-sign-in-to-rate]")).toHaveCount(1);
    await settled(removeButton(page)).toHaveCount(0);

    await shopStandIn(page, "pro");
    await openShelf(page);
    const own = await openShopCard(page, "My Daily Driver");
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.own);
    await settled(removeButton(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await settled(own).toBeHidden();

    await openShopCard(page, "Fish");
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.rate);
    await settled(removeButton(page)).toHaveCount(0);
  });

  test("r5. on the board rated 1,234 times the line stays one line with the button on it, and the button is sized for the pointer", async ({ page }, testInfo) => {
    await shopStandIn(page, "pro");
    await openShelf(page);
    await openShopCard(page, STAND_IN_LONG_NAME);
    await rateInPreview(page, 4);
    await settled(figures(page)).toHaveText(figuresAfter(STAND_IN_LONG_NAME, 4));
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.yours(4));
    await settled(removeButton(page)).toHaveText(SHOP_COPY.rating.remove);

    const facts = await page.locator("[data-shop-preview] [data-shop-rating-row]").evaluate((row) => {
      const pick = (selector: string) => row.querySelector<HTMLElement>(selector)!;
      const lines = (el: HTMLElement) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getClientRects().length;
      };
      const box = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, centre: (r.top + r.bottom) / 2, height: r.height };
      };
      const figures = pick("[data-shop-rating-figures]");
      const suffix = pick("[data-shop-rating-suffix]");
      const button = pick("[data-shop-rating-remove]");
      return {
        lines: { figures: lines(figures), suffix: lines(suffix), button: lines(button) },
        figures: box(figures),
        suffix: box(suffix),
        button: box(button),
        line: box(pick("[data-shop-rating-line]")),
        pill: box(pick("[data-shop-rate-pill]")),
        row: box(row as HTMLElement),
        windowWidth: window.innerWidth,
      };
    });
    expect(facts.lines).toEqual({ figures: 1, suffix: 1, button: 1 });
    expect(Math.abs(facts.figures.centre - facts.suffix.centre)).toBeLessThanOrEqual(2);
    expect(Math.abs(facts.button.centre - facts.suffix.centre)).toBeLessThanOrEqual(2);
    expect(facts.button.right).toBeLessThanOrEqual(facts.row.right + 0.5);
    expect(facts.button.right).toBeLessThanOrEqual(facts.windowWidth);
    if (testInfo.project.name === "desktop") {
      // Beside the pill on a computer: the line's centre inside the pill's height, its left past the pill's right.
      expect(facts.line.centre).toBeGreaterThan(facts.pill.top);
      expect(facts.line.centre).toBeLessThan(facts.pill.bottom);
      expect(facts.line.left).toBeGreaterThan(facts.pill.right);
      expect(facts.button.height).toBeLessThan(30);
    } else {
      expect(facts.button.height).toBeGreaterThanOrEqual(44);
    }

    const row = page.locator("[data-shop-preview] [data-shop-rating-row]");
    // The 3D is drawn once the full board has arrived; the pictures wait for it, so the founder sees the whole preview.
    await settled(page.locator("[data-shop-preview] [data-shop-wire-solid]")).toHaveAttribute("d", /^M-?\d/);
    await look(page, "rated", row);
    await removeButton(page).click();
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.rate);
    await settled(figures(page)).toHaveText(ownFigures(STAND_IN_LONG_NAME));
    await settled(removeButton(page)).toHaveCount(0);
    await look(page, "removed", row);
  });

  test("r6. the keyboard reaches Remove rating after the stars, and once it is pressed focus lands back on the stars", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a keyboard is the computer's");
    await shopStandIn(page, "pro");
    await openShelf(page);
    const preview = await openShopCard(page, "Fish");
    await rateInPreview(page, 4);
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.yours(4));
    await settled(removeButton(page)).toHaveCount(1);

    await preview.locator('[data-shop-stars] [data-shop-star="4"]').focus();
    await page.keyboard.press("Tab");
    await settled(removeButton(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expectUnrated(page, preview, "Fish");
    const onTheStars = await page.evaluate(() => document.activeElement?.closest("[data-shop-stars]") !== null);
    expect(onTheStars).toBe(true);
  });
});
