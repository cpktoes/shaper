import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { bandBoardName } from "../components/design/board-name-copy";
import { OPEN_BOARD_STORAGE_KEY } from "../lib/models/open-board";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { SHOP_STAND_IN_SIXTY_NAME } from "../lib/shop/shop-stand-in";
import { hideDevBadge } from "./helpers/dev-badge";
import { openShopCard, quietShopPage, shopCard, shopCardBoxes, shopCards, shopStandIn } from "./helpers/shop";

/**
 * The Community Board Shop on the home page (Phase 21, 21-01): the shelf of twenty boards under the preset cards — ten a row
 * on a wide computer, one swiped row on an upright phone — its empty, error and many states, and the path from a card to a
 * copy on the TEMPLATE page. Every board is the dev-only Shop stand-in's (`lib/shop/shop-stand-in.ts`), so nothing here
 * reads or writes the database.
 */

const SHORTBOARD = `Shortboard 6'0"`;

/** One line of the kicker's small type: 12 dots at a 1.4 leading. */
const KICKER_LINE = 12 * 1.4;

/**
 * A picture for the orchestrator's and the founder's look (the shape of `look` in e2e/shop-mark-on-pages.spec.ts, copied,
 * not shared): nothing unless `LOOK_SHOTS` names a folder, and then the window as it stands, saved there as
 * `${name}-${project}.png`.
 */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

/** The Shop's section at the top of the window, and the kicker paragraph's height in dots. */
async function shelfAtTop(page: Page): Promise<number> {
  await page.evaluate(() => document.querySelector("[data-shop-section]")?.scrollIntoView({ block: "start", behavior: "instant" as ScrollBehavior }));
  const box = await page.locator("[data-shop-kicker]").boundingBox();
  return box!.height;
}

/** The browser's kept copy of the open board, parsed, or null. */
async function keptCopy(page: Page): Promise<{ modelId: string | null; dirty: boolean; startedFromBoard?: { id: string; name: string } | null; snapshot: { design: { boardName: string } } } | null> {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  }, OPEN_BOARD_STORAGE_KEY);
}

