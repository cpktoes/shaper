import { expect, test, type Locator, type Page, type Response } from "@playwright/test";
import { YOUR_DATA_COPY } from "../components/account/your-data-copy";
import { buildDesignsExport, designsExportFileName } from "../lib/account/account-data";
import type { ImportLeftOut } from "../lib/account/import-designs";
import type { ModelRow } from "../lib/db/schema";
import { LIMITS, type TierId } from "../lib/entitlements/tier-table";
import { standInRackRows } from "../lib/models/rack-stand-in";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { hideDevBadge } from "./helpers/dev-badge";
import { displayNameDialog, projectName } from "./helpers/display-name";
import { dismissStrips } from "./helpers/guide";
import { practiceCounts } from "./helpers/limits";
import { asShaper, asUnreadable } from "./helpers/plan";
import { shopStandIn } from "./helpers/shop";
import { tierView } from "./helpers/tier";
import { brandStandIn } from "./helpers/brand";

/**
 * Import my designs on a plan with a saved-board limit (Phase 28, D-09, D-10, D-21, D-22), walked in a browser: a file of
 * two or more new boards is a tick list before anything is added, the ticks are held to the room, a board left out for
 * its name can be renamed on its row, and the page names what did not come in.
 *
 * The suite is signed out and has no database. `asShaper` plays the shaper's plan and `practiceCounts` how many boards
 * they have, and on a test server the two account actions then answer as they would for that shaper, writing nothing. The
 * answer keeps no memory between calls. The page is `/test-your-data`, the real Your data page on a box painted like
 * Clerk's own panel.
 *
 * Every file is made by the app's own writer (`buildDesignsExport`), every number comes from the tier table, and every
 * word is read from the file the page itself reads.
 */

const IMPORT = YOUR_DATA_COPY.import;
const CHOOSE = IMPORT.choose;
const SERVER = { timeout: 90_000 };

/** A name the Shop can't show, the one the import's own unit tests use, and one it can. */
const RUDE_NAME = "Sh1t Stick";
const CLEAN_NAME = "Sunday Log";

/** One real design that every board in these files carries: a practice board's own. */
const SNAPSHOT = standInRackRows(5)[4].snapshot;

const boardName = (n: number) => `Walk Board ${String(n).padStart(3, "0")}`;
const namesOf = (count: number) => Array.from({ length: count }, (_, i) => boardName(i + 1));

/** An Export my designs file holding a board for each name, in this order, exactly as the app writes one. */
function designsFile(names: readonly string[]) {
  const rows = names.map((name, i) => {
    const when = new Date(Date.UTC(2026, 0, 1, 0, i));
    return { id: boardId(i + 1), name, snapshot: SNAPSHOT, createdAt: when, updatedAt: when } as unknown as ModelRow;
  });
  const now = new Date(Date.UTC(2026, 11, 27));
  return {
    name: designsExportFileName(now),
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(buildDesignsExport(rows, null, now))),
  };
}

/** The id the file gives its nth board. */
const boardId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const panel = (page: Page) => page.locator("[data-your-data-stand-in-panel]");
const ticks = (page: Page) => page.locator("[data-import-ticks]");
const list = (page: Page) => ticks(page).getByRole("list", { name: CHOOSE.listLabel });
const rows = (page: Page) => page.locator("[data-import-tick-row]");
const row = (page: Page, name: string) => rows(page).filter({ hasText: name });
const box = (page: Page, name: string) => row(page, name).getByRole("checkbox");
const chosenLine = (page: Page) => page.locator("[data-import-tick-chosen]");
const tickAll = (page: Page) => page.locator("[data-import-tick-all]");
const untickAll = (page: Page) => page.locator("[data-import-untick-all]");
const importButton = (page: Page) => panel(page).getByRole("button", { name: IMPORT.importButton, exact: true });
const leftOutList = (page: Page) => page.locator("[data-import-left-out]");
const nameBox = (page: Page) => page.locator("[data-import-row-name]");
const nameField = (page: Page) => page.locator("[data-import-display-name]");

/** Opens the practice Your data page and hands the import a file through its own button. */
async function openWithFile(page: Page, names: readonly string[]): Promise<void> {
  await dismissStrips(page);
  await hideDevBadge(page);
  await page.goto("/test-your-data");
  await giveFile(page, names);
}

