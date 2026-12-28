import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Download, type Locator, type Page } from "@playwright/test";
import { LIMIT_COPY, nameBoxLineWords, saveWindowWords, stripWords } from "../components/limits/limit-copy";
import { BOARD_FILE_COPY } from "../components/setup/board-file-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { PRIVATE_BOARDS_URL } from "../components/setup/use-private-count";
import { LIMITS, type TierId } from "../lib/entitlements/tier-table";
import { boardFileName, boardFileText, buildBoardFile, readOneBoardFile } from "../lib/models/board-file";
import { parseSnapshot } from "../lib/models/design-snapshot";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips, openPreset } from "./helpers/guide";
import { practiceCounts } from "./helpers/limits";
import { asShaper, asUnreadable } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { storedOpenBoard } from "./helpers/open-board";
import { goToScreen } from "./helpers/screens";
import { settled } from "./helpers/settings";
import { tierView } from "./helpers/tier";

/**
 * What the design pages say about the number of boards a plan saves, before a save is ever sent (Phase 28, plan 28-08;
 * D-01, D-06, D-14, D-20): the strip over a never-saved board when the rack is full, the full-rack window that opens at
 * the press, before any name is asked, and the name box's line that says which board this will be.
 *
 * The suite is signed out and has no database. `standInClerk` makes the browser believe a shaper is signed in, `asShaper`
 * plays that shaper's plan on the server, and `practiceCounts` plays how many boards they already have, read through the
 * real count route.
 *
 * Every word checked here is read from the file the page itself reads, never typed into the spec.
 */

const SERVER = { timeout: 90_000 };

const strip = (page: Page) => page.locator("[data-rack-full-strip]");
const nameBox = (page: Page) => page.getByRole("dialog", { name: "Name this board" });
const limitWindow = (page: Page) => page.locator("[data-board-limit]");
/** The name box's line that says which board this will be, and the unseen copy that holds its room. */
const numberLine = (page: Page) => nameBox(page).locator("[data-save-box-board-number]");
const numberRoom = (page: Page) => nameBox(page).locator("[data-save-box-board-number-room]");
const shopLine = (page: Page) => nameBox(page).locator("[data-save-box-shop-line]");
/** The board's name at the end of the tab band, pressed to name (or rename) the board. */
const bandName = (page: Page) => page.locator("[data-board-name-band]");
const saveButton = (page: Page) => page.getByRole("button", { name: "Save Board", exact: true });

/** The numbers the page works with for a shaper on `tier` with `saved` boards and no private ones. */
const roomOf = (tier: TierId, saved: number) => ({
  tier,
  saved,
  savedLimit: LIMITS[tier].savedBoards,
  private: 0,
  privateLimit: LIMITS[tier].privateBoards,
});

/** What every case shares: the two older strips put away, and a shaper the browser believes is signed in. */
async function quiet(page: Page) {
  await dismissStrips(page);
  await hideDevBadge(page);
  await standInClerk(page, { signedIn: true });
}

/** A signed-in shaper on `tier` who already has `saved` boards. */
async function start(page: Page, tier: TierId, saved: number, privateBoards = 0) {
  await quiet(page);
  await asShaper(page, tier);
  await practiceCounts(page, { saved, private: privateBoards });
}

/** Counts every request this page makes to the count route from here on. */
function countRouteRequests(page: Page): () => number {
  let asked = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === PRIVATE_BOARDS_URL) asked += 1;
  });
  return () => asked;
}

/** The next answer of the count route, whatever it says. */
const countAnswered = (page: Page) =>
  page.waitForResponse((response) => new URL(response.url()).pathname === PRIVATE_BOARDS_URL, SERVER);

/**
 * Presses `control` and answers the full-rack window it opens. Every change to the page is watched from before the press
 * until the window is up: the name box must never have been in it (D-14).
 */
