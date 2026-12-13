import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { BOARD_LOCK_COPY } from "../components/design/board-lock-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { parseSnapshot } from "../lib/models/design-snapshot";
import { OPEN_BOARD_STORAGE_KEY, openBoardCopyJson } from "../lib/models/open-board";
import {
  RACK_STAND_IN_COPY_ID,
  RACK_STAND_IN_HIDDEN_ID,
  RACK_STAND_IN_ROUTE,
  standInRackRows,
} from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { freshPracticeRack } from "./helpers/practice-rack";
import { goToScreen as goToScreenAnyBar } from "./helpers/screens";
import { shopStandIn } from "./helpers/shop";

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
const SECOND = ROWS[1];
const HIDDEN = ROWS.find((row) => row.id === RACK_STAND_IN_HIDDEN_ID)!;
const COPY = ROWS.find((row) => row.id === RACK_STAND_IN_COPY_ID)!;
const RACK = `${RACK_STAND_IN_ROUTE}?boards=${COUNT}`;
/** A save goes to the server, which draws the rack again in its answer: on a busy dev server that has taken half a
 * minute and more, not the default five seconds. */
const SERVER = { timeout: 90_000 };

/**
 * A picture for the orchestrator's and the founder's look (the shape of `look` in e2e/shop-unhide.spec.ts): nothing
 * unless `LOOK_SHOTS` names a folder, and then the window as it stands, saved there as `${name}-${project}.png`.
 */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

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

/** Locks a board from its ⋯ menu's lock row (e2e/board-lock.spec.ts's own steps) and waits for the padlock. */
async function lockBoard(page: Page, name: string) {
  const menu = await openMenu(page, name);
  await menu.getByRole("menuitemcheckbox", { name: BOARD_LOCK_COPY.lockBoard }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(captionFor(page, name).getByRole("img", { name: BOARD_LOCK_COPY.padlock })).toBeVisible(SERVER);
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

/** Whichever top bar is drawn: the computer's row, or the phone's compact bar. */
const visibleBar = (page: Page) =>
  page.locator("nav[data-print-hide]:not([aria-label]), header[data-print-hide]").filter({ visible: true });

/** Turns a board so its caption shows: a finger's rack brings a focused board to the middle; a mouse rests on it. On the
 * computer the pointer is taken off the rack and brought back until the board turns: the server's answer to a Make public
 * draws the rack again, and a pointer already resting where the redrawn board stands never tells it so. */
async function turnBoard(page: Page, projectName: string, key: string) {
  const button = page.locator(`[data-rack-board="${key}"]`);
  const art = page.locator(`[data-rack-art="${key}"]`);
  if (projectName === "desktop") {
    // A dialog that just closed hands focus back to its ⋯ button: let go of it, so the pointer alone picks the board.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expect(async () => {
      await page.mouse.move(2, 2);
      await button.scrollIntoViewIfNeeded();
      const box = await button.boundingBox();
      if (!box) throw new Error(`no box for board ${key}`);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
      await expect(art).toHaveAttribute("data-turn", "90", { timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    return;
  }
  await button.focus();
  await expect(art).toHaveAttribute("data-turn", "90");
}

/** Back from a design screen to the practice rack: a client-side move, so the open board stays open. */
async function backToRack(page: Page) {
  await page.goBack();
  await page.waitForURL((url) => url.pathname === RACK_STAND_IN_ROUTE);
  await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT, SERVER);
}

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

test.describe("the mark follows the rack while the board is open", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the rack's Shop rows on a computer; the keep is proven on the iPhone below");
    await quietRack(page);
  });

  test("pm4. Make public on the board that is open: the globe is there on TEMPLATE without opening it again", async ({
    page,
  }) => {
    await openRack(page);
    await openFromCaption(page, FIRST.name);
    await expect(savedFace(page)).toHaveCount(1);
    await expect(page.locator("[data-shop-mark]").filter({ visible: true })).toHaveCount(0);

    await backToRack(page);
    await makePublic(page, FIRST.name);
    await goToScreen(page, "TEMPLATE", "/design/outline");
    await expect(topRowMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible();
  });

  test("pm5. a premium shaper's tick on the open board brings the globe, and the tick again takes it away", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    await openRack(page);
    await openFromCaption(page, FIRST.name);
    await expect(page.locator("[data-shop-mark]").filter({ visible: true })).toHaveCount(0);

    await backToRack(page);
    let menu = await openMenu(page, FIRST.name);
    await menu.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.makePublic }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    // The server's yes reaches the rack's tick first; the open board follows it.
    menu = await openMenu(page, FIRST.name);
    await expect(menu.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.inShop })).toHaveAttribute("aria-checked", "true", SERVER);
    await page.keyboard.press("Escape");
    await goToScreen(page, "TEMPLATE", "/design/outline");
    await expect(topRowMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible(SERVER);

    await backToRack(page);
    menu = await openMenu(page, FIRST.name);
    await menu.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.inShop }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    menu = await openMenu(page, FIRST.name);
    await expect(menu.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.makePublic })).toHaveAttribute(
      "aria-checked",
      "false",
      SERVER,
    );
    await page.keyboard.press("Escape");
    await goToScreen(page, "TEMPLATE", "/design/outline");
    await expect(savedFace(page)).toHaveCount(1);
    await expect(page.locator("[data-shop-mark]").filter({ visible: true })).toHaveCount(0, SERVER);
  });

  test("pm6. as the founder, a board he hid shows the crossed eye; Unhide on the rack turns it to the globe", async ({
    page,
  }, testInfo) => {
    await brandStandIn(page, "wide");
    await shopStandIn(page, "founder");
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await openFromCaption(page, HIDDEN.name);
    const eye = topRowMark(page, SHOP_COPY.mark.pageHidden);
    await expect(eye).toBeVisible();
    await expect(eye).toHaveAttribute("title", SHOP_COPY.mark.pageHidden);
    await expect(eye).toHaveAttribute("data-shop-mark", "hidden");
    await look(page, "template-hidden");

    await backToRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    const menu = await openMenu(page, HIDDEN.name);
    await menu.locator("[data-rack-unhide]").click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(captionFor(page, HIDDEN.name).getByRole("img", { name: SHOP_COPY.mark.public })).toBeVisible(SERVER);
    await goToScreen(page, "TEMPLATE", "/design/outline");
    await expect(topRowMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible(SERVER);
    await expect(topRowMark(page, SHOP_COPY.mark.pageHidden)).toHaveCount(0);
  });
});

