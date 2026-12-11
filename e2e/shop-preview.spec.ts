import { expect, test } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { openShopCard, quietShopPage, shopCards, shopStandIn } from "./helpers/shop";

/**
 * The Community Board Shop's preview (Phase 21, 21-01): the header's words, the drawn stars, the one sentence and the three
 * drawings in order — TOP VIEW at once, SIDE VIEW · 2× HEIGHT and BOTTOM when the full board lands — the failed load, and
 * Sign in to rate. Every board is the dev-only Shop stand-in's.
 */

const SHORTBOARD = `Shortboard 6'0"`;
const LONGBOARD = `Longboard 12'0"`;

test.describe("the Community Board Shop's preview", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "the iPhone and the computer carry the preview's proof");
    test.setTimeout(90_000);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  for (const name of [SHORTBOARD, LONGBOARD]) {
    test(`v1. ${name}: the header, the stars, the sentence and three drawings in order, each with its board drawn`, async ({ page }) => {
      await page.goto("/");
      await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
      const preview = await openShopCard(page, name);
      await expect(preview.locator("[data-shop-preview-name]")).toHaveText(name);
      await expect(preview.locator("[data-shop-preview-dims]")).not.toBeEmpty();
      await expect(preview).toContainText(SHOP_COPY.preview.sentence);

      // The stars are drawn but not pressable yet; a signed-out reader is offered Sign in to rate.
      const stars = preview.locator('[data-shop-stars] [role="radio"]');
      await expect(stars).toHaveCount(5);
      for (const star of await stars.all()) await expect(star).toHaveAttribute("aria-disabled", "true");
      await expect(preview.locator("[data-shop-sign-in-to-rate]")).toHaveText(SHOP_COPY.rating.signIn);

      // The full board lands: Open as a Copy wakes, and the three captions stand in order over their drawings.
      await expect(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled({ timeout: 30_000 });
      const captions = await preview.locator("[data-shop-caption]").allTextContents();
      expect(captions).toHaveLength(3);
      expect(captions[0]).toBe(THREE_D_COPY.previewTopView);
      expect(captions[1]).toBe(SHOP_COPY.preview.sideView);
      expect(captions[2]).toBe(SHOP_COPY.preview.bottom("All flat"));
      for (const which of ["top", "side", "bottom"]) {
        const drawing = preview.locator(`[data-shop-drawing="${which}"]`);
        await expect(drawing.locator("path").first()).toHaveAttribute("d", /\S/);
        expect((await drawing.boundingBox())?.height ?? 0).toBeGreaterThan(20);
      }
      // The fins stand on the top view once the board lands.
      expect(await preview.locator("[data-shop-fins] line").count()).toBeGreaterThan(0);
    });
  }

  test("v2. a cut bottom names its cuts and channels; a copy's preview says what it started from and who shaped it", async ({ page }) => {
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    let preview = await openShopCard(page, "Channel Bottom Thruster");
    await expect(preview.locator('[data-shop-caption="bottom"]')).toHaveText(SHOP_COPY.preview.bottom("2 cuts · 6 channels"), { timeout: 30_000 });
    await page.keyboard.press("Escape");
    await expect(preview).toBeHidden();

    preview = await openShopCard(page, "Keel Twin");
    await expect(preview.locator("[data-shop-preview-started-from]")).toHaveText(SHOP_COPY.preview.startedFrom("Fish"));
    await page.keyboard.press("Escape");
    await expect(preview).toBeHidden();

    preview = await openShopCard(page, SHORTBOARD);
    await expect(preview.locator("[data-shop-preview-shaped-by]")).toHaveText(SHOP_COPY.preview.shapedBy("Salt Line"));
  });

  test("v3. a board that will not load collapses its two drawings, says so, and keeps Open as a Copy asleep", async ({ page }) => {
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const preview = await openShopCard(page, `Twin Fish 5'8"`);
    await expect(preview.locator("[data-shop-preview-status]")).toHaveText(SHOP_COPY.preview.loadFailed, { timeout: 30_000 });
    await expect(preview.locator('[data-shop-drawing="side"]')).toHaveCount(0);
    await expect(preview.locator('[data-shop-drawing="bottom"]')).toHaveCount(0);
    await expect(preview.locator('[data-shop-drawing="top"] path').first()).toHaveAttribute("d", /\S/);
    await expect(preview.locator("[data-shop-preview-open-copy]")).toBeDisabled();
  });

  test("v4. Sign in to rate opens the sign-in popup over the preview, in its own words", async ({ page }) => {
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const preview = await openShopCard(page, "Fish");
    await preview.locator("[data-shop-sign-in-to-rate]").click();
    await expect(page.getByRole("dialog", { name: SHOP_COPY.rating.signInTitle })).toBeVisible();
  });

  test("v5. signed in, the reader's own board says so and offers no sign-in", async ({ page }) => {
    await shopStandIn(page, "free");
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const preview = await openShopCard(page, "My Daily Driver");
    await expect(preview.locator("[data-shop-rating-line]")).toContainText(SHOP_COPY.rating.own);
    await expect(preview.locator("[data-shop-sign-in-to-rate]")).toHaveCount(0);
  });
});