async function windowAtOnce(page: Page, control: Locator): Promise<Locator> {
  await page.evaluate(() => {
    const seen = window as unknown as { __nameBoxSeen: boolean };
    seen.__nameBoxSeen = false;
    new MutationObserver(() => {
      if (document.getElementById("board-name-input")) seen.__nameBoxSeen = true;
    }).observe(document.body, { childList: true, subtree: true });
  });
  await control.click();
  const opened = page.locator('[data-board-limit="save"]');
  await expect(opened).toBeVisible(SERVER);
  await settled(opened);
  await expect(limitWindow(page)).toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { __nameBoxSeen: boolean }).__nameBoxSeen), "no name was asked for").toBe(false);
  return opened;
}

/** Opens the name box with Save, on a page whose rack is not known to be full. */
async function openNameBox(page: Page): Promise<Locator> {
  const save = saveButton(page);
  await expect(save).toBeVisible(SERVER);
  await expect(async () => {
    if (!(await nameBox(page).isVisible())) await save.click();
    await expect(nameBox(page)).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
  await settled(nameBox(page));
  return nameBox(page);
}

/** Presses Save as a File in the open window and answers the file the browser received. */
async function keepAsFile(page: Page, opened: Locator): Promise<Download> {
  const [download] = await Promise.all([page.waitForEvent("download"), opened.locator("[data-board-limit-save-file]").click()]);
  return download;
}

async function readBack(download: Download) {
  const path = await download.path();
  if (!path) throw new Error("the download has no file");
  const result = readOneBoardFile(readFileSync(path, "utf8"), {});
  if (!result.ok) throw new Error("the file does not read back");
  return result;
}

/** A deep copy with every number rounded to a millionth, so two readings of one board compare as the same board. */
function toTheMillionth<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, (_key, v) => (typeof v === "number" ? Number(v.toFixed(6)) : v))) as T;
}

/** One small edit on TEMPLATE, waited for until this browser has kept it, and the board as it then stands. */
async function editBoard(page: Page) {
  await expect.poll(() => storedOpenBoard(page), SERVER).not.toBeNull();
  const before = JSON.stringify((await storedOpenBoard(page))?.snapshot.design);
  const slider = page.getByRole("slider").nth(1);
  await slider.focus();
  await slider.press("ArrowRight");
  await slider.press("ArrowRight");
  await expect.poll(async () => JSON.stringify((await storedOpenBoard(page))?.snapshot.design), SERVER).not.toBe(before);
  // The copy is written a moment after the last change; let the last press land in it.
  await page.waitForTimeout(1_000);
  return storedOpenBoard(page);
}

/** Opens the first saved board of the practice rack on TEMPLATE, and answers its name. */
async function openSavedBoard(page: Page): Promise<string> {
  const [first] = standInRackRows(4);
  await page.goto(`${RACK_STAND_IN_ROUTE}?boards=4`);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(4, SERVER);
  await page.getByRole("group", { name: RACK_COPY.captionGroup(first.name) }).getByRole("button", { name: RACK_COPY.open }).click();
  await page.waitForURL("**/design/outline", SERVER);
  await expect(bandName(page)).toHaveText(first.name, SERVER);
  return first.name;
}

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

