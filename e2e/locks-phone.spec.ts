import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { YOUR_BRAND_COPY } from "../components/brand/your-brand-copy";
import { LOCK_COPY, lockedName, lockedNote, type LockSubject } from "../components/locks/lock-copy";
import { PHOTO_GUIDE_COPY } from "../components/outline/photo-guide-copy";
import { BOARD_FILE_COPY } from "../components/setup/board-file-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { lockTierOf } from "../lib/entitlements/lock";
import { LIMITS, TIER_NAMES, type FeatureId } from "../lib/entitlements/tier-table";
import { brdFile } from "../lib/export/brd";
import { BRD_FIT_COPY } from "../lib/export/brd-fit-preview";
import { phase16Boards } from "../lib/geometry/__fixtures__/phase16-boards";
import { buildBoardSurface } from "../lib/geometry/board-surface";
import { designCrossSectionInput, designSideProfile, deriveEffectiveRails, LIVE_DESIGN_RULES } from "../lib/geometry/design";
import { buildOutline } from "../lib/geometry/outline";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips } from "./helpers/guide";
import { asShaper, asVisitor } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { openAppSettings, settled } from "./helpers/settings";
import { tierView } from "./helpers/tier";

/**
 * The locks on a phone (Phase 27, plan 27-09; BILL-07): every padlocked control and both small windows, at 360 and 430
 * dots wide and on a phone held sideways, in Safari's engine (`iphone`) and Chrome's (`android`).
 *
 * What a shaper gets on each of those screens: a padlock appears and nothing else moves; every button at the foot of
 * Print Template, the .brd preview and View Full-Size is whole; the small window fits the screen, scrolls inside itself
 * when the screen is too short for it, and its buttons are big enough for a thumb and can be reached; nothing on the page
 * slides sideways. A tap opens the window and leaves no hover note behind; a mouse gets the note (the one `desktop` case).
 *
 * The sizes are set by hand, not taken from the emulated devices: a narrow phone, a wide one, and each project's own
 * phone on its side at its real length (844 dots for the iPhone, 863 for the Pixel 7, both measured on real hardware;
 * `phone-sideways-top-bar.spec.ts`), with 340 dots of height left once Safari's own bar has taken its share. The upright
 * heights are short on purpose, as a browser's bars leave them.
 *
 * Plans are played through `helpers/plan.ts`; the suite's switch stays off. Every name, label and word is read from the
 * app's own files.
 */

const SERVER = { timeout: 90_000 };
/** A closed window fades out on a page that can be busy for seconds in a long run (`locks-tracer.spec.ts`). */
const WINDOW_GONE = { timeout: 30_000 };
/** The .brd preview takes about ten seconds to open on the emulated iPhone on a development server. */
const PREVIEW_OPENS = { timeout: 90_000 };
/** The least a thumb needs, less a hair for a browser's own rounding. */
const THUMB = 44 - 0.5;

/** RAILS' line on a phone while its Print is not padlocked, as `e2e/phone-rails.spec.ts` reads it. */
const WHOLE_CAPTION = "Shown smaller than actual size — tap Print for the full-size rail.";

type SizeName = "360 wide" | "430 wide" | "held sideways";
const SIZES: readonly SizeName[] = ["360 wide", "430 wide", "held sideways"];

function sizeOf(name: SizeName, testInfo: TestInfo): { width: number; height: number } {
  if (name === "360 wide") return { width: 360, height: 640 };
  if (name === "430 wide") return { width: 430, height: 740 };
  return { width: testInfo.project.name === "iphone" ? 844 : 863, height: 340 };
}

/* -- what every check below reads ---------------------------------------------------------------- */

const padlocks = (page: Page) => page.locator("[data-padlock]");
const lockWindow = (page: Page, subject: LockSubject) => page.locator(`[data-plan-lock="${subject}"]`);
const accountWindow = (page: Page) => page.locator("[data-print-account]");
const note = (page: Page) => page.locator("[data-locked-note]");

/** Waits until React owns an element, so a press right after a page load is never lost on server HTML. */
async function reactOwned(locator: Locator): Promise<void> {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), SERVER)
    .toBe(true);
}

/** The page is as wide as the screen and nothing slides sideways. */
async function expectNoSidewaysScroll(page: Page, where: string): Promise<void> {
  const width = page.viewportSize()!.width;
  const read = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
    window: window.innerWidth,
  }));
  expect(read, where).toEqual({ scroll: width, client: width, window: width });
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const boxOf = (locator: Locator): Promise<Box> =>
  locator.evaluate((el) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return { left, top, right, bottom };
  });

