import { join } from "node:path";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { INSTALL_COPY } from "../lib/install/install-copy";
import type { InstallWay } from "../lib/install/install-way";
import { INSTALL_NOTE_DISMISSAL_KEY } from "../lib/install/install-dismissal";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { displayNameDialog, noDisplayName } from "./helpers/display-name";
import { appInstalled, installNote, installPromptOpened, offerInstall, runAsInstalledApp } from "./helpers/install";
import { openAppSettings } from "./helpers/settings";
import { quietShopPage, shopStandIn } from "./helpers/shop";

/**
 * How to install Shaper Assistant as an app, on the shaper's own device (quick 261212-w3q) — App Default Settings' INSTALL
 * AS AN APP group and the Pick a display name box. Proved on all three projects: the iPhone gets Share, then Add to Home
 * Screen; the Pixel 7 the Android menu words; the desktop Chrome's own menu words; every one of them the bigger-screen
 * sentence after it (the founder, 2026-12-12: "show it on computers too").
 *
 * Stand-ins, because a test browser cannot be installed: `runAsInstalledApp` answers the standalone display-mode query as
 * an installed app would (`page.emulateMedia` cannot set a display mode); `offerInstall` makes the install offer Chrome or
 * Edge would make, and `appInstalled` says the app was installed. `quietShopPage` stops any real offer the test browser
 * makes by itself, so only the stand-in ever reaches the page.
 */

/** The install sentence each project's own browser gets (lib/install/install-way.ts, its table of real agents). */
const MENU_WAY: Record<string, Exclude<InstallWay, "none" | "prompt">> = {
  iphone: "ios-share",
  android: "android-menu",
  desktop: "chrome-menu",
};

function menuWay(testInfo: TestInfo): Exclude<InstallWay, "none" | "prompt"> {
  const way = MENU_WAY[testInfo.project.name];
  if (!way) throw new Error(`no install words are expected for the project "${testInfo.project.name}"`);
  return way;
}

/**
 * A picture for the founder's look (the shape of `homePicture` in board-rack.spec.ts): nothing unless `LOOK_SHOTS` names a
 * folder, and then the window as it stands, saved there as `${name}-${project}.png`.
 */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

/** App Default Settings, opened on the home page, and its install group scrolled into view. */
async function settingsGroup(page: Page): Promise<{ dialog: Locator; group: Locator }> {
  await page.goto("/");
  const dialog = await openAppSettings(page);
  return { dialog, group: installNote(page, "settings") };
}

test.describe("Install as an app — App Default Settings", () => {
  test.beforeEach(async ({ page }) => {
    await quietShopPage(page);
  });

  test("the group shows this device's own install words, then the bigger-screen sentence", async ({ page }, testInfo) => {
    const { group } = await settingsGroup(page);
    const way = menuWay(testInfo);
    await expect(group).toBeVisible();
    await group.scrollIntoViewIfNeeded();
    await expect(group).toHaveAttribute("data-install-way", way);
    await expect(group.getByRole("heading", { name: INSTALL_COPY.group, exact: true })).toBeVisible();
    await expect(group.locator("[data-install-how]")).toHaveText(INSTALL_COPY.how[way]);
    await expect(group.locator("[data-install-bigger-screen]")).toHaveText(INSTALL_COPY.biggerScreen);
    // The bigger-screen sentence comes right after the install sentence.
    const order = await group.evaluate((el) =>
      Array.from(el.querySelectorAll("[data-install-how], [data-install-bigger-screen]")).map((p) =>
        p.hasAttribute("data-install-how") ? "how" : "bigger",
      ),
    );
    expect(order).toEqual(["how", "bigger"]);
    await look(page, "settings");
  });

  test("the group sits after BLANK MAKERS and before WHICH BLANKS FIT", async ({ page }) => {
    const { dialog } = await settingsGroup(page);
    await expect(installNote(page, "settings")).toBeVisible();
    const order = await dialog.evaluate((el) =>
      Array.from(el.querySelectorAll("section[aria-label]"))
        .map((section) => section.getAttribute("aria-label"))
        .filter((label) => label === "BLANK MAKERS" || label === "INSTALL AS AN APP" || label === "WHICH BLANKS FIT"),
    );
    expect(order).toEqual(["BLANK MAKERS", "INSTALL AS AN APP", "WHICH BLANKS FIT"]);
  });

  test("inside the installed app the group is not there at all", async ({ page }) => {
    await runAsInstalledApp(page);
    const { dialog } = await settingsGroup(page);
    // The pop-up is open and has drawn its own groups, and the install group is not among them.
    await expect(dialog.getByRole("heading", { name: "BLANK MAKERS", exact: true })).toBeVisible();
    await expect(installNote(page, "settings")).toHaveCount(0);
    await expect(dialog.getByText(INSTALL_COPY.biggerScreen)).toHaveCount(0);
  });
});

