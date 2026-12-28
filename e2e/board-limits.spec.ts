import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { LIMIT_COPY, saveWindowWords } from "../components/limits/limit-copy";
import { PRIVATE_BOARDS_URL } from "../components/setup/use-private-count";
import type { TierView } from "../lib/entitlements/reader";
import { LIMITS, TIER_NAMES, type TierId } from "../lib/entitlements/tier-table";
import { boardFileName, readOneBoardFile } from "../lib/models/board-file";
import { parseSnapshot } from "../lib/models/design-snapshot";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { brandStandIn } from "./helpers/brand";
import { standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips, openPreset } from "./helpers/guide";
import { practiceCounts } from "./helpers/limits";
import { storedOpenBoard } from "./helpers/open-board";
import { settled } from "./helpers/settings";
import { tierView } from "./helpers/tier";

/**
 * A full rack and the Save button (Phase 28, D-02): a shaper whose plan has no room presses Save on a new board, the
 * server refuses it, and a window says so over a board that is exactly as it was.
 *
 * The suite is signed out and has no database. `standInClerk` makes the browser believe a shaper is signed in, so the
 * Save button opens its name box; the tier view with the brand stand-in plays that shaper's plan on the server; and
 * `practiceCounts` plays how many boards they already have. The server's refusal is the real Server Action's answer,
 * given from the practice count instead of a database's.
 *
 * Since plan 28-08 (D-14) the page knows its count, so a full rack opens the window at the press with no name asked. One
 * case, bl2, keeps the count unknown, so the server's own refusal through the name box stays walked.
 *
 * Every word checked here is read from the file the page itself reads, never typed into the spec.
 */

const SERVER = { timeout: 90_000 };

const nameBox = (page: Page) => page.getByRole("dialog", { name: "Name this board" });
const limitWindow = (page: Page) => page.locator("[data-board-limit]");
const saveButton = (page: Page) => page.getByRole("button", { name: "Save Board", exact: true });

/** The numbers the server answers for a shaper on `tier` with `saved` boards and no private ones. */
const roomOf = (tier: TierId, saved: number) => ({
  tier,
  saved,
  savedLimit: LIMITS[tier].savedBoards,
  private: 0,
  privateLimit: LIMITS[tier].privateBoards,
});

/**
 * A signed-in shaper as the server and the browser both see one: Clerk's stand-in in the browser, and on the server a
 * tier view with the brand stand-in (a tier view alone is a visitor, and a visitor is never counted).
 */
async function start(page: Page, view: TierView) {
  await dismissStrips(page);
  await hideDevBadge(page);
  await standInClerk(page, { signedIn: true });
  await tierView(page, view);
  await brandStandIn(page, "wide");
}