/** `inner` lies inside `outer`, to within a dot of rounding. */
function expectInside(inner: Box, outer: Box, what: string): void {
  expect(inner.left, `${what}: its left edge`).toBeGreaterThanOrEqual(outer.left - 1);
  expect(inner.top, `${what}: its top edge`).toBeGreaterThanOrEqual(outer.top - 1);
  expect(inner.right, `${what}: its right edge`).toBeLessThanOrEqual(outer.right + 1);
  expect(inner.bottom, `${what}: its bottom edge`).toBeLessThanOrEqual(outer.bottom + 1);
}

function screenBox(page: Page): Box {
  const { width, height } = page.viewportSize()!;
  return { left: 0, top: 0, right: width, bottom: height };
}

/** The button can be brought into its window, is whole there, and is what a thumb would land on. */
async function expectReachable(page: Page, button: Locator, windowOf: Locator, what: string): Promise<void> {
  await button.scrollIntoViewIfNeeded();
  const box = await boxOf(button);
  expectInside(box, await boxOf(windowOf), what);
  expectInside(box, screenBox(page), what);
  const onTop = await button.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    return hit === el || el.contains(hit);
  });
  expect(onTop, `${what} is on top where a thumb lands`).toBe(true);
}

/** Every button in a window's foot is whole: inside the window, inside the screen, no word cut off. */
async function expectFootWhole(page: Page, buttons: Locator, windowOf: Locator, count: number, what: string): Promise<void> {
  await expect(buttons).toHaveCount(count);
  for (let index = 0; index < count; index += 1) {
    const button = buttons.nth(index);
    await expectReachable(page, button, windowOf, `${what}, button ${index + 1}`);
    const cut = await button.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(cut, `${what}, button ${index + 1}: its words fit`).toBeLessThanOrEqual(1);
  }
  await expectNoSidewaysScroll(page, what);
}

/**
 * The window that is open: it is inside the screen, scrolls inside itself when it is taller than the screen allows, never
 * scrolls sideways, starts on its quiet button, and both its buttons are thumb-sized and can be reached.
 */
async function expectWindowFits(page: Page, dialog: Locator, buttons: { first: Locator; last: Locator }, what: string): Promise<void> {
  await expect(dialog).toBeVisible(SERVER);
  await settled(dialog);
  await expect(buttons.first, `${what} starts on its quiet button`).toBeFocused();
  expectInside(await boxOf(dialog), screenBox(page), what);
  const read = await dialog.evaluate((el) => ({
    overflowY: getComputedStyle(el).overflowY,
    tooWide: el.scrollWidth - el.clientWidth,
  }));
  expect(read.overflowY, `${what} scrolls inside itself when it has to`).toBe("auto");
  expect(read.tooWide, `${what} never scrolls sideways`).toBeLessThanOrEqual(0);
  for (const button of [buttons.first, buttons.last]) {
    await expectReachable(page, button, dialog, what);
    const box = await boxOf(button);
    expect(box.bottom - box.top, `${what}: a thumb-sized button`).toBeGreaterThanOrEqual(THUMB);
  }
  await expect(note(page), `${what}: no hover note for a finger`).toHaveCount(0);
  await expectNoSidewaysScroll(page, what);
}

/** The control says its plan, is not greyed and can be pressed. */
async function expectNamed(control: Locator, label: string, feature: FeatureId): Promise<void> {
  await expect(control).toHaveAccessibleName(lockedName(label, feature), SERVER);
  expect(lockedName(label, feature).endsWith(`${TIER_NAMES[lockTierOf(feature)]} plan`)).toBe(true);
  await expect(control.locator("[data-padlock]")).toHaveCount(1);
  await expect(control).toBeEnabled();
  await expect(control).not.toHaveAttribute("aria-disabled", /.*/);
}

/**
 * Taps a padlocked control, checks its window on this screen, closes it with Not Now, and checks the focus is back on
 * `back` (the control itself, unless it has gone) with no hover note left behind.
 */
async function walkLockWindow(page: Page, control: Locator, subject: LockSubject, back: Locator = control): Promise<void> {
  await control.scrollIntoViewIfNeeded();
  await reactOwned(control);
  await control.tap();
  const dialog = lockWindow(page, subject);
  const notNow = dialog.locator("[data-plan-lock-not-now]");
  await expectWindowFits(page, dialog, { first: notNow, last: dialog.locator("[data-plan-lock-see-plans]") }, `the ${subject} window`);
  await notNow.tap();
  await expect(dialog).toHaveCount(0, WINDOW_GONE);
  await expect(back, `the focus goes back to what opened the ${subject} window`).toBeFocused();
  await expect(note(page), `no hover note is left after the ${subject} window`).toHaveCount(0);
}

