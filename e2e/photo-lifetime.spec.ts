import { expect, test, type Page } from "@playwright/test";
import { RACK_COPY } from "../components/setup/rack-config";
import { BOARD_FILE_COPY } from "../components/setup/board-file-copy";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { boardFileName, boardFileText, buildBoardFile } from "../lib/models/board-file";
import { parseSnapshot } from "../lib/models/design-snapshot";
import { OPEN_BOARD_STORAGE_KEY, OPEN_BOARD_WRITE_DEBOUNCE_MS } from "../lib/models/open-board";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { dismissStrips } from "./helpers/guide";
import { freshPracticeRack } from "./helpers/practice-rack";
import { madeUpBoardPhoto, photoRegistration, tracePhoto } from "./helpers/photo";
import { goToScreen } from "./helpers/screens";

/**
 * Phase 23, plan 23-02 — how long the traced photo lives, and where it never goes (D-16, D-18). The photo stays while a
 * shaper moves from TEMPLATE to another design page and back on the same board, and it is gone, its object URL revoked,
 * the moment any board is opened or started: after a reload, after another preset, after the SAME preset again (ruling 3,
 * for the founder to confirm), after another saved board from the rack, and after a board file. Nothing about the picture
 * is ever in localStorage, sessionStorage, IndexedDB or the open-board copy.
 *
 * "Gone" is proved two ways: the drawing's layer is absent, and fetching the old object URL INSIDE THE SAME PAGE fails.
 * A marker set on `window` before each move proves the page was never reloaded, because a reload would also kill an object
 * URL and make the second proof mean nothing.
 *
 * Every picture is a made-up board drawn in the page at test time. Signed out throughout.
 */

const MARKER = "__photoLifetimeMarker";

/** The strips out of the way, as every desktop spec does. */
async function setUp(page: Page): Promise<void> {
  await dismissStrips(page);
}

/** Sets a marker on this document; a reload would lose it. */
async function markDocument(page: Page): Promise<void> {
  await page.evaluate((key) => {
    (window as unknown as Record<string, unknown>)[key] = true;
  }, MARKER);
}

/** True while this is still the very document `markDocument` marked: no reload happened. */
async function documentIsTheSame(page: Page): Promise<boolean> {
  return page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] === true, MARKER);
}

/** The picture's object URL, read off the drawing. */
async function photoUrl(page: Page): Promise<string> {
  const href = await page.locator("[data-photo-image]").first().getAttribute("href");
  if (!href || !href.startsWith("blob:")) throw new Error(`the picture's address is not an object URL: ${href}`);
  return href;
}

/** What fetching an object URL inside the page does: "fetched" when it answers, "failed" when it is revoked. */
async function fetchResult(page: Page, url: string): Promise<"fetched" | "failed"> {
  return page.evaluate(async (address) => {
    try {
      const response = await fetch(address);
      await response.blob();
      return "fetched" as const;
    } catch {
      return "failed" as const;
    }
  }, url);
}

async function expectPhotoGone(page: Page, oldUrl: string): Promise<void> {
  await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
  await expect(page.locator("[data-photo-image]")).toHaveCount(0);
  await expect.poll(() => fetchResult(page, oldUrl)).toBe("failed");
  expect(await documentIsTheSame(page)).toBe(true);
}

/** A made-up board traced on TEMPLATE, with the document marked; answers the picture's object URL. */
async function traceNow(page: Page): Promise<string> {
  const photo = await madeUpBoardPhoto(page);
  await tracePhoto(page, photo);
  await markDocument(page);
  const url = await photoUrl(page);
  expect(await fetchResult(page, url)).toBe("fetched");
  return url;
}

/** Home by the app's own link (the wordmark on a computer and on a phone's bar), never a reload. */
async function goHome(page: Page): Promise<void> {
  await page.locator('a[href="/"]:visible').first().click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
}

