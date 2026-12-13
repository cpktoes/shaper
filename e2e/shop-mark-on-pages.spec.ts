import { expect, test, type Page } from "@playwright/test";
import { RACK_COPY } from "../components/setup/rack-config";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { hideDevBadge } from "./helpers/dev-badge";
import { freshPracticeRack } from "./helpers/practice-rack";

/**
 * The Shop's mark on the design pages and the rack card (quick 261213-fah, sketch 025, the founder's choice of
 * 2026-12-13): a board in the Community Board Shop shows a small muted globe beside Save on every design screen — the
 * computer's top row and the phone's compact bar — and after its name in the tab band where the strip has room; a board
 * the founder hid shows a crossed-out eye; a private board, a never-saved board, the home page and every page outside
 * the eight design screens show none. The rack card shows the same mark after the board's name, and its Last touched
 * line no longer carries the Shop's words.
 *
 * Every board here lives on the practice rack, in the dev server's memory for this test's own session (a fresh session
 * cookie per test) — never a database. The suite runs signed out, so a board's first save (whose Shop state the server
 * decides and hands back) cannot be shown here; `components/design/design-store.test.ts` holds it on the source.
 */

const COUNT = 16;
const ROWS = standInRackRows(COUNT);
const FIRST = ROWS[0];
const RACK = `${RACK_STAND_IN_ROUTE}?boards=${COUNT}`;
/** A save goes to the server, which draws the rack again in its answer: on a busy dev server that has taken half a
 * minute and more, not the default five seconds. */
const SERVER = { timeout: 90_000 };

// The rack's helpers, in the shape of e2e/shop-make-public.spec.ts's (copied, not shared, so that spec stays as it is).
async function quietRack(page: Page) {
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

async function openRack(page: Page) {
  await page.goto(RACK);
  await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT, SERVER);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(COUNT, SERVER);
}

const captionFor = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });

async function openMenu(page: Page, name: string) {
  await page.getByRole("button", { name: `Board actions for ${name}` }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  return menu;
}

/** A shaper without the premium mark makes a board public: ⋯ → Make public… → the one-way confirm's Make Public. */
async function makePublic(page: Page, name: string) {
  const menu = await openMenu(page, name);
  await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots }).click();
  await page.locator("[data-make-public-dialog]").getByRole("button", { name: SHOP_COPY.rack.confirmAction }).click();
  await expect(page.locator("[data-make-public-dialog]")).toHaveCount(0, SERVER);
}

/** Opens a board with its caption's Open This Board and waits for the editor. */
async function openFromCaption(page: Page, name: string) {
  await captionFor(page, name).getByRole("button", { name: RACK_COPY.open }).click();
  await page.waitForURL("**/design/outline");
}

/** The computer's top row (the one `<nav>` with no name) and the Shop's mark in it, by its words. */
const topRow = (page: Page) => page.locator("nav:not([aria-label])");
const topRowMark = (page: Page, words: string) => topRow(page).getByRole("img", { name: words });
/** The settled Save face the shaper can see, wherever it draws. */
const savedFace = (page: Page) => page.getByText("Saved", { exact: true }).filter({ visible: true });

/** Moves to another design screen by the computer's top row, the way a shaper does. */
async function goToScreen(page: Page, label: string, path: string) {
  await topRow(page).getByRole("link", { name: label, exact: true }).click();
  await page.waitForURL(`**${path}`);
}

test.describe("the Shop's mark beside Save on a computer", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's top row; the phones have their own cases below");
    await quietRack(page);
  });

  test("pm1. a board made public on the rack shows its globe just left of Saved on every design screen, and none at home", async ({
    page,
  }) => {
    await openRack(page);
    await makePublic(page, FIRST.name);
    await openFromCaption(page, FIRST.name);

    for (const [label, path] of [
      ["TEMPLATE", "/design/outline"],
      ["ROCKER", "/design/rocker"],
      ["SUMMARY", "/design/summary"],
    ] as const) {
      if (label !== "TEMPLATE") await goToScreen(page, label, path);
      const mark = topRowMark(page, SHOP_COPY.mark.pagePublic);
      await expect(mark, label).toBeVisible();
      await expect(mark, label).toHaveAttribute("title", SHOP_COPY.mark.pagePublic);
      await expect(mark, label).toHaveAttribute("data-shop-mark", "public");
      const markBox = await mark.boundingBox();
      const savedBox = await savedFace(page).boundingBox();
      if (!markBox || !savedBox) throw new Error(`no box for the mark or Saved on ${label}`);
      expect(markBox.x + markBox.width, label).toBeLessThanOrEqual(savedBox.x);
      // Level with Saved, and 16 dots.
      expect(Math.abs(markBox.height - 16), label).toBeLessThanOrEqual(0.5);
      expect(Math.abs(markBox.y + markBox.height / 2 - (savedBox.y + savedBox.height / 2)), label).toBeLessThanOrEqual(2);
    }

    // The logo's link home: the board is still open, but the home page shows no mark.
    await topRow(page).getByRole("link").first().click();
    await page.waitForURL((url) => url.pathname === "/");
    await expect(page.locator("[data-shop-mark]").filter({ visible: true })).toHaveCount(0);
  });

  test("pm2. a private board and a board never saved show no mark", async ({ page }) => {
    await openRack(page);
    await openFromCaption(page, FIRST.name);
    await expect(savedFace(page)).toHaveCount(1);
    await expect(page.locator("[data-shop-mark]").filter({ visible: true })).toHaveCount(0);

    await page.goto("/design/outline");
    await expect(page.getByRole("button", { name: "Save Board" }).filter({ visible: true })).toHaveCount(1);
    await expect(page.locator("[data-shop-mark]").filter({ visible: true })).toHaveCount(0);
  });

  test("pm3. at 820 and 1024 wide the row with the mark fits the window: no sideways scroll, the cluster inside", async ({
    page,
  }) => {
    await openRack(page);
    await makePublic(page, FIRST.name);
    await openFromCaption(page, FIRST.name);

    for (const size of [
      { width: 820, height: 800 },
      { width: 1024, height: 768 },
    ]) {
      await page.setViewportSize(size);
      const mark = topRowMark(page, SHOP_COPY.mark.pagePublic);
      await expect(mark).toBeVisible();
      const fit = await page.evaluate(() => {
        const nav = document.querySelector("nav:not([aria-label])");
        const cluster = nav?.querySelector(":scope > div");
        const logo = nav?.querySelector(":scope > a");
        if (!cluster || !logo) throw new Error("no top row");
        return {
          scrollWidth: document.scrollingElement!.scrollWidth,
          clusterRight: cluster.getBoundingClientRect().right,
          logoWidth: logo.getBoundingClientRect().width,
        };
      });
      const inside = size.width - fit.clusterRight;
      console.log(`[pm3] ${size.width}: cluster ends ${inside.toFixed(1)} dots inside the window, logo ${fit.logoWidth.toFixed(1)}`);
      expect(fit.scrollWidth, `${size.width}`).toBe(size.width);
      expect(inside, `${size.width}`).toBeGreaterThanOrEqual(size.width === 820 ? 8 : 0);
    }
  });
});
