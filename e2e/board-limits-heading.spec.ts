import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { BOARD_LOCK_COPY } from "../components/design/board-lock-copy";
import { LIMIT_COPY, copyAskWords, copyWindowWords, overLineWords, publicAskWords, type AskWords } from "../components/limits/limit-copy";
import { RACK_COPY, rackHeadingFor, rackHeadingLine, type RackHeading, type RackKind } from "../components/setup/rack-config";
import { roomOf } from "../lib/entitlements/board-limits";
import { LIMITS, type TierId } from "../lib/entitlements/tier-table";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { IN_PROGRESS_KEY } from "../lib/models/rack-order";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { practiceCounts } from "./helpers/limits";
import { asShaper, asUnreadable, asVisitor } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { settled } from "./helpers/settings";
import { tierView } from "./helpers/tier";

/**
 * The Board Rack's count against the plan, and the two presses that ask first (Phase 28, plan 28-07; D-05, D-08, D-11,
 * D-13, D-15, D-16, D-20).
 *
 * The suite is signed out and has no database. `asShaper` plays a signed-in shaper on a plan, and the boards on the
 * practice rack are the shaper's own: `?boards=N` is how many are saved. The page counts them against the plan only when
 * the practice counts are set too (`practiceCounts`), so every other walk of this rack still reads today's line.
 *
 * Every word checked here is read from the file the page itself reads, never typed into the spec.
 */

/** A page's first draw, and any press that asks the server: on a busy dev server both take a while. */
const SERVER = { timeout: 90_000 };

const overLine = (page: Page) => page.locator("[data-rack-over-line]");
const headingRow = (page: Page) => page.getByRole("heading", { name: RACK_COPY.heading, exact: true }).locator("..");

/** Which rack this project's pointer gets: a mouse the hover rack, a finger the swipe rack. */
const rackKind = (): RackKind => (test.info().project.name === "desktop" ? "hover" : "swipe");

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

/** The practice rack with `count` saved boards, and `unsaved` more standing in front of them. */
async function openRack(page: Page, count: number, unsaved = 0) {
  await page.goto(`${RACK_STAND_IN_ROUTE}?boards=${count}`);
  await expect(page.locator("[data-rack-board]")).toHaveCount(count + unsaved, SERVER);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(count + unsaved, SERVER);
}

/** The heading a shaper on `tier` with `saved` boards should read. */
const headingOf = (tier: TierId, saved: number, boardsOnRack = saved): RackHeading =>
  rackHeadingFor({ limits: LIMITS[tier], tier, savedOnRack: saved, savedElsewhere: 0, boardsOnRack, kind: rackKind() });

/** The one of the heading's two lines that this pointer shows. */
async function expectHeading(page: Page, words: string) {
  const shown = headingRow(page).locator("p").first().locator("span").filter({ visible: true });
  await expect(shown).toHaveText(words);
}

/** The heading's count and the whole page say no larger number in front of a smaller one (D-20). */
async function expectNoOverCount(page: Page) {
  const said = await page.locator("[data-rack-block]").innerText();
  for (const [phrase, before, after] of said.matchAll(/(\d+) of (\d+) boards/g)) {
    expect(Number(before), phrase).toBeLessThanOrEqual(Number(after));
  }
}

