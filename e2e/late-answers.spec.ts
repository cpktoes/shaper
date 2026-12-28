import { expect, test, type Page, type Request, type Route } from "@playwright/test";
import { PRIVATE_BOARDS_URL } from "../components/setup/use-private-count";
import { LIMITS } from "../lib/entitlements/tier-table";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import { standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips, openPreset } from "./helpers/guide";
import { practiceCounts } from "./helpers/limits";
import { storedOpenBoard } from "./helpers/open-board";
import { asShaper } from "./helpers/plan";
import { goToScreen } from "./helpers/screens";
import { settled } from "./helpers/settings";

/**
 * An answer from the server arrives after the shaper has opened another board (Phase 28, plan 28-10). The first board's
 * save, its error line and its name are its own: the board now on screen has a clean Save, and nothing about the first
 * one can reach it.
 *
 * The suite is signed out and has no database, so no first save can succeed here: held and then let go, it comes back as
 * a failure (nobody is signed in) or, with a full practice rack, as a refusal. Both are answers about the first board. A
 * late Delete, a late Rename and a save waiting for a display name can't be walked this way; `design-store.test.ts` and
 * `save-button-source.test.ts` in `components/design/` hold those.
 */

const SERVER = { timeout: 90_000 };
/** How long a check that nothing happened gives it to happen, once the answer is in. */
const NOTHING_HAPPENS_MS = 1_500;
const FIRST_NAME = "Salt Fish";
const SECOND_NAME = "Second Board";

const nameBox = (page: Page) => page.getByRole("dialog", { name: "Name this board" });
const limitWindow = (page: Page) => page.locator("[data-board-limit]");
const saveButton = (page: Page) => page.getByRole("button", { name: "Save Board", exact: true });
const notSaved = (page: Page) => page.getByRole("button", { name: "Not saved", exact: true });

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one Save button and one store on every device: the computer proves it");
  test.setTimeout(240_000);
  await dismissStrips(page);
  await hideDevBadge(page);
  await standInClerk(page, { signedIn: true });
  await asShaper(page, "free");
});

