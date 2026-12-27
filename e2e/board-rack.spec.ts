import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { RACK_COPY, rackHeadingLine } from "../components/setup/rack-config";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { drawnSpan, halfExtent } from "../lib/geometry/rack-art";
import {
  HOVER_ONE_ROW_HEIGHT,
  HOVER_ROW_BAND,
  HOVER_ROW_TOP_ROOM,
  HOVER_SLOT,
  HOVER_WORD_SIZE,
  hoverRackBlockWidth,
  hoverRackLayout,
  spineWordColumn,
} from "../lib/geometry/rack-layout";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { IN_PROGRESS_KEY } from "../lib/models/rack-order";
import { rackBoardFigures, rackModelsFromRows } from "../lib/models/rack-models";
import { RACK_STAND_IN_COPY_ID, RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { hideDevBadge } from "./helpers/dev-badge";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { freshPracticeRack } from "./helpers/practice-rack";
import { openAppSettings } from "./helpers/settings";

/**
 * The Board Rack on a computer (Phase 15, 15-06 — the phase's tracer): the shaper's boards standing
 * on their tails at one scale, the board under the cursor turning, the rested board's caption with
 * Open This Board, and a click opening the board exactly as the old cards did. Saved boards only
 * exist on the practice rack (`/test-rack`, 15-05) because this suite runs signed out with no
 * database; the real `/` only ever shows the unsaved board.
 *
 * The frame loop writes each board's current angle, in whole degrees, onto its drawing as
 * `data-turn`, so these checks read the turn the shaper sees rather than any internal state.
 */

/** The practice rack's boards, in the automatic order the rack shows them (newest first). */
const STAND_INS = standInRackRows(15);
/** Board `n` (1-based) on the practice rack. */
const board = (n: number) => STAND_INS[n - 1];

/** Every test's setup: the sign-in banner and the toolbar tip dismissed, and a practice rack of the
 * test's own, never arranged (its saves land in the dev server's memory — e2e/helpers/practice-rack.ts). */
async function dismissBannerAndTip(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await freshPracticeRack(page);
}

const boardButton = (page: Page, key: string) => page.locator(`[data-rack-board="${key}"]`);
const boardArt = (page: Page, key: string) => page.locator(`[data-rack-art="${key}"]`);
const captionFor = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });

/** Opens a rack page and waits until the rack has drawn every board. */
async function openRack(page: Page, path: string, count: number) {
  await page.goto(path);
  await expect(page.locator("[data-rack-board]")).toHaveCount(count);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(count);
}

/** The centre of a board's button, where the cursor goes to point at it. */
async function centreOf(page: Page, key: string) {
  const box = await boardButton(page, key).boundingBox();
  if (!box) throw new Error(`no box for board ${key}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Points at a board, then rests long enough for it to finish turning. The board is scrolled into
 * view first, as a shaper would: with every row at the tall height (quick 261208-ktp) a second row can
 * sit below the window's edge, where a pointer can't reach it. A board already in view doesn't move. */
async function restOn(page: Page, key: string) {
  await boardButton(page, key).scrollIntoViewIfNeeded();
  const { x, y } = await centreOf(page, key);
  await page.mouse.move(x, y, { steps: 8 });
  await expect(boardArt(page, key)).toHaveAttribute("data-turn", "90");
}

/** Every board button's top edge, rounded: one value per row. */
async function boardTops(page: Page) {
  return page
    .locator("[data-rack-board]")
    .evaluateAll((buttons) => buttons.map((button) => Math.round(button.getBoundingClientRect().top)));
}

/** Several boards' turns, read together two frames after the last cursor move — well inside the
 * 180 ms the cursor has to rest before the nearest board finishes turning. */
async function readTurnsNextFrame(page: Page, keys: string[]) {
  return page.evaluate(
    (wanted) =>
      new Promise<number[]>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            resolve(
              wanted.map((key) => Number(document.querySelector(`[data-rack-art="${key}"]`)?.getAttribute("data-turn"))),
            ),
          ),
        ),
      ),
    keys,
  );
}

/** How wide a board's drawn outline is for its height (its body path's own box). */
async function drawnWidthForHeight(page: Page, key: string) {
  const d = (await boardArt(page, key).locator("path").first().getAttribute("d")) ?? "";
  const numbers = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const xs = numbers.filter((_, i) => i % 2 === 0);
  const ys = numbers.filter((_, i) => i % 2 === 1);
  return (Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys));
}

/** Waits until no board is part-way through a turn (every drawing reads 0 or 90 degrees). */
async function waitForTurnsToFinish(page: Page) {
  await expect
    .poll(async () =>
      page
        .locator("[data-rack-art]")
        .evaluateAll((groups) => groups.filter((group) => !["0", "90"].includes(group.getAttribute("data-turn") ?? "")).length),
    )
    .toBe(0);
}

/**
 * Two frames after the last cursor move: every place a board's vertical words (any still visible,
 * opacity above 0.05) cross ANOTHER board's drawn body — each words' box against each body's box,
 * crossing when they share more than half a dot both across and up — and every board's turn at that
 * same moment, so a check can prove it measured the state it meant to. Each crossing names the two
 * boards and how far they cross, so a failure says exactly what touched what.
 */
async function wordsAcrossBoards(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ crossings: string[]; turns: Record<string, number> }>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const drawings = Array.from(document.querySelectorAll<SVGGElement>("[data-rack-art]"));
            const bodies = drawings.map((group) => ({
              key: group.getAttribute("data-rack-art") ?? "",
              box: group.querySelector("path")?.getBoundingClientRect() ?? null,
            }));
            const crossings: string[] = [];
            const turns: Record<string, number> = {};
            for (const group of drawings) {
              const key = group.getAttribute("data-rack-art") ?? "";
              turns[key] = Number(group.getAttribute("data-turn"));
              const words = group.querySelector("text");
              if (!words || Number(getComputedStyle(words).opacity) <= 0.05) continue;
              const box = words.getBoundingClientRect();
              for (const body of bodies) {
                if (body.key === key || !body.box) continue;
                const across = Math.min(box.right, body.box.right) - Math.max(box.left, body.box.left);
                const up = Math.min(box.bottom, body.box.bottom) - Math.max(box.top, body.box.top);
                if (across > 0.5 && up > 0.5) {
                  crossings.push(`${key}'s words cross ${body.key}'s board by ${across.toFixed(1)} dots across, ${up.toFixed(1)} up`);
                }
              }
            }
            resolve({ crossings, turns });
          }),
        ),
      ),
  );
}

test.describe("the Board Rack on a computer", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the hover rack's own pointer checks are desktop-only");
    await dismissBannerAndTip(page);
  });

  test("1. the practice rack shows the heading, its line, fifteen boards and the first one turned with its caption", async ({
    page,
  }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await expect(page.getByRole("heading", { name: RACK_COPY.heading })).toBeVisible();
    await expect(page.getByText(rackHeadingLine(15, "hover"), { exact: true })).toBeVisible();
    await expect(page.locator('[data-rack-kind="hover"]')).toHaveCount(1);

    await expect(boardArt(page, board(1).id)).toHaveAttribute("data-turn", "90");
    for (let n = 2; n <= 15; n++) await expect(boardArt(page, board(n).id)).toHaveAttribute("data-turn", "0");

    const caption = captionFor(page, board(1).name);
    await expect(caption).toBeVisible();
    await expect(caption.getByRole("button", { name: RACK_COPY.open })).toBeVisible();
  });

  test("2. resting the cursor on board 6 turns it, closes board 1 and moves the caption under it", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const { x, y } = await centreOf(page, board(6).id);
    await page.mouse.move(x, y, { steps: 8 });
    // Each check polls until the rest and the turn have played out — no fixed wait (IN-08).
    await expect(boardArt(page, board(6).id)).toHaveAttribute("data-turn", "90");
    await expect(boardArt(page, board(1).id)).toHaveAttribute("data-turn", "0");
    await expect(captionFor(page, board(6).name)).toBeVisible();
  });

  test("3. with the cursor between boards 3 and 4, both are part-turned", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const a = await centreOf(page, board(3).id);
    const b = await centreOf(page, board(4).id);
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
    const turns = await readTurnsNextFrame(page, [board(3).id, board(4).id]);
    for (const turn of turns) {
      expect(turn).toBeGreaterThan(0);
      expect(turn).toBeLessThan(90);
    }
  });

  test("4. a turned board draws its whole outline and a resting board its side profile", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await expect(boardArt(page, board(1).id)).toHaveAttribute("data-turn", "90");
    await expect(boardArt(page, board(2).id)).toHaveAttribute("data-turn", "0");
    // One rule draws every angle (quick 261103-drw), so the shapes say which view is drawn, not a
    // count of points: turned, as wide for its length as its TEMPLATE outline; at rest, as its side view.
    const [turned, resting] = rackModelsFromRows(STAND_INS.slice(0, 2)).map((model) => rackBoardFigures(model.snapshot).art);
    const widestHalf = Math.max(...turned.silhouette.map(({ w }) => Math.abs(w)));
    const outlineRatio = (2 * widestHalf) / turned.length;
    const side = drawnSpan(resting, 0);
    const sideRatio = (side.right - side.left) / resting.length;
    expect(Math.abs((await drawnWidthForHeight(page, board(1).id)) / outlineRatio - 1)).toBeLessThan(0.01);
    expect(Math.abs((await drawnWidthForHeight(page, board(2).id)) / sideRatio - 1)).toBeLessThan(0.01);
  });

  test("5. Open This Board opens the board, and coming back finds it turned and marked as the open one", async ({
    page,
  }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await restOn(page, board(6).id);
    await captionFor(page, board(6).name).getByRole("button", { name: RACK_COPY.open }).click();
    await page.waitForURL("**/design/outline");

    await page.goBack();
    await page.waitForURL((url) => url.pathname === RACK_STAND_IN_ROUTE);
    await expect(page.locator("[data-rack-board]")).toHaveCount(15);
    await expect(boardArt(page, board(6).id)).toHaveAttribute("data-turn", "90");
    await expect(boardButton(page, board(6).id)).toHaveAttribute("aria-current", "true");
    await expect(boardArt(page, board(1).id)).toHaveAttribute("data-turn", "0");
  });

  test("6. the unsaved board alone: one turned board, its own caption, the singular line — and one saved board alone", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("[data-rack-board]")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: RACK_COPY.heading })).toHaveCount(0);
    await page.getByRole("button").filter({ hasText: "Start Shaping" }).first().click();
    await page.waitForURL("**/design/outline");
    await page.goBack();
    await page.waitForURL((url) => url.pathname === "/");

    await expect(page.locator("[data-rack-board]")).toHaveCount(1);
    await expect(boardArt(page, IN_PROGRESS_KEY)).toHaveAttribute("data-turn", "90");
    const caption = page.locator(`[data-rack-caption="${IN_PROGRESS_KEY}"]`);
    await expect(caption).toBeVisible();
    await expect(caption.getByText(RACK_COPY.unsavedTag)).toBeVisible();
    await expect(caption.getByRole("button", { name: RACK_COPY.continueBoard })).toBeVisible();
    await expect(page.getByRole("button", { name: /Board actions/ })).toHaveCount(0);
    await expect(page.getByText(rackHeadingLine(1, "hover"), { exact: true })).toBeVisible();

    // The saved board alone: this load must start the stock board, as it always did (quick
    // 261019-ep5 keeps the board in progress otherwise).
    await forgetOpenBoardOnEveryLoad(page);
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=1`, 1);
    await expect(boardArt(page, board(1).id)).toHaveAttribute("data-turn", "90");
    await expect(captionFor(page, board(1).name).getByRole("button", { name: RACK_COPY.open })).toBeVisible();
  });
});

