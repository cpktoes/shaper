import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { BOARD_LOCK_COPY } from "../components/design/board-lock-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { parseSnapshot } from "../lib/models/design-snapshot";
import { OPEN_BOARD_STORAGE_KEY, openBoardCopyJson } from "../lib/models/open-board";
import {
  RACK_STAND_IN_COPY_ID,
  RACK_STAND_IN_HIDDEN_ID,
  RACK_STAND_IN_ROUTE,
  STAND_IN_LONG_NAME,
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
 * the founder hid shows a crossed-out eye; a private board shows a crossed-out globe (Phase 27, D-28, the founder
 * 2026-12-26), with the word PRIVATE beside it in the computer's top row from 1120 dots wide; a never-saved board, the
 * home page and every page outside the eight design screens show none. The rack card shows the same mark after the
 * board's name, a private board's as an outlined tag with its word, and its Last touched line no longer carries the
 * Shop's words.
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

/** The note the app draws under a mark when the pointer rests on it (quick 261213-nt3). */
const markNote = (page: Page) => page.locator("[data-mark-note]");

/**
 * Hovers `mark` and returns how long, in milliseconds measured inside the page, its note reading `words` took to appear
 * after the pointer arrived (e2e/board-name-band.spec.ts's own, copied). Only a note with these words counts, so a note
 * still open from another mark never does.
 */
async function noteDelayMs(page: Page, mark: Locator, words: string): Promise<number> {
  await mark.evaluate((el, text) => {
    const w = window as unknown as { __noteArrived?: number; __noteShown?: number };
    w.__noteArrived = undefined;
    w.__noteShown = undefined;
    el.addEventListener(
      "pointerenter",
      () => {
        if (w.__noteArrived === undefined) w.__noteArrived = performance.now();
      },
      { once: true },
    );
    const seen = () =>
      Array.from(document.querySelectorAll("[data-mark-note]")).some((n) => n.textContent === text);
    const observer = new MutationObserver(() => {
      if (w.__noteShown === undefined && seen()) {
        w.__noteShown = performance.now();
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
  }, words);
  await mark.hover();
  await expect(markNote(page).filter({ hasText: words })).toBeVisible();
  const { arrived, shown } = await page.evaluate(() => {
    const w = window as unknown as { __noteArrived?: number; __noteShown?: number };
    return { arrived: w.__noteArrived, shown: w.__noteShown };
  });
  expect(arrived, "the pointer arrived on the mark").toBeDefined();
  expect(shown, "the note appeared").toBeDefined();
  return shown! - arrived!;
}

/** On a computer, resting the pointer on `mark` shows exactly one drawn note with `words`, gone when the pointer leaves.
 * A phone has no hover: nothing to do there. */
async function expectDrawnNote(page: Page, mark: Locator, words: string) {
  if (test.info().project.name !== "desktop") return;
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await mark.hover();
  await expect(markNote(page)).toHaveCount(1);
  await expect(markNote(page)).toHaveText(words);
  await page.mouse.move(2, 2);
  await expect(markNote(page)).toHaveCount(0);
}

/** Whether a box lies wholly inside the window. */
function expectInsideWindow(page: Page, box: { x: number; y: number; width: number; height: number }, what: string) {
  const view = page.viewportSize()!;
  expect(box.x, `${what}: left edge`).toBeGreaterThanOrEqual(0);
  expect(box.y, `${what}: top edge`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${what}: right edge`).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height, `${what}: bottom edge`).toBeLessThanOrEqual(view.height);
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
      // The note is drawn by the app (quick 261213-nt3): the mark's own native title is empty.
      await expect(mark, label).toHaveAttribute("title", "");
      await expect(mark, label).toHaveAttribute("data-shop-mark", "public");
      if (label === "TEMPLATE") await expectDrawnNote(page, mark, SHOP_COPY.mark.pagePublic);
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

  test("pm2. a private board shows its tag just left of Saved and the crossed-out globe in the band; a board never saved shows no mark (D-28)", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openRack(page);
    await openFromCaption(page, FIRST.name);
    await expect(savedFace(page)).toHaveCount(1);
    const tag = topRowMark(page, SHOP_COPY.mark.pagePrivate);
    await expect(tag).toBeVisible();
    await expect(tag).toHaveAttribute("title", "");
    await expect(tag).toHaveAttribute("data-shop-mark", "private");
    await expect(tag.locator("[data-shop-mark-word]")).toBeVisible();
    await expect(tag.locator("[data-shop-mark-word]")).toHaveText(SHOP_COPY.mark.privateWord);
    await expectDrawnNote(page, tag, SHOP_COPY.mark.pagePrivate);
    const tagBox = await tag.boundingBox();
    const savedBox = await savedFace(page).boundingBox();
    if (!tagBox || !savedBox) throw new Error("no box for the tag or Saved");
    expect(tagBox.x + tagBox.width).toBeLessThanOrEqual(savedBox.x);
    // The band: the picture alone, 12 dots, in the main ink, and no word.
    const band = page.locator("[data-board-name-band]").filter({ visible: true }).locator('[data-shop-mark="private"]');
    await expect(band).toBeVisible();
    await expect(band.locator("[data-shop-mark-word]")).toHaveCount(0);
    expect(Math.abs((await band.boundingBox())!.width - 12)).toBeLessThanOrEqual(0.5);

    // The logo's link home: the board is still open, but the home page shows no mark.
    await topRow(page).getByRole("link").first().click();
    await page.waitForURL((url) => url.pathname === "/");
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

  test("pm3b. a private board's row fits at every width: the word from 1120 wide, the crossed-out globe alone below, and the logo whole wherever the word draws (D-28)", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openRack(page);
    for (const locked of [false, true]) {
      if (locked) {
        await backToRack(page);
        await lockBoard(page, FIRST.name);
      }
      await openFromCaption(page, FIRST.name);
      const mark = topRowMark(page, SHOP_COPY.mark.pagePrivate);
      for (const width of [820, 1024, 1119, 1120, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(mark).toBeVisible();
        await expect(mark.locator("[data-shop-mark-word]")).toBeVisible({ visible: width >= 1120 });
        const fit = await page.evaluate(() => {
          const nav = document.querySelector("nav:not([aria-label])")!;
          return {
            scrollWidth: document.scrollingElement!.scrollWidth,
            clusterRight: nav.querySelector(":scope > div")!.getBoundingClientRect().right,
            logoWidth: nav.querySelector(":scope > a")!.getBoundingClientRect().width,
          };
        });
        const inside = width - fit.clusterRight;
        const what = `${width}${locked ? ", locked" : ""}`;
        console.log(`[pm3b] ${what}: cluster ends ${inside.toFixed(1)} inside, logo ${fit.logoWidth.toFixed(1)}`);
        expect(fit.scrollWidth, what).toBe(width);
        expect(inside, what).toBeGreaterThanOrEqual(24 - 0.05);
        if (width >= 1119) expect(Math.abs(fit.logoWidth - 175.4), what).toBeLessThanOrEqual(0.5);
      }
    }
  });

  test("pm11. resting the pointer on the top row's globe and the band's shows the note at once, under the mark and inside the window; nothing moves at 820 (quick 261213-nt3)", async ({
    page,
  }) => {
    await openRack(page);
    await makePublic(page, FIRST.name);
    await openFromCaption(page, FIRST.name);
    await page.setViewportSize({ width: 1280, height: 800 });

    // The top row's globe.
    const mark = topRowMark(page, SHOP_COPY.mark.pagePublic);
    await expect(mark).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const delay = await noteDelayMs(page, mark, SHOP_COPY.mark.pagePublic);
    console.log(`[pm11] the top row's globe: its note appeared ${delay.toFixed(1)} ms after the pointer arrived`);
    expect(delay).toBeLessThan(500);
    await expect(markNote(page)).toHaveCount(1);
    await expect(markNote(page)).toHaveText(SHOP_COPY.mark.pagePublic);
    const markBox = (await mark.boundingBox())!;
    const noteBox = (await markNote(page).boundingBox())!;
    expect(noteBox.y, "the note sits under the globe").toBeGreaterThanOrEqual(markBox.y + markBox.height - 0.5);
    expectInsideWindow(page, noteBox, "the top row's note");
    console.log(
      `[pm11] the top row's note: ${noteBox.width.toFixed(1)} × ${noteBox.height.toFixed(1)}, its right edge ${(noteBox.x + noteBox.width - (markBox.x + markBox.width)).toFixed(1)} from the globe's, ${(noteBox.y - markBox.y - markBox.height).toFixed(1)} under it`,
    );
    await page.mouse.move(2, 2);
    await expect(markNote(page)).toHaveCount(0);

    // The band's globe: the drawn note, and no native note at its centre (the rename button's own name note included).
    const bandMark = page.locator("[data-board-name-band]").filter({ visible: true }).locator('[data-shop-mark="public"]');
    await expect(bandMark).toBeVisible();
    // Past the provider's 400 ms window, so this is a first note of its own, not a hand-over from the top row's.
    await page.waitForTimeout(600);
    const bandDelay = await noteDelayMs(page, bandMark, SHOP_COPY.mark.pagePublic);
    console.log(`[pm11] the band's globe: its note appeared ${bandDelay.toFixed(1)} ms after the pointer arrived`);
    expect(bandDelay).toBeLessThan(500);
    await page.mouse.move(2, 2);
    await expect(markNote(page)).toHaveCount(0);
    await expectDrawnNote(page, bandMark, SHOP_COPY.mark.pagePublic);
    const nearest = await bandMark.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest("[title]");
      return hit ? hit.getAttribute("title") : null;
    });
    console.log(`[pm11] the nearest title at the band's globe: ${JSON.stringify(nearest)}`);
    expect(nearest, "no native note over the band's globe").toBe("");
    await bandMark.click();
    await expect(page.getByRole("dialog", { name: "Rename board" })).toHaveCount(1);
    await expect(markNote(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Rename board" })).toHaveCount(0);

    // At 820 the open note moves nothing in the row: the cluster's right edge and the page's width stay where they were.
    await page.setViewportSize({ width: 820, height: 800 });
    await page.mouse.move(2, 2);
    await expect(mark).toBeVisible();
    const measure = () =>
      page.evaluate(() => {
        const cluster = document.querySelector("nav:not([aria-label]) > div");
        if (!cluster) throw new Error("no top row");
        return { clusterRight: cluster.getBoundingClientRect().right, scrollWidth: document.scrollingElement!.scrollWidth };
      });
    const before = await measure();
    await mark.hover();
    await expect(markNote(page)).toHaveText(SHOP_COPY.mark.pagePublic);
    const after = await measure();
    console.log(
      `[pm11] 820: the cluster ends ${(820 - before.clusterRight).toFixed(2)} dots inside the window before the note, ${(820 - after.clusterRight).toFixed(2)} with it open; scroll width ${before.scrollWidth} → ${after.scrollWidth}`,
    );
    expect(Math.abs(after.clusterRight - before.clusterRight)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(after.scrollWidth - before.scrollWidth)).toBeLessThanOrEqual(0.01);
    expectInsideWindow(page, (await markNote(page).boundingBox())!, "the note at 820");
    await page.mouse.move(2, 2);
    await expect(markNote(page)).toHaveCount(0);
  });
});

test.describe("the mark follows the rack while the board is open", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the rack's Shop rows on a computer; the keep is proven on the iPhone below");
    await quietRack(page);
  });

  test("pm4. Make public on the board that is open: the globe takes the private mark's place on TEMPLATE without opening it again", async ({
    page,
  }) => {
    await openRack(page);
    await openFromCaption(page, FIRST.name);
    await expect(savedFace(page)).toHaveCount(1);
    await expect(topRowMark(page, SHOP_COPY.mark.pagePrivate)).toBeVisible();

    await backToRack(page);
    await makePublic(page, FIRST.name);
    await goToScreen(page, "TEMPLATE", "/design/outline");
    await expect(topRowMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible();
    await expect(topRowMark(page, SHOP_COPY.mark.pagePrivate)).toHaveCount(0);
  });

  test("pm5. a premium shaper's tick on the open board brings the globe, and the tick again brings the private mark back", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    await openRack(page);
    await openFromCaption(page, FIRST.name);
    await expect(topRowMark(page, SHOP_COPY.mark.pagePrivate)).toBeVisible();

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
    await expect(topRowMark(page, SHOP_COPY.mark.pagePrivate)).toBeVisible(SERVER);
    await expect(topRowMark(page, SHOP_COPY.mark.pagePublic)).toHaveCount(0);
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
    await expect(eye).toHaveAttribute("title", "");
    await expect(eye).toHaveAttribute("data-shop-mark", "hidden");
    await expectDrawnNote(page, eye, SHOP_COPY.mark.pageHidden);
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
    await expect(mark).toHaveAttribute("title", "");
  });

  test("pm7b. the same kept board with no Shop state (written before this change) comes back saved, with no mark: it is not known, so it is never called private", async ({
    page,
  }) => {
    await keepInBrowser(page, keptCopy(undefined));
    await page.goto("/design/outline");
    await expect(visibleBar(page).getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("[data-shop-mark]").filter({ visible: true })).toHaveCount(0);
  });
});