/** A picture for the founder's look, only when asked for. */
async function lookShot(page: Page, name: string) {
  if (!process.env.LOOK_SHOTS) return;
  await page.screenshot({ path: join(process.env.LOOK_SHOTS, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

/** The practice rack's first two boards: private, like every one of its boards until a walk changes one. */
const [FIRST, SECOND] = standInRackRows(2);

const captionFor = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });
/** The Shop's mark after a caption's name: the globe for a public board, the Private tag for a private one. */
const captionMark = (page: Page, name: string, words: string) => captionFor(page, name).getByRole("img", { name: words });
const shopRow = (menu: Locator) => menu.locator("[data-rack-make-public]");
const askBox = (page: Page) => page.locator("[data-ask-first]");
const limitWindow = (page: Page) => page.locator("[data-board-limit]");

async function openMenu(page: Page, name: string) {
  const menu = page.getByRole("menu");
  // The menu a press has just closed stays in the page while it fades: waited out, so the rows below are the new menu's.
  await expect(menu).toHaveCount(0);
  // A press that lands while the rack is still drawing itself again is lost, so the menu is asked for until it is there.
  await expect(async () => {
    if (!(await menu.isVisible())) await page.getByRole("button", { name: `Board actions for ${name}` }).click();
    await expect(menu).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
  return menu;
}

async function pressDuplicate(page: Page, name: string) {
  const menu = await openMenu(page, name);
  await menu.getByRole("menuitem", { name: LIMIT_COPY.duplicate, exact: true }).click();
}

/** Presses the row that goes both ways on a private board. */
async function pressMakePublic(page: Page, name: string) {
  const menu = await openMenu(page, name);
  await expect(shopRow(menu)).toContainText(SHOP_COPY.rack.makePublic);
  await shopRow(menu).click();
}

/** Turns a board so its caption shows: a finger's rack brings a focused board to the middle; a mouse rests on it. */
async function turnBoard(page: Page, key: string) {
  const button = page.locator(`[data-rack-board="${key}"]`);
  if (rackKind() === "hover") {
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw new Error(`no box for board ${key}`);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
  } else {
    await button.focus();
  }
  await expect(page.locator(`[data-rack-art="${key}"]`)).toHaveAttribute("data-turn", "90");
}

/** The ask-first box with these words, open and settled, its two buttons named, and the focus never on the one that acts. */
async function expectAsk(page: Page, kind: "copy" | "public", words: AskWords): Promise<Locator> {
  const box = page.locator(`[data-ask-first="${kind}"]`);
  await expect(box).toBeVisible();
  await settled(box);
  await expect(askBox(page)).toHaveCount(1);
  await expect(box.getByRole("heading")).toHaveText(words.title);
  await expect(box).toContainText(words.body);
  await expect(box.locator("[data-ask-first-cancel]")).toHaveText(words.cancel);
  await expect(box.locator("[data-ask-first-confirm]")).toHaveText(words.confirm);
  await expect(box.locator("[data-ask-first-confirm]")).not.toBeFocused();
  return box;
}

/** Every Server Action the page asks for from here on: a save, a copy, a change of visibility. */
function countAsks(page: Page): { made: number } {
  const asks = { made: 0 };
  page.on("request", (request) => {
    if (request.method() === "POST" && request.headers()["next-action"] !== undefined) asks.made += 1;
  });
  return asks;
}

test.describe("the heading counts the saved boards against the plan (D-05)", () => {
  const COUNTED: { tier: TierId; saved: number; starts: string }[] = [
    { tier: "free", saved: 2, starts: "2 of 3 boards" },
    { tier: "free", saved: 3, starts: "3 of 3 boards" },
    { tier: "low", saved: 12, starts: "12 of 25 boards" },
    { tier: "high", saved: 37, starts: "37 boards" },
    { tier: "high", saved: 94, starts: "94 of 100 boards" },
  ];

  for (const [i, { tier, saved, starts }] of COUNTED.entries()) {
    test(`blh${i + 1}. ${tier}, ${saved} saved: the heading reads "${starts}" and no other line is drawn`, async ({ page }) => {
      test.setTimeout(180_000);
      await quietRack(page);
      await asShaper(page, tier);
      await practiceCounts(page, { saved });
      await openRack(page, saved);
      const { line } = headingOf(tier, saved);
      expect(line.startsWith(starts)).toBe(true);
      await expectHeading(page, line);
      await expect(overLine(page)).toHaveCount(0);
      // The private count stands beside it on the plan that counts private boards apart, and nowhere else (Phase 27, D-29).
      await expect(page.locator("[data-rack-private-count]")).toHaveCount(tier === "low" ? 1 : 0);
      await lookShot(page, `heading-${tier}-${saved}`);
    });
  }

  test("blh6. a board not saved yet stands on the rack and is not in the number (D-16)", async ({ page }) => {
    test.setTimeout(180_000);
    await quietRack(page);
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 2 });
    await openRack(page, 2);
    await page.getByRole("button", { name: new RegExp(BOARD_PRESETS[0].name) }).last().click();
    await page.waitForURL(/\/design\/outline/, SERVER);
    // The open board is kept in the browser a moment after it opens; the rack below shows it once it is.
    await expect(async () => {
      await openRack(page, 2, 1);
    }).toPass(SERVER);
    await expect(page.locator("[data-rack-board]").first()).toHaveAttribute("data-rack-board", IN_PROGRESS_KEY);
    const { line } = headingOf("free", 2, 3);
    expect(line.startsWith("2 of 3 boards")).toBe(true);
    await expectHeading(page, line);
    await expect(overLine(page)).toHaveCount(0);
  });
});

test.describe("more boards than the plan saves (D-11, D-15, D-20)", () => {
  test("blh7. the free plan holding 12: the plain count, one calm line with see plans as a link, and every board still on the rack with its whole menu", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await quietRack(page);
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 12 });
    await openRack(page, 12);

    const { line } = headingOf("free", 12);
    expect(line.startsWith("12 boards")).toBe(true);
    await expectHeading(page, line);
    const words = overLineWords(roomOf("free", LIMITS.free, { saved: 12, private: 0 }));
    await expect(overLine(page)).toHaveText(words.text);
    const link = overLine(page).locator("[data-rack-over-see-plans]");
    await expect(link).toHaveText(words.linkWords ?? "");
    await expect(link).toHaveAttribute("href", PRICING_ROUTE);
    await expect(overLine(page).getByRole("link")).toHaveCount(1);
    await expectNoOverCount(page);
    await lookShot(page, "heading-over");

    // A board over the number is a board like any other (D-12): nothing on its menu is missing or greyed.
    await page.getByRole("button", { name: /^Board actions for / }).first().click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    for (const name of ["Rename", "Duplicate", RACK_COPY.saveAsFile, "Delete"]) {
      const row = menu.getByRole("menuitem", { name, exact: true });
      await expect(row).toBeVisible();
      await expect(row).not.toHaveAttribute("aria-disabled", "true");
    }
  });
});

