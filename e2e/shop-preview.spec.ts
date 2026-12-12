import { expect, test } from "@playwright/test";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { openShopCard, quietShopPage, shopCards, shopStandIn } from "./helpers/shop";

/**
 * The Community Board Shop's preview (Phase 21, 21-01; sketch 024, round sixteen): the header's words, the drawn stars, the
 * one sentence and the three drawings in order once the full board lands — the 3D the shaper spins, the bottom with the fins'
 * footprints and the rocker with no fins — stacked and lying on a phone, and on a computer one row with the 3D in a faint
 * window on the left and the two standing nose up on the right (round eighteen), fitted to the screen; the failed load, and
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
    test(`v1. ${name}: the header, Rate This Board, the sentence and three drawings in order, fitted to the screen`, async ({ page }, testInfo) => {
      await page.goto("/");
      await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
      const preview = await openShopCard(page, name);
      await expect(preview.locator("[data-shop-preview-name]")).toHaveText(name);
      // The order form's seven dimensions, each caption over its value with its own unit (round nineteen): one row on a
      // computer, two on an iPhone.
      const dims = preview.locator("[data-shop-preview-dim]");
      await expect(dims).toHaveCount(7);
      await expect(dims.first()).toContainText(/Length/i);
      await expect(dims.last()).toContainText(/ L$/);
      const dimRows = new Set((await dims.evaluateAll((cells) => cells.map((c) => Math.round(c.getBoundingClientRect().top)))));
      expect(dimRows.size).toBe(testInfo.project.name === "desktop" ? 1 : 2);
      await expect(preview).toContainText(SHOP_COPY.preview.sentence);

      // Rate This Board stands over the stars; the stars are drawn but not pressable yet; a signed-out reader is offered
      // Sign in to rate. The board's present rating reads as five stars with the figure and the count.
      await expect(preview.locator("[data-shop-rate-label]")).toHaveText(SHOP_COPY.rating.callToAction);
      await expect(preview.locator("[data-shop-rating-line] [data-shop-five-stars] svg")).toHaveCount(5);
      const stars = preview.locator('[data-shop-stars] [role="radio"]');
      await expect(stars).toHaveCount(5);
      for (const star of await stars.all()) await expect(star).toHaveAttribute("aria-disabled", "true");
      await expect(preview.locator("[data-shop-sign-in-to-rate]")).toHaveText(SHOP_COPY.rating.signIn);

      // The full board lands: Open as a Copy wakes, and the three captions stand in order over their drawings — the 3D, the
      // bottom, and the rocker under it (sketch 024, round sixteen).
      await expect(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled({ timeout: 30_000 });
      const wire = preview.locator('[data-shop-drawing="wire"]');
      await expect(wire.locator("[data-shop-wire-outline]")).toHaveAttribute("d", /\S/, { timeout: 30_000 });
      const captions = await preview.locator("[data-shop-caption]").allTextContents();
      expect(captions).toEqual([SHOP_COPY.preview.wire, SHOP_COPY.preview.bottom("All flat"), SHOP_COPY.preview.rocker]);
      const boxes = [];
      for (const which of ["wire", "bottom", "rocker"]) {
        const drawing = preview.locator(`[data-shop-drawing="${which}"]`);
        await expect(drawing.locator("path").first()).toHaveAttribute("d", /\S/);
        const box = (await drawing.boundingBox())!;
        expect(box.height).toBeGreaterThan(20);
        boxes.push(box);
      }
      const [wireBox, bottomBox, rockerBox] = boxes;
      if (testInfo.project.name === "desktop") {
        // A computer: one row — the 3D's window on the left, then the bottom and the rocker standing nose up at one height.
        expect(wireBox.x + wireBox.width).toBeLessThan(bottomBox.x);
        expect(bottomBox.x + bottomBox.width).toBeLessThan(rockerBox.x);
        for (const standing of [bottomBox, rockerBox]) expect(standing.height).toBeGreaterThan(2 * standing.width);
        expect(Math.abs(bottomBox.height - rockerBox.height)).toBeLessThanOrEqual(1);
        await expect(preview.locator('[data-shop-drawing="bottom"] > g[transform="rotate(90)"]')).toHaveCount(1);
        await expect(preview.locator('[data-shop-drawing="rocker"] > g[transform="rotate(90)"]')).toHaveCount(1);
        const window = preview.locator('[data-shop-drawing-box="wire"]');
        expect(await window.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("1px");
        expect(await window.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("10px");
      } else {
        // A phone: stacked and lying, the 3D first.
        expect(wireBox.y).toBeLessThan(bottomBox.y);
        expect(bottomBox.y).toBeLessThan(rockerBox.y);
        for (const lying of [bottomBox, rockerBox]) expect(lying.width).toBeGreaterThan(lying.height);
        await expect(preview.locator('[data-shop-drawing] > g[transform="rotate(90)"]')).toHaveCount(0);
      }
      // The fins stand on the 3D and on the bottom; the rocker has none (the founder, round sixteen).
      expect(await wire.locator("[data-shop-wire-fins] path").count()).toBeGreaterThan(0);
      expect(await preview.locator("[data-bottom-fins] line").count()).toBeGreaterThan(0);
      await expect(preview.locator('[data-shop-drawing="rocker"] [data-shop-rocker-fins]')).toHaveCount(0);

      // A drag across the 3D spins it.
      const opening = await wire.getAttribute("data-shop-wire-view");
      const box = (await wire.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 6 });
      await page.mouse.up();
      await expect.poll(() => wire.getAttribute("data-shop-wire-view")).not.toBe(opening);

      // The preview fits the screen (a 1280 × 800 computer without scrolling; a 390 × 664 iPhone with Safari's bar by at most
      // a few dots, the 3D's least height).
      const body = preview.locator("[data-shop-preview-body]");
      const most = testInfo.project.name === "iphone" ? 24 : 1;
      await expect.poll(async () => body.evaluate((el) => el.scrollHeight - el.clientHeight), { timeout: 10_000 }).toBeLessThanOrEqual(most);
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

  test("v3. a board that will not load draws nothing, says so, and keeps Open as a Copy asleep", async ({ page }) => {
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const preview = await openShopCard(page, `Twin Fish 5'8"`);
    await expect(preview.locator("[data-shop-preview-status]")).toHaveText(SHOP_COPY.preview.loadFailed, { timeout: 30_000 });
    await expect(preview.locator('[data-shop-drawing="rocker"]')).toHaveCount(0);
    await expect(preview.locator('[data-shop-drawing="bottom"]')).toHaveCount(0);
    await expect(preview.locator('[data-shop-drawing="wire"]')).toHaveCount(0);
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
