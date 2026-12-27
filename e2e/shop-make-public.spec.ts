import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { RACK_COPY } from "../components/setup/rack-config";
import { LIMITS } from "../lib/entitlements/tier-table";
import { SWIPE_STARTED_FROM_LINE } from "../lib/geometry/rack-layout";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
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
import { asShaper, asVisitor } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { tierView } from "./helpers/tier";

/**
 * The saved board's side of the Community Board Shop (Phase 21, 21-04), on the practice rack of sixteen boards — the
 * last two its Shop fixtures: board 15 hidden by the founder, board 16 a copy started from Fish.
 *
 * The board's menu says where the board stands, then what the press does (quick 261226-svh). A shaper without the premium
 * mark (the suite's signed-out visitor) gets `Board is private - Make public…` on a private board and the one-way confirm,
 * and `Board is public`, words only, once it is in the Shop; a private board's caption shows the PRIVATE tag (Phase 27,
 * D-28); a premium shaper (the brand stand-in) gets a row that goes both ways; a name the Shop can't show is sent to Rename
 * with the refusal line; a public board's caption shows the Shop's globe after its name and a hidden
 * board's the crossed-out eye (quick 261213-fah, sketch 025), while the Last touched line says the date alone and a copy
 * says Started from {name} on a line of its own beneath it, one line taller (quick 261214-kh4). The save box's own line is read
 * in `save-box-lines.spec.ts`.
 */

const COUNT = 16;
const ROWS = standInRackRows(COUNT);
const FIRST = ROWS[0];
const HIDDEN = ROWS.find((row) => row.id === RACK_STAND_IN_HIDDEN_ID)!;
const COPY = ROWS.find((row) => row.id === RACK_STAND_IN_COPY_ID)!;
const RACK = `${RACK_STAND_IN_ROUTE}?boards=${COUNT}`;
/** A save goes to the server, which draws the rack again in its answer: on a busy dev server that has taken half a
 * minute and more, not the default five seconds. */
const SERVER = { timeout: 90_000 };

async function quietRack(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await freshPracticeRack(page);
}

async function openRack(page: Page) {
  await page.goto(RACK);
  await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT, SERVER);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(COUNT, SERVER);
}

const captionFor = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });
const captionLine = (page: Page, name: string) => captionFor(page, name).locator("[data-rack-caption-line]");
/** A copy's own Started from line under its Last touched line (quick 261214-kh4). */
const startedFromLine = (page: Page, name: string) => captionFor(page, name).locator("[data-rack-started-from]");
const lastTouched = (row: { updatedAt: Date }) => RACK_COPY.lastTouched(row.updatedAt);
/** The Shop's mark after a caption's name (quick 261213-fah, sketch 025): the globe or the crossed eye, found by its words. */
const captionMark = (page: Page, name: string, words: string) => captionFor(page, name).getByRole("img", { name: words });

/** A caption holds the Shop's mark named `words`, with that note on hover, and its Last touched line reads Last touched
 * alone — the Shop's words left that line for the mark (sketch 025). */
async function expectCaptionShop(
  page: Page,
  name: string,
  row: { updatedAt: Date },
  words: string,
  options?: { timeout: number },
) {
  const mark = captionMark(page, name, words);
  await expect(mark).toBeVisible(options);
  // The note is drawn by the app on a computer's hover (quick 261213-nt3): the mark's own native title is empty.
  await expect(mark).toHaveAttribute("title", "");
  if (test.info().project.name === "desktop") {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await mark.hover();
    await expect(page.locator("[data-mark-note]")).toHaveCount(1);
    await expect(page.locator("[data-mark-note]")).toHaveText(words);
    await page.mouse.move(2, 2);
  }
  await expect(captionLine(page, name)).toHaveText(lastTouched(row));
}