test.describe("where nothing is counted, the heading is today's line", () => {
  const TODAY: { name: string; count: number; play: (page: Page) => Promise<void> }[] = [
    { name: "no count is known (as after a failed read of the board list)", count: 3, play: (page) => asShaper(page, "free") },
    {
      name: "the plan can't be read",
      count: 12,
      play: async (page) => {
        await asUnreadable(page);
        await practiceCounts(page, { saved: 12 });
      },
    },
    {
      name: "the time before charging starts",
      count: 12,
      play: async (page) => {
        await tierView(page, "live-interim");
        await brandStandIn(page, "wide");
        await practiceCounts(page, { saved: 12 });
      },
    },
    {
      name: "a visitor",
      count: 12,
      play: async (page) => {
        await asVisitor(page);
        await practiceCounts(page, { saved: 12 });
      },
    },
  ];

  for (const [i, { name, count, play }] of TODAY.entries()) {
    test(`blh${i + 8}. ${name}`, async ({ page }) => {
      test.setTimeout(180_000);
      await quietRack(page);
      await play(page);
      await openRack(page, count);
      await expectHeading(page, rackHeadingLine(count, rackKind()));
      await expect(overLine(page)).toHaveCount(0);
      await expect(page.locator("[data-rack-private-count]")).toHaveCount(0);
    });
  }
});