/** Holds every request `isHeld` picks out until `release`; `asked` counts them. */
async function hold(page: Page, isHeld: (request: Request) => boolean) {
  let asked = 0;
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/*", async (route: Route) => {
    if (!isHeld(route.request())) return route.fallback();
    asked += 1;
    await released;
    await route.fallback();
  });
  return { asked: () => asked, release };
}

/** A first save under `name`: the Server Action's own request, which carries the name. */
const isSaveOf = (name: string) => (request: Request) =>
  request.method() === "POST" && request.headers()["next-action"] !== undefined && (request.postData() ?? "").includes(name);

/** Marks the page, so a walk can show it was never loaded again (a reload would forget everything anyway). */
const markPage = (page: Page) => page.evaluate(() => void ((window as unknown as { __samePage: boolean }).__samePage = true));
const samePage = (page: Page) => page.evaluate(() => (window as unknown as { __samePage?: boolean }).__samePage === true);

/** Opens another preset in place of the board on screen, by the app's own links, with no reload. */
async function openAnotherPreset(page: Page, presetId: string): Promise<void> {
  const preset = BOARD_PRESETS.find((p) => p.id === presetId);
  if (!preset) throw new Error(`no ${presetId} preset`);
  await page.locator("nav:not([data-step-nav])").getByRole("link", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL(/\/$/, SERVER);
  await page.getByRole("button").filter({ hasText: preset.name }).filter({ hasText: "Start Shaping" }).first().click();
  // The board in progress was never saved, so the app asks before it goes.
  await page.getByRole("alertdialog").getByRole("button", { name: /Start New/ }).click();
  await expect(page).toHaveURL(/\/design\/outline$/, SERVER);
}

/** Opens the name box with Save and types `name` in it. */
async function typeName(page: Page, name: string): Promise<void> {
  await saveButton(page).click();
  await expect(nameBox(page)).toBeVisible();
  await settled(nameBox(page));
  await nameBox(page).getByLabel("Board name").fill(name);
}

/** The board on screen as this browser keeps it, once it has been kept and is not `previous`. */
async function keptBoard(page: Page, previous?: string): Promise<string> {
  await expect.poll(async () => JSON.stringify(await storedOpenBoard(page)), SERVER).not.toBe(previous ?? "null");
  // The copy is written a moment after the last change; let the last one land.
  await page.waitForTimeout(1_000);
  return JSON.stringify(await storedOpenBoard(page));
}

/** Presses the first board's save and leaves it on its way, with its name box put away. */
async function saveOnItsWay(page: Page) {
  const save = await hold(page, isSaveOf(FIRST_NAME));
  await openPreset(page, "fish", "TEMPLATE");
  await markPage(page);
  await typeName(page, FIRST_NAME);
  await nameBox(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(save.asked, SERVER).toBe(1);
  await page.keyboard.press("Escape");
  await expect(nameBox(page)).toHaveCount(0);
  // On its own board it reads as it always has.
  await expect(saveButton(page)).toHaveText("Saving…");
  await expect(saveButton(page)).toBeDisabled();
  return save;
}

/** Another board is open while the first save is held: its Save is ready, and works. Leaves a name typed in its box. */
async function anotherBoardIsReady(page: Page): Promise<string> {
  const first = await keptBoard(page);
  await openAnotherPreset(page, "shortboard");
  await expect(saveButton(page)).toHaveText("Save");
  await expect(saveButton(page)).toBeEnabled();
  const second = await keptBoard(page, first);
  await typeName(page, SECOND_NAME);
  return second;
}

/** Nothing about the first board reached the second: its box and what was typed, its Save, its design, its address. */
async function secondBoardUntouched(page: Page, second: string): Promise<void> {
  await page.waitForTimeout(NOTHING_HAPPENS_MS);
  await expect(limitWindow(page)).toHaveCount(0);
  await expect(nameBox(page)).toBeVisible();
  await expect(nameBox(page).getByLabel("Board name")).toHaveValue(SECOND_NAME);
  await expect(nameBox(page).getByText(/^Couldn't save/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(nameBox(page)).toHaveCount(0);
  await expect(notSaved(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveText("Save");
  await expect(saveButton(page)).toBeEnabled();
  expect(JSON.stringify(await storedOpenBoard(page))).toBe(second);
  expect(await samePage(page), "the page was never loaded again").toBe(true);
}

test("la1. a first save still on its way when another board is opened: the new board's Save is ready, and the late failure changes nothing on it", async ({ page }) => {
  const save = await saveOnItsWay(page);
  const second = await anotherBoardIsReady(page);

  // The store says in the console, never on the screen, that a board no longer shown was not saved.
  const landed = page.waitForEvent("console", { predicate: (m) => m.text().includes("no longer on screen"), ...SERVER });
  save.release();
  await landed;
  await secondBoardUntouched(page, second);
});

test("la2. a refusal for want of room that arrives after another board was opened: no window, and the new board's name box stays", async ({ page }) => {
  // The page never learns the count, so the press goes to the server and the server refuses it.
  await page.route(`**${PRIVATE_BOARDS_URL}`, (route) => route.abort());
  await practiceCounts(page, { saved: LIMITS.free.savedBoards });
  const save = await saveOnItsWay(page);
  const second = await anotherBoardIsReady(page);

  const answered = page.waitForResponse((response) => isSaveOf(FIRST_NAME)(response.request()), SERVER);
  save.release();
  await (await answered).finished();
  await secondBoardUntouched(page, second);
});

/** Types the board's name in SUMMARY's Board Name box, so Save sends it straight to the server with no box. */
async function nameOnSummary(page: Page, name: string): Promise<void> {
  await goToScreen(page, "SUMMARY");
  await page.getByLabel("Board Name").fill(name);
}

test("la3. a first save that failed: Not saved stays with its own board", async ({ page }) => {
  await openPreset(page, "fish", "TEMPLATE");
  await markPage(page);
  await nameOnSummary(page, FIRST_NAME);
  await saveButton(page).click();
  await expect(notSaved(page)).toBeVisible(SERVER);

  await openAnotherPreset(page, "shortboard");
  await expect(notSaved(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveText("Save");
  await expect(saveButton(page)).toBeEnabled();
  expect(await samePage(page), "the page was never loaded again").toBe(true);
});

/**
 * A press goes on by itself after five seconds without a count. Stretched here, before the page loads, so a slow machine
 * can't end the wait before the other board is open.
 */
const stretchTheWait = (page: Page) =>
  page.addInitScript(() => {
    const real = window.setTimeout;
    window.setTimeout = ((run: TimerHandler, ms?: number, ...rest: unknown[]) =>
      real(run, ms === 5_000 ? 120_000 : ms, ...rest)) as typeof window.setTimeout;
  });

test("la4. a press still waiting for the rack's count when another board is opened: nothing is saved under the old name", async ({ page }) => {
  await stretchTheWait(page);
  await practiceCounts(page, { saved: LIMITS.free.savedBoards });
  await openPreset(page, "fish", "TEMPLATE");
  await markPage(page);
  await expect(page.locator("[data-rack-full-strip]")).toBeVisible(SERVER);
  await nameOnSummary(page, FIRST_NAME);

  let saves = 0;
  page.on("request", (request) => {
    if (isSaveOf(FIRST_NAME)(request)) saves += 1;
  });
  const count = await hold(page, (request) => new URL(request.url()).pathname === PRIVATE_BOARDS_URL);
  // A board was deleted on another device meanwhile, so the fresh count has room.
  await practiceCounts(page, { saved: LIMITS.free.savedBoards - 1 });
  await saveButton(page).click();
  await expect.poll(count.asked, SERVER).toBe(1);

  await openAnotherPreset(page, "shortboard");
  const answered = page.waitForResponse((response) => new URL(response.url()).pathname === PRIVATE_BOARDS_URL, SERVER);
  count.release();
  await (await answered).finished();
  await page.waitForTimeout(NOTHING_HAPPENS_MS);

  expect(saves, "nothing was sent under the first board's name").toBe(0);
  await expect(nameBox(page)).toHaveCount(0);
  await expect(limitWindow(page)).toHaveCount(0);
  await expect(notSaved(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveText("Save");
  await expect(saveButton(page)).toBeEnabled();
  // Its own press is an ordinary one: the name box opens, empty.
  await saveButton(page).click();
  await expect(nameBox(page)).toBeVisible(SERVER);
  await expect(nameBox(page).getByLabel("Board name")).toHaveValue("");
  expect(await samePage(page), "the page was never loaded again").toBe(true);
});

for (const { id, pressed, press, name } of [
  { id: "la5", pressed: "Save", press: (page: Page) => saveButton(page).click(), name: FIRST_NAME },
  { id: "la6", pressed: "Untitled in the tab band", press: (page: Page) => page.locator("[data-board-name-band]").click(), name: null },
]) {
  test(`${id}. ${pressed}, still waiting for the rack's count when another never-saved board is opened, and the rack is still full: no window opens over the new board`, async ({
    page,
  }) => {
    await stretchTheWait(page);
    await practiceCounts(page, { saved: LIMITS.free.savedBoards });
    await openPreset(page, "fish", "TEMPLATE");
    await markPage(page);
    await expect(page.locator("[data-rack-full-strip]")).toBeVisible(SERVER);
    if (name !== null) await nameOnSummary(page, name);

    const count = await hold(page, (request) => new URL(request.url()).pathname === PRIVATE_BOARDS_URL);
    await press(page);
    await expect.poll(count.asked, SERVER).toBe(1);

    await openAnotherPreset(page, "shortboard");
    const answered = page.waitForResponse((response) => new URL(response.url()).pathname === PRIVATE_BOARDS_URL, SERVER);
    count.release();
    await (await answered).finished();
    await page.waitForTimeout(NOTHING_HAPPENS_MS);

    await expect(limitWindow(page)).toHaveCount(0);
    await expect(nameBox(page)).toHaveCount(0);
    await expect(saveButton(page)).toHaveText("Save");
    await expect(saveButton(page)).toBeEnabled();
    // The new board's own press is about the new board: the rack is full, so its window opens.
    await saveButton(page).click();
    await expect(limitWindow(page)).toHaveCount(1, SERVER);
    expect(await samePage(page), "the page was never loaded again").toBe(true);
  });
}