/** Presses Save on the never-saved board, types a name in the box that opens, and presses the box's Save. */
async function saveWithName(page: Page, name: string): Promise<void> {
  const save = saveButton(page);
  await expect(save).toBeVisible(SERVER);
  await expect(async () => {
    if (!(await nameBox(page).isVisible())) await save.click();
    await expect(nameBox(page)).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
  await settled(nameBox(page));
  await nameBox(page).getByLabel("Board name").fill(name);
  await nameBox(page).getByRole("button", { name: "Save", exact: true }).click();
}

/** The full-rack window once it is there, with the name box gone. */
async function windowOpened(page: Page): Promise<Locator> {
  const opened = page.locator('[data-board-limit="save"]');
  await expect(opened).toBeVisible(SERVER);
  await expect(nameBox(page)).toHaveCount(0);
  await settled(opened);
  return opened;
}

/** The strip that says the rack is full: once it is there, the page knows the count. */
async function rackKnownFull(page: Page): Promise<void> {
  await expect(page.locator("[data-rack-full-strip]")).toBeVisible(SERVER);
}

/**
 * The way in to the full-rack window at a rack the page knows is full (D-14): Save, and the window is there. No name is
 * asked for on the way: every change to the page is watched from before the press until the window is up, and the name
 * box must never have been in it. Every case that reaches the window comes through here, except the one that keeps the
 * count unknown.
 */
async function openSaveWindow(page: Page): Promise<Locator> {
  await rackKnownFull(page);
  await page.evaluate(() => {
    const seen = window as unknown as { __nameBoxSeen: boolean };
    seen.__nameBoxSeen = false;
    new MutationObserver(() => {
      if (document.getElementById("board-name-input")) seen.__nameBoxSeen = true;
    }).observe(document.body, { childList: true, subtree: true });
  });
  await saveButton(page).click();
  const opened = await windowOpened(page);
  expect(await page.evaluate(() => (window as unknown as { __nameBoxSeen: boolean }).__nameBoxSeen), "no name was asked for").toBe(false);
  return opened;
}

/** The board this browser is keeping as the one being worked on: its design, and whether it has ever been saved. */
async function boardOnScreen(page: Page) {
  await expect.poll(() => storedOpenBoard(page), SERVER).not.toBeNull();
  const kept = await storedOpenBoard(page);
  return { design: kept?.snapshot.design, modelId: kept?.modelId, snapshot: kept?.snapshot };
}

/**
 * A save that no limit stopped, as this signed-out suite ends one: the server has nobody signed in to save for, so the
 * name box stays open with its own "couldn't save" line. That line is the proof the server was asked and answered with
 * today's words; what matters here is that no limit window opened on the way.
 */
async function saveAndSeeNoWindow(page: Page, name: string): Promise<void> {
  await saveWithName(page, name);
  await expect(nameBox(page).getByText(/^Couldn't save/)).toBeVisible(SERVER);
  await expect(limitWindow(page)).toHaveCount(0);
}

/** Counts every request this page makes to the count route from here on. */
function countRouteRequests(page: Page): () => number {
  let asked = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === PRIVATE_BOARDS_URL) asked += 1;
  });
  return () => asked;
}

/** A deep copy with every number rounded to a millionth, so two readings of one board compare as the same board. */
function toTheMillionth<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, (_key, v) => (typeof v === "number" ? Number(v.toFixed(6)) : v))) as T;
}

/** Every line drawn in the page's main drawing, as its own path text, with the mouse parked out of the way. */
async function drawnLines(page: Page): Promise<string[]> {
  await page.mouse.move(0, 0);
  return page.locator("main svg path").evaluateAll((paths) => paths.map((path) => path.getAttribute("d") ?? ""));
}

test.describe("a full rack: Save on a new board opens a window, and the board stays as it was (D-02)", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  test("bl1. the free plan at its number: Save opens the window before any name is asked, it says why with four ways on, and nothing on the board moves", async ({ page }, testInfo) => {
    await start(page, "free");
    await practiceCounts(page, { saved: LIMITS.free.savedBoards });
    await openPreset(page, "fish", "TEMPLATE");
    // The strip takes a line of the page, so the drawing is read once it is there.
    await rackKnownFull(page);
    const address = page.url();
    const before = await boardOnScreen(page);
    expect(before.modelId).toBeNull();
    const linesBefore = await drawnLines(page);
    expect(linesBefore.length).toBeGreaterThan(0);

    const opened = await openSaveWindow(page);

    // What the plan saves, how many they have, and that the board stays open: the page's own words for these numbers.
    const words = saveWindowWords(roomOf("free", LIMITS.free.savedBoards));
    await expect(opened.locator("[data-board-limit-title]")).toHaveText(words.title);
    await expect(opened.locator("[data-board-limit-body]")).toHaveText(words.body);
    await expect(opened.locator("[data-board-limit-body]")).toContainText(`The ${TIER_NAMES.free} plan saves ${LIMITS.free.savedBoards} boards and you have ${LIMITS.free.savedBoards}`);
    await expect(opened.locator("[data-board-limit-body]")).toContainText(LIMIT_COPY.staysOpen);

    // The four ways on, and focus on the one that changes nothing.
    await expect(opened.locator("[data-board-limit-not-now]")).toHaveText(LIMIT_COPY.notNow);
    await expect(opened.locator("[data-board-limit-save-file]")).toHaveText(LIMIT_COPY.saveFile);
    await expect(opened.locator("[data-board-limit-my-boards]")).toHaveText(LIMIT_COPY.myBoards);
    await expect(opened.locator("[data-board-limit-my-boards]")).toHaveAttribute("href", "/");
    await expect(opened.locator("[data-board-limit-see-plans]")).toHaveText(LIMIT_COPY.seePlans);
    await expect(opened.locator("[data-board-limit-see-plans]")).toHaveAttribute("href", PRICING_ROUTE);
    await expect(opened.locator("[data-board-limit-not-now]")).toBeFocused();
    await expect(limitWindow(page)).toHaveCount(1);

    // The two plain buttons and the plain link beside them are drawn alike: each has an edge that can be seen. Read with
    // the focus moved off Not Now, whose own edge changes while it holds the focus, and polled because that edge fades
    // back over a moment.
    await opened.locator("[data-board-limit-title]").evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const edgesDrawn = () =>
      Promise.all(
        ["not-now", "save-file", "my-boards"].map((control) =>
          opened.locator(`[data-board-limit-${control}]`).evaluate((el) => {
            const style = getComputedStyle(el);
            return `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`;
          }),
        ),
      );
    await expect.poll(async () => new Set(await edgesDrawn()).size, { timeout: 10_000 }).toBe(1);
    const [edge] = await edgesDrawn();
    expect(edge).toMatch(/^1px solid /);
    expect(edge).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    await opened.locator("[data-board-limit-not-now]").focus();
    await opened.screenshot({ path: testInfo.outputPath("window.png"), animations: "disabled" });

    // The refusal moved nothing: same address, and no error line was left anywhere.
    expect(page.url()).toBe(address);

    await opened.locator("[data-board-limit-not-now]").click();
    await expect(limitWindow(page)).toHaveCount(0);

    // Still the never-saved board it was: Save still reads Save, the design is the same, and so is the drawing.
    await expect(saveButton(page)).toBeVisible();
    await expect(saveButton(page)).toBeEnabled();
    await expect(page.getByText("Not saved")).toHaveCount(0);
    const after = await boardOnScreen(page);
    expect(after.modelId).toBeNull();
    expect(after.design).toEqual(before.design);
    expect(await drawnLines(page)).toEqual(linesBefore);
    expect(page.url()).toBe(address);
  });
});