test.describe("Duplicate on a private board asks first where the copy would be public (D-13)", () => {
  for (const [i, tier] of (["low", "free"] as const).entries()) {
    test(`bla${i + 1}. ${tier}: the box says the copy will be in the Shop; Cancel asks the server nothing, and Duplicate asks for the copy`, async ({
      page,
    }) => {
      test.setTimeout(240_000);
      await quietRack(page);
      await asShaper(page, tier);
      await openRack(page, 3);
      const asks = countAsks(page);

      await pressDuplicate(page, FIRST.name);
      let box = await expectAsk(page, "copy", copyAskWords());
      if (tier === "low") await lookShot(page, "ask-copy");
      await box.locator("[data-ask-first-cancel]").click();
      await expect(askBox(page)).toHaveCount(0);
      expect(asks.made).toBe(0);
      await expect(page.locator("[data-rack-board]")).toHaveCount(3);
      await expect(captionFor(page, FIRST.name)).not.toContainText(RACK_COPY.duplicateFailed);

      await pressDuplicate(page, FIRST.name);
      box = await expectAsk(page, "copy", copyAskWords());
      expect(asks.made).toBe(0);
      await box.locator("[data-ask-first-confirm]").click();
      // The suite has nobody to copy for, so the copy is asked for and fails: the box stays open and says so.
      await expect(box).toContainText(RACK_COPY.duplicateFailed, SERVER);
      expect(asks.made).toBe(1);
      await expect(box.locator("[data-ask-first-confirm]")).toBeEnabled();
      await box.locator("[data-ask-first-cancel]").click();
      await expect(askBox(page)).toHaveCount(0);
    });
  }

  test("bla3. a public board's copy goes straight through, with no box", async ({ page }) => {
    test.setTimeout(240_000);
    await quietRack(page);
    await asShaper(page, "low");
    await openRack(page, 3);
    await pressMakePublic(page, FIRST.name);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
    await pressDuplicate(page, FIRST.name);
    await expect(captionFor(page, FIRST.name)).toContainText(RACK_COPY.duplicateFailed, SERVER);
    await expect(askBox(page)).toHaveCount(0);
  });

  test("bla4. the top plan's copies stay private, so nothing is asked", async ({ page }) => {
    test.setTimeout(180_000);
    await quietRack(page);
    await asShaper(page, "high");
    await openRack(page, 3);
    await pressDuplicate(page, FIRST.name);
    await expect(captionFor(page, FIRST.name)).toContainText(RACK_COPY.duplicateFailed, SERVER);
    await expect(askBox(page)).toHaveCount(0);
  });

  test("bla5. before charging starts neither press asks anything, on a rack over every number", async ({ page }) => {
    test.setTimeout(240_000);
    await quietRack(page);
    await tierView(page, "live-interim");
    await brandStandIn(page, "wide");
    await openRack(page, 6);
    await pressDuplicate(page, FIRST.name);
    await expect(captionFor(page, FIRST.name)).toContainText(RACK_COPY.duplicateFailed, SERVER);
    await expect(askBox(page)).toHaveCount(0);
    await pressMakePublic(page, FIRST.name);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
    await expect(askBox(page)).toHaveCount(0);
  });

  test("bla6. a full rack: the box comes before the server is asked, and the server still refuses, in the window worded for a copy", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await quietRack(page);
    await asShaper(page, "free");
    await practiceCounts(page, { saved: LIMITS.free.savedBoards });
    await openRack(page, 3);
    const asks = countAsks(page);

    await pressDuplicate(page, FIRST.name);
    const box = await expectAsk(page, "copy", copyAskWords());
    await expect(limitWindow(page)).toHaveCount(0);
    expect(asks.made).toBe(0);
    await box.locator("[data-ask-first-confirm]").click();

    const refused = page.locator('[data-board-limit="copy"]');
    await expect(refused).toBeVisible(SERVER);
    await expect(askBox(page)).toHaveCount(0);
    const words = copyWindowWords(roomOf("free", LIMITS.free, { saved: LIMITS.free.savedBoards, private: 0 }), FIRST.name);
    await expect(refused.locator("[data-board-limit-body]")).toHaveText(words.body);
    await expect(refused.locator("[data-board-limit-not-now]")).toBeFocused();
    await refused.locator("[data-board-limit-not-now]").click();
    await expect(limitWindow(page)).toHaveCount(0);
    await expect(askBox(page)).toHaveCount(0);
    await expect(page.locator("[data-rack-board]")).toHaveCount(3);
  });
});

