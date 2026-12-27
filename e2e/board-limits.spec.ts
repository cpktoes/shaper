import { expect, test, type Locator, type Page } from "@playwright/test";
import { LIMIT_COPY, saveWindowWords } from "../components/limits/limit-copy";
import type { TierView } from "../lib/entitlements/reader";
import { LIMITS, TIER_NAMES, type TierId } from "../lib/entitlements/tier-table";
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

/**
 * The way in to the full-rack window, in one place: Save, a name, the box's Save, and the window is there with the name
 * box gone. Every case that reaches the window comes through here.
 */
async function openSaveWindow(page: Page, name: string): Promise<Locator> {
  await saveWithName(page, name);
  const opened = page.locator('[data-board-limit="save"]');
  await expect(opened).toBeVisible(SERVER);
  await expect(nameBox(page)).toHaveCount(0);
  await settled(opened);
  return opened;
}

/** The board this browser is keeping as the one being worked on: its design, and whether it has ever been saved. */
async function boardOnScreen(page: Page) {
  await expect.poll(() => storedOpenBoard(page), SERVER).not.toBeNull();
  const kept = await storedOpenBoard(page);
  return { design: kept?.snapshot.design, modelId: kept?.modelId };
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

  test("bl1. the free plan at its number: the server refuses, the window says why with four ways on, and nothing on the board moves", async ({ page }, testInfo) => {
    await start(page, "free");
    await practiceCounts(page, { saved: LIMITS.free.savedBoards });
    await openPreset(page, "fish", "TEMPLATE");
    const address = page.url();
    const before = await boardOnScreen(page);
    expect(before.modelId).toBeNull();
    const linesBefore = await drawnLines(page);
    expect(linesBefore.length).toBeGreaterThan(0);

    const opened = await openSaveWindow(page, "Salt Fish");

    // What the plan saves, how many they have, and that the board stays open: the page's own words for these numbers.
    const words = saveWindowWords(roomOf("free", LIMITS.free.savedBoards));
    await expect(opened.locator("[data-board-limit-title]")).toHaveText(words.title);
    await expect(opened.locator("[data-board-limit-body]")).toHaveText(words.body);
    await expect(opened.locator("[data-board-limit-body]")).toContainText(`${TIER_NAMES.free} saves ${LIMITS.free.savedBoards} boards and you have ${LIMITS.free.savedBoards}`);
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
