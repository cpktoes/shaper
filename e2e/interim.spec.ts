import { expect, test, type Locator, type Page } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { TIER_VIEW_COOKIE } from "../lib/entitlements/reader";
import { LONG_SHEET_LOCKED_CAPTION } from "../lib/geometry/template";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import type { DesignSnapshotFields } from "../lib/models/design-snapshot";
import { OPEN_BOARD_STORAGE_KEY, openBoardCopyJson } from "../lib/models/open-board";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { BRD_MIME } from "../lib/pro-files/brd-file";
import { proFileName, type ProFileKind } from "../lib/pro-files/protocol";
import { hideDevBadge } from "./helpers/dev-badge";
import { becomeNewVisitor, freshToken, postProFile, presetBoard, proFileForm, resultCookieOf } from "./helpers/pro-files";
import { openAppSettings } from "./helpers/settings";
import { tierView } from "./helpers/tier";

/**
 * The app as the live site will be until charging starts (Phase 26, D-11, D-07; SRV-01), seen through the founder's
 * "See the app as" picker: its view `live-interim`, the go-live switch's middle state shown on this machine only.
 *
 * This suite runs signed out, with the real switch pinned off by `playwright.config.ts`, so what is proven here is the
 * view for a SIGNED-OUT visitor: today's visitor exactly. The route makes him the .brd and tells him to sign in for the
 * STEP, the 3D .dxf and the long sheet; the 3D page's two CAD buttons and TEMPLATE's One Long Sheet card stay greyed
 * with their one premium line. What a SIGNED-IN shaper is given in the same state (every Pro file, private boards, the
 * brand, new boards still starting public) is held row by row in `lib/pro-files/tier-matrix.test.ts` and in
 * `lib/entitlements/reader.test.ts`, and seen by the founder by hand on his own machine.
 *
 * The view is reached through the picker's cookie only (`tierView`), never through the switch: a view never changes the
 * real switch, and the picker's row says so (`data-tier-switch` reads `off` whatever is picked).
 *
 * Each test is its own fresh visitor (`becomeNewVisitor`), so no test's files count against another's 25 an hour.
 * Desktop and iPhone.
 */

/** How long one answer may take on the suite's development server: it compiles the route on the first ask. */
const ANSWER_MS = 180_000;

/** A pick in the picker goes to the server, which draws the page again: on a busy dev server that can take a while. */
const SERVER = { timeout: 90_000 };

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

/** The Shortboard as its card opens it, kept in this browser as an earlier visit left it, so every screen draws it. */
async function keepShortboard(page: Page): Promise<DesignSnapshotFields> {
  const fields = presetBoard("Shortboard", "Shortboard");
  const raw = openBoardCopyJson(fields, { modelId: null, ownerId: null, locked: false, dirty: true });
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [OPEN_BOARD_STORAGE_KEY, raw] as const);
  return fields;
}

/** Asks the route for one file as the visitor at `address`, carrying this browser's cookies (the picker's view among them). */
async function ask(page: Page, address: string, kind: ProFileKind, board: DesignSnapshotFields) {
  const token = freshToken();
  const response = await postProFile(page, address, proFileForm({ kind, token, payload: board }));
  return { response, result: resultCookieOf(response, token) };
}

/** The .brd arrives: 200, a file named for the board, and the answer's cookie says it was made. */
async function expectBrdMade(page: Page, address: string, board: DesignSnapshotFields) {
  const { response, result } = await ask(page, address, "brd", board);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe(BRD_MIME);
  expect(response.headers()["content-disposition"]).toContain(`filename="${proFileName("brd", board.boardName)}"`);
  expect((await response.body()).byteLength).toBeGreaterThan(1_000);
  expect(result).toMatch(/^ok:\d+$/);
}

/** A file refused to a signed-out visitor: 401, the cookie tells the page to ask him to sign in, and no file came. */
async function expectSignInAsked(page: Page, address: string, kind: ProFileKind, board: DesignSnapshotFields) {
  const { response, result } = await ask(page, address, kind, board);
  expect(response.status(), kind).toBe(401);
  expect(result, kind).toBe("err:signin");
  expect(response.headers()["content-disposition"], kind).toBeUndefined();
  expect((await response.body()).byteLength, kind).toBeLessThan(200);
}

async function tierCookie(page: Page) {
  return (await page.context().cookies()).find((cookie) => cookie.name === TIER_VIEW_COOKIE);
}

const pickerRow = (dialog: Locator) => dialog.locator("[data-tier-picker]");
const choiceButton = (dialog: Locator, value: string) => pickerRow(dialog).locator(`[data-tier-choice="${value}"]`);