async function giveFile(page: Page, names: readonly string[]): Promise<void> {
  const button = panel(page).getByRole("button", { name: IMPORT.button, exact: true });
  await expect(button).toBeVisible(SERVER);
  await expect
    .poll(() => button.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), SERVER)
    .toBe(true);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
  await chooser.setFiles(designsFile(names));
}

/** A question to the server from this page: a Server Action is a POST to the page's own address. */
const isAsk = (response: Response) =>
  response.request().method() === "POST" && new URL(response.url()).pathname === "/test-your-data";

/** The names of the rows that are ticked, in the list's order. */
async function tickedNames(page: Page): Promise<string[]> {
  return rows(page).evaluateAll((all) =>
    all
      .filter((li) => li.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked)
      .map((li) => li.querySelector("label > span")?.textContent ?? ""),
  );
}

/** The left-out list as the page shows it: the names under one reason. */
const leftOutNames = (page: Page, reason: ImportLeftOut["reason"]) =>
  leftOutList(page).locator(`[data-import-left-out-reason="${reason}"] li`);

const countLine = (tier: TierId, newBoards: number, roomFor: number) => CHOOSE.countLine({ newBoards, copies: 0, tier, roomFor });
const doneLine = (added: number) => IMPORT.done({ added, alreadyThere: 0, copies: 0, failed: [] });

/** Nothing on the page is wider than the screen. */
async function noSidewaysScroll(page: Page): Promise<void> {
  const wide = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll("main, [data-your-data-stand-in-panel], [data-import-ticks], [data-import-ticks] ul")]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => `${el.tagName} ${el.scrollWidth} > ${el.clientWidth}`),
  );
  expect(wide).toEqual([]);
}

/** The element is wholly on the screen, below whatever bar the page keeps at its top. */
async function onScreen(page: Page, locator: Locator, what: string): Promise<void> {
  const place = await locator.evaluate((el) => {
    const { top, bottom, left, right } = el.getBoundingClientRect();
    const main = document.querySelector("main")!.getBoundingClientRect();
    return { top, bottom, left, right, from: main.top, to: Math.min(main.bottom, window.innerHeight), wide: window.innerWidth };
  });
  expect(place.top, `${what}'s top`).toBeGreaterThanOrEqual(place.from - 1);
  expect(place.bottom, `${what}'s foot`).toBeLessThanOrEqual(place.to + 1);
  expect(place.left, `${what}'s left`).toBeGreaterThanOrEqual(0);
  expect(place.right, `${what}'s right`).toBeLessThanOrEqual(place.wide + 1);
}

const FREE_ONE_LEFT = LIMITS.free.savedBoards - 1;

test.describe("a file that holds more than the plan has room for (D-09)", () => {
  test("bi1. one saved on the free plan and a file of five: two ticked, another two chosen, two added, and the other three named", async ({
    page,
  }) => {
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 1 });
    const names = namesOf(5);
    await openWithFile(page, names);

    await expect(ticks(page)).toBeVisible(SERVER);
    await expect(ticks(page)).toContainText(countLine("free", 5, FREE_ONE_LEFT));
    await expect(ticks(page)).toContainText("To make room for more, delete boards from your rack. See Plans");
    await expect(page.locator("[data-import-in-shop]")).toHaveText(CHOOSE.inShop(5));
    await expect(rows(page)).toHaveCount(5);
    expect(await tickedNames(page)).toEqual(names.slice(0, 2));
    await expect(chosenLine(page)).toHaveText(CHOOSE.chosenLine(2, 5));
    for (const name of names.slice(2)) {
      await expect(box(page, name)).toBeDisabled();
      await expect(row(page, name)).toContainText(CHOOSE.rowReason("room", false));
    }

    // Untick the first and tick the third: at two again, no other can be ticked.
    await box(page, names[0]).uncheck();
    await expect(chosenLine(page)).toHaveText(CHOOSE.chosenLine(1, 5));
    await expect(box(page, names[4])).toBeEnabled();
    await box(page, names[2]).check();
    expect(await tickedNames(page)).toEqual([names[1], names[2]]);
    for (const name of [names[0], names[3], names[4]]) await expect(box(page, name)).toBeDisabled();

    await importButton(page).click();
    await expect(panel(page).getByText(doneLine(2), { exact: true })).toBeVisible(SERVER);
    await expect(leftOutList(page)).toContainText(IMPORT.leftOut.title(3));
    await expect(leftOutNames(page, "room")).toHaveText([names[0], names[3], names[4]]);

    // From the start again, one chosen off and nothing in its place: every other board could still have been ticked.
    await giveFile(page, names);
    await expect(ticks(page)).toBeVisible(SERVER);
    await expect(leftOutList(page)).toHaveCount(0);
    await box(page, names[1]).uncheck();
    await importButton(page).click();
    await expect(panel(page).getByText(doneLine(1), { exact: true })).toBeVisible(SERVER);
    await expect(leftOutList(page)).toHaveCount(0);
  });

  test("bi2. two short of the top plan's number and a file of five: two are ticked, and no See Plans is offered", async ({ page }) => {
    await asShaper(page, "high");
    await practiceCounts(page, { saved: LIMITS.high.savedBoards - 2 });
    await openWithFile(page, namesOf(5));
    await expect(ticks(page)).toContainText(countLine("high", 5, 2), SERVER);
    await expect(ticks(page)).toContainText("To make room for more, delete boards from your rack.");
    await expect(page.locator("[data-import-in-shop]")).toHaveCount(0);
    expect(await tickedNames(page)).toEqual(namesOf(2));
    await expect(page.locator("[data-import-see-plans]")).toHaveCount(0);
  });
});