/** Start Shaping on a preset card from the home page, answering the "Start a new design?" question when a board is in progress. */
async function startPreset(page: Page, name: string): Promise<void> {
  const card = page
    .getByRole("button")
    .filter({ hasText: name })
    .filter({ hasText: /Start Shaping|\d\.\d L/ })
    .first();
  const confirm = page.getByRole("alertdialog", { name: "Start a new design?" });
  await expect(async () => {
    if (!/\/design\/outline$/.test(page.url())) {
      if (await confirm.isVisible()) {
        await confirm.getByRole("button", { name: "Discard & Start New" }).click();
      } else {
        await card.scrollIntoViewIfNeeded({ timeout: 2_000 });
        await card.click({ timeout: 2_000 });
      }
    }
    await expect(page).toHaveURL(/\/design\/outline$/, { timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
}

/** The practice rack's own setup: a fresh rack of this test's own. */
async function startPracticeRack(page: Page): Promise<void> {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await freshPracticeRack(page);
}

const STAND_INS = standInRackRows(3);

async function openRack(page: Page): Promise<void> {
  await page.goto(`${RACK_STAND_IN_ROUTE}?boards=3`);
  await expect(page.locator("[data-rack-board]")).toHaveCount(3);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(3);
}

/** Looks along the rack with the keyboard, as the rack's own words say (left and right arrow keys), until the board is the one
 * turned and holding the caption. The rack was last at the board just opened, one place before the one wanted. */
async function restOn(page: Page, id: string): Promise<void> {
  await page.locator("[data-rack-board]").first().focus();
  const wanted = page.locator(`[data-rack-board="${id}"]`);
  for (let step = 0; step < 6; step += 1) {
    if ((await wanted.getAttribute("aria-current")) === "true" || (await page.locator(`[data-rack-art="${id}"]`).getAttribute("data-turn")) === "90") break;
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(300);
  }
  await expect(page.locator(`[data-rack-art="${id}"]`)).toHaveAttribute("data-turn", "90", { timeout: 5_000 });
}

/** Opens a board from its caption's Open This Board, answering "Open this board?" with Discard & Open when a board is in progress. */
async function openFromCaption(page: Page, name: string): Promise<void> {
  await page.getByRole("group", { name: RACK_COPY.captionGroup(name) }).getByRole("button", { name: RACK_COPY.open }).click();
  const question = page.getByRole("alertdialog", { name: "Open this board?" });
  await expect(async () => {
    if (await question.isVisible()) await question.getByRole("button", { name: "Discard & Open" }).click();
    await expect(page).toHaveURL(/\/design\/outline$/, { timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
}

test.describe("the traced photo's lifetime (Phase 23, D-16, D-18)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(150_000);
    await setUp(page);
  });

  test("1. the photo rides along from TEMPLATE to another page and back on the same board", async ({ page }) => {
    await page.goto("/design/outline");
    await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
    await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
    const url = await traceNow(page);

    await goToScreen(page, "ROCKER");
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await goToScreen(page, "TEMPLATE");
    await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
    expect(await photoUrl(page)).toBe(url);
    expect(await fetchResult(page, url)).toBe("fetched");
    expect(await documentIsTheSame(page)).toBe(true);
    await expect
      .poll(async () => {
        const registration = await photoRegistration(page);
        return Math.max(registration.nose, registration.tail);
      })
      .toBeLessThan(1);
  });

  test("2. a reload drops the photo, and the menu offers Upload Photo… again", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one engine proves the reload; the move between pages is test 1");
    await page.goto("/design/outline");
    await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
    await traceNow(page);
    await page.reload();
    await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await page.locator("[data-photo-guide-button]").click();
    await expect(page.locator('[data-photo-menu] [data-photo-row]').first()).toHaveAttribute("data-photo-row", "upload");
    await expect(page.locator('[data-photo-menu] [data-photo-row]').first()).toContainText("Upload Photo…");
  });

  test("3. starting a different preset drops the photo and revokes its address", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's home page");
    await page.goto("/");
    await startPreset(page, "Shortboard");
    const url = await traceNow(page);
    await goHome(page);
    await startPreset(page, "Fish");
    await expectPhotoGone(page, url);
  });

  test("4. opening the SAME preset again drops the photo too (ruling 3)", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's home page");
    await page.goto("/");
    await startPreset(page, "Shortboard");
    const url = await traceNow(page);
    await goHome(page);
    await startPreset(page, "Shortboard");
    await expectPhotoGone(page, url);
  });

  test("5. opening another saved board from the rack drops the photo and revokes its address", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's rack");
    await startPracticeRack(page);
    await openRack(page);
    await openFromCaption(page, STAND_INS[0].name);
    const url = await traceNow(page);

    await page.goBack();
    await page.waitForURL((u) => u.pathname === RACK_STAND_IN_ROUTE);
    await expect(page.locator("[data-rack-board]").first()).toBeVisible();
    await restOn(page, STAND_INS[1].id);
    await openFromCaption(page, STAND_INS[1].name);
    await expectPhotoGone(page, url);
  });

  test("6. nothing about the photo is in localStorage, sessionStorage, IndexedDB or the open-board copy", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one engine proves the storages");
    await page.goto("/design/outline");
    await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
    await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
    const databasesBefore = await indexedDbNames(page);
    const url = await traceNow(page);

    // One nudge to a slider with the keyboard, so the open-board copy is written after the photo is in.
    const controls = page.locator("[data-design-controls-scroll]");
    const slider = controls.locator('input[type="range"]').first();
    await expect(slider).toBeVisible();
    await slider.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(OPEN_BOARD_WRITE_DEBOUNCE_MS * 3);

    const storages = await page.evaluate(() => {
      const read = (storage: Storage) => {
        const entries: Record<string, string> = {};
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (key !== null) entries[key] = storage.getItem(key) ?? "";
        }
        return entries;
      };
      return { local: read(window.localStorage), session: read(window.sessionStorage) };
    });
    for (const entries of [storages.local, storages.session]) {
      for (const [key, value] of Object.entries(entries)) {
        expect(key.toLowerCase(), `a storage key names a photo: ${key}`).not.toContain("photo");
        expect(value, `${key} holds an object URL`).not.toContain("blob:");
        expect(value, `${key} holds an image data URL`).not.toContain("data:image");
        expect(value, `${key} holds the photo's address`).not.toContain(url);
      }
    }
    expect(await indexedDbNames(page)).toEqual(databasesBefore);
    expect((await indexedDbNames(page)).filter((name) => /photo|image|blob/i.test(name))).toEqual([]);

    const copy = storages.local[OPEN_BOARD_STORAGE_KEY];
    expect(copy, "the open-board copy exists").toBeTruthy();
    const parsed: unknown = JSON.parse(copy);
    const offenders = walkJson(parsed).filter(
      ({ key, value }) =>
        /photo|blob/i.test(key) || (typeof value === "string" && (value.startsWith("blob:") || value.startsWith("data:image"))),
    );
    expect(offenders).toEqual([]);
  });

  test("7. opening a board file drops the photo and revokes its address", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's home page");
    await page.goto("/");
    await startPreset(page, "Shortboard");
    const url = await traceNow(page);
    await goHome(page);

    const friend = "Friend's Fish";
    const file = {
      name: boardFileName(friend),
      mimeType: "application/json",
      buffer: Buffer.from(boardFileText(buildBoardFile(friend, parseSnapshot(standInRackRows(4)[1].snapshot), new Date())), "utf8"),
    };
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: BOARD_FILE_COPY.button }).click(),
    ]);
    await chooser.setFiles(file);
    // A board is in progress, so the file asks first.
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Discard & Open" }).click();
    await expect(page).toHaveURL(/\/design\/outline$/, { timeout: 30_000 });
    await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
    await expectPhotoGone(page, url);
  });
});

/** The names of the page's IndexedDB databases, sorted; empty where the browser cannot list them. The development server keeps
 * one of its own (`__next_debug_channel`), which appears on its own schedule and is not the app's, so it is left out. */
async function indexedDbNames(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    try {
      const list = await window.indexedDB.databases();
      return list.map((db) => db.name ?? "").filter((name) => !name.startsWith("__next")).sort();
    } catch {
      return [];
    }
  });
}

/** Every key and string-or-other value at every depth of a parsed JSON value. */
function walkJson(value: unknown, found: { key: string; value: unknown }[] = []): { key: string; value: unknown }[] {
  if (Array.isArray(value)) {
    for (const item of value) walkJson(item, found);
  } else if (value !== null && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      found.push({ key, value: inner });
      walkJson(inner, found);
    }
  } else {
    found.push({ key: "", value });
  }
  return found;
}