test.describe("the Board Rack on a computer — rows, holding still, and touch-screen laptops", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the hover rack's own pointer checks are desktop-only");
    await dismissBannerAndTip(page);
  });

  test("7. thirty boards fill a top row of 23, the other 7 stand in a second row at the same tall height, and resting on row 2 hands it the turn", async ({
    page,
  }) => {
    const rows = standInRackRows(30);
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=30`, 30);
    const byTop = new Map<number, number>();
    for (const top of await boardTops(page)) byTop.set(top, (byTop.get(top) ?? 0) + 1);
    expect([...byTop.values()]).toEqual([23, 7]);

    const rackBox = await page.locator('[data-rack-kind="hover"]').boundingBox();
    if (!rackBox) throw new Error("no box for the rack");
    expect(rackBox.height).toBeCloseTo(2 * (HOVER_ROW_TOP_ROOM + HOVER_ONE_ROW_HEIGHT + HOVER_ROW_BAND), 0);

    await restOn(page, rows[26].id);
    await expect(boardArt(page, rows[0].id)).toHaveAttribute("data-turn", "0");
    await expect(captionFor(page, rows[26].name)).toBeVisible();
  });

  test("8. below the floor line the rack holds still, so the cursor can reach the caption", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await restOn(page, board(6).id);
    const { x } = await centreOf(page, board(6).id);
    const captionBox = await captionFor(page, board(6).name).boundingBox();
    if (!captionBox) throw new Error("no box for the caption");
    await page.mouse.move(x, captionBox.y + captionBox.height / 2, { steps: 10 });
    // A check that nothing turns: the wait outlasts the 180 ms rest and a turn, by design, so a
    // board that wrongly turned would have had the time to (IN-08).
    await page.waitForTimeout(400);
    await expect(boardArt(page, board(6).id)).toHaveAttribute("data-turn", "90");
    await expect(boardArt(page, board(5).id)).toHaveAttribute("data-turn", "0");
    await expect(boardArt(page, board(7).id)).toHaveAttribute("data-turn", "0");
  });

  test("9. in a narrow 600-dot window a mouse still gets the hover rack, in two rows", async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await expect(page.locator('[data-rack-kind="hover"]')).toHaveCount(1);
    expect(new Set(await boardTops(page)).size).toBe(2);
  });

  test("11. a finger on a touch-screen laptop: the first tap turns a board, the second opens it", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const button = boardButton(page, board(4).id);
    const tap = async () => {
      await button.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true, bubbles: true });
      await button.dispatchEvent("click");
    };
    await tap();
    await expect(boardArt(page, board(4).id)).toHaveAttribute("data-turn", "90");
    await expect(captionFor(page, board(4).name)).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(RACK_STAND_IN_ROUTE);

    await tap();
    await page.waitForURL("**/design/outline");
  });

  test("11a. opening a saved board while a board is in progress asks first, and Keep Editing leaves the unsaved board first", async ({
    page,
  }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await page.getByRole("button").filter({ hasText: "Start Shaping" }).first().click();
    await page.waitForURL("**/design/outline");
    await page.goBack();
    await page.waitForURL((url) => url.pathname === RACK_STAND_IN_ROUTE);
    await expect(page.locator("[data-rack-board]")).toHaveCount(16);
    await expect(page.locator("[data-rack-board]").first()).toHaveAttribute("data-rack-board", IN_PROGRESS_KEY);
    await expect(boardButton(page, IN_PROGRESS_KEY)).toHaveAttribute("aria-current", "true");

    await restOn(page, board(3).id);
    await captionFor(page, board(3).name).getByRole("button", { name: RACK_COPY.open }).click();
    const question = page.getByRole("alertdialog", { name: "Open this board?" });
    await expect(question).toBeVisible();
    await question.getByRole("button", { name: "Keep Editing" }).click();
    await expect(question).toBeHidden();
    expect(new URL(page.url()).pathname).toBe(RACK_STAND_IN_ROUTE);
    await expect(page.locator("[data-rack-board]").first()).toHaveAttribute("data-rack-board", IN_PROGRESS_KEY);
  });

  test("12. no word ever crosses a board: resting, mid-sweep, and on a second row", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    // On arrival only board 1 is turned, and a turned board stands on its own slot's centre with
    // nothing left of it to move it — so every slot's centre is whole slots along from board 1's.
    const first = await centreOf(page, board(1).id);
    const slotCentre = (n: number) => first.x + (n - 1) * HOVER_SLOT;

    const arrival = await wordsAcrossBoards(page);
    expect(arrival.turns[board(1).id]).toBe(90);
    expect.soft(arrival.crossings, "on arrival, board 1 turned").toEqual([]);

    await restOn(page, board(6).id);
    await waitForTurnsToFinish(page);
    const rested = await wordsAcrossBoards(page);
    expect(rested.turns[board(6).id]).toBe(90);
    expect.soft(rested.crossings, "resting on board 6").toEqual([]);

    // Exactly between two slots both boards are half-turned (UI-SPEC §2); a quarter of the way
    // along, 67.5 and 22.5 degrees. Both read before the cursor's rest, within a degree or two of
    // a cursor position the browser may round to a whole dot.
    const near = (turn: number, degrees: number) => Math.abs(turn - degrees) <= 2;
    await page.mouse.move((slotCentre(3) + slotCentre(4)) / 2, first.y, { steps: 4 });
    const between = await wordsAcrossBoards(page);
    expect(near(between.turns[board(3).id], 45) && near(between.turns[board(4).id], 45), JSON.stringify(between.turns)).toBe(true);
    expect.soft(between.crossings, "the cursor midway between boards 3 and 4").toEqual([]);

    await page.mouse.move(slotCentre(7) + HOVER_SLOT / 4, first.y, { steps: 4 });
    const quarter = await wordsAcrossBoards(page);
    expect(near(quarter.turns[board(7).id], 67.5) && near(quarter.turns[board(8).id], 22.5), JSON.stringify(quarter.turns)).toBe(true);
    expect.soft(quarter.crossings, "the cursor a quarter of the way from board 7 to board 8").toEqual([]);

    const rows = standInRackRows(30);
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=30`, 30);
    // At 1440 the top row holds 27, so board 29 stands second in row 2.
    await restOn(page, rows[28].id);
    await waitForTurnsToFinish(page);
    const secondRow = await wordsAcrossBoards(page);
    expect(secondRow.turns[rows[28].id]).toBe(90);
    expect.soft(secondRow.crossings, "thirty boards, resting on board 29 in row 2").toEqual([]);
  });
});