test.describe("the strip over a board that has never been saved, when the rack is full (D-01, D-20)", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  test("bls1. at the plan's number: one line that counts against the plan, one count asked for, and See Plans goes to the plans page", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    const asked = countRouteRequests(page);
    await openPreset(page, "fish", "TEMPLATE");
    await expect(strip(page)).toBeVisible(SERVER);
    await expect(strip(page).locator("p")).toHaveText(stripWords(roomOf("free", LIMITS.free.savedBoards)).text);
    await expect(strip(page).locator("p")).toContainText(`${LIMITS.free.savedBoards} of ${LIMITS.free.savedBoards} boards saved`);
    expect(asked(), "one ask as the page loads").toBe(1);
    await look(page, "strip");

    // The board under it is an ordinary board: it can be walked from page to page with the strip above it.
    await goToScreen(page, "ROCKER");
    await expect(strip(page)).toBeVisible();
    expect(asked(), "the next design page asks nothing more").toBe(1);

    const seePlans = strip(page).locator("[data-rack-full-see-plans]");
    await expect(seePlans).toHaveText(LIMIT_COPY.seePlans);
    await expect(seePlans).toHaveAttribute("href", PRICING_ROUTE);
    await seePlans.click();
    await page.waitForURL(`**${PRICING_ROUTE}`, SERVER);
  });

  test("bls2. over the plan's number: what the plan saves and how many they have, and never a count in front of a smaller one", async ({ page }) => {
    const saved = LIMITS.free.savedBoards + 9;
    await start(page, "free", saved);
    await page.goto("/design/outline");
    await expect(strip(page)).toBeVisible(SERVER);
    const text = (await strip(page).locator("p").textContent()) ?? "";
    expect(text).toBe(stripWords(roomOf("free", saved)).text);
    expect(text).toContain(String(saved));
    expect(text).not.toMatch(/\d+ of \d+/);
    await look(page, "strip-over");
  });

  test("bls3. the top plan at its number: the strip has no plan to point at", async ({ page }) => {
    await start(page, "high", LIMITS.high.savedBoards);
    await page.goto("/design/outline");
    await expect(strip(page)).toBeVisible(SERVER);
    await expect(strip(page).locator("p")).toHaveText(stripWords(roomOf("high", LIMITS.high.savedBoards)).text);
    await expect(strip(page).getByRole("link")).toHaveCount(0);
  });

  test("bls4. put away: gone on every design page and after a reload, and back on a new visit", async ({ page, context }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    await page.goto("/design/outline");
    await expect(strip(page)).toBeVisible(SERVER);
    await strip(page).getByRole("button", { name: LIMIT_COPY.dismiss }).click();
    await expect(strip(page)).toHaveCount(0);
    await goToScreen(page, "RAILS");
    await expect(strip(page)).toHaveCount(0);

    const answered = countAnswered(page);
    await page.reload();
    await answered;
    await expect(saveButton(page)).toBeVisible(SERVER);
    await expect(strip(page)).toHaveCount(0);

    // A new tab is a new visit: the browser keeps the dismissal for the one tab only.
    const again = await context.newPage();
    await quiet(again);
    await again.goto("/design/outline");
    await expect(strip(again)).toBeVisible(SERVER);
    await again.close();
  });

  test("bls5. a saved board open: no strip, at the plan's number and over it", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    await freshPracticeRack(page);
    for (const saved of [LIMITS.free.savedBoards, LIMITS.free.savedBoards + 9]) {
      await practiceCounts(page, { saved });
      const name = await openSavedBoard(page);

      // Loaded afresh, the saved board comes back a moment after the page does, so a count may be asked for: whatever it
      // says, nothing is drawn.
      await page.reload();
      await expect(bandName(page)).toHaveText(name, SERVER);
      await page.waitForTimeout(1_500);
      await expect(strip(page)).toHaveCount(0);
    }
  });

  test("bls6. room for one more: the count is known and there is no strip", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards - 1);
    const answered = countAnswered(page);
    await page.goto("/design/outline");
    expect(await (await answered).json()).toEqual({ used: 0, saved: LIMITS.free.savedBoards - 1 });
    await expect(saveButton(page)).toBeVisible(SERVER);
    await page.waitForTimeout(500);
    await expect(strip(page)).toHaveCount(0);
  });

  for (const view of ["live-today", "live-interim", "unreadable"] as const) {
    test(`bls7. as ${view} with a full practice rack: no strip, and no count is ever asked for`, async ({ page }) => {
      await quiet(page);
      if (view === "unreadable") await asUnreadable(page);
      else {
        await asShaper(page, "free");
        await tierView(page, view);
      }
      await practiceCounts(page, { saved: LIMITS.free.savedBoards });
      const asked = countRouteRequests(page);
      await page.goto("/design/outline");
      await expect(saveButton(page)).toBeVisible(SERVER);
      await goToScreen(page, "ROCKER");
      await page.waitForTimeout(1_000);
      await expect(strip(page)).toHaveCount(0);
      expect(asked()).toBe(0);
    });
  }

  test("bls8. the strip is never on paper", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    await page.goto("/design/rails");
    await expect(strip(page)).toBeVisible(SERVER);
    await page.emulateMedia({ media: "print" });
    await expect(strip(page)).toBeHidden();
  });
});