/**
 * A board opened while its Shop choice is still on its way (Phase 27, second review CR-02): the editor takes the choice just
 * made, so when the server then refuses it, or the request never lands, the editor goes back to what the server holds.
 */
test.describe("the open board goes back when its Shop choice fails", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "one phone (the iPhone) proves it beside the computer");
    test.setTimeout(150_000);
    await quietRack(page);
  });

  /** Holds the rack's next save on the wire. `fail` loses it, as a dropped connection does; `send` lets the server answer. */
  async function holdNextSave(page: Page) {
    let release: (lost: boolean) => void = () => {};
    const held = new Promise<boolean>((resolve) => {
      release = resolve;
    });
    await page.route(`**${RACK_STAND_IN_ROUTE}**`, async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      if (await held) return route.abort("connectionfailed");
      return route.fallback();
    });
    return { fail: () => release(true), send: () => release(false) };
  }

  /** Waits for the save the next press sends to be answered in full. */
  async function saved(page: Page, press: () => Promise<void>) {
    const answer = page.waitForResponse((response) => response.request().method() === "POST" && response.ok(), SERVER);
    await press();
    await (await answer).finished();
  }

  const barMark = (page: Page, words: string) => visibleBar(page).getByRole("img", { name: words });

  test("pm17. a public board ticked private and opened at once says nothing of being private once the request fails", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    await openRack(page);
    const menu = await openMenu(page, FIRST.name);
    await saved(page, () => menu.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.makePublic }).click());
    // Opened afresh, so the rack's own row for the board is the public one.
    await openRack(page);

    const request = await holdNextSave(page);
    const again = await openMenu(page, FIRST.name);
    await again.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.inShop }).click();
    await openFromCaption(page, FIRST.name);
    // Opened the way the shaper just left it, before the server has answered.
    await expect(barMark(page, SHOP_COPY.mark.pagePrivate)).toBeVisible(SERVER);

    request.fail();
    await expect(barMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible(SERVER);
    await expect(barMark(page, SHOP_COPY.mark.pagePrivate)).toHaveCount(0);
  });

  test("pm18. a private board ticked public and opened at once goes back to private when the server refuses its name", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    await openRack(page);
    const menu = await openMenu(page, FIRST.name);
    await menu.getByRole("menuitem", { name: "Rename" }).click();
    const rename = page.getByRole("dialog", { name: "Rename board" });
    await rename.getByLabel("Board name").fill("Sh1t Stick");
    await saved(page, () => rename.getByRole("button", { name: "Save" }).click());
    await openRack(page);

    const request = await holdNextSave(page);
    const again = await openMenu(page, "Sh1t Stick");
    await again.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.makePublic }).click();
    await openFromCaption(page, "Sh1t Stick");
    await expect(barMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible(SERVER);

    request.send();
    await expect(barMark(page, SHOP_COPY.mark.pagePrivate)).toBeVisible(SERVER);
    await expect(barMark(page, SHOP_COPY.mark.pagePublic)).toHaveCount(0);
  });

  test("pm19. as the founder, a hidden board opened while Unhide is on its way goes back to hidden when the request fails", async ({
    page,
  }, testInfo) => {
    await brandStandIn(page, "wide");
    await shopStandIn(page, "founder");
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);

    const request = await holdNextSave(page);
    const menu = await openMenu(page, HIDDEN.name);
    await menu.locator("[data-rack-unhide]").click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await openFromCaption(page, HIDDEN.name);
    await expect(barMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible(SERVER);

    request.fail();
    await expect(barMark(page, SHOP_COPY.mark.pageHidden)).toBeVisible(SERVER);
    await expect(barMark(page, SHOP_COPY.mark.pagePublic)).toHaveCount(0);
  });

  test("pm20. a failure that lands after another board was opened leaves that board's mark alone", async ({
    page,
  }, testInfo) => {
    await brandStandIn(page, "wide");
    await openRack(page);
    const menu = await openMenu(page, FIRST.name);
    await saved(page, () => menu.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.makePublic }).click());
    await openRack(page);

    const request = await holdNextSave(page);
    const again = await openMenu(page, FIRST.name);
    await again.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.inShop }).click();
    await openFromCaption(page, FIRST.name);
    await backToRack(page);
    await turnBoard(page, testInfo.project.name, SECOND.id);
    await captionFor(page, SECOND.name).getByRole("button", { name: RACK_COPY.open }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Discard & Open" }).click();
    await page.waitForURL("**/design/outline");
    await expect(barMark(page, SHOP_COPY.mark.pagePrivate)).toBeVisible(SERVER);

    const lost = page.waitForEvent("requestfailed", SERVER);
    request.fail();
    await lost;
    // A deliberate wait for something that must not happen: the failed request's own handling runs after it.
    await page.waitForTimeout(3_000);
    await expect(barMark(page, SHOP_COPY.mark.pagePrivate)).toBeVisible();
    await expect(barMark(page, SHOP_COPY.mark.pagePublic)).toHaveCount(0);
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
    await expect(mark).toHaveAttribute("title", "");
    await expectDrawnNote(page, mark, SHOP_COPY.mark.pagePublic);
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
  async function airBeforeMark(page: Page, words: string = SHOP_COPY.mark.pagePublic): Promise<{ air: number; logoWidth: number }> {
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
    }, words);
  }

  test("pm9. the globe stands between the logo and Saved with 20 dots of air; on ROCKER the band has no name but the bar keeps the mark; sideways too", async ({
    page,
  }, testInfo) => {
    await openRack(page);
    await makePublic(page, FIRST.name);
    await openFromCaption(page, FIRST.name);

    await expect(barMark(page)).toBeVisible();
    await expect(barMark(page)).toHaveAttribute("title", "");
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

  test("pm9c. a private board's bar has the crossed-out globe alone, with the globe's own room: 20 dots of air by Saved, 8 by Unlock, at 390, 375 and 360, and sideways (D-28)", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    await openRack(page);
    for (const locked of [false, true]) {
      if (locked) {
        await backToRack(page);
        await lockBoard(page, FIRST.name);
      }
      await openFromCaption(page, FIRST.name);
      const mark = bar(page).getByRole("img", { name: SHOP_COPY.mark.pagePrivate });
      await expect(mark).toBeVisible();
      await expect(mark).toHaveAttribute("data-shop-mark", "private");
      await expect(mark.locator("[data-shop-mark-word]")).toHaveCount(0);
      if (locked) await expect(bar(page).getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel })).toBeVisible();
      const sideways = testInfo.project.name === "iphone" ? { width: 844, height: 390 } : { width: 863, height: 360 };
      for (const size of [{ width: 390, height: 740 }, { width: 375, height: 740 }, { width: 360, height: 740 }, sideways]) {
        await page.setViewportSize(size);
        await expect(mark).toBeVisible();
        const { air, logoWidth } = await airBeforeMark(page, SHOP_COPY.mark.pagePrivate);
        console.log(`[pm9c] ${testInfo.project.name} ${size.width}${locked ? ", locked" : ""}: logo ${logoWidth.toFixed(1)}, air ${air.toFixed(1)}`);
        expect(air).toBeGreaterThanOrEqual((locked ? 8 : 20) - 0.05);
        expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBe(size.width);
      }
    }
  });

  test("pm3c. an iPad held upright, 820 wide with a finger's account button: the computer's row with a private board's mark stays inside the window (D-28)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "android", "a touch screen in Chromium, sized as the iPad");
    test.setTimeout(120_000);
    await openRack(page);
    for (const locked of [false, true]) {
      if (locked) {
        await page.setViewportSize({ width: 412, height: 839 });
        await backToRack(page);
        await lockBoard(page, FIRST.name);
      }
      await openFromCaption(page, FIRST.name);
      await page.setViewportSize({ width: 820, height: 1100 });
      await expect(topRowMark(page, SHOP_COPY.mark.pagePrivate)).toBeVisible();
      const fit = await page.evaluate(() => ({
        scrollWidth: document.scrollingElement!.scrollWidth,
        window: window.innerWidth,
        account: document.querySelector("nav:not([aria-label]) > div")!.lastElementChild!.getBoundingClientRect(),
      }));
      const what = locked ? "820, locked" : "820";
      console.log(`[pm3c] ${what}: the row ends ${(820 - fit.account.right).toFixed(1)} dots inside, account button ${fit.account.width.toFixed(1)}`);
      expect(fit.account.width, "a finger's account button").toBeCloseTo(44, 0);
      expect(fit.window, what).toBe(820);
      expect(fit.scrollWidth, what).toBe(820);
      expect(820 - fit.account.right, what).toBeGreaterThanOrEqual(8);
    }
  });

  test("pm13. a tap on a mark opens no note: the phone's bar on both phones, and the swipe rack's caption on the iPhone (quick 261213-nt3)", async ({
    page,
  }, testInfo) => {
    const project = testInfo.project.name;
    await openRack(page);
    await makePublic(page, FIRST.name);
    await openFromCaption(page, FIRST.name);

    // A finger, never a mouse: `hover()` would drive a mouse even on a phone.
    await expect(barMark(page)).toBeVisible();
    await barMark(page).tap();
    await page.waitForTimeout(800);
    await expect(markNote(page), `${project}: no note after a tap on the bar's globe`).toHaveCount(0);

    if (project === "iphone") {
      await backToRack(page);
      await turnBoard(page, project, FIRST.id);
      const globe = captionFor(page, FIRST.name).getByRole("img", { name: SHOP_COPY.mark.public });
      await expect(globe).toBeVisible(SERVER);
      await globe.tap();
      await page.waitForTimeout(800);
      await expect(markNote(page), "no note after a tap on the swipe rack's globe").toHaveCount(0);
      await look(page, "no-note-after-tap");
    }
  });
});