/** A private board's caption: the PRIVATE tag after its name, and no other Shop mark (Phase 27, D-28). */
async function expectCaptionPrivate(page: Page, name: string, options?: { timeout: number }) {
  const tag = captionMark(page, name, SHOP_COPY.mark.private);
  await expect(tag).toBeVisible(options);
  await expect(tag).toHaveAttribute("data-shop-mark", "private");
  await expect(tag).toHaveText(SHOP_COPY.mark.privateWord);
  await expect(captionFor(page, name).locator("[data-shop-mark]")).toHaveCount(1);
}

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

/** The menu's words where there is nothing to press (quick 261226-svh). */
const stateWords = (menu: Locator) => menu.locator("[data-rack-shop-state]");

async function closeMenu(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

test.describe("Make public without the premium mark (UI E11)", () => {
  test.beforeEach(async ({ page }) => {
    await quietRack(page);
  });

  test("mp1. a private board offers Board is private - Make public…; Keep Private changes nothing; Make Public puts it in the Shop for good, and the menu then says Board is public in words that can't be pressed", async ({
    page,
  }) => {
    await openRack(page);
    await expect(captionLine(page, FIRST.name)).toHaveText(lastTouched(FIRST));
    await expectCaptionPrivate(page, FIRST.name);

    let menu = await openMenu(page, FIRST.name);
    // Rename, Duplicate, Save board as file…, the Shop row, then Delete — whatever Move rows stand above them.
    const rows = await menu.getByRole("menuitem").allTextContents();
    expect(rows.filter((row) => !/Move/.test(row)).map((row) => row.trim())).toEqual([
      "Rename",
      "Duplicate",
      RACK_COPY.saveAsFile,
      SHOP_COPY.rack.makePublicDots,
      "Delete",
    ]);
    await expect(menu.getByRole("menuitemcheckbox")).toHaveText(["Lock board"]);
    await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots }).click();

    const confirm = page.locator("[data-make-public-dialog]");
    await expect(confirm).toBeVisible();
    await expect(confirm.getByRole("heading")).toHaveText(SHOP_COPY.rack.confirmTitle(FIRST.name));
    await expect(confirm).toContainText(SHOP_COPY.rack.confirmBody);
    await confirm.getByRole("button", { name: SHOP_COPY.rack.keepPrivate }).click();
    await expect(confirm).toHaveCount(0);
    await expect(captionLine(page, FIRST.name)).toHaveText(lastTouched(FIRST));
    await expectCaptionPrivate(page, FIRST.name);

    menu = await openMenu(page, FIRST.name);
    await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots }).click();
    await page.locator("[data-make-public-dialog]").getByRole("button", { name: SHOP_COPY.rack.confirmAction }).click();
    await expect(page.locator("[data-make-public-dialog]")).toHaveCount(0, SERVER);
    await expectCaptionShop(page, FIRST.name, FIRST, SHOP_COPY.mark.public, SERVER);

    // One-way: the menu says the board is public, in words that name the lock row's group, and offers no press.
    menu = await openMenu(page, FIRST.name);
    await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
    const state = stateWords(menu);
    await expect(state).toHaveText(SHOP_COPY.rack.isPublic);
    await expect(menu.getByRole("group", { name: SHOP_COPY.rack.isPublic, exact: true }).getByRole("menuitemcheckbox")).toHaveText(["Lock board"]);
    await expect(menu.getByRole("menuitemcheckbox")).toHaveText(["Lock board"]);
    await state.click();
    await expect(menu).toBeVisible();
    await expect(state).toHaveText(SHOP_COPY.rack.isPublic);

    // The arrow keys walk every row and never stop on the words.
    if (test.info().project.name === "desktop") {
      const count = await menu.locator("[role^=menuitem]").count();
      const stops = new Set<string>();
      for (let press = 0; press < count + 2; press++) {
        await page.keyboard.press("ArrowDown");
        const stop = await page.evaluate(() => {
          const focused = document.activeElement;
          return { role: focused?.getAttribute("role") ?? "", words: focused?.textContent ?? "", state: focused?.closest("[data-rack-shop-state]") !== null };
        });
        expect(stop.state).toBe(false);
        expect(stop.role).toMatch(/^menuitem/);
        stops.add(stop.words);
      }
      expect(stops.size).toBe(count);
      expect([...stops]).not.toContain(SHOP_COPY.rack.isPublic);
    }
    await closeMenu(page);
  });

  test("mp2. a rude name is sent to Rename with the refusal line and the name selected; renamed, the board goes public", async ({
    page,
  }) => {
    await openRack(page);
    let menu = await openMenu(page, FIRST.name);
    await menu.getByRole("menuitem", { name: "Rename" }).click();
    const rename = page.getByRole("dialog", { name: "Rename board" });
    await rename.getByLabel("Board name").fill("Sh1t Stick");
    await rename.getByRole("button", { name: "Save" }).click();
    await expect(rename).toHaveCount(0, SERVER);
    // A private board's name is its shaper's own business: the rename lands.
    await expect(captionFor(page, "Sh1t Stick")).toBeVisible(SERVER);

    menu = await openMenu(page, "Sh1t Stick");
    await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots }).click();
    await page.locator("[data-make-public-dialog]").getByRole("button", { name: SHOP_COPY.rack.confirmAction }).click();
    await expect(page.locator("[data-make-public-dialog]")).toHaveCount(0, SERVER);

    const again = page.getByRole("dialog", { name: "Rename board" });
    await expect(again).toBeVisible(SERVER);
    await expect(again.getByText(SHOP_COPY.blockedName, { exact: true })).toBeVisible();
    const field = again.getByLabel("Board name");
    await expect(field).toHaveValue("Sh1t Stick");
    await expect(field).toBeFocused();
    expect(
      await field.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd, input.value.length]),
    ).toEqual([0, "Sh1t Stick".length, "Sh1t Stick".length]);
    // Nothing went public: the caption (behind the open box, so read without its role) keeps its plain line.
    await expect(page.locator("[data-rack-caption-line]")).toHaveText(lastTouched(FIRST));

    await field.fill("Shortboard Two");
    await again.getByRole("button", { name: "Save" }).click();
    await expect(again).toHaveCount(0, SERVER);
    await expect(captionFor(page, "Shortboard Two")).toBeVisible(SERVER);

    menu = await openMenu(page, "Shortboard Two");
    await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots }).click();
    await page.locator("[data-make-public-dialog]").getByRole("button", { name: SHOP_COPY.rack.confirmAction }).click();
    await expect(page.locator("[data-make-public-dialog]")).toHaveCount(0, SERVER);
    await expectCaptionShop(page, "Shortboard Two", FIRST, SHOP_COPY.mark.public, SERVER);
  });
});