/** The rack's order as the page shows it: every board button's key, in the order they stand. */
async function rackKeys(page: Page) {
  return page.locator("[data-rack-board]").evaluateAll((buttons) => buttons.map((button) => button.getAttribute("data-rack-board") ?? ""));
}

/** The rack's order with `key` moved to place `to`. */
function movedOrder(keys: readonly string[], key: string, to: number) {
  const rest = keys.filter((other) => other !== key);
  rest.splice(to, 0, key);
  return rest;
}

/** The status pill's live region. */
const statusRegion = (page: Page) => page.locator("[data-rack-status]");

/** True for the practice rack's order save: a Server Action call (a POST carrying `Next-Action`). */
const isRackSave = (response: { request(): { method(): string; headers(): Record<string, string> } }) =>
  response.request().method() === "POST" && "next-action" in response.request().headers();

/** The height-line labels of the rack's first row, the lowest line first. */
async function heightLabels(page: Page) {
  const labels = await page
    .locator('[data-rack-kind="hover"] svg > g:first-of-type text[text-anchor="end"]')
    .evaluateAll((texts) => texts.map((text) => text.textContent ?? ""));
  return labels;
}

/** One row's whole height, the same in every row however many there are: its top room, its drawing
 * and its band. */
const ROW_BLOCK = HOVER_ROW_TOP_ROOM + HOVER_ONE_ROW_HEIGHT + HOVER_ROW_BAND;

/**
 * The first board's slot centre, read while it stands on its slot — on arrival, when it is the one
 * turned board (nothing left of it to move it), or when no board is turned. Every other slot's centre
 * in that row is whole slots along from it.
 */
async function firstSlotCentre(page: Page) {
  const keys = await rackKeys(page);
  return centreOf(page, keys[0]);
}

/**
 * Rests the cursor on rack place `index` (0-based) of the first row: it goes to that board's SLOT
 * centre, whole slots along from `first` (`firstSlotCentre`), never to its drawn place — next to a
 * turned wide board the neighbours stand up to about 25 dots off their slots, and the turn follows
 * the slots, so the drawn place can sit nearer the next slot along. Returns that point; a board
 * rested there stands on its own slot, so a press there is on the board's axis.
 *
 * A cursor exactly on a slot's centre turns that board fully while it is still moving, before the
 * rack has rested, so the wait is for the caption: it moves under a board only once the rack has
 * rested on it and handed it the turn.
 */
async function restOnPlace(page: Page, index: number, first?: { x: number; y: number }) {
  const origin = first ?? (await firstSlotCentre(page));
  const keys = await rackKeys(page);
  const point = { x: origin.x + index * HOVER_SLOT, y: origin.y };
  await page.mouse.move(point.x, point.y, { steps: 8 });
  await expect(page.locator(`[data-rack-caption="${keys[index]}"]`)).toBeVisible();
  await expect(boardArt(page, keys[index])).toHaveAttribute("data-turn", "90");
  await waitForTurnsToFinish(page);
  return point;
}

/** The turned board's ⋯ menu, opened: the trigger is reached in one cursor step from the drawing
 * straight into the caption band, where the rack holds still. */