test.describe("a file that fits (D-22)", () => {
  test("bi3. none saved and a file of two: both ticked, and Import is one press with nothing left out", async ({ page }) => {
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 0 });
    await openWithFile(page, namesOf(2));
    await expect(ticks(page)).toBeVisible(SERVER);
    expect(await tickedNames(page)).toEqual(namesOf(2));
    await expect(page.locator("[data-import-see-plans]")).toBeVisible();
    await importButton(page).click();
    await expect(panel(page).getByText(doneLine(2), { exact: true })).toBeVisible(SERVER);
    await expect(leftOutList(page)).toHaveCount(0);
  });

  test("bi4. none saved and a file of one: today's preview, with no list", async ({ page }) => {
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 0 });
    await openWithFile(page, namesOf(1));
    await expect(panel(page).getByText(IMPORT.willAdd(1, namesOf(1)), { exact: true })).toBeVisible(SERVER);
    await expect(importButton(page)).toBeEnabled();
    await expect(ticks(page)).toHaveCount(0);
    await expect(page.locator("[data-import-in-shop]")).toHaveText(CHOOSE.inShop(1));
  });
});

test.describe("a file whose list comes down to one board that fits (D-22)", () => {
  test("bi17. unticked while the copies stood beside it, then the copies taken away: the page says it will be added, and Import adds it", async ({
    page,
  }) => {
    await asShaper(page, "free");
    await practiceCounts(page, { saved: LIMITS.free.savedBoards - 2 });
    // The practice shaper has no boards of their own, so the file's second board is put on their account on the way back.
    let turned = 0;
    await page.route("**/test-your-data", async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      const response = await route.fetch();
      const answer = await response.text();
      const body = answer.replace('"signedIn":true,"ids":[]', `"signedIn":true,"ids":["${boardId(2)}"]`);
      if (body !== answer) turned += 1;
      await route.fulfill({ response, body });
    });
    const [fresh, there] = namesOf(2);
    await openWithFile(page, [fresh, there]);
    await expect(panel(page).getByText(IMPORT.willAdd(1, [fresh]), { exact: true })).toBeVisible(SERVER);
    await expect(ticks(page)).toHaveCount(0);

    const copies = panel(page).getByRole("checkbox", { name: IMPORT.copiesBox(1) });
    await copies.check();
    await expect(rows(page)).toHaveCount(2);
    // The copy's own name is asked about, and Import waits for the answer.
    await expect(importButton(page)).toBeEnabled(SERVER);
    expect(turned, "both of the page's questions were answered with that board on the account").toBe(2);
    expect(await tickedNames(page)).toEqual([fresh, `Copy of ${there}`]);
    await box(page, fresh).uncheck();
    await copies.uncheck();

    await expect(ticks(page)).toHaveCount(0);
    await expect(panel(page).getByText(IMPORT.willAdd(1, [fresh]), { exact: true })).toBeVisible();
    await importButton(page).click();
    await expect(
      panel(page).getByText(IMPORT.done({ added: 1, alreadyThere: 1, copies: 0, failed: [] }), { exact: true }),
    ).toBeVisible(SERVER);
    await expect(leftOutList(page)).toHaveCount(0);
  });
});

