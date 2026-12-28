import { expect, test, type Locator, type Page } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { YOUR_BRAND_COPY } from "../components/brand/your-brand-copy";
import { lockedName } from "../components/locks/lock-copy";
import { PHOTO_GUIDE_COPY } from "../components/outline/photo-guide-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { lockTierOf } from "../lib/entitlements/lock";
import { TIER_IDS, TIER_NAMES } from "../lib/entitlements/tier-table";
import { LONG_SHEET_LOCKED_CAPTION, LONG_SHEET_PREVIEW_NAME, longSheetCaption } from "../lib/geometry/template";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { OPEN_BOARD_STORAGE_KEY, openBoardCopyJson } from "../lib/models/open-board";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { PRO_FILE_STATUS } from "../lib/pro-files/headers";
import { PRO_FILE_ROUTE } from "../lib/pro-files/protocol";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { openPhotoMenu } from "./helpers/photo";
import { asUnreadable } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { becomeNewVisitor, presetBoard, routeRequestsOf } from "./helpers/pro-files";
import { openAppSettings, settled } from "./helpers/settings";
import { pressUntilPicked, tierView } from "./helpers/tier";

/**
 * The app walked once as a signed-in shaper whose plan can't be read for a moment (Phase 28, plan 28-02; 27-CONTEXT D-16,
 * D-24; the to-do of 2026-12-25).
 *
 * The rule for that shaper is old: the app must never tell them they lack a plan, because they may well be paying. So no
 * padlock, no plan named as missing, and every control still there to press; where a press asks the server, the server
 * answers "try again" and no plan window opens. Until now the screens around that rule were held only by tests that read
 * source text. This plays the state itself, through the founder's "See the app as" picker's sixth view (`asUnreadable`
 * in `helpers/plan.ts`), and looks.
 *
 * Every screen walked here carries a padlock for a shaper on the lowest plan, so a padlock that came back for the
 * unreadable shaper would be seen. `u2` proves the walk can see one: the same section, switched in place to the lowest
 * plan, shows its padlock, and loses it again when the plan goes back to unreadable.
 *
 * One thing this suite cannot play: a save that reaches the plan check. The suite has no session, so the server stops a
 * save for the missing sign-in before it asks about the plan. `u3` therefore holds the box (its line, and the ordinary
 * try-again line a refused save shows), and the server's own stop for an unreadable plan is held by
 * `lib/entitlements-server.test.ts`. The files the server makes do reach the plan check here, and `u1` and `u4` read the
 * server's own answer.
 *
 * Every plan name is read from the tier table and every sentence from the app's own files, except two that their
 * components keep to themselves and that are written out below, as `long-sheet.spec.ts` does.
 */

/** A first visit to a screen, or a refreshed page, is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
/** The server's answer for a file may take a while: the development server builds the route on the first ask. */
const ARRIVE = { timeout: 120_000 };
/** A closed window leaves the page once its short fade has finished. */
const WINDOW_GONE = { timeout: 30_000 };

/** The Print Template window's failed line for the long sheet, word for word (`export-preview-dialog.tsx`). */
const LONG_SHEET_FAILED = "Couldn't make the sheet — try again.";
/** The save box's line when a save does not land, word for word (`board-name-prompt.tsx`). */
const SAVE_FAILED = "Couldn't save — check your connection and try again.";

const PLAN_NAMES = TIER_IDS.map((tier) => TIER_NAMES[tier]);
const LOWEST = TIER_IDS[0];

const padlocks = (scope: Page | Locator) => scope.locator("[data-padlock]");
const planWindows = (page: Page) => page.locator("[data-plan-lock]");
const accountWindows = (page: Page) => page.locator("[data-print-account]");
const lockedNotes = (page: Page) => page.locator("[data-locked-note]");

async function quietPage(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
}

/** Waits until React owns an element, so a press right after a page load is never lost on server HTML. */
async function reactOwned(locator: Locator): Promise<void> {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), SERVER)
    .toBe(true);
}