test.describe("Install as an app — Got it and the Install key", () => {
  test.beforeEach(async ({ page }) => {
    await quietShopPage(page);
  });

  test("Got it folds the group to its heading and Show how to install, through a reload, and Show how to install undoes it", async ({
    page,
  }, testInfo) => {
    test.slow();
    const way = menuWay(testInfo);
    let { group } = await settingsGroup(page);
    await group.scrollIntoViewIfNeeded();
    await group.locator("[data-install-got-it]").click();
    await expect(group.getByRole("heading", { name: INSTALL_COPY.group, exact: true })).toBeVisible();
    await expect(group.locator("[data-install-show-how]")).toHaveText(INSTALL_COPY.showHow);
    await expect(group.locator("[data-install-how]")).toHaveCount(0);
    await expect(group.locator("[data-install-bigger-screen]")).toHaveCount(0);
    await look(page, "settings-folded");

    ({ group } = await settingsGroup(page));
    await expect(group.locator("[data-install-show-how]")).toBeVisible();
    await expect(group.locator("[data-install-how]")).toHaveCount(0);

    await group.locator("[data-install-show-how]").click();
    await expect(group.locator("[data-install-how]")).toHaveText(INSTALL_COPY.how[way]);
    await expect(group.locator("[data-install-bigger-screen]")).toHaveText(INSTALL_COPY.biggerScreen);
    await expect(group.locator("[data-install-show-how]")).toHaveCount(0);

    ({ group } = await settingsGroup(page));
    await expect(group.locator("[data-install-how]")).toHaveText(INSTALL_COPY.how[way]);
    await expect(group.locator("[data-install-got-it]")).toBeVisible();
  });

  test("a browser's own offer brings the Install key, which opens it once; installing takes the group away", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "iphone", "an iPhone installs through Share and never makes an offer");
    const way = menuWay(testInfo);
    const { group } = await settingsGroup(page);
    await expect(group.locator("[data-install-key]")).toHaveCount(0);

    await offerInstall(page);
    await expect(group).toHaveAttribute("data-install-way", "prompt");
    await expect(group.locator("[data-install-how]")).toHaveText(INSTALL_COPY.how.prompt);
    await expect(group.locator("[data-install-bigger-screen]")).toHaveText(INSTALL_COPY.biggerScreen);
    const key = group.locator("[data-install-key]");
    await expect(key).toHaveText(INSTALL_COPY.install);
    await key.scrollIntoViewIfNeeded();
    await look(page, "settings-install-key");
    await key.click();
    expect(await installPromptOpened(page)).toBe(true);
    // An offer opens once: the key goes and the words fall back to this browser's own menu sentence.
    await expect(key).toHaveCount(0);
    await expect(group.locator("[data-install-how]")).toHaveText(INSTALL_COPY.how[way]);

    await appInstalled(page);
    await expect(installNote(page, "settings")).toHaveCount(0);
  });

  test("on an iPhone a browser offer changes nothing: still Share, no key", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "iphone", "the iPhone's own case");
    const { group } = await settingsGroup(page);
    await offerInstall(page);
    await expect(group).toHaveAttribute("data-install-way", "ios-share");
    await expect(group.locator("[data-install-how]")).toHaveText(INSTALL_COPY.how["ios-share"]);
    await expect(group.locator("[data-install-key]")).toHaveCount(0);
  });

  test("on a 360 x 640 phone every key is at least 44 dots tall", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "touch sizing is a phone's question");
    await page.setViewportSize({ width: 360, height: 640 });
    const { group } = await settingsGroup(page);
    if (testInfo.project.name === "android") {
      await offerInstall(page);
      const key = group.locator("[data-install-key]");
      await key.scrollIntoViewIfNeeded();
      expect((await key.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    const gotIt = group.locator("[data-install-got-it]");
    await gotIt.scrollIntoViewIfNeeded();
    expect((await gotIt.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await gotIt.click();
    const showHow = group.locator("[data-install-show-how]");
    await showHow.scrollIntoViewIfNeeded();
    expect((await showHow.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    // Leave this browser as it was found.
    await showHow.click();
    await expect(group.locator("[data-install-got-it]")).toBeVisible();
  });
});

/** A signed-in shaper with no display name yet, on the home page, with the Pick a display name box up. */
async function nameBox(page: Page): Promise<Locator> {
  await shopStandIn(page, "free");
  await noDisplayName(page);
  await page.goto("/");
  const dialog = displayNameDialog(page);
  // The box is drawn once the page has come alive in the browser, which a busy machine can take a while over.
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  return dialog;
}

/** True when the element's whole box is inside the window. */
async function whollyOnScreen(page: Page, locator: Locator): Promise<boolean> {
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  if (!box || !viewport) return false;
  return box.y >= 0 && box.x >= 0 && box.y + box.height <= viewport.height && box.x + box.width <= viewport.width;
}

test.describe("Install as an app — the Pick a display name box", () => {
  test.beforeEach(async ({ page }) => {
    await quietShopPage(page);
  });

  test("the box shows this device's install words, then the bigger-screen sentence, and still only Save and Sign out", async ({
    page,
  }, testInfo) => {
    const way = menuWay(testInfo);
    const dialog = await nameBox(page);
    const note = installNote(page, "name-box");
    await expect(note).toBeVisible();
    await expect(note).toHaveAttribute("data-install-way", way);
    await expect(note.locator("[data-install-how]")).toHaveText(INSTALL_COPY.how[way]);
    await expect(note.locator("[data-install-bigger-screen]")).toHaveText(INSTALL_COPY.biggerScreen);
    // Between the Display name box and the Save row.
    const order = await dialog.evaluate((el) =>
      Array.from(el.querySelectorAll("[data-display-name-dialog-field], [data-install-note], [data-display-name-dialog-save]")).map(
        (node) =>
          node.hasAttribute("data-display-name-dialog-field") ? "field" : node.hasAttribute("data-install-note") ? "note" : "save",
      ),
    );
    expect(order).toEqual(["field", "note", "save"]);
    // No Got it in the box, and no new button: Save and the quiet Sign out line, as before.
    await expect(note.locator("[data-install-got-it]")).toHaveCount(0);
    await expect(dialog.getByRole("button")).toHaveCount(2);
    await expect(dialog.getByRole("button", { name: SHOP_COPY.displayNameChoice.save, exact: true })).toHaveCount(1);
    await expect(dialog.locator("[data-display-name-dialog-sign-out]")).toHaveCount(1);
    await look(page, "name-box");
  });

  test("once Got it was tapped in this browser, the box leaves the note out", async ({ page }) => {
    await page.addInitScript((key) => window.localStorage.setItem(key, "true"), INSTALL_NOTE_DISMISSAL_KEY);
    const dialog = await nameBox(page);
    await expect(dialog.locator("[data-display-name-dialog-field]")).toBeVisible();
    await expect(installNote(page, "name-box")).toHaveCount(0);
    await expect(dialog.getByText(INSTALL_COPY.biggerScreen)).toHaveCount(0);
  });

  test("a browser's offer brings the Install key into the box, and pressing it never sends the name", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "iphone", "an iPhone installs through Share and never makes an offer");
    const dialog = await nameBox(page);
    const field = dialog.locator("[data-display-name-dialog-field]");
    await field.fill("Half Typed");
    await offerInstall(page);
    const note = installNote(page, "name-box");
    await expect(note.locator("[data-install-how]")).toHaveText(INSTALL_COPY.how.prompt);
    const key = note.locator("[data-install-key]");
    await expect(key).toHaveText(INSTALL_COPY.install);
    await expect(dialog.getByRole("button")).toHaveCount(3);
    await look(page, "name-box-install-key");
    await key.click();
    expect(await installPromptOpened(page)).toBe(true);
    await expect(key).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("[data-display-name-dialog-error]")).toHaveCount(0);
    await expect(field).toHaveValue("Half Typed");
  });

  test("on a 360 x 640 phone the note shows and Save and Sign out are on screen without scrolling", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "the smallest phone's own case");
    await page.setViewportSize({ width: 360, height: 640 });
    const dialog = await nameBox(page);
    await expect(installNote(page, "name-box")).toBeVisible();
    expect(await dialog.evaluate((el) => el.scrollTop)).toBe(0);
    expect(await whollyOnScreen(page, dialog.locator("[data-display-name-dialog-save]"))).toBe(true);
    expect(await whollyOnScreen(page, dialog.locator("[data-display-name-dialog-sign-out]"))).toBe(true);
    await look(page, "name-box-360");
  });

  test("on an iPhone held sideways the box scrolls inside itself down to Save", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "iphone", "the sideways iPhone's own case");
    await page.setViewportSize({ width: 844, height: 340 });
    const dialog = await nameBox(page);
    await expect(installNote(page, "name-box")).toBeVisible();
    const { scrollHeight, clientHeight } = await dialog.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    expect(scrollHeight).toBeGreaterThan(clientHeight);
    const save = dialog.locator("[data-display-name-dialog-save]");
    await save.scrollIntoViewIfNeeded();
    expect(await whollyOnScreen(page, save)).toBe(true);
  });

  test("inside the installed app the box has no note", async ({ page }) => {
    await runAsInstalledApp(page);
    const dialog = await nameBox(page);
    await expect(dialog.locator("[data-display-name-dialog-field]")).toBeVisible();
    await expect(installNote(page, "name-box")).toHaveCount(0);
  });
});