test.describe("the Community Board Shop on the home page", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000);
    await quietShopPage(page);
  });

  test("s1. twenty cards stand after the preset cards, each a standing board over three lines, none saying Start Shaping", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("[data-shop-section]");
    await expect(section).toBeVisible({ timeout: 30_000 });
    await expect(section.getByRole("heading", { level: 2 })).toHaveText(SHOP_COPY.heading);
    await expect(section).toContainText(SHOP_COPY.kicker);
    await expect(shopCards(page)).toHaveCount(20);

    // The section stands after the preset cards on the page.
    const after = await page.evaluate(() => {
      const column = document.querySelector("[data-setup-column]");
      const shop = document.querySelector("[data-shop-section]");
      return column !== null && shop !== null && (column.compareDocumentPosition(shop) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    expect(after).toBe(true);

    // No card says Start Shaping — the preset cards keep that word to themselves.
    for (const text of await shopCards(page).allTextContents()) expect(text).not.toContain("Start Shaping");

    // Sketch 024's F: the board stands nose up in a 250-dot panel with its fins, and three lines sit beneath it — the name,
    // the length by width with the litres, and five stars with the figure and the count.
    const card = shopCard(page, SHORTBOARD);
    const panel = card.locator("[data-shop-card-panel]");
    expect((await panel.boundingBox())?.height).toBeCloseTo(250, 0);
    const board = await card.locator("[data-shop-card-board]").boundingBox();
    expect(board!.height).toBeGreaterThan(board!.width * 2);
    expect(await card.locator("[data-shop-card-fins] line").count()).toBeGreaterThan(0);
    await expect(card.locator("[data-shop-card-name]")).toHaveText(SHORTBOARD);
    const dims = (await card.locator("[data-shop-card-dims]").textContent()) ?? "";
    expect(dims).toMatch(/^6'0" × .+" · \d+\.\d L$/);
    const rating = card.locator("[data-shop-card-rating]");
    await expect(rating.locator("[data-shop-five-stars] svg")).toHaveCount(5);
    await expect(rating).toHaveText("4.8 (40)");
    // Spoken: the name, the length by width, the litres and the rating, joined by ", ".
    await expect(card).toHaveAttribute("aria-label", [SHORTBOARD, ...dims.split(" · "), "★ 4.8 (40)"].join(", "));

    // The 60-character name is whole in the tooltip and the spoken name; nobody has rated it, so its stars are empty.
    const sixty = shopCard(page, SHOP_STAND_IN_SIXTY_NAME);
    await expect(sixty).toHaveAttribute("title", SHOP_STAND_IN_SIXTY_NAME);
    expect(await sixty.getAttribute("aria-label")).toContain(SHOP_STAND_IN_SIXTY_NAME);
    await expect(sixty.locator("[data-shop-card-rating]")).toHaveText(SHOP_COPY.notRatedWords);
    await expect(sixty.locator('[data-shop-card-rating] [data-shop-star-fill="0"]')).toHaveCount(5);
    // One line each: the name never wraps, however long.
    const nameBox = await sixty.locator("[data-shop-card-name]").boundingBox();
    expect(nameBox!.height).toBeLessThan(13 * 1.45 * 1.5);

    // Twenty boards and no more: no VIEW ALL, and no shelf line naming it — the kicker reads exactly as before.
    await expect(page.locator("[data-shop-view-all]")).toHaveCount(0);
    await expect(page.locator("[data-shop-shelf-line]")).toHaveCount(0);
    await expect(section.locator("[data-shop-kicker]")).toHaveText(SHOP_COPY.kicker, { useInnerText: true });
  });

  test("s2. a computer stands ten cards a row at 1600 dots and seven at 1280, wrapping, never scrolling sideways", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the grid is the computer's");
    for (const [width, perRow] of [
      [1600, 10],
      [1280, 7],
    ] as const) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/");
      await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
      const boxes = await shopCardBoxes(page);
      const firstRow = boxes.filter((box) => Math.abs(box.y - boxes[0].y) < 1);
      expect(firstRow, `${width} dots`).toHaveLength(perRow);
      expect(boxes[0].width).toBeGreaterThanOrEqual(142);
      const grid = page.locator("[data-shop-row]");
      expect(await grid.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
  });

  test("s3. an upright phone swipes one row of 142-dot cards that starts at the 16-dot gutter and snaps card by card", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "the swipe row is the phone's");
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const row = page.locator("[data-shop-row]");
    await row.scrollIntoViewIfNeeded();
    expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    const boxes = await shopCardBoxes(page);
    expect(boxes[0].width).toBeCloseTo(142, 0);
    expect(boxes[0].x).toBeCloseTo(16, 0);
    // Every card in one row.
    expect(boxes.every((box) => Math.abs(box.y - boxes[0].y) < 1)).toBe(true);

    // A part-card push lands a card on a snap point: the row comes to rest a whole number of cards along.
    await row.evaluate((el) => el.scrollBy({ left: 100, behavior: "instant" as ScrollBehavior }));
    await expect
      .poll(async () => row.evaluate((el) => el.scrollLeft), { timeout: 5_000 })
      .toBeGreaterThan(0);
    const step = 142 + 12;
    const rest = await row.evaluate((el) => el.scrollLeft);
    const along = rest / step;
    expect(Math.abs(along - Math.round(along))).toBeLessThan(0.05);
  });

  test("s4. an empty Shop shows its one line and no VIEW ALL; a failed read shows the error line; a full Shop offers VIEW ALL", async ({ page }) => {
    await shopStandIn(page, "empty");
    await page.goto("/");
    const section = page.locator("[data-shop-section]");
    await expect(section.locator("[data-shop-empty]")).toHaveText(SHOP_COPY.empty, { timeout: 30_000 });
    await expect(shopCards(page)).toHaveCount(0);
    await expect(page.locator("[data-shop-row]")).toHaveCount(0);
    await expect(page.locator("[data-shop-view-all]")).toHaveCount(0);
    await expect(page.locator("[data-shop-shelf-line]")).toHaveCount(0);

    await shopStandIn(page, "error");
    await page.goto("/");
    await expect(section.locator("[data-shop-error]")).toHaveText(SHOP_COPY.error, { timeout: 30_000 });
    await expect(section.getByRole("heading", { level: 2 })).toHaveText(SHOP_COPY.heading);
    await expect(page.locator("[data-shop-shelf-line]")).toHaveCount(0);

    await shopStandIn(page, "many");
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const viewAll = page.locator("[data-shop-view-all]");
    await expect(viewAll).toHaveAttribute("href", "/shop");
    await expect(viewAll).toHaveAttribute("aria-label", SHOP_COPY.viewAllLabel);
    await expect(viewAll).toHaveText(SHOP_COPY.viewAll);
    // VIEW ALL drawn, so the kicker says what the shelf is: the founder's sentence follows it in the same paragraph
    // (quick 261215-s5j).
    await expect(section.locator("[data-shop-shelf-line]")).toHaveText(SHOP_COPY.shelfLine);
    await expect(section.locator("[data-shop-kicker]")).toHaveText(`${SHOP_COPY.kicker} ${SHOP_COPY.shelfLine}`, {
      useInnerText: true,
    });
  });

  test("s5. pressing a card opens its preview, and Open as a Copy puts the board on TEMPLATE remembering where it came from", async ({ page }) => {
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const preview = await openShopCard(page, SHORTBOARD);
    await expect(preview.getByRole("heading").first()).toContainText(SHOP_COPY.heading);
    await expect(preview.locator("[data-shop-preview-name]")).toHaveText(SHORTBOARD);
    await expect(preview.locator("[data-shop-wire-outline]")).toHaveAttribute("d", /^M-?\d/, { timeout: 30_000 });
    const openCopy = preview.locator("[data-shop-preview-open-copy]");
    await expect(openCopy).toBeEnabled({ timeout: 30_000 });
    await openCopy.click();
    await expect(page).toHaveURL(/\/design\/outline$/, { timeout: 30_000 });
    // A new, unsaved board: the band reads Untitled until it is saved (`bandBoardName`), and the board carries the
    // original's name, ready for its first save.
    await expect(page.locator("[data-board-name-band]").first()).toContainText(bandBoardName(null, SHORTBOARD));
    await expect.poll(async () => (await keptCopy(page))?.startedFromBoard?.name, { timeout: 30_000 }).toBe(SHORTBOARD);
    const kept = await keptCopy(page);
    expect(kept?.modelId).toBeNull();
    expect(kept?.dirty).toBe(true);
    expect(kept?.snapshot.design.boardName).toBe(SHORTBOARD);
  });

  test("s6. with a board in progress, Open as a Copy asks first, in its own words", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button").filter({ hasText: "Start Shaping" }).first().click();
    await expect(page).toHaveURL(/\/design\/outline$/, { timeout: 30_000 });
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const preview = await openShopCard(page, "Fish");
    const openCopy = preview.locator("[data-shop-preview-open-copy]");
    await expect(openCopy).toBeEnabled({ timeout: 30_000 });
    await openCopy.click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText(SHOP_COPY.openCopyMode.title);
    await confirm.getByRole("button", { name: SHOP_COPY.openCopyMode.action }).click();
    await expect(page).toHaveURL(/\/design\/outline$/, { timeout: 30_000 });
    await expect.poll(async () => (await keptCopy(page))?.startedFromBoard?.name, { timeout: 30_000 }).toBe("Fish");
  });

  test("s7. a Shop bigger than the shelf says so in the kicker's own paragraph — one line at 1600 on a computer, no new paragraph on a phone", async ({ page }, testInfo) => {
    await hideDevBadge(page);
    const desktop = testInfo.project.name === "desktop";
    if (desktop) await page.setViewportSize({ width: 1600, height: 1000 });

    // Twenty boards: the shelf is the whole Shop, and the kicker reads as it always has.
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    await expect(page.locator("[data-shop-shelf-line]")).toHaveCount(0);
    const twenty = await shelfAtTop(page);
    await look(page, "shelf-twenty");

    // More than twenty: VIEW ALL, and the founder's sentence flowing on from the kicker in the same paragraph.
    await shopStandIn(page, "many");
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const line = page.locator("[data-shop-shelf-line]");
    await expect(line).toHaveText(SHOP_COPY.shelfLine);
    expect(await line.evaluate((el) => el.closest("p")?.hasAttribute("data-shop-kicker") ?? false)).toBe(true);
    // The section's only paragraph is the kicker: the sentence added none.
    expect(await page.locator("[data-shop-section]").evaluate((el) => el.querySelectorAll(":scope > p").length)).toBe(1);
    const many = await shelfAtTop(page);
    if (desktop) expect(many, "the kicker with its sentence is one line at 1600").toBeLessThan(KICKER_LINE * 1.5);
    await look(page, "shelf-many");

    const lines = (height: number) => (height / KICKER_LINE).toFixed(2);
    testInfo.annotations.push(
      { type: "kicker-twenty", description: `${twenty.toFixed(1)} dots = ${lines(twenty)} lines` },
      { type: "kicker-many", description: `${many.toFixed(1)} dots = ${lines(many)} lines` },
    );
  });
});
