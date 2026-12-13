import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { SHOP_STAND_IN_COOKIE, SHOP_STAND_IN_SESSION_COOKIE, type ShopStandInChoice } from "../../lib/shop/shop-stand-in";
import { stopBrowserInstallOffers } from "./install";

/**
 * Plays a Community Board Shop state (Phase 21): sets the Shop stand-in's cookie, which the dev server's Shop reads honour
 * (`lib/shop-server.ts`; only because `playwright.config.ts` turns the stand-in on, never in a production build). With no
 * call, the Shop holds the twenty stand-in boards and the reader is signed out.
 *
 * Since 21-03 it also starts a fresh stand-in session (`shaper-shop-stand-in-session`), so the stars this test gives, the
 * reports it sends and the boards it hides are its own — no other test, and no other run against the same server, sees
 * them.
 *
 * Call it before the first `goto`.
 */
export async function shopStandIn(page: Page, choice: ShopStandInChoice): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([
    { name: SHOP_STAND_IN_COOKIE, value: choice, url: baseURL },
    { name: SHOP_STAND_IN_SESSION_COOKIE, value: randomUUID(), url: baseURL },
  ]);
}

/** The open preview's rating line: the five drawn stars, the figures and the muted word after them. */
export function ratingLine(page: Page): Locator {
  return page.locator("[data-shop-preview] [data-shop-rating-line]");
}

/** Presses the `n`th of the open preview's five stars, and waits for it to read as checked (the optimistic check). */
export async function rateInPreview(page: Page, n: number): Promise<void> {
  const star = page.locator(`[data-shop-preview] [data-shop-stars] [data-shop-star="${n}"]`);
  await star.click();
  await expect(star).toHaveAttribute("aria-checked", "true");
}

/**
 * Keeps the sign-in banner and the Hide Toolbar tip out of the way, as the board-file tests do — and any install offer the
 * test browser makes by itself (quick 261212-w3q): the display-name dialog's "two buttons" case would otherwise count an
 * Install key a real browser offer happened to bring.
 */
export async function quietShopPage(page: Page): Promise<void> {
  await stopBrowserInstallOffers(page);
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
}

/** Every Shop card on the page. */
export function shopCards(page: Page): Locator {
  return page.locator("[data-shop-card]");
}

/** The Shop card for this board, by its full name (the card's tooltip). */
export function shopCard(page: Page, name: string): Locator {
  return page.locator(`[data-shop-card][title="${name.replace(/"/g, '\\"')}"]`);
}

/**
 * Presses a board's card and returns the preview it opens. The card arrives as server-rendered HTML a moment before React
 * owns it, and a press in that gap opens nothing — so the press waits until React owns the card (a `__reactFiber` key, the
 * way `openSettingsMenu` waits) and is tried again until the preview shows, never tapping an open preview shut.
 */
export async function openShopCard(page: Page, name: string): Promise<Locator> {
  const card = shopCard(page, name);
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

/** Every card's box on the screen, in page order. */
export async function shopCardBoxes(page: Page): Promise<{ x: number; y: number; width: number; height: number }[]> {
  return shopCards(page).evaluateAll((cards) =>
    cards.map((card) => {
      const box = card.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    }),
  );
}
