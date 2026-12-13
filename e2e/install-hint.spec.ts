import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { INSTALL_COPY } from "../lib/install/install-copy";
import type { InstallWay } from "../lib/install/install-way";
import { installNote, runAsInstalledApp } from "./helpers/install";
import { openAppSettings } from "./helpers/settings";
import { quietShopPage } from "./helpers/shop";

/**
 * How to install Shaper Assistant as an app, on the shaper's own device (quick 261212-w3q) — App Default Settings' INSTALL
 * AS AN APP group and the Pick a display name box. Proved on all three projects: the iPhone gets Share, then Add to Home
 * Screen; the Pixel 7 the Android menu words; the desktop Chrome's own menu words; every one of them the bigger-screen
 * sentence after it (the founder, 2026-12-12: "show it on computers too").
 *
 * Stand-ins, because a test browser cannot be installed: `runAsInstalledApp` answers the standalone display-mode query as
 * an installed app would (`page.emulateMedia` cannot set a display mode).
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
