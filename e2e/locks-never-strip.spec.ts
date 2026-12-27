import { expect, test, type Locator, type Page } from "@playwright/test";
import { YOUR_DATA_COPY } from "../components/account/your-data-copy";
import { BOARD_FILE_COPY } from "../components/setup/board-file-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { lockTierOf } from "../lib/entitlements/lock";
import { FEATURE_IDS, TIER_IDS } from "../lib/entitlements/tier-table";
import { brdFile } from "../lib/export/brd";
import { buildBoardSurface } from "../lib/geometry/board-surface";
import { designCrossSectionInput, designSideProfile, deriveEffectiveRails, LIVE_DESIGN_RULES } from "../lib/geometry/design";
import { buildOutline } from "../lib/geometry/outline";
import { HOVER_SLOT } from "../lib/geometry/rack-layout";
import { phase16Boards } from "../lib/geometry/__fixtures__/phase16-boards";
import { boardFileName, boardFileText, buildBoardFile } from "../lib/models/board-file";
import { parseSnapshot } from "../lib/models/design-snapshot";
import { OPEN_BOARD_WRITE_DEBOUNCE_MS } from "../lib/models/open-board";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { blankRockerLine, customRockerDialog, customizeRockerButton, openCustomizeRocker, waitForBlankButton } from "./helpers/blank-picker";
import { showBottomSection } from "./helpers/bottom";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips, openPreset } from "./helpers/guide";
import { storedOpenBoard } from "./helpers/open-board";
import { madeUpBoardPhoto, openPhotoMenu, tracePhoto } from "./helpers/photo";
import { asShaper, asVisitor } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { becomeNewVisitor, routeRequestsOf } from "./helpers/pro-files";
import { SCREENS, goToScreen, type ScreenLabel } from "./helpers/screens";
import { openAppSettings } from "./helpers/settings";
import { pressUntilPicked } from "./helpers/tier";

/**
 * No lock ever changes a board (Phase 27, plan 27-08; SRV-03, TIER-02, TIER-06).
 *
 * A lock may only do one thing: put a small window in front of a button. This file is the proof in a browser that it
 * does nothing else, walked the way a shaper would meet it.
 *
 * - n1. A shaper on the highest plan builds a board that uses everything: a wing, channels, a custom rocker and a
 *   photo behind the outline. Their plan then ends in the middle of the visit. As a shaper on the free plan they press
 *   every padlocked control on all eight screens. The board this browser keeps is the same before and after, value for
 *   value, the photo is still on the drawing, and the wing, the channels and the custom rocker can still be edited,
 *   with no padlock on any of their controls.
 * - n2. A private saved board is still private after the plan ends, and nothing is sent to the server by opening a
 *   board's menu or by pressing the padlocked Make Private.
 * - n3. A visitor with no board at all still reaches the pricing page and a `.brd` preview's lock window.
 * - n4, n5. A shaper's own data is never locked: on the free plan Save board as file saves a file, Open a board file
 *   opens one, and Export my designs, Import my designs and Delete my account are there with no padlock.
 *
 * What this cannot play. The suite runs signed out with no database, so a real export, a real import and a real account
 * deletion are the founder's own walk (plan 27-09), and a saved board's own numbers live only on the practice rack's
 * stand-in boards. The board "kept" here is the copy this browser keeps of the open board, written by the very writer
 * a save uses.
 *
 * The suite's switch stays off. A plan is played through `e2e/helpers/plan.ts` and changed mid-visit with the founder's
 * own picker, always by its value. Every board, file and photo is made by the app's own code or drawn in the page.
 */

/** A first visit to a screen, or a refreshed page, is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
/** A closed window fades out on a page that can be busy for seconds in a long run (`locks-tracer.spec.ts`). */
const WINDOW_GONE = { timeout: 30_000 };

const padlocks = (page: Page) => page.locator("[data-padlock]");
const anyLockWindow = (page: Page) => page.locator("[data-plan-lock]");
const lockWindow = (page: Page, subject: string) => page.locator(`[data-plan-lock="${subject}"]`);
const camera = (page: Page) => page.locator("[data-photo-guide-button]");
const photoLayer = (page: Page) => page.locator("[data-photo-layer]");

/** The plans, lowest first, as the picker's own values. */
const FREE_PLAN = TIER_IDS[0];
const TOP_PLAN = TIER_IDS[TIER_IDS.length - 1];