test.describe("a full rack: the window at the press, before any name is asked (D-14)", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  test("bls9. a board with no name: Save opens the window with fresh numbers, the file is an untitled one, and the board and its last edit stay", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    const asked = countRouteRequests(page);
    await openPreset(page, "fish", "TEMPLATE");
    await expect(strip(page)).toBeVisible(SERVER);
    const before = await editBoard(page);
    expect(before?.modelId).toBeNull();

    const opened = await windowAtOnce(page, saveButton(page));
    await expect(opened.locator("[data-board-limit-body]")).toHaveText(saveWindowWords(roomOf("free", LIMITS.free.savedBoards)).body);
    expect(asked(), "one ask as the page loaded, and a fresh one at the press").toBe(2);
    await look(page, "window-at-once");

    const download = await keepAsFile(page, opened);
    const fileName = boardFileName(LIMIT_COPY.untitledFile);
    expect(download.suggestedFilename()).toBe(fileName);
    await expect(opened.locator("[data-board-limit-file-note]")).toHaveText(LIMIT_COPY.savedAsFile(fileName));
    const kept = await readBack(download);
    expect(kept.name).toBe(LIMIT_COPY.untitledFile);
    expect(toTheMillionth({ ...kept.fields, boardName: "" })).toEqual(toTheMillionth(parseSnapshot(before?.snapshot)));

    await opened.locator("[data-board-limit-not-now]").click();
    await expect(limitWindow(page)).toHaveCount(0);
    const after = await storedOpenBoard(page);
    expect(after?.modelId).toBeNull();
    expect(after?.snapshot.design).toEqual(before?.snapshot.design);
    await expect(bandName(page)).toHaveText("Untitled");
    await expect(saveButton(page)).toBeEnabled();
    await expect(page.getByText("Not saved")).toHaveCount(0);
  });

  test("bls10. a board file opens as usual at a full rack, and Save opens the window with the board's own name on its file", async ({ page }) => {
    const name = "Friend's Fish";
    const fields = parseSnapshot(standInRackRows(4)[1].snapshot);
    await start(page, "free", LIMITS.free.savedBoards);
    await page.goto("/");
    const file = { name: boardFileName(name), mimeType: "application/json", buffer: Buffer.from(boardFileText(buildBoardFile(name, fields, new Date())), "utf8") };
    await expect(async () => {
      const [chooser] = await Promise.all([
        page.waitForEvent("filechooser", { timeout: 5_000 }),
        page.getByRole("button", { name: BOARD_FILE_COPY.button }).click({ timeout: 5_000 }),
      ]);
      await chooser.setFiles(file);
      await expect(page).toHaveURL(/\/design\/outline$/, { timeout: 15_000 });
    }).toPass(SERVER);
    await expect(strip(page)).toBeVisible(SERVER);
    await expect.poll(async () => (await storedOpenBoard(page))?.snapshot.design.boardName, SERVER).toBe(name);
    const before = await storedOpenBoard(page);

    const opened = await windowAtOnce(page, saveButton(page));
    const download = await keepAsFile(page, opened);
    expect(download.suggestedFilename()).toBe(boardFileName(name));
    const kept = await readBack(download);
    expect(kept.name).toBe(name);
    expect(toTheMillionth(kept.fields)).toEqual(toTheMillionth(parseSnapshot(before?.snapshot)));

    await opened.locator("[data-board-limit-not-now]").click();
    await expect(limitWindow(page)).toHaveCount(0);
    const after = await storedOpenBoard(page);
    expect(after?.modelId).toBeNull();
    expect(after?.snapshot.design).toEqual(before?.snapshot.design);
  });

  test("bls11. a board deleted on another device since the page loaded: the name box opens, no window, and the strip goes", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    await page.goto("/design/outline");
    await expect(strip(page)).toBeVisible(SERVER);
    await practiceCounts(page, { saved: LIMITS.free.savedBoards - 1 });
    await saveButton(page).click();
    await expect(nameBox(page)).toBeVisible(SERVER);
    await expect(limitWindow(page)).toHaveCount(0);
    await expect(strip(page)).toHaveCount(0);
  });

  test("bls12. a saved board at a full rack saves over as ever: no window, no name box and no count asked for (D-04)", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    await freshPracticeRack(page);
    const asked = countRouteRequests(page);
    await openSavedBoard(page);
    const slider = page.getByRole("slider").nth(1);
    await slider.focus();
    await slider.press("ArrowRight");
    // The save over is sent and answered. (The answer is a failure here: this suite's server has nobody signed in.)
    const notSaved = page.getByRole("button", { name: "Not saved" }).filter({ visible: true });
    await expect(notSaved).toBeVisible(SERVER);
    const sent = page.waitForRequest((request) => request.method() === "POST" && "next-action" in request.headers(), SERVER);
    await notSaved.click();
    await sent;
    await expect(notSaved).toBeVisible(SERVER);
    await expect(limitWindow(page)).toHaveCount(0);
    await expect(nameBox(page)).toHaveCount(0);
    expect(asked()).toBe(0);
  });

  test("bls13. the board's name in the tab band does the same: the window at the press, and no name box", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    await page.goto("/design/outline");
    await expect(strip(page)).toBeVisible(SERVER);
    const opened = await windowAtOnce(page, bandName(page));
    const download = await keepAsFile(page, opened);
    expect(download.suggestedFilename()).toBe(boardFileName(LIMIT_COPY.untitledFile));
    await opened.locator("[data-board-limit-not-now]").click();
    await expect(limitWindow(page)).toHaveCount(0);
    await expect(nameBox(page)).toHaveCount(0);
    await expect(bandName(page)).toHaveText("Untitled");
  });

  for (const [what, prepare] of [
    ["room on the rack", (page: Page) => practiceCounts(page, { saved: LIMITS.free.savedBoards - 1 })],
    ["the count unknown to the page", (page: Page) => page.route(`**${PRIVATE_BOARDS_URL}`, (route) => route.abort())],
  ] as const) {
    test(`bls14. the name in the tab band with ${what}: the name box opens as ever, and no window`, async ({ page }) => {
      await start(page, "free", LIMITS.free.savedBoards);
      await prepare(page);
      await page.goto("/design/outline");
      await expect(async () => {
        if (!(await nameBox(page).isVisible())) await bandName(page).click();
        await expect(nameBox(page)).toBeVisible({ timeout: 3_000 });
      }).toPass(SERVER);
      await expect(limitWindow(page)).toHaveCount(0);
      await expect(strip(page)).toHaveCount(0);
    });
  }
});