test.describe("the mark comes back with the board kept in the browser", () => {
  /** A copy of practice board 1 as this browser keeps it, saved under an owner (no `user_` in it), with or without its
   * Shop state — the shape a copy written before this change has. */
  function keptCopy(shop: "public" | undefined): string {
    const fields = parseSnapshot(FIRST.snapshot);
    const json = openBoardCopyJson(fields, { modelId: FIRST.id, ownerId: "owner-pm7", locked: false, dirty: false, shop });
    if (shop !== undefined) return json;
    const written = JSON.parse(json) as Record<string, unknown>;
    delete written.shop;
    return JSON.stringify(written);
  }

  async function keepInBrowser(page: Page, raw: string) {
    await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [OPEN_BOARD_STORAGE_KEY, raw] as const);
  }

  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "one phone (the iPhone) proves the keep beside the computer");
    await quietRack(page);
  });

  test("pm7. a board kept in the browser as public opens TEMPLATE with the globe in the top bar", async ({
    page,
  }) => {
    await keepInBrowser(page, keptCopy("public"));
    await page.goto("/design/outline");
    const mark = visibleBar(page).getByRole("img", { name: SHOP_COPY.mark.pagePublic });
    await expect(mark).toBeVisible({ timeout: 15_000 });
    await expect(mark).toHaveAttribute("title", SHOP_COPY.mark.pagePublic);
  });

  test("pm7b. the same kept board with no Shop state (written before this change) comes back saved, with no mark", async ({
    page,
  }) => {
    await keepInBrowser(page, keptCopy(undefined));
    await page.goto("/design/outline");
    await expect(visibleBar(page).getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("[data-shop-mark]").filter({ visible: true })).toHaveCount(0);
  });
});

