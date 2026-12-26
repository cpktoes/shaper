import { writeFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { BOARD_FILE_COPY } from "../components/setup/board-file-copy";
import { brdFile } from "../lib/export/brd";
import { phase16Boards } from "../lib/geometry/__fixtures__/phase16-boards";
import { buildBoardSurface } from "../lib/geometry/board-surface";
import { deriveEffectiveRails, designCrossSectionInput, designSideProfile, LIVE_DESIGN_RULES } from "../lib/geometry/design";
import { buildOutline } from "../lib/geometry/outline";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { THEME_STORAGE_KEY, THEMES } from "../lib/theme";
import { hideDevBadge } from "./helpers/dev-badge";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { asShaper } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { openShopCard, quietShopPage, shopCards } from "./helpers/shop";

/**
 * The two main buttons that must be the accent colour in every theme (Phase 27, D-22): Open as a Board on the .brd
 * preview, open or padlocked, and Open as a Copy on the Community Board Shop's preview. Each drew grey in Slate and
 * nearly black on dark green in Phosphor, because the shared button's outline look has a dark-theme fill of its own
 * that paints over the accent.
 *
 * Every theme is worn the way a shaper wears it, from the stored preference, and each button's fill and letters are
 * compared with the theme's own accent and on-accent colours as the browser paints them.
 *
 * With `ACCENT_PICTURES_DIR` naming a folder, each case also leaves a picture of the window there, and a small file of
 * the button's box and colours, so two runs can be set side by side. With nothing named, neither is written.
 */

/** The preview takes about ten seconds to open on the emulated iPhone on a development server (`brd-fit-preview.spec.ts`). */
const PREVIEW_OPENS_WITHIN_MS = 60_000;
const PICTURES = process.env.ACCENT_PICTURES_DIR;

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

/** Picks the Shortboard .brd through Open a board file…, the way a shaper does, and waits for its preview. */
async function openFilePreview(page: Page): Promise<Locator> {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await freshPracticeRack(page);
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
 * Takes the picture and the measurements first, so a run that fails still leaves them, then holds the button to the
 * theme's accent and on-accent colours.
 */
async function expectAccent(page: Page, button: Locator, theme: string, label: string) {
  await expect(page.locator("html")).toHaveClass(new RegExp(`\\btheme-${theme}\\b`));
  await expect(button).toBeVisible();
  await expect(button).toBeEnabled({ timeout: 30_000 });
  // Away from every button, so no hover colour is read; then let the window's opening move finish.
  await page.mouse.move(0, 0);
  await page.evaluate(async () => {
    const moving = document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity);
    await Promise.all(moving.map((animation) => animation.finished.catch(() => undefined)));
  });
  if (PICTURES) {
    const project = test.info().project.name;
    const box = (await button.boundingBox())!;
    const colours = await button.evaluate((el) => {
      const style = getComputedStyle(el);
      return { fill: style.backgroundColor, letters: style.color, border: style.borderTopColor, borderWidth: style.borderTopWidth };
    });
    writeFileSync(`${PICTURES}/${project}-${label}-${theme}.json`, JSON.stringify({ box, ...colours }));
    await page.screenshot({ path: `${PICTURES}/${project}-${label}-${theme}.png` });
  }
  await expect(button, `${theme}: the fill is the accent`).toHaveCSS("background-color", await paintedAs(page, "--surf-accent"));
  await expect(button, `${theme}: the letters are the on-accent colour`).toHaveCSS("color", await paintedAs(page, "--surf-on-accent"));
}

test.describe("the main button keeps the accent colour in every theme (plan 27-11)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "the iPhone and the computer carry this proof");
    test.setTimeout(240_000);
    await hideDevBadge(page);
  });

  for (const { id: theme } of THEMES) {
    test.describe(theme, () => {
      test.beforeEach(async ({ page }) => {
        await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
      });

      test(`a1. ${theme}: Open as a Board, open (the switch off, as the live site)`, async ({ page }) => {
        const preview = await openFilePreview(page);
        await expect(preview.locator("[data-padlock]")).toHaveCount(0);
        await expectAccent(page, preview.locator("[data-brd-fit-open]"), theme, "board-open");
      });

      test(`a2. ${theme}: Open as a Board, padlocked`, async ({ page }) => {
        await asShaper(page, "free");
        const preview = await openFilePreview(page);
        const open = preview.locator("[data-brd-fit-open]");
        await expect(open.locator("[data-padlock]")).toHaveCount(1);
        await expectAccent(page, open, theme, "board-locked");
      });

      test(`a3. ${theme}: Open as a Copy on the Shop's preview`, async ({ page }) => {
        await quietShopPage(page);
        await forgetOpenBoardOnEveryLoad(page);
        await page.goto("/");
        await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
        const preview = await openShopCard(page, `Shortboard 6'0"`);
        await expectAccent(page, preview.locator("[data-shop-preview-open-copy]"), theme, "shop-copy");
      });
    });
  }
});