test.describe("Make public with the premium mark (UI E12)", () => {
  test.beforeEach(async ({ page }) => {
    await quietRack(page);
    await brandStandIn(page, "wide");
  });

  test("mp3. a premium shaper's row goes both ways: Board is private - Make public, Board is public - Make private, and back again", async ({
    page,
  }) => {
    await openRack(page);
    let menu = await openMenu(page, FIRST.name);
    await expect(menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots })).toHaveCount(0);
    await expect(stateWords(menu)).toHaveCount(0);
    const row = menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublic, exact: true });
    await expect(row).toHaveText(SHOP_COPY.rack.makePublic);
    await expect(row.locator("svg")).toHaveCount(0);
    await expect(menu.getByRole("menuitemcheckbox")).toHaveText(["Lock board"]);
    await row.click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expectCaptionShop(page, FIRST.name, FIRST, SHOP_COPY.mark.public, SERVER);

    menu = await openMenu(page, FIRST.name);
    const back = menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePrivate, exact: true });
    await expect(back).toHaveText(SHOP_COPY.rack.makePrivate);
    await expect(back.locator("svg")).toHaveCount(0);
    await expect(stateWords(menu)).toHaveCount(0);
    await expect(menu.getByRole("menuitemcheckbox")).toHaveText(["Lock board"]);
    await back.click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expectCaptionPrivate(page, FIRST.name, SERVER);
    await expect(captionLine(page, FIRST.name)).toHaveText(lastTouched(FIRST), SERVER);

    menu = await openMenu(page, FIRST.name);
    await expect(menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublic, exact: true })).toHaveCount(1);
    await closeMenu(page);
  });

  test("mp4. a board the founder hid says so on its caption and offers no Shop row, even to a premium shaper", async ({
    page,
  }, testInfo) => {
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await expectCaptionShop(page, HIDDEN.name, HIDDEN, SHOP_COPY.mark.hidden);
    const menu = await openMenu(page, HIDDEN.name);
    await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
    await expect(stateWords(menu)).toHaveCount(0);
    await closeMenu(page);
  });
});