/** Waits until React owns an element, so a press right after a page load is never lost on server HTML. */
async function reactOwned(locator: Locator): Promise<void> {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), SERVER)
    .toBe(true);
}

/**
 * Presses a padlocked control, sees its own lock window open with the address unmoved, and closes it with Not Now. The
 * control must carry the padlock first: a press on an open control would do the real thing, which this file never wants.
 */
async function pressPadlock(page: Page, control: Locator, subject: string): Promise<void> {
  await control.scrollIntoViewIfNeeded();
  await expect(control.locator("[data-padlock]"), `${subject}'s control carries a padlock`).toHaveCount(1, SERVER);
  await reactOwned(control);
  const before = page.url();
  await control.click();
  const dialog = lockWindow(page, subject);
  await expect(dialog).toBeVisible();
  await expect(anyLockWindow(page)).toHaveCount(1);
  expect(page.url()).toBe(before);
  await dialog.locator("[data-plan-lock-not-now]").click();
  await expect(anyLockWindow(page)).toHaveCount(0, WINDOW_GONE);
}

/**
 * The copy this browser keeps of the open board, read once any write still waiting has landed. The app writes the copy
 * a quarter of a second after a change, so a board that a press had changed would show here, not a moment later. The
 * copy carries no saved-at time or other clock, so the whole record is compared and nothing is left out.
 */
async function keptBoard(page: Page) {
  await page.waitForTimeout(OPEN_BOARD_WRITE_DEBOUNCE_MS * 4);
  return storedOpenBoard(page);
}

/** The parts of a kept board this file names: its wings, its channel count and whether its blank's rocker was changed. */
function usesEverything(kept: Awaited<ReturnType<typeof storedOpenBoard>>): { wings: number; channels: number; customRocker: boolean } | null {
  if (!kept) return null;
  const design = kept.snapshot.design as unknown as {
    outline: { wings?: unknown[] };
    bottom?: { channels?: { count?: number } };
    blank: { rocker?: { changes?: unknown[] } } | null;
  };
  return {
    wings: design.outline.wings?.length ?? 0,
    channels: design.bottom?.channels?.count ?? 0,
    customRocker: (design.blank?.rocker?.changes?.length ?? 0) > 0,
  };
}

/** Marks this document; a reload would lose the mark, and with it the photo. */
async function markDocument(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>).__neverStripDocument = true;
  });
}

async function sameDocument(page: Page): Promise<boolean> {
  return page.evaluate(() => (window as unknown as Record<string, unknown>).__neverStripDocument === true);
}

/** Picks a plan in the founder's picker, by its value: the page refreshes in place, with no reload. */
async function pickPlan(page: Page, value: string): Promise<void> {
  const settings = await openAppSettings(page);
  const choice = settings.locator(`[data-tier-choice="${value}"]`);
  await choice.scrollIntoViewIfNeeded();
  await pressUntilPicked(choice);
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0, WINDOW_GONE);
}

/** TEMPLATE's VIEWER tab, where the Camera and the photo are (the WINGS tab has no Camera). */
async function showTemplateViewer(page: Page): Promise<void> {
  const tab = page.getByRole("tab", { name: "VIEWER", exact: true });
  await expect(async () => {
    if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click({ timeout: 2_000 });
    await expect(tab).toHaveAttribute("aria-selected", "true", { timeout: 2_000 });
  }).toPass(SERVER);
  await expect(camera(page)).toBeVisible(SERVER);
}