/** The words, and nothing else, each stand on one line, in the order drawn, and none is cut off by the row's edge. */
async function expectOneLineEach(row: Locator, lines: readonly string[], what: string): Promise<void> {
  const read = await row.evaluate((el) => {
    const drawn: { words: string; lines: number }[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const tops = new Set(Array.from(range.getClientRects(), (rect) => Math.round(rect.top)));
      drawn.push({ words: node.textContent ?? "", lines: tops.size });
    }
    return { drawn, cut: el.scrollWidth - el.clientWidth };
  });
  expect(read.drawn, `${what}: its words, each on one line`).toEqual(lines.map((words) => ({ words, lines: 1 })));
  expect(read.cut, `${what}: its words fit`).toBeLessThanOrEqual(1);
}

/** A board's menu is no wider than it needs to be and stands inside the screen from left to right. */
async function expectMenuNarrow(page: Page, menu: Locator, what: string): Promise<void> {
  const box = await boxOf(menu);
  expect(box.right - box.left, `${what}: how wide it is`).toBeLessThanOrEqual(260);
  expect(box.left, `${what}: its left edge`).toBeGreaterThanOrEqual(0);
  expect(box.right, `${what}: its right edge`).toBeLessThanOrEqual(page.viewportSize()!.width);
}

/* -- reaching each control ----------------------------------------------------------------------- */

const camera = (page: Page) => page.locator("[data-photo-guide-button]");

async function openTemplate(page: Page): Promise<void> {
  await page.goto("/design/outline", SERVER);
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible(SERVER);
  await expect(camera(page)).toBeVisible();
  await reactOwned(camera(page));
}

/**
 * Where every button of TEMPLATE's toolbar sits, the Camera marked. Found and measured in one step: the toolbar can be
 * drawn afresh in the moment the page comes alive, and a button found just before that and measured just after reads as
 * nothing at all (seen on the sideways Pixel 7, two runs in fifteen).
 */
async function toolbarBoxes(page: Page) {
  await openTemplate(page);
  return page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-viewer-toolbar] button")).map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { camera: el.hasAttribute("data-photo-guide-button"), x, y, width, height };
    }),
  );
}

const exportWindow = (page: Page) => page.locator('[role="dialog"]').filter({ has: page.locator("[data-export-card]") });