test.describe("Make Public asks first only when it couldn't be made private again (D-08)", () => {
  const KEPT = LIMITS.low.privateBoards;

  test("blp1. over the plan's private number: Cancel changes nothing, Make Public makes it public; at the number the next one switches at once", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await quietRack(page);
    await asShaper(page, "low");
    await openRack(page, KEPT + 1);
    const asks = countAsks(page);
    const words = publicAskWords(KEPT + 1, KEPT, "low", FIRST.name);
    expect(words.body).toContain(String(KEPT + 1));

    await pressMakePublic(page, FIRST.name);
    let box = await expectAsk(page, "public", words);
    await lookShot(page, "ask-public");
    await box.locator("[data-ask-first-cancel]").click();
    await expect(askBox(page)).toHaveCount(0);
    expect(asks.made).toBe(0);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.private)).toBeVisible();

    await pressMakePublic(page, FIRST.name);
    box = await expectAsk(page, "public", words);
    await box.locator("[data-ask-first-confirm]").click();
    await expect(askBox(page)).toHaveCount(0, SERVER);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
    expect(asks.made).toBe(1);

    // Now at the number: the second board switches at once.
    await turnBoard(page, SECOND.id);
    await pressMakePublic(page, SECOND.name);
    await expect(captionMark(page, SECOND.name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
    await expect(askBox(page)).toHaveCount(0);
  });

  test("blp2. a name the Shop can't show: the box gives way to Rename, with the reason in it", async ({ page }) => {
    test.setTimeout(300_000);
    await quietRack(page);
    await asShaper(page, "low");
    await openRack(page, KEPT + 1);
    const menu = await openMenu(page, FIRST.name);
    await menu.getByRole("menuitem", { name: "Rename" }).click();
    const rename = page.getByRole("dialog", { name: "Rename board" });
    await rename.getByLabel("Board name").fill("Sh1t Stick");
    await rename.getByRole("button", { name: "Save" }).click();
    await expect(rename).toHaveCount(0, SERVER);
    await expect(captionFor(page, "Sh1t Stick")).toBeVisible(SERVER);

    await pressMakePublic(page, "Sh1t Stick");
    const box = await expectAsk(page, "public", publicAskWords(KEPT + 1, KEPT, "low", "Sh1t Stick"));
    await box.locator("[data-ask-first-confirm]").click();
    await expect(rename.getByText(SHOP_COPY.blockedName, { exact: true })).toBeVisible(SERVER);
    await expect(askBox(page)).toHaveCount(0);
    await expect(rename.getByLabel("Board name")).toBeFocused();
  });

  test("blp3. a plan with no private boards keeps its own one-way box", async ({ page }) => {
    test.setTimeout(180_000);
    await quietRack(page);
    await asShaper(page, "free");
    await openRack(page, KEPT + 1);
    const menu = await openMenu(page, FIRST.name);
    await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots }).click();
    await expect(page.locator("[data-make-public-dialog]")).toBeVisible();
    await expect(askBox(page)).toHaveCount(0);
  });
});

test("blk1. at a full rack a locked board can still make room: its menu offers Unlock, and once unlocked it can be deleted", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await quietRack(page);
  await asShaper(page, "free");
  await practiceCounts(page, { saved: LIMITS.free.savedBoards });
  await openRack(page, LIMITS.free.savedBoards);
  const padlock = captionFor(page, FIRST.name).getByRole("img", { name: BOARD_LOCK_COPY.padlock });
  const lockRow = (menu: Locator) => menu.getByRole("menuitemcheckbox");
  const deleteRow = (menu: Locator) => menu.getByRole("menuitem", { name: "Delete", exact: true });

  let menu = await openMenu(page, FIRST.name);
  await expect(lockRow(menu)).toHaveText(BOARD_LOCK_COPY.lockBoard);
  await lockRow(menu).click();
  await expect(padlock).toBeVisible(SERVER);

  // Locked: Delete is greyed, and the ticked row beside it is the way to unlock.
  menu = await openMenu(page, FIRST.name);
  await expect(deleteRow(menu)).toHaveAttribute("aria-disabled", "true");
  await expect(lockRow(menu)).toHaveText(BOARD_LOCK_COPY.boardLocked);
  await expect(lockRow(menu)).toBeChecked();
  await expect(lockRow(menu)).not.toHaveAttribute("aria-disabled", "true");
  await lockRow(menu).click();
  await expect(padlock).toHaveCount(0, SERVER);

  menu = await openMenu(page, FIRST.name);
  await expect(deleteRow(menu)).not.toHaveAttribute("aria-disabled", "true");
  await deleteRow(menu).click();
  await expect(page.getByRole("alertdialog")).toContainText(FIRST.name);
});