const printDialog = (page: Page) => page.getByRole("dialog", { name: "Print Template" });
const longSheetCard = (page: Page) => printDialog(page).locator('[data-export-card="long-sheet"]');

test.describe("as the live site will be until charging starts: a signed-out visitor", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(!["desktop", "iphone"].includes(testInfo.project.name), "desktop and iPhone only");
    test.setTimeout(420_000);
    await quietPage(page);
    await tierView(page, "live-interim");
  });

  test("in1. the route makes him the .brd, and asks him to sign in for the STEP, the 3D .dxf and the long sheet", async ({
    page,
  }) => {
    test.setTimeout(ANSWER_MS * 2);
    const address = await becomeNewVisitor(page);
    const board = presetBoard("Shortboard", "Shortboard");
    expect((await tierCookie(page))?.value).toBe("live-interim");

    await expectBrdMade(page, address, board);
    for (const kind of ["step", "dxf", "long-sheet"] as const) {
      await expectSignInAsked(page, address, kind, board);
    }
  });

  test("in2. the 3D page: Export .brd File is live, the two CAD buttons are greyed with the one premium line", async ({
    page,
  }) => {
    await becomeNewVisitor(page);
    await keepShortboard(page);
    await page.goto("/design/3d");

    const brd = page.locator("[data-three-d-export]").getByRole("button", { name: THREE_D_COPY.exportButton });
    await expect(brd).toBeVisible({ timeout: 60_000 });
    await expect(brd).toBeEnabled();
    await expect(brd).not.toHaveAttribute("aria-disabled", "true");

    const step = page.locator("[data-three-d-step]");
    const dxf = page.locator("[data-three-d-dxf]");
    await expect(step).toHaveText(THREE_D_COPY.exportStepButton, { timeout: 60_000 });
    await expect(dxf).toHaveText(THREE_D_COPY.exportDxfButton);
    for (const button of [step, dxf]) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
    }
    // One line for the pair.
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveCount(1);
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveText(THREE_D_COPY.exportCadLocked);
  });

  test("in3. TEMPLATE's print window: the One Long Sheet card is greyed with its premium line and cannot be picked", async ({
    page,
  }) => {
    await becomeNewVisitor(page);
    await keepShortboard(page);
    await page.goto("/design/outline");

    const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
    await expect(trigger).toBeVisible({ timeout: 30_000 });
    // A tap before React owns the button reaches nothing: retried until the window opens.
    await expect(async () => {
      if (!(await printDialog(page).isVisible())) await trigger.click();
      await expect(printDialog(page)).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });

    const card = longSheetCard(page);
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute("aria-disabled", "true");
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await expect(card).toContainText(LONG_SHEET_LOCKED_CAPTION);
    // A tap on the locked card picks nothing.
    await card.click({ force: true });
    await expect(card).toHaveAttribute("aria-pressed", "false");
  });

  test("in4. the picker shows this view pressed, and the real switch still reads off", async ({ page }) => {
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    const row = pickerRow(dialog);
    await row.scrollIntoViewIfNeeded();
    await expect(choiceButton(dialog, "live-interim")).toHaveAttribute("aria-pressed", "true");
    await expect(choiceButton(dialog, "live-interim")).toHaveText("As the live site will be until charging starts");
    await expect(row.locator('[aria-pressed="true"]')).toHaveCount(1);
    // The suite pins the real switch off, and a view never changes it.
    await expect(row).toHaveAttribute("data-tier-switch", "off");
  });

  test("in5. My own account removes the view, and the same visitor is answered exactly as before", async ({ page }) => {
    test.setTimeout(ANSWER_MS * 3);
    const address = await becomeNewVisitor(page);
    const board = presetBoard("Shortboard", "Shortboard");

    // Through the view.
    await expectBrdMade(page, address, board);
    await expectSignInAsked(page, address, "step", board);

    // Back out, in the picker's own row.
    await page.goto("/design/outline");
    const dialog = await openAppSettings(page);
    const own = choiceButton(dialog, "own");
    await own.scrollIntoViewIfNeeded();
    await own.click();
    await expect(own).toHaveAttribute("aria-pressed", "true", SERVER);
    await expect(choiceButton(dialog, "live-interim")).toHaveAttribute("aria-pressed", "false");
    expect(await tierCookie(page)).toBeUndefined();
    await expect(pickerRow(dialog)).toHaveAttribute("data-tier-switch", "off");

    // With no view at all, the same answers.
    await expectBrdMade(page, address, board);
    await expectSignInAsked(page, address, "step", board);
  });
});