/** No plan is named anywhere in this part of the page: not in its words, and not in what a screen reader is told. */
async function expectNoPlanNamed(scope: Locator, what: string): Promise<void> {
  const said = await scope.evaluate((el) => {
    const spoken = [el, ...Array.from(el.querySelectorAll("*"))].flatMap((node) =>
      ["aria-label", "title", "alt"].map((name) => node.getAttribute(name) ?? ""),
    );
    return [el.textContent ?? "", ...spoken].join("\n");
  });
  for (const name of PLAN_NAMES) {
    expect(said, `${what} names the ${name} plan`).not.toMatch(new RegExp(`(^|[^A-Za-z])${name}([^A-Za-z]|$)`));
  }
}

/** Nothing on the page explains a plan: no lock window, no ask for an account, no hover note of a locked control. */
async function expectNoPlanWindow(page: Page): Promise<void> {
  await expect(planWindows(page)).toHaveCount(0);
  await expect(accountWindows(page)).toHaveCount(0);
  await expect(lockedNotes(page)).toHaveCount(0);
}

/** The status of every answer the server gives to an ask for one of its files, from now on. Call it before the first `goto`. */
function fileAnswersOf(page: Page): number[] {
  const statuses: number[] = [];
  page.context().on("response", (response) => {
    if (new URL(response.url()).pathname === PRO_FILE_ROUTE) statuses.push(response.status());
  });
  return statuses;
}

/** Keeps the Shortboard in this browser, as an earlier visit left it. */
async function keepShortboard(page: Page) {
  const raw = openBoardCopyJson(presetBoard("Shortboard", "Shortboard"), { modelId: null, ownerId: null, locked: false, dirty: true });
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [OPEN_BOARD_STORAGE_KEY, raw] as const);
}

/* -- the Print Template window ------------------------------------------------------------------- */

type Card = "overview" | "full" | "strip" | "long-sheet";

const printWindow = (page: Page) => page.locator('[role="dialog"]').filter({ has: page.locator("[data-export-card]") });
const cardOf = (page: Page, card: Card) => printWindow(page).locator(`[data-export-card="${card}"]`);
const printButton = (page: Page) => printWindow(page).locator("[data-export-print]");
const downloadButton = (page: Page) => printWindow(page).locator("[data-export-download]");

/** What each card's preview is called, as a screen reader hears it. */
const PREVIEW_NAME: Readonly<Record<Card, RegExp>> = {
  overview: /^1 page$/,
  full: /^\d+ rows? by \d+ columns? of pages, nose at page 1$/,
  strip: /^\d+ sideways pages? in one column/,
  "long-sheet": new RegExp(`^${LONG_SHEET_PREVIEW_NAME}$`),
};

/** Visits a design screen and opens its Print Template window. A tap before React owns the button is retried. */
async function openPrintWindow(page: Page, screen: "outline" | "summary"): Promise<void> {
  await page.goto(`/design/${screen}`, { timeout: 90_000 });
  const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
  await expect(trigger).toBeVisible(SERVER);
  await expect(async () => {
    if (!(await printWindow(page).isVisible())) await trigger.click({ timeout: 5_000 });
    await expect(printWindow(page)).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
}

/** Picks a card, which nothing may stop, and checks its preview is drawn. */
async function pick(page: Page, card: Card): Promise<void> {
  const button = cardOf(page, card);
  await expect(button).not.toHaveAttribute("aria-disabled", /.*/);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(printWindow(page).getByRole("img", { name: PREVIEW_NAME[card] })).toBeVisible();
}

/** Every tab and file the page starts from now on. */
function watchPrints(page: Page) {
  const tabs: Page[] = [];
  const files: string[] = [];
  page.context().on("page", (tab) => tabs.push(tab));
  page.on("download", (download) => files.push(download.suggestedFilename()));
  return {
    async expectNothing() {
      await page.waitForTimeout(1_000);
      expect(tabs, "no browser tab may open for a file the server refused").toHaveLength(0);
      expect(files).toEqual([]);
    },
  };
}

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(!["desktop", "iphone"].includes(testInfo.project.name), "a computer and an iPhone");
  test.setTimeout(300_000);
  await quietPage(page);
  await becomeNewVisitor(page);
});