async function openBoardMenu(page: Page, name: string) {
  await page.getByRole("button", { name: `Board actions for ${name}` }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  return menu;
}

/** Every row of an open menu in order, by its role and words: `menuitem:Rename`, `separator:`, and the
 * lock row `menuitemcheckbox:Lock board` (quick 261008-lsy). */
async function menuRows(page: Page) {
  return page
    .getByRole("menu")
    .locator('[role="menuitem"], [role="menuitemcheckbox"], [role="separator"]')
    .evaluateAll((rows) => rows.map((row) => `${row.getAttribute("role")}:${(row.textContent ?? "").trim()}`));
}

/** Puts a board in progress in front of the practice rack: Start Shaping, then Back. */
async function startABoardAndComeBack(page: Page, count: number) {
  await page.getByRole("button").filter({ hasText: "Start Shaping" }).first().click();
  await page.waitForURL("**/design/outline");
  await page.goBack();
  await page.waitForURL((url) => url.pathname === RACK_STAND_IN_ROUTE);
  await expect(page.locator("[data-rack-board]")).toHaveCount(count + 1);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(count + 1);
  await expect(page.locator("[data-rack-board]").first()).toHaveAttribute("data-rack-board", IN_PROGRESS_KEY);
  await expect(boardArt(page, IN_PROGRESS_KEY)).toHaveAttribute("data-turn", "90");
  await waitForTurnsToFinish(page);
}

test.describe("the Board Rack on a computer — moving boards (15-11, sketch 010)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the hover rack's own pointer checks are desktop-only");
    await dismissBannerAndTip(page);
  });

  test("m12. press board 2 and drag it four places along: it lifts, the caption band empties, a drop mark shows the gap, and letting go puts it sixth, turned, with the pill saying so", async ({
    page,
  }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const before = await rackKeys(page);
    const second = board(2);
    const start = await restOnPlace(page, 1);

    await page.mouse.down();
    await page.mouse.move(start.x + 4 * HOVER_SLOT, start.y, { steps: 10 });
    await expect(boardArt(page, second.id)).toHaveAttribute("data-carrying", "true");
    await expect(page.locator("[data-rack-art][data-carrying]")).toHaveCount(1);
    await expect(page.locator("[data-rack-caption]")).toHaveCount(0);
    await expect(page.locator("[data-drop-mark]")).toHaveAttribute("opacity", "1");

    const saved = page.waitForResponse(isRackSave);
    await page.mouse.up();
    await expect(statusRegion(page)).toHaveText(RACK_COPY.moved(second.name));
    const expected = movedOrder(before, second.id, 5);
    await expect.poll(() => rackKeys(page)).toEqual(expected);
    expect((await rackKeys(page)).indexOf(second.id)).toBe(5);
    await expect(page.locator("[data-rack-art][data-carrying]")).toHaveCount(0);
    await expect(page.locator("[data-drop-mark]")).toHaveAttribute("opacity", "0");
    await expect(boardArt(page, second.id)).toHaveAttribute("data-turn", "90");
    await expect(captionFor(page, second.name)).toBeVisible();
    // The release at the end of the drag never opened the board.
    expect(new URL(page.url()).pathname).toBe(RACK_STAND_IN_ROUTE);

    // The practice rack's save lands (its stand-in account, e2e/helpers/practice-rack.ts): the order
    // stays and nothing says it failed — waited for as the save itself, not a fixed time (IN-08).
    await saved;
    await expect.poll(() => rackKeys(page)).toEqual(expected);
    await expect(statusRegion(page)).not.toHaveText(RACK_COPY.saveFailed);
  });

  test("m13. a press and release that moves under 6 dots is a click: it opens the board", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const start = await restOnPlace(page, 2);
    await page.mouse.down();
    await page.mouse.move(start.x + 3, start.y + 2, { steps: 3 });
    await expect(page.locator("[data-rack-art][data-carrying]")).toHaveCount(0);
    await page.mouse.up();
    await page.waitForURL("**/design/outline");
  });

  test("m14. Escape mid-drag puts the board back: the order is unchanged and nothing is said", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const before = await rackKeys(page);
    const start = await restOnPlace(page, 1);
    await page.mouse.down();
    await page.mouse.move(start.x + 3 * HOVER_SLOT, start.y, { steps: 8 });
    await expect(boardArt(page, board(2).id)).toHaveAttribute("data-carrying", "true");

    await page.keyboard.press("Escape");
    await expect(page.locator("[data-rack-art][data-carrying]")).toHaveCount(0);
    await expect(page.locator("[data-drop-mark]")).toHaveAttribute("opacity", "0");
    // Letting go afterwards neither moves nor opens anything. A check that nothing happens: the wait
    // gives a wrong drop, or a wrong click's navigation, the time to show (IN-08 keeps this one).
    await page.mouse.up();
    await page.waitForTimeout(300);
    expect(await rackKeys(page)).toEqual(before);
    await expect(statusRegion(page)).toHaveText("");
    expect(new URL(page.url()).pathname).toBe(RACK_STAND_IN_ROUTE);
    // The board goes back on its own slot, and the caption comes back under the turned board.
    await expect(captionFor(page, board(2).name)).toBeVisible();
  });

  test("m15. thirty boards: a board carried from row 1 down into row 2 lands there", async ({ page }) => {
    const rows = standInRackRows(30);
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=30`, 30);
    const before = await rackKeys(page);
    const third = rows[2];
    const start = await restOnPlace(page, 2);
    await page.mouse.down();
    await page.mouse.move(start.x, start.y + ROW_BLOCK, { steps: 12 });
    await expect(boardArt(page, third.id)).toHaveAttribute("data-carrying", "true");
    await page.mouse.up();

    // Row 2 starts at place 23 (the top row holds 23 at 1280), so the same column one row down is
    // place 25.
    await expect(statusRegion(page)).toHaveText(RACK_COPY.moved(third.name));
    await expect.poll(() => rackKeys(page)).toEqual(movedOrder(before, third.id, 25));
    // Once it has landed (a 120 ms descent) it stands in row 2, level with that row's last board.
    await expect.poll(async () => {
      const tops = await boardTops(page);
      return tops[25] > tops[0] && tops[25] === tops[29];
    }).toBe(true);
    await expect(boardArt(page, third.id)).toHaveAttribute("data-turn", "90");
    await expect(captionFor(page, third.name)).toBeVisible();
  });

  test("m16. the unsaved board can't be dragged, and a board dragged to the far left lands right behind it", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await startABoardAndComeBack(page, 15);
    const before = await rackKeys(page);
    // The unsaved board is the one turned on arrival, standing on its own slot.
    const first = await firstSlotCentre(page);

    await page.mouse.move(first.x, first.y, { steps: 4 });
    await page.mouse.down();
    await page.mouse.move(first.x + 3 * HOVER_SLOT, first.y, { steps: 8 });
    await expect(statusRegion(page)).toHaveText(RACK_COPY.unsavedStaysFirst);
    await expect(page.locator("[data-rack-art][data-carrying]")).toHaveCount(0);
    await page.mouse.up();
    expect(await rackKeys(page)).toEqual(before);
    expect(new URL(page.url()).pathname).toBe(RACK_STAND_IN_ROUTE);

    // Back to the unsaved board first, so the slots are whole slots along from it again.
    await restOnPlace(page, 0, first);
    const fourth = before[4];
    const start = await restOnPlace(page, 4, first);
    await page.mouse.down();
    await page.mouse.move(start.x - 7 * HOVER_SLOT, start.y, { steps: 12 });
    await expect(boardArt(page, fourth)).toHaveAttribute("data-carrying", "true");
    await page.mouse.up();
    await expect.poll(() => rackKeys(page)).toEqual(movedOrder(before, fourth, 1));
    expect((await rackKeys(page))[0]).toBe(IN_PROGRESS_KEY);
  });

  test("m16a. after the unsaved board is dragged and let go outside the rack, Enter on a board still opens it (code review WR-03)", async ({
    page,
  }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await startABoardAndComeBack(page, 15);
    const first = await firstSlotCentre(page);
    await page.mouse.move(first.x, first.y, { steps: 4 });
    await page.mouse.down();
    await page.mouse.move(first.x + 3 * HOVER_SLOT, first.y, { steps: 8 });
    await expect(statusRegion(page)).toHaveText(RACK_COPY.unsavedStaysFirst);
    // Let go well outside the rack, over the space above its heading.
    const heading = await page.getByRole("heading", { name: RACK_COPY.heading }).boundingBox();
    if (!heading) throw new Error("no box for the rack's heading");
    await page.mouse.move(first.x + 3 * HOVER_SLOT, heading.y - 24, { steps: 8 });
    await page.mouse.up();
    // The click that ends the refused drag is swallowed for half a second (CLICK_AFTER_DROP_MS, a
    // timer by design); a key pressed after it is a click of its own.
    await page.waitForTimeout(600);

    const saved = board(3);
    await boardButton(page, saved.id).focus();
    await page.keyboard.press("Enter");
    // A board is in progress, so opening a saved one asks first — then it opens.
    const question = page.getByRole("alertdialog", { name: "Open this board?" });
    await expect(question).toBeVisible();
    await question.getByRole("button", { name: "Discard & Open" }).click();
    await page.waitForURL("**/design/outline");
  });

  test("m17. ⋯ on the turned board: Move left, Move right, a line, Rename, Duplicate, Save board as file…, Board is private - Make public…, Lock board, Delete — and each Move is dimmed where it can't move", async ({
    page,
  }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const before = await rackKeys(page);
    const first = board(1);
    let menu = await openBoardMenu(page, first.name);
    expect(await menuRows(page)).toEqual([
      `menuitem:${RACK_COPY.moveLeft}`,
      `menuitem:${RACK_COPY.moveRight}`,
      "separator:",
      "menuitem:Rename",
      "menuitem:Duplicate",
      // Quick 261103-k8o: Save board as file… straight after Duplicate.
      `menuitem:${RACK_COPY.saveAsFile}`,
      // Phase 21 (21-04): the Shop row, one-way for a private board and a visitor without the premium mark.
      `menuitem:${SHOP_COPY.rack.makePublicDots}`,
      "menuitemcheckbox:Lock board",
      "menuitem:Delete",
    ]);
    // The first board can't go left; the row keeps its place, dimmed.
    await expect(menu.getByRole("menuitem", { name: RACK_COPY.moveLeft })).toBeDisabled();
    await expect(menu.getByRole("menuitem", { name: RACK_COPY.moveRight })).toBeEnabled();

    await menu.getByRole("menuitem", { name: RACK_COPY.moveRight }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(statusRegion(page)).toHaveText(RACK_COPY.moved(first.name));
    await expect.poll(() => rackKeys(page)).toEqual(movedOrder(before, first.id, 1));
    await expect(boardArt(page, first.id)).toHaveAttribute("data-turn", "90");
    await expect(captionFor(page, first.name)).toBeVisible();

    // The last board can't go right.
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await restOnPlace(page, 14);
    menu = await openBoardMenu(page, board(15).name);
    await expect(menu.getByRole("menuitem", { name: RACK_COPY.moveRight })).toBeDisabled();
    await expect(menu.getByRole("menuitem", { name: RACK_COPY.moveLeft })).toBeEnabled();
    await page.keyboard.press("Escape");

    // One board alone is first and last: both are dimmed.
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=1`, 1);
    menu = await openBoardMenu(page, board(1).name);
    await expect(menu.getByRole("menuitem", { name: RACK_COPY.moveLeft })).toBeDisabled();
    await expect(menu.getByRole("menuitem", { name: RACK_COPY.moveRight })).toBeDisabled();
    await page.keyboard.press("Escape");

    // Behind the unsaved board, the first saved board can't go left either — on a fresh practice
    // rack, since this one now keeps the Move right above.
    await freshPracticeRack(page);
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await startABoardAndComeBack(page, 15);
    await restOnPlace(page, 1);
    menu = await openBoardMenu(page, board(1).name);
    await expect(menu.getByRole("menuitem", { name: RACK_COPY.moveLeft })).toBeDisabled();
    await expect(menu.getByRole("menuitem", { name: RACK_COPY.moveRight })).toBeEnabled();
  });

  test("m18. the keyboard walks the rack: Tab lands on the turned board, the arrows turn the next, Home / End, Alt + arrow moves, Enter opens", async ({
    page,
  }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const before = await rackKeys(page);
    const group = page.getByRole("group", { name: RACK_COPY.groupName });
    await expect(group).toHaveAccessibleDescription(RACK_COPY.hoverInstructions);
    await expect(boardButton(page, board(1).id)).toHaveAttribute("tabindex", "0");
    await expect(boardButton(page, board(2).id)).toHaveAttribute("tabindex", "-1");

    // Tab from the top of the page: the first board button it reaches is the turned one.
    let reached: string | null = null;
    for (let press = 0; press < 80 && reached === null; press++) {
      await page.keyboard.press("Tab");
      reached = await page.evaluate(() => document.activeElement?.getAttribute("data-rack-board") ?? null);
    }
    expect(reached).toBe(board(1).id);

    await page.keyboard.press("ArrowRight");
    await expect(boardButton(page, board(2).id)).toBeFocused();
    await expect(boardArt(page, board(2).id)).toHaveAttribute("data-turn", "90", { timeout: 400 });
    await expect(captionFor(page, board(2).name)).toBeVisible();
    await expect(boardButton(page, board(2).id)).toHaveAttribute("tabindex", "0");

    await page.keyboard.press("End");
    await expect(boardButton(page, board(15).id)).toBeFocused();
    await expect(boardArt(page, board(15).id)).toHaveAttribute("data-turn", "90");
    await page.keyboard.press("Alt+ArrowRight");
    await expect(statusRegion(page)).toHaveText(RACK_COPY.alreadyLast(board(15).name));
    await expect(boardButton(page, board(15).id)).toBeFocused();

    await page.keyboard.press("Home");
    await expect(boardButton(page, board(1).id)).toBeFocused();
    await expect(boardArt(page, board(1).id)).toHaveAttribute("data-turn", "90");
    await page.keyboard.press("Alt+ArrowRight");
    await expect(statusRegion(page)).toHaveText(RACK_COPY.moved(board(1).name));
    await expect.poll(() => rackKeys(page)).toEqual(movedOrder(before, board(1).id, 1));
    await expect(boardButton(page, board(1).id)).toBeFocused();
    await expect(boardArt(page, board(1).id)).toHaveAttribute("data-turn", "90");
    // The browser's own Alt + arrow never fired: still on the practice rack.
    expect(new URL(page.url()).pathname).toBe(RACK_STAND_IN_ROUTE);

    await page.keyboard.press("Enter");
    await page.waitForURL("**/design/outline");
  });

  test("m18a. with two rows, ↑ / ↓ go to the nearest board in the row above / below", async ({ page }) => {
    const rows = standInRackRows(30);
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=30`, 30);
    await boardButton(page, rows[0].id).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(boardButton(page, rows[2].id)).toBeFocused();
    // The top row holds 23 at 1280, so the board below place 2 is place 25.
    await page.keyboard.press("ArrowDown");
    await expect(boardButton(page, rows[25].id)).toBeFocused();
    await expect(boardArt(page, rows[25].id)).toHaveAttribute("data-turn", "90");
    await page.keyboard.press("ArrowUp");
    await expect(boardButton(page, rows[2].id)).toBeFocused();
    // The end of row 1 continues at the start of row 2.
    await page.keyboard.press("End");
    await page.keyboard.press("Home");
    for (let step = 0; step < 23; step++) await page.keyboard.press("ArrowRight");
    await expect(boardButton(page, rows[23].id)).toBeFocused();
  });

  test("m19. with a ⋯ menu open, the rack holds still: the cursor over another board turns nothing", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const first = await firstSlotCentre(page);
    await openBoardMenu(page, board(1).name);
    await page.mouse.move(first.x + 5 * HOVER_SLOT, first.y, { steps: 10 });
    // A check that nothing turns: the wait outlasts the 180 ms rest and a turn, by design (IN-08).
    await page.waitForTimeout(600);
    await expect(boardArt(page, board(6).id)).toHaveAttribute("data-turn", "0");
    await expect(boardArt(page, board(1).id)).toHaveAttribute("data-turn", "90");
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("m21. a failed duplicate says so under that board's Open This Board", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const menu = await openBoardMenu(page, board(1).name);
    // The practice rack runs signed out, so Duplicate fails.
    await menu.getByRole("menuitem", { name: "Duplicate" }).click();
    const caption = captionFor(page, board(1).name);
    const error = caption.getByText(RACK_COPY.duplicateFailed, { exact: true });
    await expect(error).toBeVisible();
    const open = await caption.getByRole("button", { name: RACK_COPY.open }).boundingBox();
    const said = await error.boundingBox();
    if (!open || !said) throw new Error("no box for the caption's button or its error");
    expect(said.y).toBeGreaterThanOrEqual(open.y + open.height - 1);
  });

  test("m22. Metric on the rack: the height lines read 150, 200 ... and the card line centimetres and litres; Imperial puts them back exactly", async ({
    page,
  }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const cardLine = captionFor(page, board(1).name).locator("span.font-semibold.text-surf-ink-muted");
    const imperialLine = (await cardLine.textContent()) ?? "";
    expect((await heightLabels(page)).slice(0, 2)).toEqual(["4′", "5′"]);

    let dialog = await openAppSettings(page);
    await dialog.getByRole("group", { name: "Units" }).getByRole("button", { name: /^Metric/ }).click();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(async () => (await heightLabels(page)).slice(0, 2)).toEqual(["150", "200"]);
    for (const label of await heightLabels(page)) expect(Number(label) % 50).toBe(0);
    await expect(cardLine).toHaveText(/\d+\.\d × \d+\.\d × \d+\.\d cm/);
    await expect(cardLine).toHaveText(/L/);

    dialog = await openAppSettings(page);
    await dialog.getByRole("group", { name: "Units" }).getByRole("button", { name: /^Imperial/ }).click();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(async () => (await heightLabels(page)).slice(0, 2)).toEqual(["4′", "5′"]);
    await expect(cardLine).toHaveText(imperialLine);
  });
});

test.describe("the Board Rack on a computer — the order is kept (code review CR-01, WR-04)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the hover rack's own pointer checks are desktop-only");
    await dismissBannerAndTip(page);
  });

  test("k1. a moved board is still moved after opening a board and pressing Back", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const before = await rackKeys(page);
    const first = board(1);
    await boardButton(page, first.id).focus();
    const saved = page.waitForResponse(isRackSave);
    await page.keyboard.press("Alt+ArrowRight");
    await expect(statusRegion(page)).toHaveText(RACK_COPY.moved(first.name));
    const expected = movedOrder(before, first.id, 1);
    await expect.poll(() => rackKeys(page)).toEqual(expected);
    // The save has landed on the practice rack's stand-in account before the board is opened.
    await saved;

    await captionFor(page, first.name).getByRole("button", { name: RACK_COPY.open }).click();
    await page.waitForURL("**/design/outline");
    await page.goBack();
    await page.waitForURL((url) => url.pathname === RACK_STAND_IN_ROUTE);
    await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(15);
    await expect.poll(() => rackKeys(page)).toEqual(expected);
  });

  test("k2. a save that fails puts the board back where it was and says so", async ({ page }) => {
    await freshPracticeRack(page, "fail");
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const before = await rackKeys(page);
    const first = board(1);
    await boardButton(page, first.id).focus();
    await page.keyboard.press("Alt+ArrowRight");
    // The move shows at once ...
    await expect.poll(() => rackKeys(page)).toEqual(movedOrder(before, first.id, 1));
    // ... and when its save fails the rack says so and stands as it did before.
    await expect(statusRegion(page)).toHaveText(RACK_COPY.saveFailed);
    await expect.poll(() => rackKeys(page)).toEqual(before);

    // Nothing was kept: a reload finds the rack as it was.
    await page.reload();
    await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(15);
    expect(await rackKeys(page)).toEqual(before);
  });

  test("k3. with slow saves, a second move made while the first is saving never snaps back, and both are kept", async ({
    page,
  }) => {
    await freshPracticeRack(page, "slow");
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const before = await rackKeys(page);
    const first = board(1);
    const afterOne = movedOrder(before, first.id, 1);
    const afterTwo = movedOrder(afterOne, first.id, 2);
    // Every order the rack draws from here on, in turn (the board buttons stand in the rack's order).
    await page.evaluate(() => {
      const drawn: string[] = [];
      (window as unknown as { __rackOrders: string[] }).__rackOrders = drawn;
      const record = () => {
        const keys = Array.from(document.querySelectorAll("[data-rack-board]"))
          .map((button) => button.getAttribute("data-rack-board") ?? "")
          .join(",");
        if (drawn[drawn.length - 1] !== keys) drawn.push(keys);
      };
      record();
      new MutationObserver(record).observe(document.body, { childList: true, subtree: true });
    });
    let landed = 0;
    page.on("requestfinished", (request) => {
      if (request.method() === "POST" && "next-action" in request.headers()) landed += 1;
    });

    await boardButton(page, first.id).focus();
    const firstSave = page.waitForRequest((request) => request.method() === "POST" && "next-action" in request.headers());
    await page.keyboard.press("Alt+ArrowRight");
    await expect.poll(() => rackKeys(page)).toEqual(afterOne);
    // The first save is on its way (it takes 1.5 s); the second move is made while it travels.
    await firstSave;
    await page.keyboard.press("Alt+ArrowRight");
    await expect.poll(() => rackKeys(page)).toEqual(afterTwo);
    expect(landed, "the first save was still on its way at the second move").toBe(0);

    // Both saves land, each refreshing the page; then two frames for the last refresh to draw.
    await expect.poll(() => landed, { timeout: 15_000 }).toBe(2);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await rackKeys(page)).toEqual(afterTwo);
    const drawn = await page.evaluate(() => (window as unknown as { __rackOrders: string[] }).__rackOrders);
    const second = drawn.indexOf(afterTwo.join(","));
    expect(second, JSON.stringify(drawn)).toBeGreaterThanOrEqual(0);
    expect(drawn.slice(second), "the first save's refresh snapped the second move back").not.toContain(afterOne.join(","));

    await page.reload();
    await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(15);
    expect(await rackKeys(page)).toEqual(afterTwo);
  });
});

test.describe("the Board Rack on a computer — moving with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the hover rack's own pointer checks are desktop-only");
    await dismissBannerAndTip(page);
  });

  test("m20. a dropped board is fully turned within 3 frames of the release — no descent, no glide", async ({ page }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const second = board(2);
    const start = await restOnPlace(page, 1);
    await page.mouse.down();
    await page.mouse.move(start.x + 3 * HOVER_SLOT, start.y, { steps: 8 });
    await expect(boardArt(page, second.id)).toHaveAttribute("data-carrying", "true");
    // Counts the page's own animation frames from the release to the moment the board reads 90
    // degrees — frames, not milliseconds, so a loaded machine's slow frames can't fail it (IN-08). A
    // descent or a glide would take many frames (120 ms or more at 60 a second).
    await page.evaluate((key) => {
      const art = document.querySelector(`[data-rack-art="${key}"]`);
      const marks: { up?: boolean; frames: number; turnedAtFrame?: number } = { frames: 0 };
      (window as unknown as { __dropMarks: typeof marks }).__dropMarks = marks;
      window.addEventListener(
        "pointerup",
        () => {
          marks.up = true;
          const tick = () => {
            marks.frames += 1;
            if (marks.turnedAtFrame === undefined && marks.frames < 60) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        },
        { capture: true, once: true },
      );
      if (!art) return;
      const observer = new MutationObserver(() => {
        if (marks.up && art.getAttribute("data-turn") === "90") {
          marks.turnedAtFrame ??= marks.frames;
          observer.disconnect();
        }
      });
      observer.observe(art, { attributes: true, attributeFilter: ["data-turn"] });
    }, second.id);
    await page.mouse.up();
    await expect(boardArt(page, second.id)).toHaveAttribute("data-turn", "90");
    const marks = await page.evaluate(
      () => (window as unknown as { __dropMarks: { up?: boolean; frames: number; turnedAtFrame?: number } }).__dropMarks,
    );
    expect(marks.up).toBe(true);
    expect(marks.turnedAtFrame).toBeDefined();
    expect(marks.turnedAtFrame ?? Infinity).toBeLessThanOrEqual(3);
    await expect(statusRegion(page)).toHaveText(RACK_COPY.moved(second.name));
  });
});

test.describe("the Board Rack on a computer — reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the hover rack's own pointer checks are desktop-only");
    await dismissBannerAndTip(page);
  });

  test("10. a board is only ever edge-on or fully turned: sweeping changes nothing until the cursor rests", async ({
    page,
  }) => {
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    const a = await centreOf(page, board(3).id);
    const b = await centreOf(page, board(4).id);
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
    const during = await readTurnsNextFrame(page, [board(3).id, board(4).id]);
    for (const turn of during) expect([0, 90]).toContain(turn);

    // Once the cursor rests, one of the two turns: polled until it has (IN-08).
    await expect
      .poll(async () =>
        (await Promise.all([board(3).id, board(4).id].map((key) => boardArt(page, key).getAttribute("data-turn")))).sort(),
      )
      .toEqual(["0", "90"]);
  });
});

/**
 * The Board Rack on a wide window (quick 261208-ktp, the founder, 2026-12-08): "Can we center the rack
 * on the screen and just grow it until it overflows to the next row"; "Fully fill top row before adding
 * a single then second board in second row"; "screen sizes dictate how many fit on a row. Phones may act
 * differently, a single row that scrolls thru the available screen space." On a computer the rack is
 * one centred block as wide as its top row needs — never narrower than the cards' column, never wider
 * than the room the page gives it (up to 1,536 dots) — and its rows fill one at a time. The heading,
 * the four preset cards, Open a board file and the footer keep their 960-dot centre column.
 */

/** The widest the home page's content box (and so the rack's room, less its gutters) ever grows. */
const WIDE_RACK_CAP = 1600;
/** The home page's side gutter on a computer, each side. */
const DESKTOP_GUTTER = 32;
/** The old column the whole page sat in, gutters included. */
const OLD_COLUMN = 1024;
/** The old column's content width: the widest the heading and cards ever are on a computer. */
const CARD_COLUMN = OLD_COLUMN - 2 * DESKTOP_GUTTER;

/** The home page's scroller width — the room the page's content box is centred in. */
async function scrollerWidth(page: Page) {
  return page
    .locator("[data-setup-content]")
    .evaluate((content) => (content.parentElement as HTMLElement).clientWidth);
}

/** The number of boards in each row, top row first. */
async function rowCounts(page: Page) {
  const byTop = new Map<number, number>();
  for (const top of await boardTops(page)) byTop.set(top, (byTop.get(top) ?? 0) + 1);
  return [...byTop.values()];
}

/** A thing's box on the page, or a failure naming what had none. */
async function boxOf(locator: Locator, what: string) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`no box for ${what}`);
  return box;
}

const homeHeading = (page: Page) => page.getByRole("heading", { level: 1, name: "Shape a New Board" });
const rackHeading = (page: Page) => page.getByRole("heading", { level: 2, name: RACK_COPY.heading });
const rackBlock = (page: Page) => page.locator("[data-rack-block]");
const hoverRoot = (page: Page) => page.locator('[data-rack-kind="hover"]');

/** The rack's room and its floor (the cards' column), read from the two sizers in its section. */
async function rackRoom(page: Page) {
  const room = await boxOf(page.locator("[data-rack-room]"), "the room sizer");
  const floor = await boxOf(page.locator("[data-rack-floor]"), "the floor sizer");
  return { roomWidth: room.width, floorWidth: floor.width };
}

/**
 * How wide the practice rack of `count` boards should draw in this room over this floor, worked out
 * in node from the very inputs the hover rack passes the layout: the stand-in boards' own art, how far
 * the widest reaches turned, and the 12-dot words' column.
 */
function expectedBlockWidth(count: number, roomWidth: number, floorWidth: number) {
  const arts = rackModelsFromRows(standInRackRows(count)).map((model) => rackBoardFigures(model.snapshot).art);
  const layout = hoverRackLayout({
    count,
    contentWidth: roomWidth,
    longestMm: Math.max(0, ...arts.map((art) => art.length)),
    widestHalfMm: Math.max(0, ...arts.map((art) => halfExtent(art, Math.PI / 2, 1))),
    wordColumnPx: spineWordColumn(HOVER_WORD_SIZE),
  });
  return hoverRackBlockWidth(layout, floorWidth);
}

/** The rack's block sits in the middle of the page: its left and right margins within 2 dots. */
async function expectCentred(page: Page, box: { x: number; width: number }) {
  const scroller = await scrollerWidth(page);
  const left = box.x;
  const right = scroller - (box.x + box.width);
  expect(Math.abs(left - right), `left margin ${left}, right margin ${right}`).toBeLessThanOrEqual(2);
}

/**
 * The rack's block is as wide as the boards need, the hover rack fills it, it is centred, and the
 * rack's own heading starts at its left edge.
 */
async function expectBlockFor(page: Page, count: number) {
  const { roomWidth, floorWidth } = await rackRoom(page);
  const expected = expectedBlockWidth(count, roomWidth, floorWidth);
  const block = await boxOf(rackBlock(page), "the rack's block");
  const root = await boxOf(hoverRoot(page), "the rack");
  expect(block.width).toBeCloseTo(expected, 0);
  expect(root.width).toBeCloseTo(expected, 0);
  await expectCentred(page, block);
  const heading = await boxOf(rackHeading(page), "the rack's heading");
  expect(Math.abs(heading.x - block.x)).toBeLessThanOrEqual(1);
  return block;
}

/**
 * A picture of the home page, only when LOOK_SHOTS names a folder. `lengthen` makes the window tall
 * enough to hold the whole page in one picture, then puts the window back: only for computer windows
 * taller than 500 dots, where nothing in the layout reads the window's height.
 */
async function homePicture(page: Page, name: string, lengthen: boolean) {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  const nominal = page.viewportSize();
  const twoFrames = () =>
    page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
  if (lengthen && nominal) {
    const wanted = await page.locator("[data-setup-content]").evaluate((content) => {
      const scroller = content.parentElement as HTMLElement;
      return window.innerHeight - scroller.clientHeight + scroller.scrollHeight;
    });
    await page.setViewportSize({ width: nominal.width, height: Math.max(nominal.height, Math.ceil(wanted)) });
    await twoFrames();
  }
  await page.screenshot({ path: `${folder}/${name}.png` });
  if (lengthen && nominal) {
    await page.setViewportSize(nominal);
    await twoFrames();
  }
}

test.describe("the Board Rack on a wide window (261208-ktp)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the wide window is a computer's");
    await dismissBannerAndTip(page);
  });

  for (const { id, width, height } of [
    { id: "w1", width: 1600, height: 900 },
    { id: "w2", width: 1920, height: 1080 },
  ]) {
    test(`${id}. on a ${width}-dot monitor all 19 boards stand in one row, centred, as wide as they need, over the cards' column`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=19`, 19);
      await homePicture(page, `home-19-boards-${width}x${height}`, true);

      const scroller = await scrollerWidth(page);
      expect(await rowCounts(page)).toEqual([19]);
      expect((await boxOf(hoverRoot(page), "the rack")).height).toBeCloseTo(ROW_BLOCK, 0);
      const { roomWidth, floorWidth } = await rackRoom(page);
      expect(roomWidth).toBeCloseTo(Math.min(WIDE_RACK_CAP, scroller) - 2 * DESKTOP_GUTTER, 0);
      expect(floorWidth).toBeCloseTo(Math.min(CARD_COLUMN, roomWidth), 0);
      await expectBlockFor(page, 19);

      const heading = await boxOf(homeHeading(page), "the heading");
      const column = Math.min(CARD_COLUMN, scroller - 2 * DESKTOP_GUTTER);
      expect(heading.width).toBeCloseTo(column, 0);
      expect(Math.abs(heading.x + heading.width / 2 - scroller / 2)).toBeLessThanOrEqual(1);

      const cards = page.getByRole("button").filter({ hasText: "Start Shaping" });
      await expect(cards).toHaveCount(4);
      const cardBoxes = await Promise.all([0, 1, 2, 3].map((i) => boxOf(cards.nth(i), `card ${i + 1}`)));
      const left = Math.min(...cardBoxes.map((box) => box.x));
      const right = Math.max(...cardBoxes.map((box) => box.x + box.width));
      expect(right - left).toBeCloseTo(column, 0);

      const footer = await boxOf(page.locator("[data-site-footer]"), "the footer");
      expect(Math.round(left)).toBe(Math.round(heading.x));
      expect(Math.round(footer.x)).toBe(Math.round(heading.x));
    });
  }

  test("w3. on a smaller 1280-dot computer window the 19 boards stand in one centred row too, while the cards stay 960 wide", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=19`, 19);
    await homePicture(page, "home-19-boards-1280x800", true);

    expect(await rowCounts(page)).toEqual([19]);
    expect((await boxOf(hoverRoot(page), "the rack")).height).toBeCloseTo(ROW_BLOCK, 0);
    await expectBlockFor(page, 19);
    expect((await boxOf(homeHeading(page), "the heading")).width).toBeCloseTo(CARD_COLUMN, 0);
  });

  test("w4. on a 1000-dot window the top row fills with 17 before the 18th board starts a second row, at the same tall height, and the rack is the cards' column", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=19`, 19);
    await homePicture(page, "home-19-boards-1000x800", true);

    const scroller = await scrollerWidth(page);
    const block = await boxOf(rackBlock(page), "the rack's block");
    const root = await boxOf(hoverRoot(page), "the rack");
    const heading = await boxOf(homeHeading(page), "the heading");
    expect(await rowCounts(page)).toEqual([17, 2]);
    expect(root.height).toBeCloseTo(2 * ROW_BLOCK, 0);
    expect(heading.width).toBeCloseTo(scroller - 2 * DESKTOP_GUTTER, 0);
    expect(block.width).toBeCloseTo(heading.width, 0);
    expect(root.width).toBeCloseTo(heading.width, 0);
  });

  test("w5. on a short wide window the heading and cards keep the short screen's 992-dot column, and the rack is at least that wide", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 450 });
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=19`, 19);
    await homePicture(page, "home-19-boards-1200x450", false);

    // The old column less the short screen's two 16-dot gutters.
    const heading = await boxOf(homeHeading(page), "the heading");
    expect(heading.width).toBeCloseTo(OLD_COLUMN - 2 * 16, 0);
    expect((await boxOf(rackBlock(page), "the rack's block")).width).toBeCloseTo(heading.width, 0);
  });

  for (const { count, rows, rackHeight } of [
    { count: 30, rows: [30], rackHeight: ROW_BLOCK },
    { count: 31, rows: [30, 1], rackHeight: 2 * ROW_BLOCK },
  ]) {
    test(`w6. on a 1920-dot monitor ${count} boards stand ${rows.join(" + ")}: the top row full before the next board goes below, centred`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=${count}`, count);
      await homePicture(page, `home-${count}-boards-1920x1080`, true);

      expect(await rowCounts(page)).toEqual(rows);
      expect((await boxOf(hoverRoot(page), "the rack")).height).toBeCloseTo(rackHeight, 0);
      await expectBlockFor(page, count);
    });
  }

  test("w7. on a 1920-dot monitor a short rack of 15 is exactly the cards' column, lined up with the heading below", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openRack(page, RACK_STAND_IN_ROUTE, 15);
    await homePicture(page, "home-15-boards-1920x1080", true);

    const block = await boxOf(rackBlock(page), "the rack's block");
    const heading = await boxOf(homeHeading(page), "the heading");
    expect(block.width).toBeCloseTo(CARD_COLUMN, 0);
    expect(block.width).toBeCloseTo(heading.width, 0);
    expect(Math.abs(block.x - heading.x)).toBeLessThanOrEqual(1);
    await expectBlockFor(page, 15);
  });
});