test.describe("how much of the private allowance is used (Phase 27, D-29)", () => {
  const countLine = (page: Page) => page.locator("[data-rack-private-count]");
  /** The same words as the second line of the menu's Shop row (quick 261226-svh, D-02). */
  const menuCount = (menu: Locator) => menu.locator("[data-rack-make-public] [data-rack-menu-private-count]");
  const words = (used: number) => RACK_COPY.privateUsed(used, LIMITS.low.privateBoards);

  test.beforeEach(async ({ page }) => {
    await quietRack(page);
  });

  test("mp8. on the plan that counts them the heading and the menu's row say how many private boards are used, a count over the allowance included, and the number moves with the press", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await asShaper(page, "low");
    await page.goto(`${RACK_STAND_IN_ROUTE}?boards=3`);
    await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(3, SERVER);
    await expect(countLine(page)).toHaveText(words(3));
    // A picture for the founder's look, only when asked for.
    if (process.env.LOOK_SHOTS) {
      await page.screenshot({ path: join(process.env.LOOK_SHOTS, `count-${test.info().project.name}.png`), animations: "disabled" });
    }

    let menu = await openMenu(page, FIRST.name);
    await expect(menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublic })).toHaveCount(1);
    await expect(menuCount(menu)).toHaveText(words(3));
    await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublic }).click();
    await expect(countLine(page)).toHaveText(words(2));
    await expectCaptionShop(page, FIRST.name, FIRST, SHOP_COPY.mark.public, SERVER);

    menu = await openMenu(page, FIRST.name);
    await expect(menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePrivate })).toHaveCount(1);
    await expect(menuCount(menu)).toHaveText(words(2));
    await expect(countLine(page)).toHaveText(words(2));
    // The number moves before the save has landed; the rack is not opened again until it has.
    const saved = page.waitForResponse((response) => response.request().method() === "POST" && response.ok(), SERVER);
    await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePrivate }).click();
    await expect(countLine(page)).toHaveText(words(3));
    await expectCaptionPrivate(page, FIRST.name, SERVER);
    await (await saved).finished();

    // Sixteen boards, one of them hidden by the founder: that one is a public board he hid, so fifteen are private.
    await openRack(page);
    await expect(countLine(page)).toHaveText(words(COUNT - 1));
    menu = await openMenu(page, FIRST.name);
    await expect(menuCount(menu)).toHaveText(words(COUNT - 1));
    await closeMenu(page);

    // On one line of its own piece, inside the window, at every width a phone or a window has.
    const view = page.viewportSize()!;
    for (const width of view.width < 820 ? [view.width, 360] : [view.width, 1024, 820]) {
      await page.setViewportSize({ width, height: view.height });
      const box = await countLine(page).boundingBox();
      if (!box) throw new Error("no box for the count");
      expect(box.height, `${width}`).toBeLessThanOrEqual(17.5);
      expect(box.x, `${width}`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${width}`).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), `${width}`).toBe(width);
    }
  });

  test("mp9. nobody else reads a count: the free plan, the top plan, a visitor, and the site with nothing picked", async ({ page }) => {
    test.setTimeout(120_000);
    const quiet = async (what: string) => {
      await openRack(page);
      await expect(page.getByRole("heading", { name: RACK_COPY.heading })).toBeVisible();
      await expect(countLine(page), what).toHaveCount(0);
      const menu = await openMenu(page, FIRST.name);
      await expect(menu.getByRole("menuitem", { name: RACK_COPY.saveAsFile }), what).toBeVisible();
      await expect(menu.locator("[data-rack-menu-private-count]"), what).toHaveCount(0);
      await closeMenu(page);
    };
    await quiet("nothing picked");
    await asVisitor(page, "low");
    await quiet("a visitor");
    await asShaper(page, "free");
    await quiet("the free plan");
    await asShaper(page, "high");
    await quiet("the top plan");
    await tierView(page, "live-interim");
    await quiet("interim");
  });
});

test.describe("the caption marks (UI E16, D-24)", () => {
  test.beforeEach(async ({ page }) => {
    await quietRack(page);
  });

  test("mp5. without the premium mark a hidden board shows the crossed eye and no row", async ({ page }, testInfo) => {
    await openRack(page);
    await turnBoard(page, testInfo.project.name, HIDDEN.id);
    await expectCaptionShop(page, HIDDEN.name, HIDDEN, SHOP_COPY.mark.hidden);
    const menu = await openMenu(page, HIDDEN.name);
    await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
    await expect(stateWords(menu)).toHaveCount(0);
    await closeMenu(page);
  });

  test("mp6. a copy's caption says Last touched alone, then Started from Fish on its own line, and grows by that one line", async ({
    page,
  }, testInfo) => {
    await openRack(page);
    // A plain board (board 1, turned on arrival): the date line alone, no Started from line.
    await expect(captionLine(page, FIRST.name)).toHaveText(lastTouched(FIRST));
    await expect(captionLine(page, FIRST.name)).toHaveAttribute("title", lastTouched(FIRST));
    await expect(startedFromLine(page, FIRST.name)).toHaveCount(0);
    const plain = await captionFor(page, FIRST.name).boundingBox();
    if (!plain) throw new Error("no box for the first board's caption");

    await turnBoard(page, testInfo.project.name, COPY.id);
    const line = captionLine(page, COPY.name);
    await expect(line).toHaveText(lastTouched(COPY));
    await expect(line).toHaveAttribute("title", lastTouched(COPY));
    const started = startedFromLine(page, COPY.name);
    const words = SHOP_COPY.rack.captionStartedFrom("Fish");
    await expect(started).toHaveText(words);
    await expect(started).toHaveAttribute("title", words);

    // In the date line's own small muted type, directly beneath it.
    const typeOf = (el: Element) => {
      const style = getComputedStyle(el);
      return { size: style.fontSize, weight: style.fontWeight, color: style.color };
    };
    expect(await started.evaluate(typeOf)).toEqual(await line.evaluate(typeOf));
    const lineBox = await line.boundingBox();
    const startedBox = await started.boundingBox();
    if (!lineBox || !startedBox) throw new Error("no box for the caption's lines");
    expect(startedBox.y).toBeGreaterThanOrEqual(lineBox.y + lineBox.height - 0.5);

    // One line more: the plain caption's height plus a 4-dot gap and a 16.8-dot line.
    const copy = await captionFor(page, COPY.name).boundingBox();
    if (!copy) throw new Error("no box for the copy's caption");
    expect(Math.abs(copy.height - (plain.height + 20.8))).toBeLessThanOrEqual(0.5);
    // Never wrapped, cut with an ellipsis if the name alone is too long.
    expect(await started.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe("nowrap");
    expect(await started.evaluate((el) => getComputedStyle(el).textOverflow)).toBe("ellipsis");
  });

  test("mp7. the iPhone's rack with the copy on it keeps its 306-dot drawing and keeps 21 dots more under it, and turning the copy moves nothing", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "iphone", "the standing guard is the iPhone 14 page's (UI-SPEC §3)");
    await openRack(page);
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("no viewport");
    const heading = await page.getByRole("heading", { name: "Shape a New Board" }).boundingBox();
    if (!heading) throw new Error("no box for Shape a New Board");
    const chrome = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--rack-swipe-chrome-phone")),
    );
    expect(chrome).toBe(306);
    const drawn = await page.evaluate(() => {
      const box = document.querySelector<HTMLElement>("[data-rack-scroller]");
      if (!box) throw new Error("no rack on the page");
      return box.clientHeight - 40;
    });
    expect(Math.abs(viewport.height - drawn - chrome)).toBeLessThanOrEqual(1.5);
    // A rack holding a copy keeps 21 dots for its Started from line under the caption (quick 261214-kh4), so Shape a New
    // Board sits that much lower — and the boards draw exactly as tall.
    expect(Math.abs(heading.y + heading.height - drawn - chrome - SWIPE_STARTED_FROM_LINE)).toBeLessThanOrEqual(1.5);

    // The copy's caption, turned, leaves the page exactly as tall.
    await turnBoard(page, testInfo.project.name, COPY.id);
    await expect(startedFromLine(page, COPY.name)).toContainText(SHOP_COPY.rack.captionStartedFrom("Fish"));
    const after = await page.getByRole("heading", { name: "Shape a New Board" }).boundingBox();
    if (!after) throw new Error("no box for Shape a New Board");
    expect(Math.abs(after.y + after.height - (heading.y + heading.height))).toBeLessThanOrEqual(1.5);
  });
});

/**
 * Pictures for the founder's look (quick 261226-svh): the whole window with the first board's menu open, one per case, on a
 * computer and an iPhone, saved in the folder `LOOK_SHOTS` names. A plan that can't be read has no stand-in, so it has no
 * picture: it is drawn as the live site's public board is.
 */
test.describe("the menu, pictured (only when LOOK_SHOTS is set)", () => {
  const SHOTS: { name: string; plan: "free" | "low" | "high" | null; public: boolean; words: string }[] = [
    { name: "1-live-site-private-board", plan: null, public: false, words: SHOP_COPY.rack.makePublicDots },
    { name: "2-live-site-public-board", plan: null, public: true, words: SHOP_COPY.rack.isPublic },
    { name: "3-good-private-board", plan: "low", public: false, words: SHOP_COPY.rack.makePublic },
    { name: "4-good-public-board", plan: "low", public: true, words: SHOP_COPY.rack.makePrivate },
    { name: "5-fair-public-board-padlocked", plan: "free", public: true, words: SHOP_COPY.rack.makePrivate },
    { name: "6-epic-private-board", plan: "high", public: false, words: SHOP_COPY.rack.makePublic },
    { name: "7-epic-public-board", plan: "high", public: true, words: SHOP_COPY.rack.makePrivate },
  ];

  for (const shot of SHOTS) {
    test(`mp10. a picture of the menu: ${shot.name}`, async ({ page }, testInfo) => {
      const folder = process.env.LOOK_SHOTS;
      test.skip(!folder, "pictures only on request");
      test.skip(testInfo.project.name === "android", "a computer and an iPhone");
      test.setTimeout(240_000);
      await hideDevBadge(page);
      await quietRack(page);
      if (shot.plan) await asShaper(page, shot.plan);
      await page.goto(`${RACK_STAND_IN_ROUTE}?boards=3`);
      await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(3, SERVER);
      if (shot.public) {
        // Whatever the plan, the first press of the Shop row makes the board public; without private boards its box asks first.
        const first = await openMenu(page, FIRST.name);
        await first.locator("[data-rack-make-public]").click();
        const confirm = page.locator("[data-make-public-dialog]");
        if (shot.plan === null || shot.plan === "free") await confirm.getByRole("button", { name: SHOP_COPY.rack.confirmAction }).click();
        await expect(confirm).toHaveCount(0, SERVER);
        await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
      }
      const menu = await openMenu(page, FIRST.name);
      await expect(menu).toContainText(shot.words);
      await menu.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
      const box = (await menu.boundingBox())!;
      console.log(`[mp10] ${shot.name}-${testInfo.project.name} ${[box.x, box.y, box.width, box.height].map((n) => n.toFixed(1)).join(" ")}`);
      await page.screenshot({ path: join(folder!, `${shot.name}-${testInfo.project.name}.png`), animations: "disabled" });
    });
  }
});