test.describe("the box that names a new board says which one it will be (D-06, D-20)", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  for (const [tier, saved, privates] of [
    ["free", 1, 0],
    ["low", 11, 2],
    ["high", 12, 12],
  ] as const) {
    test(`bls15. the ${tier} plan with ${saved} saved: the line counts the board about to be saved, beside the Shop line`, async ({ page }) => {
      await start(page, tier, saved, privates);
      await page.goto("/design/outline");
      await openNameBox(page);
      const limit = LIMITS[tier].savedBoards;
      const words = nameBoxLineWords(saved, limit);
      expect(words).toContain(`board ${saved + 1} of ${limit}`);
      await expect(numberLine(page)).toHaveText(words!, SERVER);
      await expect(shopLine(page)).toBeVisible();
      if (tier === "low") {
        await expect(shopLine(page)).toHaveText(`${SHOP_COPY.saveBox.leadAllowance(LIMITS.low.privateBoards!, privates)}${SHOP_COPY.saveBox.link}`, SERVER);
      }
      await look(page, `name-box-${tier}`);
    });
  }

  test("bls16. the number arrives a moment after the box opens: the box and its Save button are exactly where they were", async ({ page }) => {
    await start(page, "free", 1);
    let land: () => void = () => undefined;
    const landed = new Promise<void>((resolve) => (land = resolve));
    await page.route(`**${PRIVATE_BOARDS_URL}`, async (route) => {
      await landed;
      await route.continue();
    });
    await page.goto("/design/outline");
    const box = await openNameBox(page);
    const save = box.getByRole("button", { name: "Save", exact: true });
    await expect(numberRoom(page)).toHaveCount(1);
    await expect(numberLine(page)).toHaveCount(0);
    const before = [await box.boundingBox(), await save.boundingBox()];
    land();
    await expect(numberLine(page)).toBeVisible(SERVER);
    expect([await box.boundingBox(), await save.boundingBox()]).toEqual(before);
  });

  test("bls17. a count that can't be read: no board-number line, no error, and Save there to press", async ({ page }) => {
    await start(page, "free", 1);
    await page.route(`**${PRIVATE_BOARDS_URL}`, (route) => route.abort());
    await page.goto("/design/outline");
    const failed = page.waitForEvent("requestfailed", { predicate: (request) => request.url().endsWith(PRIVATE_BOARDS_URL), ...SERVER });
    const box = await openNameBox(page);
    await failed;
    await page.waitForTimeout(500);
    await expect(numberLine(page)).toHaveCount(0);
    await expect(shopLine(page)).toBeVisible();
    await expect(box.locator(".text-destructive")).toHaveCount(0);
    await expect(box.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
  });

  test("bls18. the box's own count finds no room: no board-number line, and the server's refusal opens the window at Save", async ({ page }) => {
    const saved = LIMITS.free.savedBoards + 9;
    await start(page, "free", saved);
    await page.route(`**${PRIVATE_BOARDS_URL}`, (route) => route.abort());
    const failed = page.waitForEvent("requestfailed", { predicate: (request) => request.url().endsWith(PRIVATE_BOARDS_URL), ...SERVER });
    await page.goto("/design/outline");
    await failed;
    await page.unroute(`**${PRIVATE_BOARDS_URL}`);
    const answered = countAnswered(page);
    const box = await openNameBox(page);
    expect(await (await answered).json()).toEqual({ used: 0, saved });
    await expect(strip(page), "the page knows now").toHaveCount(1);
    await expect(numberLine(page)).toHaveCount(0);

    await box.getByLabel("Board name").fill("Salt Fish");
    await box.getByRole("button", { name: "Save", exact: true }).click();
    await expect(limitWindow(page)).toBeVisible(SERVER);
    await expect(nameBox(page)).toHaveCount(0);
    const body = limitWindow(page).locator("[data-board-limit-body]");
    await expect(body).toHaveText(saveWindowWords(roomOf("free", saved)).body);
    expect(await body.textContent()).not.toMatch(/\d+ of \d+/);
  });

  for (const view of ["live-today", "live-interim", "unreadable"] as const) {
    test(`bls19. as ${view}: the box has no board-number line and holds no room for one`, async ({ page }) => {
      await quiet(page);
      if (view === "unreadable") await asUnreadable(page);
      else {
        await asShaper(page, "free");
        await tierView(page, view);
      }
      await practiceCounts(page, { saved: 1 });
      const asked = countRouteRequests(page);
      await page.goto("/design/outline");
      const box = await openNameBox(page);
      await page.waitForTimeout(500);
      await expect(numberLine(page)).toHaveCount(0);
      await expect(numberRoom(page)).toHaveCount(0);
      await expect(box.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
      expect(asked()).toBe(0);
    });
  }
});

/**
 * The strip and the name box on a phone, upright and on its side, with a phone's touch-sized controls. A phone on its side
 * is a short screen, whichever layout its width picks.
 */
test.describe("the strip and the name box fit a phone", () => {
  const SIZES = [
    { name: "a small phone upright", width: 360, height: 740 },
    { name: "a phone upright", width: 390, height: 844 },
    { name: "a phone on its side", width: 844, height: 390 },
  ];

  async function expectNoSidewaysScroll(page: Page) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
  /** The element is whole on the screen, and shows all of its own words. */
  async function expectWhole(locator: Locator, size: { width: number; height: number }, what: string) {
    const box = await locator.boundingBox();
    if (!box) throw new Error(`${what} has no box`);
    expect(box.x, what).toBeGreaterThanOrEqual(0);
    expect(box.y, what).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, what).toBeLessThanOrEqual(size.width + 0.5);
    expect(box.y + box.height, what).toBeLessThanOrEqual(size.height + 0.5);
    expect(await locator.evaluate((el) => el.scrollWidth - el.clientWidth), `${what} cut off across`).toBeLessThanOrEqual(1);
    return box;
  }

  for (const size of SIZES) {
    test(`bls20. ${size.name} (${size.width} by ${size.height}): the strip, at the number and over it`, async ({ page }) => {
      test.skip(test.info().project.name === "desktop", "a phone's sizes, measured with a phone's touch-sized controls");
      test.setTimeout(240_000);
      await page.setViewportSize({ width: size.width, height: size.height });
      await start(page, "free", LIMITS.free.savedBoards);
      for (const saved of [LIMITS.free.savedBoards, LIMITS.free.savedBoards + 9]) {
        await practiceCounts(page, { saved });
        await page.goto("/design/outline");
        await expect(strip(page).locator("p")).toHaveText(stripWords(roomOf("free", saved)).text, SERVER);
        await look(page, `strip-${saved}-${size.width}x${size.height}`);
        const box = await expectWhole(strip(page), size, "the strip");
        await expectWhole(strip(page).locator("p"), size, "the sentence");
        // The count is never split across the two lines.
        for (const count of await strip(page).locator("p span").all()) expect((await count.boundingBox())!.height).toBeLessThanOrEqual(21);
        // One line on its side, and never more than two upright: every dot is taken from the drawing.
        expect(box.height).toBeLessThanOrEqual(size.width > size.height ? 37 : 57);
        for (const control of ["see-plans", "dismiss"]) {
          const inside = await expectWhole(strip(page).locator(`[data-rack-full-${control}]`), size, control);
          expect(inside.height, control).toBeGreaterThanOrEqual(44);
        }
        await expectNoSidewaysScroll(page);
      }
      // A finger on the cross puts it away.
      await strip(page).locator("[data-rack-full-dismiss]").tap();
      await expect(strip(page)).toHaveCount(0);
    });

    test(`bls21. ${size.name} (${size.width} by ${size.height}): the name box with its board number and its longest Shop line`, async ({ page }) => {
      test.skip(test.info().project.name === "desktop", "a phone's sizes, measured with a phone's touch-sized controls");
      test.setTimeout(240_000);
      await page.setViewportSize({ width: size.width, height: size.height });
      await start(page, "low", 11, 0);
      await page.goto("/design/outline");
      const box = await openNameBox(page);
      await expect(numberLine(page)).toBeVisible(SERVER);
      await expect(shopLine(page)).toHaveText(`${SHOP_COPY.saveBox.leadAllowance(LIMITS.low.privateBoards!, 0)}${SHOP_COPY.saveBox.link}`, SERVER);
      await look(page, `name-box-${size.width}x${size.height}`);
      await expectWhole(box, size, "the box");
      await expectWhole(numberLine(page), size, "the board-number line");
      await expectWhole(shopLine(page), size, "the Shop line");
      for (const name of ["Save", "Close"]) {
        const button = await expectWhole(box.getByRole("button", { name, exact: true }), size, name);
        expect(button.height, name).toBeGreaterThanOrEqual(44);
      }
      await expectNoSidewaysScroll(page);

      // With the box's failure line under the field too, Save can still be reached.
      await box.getByRole("button", { name: "Save", exact: true }).tap();
      await expect(box.locator(".text-destructive")).toBeVisible();
      await expectWhole(box.getByRole("button", { name: "Save", exact: true }), size, "Save under an error line");
    });
  }
});