test.describe("the Shop's mark in the tab band on a computer", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's band; the phones' band and bar are below");
    await quietRack(page);
  });

  /** The band's name button that is drawn, and the Shop's mark inside it. */
  const band = (page: Page) => page.locator("[data-board-name-band]").filter({ visible: true });
  const bandMark = (page: Page) => band(page).locator('[data-shop-mark="public"]');

  test("pm8. a public board's band shows the 12-dot globe after its name, and after the padlock on a locked board", async ({
    page,
  }) => {
    await openRack(page);
    await makePublic(page, FIRST.name);
    await openFromCaption(page, FIRST.name);

    const mark = bandMark(page);
    await expect(mark).toBeVisible();
    await expect(mark).toHaveAttribute("title", SHOP_COPY.mark.pagePublic);
    const markBox = await mark.boundingBox();
    const nameBox = await band(page).locator("span").first().boundingBox();
    if (!markBox || !nameBox) throw new Error("no box for the band's name or mark");
    expect(Math.abs(markBox.height - 12)).toBeLessThanOrEqual(0.5);
    expect(markBox.x).toBeGreaterThanOrEqual(nameBox.x + nameBox.width);
    await look(page, "template-public-1280");
    await goToScreen(page, "ROCKER", "/design/rocker");
    await expect(topRowMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible();
    await look(page, "rocker-public-1280");

    await page.setViewportSize({ width: 820, height: 800 });
    await expect(topRowMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible();
    await look(page, "rocker-public-820");
    await goToScreen(page, "TEMPLATE", "/design/outline");
    await expect(topRowMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible();
    await look(page, "template-public-820");
  });

  test("pm8b. on a locked public board the band reads name, padlock, globe, and the top row globe, then Unlock", async ({
    page,
  }) => {
    await openRack(page);
    await lockBoard(page, FIRST.name);
    await makePublic(page, FIRST.name);
    await openFromCaption(page, FIRST.name);

    const padlock = band(page).locator("[data-board-name-padlock]");
    await expect(padlock).toBeVisible();
    await expect(bandMark(page)).toBeVisible();
    const padlockBox = await padlock.boundingBox();
    const markBox = await bandMark(page).boundingBox();
    if (!padlockBox || !markBox) throw new Error("no box for the band's padlock or mark");
    expect(markBox.x).toBeGreaterThanOrEqual(padlockBox.x + padlockBox.width);

    const topMark = topRowMark(page, SHOP_COPY.mark.pagePublic);
    const unlock = page.getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel }).filter({ visible: true });
    await expect(topMark).toBeVisible();
    await expect(unlock).toHaveCount(1);
    const topBox = await topMark.boundingBox();
    const unlockBox = await unlock.boundingBox();
    if (!topBox || !unlockBox) throw new Error("no box for the top row's mark or Unlock");
    expect(topBox.x + topBox.width).toBeLessThanOrEqual(unlockBox.x);
    await look(page, "template-locked-public-1280");

    // The tightest row: a locked public board at 820 still fits the window.
    await page.setViewportSize({ width: 820, height: 800 });
    await expect(topMark).toBeVisible();
    const fit = await page.evaluate(() => {
      const cluster = document.querySelector("nav:not([aria-label]) > div");
      if (!cluster) throw new Error("no top row");
      return { scrollWidth: document.scrollingElement!.scrollWidth, clusterRight: cluster.getBoundingClientRect().right };
    });
    console.log(`[pm8b] 820, locked public: cluster ends ${(820 - fit.clusterRight).toFixed(1)} dots inside the window`);
    expect(fit.scrollWidth).toBe(820);
    expect(820 - fit.clusterRight).toBeGreaterThanOrEqual(0);
    await look(page, "template-locked-public-820");
  });
});