test.describe("a board whose name the Shop can't show (D-10, D-21, D-22)", () => {
  const FILE = [boardName(1), RUDE_NAME, boardName(3)];

  test("bi5. on the free plan its row is left out with its reason and a name box, and a name the Shop can show lets it in", async ({
    page,
  }) => {
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 0 });
    await openWithFile(page, FILE);
    await expect(ticks(page)).toBeVisible(SERVER);
    expect(await tickedNames(page)).toEqual([FILE[0], FILE[2]]);
    await expect(row(page, RUDE_NAME)).toContainText(CHOOSE.rowReason("name", false));
    await expect(box(page, RUDE_NAME)).toBeDisabled();
    await expect(nameBox(page)).toHaveCount(1);
    await expect(nameBox(page)).toHaveValue(RUDE_NAME);

    // Another name it can't show changes nothing on the row, and what was typed stays to be fixed.
    await nameBox(page).fill(`${RUDE_NAME} Two`);
    await Promise.all([page.waitForResponse(isAsk, SERVER), nameBox(page).press("Enter")]);
    await expect(importButton(page)).toBeEnabled(SERVER);
    await expect(box(page, RUDE_NAME)).toBeDisabled();
    await expect(nameBox(page)).toHaveValue(`${RUDE_NAME} Two`);

    await nameBox(page).fill(CLEAN_NAME);
    await nameBox(page).press("Enter");
    await expect(box(page, CLEAN_NAME)).toBeChecked(SERVER);
    await expect(nameBox(page)).toHaveCount(0);
    expect(await tickedNames(page)).toEqual([FILE[0], CLEAN_NAME, FILE[2]]);
    await importButton(page).click();
    await expect(panel(page).getByText(doneLine(3), { exact: true })).toBeVisible(SERVER);
    await expect(leftOutList(page)).toHaveCount(0);
  });

  test("bi6. left as it is, the page names it under that reason after Import", async ({ page }) => {
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 0 });
    await openWithFile(page, FILE);
    await expect(ticks(page)).toBeVisible(SERVER);
    await importButton(page).click();
    await expect(panel(page).getByText(doneLine(2), { exact: true })).toBeVisible(SERVER);
    await expect(leftOutNames(page, "name")).toHaveText([RUDE_NAME]);
  });

  test("bi16. with the connection down a new name is kept in its box and the page says so, and it goes in on the next try", async ({
    page,
  }) => {
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 0 });
    await openWithFile(page, FILE);
    await expect(ticks(page)).toBeVisible(SERVER);
    let down = true;
    await page.route("**/test-your-data", (route) =>
      down && route.request().method() === "POST" ? route.abort() : route.fallback(),
    );
    await nameBox(page).fill(CLEAN_NAME);
    await nameBox(page).press("Enter");
    await expect(panel(page).getByText(IMPORT.checkFailed, { exact: true })).toBeVisible(SERVER);
    await expect(nameBox(page)).toHaveValue(CLEAN_NAME);
    expect(await tickedNames(page)).toEqual([FILE[0], FILE[2]]);
    await expect(importButton(page)).toBeEnabled();

    down = false;
    await nameBox(page).press("Enter");
    await expect(box(page, CLEAN_NAME)).toBeChecked(SERVER);
    await expect(panel(page).getByText(IMPORT.checkFailed, { exact: true })).toHaveCount(0);
  });

  test("bi7. on the top plan every row is ticked and none says a word more than its name", async ({ page }) => {
    await asShaper(page, "high");
    await practiceCounts(page, { saved: 10 });
    await openWithFile(page, FILE);
    await expect(ticks(page)).toBeVisible(SERVER);
    expect(await tickedNames(page)).toEqual(FILE);
    await expect(rows(page)).toHaveText(FILE);
    await expect(nameBox(page)).toHaveCount(0);
  });

  test("bi8. on the middle plan with private boards left every row is ticked, and that one says it comes in private", async ({ page }) => {
    await asShaper(page, "low");
    await practiceCounts(page, { saved: 6, private: 2 });
    await openWithFile(page, FILE);
    await expect(ticks(page)).toBeVisible(SERVER);
    expect(await tickedNames(page)).toEqual(FILE);
    await expect(page.locator("[data-import-comes-private]")).toHaveCount(1);
    await expect(row(page, RUDE_NAME)).toContainText(CHOOSE.comesPrivate);
    await expect(nameBox(page)).toHaveCount(0);
  });
});