/** On TEMPLATE: adds one wing with the page's own button (`e2e/bottom-saving.spec.ts`'s steps). */
async function addWing(page: Page): Promise<void> {
  await expect(async () => {
    await page.getByRole("tab", { name: "ADD WINGS" }).click({ timeout: 2_000 });
    await expect(page.getByRole("tab", { name: "ADD WINGS" })).toHaveAttribute("aria-selected", "true", { timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
  await page.getByRole("button", { name: "+ Add a wing" }).filter({ visible: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "Dial in your wing placement" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Got it" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(wingsTab(page)).toBeVisible();
}

const wingsTab = (page: Page) => page.getByRole("tab", { name: "WINGS · 1" });
const channelsEcho = (page: Page) => page.locator("[data-bottom-channels] [data-bottom-channels-echo]");
const channelsMenu = (page: Page) => page.getByRole("combobox", { name: "Channels", exact: true });

/** Picks a channel count from BOTTOM's Channels menu, retried until React owns the menu (`e2e/bottom-saving.spec.ts`). */
async function pickChannels(page: Page, count: number): Promise<void> {
  // The channels are TAIL's: on an upright phone they show only while TAIL is the section picked.
  await showBottomSection(page, "tail");
  const option = `${count} channels`;
  await expect(async () => {
    await channelsMenu(page).click();
    // A tap on a busy Mac's WebKit can take longer than two seconds to report back, after the pick has already landed.
    await page.getByRole("option", { name: option, exact: true }).click({ timeout: 10_000 });
    await expect(channelsMenu(page).locator("[data-slot=select-value]")).toHaveText(option, { timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
}

/** The Print Template window, its cards and the two buttons at its foot (`e2e/locks-template.spec.ts`). */
const printWindow = (page: Page) => page.locator('[role="dialog"]').filter({ has: page.locator("[data-export-card]") });

async function openPrintWindow(page: Page): Promise<void> {
  const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
  await expect(trigger).toBeVisible(SERVER);
  await expect(async () => {
    if (!(await printWindow(page).isVisible())) await trigger.click({ timeout: 5_000 });
    await expect(printWindow(page)).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
}

async function pickPrintCard(page: Page, card: "full" | "strip" | "long-sheet"): Promise<void> {
  const button = printWindow(page).locator(`[data-export-card="${card}"]`);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** Every tab, file and print frame the page starts from now on: a padlocked press may start none of them. */
function watchPrints(page: Page): { expectNothing: () => Promise<void> } {
  const tabs: Page[] = [];
  const files: string[] = [];
  page.context().on("page", (tab) => tabs.push(tab));
  page.on("download", (download) => files.push(download.suggestedFilename()));
  return {
    async expectNothing() {
      expect(tabs, "no browser tab opened from a padlocked press").toHaveLength(0);
      expect(files, "no file was saved from a padlocked press").toEqual([]);
      await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(0);
    },
  };
}

/** Everything the page sends to this site as a POST from now on (the dev server's own notes about errors aside). */
function watchPosts(page: Page): string[] {
  const own = new URL(page.url()).origin;
  const posts: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "POST" && url.origin === own && !url.pathname.startsWith("/__nextjs")) posts.push(url.pathname);
  });
  return posts;
}

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(!["desktop", "iphone"].includes(testInfo.project.name), "a computer and an iPhone");
  test.setTimeout(300_000);
  await dismissStrips(page);
  await hideDevBadge(page);
});

test.describe("a board that uses everything is not changed by any lock (SRV-03, TIER-02)", () => {
  /** How many channels the board is given, and the count a shaper on the free plan then changes it to. */
  const CHANNELS = 6;
  const CHANNELS_EDITED = 8;

  test("n1. a wing, channels, a custom rocker and a photo: the plan ends, every padlock is pressed, and the board kept in the browser is the same; a shaper on the free plan can still edit all of it", async ({
    page,
  }) => {
    // The whole walk, twice round the eight screens, on a development server.
    test.setTimeout(1_200_000);
    if (FEATURE_IDS.every((feature) => lockTierOf(feature) === FREE_PLAN)) throw new Error("every feature is free in the tier table, so there is no lock to press");
    await asShaper(page, TOP_PLAN);
    await becomeNewVisitor(page);
    const asked = routeRequestsOf(page);

    await test.step("a shaper on the highest plan builds the board: a photo, a wing, channels and a custom rocker", async () => {
      await openPreset(page, "fish", "TEMPLATE");
      await showTemplateViewer(page);
      await tracePhoto(page, await madeUpBoardPhoto(page));
      await addWing(page);

      await goToScreen(page, "BOTTOM");
      await pickChannels(page, CHANNELS);

      await goToScreen(page, "ROCKER");
      await waitForBlankButton(page);
      const natural = (await blankRockerLine(page).innerText()).trim();
      const dialog = await openCustomizeRocker(page);
      const nose = dialog.getByRole("slider", { exact: true, name: "Nose rocker change" });
      await nose.focus();
      for (let i = 0; i < 8; i += 1) await page.keyboard.press("ArrowRight");
      await dialog.getByRole("button", { name: "Use and save as a new blank" }).click();
      await expect(customRockerDialog(page)).toBeHidden();
      await expect(blankRockerLine(page)).not.toHaveText(natural);
      await expect(customizeRockerButton(page)).toContainText("Edit Custom Rocker");
    });

    // The board as this browser keeps it, with everything on it. This is the value every later read is held to.
    await expect.poll(async () => usesEverything(await storedOpenBoard(page)), SERVER).toEqual({ wings: 1, channels: CHANNELS, customRocker: true });
    const before = await keptBoard(page);
    expect(before).not.toBeNull();
    expect(usesEverything(before)).toEqual({ wings: 1, channels: CHANNELS, customRocker: true });
    const customNote = (await blankRockerLine(page).innerText()).trim();
    await markDocument(page);

    await test.step("the plan ends in the middle of the visit: the page refreshes in place, and the board is untouched", async () => {
      await pickPlan(page, FREE_PLAN);
      expect(await sameDocument(page)).toBe(true);
      expect(await keptBoard(page)).toEqual(before);
    });

    const prints = watchPrints(page);
    const visited: ScreenLabel[] = [];
    const visit = async (screen: ScreenLabel, drawing: string) => {
      await goToScreen(page, screen);
      await expect(page.locator(drawing).filter({ visible: true }).first()).toBeVisible(SERVER);
      visited.push(screen);
    };

    await test.step("TEMPLATE: the Camera, then Print Template's three padlocked buttons", async () => {
      await visit("TEMPLATE", '[data-board-silhouette="outline"], [data-board-silhouette="wings"]');
      await showTemplateViewer(page);
      await expect(photoLayer(page)).toHaveCount(1);
      await pressPadlock(page, camera(page), "photo-trace");
      await expect(page.locator("[data-photo-menu]")).toHaveCount(0);
      await expect(photoLayer(page)).toHaveCount(1);

      await openPrintWindow(page);
      const print = printWindow(page).locator("[data-export-print]");
      await pickPrintCard(page, "full");
      await pressPadlock(page, print, "full-size-template");
      await pickPrintCard(page, "strip");
      await pressPadlock(page, print, "paper-saver");
      await pickPrintCard(page, "long-sheet");
      await pressPadlock(page, printWindow(page).locator("[data-export-download]"), "long-sheet");
      await printWindow(page).getByRole("button", { name: "Cancel" }).click();
      await expect(printWindow(page)).toHaveCount(0, WINDOW_GONE);
    });

    await test.step("ROCKER and BOTTOM: nothing to press, and nothing has moved", async () => {
      await visit("ROCKER", '[data-board-silhouette="profile"]');
      await expect(blankRockerLine(page)).toHaveText(customNote, SERVER);
      await expect(padlocks(page)).toHaveCount(0);
      await visit("BOTTOM", "[data-bottom-top-view]");
      await showBottomSection(page, "tail");
      await expect(channelsEcho(page)).toContainText(String(CHANNELS));
      await expect(padlocks(page)).toHaveCount(0);
    });

    await test.step("RAILS: View Full-Size opens free, and its Print is pressed", async () => {
      await visit("RAILS", "[data-rail-section-plot]");
      const opener = page.getByRole("button", { name: "View Full-Size" });
      await expect(opener.locator("[data-padlock]")).toHaveCount(0);
      await opener.click();
      const view = page.locator("[data-view-full-sized-dialog]");
      await expect(view).toBeVisible(SERVER);
      await expect(view.locator('[data-actual-size-box="plot"] svg').first()).toBeVisible();
      await pressPadlock(page, view.locator('[data-slot="dialog-footer"] button'), "full-size-rail");
      await page.keyboard.press("Escape");
      await expect(view).toHaveCount(0, WINDOW_GONE);
    });

    await test.step("VOLUME, FINS and SUMMARY: nothing to press", async () => {
      await visit("VOLUME", "[data-viewer-panel]");
      await expect(padlocks(page)).toHaveCount(0);
      await visit("FINS", "[data-fin-plot]");
      await expect(padlocks(page)).toHaveCount(0);
      await visit("SUMMARY", "[data-order-form-page]");
      await expect(page.locator("[data-order-form-page] [data-padlock]")).toHaveCount(0);
    });

    await test.step("3D: the three export buttons", async () => {
      await visit("3D", '[data-board-3d][data-board-state="ready"]');
      await expect(padlocks(page)).toHaveCount(3, SERVER);
      await pressPadlock(page, page.locator("[data-three-d-export]").getByRole("button"), "brd-export");
      await pressPadlock(page, page.locator("[data-three-d-step]"), "step-export");
      await pressPadlock(page, page.locator("[data-three-d-dxf]"), "dxf-export");
      await expect(page.locator("[data-brd-preview]")).toHaveCount(0);
    });

    await test.step("YOUR BRAND: Add Your Logo", async () => {
      const settings = await openAppSettings(page);
      const section = settings.locator("[data-app-settings-brand]");
      await section.scrollIntoViewIfNeeded();
      await pressPadlock(page, section.locator("[data-brand-add-logo]"), "branding");
      await page.keyboard.press("Escape");
      await expect(settings).toHaveCount(0, WINDOW_GONE);
    });

    await test.step("nothing changed: the same board, the same photo, and nothing printed, saved or asked of the server", async () => {
      expect([...visited].sort()).toEqual(SCREENS.map((screen) => screen.label).sort());
      expect(await keptBoard(page)).toEqual(before);
      await prints.expectNothing();
      expect(asked, "no Pro file was asked of the server").toHaveLength(0);
      expect(await sameDocument(page)).toBe(true);

      await goToScreen(page, "TEMPLATE");
      await showTemplateViewer(page);
      await expect(photoLayer(page)).toHaveCount(1);
      // The wing is still on its tab, and none of its controls carries a padlock (the WINGS tab has no Camera).
      await wingsTab(page).click();
      await expect(wingsTab(page)).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("slider", { name: "Wing 1 depth" })).toBeAttached();
      await expect(padlocks(page)).toHaveCount(0);

      await goToScreen(page, "BOTTOM");
      await showBottomSection(page, "tail");
      await expect(channelsEcho(page)).toContainText(String(CHANNELS));
      await expect(page.locator("[data-bottom-channels] [data-padlock]")).toHaveCount(0);
      await expect(padlocks(page)).toHaveCount(0);

      await goToScreen(page, "ROCKER");
      await expect(blankRockerLine(page)).toHaveText(customNote, SERVER);
      await expect(customizeRockerButton(page)).toContainText("Edit Custom Rocker");
      await expect(padlocks(page)).toHaveCount(0);
      expect(await keptBoard(page)).toEqual(before);
    });

    await test.step("the plan comes back: still the same board, and the Camera opens its menu again", async () => {
      await pickPlan(page, TOP_PLAN);
      expect(await keptBoard(page)).toEqual(before);
      await goToScreen(page, "TEMPLATE");
      await showTemplateViewer(page);
      await expect(photoLayer(page)).toHaveCount(1);
      await expect(padlocks(page)).toHaveCount(0);
      await openPhotoMenu(page);
      await expect(page.locator('[data-photo-row="upload"]')).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-photo-menu]")).toHaveCount(0, WINDOW_GONE);
      expect(await sameDocument(page)).toBe(true);
      expect(await keptBoard(page)).toEqual(before);
    });

    await test.step("a shaper on the free plan edits the wing, the channels and the custom rocker: what a board holds is never a reason to lock it", async () => {
      await pickPlan(page, FREE_PLAN);
      expect(await keptBoard(page)).toEqual(before);

      // The wing: one notch on its Depth, whichever way it has room to go.
      await goToScreen(page, "TEMPLATE");
      await wingsTab(page).click();
      const depth = page.getByRole("slider", { name: "Wing 1 depth" });
      const depthNow = () => depth.getAttribute("aria-valuenow");
      const was = await depthNow();
      await depth.focus();
      await page.keyboard.press("ArrowRight");
      if ((await depthNow()) === was) await page.keyboard.press("ArrowLeft");
      await expect.poll(depthNow).not.toBe(was);

      // The channels: another count.
      await goToScreen(page, "BOTTOM");
      await pickChannels(page, CHANNELS_EDITED);

      // The custom rocker: its window opens with its sliders live, and is closed again unchanged.
      await goToScreen(page, "ROCKER");
      await waitForBlankButton(page);
      const dialog = await openCustomizeRocker(page);
      await expect(dialog.getByRole("slider", { exact: true, name: "Nose rocker change" })).toBeEnabled();
      await expect(dialog.locator("[data-padlock]")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(customRockerDialog(page)).toBeHidden();

      await expect(anyLockWindow(page)).toHaveCount(0);
      // The shaper's own edits are the only things that moved: the wing's depth and the channel count.
      await expect.poll(async () => usesEverything(await storedOpenBoard(page)), SERVER).toEqual({ wings: 1, channels: CHANNELS_EDITED, customRocker: true });
      const after = await keptBoard(page);
      const wingOf = (kept: typeof after) => (kept!.snapshot.design as unknown as { outline: { wings: { depth: number }[] } }).outline.wings[0];
      expect(wingOf(after).depth).not.toBe(wingOf(before).depth);
      const blankOf = (kept: typeof after) => kept!.snapshot.design.blank;
      expect(blankOf(after)).toEqual(blankOf(before));
    });
  });
});

/* -- a private saved board stays private --------------------------------------------------------------------------- */

const RACK_COUNT = 5;
const RACK_ROWS = standInRackRows(RACK_COUNT);
const PUBLIC_BOARD = RACK_ROWS[0];

async function openRack(page: Page, count = RACK_COUNT): Promise<void> {
  await page.goto(`${RACK_STAND_IN_ROUTE}?boards=${count}`);
  await expect(page.locator("[data-rack-board]")).toHaveCount(count, SERVER);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(count, SERVER);
}

const caption = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });

/**
 * Turns a board so its caption shows. A finger's rack brings a focused board to the middle. A mouse rests on the
 * board's own SLOT, whole slots along from the first board's, never on its drawn place: beside a turned board the
 * others stand a little off their slots and the turn follows the slots (`e2e/board-rack.spec.ts`'s `restOnPlace`).
 * `slotX` is the first board's slot centre, read once on arrival (`firstSlotX`).
 */
async function turnBoard(page: Page, projectName: string, key: string, slotX: number): Promise<void> {
  const button = page.locator(`[data-rack-board="${key}"]`);
  if (projectName === "desktop") {
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw new Error(`no box for board ${key}`);
    const place = RACK_ROWS.findIndex((row) => row.id === key);
    await page.mouse.move(slotX + place * HOVER_SLOT, box.y + box.height / 2, { steps: 8 });
  } else {
    await button.focus();
  }
  await expect(page.locator(`[data-rack-caption="${key}"]`)).toBeVisible();
  await expect(page.locator(`[data-rack-art="${key}"]`)).toHaveAttribute("data-turn", "90");
}

/** The first board's slot centre across the page, read on arrival (it is the one turned board, or none is). */
async function firstSlotX(page: Page): Promise<number> {
  const box = await page.locator(`[data-rack-board="${RACK_ROWS[0].id}"]`).boundingBox();
  if (!box) throw new Error("no box for the first board");
  return box.x + box.width / 2;
}

async function openBoardMenu(page: Page, name: string): Promise<Locator> {
  await page.getByRole("button", { name: `Board actions for ${name}` }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  return menu;
}

/** Where each board stands with the Shop, read off its own caption: `public`, or `private` (D-28 marks both). */
async function shopMarks(page: Page, projectName: string, slotX: number): Promise<Record<string, string>> {
  const marks: Record<string, string> = {};
  for (const row of RACK_ROWS) {
    await turnBoard(page, projectName, row.id, slotX);
    await expect(caption(page, row.name)).toBeVisible();
    const mark = caption(page, row.name).locator("[data-shop-mark]");
    await expect(mark).toHaveCount(1);
    marks[row.name] = (await mark.getAttribute("data-shop-mark")) ?? "";
  }
  return marks;
}

test.describe("a private saved board stays private when the plan ends (SRV-03)", () => {
  test("n2. the plan ends on the Board Rack: every private board is still private, the padlocked Make Private only explains, and nothing is sent to the server", async ({
    page,
  }, testInfo) => {
    await freshPracticeRack(page);
    await asShaper(page, TOP_PLAN);
    await openRack(page);
    const slotX = await firstSlotX(page);

    // On the highest plan every saved board starts private. One is put in the Shop, so the rack holds both kinds.
    const menu = await openBoardMenu(page, PUBLIC_BOARD.name);
    await menu.getByRole("menuitemcheckbox", { name: SHOP_COPY.rack.makePublic }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(caption(page, PUBLIC_BOARD.name).getByRole("img", { name: SHOP_COPY.mark.public })).toBeVisible(SERVER);

    const before = await shopMarks(page, testInfo.project.name, slotX);
    const privateBoards = RACK_ROWS.filter((row) => before[row.name] === "private");
    expect(before[PUBLIC_BOARD.name]).toBe("public");
    expect(privateBoards.map((row) => row.name)).toEqual(RACK_ROWS.slice(1).map((row) => row.name));

    // The plan ends, in place.
    await markDocument(page);
    await pickPlan(page, FREE_PLAN);
    expect(await sameDocument(page)).toBe(true);
    await expect(page.locator("[data-rack-board]")).toHaveCount(RACK_COUNT);

    const posts = watchPosts(page);

    // Each private board's menu is opened and closed: it offers today's one-way row and no padlock, and is not pressed.
    for (const row of privateBoards) {
      await turnBoard(page, testInfo.project.name, row.id, slotX);
      const open = await openBoardMenu(page, row.name);
      await expect(open.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots })).toHaveCount(1);
      await expect(open.locator("[data-rack-make-private]")).toHaveCount(0);
      await expect(open.locator("[data-padlock]")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
    }

    // The public board's padlocked Make Private opens the window and is closed with Not Now.
    await turnBoard(page, testInfo.project.name, PUBLIC_BOARD.id, slotX);
    await openBoardMenu(page, PUBLIC_BOARD.name);
    const makePrivate = page.locator("[data-rack-make-private]");
    await expect(makePrivate.locator("[data-padlock]")).toHaveCount(1);
    await makePrivate.click();
    const lock = lockWindow(page, "private-boards");
    await expect(lock).toBeVisible();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await lock.locator("[data-plan-lock-not-now]").click();
    await expect(anyLockWindow(page)).toHaveCount(0, WINDOW_GONE);

    await page.waitForTimeout(1_500);
    expect(posts, "opening a menu and pressing a padlock never write").toEqual([]);

    // The rack's marks: the same boards are private as before.
    expect(await shopMarks(page, testInfo.project.name, slotX)).toEqual(before);
    expect(posts).toEqual([]);

    // And as the server itself holds them, after a fresh load of the rack.
    await page.reload();
    await expect(page.locator("[data-rack-board]")).toHaveCount(RACK_COUNT, SERVER);
    await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(RACK_COUNT, SERVER);
    expect(await shopMarks(page, testInfo.project.name, slotX)).toEqual(before);
  });
});

/* -- no board at all ------------------------------------------------------------------------------------------------ */

let shortboard: Buffer | null = null;
/** The Shortboard preset as a .brd file, written by the app's own writer (`e2e/locks-tracer.spec.ts`). */
function shortboardBrd(): Buffer {
  if (shortboard) return shortboard;
  const fields = phase16Boards().find((board) => board.label === "shortboard|asis|hard")!.fields;
  const geometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
  const surface = buildBoardSurface({
    sections: designCrossSectionInput(geometry, profile, rails, fields.outline.length),
    geometry,
    rockerAt: profile.rockerAt,
  });
  shortboard = Buffer.from(brdFile(surface, "Shortboard").data);
  return shortboard;
}

/** Picks a file through Open a board file…, the way a shaper does. */
async function pickFile(page: Page, file: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  const button = page.getByRole("button", { name: BOARD_FILE_COPY.button });
  await expect(button).toBeVisible(SERVER);
  await reactOwned(button);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
  await chooser.setFiles(file);
}

test.describe("the locks read the server's answer, never a board", () => {
  test("n3. a visitor with no board open reaches the pricing page from the footer, and a .brd preview's lock window", async ({ page }) => {
    await freshPracticeRack(page);
    await asVisitor(page);
    await page.goto("/");
    expect(await storedOpenBoard(page), "no board is open").toBeNull();

    // The footer's Pricing link.
    const link = page.locator("[data-site-footer] [data-footer-pricing]");
    await expect(link).toHaveAttribute("href", PRICING_ROUTE, SERVER);
    await link.scrollIntoViewIfNeeded();
    await expect(async () => {
      if (new URL(page.url()).pathname !== PRICING_ROUTE) await link.click({ timeout: 5_000 });
      await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, { timeout: 15_000 });
    }).toPass(SERVER);
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);

    // A .brd file's preview, and Open as a Board's lock window.
    await page.goto("/");
    await pickFile(page, { name: "Shortboard.brd", mimeType: "application/octet-stream", buffer: shortboardBrd() });
    const preview = page.locator("[data-brd-fit]");
    await expect(preview).toBeVisible(SERVER);
    await expect(preview.locator("[data-brd-fit-top]")).toBeVisible();
    await pressPadlock(page, preview.locator("[data-brd-fit-open]"), "brd-open");
    await expect(preview).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === "/");

    // Nothing here needed a board, and none was made.
    expect(await keptBoard(page)).toBeNull();
  });
});

/* -- a shaper's own data is never locked (TIER-06) ------------------------------------------------------------------ */

test.describe("a shaper's own data is never locked, on the free plan (TIER-06)", () => {
  const SAVED = RACK_ROWS[0];
  /** One of the app's own board files: the practice rack's second board, saved by a friend under their own name. */
  const FRIENDS_BOARD = "Friend's Board";
  const friendsFile = () => ({
    name: boardFileName(FRIENDS_BOARD),
    mimeType: "application/json",
    buffer: Buffer.from(boardFileText(buildBoardFile(FRIENDS_BOARD, parseSnapshot(RACK_ROWS[1].snapshot), new Date())), "utf8"),
  });

  test("n4. Save board as file saves a file, and Open a board file opens one of the app's own board files, with no lock window on the way", async ({
    page,
  }) => {
    await freshPracticeRack(page);
    await asShaper(page, FREE_PLAN);
    await openRack(page);

    // Save board as file: the row has no padlock, and a press saves the board's file.
    const menu = await openBoardMenu(page, SAVED.name);
    const saveRow = menu.getByRole("menuitem", { name: RACK_COPY.saveAsFile });
    await expect(saveRow).toBeVisible();
    await expect(saveRow.locator("[data-padlock]")).toHaveCount(0);
    await expect(saveRow).not.toHaveAttribute("aria-disabled", "true");
    const [download] = await Promise.all([page.waitForEvent("download"), saveRow.click()]);
    expect(download.suggestedFilename()).toBe(boardFileName(SAVED.name));
    await expect(anyLockWindow(page)).toHaveCount(0);

    // Open a board file: the button has no padlock, and the file opens as a board.
    const openButton = page.getByRole("button", { name: BOARD_FILE_COPY.button });
    await expect(openButton.locator("[data-padlock]")).toHaveCount(0);
    await expect(openButton).toBeEnabled();
    await pickFile(page, friendsFile());
    await expect(page).toHaveURL(/\/design\/outline$/, SERVER);
    await expect.poll(async () => (await storedOpenBoard(page))?.snapshot.design.boardName, SERVER).toBe(FRIENDS_BOARD);
    await expect(anyLockWindow(page)).toHaveCount(0);
    await expect(page.locator("[data-brd-fit]")).toHaveCount(0);
  });

  test("n5. on the Your data page Export my designs, Import my designs and Delete my account are there, enabled and without a padlock, and none opens a lock window", async ({
    page,
  }) => {
    await asShaper(page, FREE_PLAN);
    await page.goto("/test-your-data");
    const panel = page.locator("[data-your-data-stand-in-panel]");
    await expect(panel.getByRole("heading", { level: 1, name: YOUR_DATA_COPY.heading })).toBeVisible(SERVER);

    const exportButton = panel.getByRole("button", { name: YOUR_DATA_COPY.export.button, exact: true });
    const importButton = panel.getByRole("button", { name: YOUR_DATA_COPY.import.button, exact: true });
    const deleteOpener = panel.getByRole("button", { name: YOUR_DATA_COPY.delete.button, exact: true });
    for (const control of [exportButton, importButton, deleteOpener]) {
      await expect(control).toBeVisible();
      await expect(control).toBeEnabled();
      await expect(control).not.toHaveAttribute("aria-disabled", "true");
      await expect(control.locator("[data-padlock]")).toHaveCount(0);
    }
    await expect(panel.locator("[data-padlock]")).toHaveCount(0);
    await reactOwned(exportButton);

    // Export: the page asks for the file and comes back to rest. Signed out, as this suite is, there is no file to make;
    // what is held here is only that no lock stood in the way. A real export is the founder's own walk (plan 27-09).
    await exportButton.click();
    await expect(exportButton).toHaveText(YOUR_DATA_COPY.export.button, SERVER);
    await expect(exportButton).toBeEnabled(SERVER);
    await expect(anyLockWindow(page)).toHaveCount(0);

    // Import: the control opens the file window, and no file is given to it.
    await Promise.all([page.waitForEvent("filechooser"), importButton.click()]);
    await expect(anyLockWindow(page)).toHaveCount(0);

    // Delete my account: the opener shows the confirmation. The word is never typed and the last button is never pressed.
    await deleteOpener.click();
    await expect(panel.getByRole("heading", { name: YOUR_DATA_COPY.delete.confirmHeading })).toBeVisible();
    await expect(anyLockWindow(page)).toHaveCount(0);
    await expect(panel.locator("[data-padlock]")).toHaveCount(0);
    await panel.getByRole("button", { name: YOUR_DATA_COPY.delete.cancel, exact: true }).click();
    await expect(deleteOpener).toBeVisible();
    await expect(padlocks(page)).toHaveCount(0);
  });
});