/**
 * The heading, the over line and both boxes on a phone. Three sizes, each set by hand on the two phone projects, so the
 * finger-sized controls of a touch device are what is measured.
 */
test.describe("on a phone, upright and on its side", () => {
  const SIZES = [
    { name: "a small phone upright", width: 360, height: 740 },
    { name: "a phone upright", width: 390, height: 844 },
    { name: "a phone on its side", width: 844, height: 390 },
  ];
  type Size = (typeof SIZES)[number];

  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "a phone's sizes, measured with a phone's touch-sized controls");
  });

  /** No sideways scroll: the window and every scroller around the rack are pushed sideways, and none of them moves. The
   * swipe rack itself runs past the page's side margins on purpose, so an ancestor's own width says nothing. */
  async function expectNoSideways(page: Page) {
    const moved = await page.evaluate(() => {
      const out: string[] = [];
      let el: Element | null = document.querySelector("[data-rack-block]");
      if (!el) throw new Error("no rack on the page");
      for (; el; el = el.parentElement) {
        const before = el.scrollLeft;
        el.scrollLeft = before + 40;
        if (el.scrollLeft !== before) out.push(`${el.tagName} moved ${el.scrollLeft - before}`);
        el.scrollLeft = before;
      }
      return out;
    });
    expect(moved).toEqual([]);
  }

  /** Every line of an element's own words stands whole inside the screen, read from the drawn text and not its box. */
  async function expectWhole(words: Locator, width: number) {
    const lines = await words.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return Array.from(range.getClientRects()).map((rect) => ({ left: rect.left, right: rect.right }));
    });
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line.left).toBeGreaterThanOrEqual(0);
      expect(line.right).toBeLessThanOrEqual(width);
    }
    expect(await words.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }

  const headingLine = (page: Page) => headingRow(page).locator("p").first();

  /** A heading's count and its hint, on one line each at most: a number is never split from what it counts. */
  async function expectOneLine(words: Locator) {
    const tops = await words.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return Array.from(range.getClientRects())
        .filter((rect) => rect.width > 0)
        .map((rect) => Math.round(rect.top));
    });
    expect(new Set(tops).size).toBe(1);
  }

  /** The box inside the screen on every side, nothing cut off, and each of its two buttons whole and a thumb tall. */
  async function expectBoxFits(page: Page, opened: Locator, size: Size) {
    const box = await opened.boundingBox();
    if (!box) throw new Error("the box has no box");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height + 0.5);
    const fit = await opened.evaluate((el) => ({ across: el.scrollWidth - el.clientWidth, down: el.scrollHeight - el.clientHeight }));
    expect(fit.across).toBeLessThanOrEqual(1);
    expect(fit.down).toBeLessThanOrEqual(1);
    for (const control of ["cancel", "confirm"]) {
      const inside = await opened.locator(`[data-ask-first-${control}]`).boundingBox();
      if (!inside) throw new Error(`${control} has no box`);
      expect(inside.height, control).toBeGreaterThanOrEqual(44);
      expect(inside.x, control).toBeGreaterThanOrEqual(box.x);
      expect(inside.x + inside.width, control).toBeLessThanOrEqual(box.x + box.width + 0.5);
      expect(inside.y, control).toBeGreaterThanOrEqual(box.y);
      expect(inside.y + inside.height, control).toBeLessThanOrEqual(box.y + box.height + 0.5);
    }
    await expectNoSideways(page);
  }

  for (const size of SIZES) {
    const at = `${size.width}x${size.height}`;

    test(`blf1. ${size.name} (${size.width} by ${size.height}): the heading at a full rack, and with the private count beside it`, async ({
      page,
    }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width: size.width, height: size.height });
      await quietRack(page);
      await asShaper(page, "free");
      await practiceCounts(page, { saved: 3 });
      await openRack(page, 3);
      await expectHeading(page, headingOf("free", 3).line);
      await expectWhole(headingLine(page), size.width);
      await expectOneLine(headingLine(page));
      await expectNoSideways(page);
      await lookShot(page, `heading-free-3-${at}`);

      await asShaper(page, "low");
      await practiceCounts(page, { saved: 12 });
      await openRack(page, 12);
      await expectHeading(page, headingOf("low", 12).line);
      const privates = page.locator("[data-rack-private-count]");
      await expect(privates).toBeVisible();
      for (const words of [headingLine(page), privates]) {
        await expectWhole(words, size.width);
        await expectOneLine(words);
      }
      await expectNoSideways(page);
      await lookShot(page, `heading-low-12-${at}`);
    });

    test(`blf2. ${size.name} (${size.width} by ${size.height}): the over line wraps inside the screen, and its link takes a thumb`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width: size.width, height: size.height });
      await quietRack(page);
      await asShaper(page, "free");
      await practiceCounts(page, { saved: 12 });
      await openRack(page, 12);
      await expectHeading(page, headingOf("free", 12).line);
      await expect(overLine(page)).toHaveText(overLineWords(roomOf("free", LIMITS.free, { saved: 12, private: 0 })).text);
      await expectWhole(overLine(page), size.width);
      await expectNoSideways(page);
      await lookShot(page, `heading-over-${at}`);

      const link = overLine(page).locator("[data-rack-over-see-plans]");
      const box = await link.boundingBox();
      if (!box) throw new Error("the link has no box");
      expect(box.height).toBeGreaterThanOrEqual(44);
      // Its box overflows the line, so the line is no taller for it: every line of the sentence is the same step down.
      const { height, step } = await overLine(page).evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        step: Number.parseFloat(getComputedStyle(el).lineHeight),
      }));
      expect(Math.abs(height / step - Math.round(height / step))).toBeLessThanOrEqual(0.1);
      // And a thumb anywhere down that box reaches the link, never the rack under it or the heading above it.
      for (const along of [2, box.height / 2, box.height - 2]) {
        const hit = await page.evaluate(
          ([x, y]) => document.elementFromPoint(x, y)?.closest("[data-rack-over-see-plans]") !== null,
          [box.x + box.width / 2, box.y + along] as const,
        );
        expect(hit, `${along} dots down the link`).toBe(true);
      }
    });

    test(`blf3. ${size.name} (${size.width} by ${size.height}): each ask-first box is whole on the screen and both buttons take a thumb`, async ({
      page,
    }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width: size.width, height: size.height });
      await quietRack(page);
      await asShaper(page, "low");
      const kept = LIMITS.low.privateBoards;
      await openRack(page, kept + 1);

      await pressDuplicate(page, FIRST.name);
      const copy = await expectAsk(page, "copy", copyAskWords());
      await expectBoxFits(page, copy, size);
      await lookShot(page, `ask-copy-${at}`);
      await copy.locator("[data-ask-first-cancel]").click();
      await expect(askBox(page)).toHaveCount(0);

      await pressMakePublic(page, FIRST.name);
      const open = await expectAsk(page, "public", publicAskWords(kept + 1, kept, "low", FIRST.name));
      await expectBoxFits(page, open, size);
      await lookShot(page, `ask-public-${at}`);
      await open.locator("[data-ask-first-cancel]").click();
      await expect(askBox(page)).toHaveCount(0);
    });
  }
});