test.describe("a shaper with no display name (D-21)", () => {
  test("bi9. gives one in the section: a refused name says why, a saved one fills the room, and no pop-up opens", async ({
    page,
  }, testInfo) => {
    await asShaper(page, "free");
    await shopStandIn(page, "free");
    await practiceCounts(page, { saved: 0, named: false });
    await openWithFile(page, namesOf(5));
    await expect(nameField(page)).toBeVisible(SERVER);
    await expect(displayNameDialog(page)).toHaveCount(0);
    expect(await tickedNames(page)).toEqual([]);
    await expect(importButton(page)).toBeDisabled();

    const field = nameField(page).getByLabel(IMPORT.displayName.label);
    const saveName = nameField(page).getByRole("button", { name: IMPORT.displayName.save, exact: true });
    await field.fill(RUDE_NAME);
    await saveName.click();
    await expect(nameField(page).getByRole("alert")).toHaveText(SHOP_COPY.blockedName, SERVER);
    await expect(field).toHaveValue(RUDE_NAME);

    // The practice account has a name from here on, as a real one would once it is saved.
    await practiceCounts(page, { saved: 0 });
    await field.fill(projectName(testInfo, "Import Walk"));
    await saveName.click();
    await expect(nameField(page)).toHaveCount(0, SERVER);
    expect(await tickedNames(page)).toEqual(namesOf(LIMITS.free.savedBoards));
    await expect(displayNameDialog(page)).toHaveCount(0);
  });

  test("bi10. when only the server knows there is none, Import brings the field and no failure line", async ({ page }) => {
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 0 });
    await openWithFile(page, namesOf(2));
    await expect(ticks(page)).toBeVisible(SERVER);
    await expect(nameField(page)).toHaveCount(0);
    await practiceCounts(page, { saved: 0, named: false });
    await importButton(page).click();
    await expect(nameField(page)).toBeVisible(SERVER);
    await expect(importButton(page)).toBeDisabled(SERVER);
    await expect(panel(page).getByText(IMPORT.failed, { exact: true })).toHaveCount(0);
    await expect(displayNameDialog(page)).toHaveCount(0);
  });
});

test.describe("a file of 500 boards (D-22)", () => {
  test("bi11. a hundred start ticked, the list scrolls in its own box, and the controls stay in reach and answer", async ({ page }) => {
    // Reading 500 boards out of the file, before there is a list, takes the iPhone's engine 20 to 30 seconds on this test
    // server. It takes as long with no limit in force. Each press on the list is still held to the usual five seconds.
    test.setTimeout(240_000);
    await asShaper(page, "high");
    await practiceCounts(page, { saved: 0 });
    await openWithFile(page, namesOf(500));
    await expect(rows(page)).toHaveCount(500, SERVER);
    const most = LIMITS.high.savedBoards;
    await expect(chosenLine(page)).toHaveText(CHOOSE.chosenLine(most, 500));
    expect(await tickedNames(page)).toEqual(namesOf(most));

    // The list is far taller than its box; the page is not taller for it.
    const heights = await list(page).evaluate((el) => ({
      inside: el.scrollHeight,
      box: el.clientHeight,
      page: document.querySelector("main")!.scrollHeight,
      screen: window.innerHeight,
    }));
    expect(heights.inside).toBeGreaterThan(500 * 30);
    expect(heights.box).toBeLessThanOrEqual(heights.screen / 2 + 1);
    expect(heights.page).toBeLessThan(heights.screen * 3);

    await importButton(page).evaluate((el) => el.scrollIntoView({ block: "end" }));
    await list(page).evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
    await expect(row(page, boardName(500))).toBeInViewport();
    await onScreen(page, page.locator("[data-import-tick-count]"), "the count line");
    await onScreen(page, tickAll(page), "Tick all that fit");
    await onScreen(page, untickAll(page), "Untick all");
    await onScreen(page, importButton(page), "Import");

    await untickAll(page).click();
    await expect(chosenLine(page)).toHaveText(CHOOSE.chosenLine(0, 500));
    await expect(importButton(page)).toBeDisabled();
    await box(page, boardName(500)).check();
    await expect(chosenLine(page)).toHaveText(CHOOSE.chosenLine(1, 500));
    await tickAll(page).click();
    await expect(chosenLine(page)).toHaveText(CHOOSE.chosenLine(most, 500));
    // The shaper's own tick was kept.
    await expect(box(page, boardName(500))).toBeChecked();
  });
});