test.describe("the Board Rack on an upright phone (261208-ktp)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "an upright phone's own swipe rack");
    await dismissBannerAndTip(page);
  });

  test("p1. on an upright phone the swipe rack is unchanged: as wide as the heading, and the page never scrolls sideways", async ({
    page,
  }, testInfo) => {
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=19`, 19);
    await homePicture(page, `home-19-boards-${testInfo.project.name}-upright`, false);

    await expect(page.locator('[data-rack-kind="swipe"]')).toHaveCount(1);
    const scroller = await scrollerWidth(page);
    const section = await boxOf(
      page.locator("section").filter({ has: page.getByRole("heading", { name: RACK_COPY.heading }) }),
      "the rack's section",
    );
    const heading = await boxOf(homeHeading(page), "the heading");
    // The phone's two 16-dot gutters, as before.
    expect(section.width).toBeCloseTo(scroller - 32, 0);
    expect(heading.width).toBeCloseTo(scroller - 32, 0);
    const sideways = await page.evaluate(() => ({
      scroll: (document.scrollingElement as HTMLElement).scrollWidth,
      window: window.innerWidth,
    }));
    expect(sideways.scroll).toBe(sideways.window);
  });
});

/**
 * A picture for the orchestrator's and the founder's look (the shape of `look` in e2e/shop-mark-on-pages.spec.ts): nothing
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

/** The copy fixture's original, renamed through the practice rack's `?startedFrom=` (quick 261214-kh4). */
const SHORT_ORIGIN = "Pacific Swallow Twin";
const LONG_ORIGIN = "Overhead Point Break Rhino Chaser Step-Up for Big Winter Day";
const copyRack = (origin: string) => `${RACK_STAND_IN_ROUTE}?boards=16&startedFrom=${encodeURIComponent(origin)}`;
const startedFromLine = (page: Page, name: string) => captionFor(page, name).locator("[data-rack-started-from]");
const shapeHeading = (page: Page) => page.getByRole("heading", { name: "Shape a New Board" });

test.describe("the Board Rack on a computer — a copy's Started from line (quick 261214-kh4)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the hover rack's own pointer checks are desktop-only");
    await dismissBannerAndTip(page);
    await hideDevBadge(page);
  });

  test("sf1. a copy's Started from line: whole at 20 characters, cut at 60, and nothing on the rack moves", async ({
    page,
    browser,
  }, testInfo) => {
    expect(SHORT_ORIGIN.length).toBe(20);
    expect(LONG_ORIGIN.length).toBe(60);
    const rows = standInRackRows(16);
    const first = rows[0];
    const copy = rows.find((row) => row.id === RACK_STAND_IN_COPY_ID)!;

    await page.setViewportSize({ width: 1600, height: 900 });
    await openRack(page, copyRack(SHORT_ORIGIN), 16);
    await expect(boardArt(page, first.id)).toHaveAttribute("data-turn", "90");

    // A plain board, turned on arrival: today's caption, no Started from line.
    const plain = await boxOf(captionFor(page, first.name), "the first board's caption");
    console.log(`[sf1] plain caption ${plain.height.toFixed(1)} tall`);
    expect(Math.abs(plain.height - 103.6)).toBeLessThanOrEqual(0.5);
    await expect(startedFromLine(page, first.name)).toHaveCount(0);
    const rack = await boxOf(hoverRoot(page), "the rack");
    expect(Math.abs(rack.height - ROW_BLOCK)).toBeLessThanOrEqual(0.5);
    const firstTop = (await boxOf(boardButton(page, first.id), "board 1")).y;
    expect(Math.abs(firstTop - rack.y - HOVER_ROW_TOP_ROOM)).toBeLessThanOrEqual(0.5);
    const heading = await boxOf(shapeHeading(page), "Shape a New Board");
    console.log(`[sf1] rack top ${rack.y.toFixed(1)}, Shape a New Board top ${heading.y.toFixed(1)}`);

    await look(page, "rack-1600-plain-light");
    await page.emulateMedia({ colorScheme: "dark" });
    await look(page, "rack-1600-plain-dark");
    await page.emulateMedia({ colorScheme: "light" });

    // The copy: Last touched alone, then Started from {name} on its own line, whole.
    await restOn(page, copy.id);
    await expect(captionFor(page, copy.name).locator("[data-rack-caption-line]")).toHaveText(
      RACK_COPY.lastTouched(copy.updatedAt),
    );
    const words = SHOP_COPY.rack.captionStartedFrom(SHORT_ORIGIN);
    expect(words).toBe(`Started from ${SHORT_ORIGIN}`);
    const line = startedFromLine(page, copy.name);
    await expect(line).toHaveText(words);
    await expect(line).toHaveAttribute("title", words);
    expect(await line.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const copyCaption = await boxOf(captionFor(page, copy.name), "the copy's caption");
    console.log(
      `[sf1] copy caption ${copyCaption.height.toFixed(1)} tall, bottom ${(copyCaption.y + copyCaption.height).toFixed(1)}`,
    );
    expect(Math.abs(copyCaption.height - (plain.height + 20.8))).toBeLessThanOrEqual(0.5);

    // Nothing on the rack moves.
    const rackAfter = await boxOf(hoverRoot(page), "the rack");
    expect(Math.abs(rackAfter.height - rack.height)).toBeLessThanOrEqual(0.5);
    expect(Math.abs((await boxOf(boardButton(page, first.id), "board 1")).y - firstTop)).toBeLessThanOrEqual(0.5);
    const headingAfter = await boxOf(shapeHeading(page), "Shape a New Board");
    expect(Math.abs(headingAfter.y - heading.y)).toBeLessThanOrEqual(0.5);
    const clear = headingAfter.y - (copyCaption.y + copyCaption.height);
    console.log(`[sf1] the copy's caption stands ${clear.toFixed(1)} clear of Shape a New Board`);
    expect(clear).toBeGreaterThanOrEqual(20);

    await look(page, "rack-1600-copy-light");
    await page.emulateMedia({ colorScheme: "dark" });
    await look(page, "rack-1600-copy-dark");
    await page.emulateMedia({ colorScheme: "light" });

    // A close-up of the copy's caption at three times the dots, for the look only.
    if (process.env.LOOK_SHOTS) {
      const context = await browser.newContext({
        baseURL: testInfo.project.use.baseURL,
        viewport: { width: 1600, height: 900 },
        deviceScaleFactor: 3,
      });
      const close = await context.newPage();
      await dismissBannerAndTip(close);
      await hideDevBadge(close);
      await openRack(close, copyRack(SHORT_ORIGIN), 16);
      await restOn(close, copy.id);
      const box = await boxOf(captionFor(close, copy.name), "the copy's caption");
      await close.evaluate(
        () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
      await close.screenshot({
        path: join(process.env.LOOK_SHOTS, "rack-caption-closeup-desktop.png"),
        clip: { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 },
        animations: "disabled",
      });
      await context.close();
    }

    // A 60-character original: cut with an ellipsis, the whole words its title, the caption no taller.
    await openRack(page, copyRack(LONG_ORIGIN), 16);
    await restOn(page, copy.id);
    const long = startedFromLine(page, copy.name);
    const longWords = SHOP_COPY.rack.captionStartedFrom(LONG_ORIGIN);
    await expect(long).toHaveText(longWords);
    await expect(long).toHaveAttribute("title", longWords);
    expect(await long.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    expect(await long.evaluate((el) => getComputedStyle(el).textOverflow)).toBe("ellipsis");
    expect(await long.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe("nowrap");
    const longCaption = await boxOf(captionFor(page, copy.name), "the long copy's caption");
    expect(Math.abs(longCaption.height - copyCaption.height)).toBeLessThanOrEqual(0.5);
    await look(page, "rack-1600-copy-long-light");
  });

  test("sf2. on a two-row rack a copy's Open This Board hangs below its row's band, and the rack holds still while the pointer rests on it", async ({
    page,
  }) => {
    const rows = standInRackRows(30);
    const copy = rows.find((row) => row.id === RACK_STAND_IN_COPY_ID)!;
    expect(copy.startedFromName).toBe("Fish");
    await openRack(page, `${RACK_STAND_IN_ROUTE}?boards=30`, 30);
    await restOn(page, copy.id);

    const rack = await boxOf(hoverRoot(page), "the rack");
    const open = captionFor(page, copy.name).getByRole("button", { name: RACK_COPY.open });
    const openBox = await boxOf(open, "Open This Board");
    console.log(
      `[sf2] Open This Board ${(openBox.y - rack.y).toFixed(1)}–${(openBox.y + openBox.height - rack.y).toFixed(1)} under the rack's top; row 2 starts at ${ROW_BLOCK}`,
    );
    expect(openBox.y).toBeGreaterThan(rack.y + ROW_BLOCK);

    // The way a shaper reaches for it: straight down off the turned board onto its caption, then along the caption to
    // the button (as test 8 goes straight down; a slant across row 1 would rest on a neighbour on the way).
    const { x: boardX } = await centreOf(page, copy.id);
    const captionBox = await boxOf(captionFor(page, copy.name), "the copy's caption");
    expect(boardX).toBeGreaterThan(captionBox.x);
    expect(boardX).toBeLessThan(captionBox.x + captionBox.width);
    const openY = openBox.y + openBox.height / 2;
    await page.mouse.move(boardX, openY, { steps: 8 });
    await page.mouse.move(openBox.x + openBox.width / 2, openY, { steps: 8 });
    // A check that nothing turns: the wait outlasts the 180 ms rest and a turn, by design (IN-08, as test 8).
    await page.waitForTimeout(400);
    await expect(boardArt(page, copy.id)).toHaveAttribute("data-turn", "90");
    for (const row of rows.slice(23)) await expect(boardArt(page, row.id)).toHaveAttribute("data-turn", "0");
    await expect(captionFor(page, copy.name)).toBeVisible();
    await look(page, "rack-1280-two-rows-copy");

    await open.click();
    await page.waitForURL("**/design/outline");
  });
});
