import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { RACK_COPY } from "../components/setup/rack-config";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { RACK_STAND_IN_HIDDEN_ID, RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { brandStandIn } from "./helpers/brand";
import { freshPracticeRack } from "./helpers/practice-rack";
import { shopStandIn } from "./helpers/shop";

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
    await quiet(page);
    await freshPracticeRack(page);
    await brandStandIn(page, "wide");
    await shopStandIn(page, "founder");
  });

  test("u1. a board he hid offers Unhide, and one press puts it back In the Shop with Make public ticked, after a reload too", async ({
    page,
  }, testInfo) => {
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await expect(captionLine(page, HIDDEN.name)).toHaveText(`${lastTouched(HIDDEN)}${SHOP_COPY.rack.captionHidden}`);

    let menu = await openMenu(page, HIDDEN.name);
    const unhide = menu.locator("[data-rack-unhide]");
    await expect(unhide).toHaveText(SHOP_COPY.rack.unhide);
    await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
    // It stands where Make public would: after Save board as file…, before the lock row.
    const rows = (await menu.locator('[role="menuitem"], [role="menuitemcheckbox"]').allTextContents()).map((row) => row.trim());
    const at = rows.indexOf(SHOP_COPY.rack.unhide);
    expect(rows[at - 1]).toBe(RACK_COPY.saveAsFile);
    expect(rows[at + 1]).toBe("Lock board");
    await look(page, "rack-unhide-menu");
    await unhide.click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(captionLine(page, HIDDEN.name)).toHaveText(`${lastTouched(HIDDEN)}${SHOP_COPY.rack.captionInShop}`, SERVER);
    await look(page, "rack-after-unhide");

    menu = await openMenu(page, HIDDEN.name);
    const ticked = menu.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.inShop });
    await expect(ticked).toHaveAttribute("aria-checked", "true");
    await expect(menu.locator("[data-rack-unhide]")).toHaveCount(0);
    await closeMenu(page);

    // The server kept it: after a reload the board still stands In the Shop with its tick.
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await expect(captionLine(page, HIDDEN.name)).toHaveText(`${lastTouched(HIDDEN)}${SHOP_COPY.rack.captionInShop}`, SERVER);
    menu = await openMenu(page, HIDDEN.name);
    await expect(menu.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.inShop })).toHaveAttribute("aria-checked", "true");
    await expect(menu.locator("[data-rack-unhide]")).toHaveCount(0);
    await closeMenu(page);
  });
});