async function openPrintTemplate(page: Page): Promise<Locator> {
  await openTemplate(page);
  const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
  await reactOwned(trigger);
  await expect(async () => {
    if (!(await exportWindow(page).isVisible())) await trigger.tap({ timeout: 5_000 });
    await expect(exportWindow(page)).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
  await settled(exportWindow(page));
  return exportWindow(page);
}

let shortboard: Buffer | null = null;
/** The Shortboard preset as a .brd file, written by the app's own writer (`locks-tracer.spec.ts`). */
function shortboardFile(): Buffer {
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

/* -- the walk, at each size ---------------------------------------------------------------------- */

test.describe("the locks on a phone (plan 27-09)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(!["iphone", "android"].includes(testInfo.project.name), "the two phones");
    test.setTimeout(300_000);
    await dismissStrips(page);
    await hideDevBadge(page);
    await freshPracticeRack(page);
  });

  for (const size of SIZES) {
    test.describe(size, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        await page.setViewportSize(sizeOf(size, testInfo));
      });

      test("ph1. TEMPLATE: the Camera's padlock moves nothing, and its window fits", async ({ page }) => {
        await asShaper(page, "low");
        const good = await toolbarBoxes(page);
        await expect(padlocks(page)).toHaveCount(0);
        await asShaper(page, "free");
        const fair = await toolbarBoxes(page);
        await expect(padlocks(page)).toHaveCount(1);
        expect(good.filter((box) => box.camera && box.width > 0)).toHaveLength(1);
        expect(good.length).toBeGreaterThanOrEqual(2);
        expect(fair).toEqual(good);
        await expectNoSidewaysScroll(page, "TEMPLATE");
        await expectNamed(camera(page), PHOTO_GUIDE_COPY.button, "photo-trace");
        await walkLockWindow(page, camera(page), "photo-trace");
      });

      test("ph2. 3D: three thumb-sized buttons as wide as their column, each with its own window", async ({ page }) => {
        await asShaper(page, "free");
        await page.goto("/design/3d", SERVER);
        await expect(padlocks(page)).toHaveCount(3, SERVER);
        const column = await boxOf(page.locator("[data-three-d-controls]"));
        const buttons = [
          { subject: "brd-export", label: THREE_D_COPY.exportButton, button: page.locator("[data-three-d-export]").getByRole("button") },
          { subject: "step-export", label: THREE_D_COPY.exportStepButton, button: page.locator("[data-three-d-step]") },
          { subject: "dxf-export", label: THREE_D_COPY.exportDxfButton, button: page.locator("[data-three-d-dxf]") },
        ] as const;
        for (const { subject, label, button } of buttons) {
          await expectNamed(button, label, subject);
          const box = await boxOf(button);
          expect(box.bottom - box.top, `${label}: thumb-sized`).toBeGreaterThanOrEqual(THUMB);
          expect(Math.abs(box.right - box.left - (column.right - column.left)), `${label}: as wide as the column`).toBeLessThanOrEqual(1);
          await walkLockWindow(page, button, subject);
        }
        await expectNoSidewaysScroll(page, "3D");
      });

      test("ph3. Print Template: the foot is whole with each printout picked, and each locked button's window fits", async ({ page }) => {
        await asShaper(page, "free");
        const dialog = await openPrintTemplate(page);
        const foot = dialog.locator('[data-slot="dialog-footer"] button');
        const print = dialog.locator("[data-export-print]");
        const download = dialog.locator("[data-export-download]");
        const cards = [
          { card: "full", subject: "full-size-template", button: print, label: "Print", feature: "full-size-printing" },
          { card: "strip", subject: "paper-saver", button: print, label: "Print", feature: "full-size-printing" },
          { card: "long-sheet", subject: "long-sheet", button: download, label: "Download PDF", feature: "long-sheet" },
        ] as const;
        for (const { card, subject, button, label, feature } of cards) {
          const pick = dialog.locator(`[data-export-card="${card}"]`);
          await pick.tap();
          await expect(pick).toHaveAttribute("aria-pressed", "true");
          await expectNamed(button, label, feature);
          await expectFootWhole(page, foot, dialog, 2, `Print Template with ${card} picked`);
          await walkLockWindow(page, button, subject);
        }
        await expect(dialog).toBeVisible();
      });

      test("ph4. RAILS' View Full-Size: the foot is whole, and Print's window fits", async ({ page }) => {
        await asShaper(page, "free");
        await page.goto("/design/rails", SERVER);
        const opener = page.getByRole("button", { name: "View Full-Size" });
        await reactOwned(opener);
        await opener.tap();
        const view = page.locator("[data-view-full-sized-dialog]");
        await expect(view).toBeVisible(SERVER);
        await expect(view.locator('[data-actual-size-box="plot"] svg').first()).toBeVisible();
        await settled(view);
        const print = view.locator('[data-slot="dialog-footer"] button');
        await expectNamed(print, "Print", "full-size-printing");
        await expectFootWhole(page, print, view, 1, "View Full-Size");
        await walkLockWindow(page, print, "full-size-rail");
        await expect(view).toBeVisible();
      });

      test("ph5. a .brd preview: the foot is whole, and Open as a Board's window fits", async ({ page }) => {
        await asShaper(page, "free");
        await page.goto("/", SERVER);
        const choose = page.getByRole("button", { name: BOARD_FILE_COPY.button });
        await reactOwned(choose);
        const [chooser] = await Promise.all([page.waitForEvent("filechooser"), choose.tap()]);
        await chooser.setFiles({ name: "Shortboard.brd", mimeType: "application/octet-stream", buffer: shortboardFile() });
        const preview = page.locator("[data-brd-fit]");
        await expect(preview).toBeVisible(PREVIEW_OPENS);
        await settled(preview);
        const open = preview.locator("[data-brd-fit-open]");
        await expectNamed(open, BRD_FIT_COPY.openBoard, "brd-open");
        const foot = preview.locator("[data-brd-fit-print], [data-brd-fit-open], [data-brd-fit-close]");
        await expectFootWhole(page, foot, preview, 3, "the .brd preview");
        await walkLockWindow(page, open, "brd-open");
        await expect(preview).toBeVisible();
      });

      test("ph6. YOUR BRAND: Add Your Logo's window fits inside App Default Settings", async ({ page }) => {
        await asShaper(page, "free");
        await openTemplate(page);
        const settings = await openAppSettings(page);
        const add = settings.locator("[data-brand-add-logo]");
        await add.scrollIntoViewIfNeeded();
        await expectNamed(add, YOUR_BRAND_COPY.locked.addLogo, "branding");
        await expectReachable(page, add, settings, "Add Your Logo");
        const box = await boxOf(add);
        expect(box.bottom - box.top).toBeGreaterThanOrEqual(THUMB);
        await walkLockWindow(page, add, "branding");
        await expect(settings).toBeVisible();
      });

      test("ph7. the Board Rack: a public board's padlocked Make private fits its menu, and its window fits the screen", async ({ page }) => {
        const board = standInRackRows(16)[0];
        await asShaper(page, "free");
        await page.goto(`${RACK_STAND_IN_ROUTE}?boards=16`, SERVER);
        await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(16, SERVER);
        const actions = page.getByRole("button", { name: `Board actions for ${board.name}` });
        await reactOwned(actions);
        const menu = page.getByRole("menu");

        // One board goes in the Shop first, through today's own row and its question.
        await actions.tap();
        await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots }).tap();
        const confirm = page.locator("[data-make-public-dialog]");
        await confirm.getByRole("button", { name: SHOP_COPY.rack.confirmAction }).tap();
        await expect(confirm).toHaveCount(0, SERVER);
        await expect(
          page.getByRole("group", { name: RACK_COPY.captionGroup(board.name) }).getByRole("img", { name: SHOP_COPY.mark.public }),
        ).toBeVisible(SERVER);

        await actions.tap();
        await expect(menu).toBeVisible();
        await settled(menu);
        const row = page.locator("[data-rack-make-private]");
        await expectNamed(row, SHOP_COPY.rack.makePrivate, "private-boards");
        await expectMenuNarrow(page, menu, "FAIR's menu");
        await expectOneLineEach(row, [SHOP_COPY.rack.makePrivate], "the padlocked row");
        await expectReachable(page, row, menu, "the padlocked row");
        const box = await boxOf(row);
        expect(box.bottom - box.top).toBeGreaterThanOrEqual(THUMB);
        // The row goes with its menu, so the focus goes back to the button the menu came from.
        await walkLockWindow(page, row, "private-boards", actions);
        await expectNoSidewaysScroll(page, "the Board Rack");
      });

      test("ph7b. the Board Rack: GOOD's row, with its count under the words, fits the menu on a private board and on a public one", async ({ page }) => {
        const board = standInRackRows(3)[0];
        const allowance = LIMITS[lockTierOf("private-boards")].privateBoards;
        await asShaper(page, lockTierOf("private-boards"));
        await page.goto(`${RACK_STAND_IN_ROUTE}?boards=3`, SERVER);
        await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(3, SERVER);
        const actions = page.getByRole("button", { name: `Board actions for ${board.name}` });
        await reactOwned(actions);
        const menu = page.getByRole("menu");
        const row = menu.locator("[data-rack-make-public]");
        const faces = [
          { words: SHOP_COPY.rack.makePublic, used: 3 },
          { words: SHOP_COPY.rack.makePrivate, used: 2 },
        ];
        for (const { words, used } of faces) {
          await actions.tap();
          await expect(menu).toBeVisible();
          await settled(menu);
          await expectMenuNarrow(page, menu, "GOOD's menu");
          await expectOneLineEach(row, [words, RACK_COPY.privateUsed(used, allowance)], words);
          await expectReachable(page, row, menu, words);
          const box = await boxOf(row);
          expect(box.bottom - box.top, words).toBeGreaterThanOrEqual(THUMB);
          // Told, not held: how tall the row stands and how wide the menu is, for the plan's summary.
          const drawn = await boxOf(menu);
          console.log(`[ph7b] ${size}: the row ${(box.bottom - box.top).toFixed(1)} tall, the menu ${(drawn.right - drawn.left).toFixed(1)} wide, ${drawn.left.toFixed(1)} from the left`);
          await expectNoSidewaysScroll(page, "the Board Rack");
          if (used === 3) {
            await row.tap();
            await expect(menu).toHaveCount(0);
            await expect(
              page.getByRole("group", { name: RACK_COPY.captionGroup(board.name) }).getByRole("img", { name: SHOP_COPY.mark.public }),
            ).toBeVisible(SERVER);
          }
        }
      });

      test("ph8. a visitor at Print Order Form: Printing is free with an account fits, and both buttons can be reached", async ({ page }) => {
        await asVisitor(page);
        await page.goto("/design/summary", SERVER);
        const print = page.locator("[data-print-pdf-button]");
        await expect(print).toBeEnabled(SERVER);
        await print.scrollIntoViewIfNeeded();
        await reactOwned(print);
        await print.tap();
        const dialog = accountWindow(page);
        const signIn = dialog.locator("[data-print-account-sign-in]");
        await expectWindowFits(page, dialog, { first: signIn, last: dialog.locator("[data-print-account-sign-up]") }, "the print window");
        await expect(dialog.locator("[data-print-account-title]")).toHaveText(LOCK_COPY.print.title);
        const close = dialog.locator('[data-slot="dialog-close"]');
        await expectReachable(page, close, dialog, "the print window's close button");
        await close.tap();
        await expect(dialog).toHaveCount(0, WINDOW_GONE);
        await expect(print).toBeFocused();
      });

      test("ph10. a visitor's lock window, the tallest of them: it still fits, and its Sign in is thumb-sized and can be reached", async ({ page }) => {
        await asVisitor(page);
        const dialog = await openPrintTemplate(page);
        await dialog.locator('[data-export-card="long-sheet"]').tap();
        const download = dialog.locator("[data-export-download]");
        await expectNamed(download, "Download PDF", "long-sheet");
        await download.scrollIntoViewIfNeeded();
        await download.tap();
        const small = lockWindow(page, "long-sheet");
        const signIn = small.locator("[data-plan-lock-sign-in]");
        await expect(signIn).toHaveText(LOCK_COPY.visitor.signIn);
        const notNow = small.locator("[data-plan-lock-not-now]");
        await expectWindowFits(page, small, { first: notNow, last: small.locator("[data-plan-lock-see-plans]") }, "a visitor's lock window");
        await expectReachable(page, signIn, small, "Sign in");
        const box = await boxOf(signIn);
        expect(box.bottom - box.top).toBeGreaterThanOrEqual(THUMB);

        // The card it opens says what signing in is for (D-23).
        await signIn.tap();
        const card = page.getByRole("dialog", { name: LOCK_COPY.visitor.signInHeading });
        await expect(card).toBeVisible();
        await expect(card.locator('[data-slot="dialog-title"]')).toHaveText(LOCK_COPY.visitor.signInHeading);
      });
    });
  }

  // Upright only: held sideways a phone gets the computer's sentence about the check bar instead (D-23).
  test("ph11. RAILS' View Full-Size says tap Print only when Print is not padlocked: as the live site, as GOOD and as FAIR", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(sizeOf("360 wide", testInfo));
    const view = page.locator("[data-view-full-sized-dialog]");
    const caption = view.getByText(/^Shown smaller than actual size/);
    async function captionReads(who: string, words: string, locks: number): Promise<void> {
      await page.goto("/design/rails", SERVER);
      const opener = page.getByRole("button", { name: "View Full-Size" });
      await reactOwned(opener);
      await opener.tap();
      await expect(view).toBeVisible(SERVER);
      await expect(padlocks(page), who).toHaveCount(locks);
      await expect(caption, who).toBeVisible();
      await expect(caption, who).toHaveText(words);
    }

    // Nothing picked (the plans off) and interim come first: a picked tier's cookie stays for the rest of the test.
    await captionReads("with the plans off", WHOLE_CAPTION, 0);
    await tierView(page, "live-interim");
    await captionReads("at interim", WHOLE_CAPTION, 0);
    await asShaper(page, "low");
    await captionReads("as GOOD", WHOLE_CAPTION, 0);
    await asShaper(page, "free");
    await captionReads("as FAIR", LOCK_COPY.lockedRailCaption, 1);
    await expectNoSidewaysScroll(page, "View Full-Size");
  });
});

test("ph9. a mouse resting on the padlocked Camera reads its name and its plan, and the browser's own note stays away", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "a finger never gets the note");
  test.setTimeout(180_000);
  await dismissStrips(page);
  await hideDevBadge(page);
  await asShaper(page, "free");
  await openTemplate(page);
  await expect(camera(page)).toHaveAttribute("title", "");
  await expect(note(page)).toHaveCount(0);
  await camera(page).hover();
  await expect(note(page)).toBeVisible();
  await expect(note(page)).toHaveText(lockedNote(PHOTO_GUIDE_COPY.button, "photo-trace"));
  await expect(note(page)).toContainText(TIER_NAMES[lockTierOf("photo-trace")]);
});