test.describe("with no limit in force the import is today's (D-22)", () => {
  /**
   * Today's preview, for a shaper no limit applies to. The practice answer stops at the limit, so in both states the test
   * server answers this signed-out suite `signedIn: false`. That one answer is turned, on its way back, into the one the
   * server gives a signed-in shaper with no limit in force: the account's ids and nothing else (28-05). What is walked is
   * that the page, told of no room, draws no list, no count, no word and no box, and offers Import as it always has.
   */
  async function todaysImport(page: Page) {
    await practiceCounts(page, { saved: 1 });
    let turned = 0;
    await page.route("**/test-your-data", async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      const response = await route.fetch();
      const answer = await response.text();
      const body = answer.replace('{"signedIn":false}', '{"signedIn":true,"ids":[]}');
      if (body !== answer) turned += 1;
      await route.fulfill({ response, body });
    });
    await openWithFile(page, namesOf(5));
    await expect(panel(page).getByText(IMPORT.willAdd(5, namesOf(5)), { exact: true })).toBeVisible(SERVER);
    expect(turned, "the server itself answered no room").toBe(1);
    await expect(importButton(page)).toBeEnabled();
    await expect(ticks(page)).toHaveCount(0);
    await expect(nameField(page)).toHaveCount(0);
    await expect(panel(page).getByRole("checkbox")).toHaveCount(0);
  }

  test("bi12. in the time before charging starts", async ({ page }) => {
    await tierView(page, "live-interim");
    await brandStandIn(page, "wide");
    await todaysImport(page);
  });

  test("bi13. when the plan can't be read", async ({ page }) => {
    await asUnreadable(page);
    await todaysImport(page);
  });
});

test.describe("on a phone, upright and on its side", () => {
  const SIZES = [
    { width: 360, height: 740 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ];

  for (const size of SIZES) {
    for (const count of [5, 500]) {
      test(`bi14. ${size.width} by ${size.height} with ${count} boards: everything is on the screen, finger-sized, and nothing is cut off`, async ({
        page,
      }, testInfo) => {
        test.skip(testInfo.project.name === "desktop", "a phone's own sizes and pointer");
        // Reading a file of 500 boards alone takes the test server's iPhone engine 24 to 30 seconds (as bi11).
        if (count > 100) test.setTimeout(240_000);
        await page.setViewportSize(size);
        // One board is left out for its name, so a name box is on the page too.
        await asShaper(page, "free");
        await practiceCounts(page, { saved: 1 });
        await openWithFile(page, [RUDE_NAME, ...namesOf(count).slice(1)]);
        await expect(rows(page)).toHaveCount(count, SERVER);

        await importButton(page).evaluate((el) => el.scrollIntoView({ block: "end" }));
        await onScreen(page, page.locator("[data-import-tick-count]"), "the count line");
        await onScreen(page, tickAll(page), "Tick all that fit");
        await onScreen(page, untickAll(page), "Untick all");
        await onScreen(page, list(page), "the list");
        await onScreen(page, importButton(page), "Import");

        const short = await page.evaluate(() =>
          [
            ...[...document.querySelectorAll("[data-import-tick-row]")].slice(0, 12),
            ...document.querySelectorAll("[data-import-row-name], [data-import-tick-all], [data-import-untick-all]"),
          ]
            .map((el) => el.getBoundingClientRect().height)
            .filter((height) => height < 43.5),
        );
        expect(short, "every row, name box and button is 44 dots tall or more").toEqual([]);

        // Each row's words are whole: nothing in it is wider than the row.
        const cut = await rows(page).evaluateAll((all) =>
          all
            .slice(0, 12)
            .flatMap((li) => [li, ...li.querySelectorAll("label, span, p, input[type=text]")])
            .filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline")
            .map((el) => el.outerHTML.slice(0, 80)),
        );
        expect(cut).toEqual([]);
        await noSidewaysScroll(page);
      });
    }
  }

  test("bi15. the display-name field fits the smallest phone, finger-sized", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "a phone's own sizes and pointer");
    await page.setViewportSize(SIZES[0]);
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 0, named: false });
    await openWithFile(page, namesOf(5));
    await expect(nameField(page)).toBeVisible(SERVER);
    for (const control of await nameField(page).locator("input, button").all()) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
    }
    await noSidewaysScroll(page);
  });
});