test.describe("Save as a File keeps the work (D-03)", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  test("bl2. the count unknown to the page: a name is typed, the server refuses with its own numbers, and one file keeps the board under that name", async ({ page }) => {
    await start(page, "free");
    // The page never learns the count, so nothing says the rack is full until the server does.
    await page.route(`**${PRIVATE_BOARDS_URL}`, (route) => route.abort());
    await practiceCounts(page, { saved: LIMITS.free.savedBoards });
    await openPreset(page, "fish", "TEMPLATE");
    const before = await boardOnScreen(page);
    const downloads: string[] = [];
    page.on("download", (download) => downloads.push(download.suggestedFilename()));

    await expect(page.locator("[data-rack-full-strip]")).toHaveCount(0);
    await saveWithName(page, "Salt Fish");
    const opened = await windowOpened(page);
    await expect(opened.locator("[data-board-limit-body]")).toHaveText(saveWindowWords(roomOf("free", LIMITS.free.savedBoards)).body);
    // The server's numbers are the page's now: the strip has them too.
    await expect(page.locator("[data-rack-full-strip]")).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"), opened.locator("[data-board-limit-save-file]").click()]);

    // The file carries the typed name, and the window says so and stays where it is.
    const fileName = boardFileName("Salt Fish");
    expect(download.suggestedFilename()).toBe(fileName);
    expect(fileName).toContain("Salt Fish");
    await expect(opened.locator("[data-board-limit-file-note]")).toHaveText(LIMIT_COPY.savedAsFile(fileName));
    await expect(opened).toBeVisible();
    expect(downloads).toEqual([fileName]);

    // The file reads back through the app's own reader as the board on screen, under the typed name.
    const path = await download.path();
    if (!path) throw new Error("the download has no file");
    const result = readOneBoardFile(readFileSync(path, "utf8"), {});
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.name).toBe("Salt Fish");
    expect(toTheMillionth(result.fields)).toEqual(toTheMillionth({ ...parseSnapshot(before.snapshot), boardName: "Salt Fish" }));

    // Nothing on the board moved: it is still never saved, with the design it had.
    await opened.locator("[data-board-limit-not-now]").click();
    await expect(limitWindow(page)).toHaveCount(0);
    const after = await boardOnScreen(page);
    expect(after.modelId).toBeNull();
    expect(after.design).toEqual(before.design);
    await expect(saveButton(page)).toBeEnabled();
  });
});