test.describe("the Shop's mark in the phone's bar", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "the phone's compact bar; the computer's row is above");
    await quietRack(page);
  });

  const bar = (page: Page) => page.getByRole("banner");
  const barMark = (page: Page) => bar(page).getByRole("img", { name: SHOP_COPY.mark.pagePublic });
  const logo = (page: Page) => bar(page).getByRole("img", { name: "Shaper Assistant", exact: true });

  /** The logo's right edge to the mark's left edge, with Save's face held at its 80-dot minimum (phone-layout.spec.ts). */
  async function airBeforeMark(page: Page): Promise<{ air: number; logoWidth: number }> {
    return bar(page).evaluate((el, words) => {
      const wordmark = el.querySelector("a");
      const mark = el.querySelector(`[role="img"][aria-label="${words}"]`);
      const save = el.querySelector("[aria-live]") as HTMLElement | null;
      if (!wordmark || !mark) throw new Error("no logo or mark in the bar");
      const original = save?.style.minWidth ?? "";
      if (save) save.style.minWidth = "80px";
      const air = mark.getBoundingClientRect().left - wordmark.getBoundingClientRect().right;
      const logoWidth = wordmark.getBoundingClientRect().width;
      if (save) save.style.minWidth = original;
      return { air, logoWidth };
    }, SHOP_COPY.mark.pagePublic);
  }

  test("pm9. the globe stands between the logo and Saved with 20 dots of air; on ROCKER the band has no name but the bar keeps the mark; sideways too", async ({
    page,
  }, testInfo) => {
    await openRack(page);
    await makePublic(page, FIRST.name);
    await openFromCaption(page, FIRST.name);

    await expect(barMark(page)).toBeVisible();
    await expect(barMark(page)).toHaveAttribute("title", SHOP_COPY.mark.pagePublic);
    const markBox = await barMark(page).boundingBox();
    const savedBox = await bar(page).getByText("Saved", { exact: true }).boundingBox();
    const logoBox = await logo(page).boundingBox();
    if (!markBox || !savedBox || !logoBox) throw new Error("no box in the bar");
    expect(markBox.x).toBeGreaterThanOrEqual(logoBox.x + logoBox.width);
    expect(markBox.x + markBox.width).toBeLessThanOrEqual(savedBox.x);
    const upright = await airBeforeMark(page);
    console.log(`[pm9] ${testInfo.project.name} upright: logo ${upright.logoWidth.toFixed(1)}, air ${upright.air.toFixed(1)}`);
    expect(upright.air).toBeGreaterThanOrEqual(20 - 0.05);
    await look(page, "template-public-phone");

    // To ROCKER by the ☰ sheet's tile, a client-side move, so the board stays open.
    await goToScreenAnyBar(page, "ROCKER");
    await expect(barMark(page)).toBeVisible();
    // The band's mark gives way before the name: on the iPhone's ROCKER the strip has no room for the name at all, on the
    // Pixel's (412 wide) room for the name alone — either way the bar beside Save carries the reminder.
    if (testInfo.project.name === "iphone") {
      await expect(page.locator("[data-board-name-band]").filter({ visible: true })).toHaveCount(0);
    }
    await expect(page.locator("[data-board-name-band] [data-shop-mark]").filter({ visible: true })).toHaveCount(0);
    await expect(page.locator("[data-shop-mark]").filter({ visible: true })).toHaveCount(1);
    await look(page, "rocker-public-phone");

    await page.setViewportSize(testInfo.project.name === "iphone" ? { width: 844, height: 390 } : { width: 863, height: 360 });
    await expect(barMark(page)).toBeVisible();
    const sideways = await airBeforeMark(page);
    console.log(`[pm9] ${testInfo.project.name} sideways: logo ${sideways.logoWidth.toFixed(1)}, air ${sideways.air.toFixed(1)}`);
    expect(Math.abs(sideways.logoWidth - 175.4)).toBeLessThanOrEqual(0.5);
    await look(page, "rocker-public-sideways");
  });

  test("pm9b. a locked public board's bar reads logo, globe, Unlock, with at least 8 dots of air", async ({ page }, testInfo) => {
    await openRack(page);
    await lockBoard(page, FIRST.name);
    await makePublic(page, FIRST.name);
    await openFromCaption(page, FIRST.name);

    const unlock = bar(page).getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel });
    await expect(barMark(page)).toBeVisible();
    await expect(unlock).toBeVisible();
    const markBox = await barMark(page).boundingBox();
    const unlockBox = await unlock.boundingBox();
    if (!markBox || !unlockBox) throw new Error("no box in the bar");
    expect(markBox.x + markBox.width).toBeLessThanOrEqual(unlockBox.x);
    for (const width of [testInfo.project.name === "iphone" ? 390 : 412, 375, 360]) {
      await page.setViewportSize({ width, height: 740 });
      await expect(barMark(page)).toBeVisible();
      const { air, logoWidth } = await airBeforeMark(page);
      console.log(`[pm9b] ${testInfo.project.name} ${width}, locked: logo ${logoWidth.toFixed(1)}, air ${air.toFixed(1)}`);
      expect(air).toBeGreaterThanOrEqual(8);
    }
    await page.setViewportSize(testInfo.project.name === "iphone" ? { width: 390, height: 664 } : { width: 412, height: 839 });
    await look(page, "template-locked-public-phone");
  });
});