test.describe("the Shop's mark on the rack card", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "the computer's hover rack and one phone's swipe rack");
    await quietRack(page);
  });

  const captionLine = (page: Page, name: string) => captionFor(page, name).locator("[data-rack-caption-line]");
  const captionMark = (page: Page, name: string, words: string) => captionFor(page, name).getByRole("img", { name: words });

  test("pm10. four boards, four captions: padlock then globe, the crossed eye, globe with Started from, and the PRIVATE tag", async ({
    page,
  }, testInfo) => {
    const project = testInfo.project.name;
    await openRack(page);

    // Board 1: locked, then made public — the padlock first, then the globe.
    await lockBoard(page, FIRST.name);
    await makePublic(page, FIRST.name);
    const globe = captionMark(page, FIRST.name, SHOP_COPY.mark.public);
    await expect(globe).toBeVisible(SERVER);
    await expect(globe).toHaveAttribute("title", "");
    await expect(globe).toHaveAttribute("data-shop-mark", "public");
    await expect(captionLine(page, FIRST.name)).toHaveText(RACK_COPY.lastTouched(FIRST.updatedAt));
    const padlockBox = await captionMark(page, FIRST.name, BOARD_LOCK_COPY.padlock).boundingBox();
    const globeBox = await globe.boundingBox();
    if (!padlockBox || !globeBox) throw new Error("no box for the padlock or the globe");
    expect(globeBox.x).toBeGreaterThanOrEqual(padlockBox.x + padlockBox.width);
    await look(page, "rack-locked-public");
    if (project === "desktop") {
      // The pointer resting on the globe: the app draws its note under it (quick 261213-nt3), so the picture holds it.
      await expectDrawnNote(page, globe, SHOP_COPY.mark.public);
      await globe.hover();
      await expect(markNote(page)).toHaveText(SHOP_COPY.mark.public);
      await look(page, "rack-globe-hover");
      await page.mouse.move(2, 2);
    }

    // Board 15, hidden by the founder: the crossed eye, and Last touched alone.
    await turnBoard(page, project, HIDDEN.id);
    const eye = captionMark(page, HIDDEN.name, SHOP_COPY.mark.hidden);
    await expect(eye).toBeVisible();
    await expect(eye).toHaveAttribute("title", "");
    await expectDrawnNote(page, eye, SHOP_COPY.mark.hidden);
    await expect(captionLine(page, HIDDEN.name)).toHaveText(RACK_COPY.lastTouched(HIDDEN.updatedAt));
    await look(page, "rack-hidden");

    // Board 16, a copy started from Fish, made public: the globe, Last touched alone, then Started from Fish on its own
    // line (quick 261214-kh4).
    await turnBoard(page, project, COPY.id);
    await makePublic(page, COPY.name);
    await expect(captionMark(page, COPY.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
    const copyDate = RACK_COPY.lastTouched(COPY.updatedAt);
    await expect(captionLine(page, COPY.name)).toHaveText(copyDate);
    await expect(captionLine(page, COPY.name)).toHaveAttribute("title", copyDate);
    const copyStarted = captionFor(page, COPY.name).locator("[data-rack-started-from]");
    const startedWords = SHOP_COPY.rack.captionStartedFrom("Fish");
    await expect(copyStarted).toHaveText(startedWords);
    await expect(copyStarted).toHaveAttribute("title", startedWords);
    await look(page, "rack-copy-public");

    // Board 2, private: the tag (D-28), its word and its note.
    await turnBoard(page, project, SECOND.id);
    await expect(captionFor(page, SECOND.name)).toBeVisible();
    const tag = captionMark(page, SECOND.name, SHOP_COPY.mark.private);
    await expect(tag).toBeVisible();
    await expect(tag).toHaveAttribute("data-shop-mark", "private");
    await expect(tag).toHaveText(SHOP_COPY.mark.privateWord);
    await expect(tag).toHaveAttribute("title", "");
    await expectDrawnNote(page, tag, SHOP_COPY.mark.private);
    await expect(captionLine(page, SECOND.name)).toHaveText(RACK_COPY.lastTouched(SECOND.updatedAt));
    await look(page, "rack-private");
  });

  test("pm14. the PRIVATE tag: whole beside a long name on a locked board, clear of the ⋯, in the main ink with an outline, and the caption as tall as a public board's (D-28)", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const project = testInfo.project.name;
    await openRack(page);
    const long = ROWS.find((row) => row.name === STAND_IN_LONG_NAME)!;
    await turnBoard(page, project, long.id);
    await lockBoard(page, long.name);
    await turnBoard(page, project, long.id);
    const widths = project === "desktop" ? [1280] : [390, 360];
    for (const width of widths) {
      await page.setViewportSize({ width, height: project === "desktop" ? 800 : 740 });
      await turnBoard(page, project, long.id);
      const tag = captionMark(page, long.name, SHOP_COPY.mark.private);
      await expect(tag).toBeVisible();
      const row = await captionFor(page, long.name).evaluate((caption) => {
        const mark = caption.querySelector<HTMLElement>('[data-shop-mark="private"]')!;
        const name = mark.parentElement!.querySelector<HTMLElement>(":scope > span")!;
        const word = mark.querySelector<HTMLElement>("[data-shop-mark-word]")!;
        const menu = caption.querySelector("button")!;
        const box = (el: Element) => el.getBoundingClientRect();
        const style = getComputedStyle(mark);
        return {
          name: box(name).width,
          nameCut: name.scrollWidth > name.clientWidth,
          tag: { left: box(mark).left, right: box(mark).right, width: box(mark).width, height: box(mark).height },
          wordInside: box(word).right <= box(mark).right && box(word).left >= box(mark).left,
          menuLeft: box(menu).left,
          rowHeight: box(mark.parentElement!).height,
          border: style.borderTopWidth,
          sameInk: style.borderTopColor === style.color && style.color === getComputedStyle(name).color,
          caption: box(caption).width,
          scrollWidth: document.scrollingElement!.scrollWidth,
          window: window.innerWidth,
        };
      });
      console.log(
        `[pm14] ${project} ${width}: caption ${row.caption.toFixed(1)}, name ${row.name.toFixed(1)}, tag ${row.tag.width.toFixed(1)} × ${row.tag.height.toFixed(1)}, row ${row.rowHeight.toFixed(1)}`,
      );
      expect(row.nameCut, "the long name is cut short").toBe(true);
      expect(row.name, "and still says which board it is").toBeGreaterThanOrEqual(80);
      expect(row.wordInside).toBe(true);
      expect(row.tag.right).toBeLessThanOrEqual(row.menuLeft - 8 + 0.05);
      expect(row.border).toBe("1px");
      expect(row.sameInk).toBe(true);
      expect(row.scrollWidth).toBe(row.window);
    }

    // The caption is exactly as tall with the tag as with the globe.
    await turnBoard(page, project, FIRST.id);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.private)).toBeVisible();
    const withTag = (await captionFor(page, FIRST.name).boundingBox())!.height;
    await makePublic(page, FIRST.name);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
    expect((await captionFor(page, FIRST.name).boundingBox())!.height).toBeCloseTo(withTag, 1);
  });

  test("pm16. pictures of the private mark for the founder's look, in all four themes (D-28; only when LOOK_SHOTS is set)", async ({
    page,
  }, testInfo) => {
    test.skip(!process.env.LOOK_SHOTS, "pictures only on request");
    test.setTimeout(240_000);
    const project = testInfo.project.name;
    // The theme changes in place, as another tab's choice would reach this one: a reload would drop the open board.
    const theme = async (name: string) => {
      await page.evaluate((value) => {
        localStorage.setItem("shaper-theme", value);
        window.dispatchEvent(new StorageEvent("storage", { key: "shaper-theme", newValue: value }));
      }, name);
      await expect(page.locator("html")).toHaveClass(new RegExp(`theme-${name}`));
    };
    await openRack(page);
    await turnBoard(page, project, FIRST.id);
    for (const name of ["daylight", "chalk", "slate", "phosphor"]) {
      await theme(name);
      await look(page, `private-rack-${name}`);
    }
    await openFromCaption(page, FIRST.name);
    await expect(visibleBar(page).getByRole("img", { name: SHOP_COPY.mark.pagePrivate })).toBeVisible();
    for (const name of ["daylight", "chalk", "slate", "phosphor"]) {
      await theme(name);
      await look(page, `private-template-${name}`);
    }
  });

  test("pm12. on the computer's rack the padlock's note sits centred under it, moving to the globe hands the note over at once, and the turned board never moves (quick 261213-nt3)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a mouse's rest on the hover rack; a phone has no hover");
    await openRack(page);
    await lockBoard(page, FIRST.name);
    await makePublic(page, FIRST.name);
    await turnBoard(page, testInfo.project.name, FIRST.id);
    const art = page.locator(`[data-rack-art="${FIRST.id}"]`);
    await expect(art).toHaveAttribute("data-turn", "90");

    const padlock = captionMark(page, FIRST.name, BOARD_LOCK_COPY.padlock);
    const globe = captionMark(page, FIRST.name, SHOP_COPY.mark.public);
    await expect(globe).toBeVisible(SERVER);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const first = await noteDelayMs(page, padlock, BOARD_LOCK_COPY.padlock);
    console.log(`[pm12] the rack's padlock: its note appeared ${first.toFixed(1)} ms after the pointer arrived`);
    expect(first).toBeLessThan(500);
    await expect(markNote(page)).toHaveCount(1);
    await expect(markNote(page)).toHaveText(BOARD_LOCK_COPY.padlock);
    const padBox = (await padlock.boundingBox())!;
    const lockNote = (await markNote(page).boundingBox())!;
    const offCentre = lockNote.x + lockNote.width / 2 - (padBox.x + padBox.width / 2);
    console.log(`[pm12] the padlock's note is ${offCentre.toFixed(2)} dots off the padlock's centre`);
    expect(Math.abs(offCentre)).toBeLessThanOrEqual(2);
    expect(lockNote.y).toBeGreaterThanOrEqual(padBox.y + padBox.height - 0.5);

    // From the padlock straight to the globe, the padlock's note still open: only the globe's own note is timed.
    const handOver = await noteDelayMs(page, globe, SHOP_COPY.mark.public);
    console.log(`[pm12] padlock → globe: the globe's note appeared ${handOver.toFixed(1)} ms after the pointer arrived`);
    expect(handOver).toBeLessThan(500);
    await expect(markNote(page)).toHaveCount(1);
    await expect(art, "the turned board stays turned with a note open").toHaveAttribute("data-turn", "90");
    const placed = await markNote(page).evaluate((note) => ({
      inRack: note.closest("[data-rack-kind]") !== null,
      zIndex: getComputedStyle(note.parentElement!).zIndex,
    }));
    expect(placed.inRack, "the note is drawn outside the rack").toBe(false);
    expect(placed.zIndex, "the note's positioner sits at the popup tier").toBe("50");
    expectInsideWindow(page, (await markNote(page).boundingBox())!, "the rack's note");

    await page.mouse.move(2, 2);
    await expect(markNote(page)).toHaveCount(0);
    await expect(art, "the turned board stays turned after the pointer leaves").toHaveAttribute("data-turn", "90");
  });

  test("pm15. pictures of every note for the founder's look: the rack's padlock, globe and crossed eye, the top row at 1280 and 820, the band's globe and padlock, and Slate (quick 261213-nt3)", async ({
    page,
  }, testInfo) => {
    const project = testInfo.project.name;
    test.skip(project !== "desktop", "a mouse's rest; the iPhone's picture is pm13's, with no note");
    test.setTimeout(240_000);

    /** Rests the pointer on `mark`, proves its note's words, and takes the picture (when LOOK_SHOTS names a folder). */
    async function noteShot(mark: Locator, words: string, name: string) {
      await page.mouse.move(2, 2);
      await expect(markNote(page)).toHaveCount(0);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await mark.hover();
      await expect(markNote(page)).toHaveCount(1);
      await expect(markNote(page)).toHaveText(words);
      await look(page, name);
    }

    await openRack(page);
    // Board 1: locked, then made public — its padlock's note, then its globe's.
    await lockBoard(page, FIRST.name);
    await makePublic(page, FIRST.name);
    await turnBoard(page, project, FIRST.id);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
    await noteShot(captionMark(page, FIRST.name, BOARD_LOCK_COPY.padlock), BOARD_LOCK_COPY.padlock, "note-rack-locked-public-padlock");
    await noteShot(captionMark(page, FIRST.name, SHOP_COPY.mark.public), SHOP_COPY.mark.public, "note-rack-locked-public-globe");

    // Board 15, hidden by the founder: the crossed eye's note.
    await turnBoard(page, project, HIDDEN.id);
    await noteShot(captionMark(page, HIDDEN.name, SHOP_COPY.mark.hidden), SHOP_COPY.mark.hidden, "note-rack-hidden");

    // Board 16, made public: its globe's note.
    await turnBoard(page, project, COPY.id);
    await makePublic(page, COPY.name);
    await turnBoard(page, project, COPY.id);
    await expect(captionMark(page, COPY.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
    await noteShot(captionMark(page, COPY.name, SHOP_COPY.mark.public), SHOP_COPY.mark.public, "note-rack-public");

    // Board 1 open on TEMPLATE at 1280: the top row's globe, the band's globe, the band's padlock.
    await turnBoard(page, project, FIRST.id);
    await openFromCaption(page, FIRST.name);
    await page.setViewportSize({ width: 1280, height: 800 });
    const band = page.locator("[data-board-name-band]").filter({ visible: true });
    await noteShot(topRowMark(page, SHOP_COPY.mark.pagePublic), SHOP_COPY.mark.pagePublic, "note-template-top-1280");
    await noteShot(band.locator('[data-shop-mark="public"]'), SHOP_COPY.mark.pagePublic, "note-template-band-globe-1280");
    await noteShot(band.locator("[data-board-name-padlock]"), BOARD_LOCK_COPY.padlock, "note-template-band-padlock-1280");

    // At 820 wide: the top row's globe.
    await page.setViewportSize({ width: 820, height: 800 });
    await noteShot(topRowMark(page, SHOP_COPY.mark.pagePublic), SHOP_COPY.mark.pagePublic, "note-template-top-820");

    // Slate, the dark theme the app follows when the system is dark and no theme is chosen. The system turns dark in
    // place (the theme is CSS that follows it): a reload would drop the practice rack's open board.
    await page.setViewportSize({ width: 1280, height: 800 });
    const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const light = await ground();
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(ground, "the page has turned to Slate").not.toBe(light);
    await expect(topRowMark(page, SHOP_COPY.mark.pagePublic)).toBeVisible();
    await noteShot(topRowMark(page, SHOP_COPY.mark.pagePublic), SHOP_COPY.mark.pagePublic, "note-template-top-1280-slate");
    await page.mouse.move(2, 2);
    await expect(markNote(page)).toHaveCount(0);
  });
});