test.describe("where no limit applies, Save is exactly as it was", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  for (const view of ["live-interim", "live-today"] as const) {
    test(`bl3. as ${view} with a full practice rack: no window, and the count route is never asked`, async ({ page }) => {
      await start(page, view);
      await practiceCounts(page, { saved: LIMITS.free.savedBoards });
      const asked = countRouteRequests(page);
      await page.goto("/design/outline");
      await saveAndSeeNoWindow(page, "Salt Fish");
      expect(asked()).toBe(0);
    });
  }

  test("bl4. the new plans on and nothing counted for this browser: no window", async ({ page }) => {
    await start(page, "free");
    await page.goto("/design/outline");
    await saveAndSeeNoWindow(page, "Salt Fish");
  });

  test("bl5. the free plan with room for one more: no window", async ({ page }) => {
    await start(page, "free");
    await practiceCounts(page, { saved: LIMITS.free.savedBoards - 1 });
    await page.goto("/design/outline");
    await saveAndSeeNoWindow(page, "Salt Fish");
  });
});

test.describe("the top plan at its number", () => {
  test("bl6. the window has no plan to point at: no See Plans, and the other three ways on", async ({ page }) => {
    test.setTimeout(240_000);
    await start(page, "high");
    await practiceCounts(page, { saved: LIMITS.high.savedBoards });
    await page.goto("/design/outline");
    const opened = await openSaveWindow(page);

    const words = saveWindowWords(roomOf("high", LIMITS.high.savedBoards));
    await expect(opened.locator("[data-board-limit-title]")).toHaveText(words.title);
    await expect(opened.locator("[data-board-limit-body]")).toHaveText(words.body);
    await expect(opened.locator("[data-board-limit-see-plans]")).toHaveCount(0);
    await expect(opened.locator(`a[href="${PRICING_ROUTE}"]`)).toHaveCount(0);
    await expect(opened.locator("[data-board-limit-not-now]")).toBeFocused();
    await expect(opened.locator("[data-board-limit-save-file]")).toBeVisible();
    await expect(opened.locator("[data-board-limit-my-boards]")).toBeVisible();
  });
});

/**
 * The window on a phone, upright and on its side. Three sizes, each set by hand on the two phone projects, so the
 * finger-sized controls of a touch device are what is measured. A phone on its side is a short screen, whichever layout
 * its width picks, so what is checked there is only that the whole window is on the screen.
 */
test.describe("the window fits a phone", () => {
  const SIZES = [
    { name: "a small phone upright", width: 360, height: 740 },
    { name: "a phone upright", width: 390, height: 844 },
    { name: "a phone on its side", width: 844, height: 390 },
  ];

  for (const size of SIZES) {
    test(`bl7. ${size.name} (${size.width} by ${size.height}): the whole window is on the screen and every control takes a thumb`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name === "desktop", "a phone's sizes, measured with a phone's touch-sized controls");
      test.setTimeout(240_000);
      await page.setViewportSize({ width: size.width, height: size.height });
      await start(page, "free");
      await practiceCounts(page, { saved: LIMITS.free.savedBoards });
      await page.goto("/design/outline");
      const opened = await openSaveWindow(page);
      await opened.screenshot({ path: testInfo.outputPath(`window-${size.width}x${size.height}.png`), animations: "disabled" });

      // Inside the screen on every side.
      const box = await opened.boundingBox();
      if (!box) throw new Error("the window has no box");
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width + 0.5);
      expect(box.y + box.height).toBeLessThanOrEqual(size.height + 0.5);

      // Nothing cut off: the window shows all of its own content, with nothing to scroll to in either direction.
      const fit = await opened.evaluate((el) => ({
        across: el.scrollWidth - el.clientWidth,
        down: el.scrollHeight - el.clientHeight,
      }));
      expect(fit.across).toBeLessThanOrEqual(1);
      expect(fit.down).toBeLessThanOrEqual(1);

      // Every control is whole, inside the window, and at least 44 dots tall.
      for (const control of ["not-now", "save-file", "my-boards", "see-plans"]) {
        const inside = await opened.locator(`[data-board-limit-${control}]`).boundingBox();
        if (!inside) throw new Error(`${control} has no box`);
        expect(inside.height, control).toBeGreaterThanOrEqual(44);
        expect(inside.x, control).toBeGreaterThanOrEqual(box.x);
        expect(inside.x + inside.width, control).toBeLessThanOrEqual(box.x + box.width + 0.5);
        expect(inside.y + inside.height, control).toBeLessThanOrEqual(box.y + box.height + 0.5);
      }

      // The page behind it never scrolls sideways.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});