test.describe("a shaper whose plan can't be read is never told they lack one (27-CONTEXT D-16)", () => {
  test("u1. the design pages: TEMPLATE's Camera and the 3D page's three export buttons have no padlock and name no plan; the Camera opens its menu; each export asks the server, which answers try again, and no plan window opens", async ({
    page,
  }) => {
    await asUnreadable(page);
    const asked = routeRequestsOf(page);
    const answers = fileAnswersOf(page);

    await test.step("TEMPLATE", async () => {
      const camera = page.locator("[data-photo-guide-button]");
      await page.goto("/design/outline");
      await expect(camera).toBeVisible(SERVER);
      await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
      await expect(padlocks(page)).toHaveCount(0);
      await expect(camera).toHaveAccessibleName(PHOTO_GUIDE_COPY.button);
      await expect(camera).toBeEnabled();
      // The press does what the Camera does: its menu, never a window about a plan.
      await openPhotoMenu(page);
      await expect(page.locator('[data-photo-row="upload"]')).toBeVisible();
      await expectNoPlanNamed(page.locator("[data-photo-menu]"), "the Camera's menu");
      await expectNoPlanNamed(page.locator("[data-viewer-toolbar]").first(), "TEMPLATE's toolbar");
      await expectNoPlanWindow(page);
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-photo-menu]")).toHaveCount(0, WINDOW_GONE);
    });

    await test.step("3D", async () => {
      const panel = page.locator("[data-three-d-controls]");
      /** Found by its place in the panel, so a longer locked name would be read and never assumed away. */
      const brd = page.locator("[data-three-d-export]").getByRole("button");
      const buttons = [
        { label: THREE_D_COPY.exportButton, button: brd, status: page.locator("[data-three-d-export] [role='status']") },
        { label: THREE_D_COPY.exportStepButton, button: page.locator("[data-three-d-step]"), status: page.locator("[data-three-d-step-status]") },
        { label: THREE_D_COPY.exportDxfButton, button: page.locator("[data-three-d-dxf]"), status: page.locator("[data-three-d-dxf-status]") },
      ];
      // A development server still building its pages can reload the page it just served (its own full reload), which
      // cuts a move to the next page short: the move is tried again, as `tier-picker.spec.ts` does after a pick.
      await expect(async () => {
        await page.goto("/design/3d");
      }).toPass({ timeout: 60_000 });
      await expect(brd).toBeVisible(SERVER);
      await reactOwned(brd);
      // An open button reads Preparing… while the board's solid is worked out, then its own name.
      for (const { label, button } of buttons) await expect(button).toHaveText(label, ARRIVE);
      await expect(padlocks(page)).toHaveCount(0);
      // Nor today's greyed pair with its premium line: nothing here says the plan lacks the files.
      await expect(page.locator("[data-three-d-cad-locked]")).toHaveCount(0);
      for (const { label, button } of buttons) {
        await expect(button).toHaveAccessibleName(label);
        await expect(button).toBeEnabled(SERVER);
        await expect(button).not.toHaveAttribute("aria-disabled", /.*/);
      }

      expect(asked, "nothing is asked of the server before a press").toHaveLength(0);
      let presses = 0;
      for (const { label, button, status } of buttons) {
        await button.scrollIntoViewIfNeeded();
        await button.click();
        presses += 1;
        // The server read no plan, so it makes no file and says so in the try-again words. Never the plan's name.
        await expect(status, label).toHaveText(THREE_D_COPY.exportFailed, ARRIVE);
        await expect.poll(() => asked.length, { message: `${label} asks the server` }).toBe(presses);
        await expect(button).toHaveText(label, ARRIVE);
        await expectNoPlanWindow(page);
      }
      // Each answer was the server's own "couldn't check your account" one.
      await expect.poll(() => answers).toEqual(buttons.map(() => PRO_FILE_STATUS.unreadable));
      await expect(page.locator("[data-brd-preview]")).toHaveCount(0);
      await expect(padlocks(page)).toHaveCount(0);
      await expectNoPlanNamed(panel, "the 3D page's panel");
    });
  });

  test("u1b. the Print Template window: Print has no padlock on any printout, nobody is asked for an account, and the Full-Size Template prints", async ({
    page,
  }, testInfo) => {
    await asUnreadable(page);
    await keepShortboard(page);
    await openPrintWindow(page, "outline");
    for (const card of ["overview", "strip", "full"] as const) {
      await pick(page, card);
      await expect(printButton(page)).toHaveAccessibleName("Print");
      await expect(printButton(page)).toBeEnabled();
      await expect(padlocks(printWindow(page))).toHaveCount(0);
    }
    await expectNoPlanNamed(printWindow(page), "the Print Template window");

    // It prints the way it always has on this device: the page's own print frame on a computer, a tab on an iPhone.
    if (testInfo.project.name === "iphone") {
      const [tab] = await Promise.all([page.waitForEvent("popup"), printButton(page).click()]);
      await expect.poll(() => tab.url(), { timeout: 30_000 }).toMatch(/^blob:/);
      await tab.close();
    } else {
      await printButton(page).click();
      await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(1, { timeout: 30_000 });
    }
    await expect(page.getByRole("dialog")).toHaveCount(0, WINDOW_GONE);
    await expectNoPlanWindow(page);
  });

  test("u2. YOUR BRAND in App Default Settings: the couldn't-be-loaded line, no padlock, no button and no plan named; and the walk can see a padlock, because the lowest plan picked in its place shows one", async ({
    page,
  }) => {
    await asUnreadable(page);
    await page.goto("/design/outline");
    await page.waitForFunction(
      () =>
        Array.from(document.querySelectorAll("nav button, header button")).some((el) =>
          Object.keys(el).some((key) => key.startsWith("__reactFiber")),
        ),
      undefined,
      SERVER,
    );
    const dialog = await openAppSettings(page);
    const section = dialog.locator("[data-app-settings-brand]");
    const line = section.locator("[data-brand-locked]");
    const add = section.locator("[data-brand-add-logo]");
    const choice = (value: string) => dialog.locator(`[data-tier-picker] [data-tier-choice="${value}"]`);
    await section.scrollIntoViewIfNeeded();

    const expectUnreadable = async () => {
      await expect(line).toHaveText(YOUR_BRAND_COPY.locked.unreadable, SERVER);
      await expect(padlocks(section)).toHaveCount(0);
      await expect(add).toHaveCount(0);
      // Nothing of a brand is drawn either: the shaper is not handed one while their plan can't be read.
      await expect(section.locator("input, button, img, svg")).toHaveCount(0);
      await expectNoPlanNamed(section, "YOUR BRAND");
      await expectNoPlanWindow(page);
    };

    // The state is the one asked for: the picker's row shows it picked, under the suite's pinned switch.
    await expect(choice("unreadable")).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.locator("[data-tier-picker]")).toHaveAttribute("data-tier-switch", "off");
    await expectUnreadable();

    // The same section for the lowest plan has the line that names a plan and one padlocked button: the walk sees it.
    await choice(LOWEST).scrollIntoViewIfNeeded();
    await pressUntilPicked(choice(LOWEST));
    await expect(line).toHaveText(YOUR_BRAND_COPY.locked.comesWith(TIER_NAMES[lockTierOf("branding")]), SERVER);
    await expect(padlocks(section)).toHaveCount(1);
    await expect(add).toHaveCount(1);
    // So does the walk's own check for a plan's name: here it finds one, in the line and on the button.
    await expect(expectNoPlanNamed(section, "YOUR BRAND, seen as the lowest plan")).rejects.toThrow();

    // And back, in place: the padlock and the plan's name go again.
    await choice("unreadable").scrollIntoViewIfNeeded();
    await pressUntilPicked(choice("unreadable"));
    await expectUnreadable();

    // The settings still work: Done closes them.
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(dialog).toBeHidden(WINDOW_GONE);
  });

  test("u3. the box that names a new board: its Shop line says only that saved boards join the Shop, with no plan, no padlock and no count; Save is there to press, and a save that does not land reads try again", async ({
    page,
  }) => {
    await standInClerk(page, { signedIn: true });
    await freshPracticeRack(page);
    await asUnreadable(page);
    await page.goto("/design/outline");

    const box = page.getByRole("dialog", { name: "Name this board" });
    const save = page.getByRole("button", { name: "Save Board", exact: true });
    await expect(save).toBeVisible(SERVER);
    await expect(async () => {
      if (!(await box.isVisible())) await save.click();
      await expect(box).toBeVisible({ timeout: 3_000 });
    }).toPass(SERVER);
    await settled(box);

    const line = box.locator("[data-save-box-shop-line]");
    const link = SHOP_COPY.saveBox.link;
    await expect(line).toHaveText(`${SHOP_COPY.saveBox.leadPlain}${link}`, SERVER);
    await expect(line.getByRole("link", { name: link })).toHaveAttribute("href", "/privacy");
    await expect(padlocks(box)).toHaveCount(0);
    await expectNoPlanNamed(box, "the save box");
    // No count against a plan: nothing like "2 of 3" anywhere in the box.
    expect(await box.textContent()).not.toMatch(/\d+\s+of\s+\d+/);

    // Save still presses. The save is sent and does not land (this suite's server has no session), and the box says try
    // again in its ordinary words: nothing about a plan, and no window opens.
    await box.getByLabel("Board name").fill("Fish");
    const sent = page.waitForRequest((request) => request.method() === "POST" && "next-action" in request.headers(), { timeout: 30_000 });
    const button = box.getByRole("button", { name: "Save", exact: true });
    await expect(button).toBeEnabled();
    await button.click();
    await sent;
    await expect(box.locator(".text-destructive")).toHaveText(SAVE_FAILED, SERVER);
    await expect(box).toBeVisible();
    await expect(line).toHaveText(`${SHOP_COPY.saveBox.leadPlain}${link}`);
    await expectNoPlanNamed(box, "the save box after a save that did not land");
    await expectNoPlanWindow(page);
    await expect(padlocks(page)).toHaveCount(0);
  });

  test("u4. the One Long Sheet on SUMMARY: an ordinary card that picks and previews, Download PDF with no padlock; a press asks the server, which answers try again, and pressing again asks again", async ({
    page,
  }) => {
    await asUnreadable(page);
    await keepShortboard(page);
    const asked = routeRequestsOf(page);
    const answers = fileAnswersOf(page);
    await openPrintWindow(page, "summary");
    const prints = watchPrints(page);

    // Not today's greyed card, and not a word about premium.
    const card = cardOf(page, "long-sheet");
    await expect(card).toContainText(longSheetCaption("imperial"));
    await expect(card).not.toContainText(LONG_SHEET_LOCKED_CAPTION);
    await pick(page, "long-sheet");
    await expect(printWindow(page).locator("[data-long-sheet-preview]")).toBeVisible();
    await expect(padlocks(printWindow(page))).toHaveCount(0);
    const download = downloadButton(page);
    await expect(download).toHaveAccessibleName("Download PDF");
    await expect(download).toBeEnabled();
    await expect(download).not.toHaveAttribute("aria-disabled", /.*/);
    expect(asked, "nothing is asked of the server before a press").toHaveLength(0);

    const failed = printWindow(page).getByText(LONG_SHEET_FAILED, { exact: true });
    for (const press of [1, 2]) {
      await download.click();
      await expect.poll(() => asked.length, { message: `press ${press} asks the server`, ...ARRIVE }).toBe(press);
      await expect(failed).toBeVisible(ARRIVE);
      await expect(download).toHaveText("Download PDF", ARRIVE);
      await expect(download).toBeEnabled();
      await expect(printWindow(page)).toBeVisible();
      await expect(cardOf(page, "long-sheet")).toHaveAttribute("aria-pressed", "true");
      await expectNoPlanWindow(page);
      await expect.poll(() => answers).toEqual(Array.from({ length: press }, () => PRO_FILE_STATUS.unreadable));
    }
    await expect(padlocks(printWindow(page))).toHaveCount(0);
    await expectNoPlanNamed(printWindow(page), "the Print Template window");
    await prints.expectNothing();
  });

  test("u5. the Board Rack: a board's menu says where the board stands in words alone, with no Shop row to press, no padlock and no plan; the heading counts no private boards; the menu's other rows still work", async ({
    page,
  }) => {
    const COUNT = 16;
    const FIRST = standInRackRows(COUNT)[0];
    await freshPracticeRack(page);
    await asUnreadable(page);
    await page.goto(`${RACK_STAND_IN_ROUTE}?boards=${COUNT}`);
    await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT, SERVER);
    await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(COUNT, SERVER);

    // No count against a plan on the heading's line, and no padlock anywhere on the rack.
    await expect(page.locator("[data-rack-private-count]")).toHaveCount(0);
    await expect(padlocks(page)).toHaveCount(0);
    const heading = page.getByRole("heading", { name: RACK_COPY.heading });
    await expect(heading).toBeVisible();
    const headingLine = heading.locator("xpath=..");
    expect(await headingLine.textContent()).not.toMatch(/\d+\s+of\s+\d+/);
    await expectNoPlanNamed(headingLine, "the rack's heading");

    const openMenu = async () => {
      await page.getByRole("button", { name: `Board actions for ${FIRST.name}` }).click();
      const menu = page.getByRole("menu");
      await expect(menu).toBeVisible();
      return menu;
    };
    const menu = await openMenu();
    // The practice rack's boards start private: the menu says so, and offers nothing to press about the Shop (D-24).
    await expect(menu.locator("[data-rack-shop-state]")).toHaveText(SHOP_COPY.rack.isPrivate);
    await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
    await expect(menu.locator("[data-rack-make-private]")).toHaveCount(0);
    await expect(menu.locator("[data-rack-unhide]")).toHaveCount(0);
    for (const words of [SHOP_COPY.rack.makePublic, SHOP_COPY.rack.makePublicDots, SHOP_COPY.rack.makePrivate]) {
      await expect(menu.getByRole("menuitem", { name: words })).toHaveCount(0);
    }
    await expect(padlocks(menu)).toHaveCount(0);
    await expect(menu.locator("[data-rack-menu-private-count]")).toHaveCount(0);
    await expectNoPlanNamed(menu, "the board's menu");
    await expectNoPlanWindow(page);

    // The rows that ask nothing of a plan still press: Rename opens its box.
    await menu.getByRole("menuitem", { name: "Rename", exact: true }).click();
    const rename = page.getByRole("dialog", { name: "Rename board" });
    await expect(rename).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(rename).toHaveCount(0, WINDOW_GONE);
    await expectNoPlanWindow(page);
    await expect(page.locator("[data-make-public-dialog]")).toHaveCount(0);
  });

  test("u6. the pricing page marks no plan as theirs", async ({ page }) => {
    await asUnreadable(page);
    await page.goto(PRICING_ROUTE);
    for (const tier of TIER_IDS) await expect(page.locator(`[data-pricing-card="${tier}"]`)).toBeVisible(SERVER);
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(0);
    await expect(page.getByText(PRICING_COPY.yourPlan, { exact: true })).toHaveCount(0);
  });
});

test.describe("the same view with nobody signed in is a visitor: there is no record to fail to read", () => {
  test("u7. a visitor with the view picked is asked for a plan like any visitor once charging has started: the Camera keeps its padlock", async ({
    page,
  }) => {
    // The tier view alone, with no stand-in: nobody is signed in.
    await tierView(page, "unreadable");
    await page.goto("/design/outline");
    const camera = page.locator("[data-photo-guide-button]");
    await expect(camera).toBeVisible(SERVER);
    await expect(camera.locator("[data-padlock]")).toHaveCount(1);
    await expect(camera).toHaveAccessibleName(lockedName(PHOTO_GUIDE_COPY.button, "photo-trace"));
  });
});