test.describe("the Shop's mark on the rack card", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "the computer's hover rack and one phone's swipe rack");
    await quietRack(page);
  });

  const captionLine = (page: Page, name: string) => captionFor(page, name).locator("[data-rack-caption-line]");
  const captionMark = (page: Page, name: string, words: string) => captionFor(page, name).getByRole("img", { name: words });

  test("pm10. four boards, four captions: padlock then globe, the crossed eye, globe with Started from, and nothing", async ({
    page,
  }, testInfo) => {
    const project = testInfo.project.name;
    await openRack(page);

    // Board 1: locked, then made public — the padlock first, then the globe.
    await lockBoard(page, FIRST.name);
    await makePublic(page, FIRST.name);
    const globe = captionMark(page, FIRST.name, SHOP_COPY.mark.public);
    await expect(globe).toBeVisible(SERVER);
    await expect(globe).toHaveAttribute("title", SHOP_COPY.mark.public);
    await expect(globe).toHaveAttribute("data-shop-mark", "public");
    await expect(captionLine(page, FIRST.name)).toHaveText(RACK_COPY.lastTouched(FIRST.updatedAt));
    const padlockBox = await captionMark(page, FIRST.name, BOARD_LOCK_COPY.padlock).boundingBox();
    const globeBox = await globe.boundingBox();
    if (!padlockBox || !globeBox) throw new Error("no box for the padlock or the globe");
    expect(globeBox.x).toBeGreaterThanOrEqual(padlockBox.x + padlockBox.width);
    await look(page, "rack-locked-public");
    if (project === "desktop") {
      // The pointer resting on the globe: the browser's own note shows outside the page, so no picture holds it.
      await globe.hover();
      await look(page, "rack-globe-hover");
    }

    // Board 15, hidden by the founder: the crossed eye, and Last touched alone.
    await turnBoard(page, project, HIDDEN.id);
    const eye = captionMark(page, HIDDEN.name, SHOP_COPY.mark.hidden);
    await expect(eye).toBeVisible();
    await expect(eye).toHaveAttribute("title", SHOP_COPY.mark.hidden);
    await expect(captionLine(page, HIDDEN.name)).toHaveText(RACK_COPY.lastTouched(HIDDEN.updatedAt));
    await look(page, "rack-hidden");

    // Board 16, a copy started from Fish, made public: the globe, and Last touched · Started from Fish.
    await turnBoard(page, project, COPY.id);
    await makePublic(page, COPY.name);
    await expect(captionMark(page, COPY.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
    const copyWords = `${RACK_COPY.lastTouched(COPY.updatedAt)}${SHOP_COPY.rack.captionStartedFrom("Fish")}`;
    await expect(captionLine(page, COPY.name)).toHaveText(copyWords);
    await expect(captionLine(page, COPY.name)).toHaveAttribute("title", copyWords);
    await look(page, "rack-copy-public");

    // Board 2, private: no mark.
    await turnBoard(page, project, SECOND.id);
    await expect(captionFor(page, SECOND.name)).toBeVisible();
    await expect(captionFor(page, SECOND.name).locator("[data-shop-mark]")).toHaveCount(0);
    await expect(captionLine(page, SECOND.name)).toHaveText(RACK_COPY.lastTouched(SECOND.updatedAt));
    await look(page, "rack-private");
  });
});
