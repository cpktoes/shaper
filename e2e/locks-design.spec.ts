import { expect, test, type Locator, type Page } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { BOARD_LOCK_COPY } from "../components/design/board-lock-copy";
import { FINS_GUIDE_WORDS } from "../components/guide/words/fins";
import { RAILS_GUIDE_WORDS } from "../components/guide/words/rails";
import { ROCKER_GUIDE_WORDS } from "../components/guide/words/rocker";
import { TEMPLATE_GUIDE_WORDS } from "../components/guide/words/template";
import { VOLUME_GUIDE_WORDS } from "../components/guide/words/volume";
import { LOCK_COPY, lockRefusal } from "../components/locks/lock-copy";
import { PHOTO_GUIDE_COPY } from "../components/outline/photo-guide-copy";
import { presetDesignFields } from "../lib/blanks/preset-blanks";
import { lockTierOf } from "../lib/entitlements/lock";
import { TIER_NAMES, type FeatureId } from "../lib/entitlements/tier-table";
import { THRUSTER_FRONT_MODELS } from "../lib/geometry/fins";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import { DEFAULT_VOLUME_SPEC } from "../lib/geometry/volume";
import { OPEN_BOARD_STORAGE_KEY, openBoardCopyJson } from "../lib/models/open-board";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips, openGuide, openPreset } from "./helpers/guide";
import { madeUpBoardPhoto, openPhotoMenu, tracePhoto } from "./helpers/photo";
import { asShaper, asVisitor } from "./helpers/plan";
import { answerRoute, becomeNewVisitor, routeRequestsOf } from "./helpers/pro-files";
import { goToScreen, type ScreenLabel } from "./helpers/screens";
import { openAppSettings } from "./helpers/settings";

/**
 * The locks on the design screens (Phase 27, plan 27-06; TIER-02, TIER-04, TIER-05): once charging has started a FAIR
 * shaper still designs any board from start to finish, and the only padlocks on the eight screens are TEMPLATE's Camera
 * and the 3D page's three export buttons.
 *
 * Each padlocked control keeps its place, says which plan has it, and opens a small window. A photo already on the
 * drawing is never taken away, even when the plan ends in the middle of a visit. And with nothing picked (the suite's
 * switch is pinned off, as on the live site) both screens are exactly today's.
 *
 * A plan is played through `helpers/plan.ts`. Every plan name is read from the tier table and every word from its own copy
 * file, never typed. The photo is a made-up board drawn in the page.
 */

/** A first visit to a screen, or a refreshed page, is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
/** A closed window fades out on a page that can be busy for seconds in a long run (`locks-tracer.spec.ts`). */
const WINDOW_GONE = { timeout: 30_000 };

const tierNameOf = (feature: FeatureId) => TIER_NAMES[lockTierOf(feature)];

const padlocks = (page: Page) => page.locator("[data-padlock]");
const anyLockWindow = (page: Page) => page.locator("[data-plan-lock]");
const lockWindow = (page: Page, subject: string) => page.locator(`[data-plan-lock="${subject}"]`);
const visitorLine = (page: Page, subject: string) => lockWindow(page, subject).locator("[data-plan-lock-visitor]");
const camera = (page: Page) => page.locator("[data-photo-guide-button]");

/** Waits until React owns an element, so a press right after a page load is never lost on server HTML. */
async function reactOwned(locator: Locator): Promise<void> {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), SERVER)
    .toBe(true);
}

/** Presses a padlocked control and waits for its own window; the address does not change. */
async function pressForWindow(page: Page, control: Locator, subject: string): Promise<Locator> {
  const before = page.url();
  await control.scrollIntoViewIfNeeded();
  await reactOwned(control);
  await control.click();
  const dialog = lockWindow(page, subject);
  await expect(dialog).toBeVisible();
  await expect(anyLockWindow(page)).toHaveCount(1);
  expect(page.url()).toBe(before);
  return dialog;
}

async function closeWindow(page: Page): Promise<void> {
  await anyLockWindow(page).locator("[data-plan-lock-not-now]").click();
  await expect(anyLockWindow(page)).toHaveCount(0, WINDOW_GONE);
}

/** A padlocked control is named for its plan, and is never greyed, dimmed or blocked. */
async function expectPadlocked(control: Locator, label: string, feature: FeatureId): Promise<void> {
  await expect(control).toHaveAccessibleName(`${label}, ${tierNameOf(feature)}`, SERVER);
  await expect(control.locator("[data-padlock]")).toHaveCount(1);
  await expect(control).toBeEnabled();
  await expect(control).not.toHaveAttribute("aria-disabled", /.*/);
  const look = await control.evaluate((el) => {
    const style = getComputedStyle(el);
    return { opacity: style.opacity, pointerEvents: style.pointerEvents };
  });
  expect(look.opacity).toBe("1");
  expect(look.pointerEvents).not.toBe("none");
}

/** Every file window the page opens from now on. */
function fileWindows(page: Page): () => number {
  let opened = 0;
  page.on("filechooser", () => {
    opened += 1;
  });
  return () => opened;
}

async function openTemplate(page: Page): Promise<void> {
  await page.goto("/design/outline");
  await expect(camera(page)).toBeVisible(SERVER);
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
}

/** The Shortboard kept in this browser as a saved board whose board lock is on, as an earlier visit would have left it. */
async function keepLockedBoard(page: Page): Promise<void> {
  const preset = BOARD_PRESETS.find((p) => p.id === "shortboard")!;
  const fields = {
    ...presetDesignFields(preset),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName: "Locked Shortboard",
    finSystem: "fcs2" as const,
  };
  const raw = openBoardCopyJson(fields, { modelId: "locked-board-of-a-test", ownerId: "user-of-a-test", locked: true, dirty: false });
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [OPEN_BOARD_STORAGE_KEY, raw] as const);
}

/** The board really is locked: the bar offers Unlock. */
async function expectBoardLocked(page: Page): Promise<void> {
  await expect(page.getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel }).filter({ visible: true })).toHaveCount(1, SERVER);
}

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(!["desktop", "iphone"].includes(testInfo.project.name), "a computer and an iPhone");
  test.setTimeout(300_000);
  await dismissStrips(page);
  await hideDevBadge(page);
});

test.describe("a FAIR shaper designs any board from start to finish (TIER-02)", () => {
  /** Each screen in order: its main drawing (VOLUME's is its litres), its GUIDE's cards (none on three screens), its padlocks. */
  const WALK: { screen: ScreenLabel; drawing: string; reads?: RegExp; guideCards?: number; padlocks: number | null }[] = [
    { screen: "TEMPLATE", drawing: '[data-board-silhouette="outline"]', guideCards: TEMPLATE_GUIDE_WORDS.length, padlocks: 1 },
    { screen: "ROCKER", drawing: '[data-board-silhouette="profile"]', guideCards: ROCKER_GUIDE_WORDS.length, padlocks: 0 },
    { screen: "BOTTOM", drawing: "[data-bottom-top-view]", padlocks: 0 },
    { screen: "RAILS", drawing: "[data-rail-section-plot]", guideCards: RAILS_GUIDE_WORDS.length, padlocks: 0 },
    { screen: "VOLUME", drawing: "[data-viewer-panel]", reads: /\d+\.\d{2} L/, guideCards: VOLUME_GUIDE_WORDS.length, padlocks: 0 },
    { screen: "FINS", drawing: "[data-fin-plot]", guideCards: FINS_GUIDE_WORDS.length, padlocks: 0 },
    { screen: "SUMMARY", drawing: "[data-order-form-page]", padlocks: 0 },
    { screen: "3D", drawing: '[data-board-3d][data-board-state="ready"]', padlocks: null },
  ];

  test("ld1. every screen draws, every GUIDE opens, the Advanced menu and the fin models work, and the Camera carries the only padlock before 3D", async ({
    page,
  }) => {
    await asShaper(page, "free");
    await openPreset(page, "shortboard", "TEMPLATE");
    for (const stop of WALK) {
      await test.step(stop.screen, async () => {
        await goToScreen(page, stop.screen);
        await expect(page.locator(stop.drawing).filter({ visible: true }).first()).toBeVisible(SERVER);
        if (stop.reads) await expect(page.locator(stop.drawing).filter({ visible: true }).first()).toContainText(stop.reads);
        if (stop.padlocks !== null) await expect(padlocks(page), `${stop.screen}'s padlocks`).toHaveCount(stop.padlocks);

        if (stop.screen === "RAILS") {
          const nose = page.locator('[data-rail-group="nose"]');
          const heading = nose.getByRole("button", { name: /^Advanced [▾▸]$/ });
          const reset = nose.getByRole("button", { name: /Reset Advanced Settings/ });
          await expect(async () => {
            if (!(await reset.isVisible())) await heading.click({ timeout: 2_000 });
            await expect(reset).toBeVisible({ timeout: 2_000 });
          }).toPass(SERVER);
          await expect(padlocks(page), "the Advanced menu's padlocks").toHaveCount(0);
        }
        if (stop.screen === "FINS") {
          // The Shortboard is a thruster on the first model; the last one is another.
          const model = page.getByRole("button", { name: THRUSTER_FRONT_MODELS[THRUSTER_FRONT_MODELS.length - 1].label, exact: true });
          await model.scrollIntoViewIfNeeded();
          await expect(model).toBeEnabled();
          await expect(model).not.toHaveClass(/(^|\s)bg-surf-accent(\s|$)/);
          await model.click();
          await expect(model).toHaveClass(/(^|\s)bg-surf-accent(\s|$)/);
        }
        if (stop.guideCards !== undefined) {
          await openGuide(page, stop.guideCards);
          await expect(padlocks(page), `${stop.screen}'s GUIDE's padlocks`).toHaveCount(0);
        }
        // Nothing on the way opened a window: one that had would still be there, since only a press closes it.
        await expect(anyLockWindow(page)).toHaveCount(0);
      });
    }
  });
});

test.describe("TEMPLATE's Camera (TIER-04)", () => {
  for (const player of ["shaper", "visitor"] as const) {
    test(`ld2-${player}. ${player === "shaper" ? "a FAIR shaper" : "a visitor"}: the Camera has the badge and names its plan; a press opens the lock window, never the menu or a file window`, async ({
      page,
    }) => {
      if (player === "shaper") await asShaper(page, "free");
      else await asVisitor(page);
      const opened = fileWindows(page);
      await openTemplate(page);
      await expectPadlocked(camera(page), PHOTO_GUIDE_COPY.button, "photo-trace");
      const dialog = await pressForWindow(page, camera(page), "photo-trace");
      await expect(dialog.locator("[data-plan-lock-title]")).toHaveText(LOCK_COPY.subjects["photo-trace"].title);
      await expect(page.locator("[data-photo-menu]")).toHaveCount(0);
      await expect(visitorLine(page, "photo-trace")).toHaveCount(player === "visitor" ? 1 : 0);
      await closeWindow(page);
      await expect(page.locator("[data-photo-menu]")).toHaveCount(0);
      expect(opened()).toBe(0);
    });
  }

  test("ld3. the badge moves nothing: every toolbar button sits where a GOOD shaper's does", async ({ page }) => {
    const boxes = async () => {
      await openTemplate(page);
      await reactOwned(camera(page));
      return page.locator("[data-viewer-toolbar] button").evaluateAll((els) =>
        els.map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return { camera: el.hasAttribute("data-photo-guide-button"), x, y, width, height };
        }),
      );
    };
    await asShaper(page, "low");
    const good = await boxes();
    await expect(padlocks(page)).toHaveCount(0);
    await asShaper(page, "free");
    const fair = await boxes();
    await expect(padlocks(page)).toHaveCount(1);
    expect(good.filter((box) => box.camera)).toHaveLength(1);
    expect(good.length).toBeGreaterThanOrEqual(2);
    expect(fair).toEqual(good);
  });

  test("ld4. a GOOD shaper's Camera opens its menu as today, with no padlock", async ({ page }) => {
    await asShaper(page, "low");
    await openTemplate(page);
    await expect(camera(page)).toHaveAccessibleName(PHOTO_GUIDE_COPY.button);
    await openPhotoMenu(page);
    await expect(page.locator('[data-photo-row="upload"]')).toBeVisible();
    await expect(padlocks(page)).toHaveCount(0);
    await expect(anyLockWindow(page)).toHaveCount(0);
  });

  test("ld5. the plan ends with a photo on the drawing: the photo stays, the chip's eye and remove work, and the Camera and the chip's words open the lock window", async ({
    page,
  }) => {
    await asShaper(page, "low");
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    await expect(padlocks(page)).toHaveCount(0);

    // The plan ends: the page refreshes in place, with no reload.
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__sameDocument = true;
    });
    const settings = await openAppSettings(page);
    const free = settings.locator('[data-tier-choice="free"]');
    await free.scrollIntoViewIfNeeded();
    await free.click();
    await expect(free).toHaveAttribute("aria-pressed", "true", SERVER);
    await page.keyboard.press("Escape");
    await expect(settings).toHaveCount(0, WINDOW_GONE);
    expect(await page.evaluate(() => (window as unknown as Record<string, unknown>).__sameDocument)).toBe(true);

    // The photo is still there, the Camera has its badge and its dot, and nothing opened on its own.
    const layer = page.locator("[data-photo-layer]");
    await expect(layer).toHaveCount(1);
    await expectPadlocked(camera(page), PHOTO_GUIDE_COPY.button, "photo-trace");
    await expect(page.locator("[data-photo-dot]")).toHaveCount(1);
    await expect(anyLockWindow(page)).toHaveCount(0);

    // The chip's eye hides it and shows it.
    const eye = page.locator("[data-photo-chip-eye]");
    await eye.click();
    await expect(layer).toHaveCount(0);
    await expect(eye).toHaveAttribute("aria-label", PHOTO_GUIDE_COPY.showPhotoLabel);
    await eye.click();
    await expect(layer).toHaveCount(1);

    // The Camera and the chip's words open the lock window, and the photo is still there after each.
    await pressForWindow(page, camera(page), "photo-trace");
    await closeWindow(page);
    await pressForWindow(page, page.locator("[data-photo-chip-label]"), "photo-trace");
    await closeWindow(page);
    await expect(layer).toHaveCount(1);

    // Its remove still removes it, because the shaper asked.
    await page.locator("[data-photo-chip-remove]").click();
    await expect(layer).toHaveCount(0);
    await expect(page.locator("[data-photo-chip]")).toHaveCount(0);
  });

  test("ld6. on a board whose board lock is on, the padlocked Camera still opens its window", async ({ page }) => {
    await keepLockedBoard(page);
    await asShaper(page, "free");
    await openTemplate(page);
    await expectBoardLocked(page);
    await expectPadlocked(camera(page), PHOTO_GUIDE_COPY.button, "photo-trace");
    await pressForWindow(page, camera(page), "photo-trace");
  });
});

test.describe("the 3D page's three export buttons (TIER-04, TIER-05)", () => {
  /** The server's file may take a while on the development server: it compiles the route on the first ask. */
  const ARRIVE = { timeout: 120_000 };

  const panel = (page: Page) => page.locator("[data-three-d-controls]");
  const greyedLine = (page: Page) => page.locator("[data-three-d-cad-locked]");
  /** Found by its place in the panel, so a locked button's longer name is read and never assumed. */
  const brdButton = (page: Page) => page.locator("[data-three-d-export]").getByRole("button");
  const BUTTONS = [
    { feature: "brd-export", label: THREE_D_COPY.exportButton, button: brdButton },
    { feature: "step-export", label: THREE_D_COPY.exportStepButton, button: (page: Page) => page.locator("[data-three-d-step]") },
    { feature: "dxf-export", label: THREE_D_COPY.exportDxfButton, button: (page: Page) => page.locator("[data-three-d-dxf]") },
  ] as const;

  /** Opens the 3D page straight on its address, as a visitor of the test's own. */
  async function openThreeD(page: Page): Promise<void> {
    await becomeNewVisitor(page);
    await page.goto("/design/3d");
    await expect(brdButton(page)).toBeVisible(SERVER);
    await reactOwned(brdButton(page));
  }

  /** The three padlocked buttons, each opening its own window, with nothing asked of the server. */
  async function expectThreePadlocks(page: Page, options: { visitor: boolean }): Promise<void> {
    await expect(padlocks(page)).toHaveCount(3, SERVER);
    await expect(greyedLine(page)).toHaveCount(0);
    for (const { feature, label, button } of BUTTONS) {
      await expectPadlocked(button(page), label, feature);
      await expect(button(page)).toHaveText(label);
      const dialog = await pressForWindow(page, button(page), feature);
      await expect(dialog.locator("[data-plan-lock-title]")).toHaveText(LOCK_COPY.subjects[feature].title);
      await expect(visitorLine(page, feature)).toHaveCount(options.visitor ? 1 : 0);
      await closeWindow(page);
    }
  }

  for (const player of ["shaper", "visitor"] as const) {
    test(`ld7-${player}. ${player === "shaper" ? "a FAIR shaper" : "a visitor"}: three padlocks, each naming its own plan and opening its own window; nothing is greyed and nothing is asked of the server`, async ({
      page,
    }, testInfo) => {
      if (player === "shaper") await asShaper(page, "free");
      else await asVisitor(page);
      const requests = routeRequestsOf(page);
      await openThreeD(page);
      await expectThreePadlocks(page, { visitor: player === "visitor" });
      expect(requests).toHaveLength(0);

      if (testInfo.project.name === "iphone") {
        const column = await panel(page).boundingBox();
        for (const { feature, button } of BUTTONS) {
          await button(page).scrollIntoViewIfNeeded();
          const box = await button(page).boundingBox();
          expect(box!.height, feature).toBeGreaterThanOrEqual(44);
          expect(Math.abs(box!.width - column!.width), feature).toBeLessThanOrEqual(1);
        }
      }
    });
  }

  test("ld8. a GOOD shaper: Export .brd File has no padlock and opens the Board file preview; the two CAD buttons are padlocked", async ({
    page,
  }) => {
    await asShaper(page, "low");
    await openThreeD(page);
    await expect(padlocks(page)).toHaveCount(2, SERVER);
    await expect(greyedLine(page)).toHaveCount(0);
    await expectPadlocked(BUTTONS[1].button(page), BUTTONS[1].label, "step-export");
    await expectPadlocked(BUTTONS[2].button(page), BUTTONS[2].label, "dxf-export");
    const brd = brdButton(page);
    await expect(brd).toHaveAccessibleName(THREE_D_COPY.exportButton);
    await expect(brd).toBeEnabled(SERVER);
    await brd.click();
    await expect(page.locator("[data-brd-preview]")).toBeVisible(ARRIVE);
    await expect(anyLockWindow(page)).toHaveCount(0);
  });

  test("ld9. an EPIC shaper: no padlock on the page, and all three buttons are live", async ({ page }) => {
    await asShaper(page, "high");
    await openThreeD(page);
    for (const { label, button } of BUTTONS) {
      await expect(button(page)).toHaveAccessibleName(label);
      await expect(button(page)).toBeEnabled(SERVER);
      await expect(button(page)).not.toHaveAttribute("aria-disabled", /.*/);
    }
    await expect(padlocks(page)).toHaveCount(0);
    await expect(greyedLine(page)).toHaveCount(0);
  });

  test("ld10. nothing picked (the switch off, as the live site), a visitor: the .brd is open and the CAD pair is today's greyed one with its one line", async ({
    page,
  }) => {
    await openThreeD(page);
    await expect(padlocks(page)).toHaveCount(0);
    await expect(brdButton(page)).toHaveAccessibleName(THREE_D_COPY.exportButton);
    await expect(brdButton(page)).toBeEnabled(SERVER);
    for (const { label, button } of BUTTONS.slice(1)) {
      await expect(button(page)).toHaveAccessibleName(label);
      await expect(button(page)).toHaveAttribute("aria-disabled", "true");
    }
    await expect(greyedLine(page)).toHaveCount(1);
    await expect(greyedLine(page)).toHaveText(THREE_D_COPY.exportCadLocked);
  });

  test("ld11. on a board whose board lock is on, the three padlocked buttons still open their windows", async ({ page }) => {
    await keepLockedBoard(page);
    await asShaper(page, "free");
    await openThreeD(page);
    await expectBoardLocked(page);
    await expectThreePadlocks(page, { visitor: false });
  });

  test("ld12. the server refuses a button the page still showed as open: a plan that ended names the plan that has the file; a stale sign-in and an unreadable account read try again", async ({
    page,
  }) => {
    await asShaper(page, "high");
    await openThreeD(page);
    const status = page.locator("[data-three-d-export] [role='status']");
    const stepStatus = page.locator("[data-three-d-step-status]");
    const dxfStatus = page.locator("[data-three-d-dxf-status]");

    const ended = await answerRoute(page, { status: 403, result: "err:tier" });
    await expect(brdButton(page)).toBeEnabled(SERVER);
    await brdButton(page).click();
    await expect(status).toHaveText(lockRefusal("brd-export"), ARRIVE);
    await BUTTONS[1].button(page).click();
    await expect(stepStatus).toHaveText(lockRefusal("step-export"), ARRIVE);
    await BUTTONS[2].button(page).click();
    await expect(dxfStatus).toHaveText(lockRefusal("dxf-export"), ARRIVE);
    await ended.stop();

    for (const answer of [
      { status: 401, result: "err:signin" },
      { status: 503, result: "err:unreadable" },
    ]) {
      const refused = await answerRoute(page, answer);
      await brdButton(page).click();
      await expect(status, answer.result).toHaveText(THREE_D_COPY.exportFailed, ARRIVE);
      await BUTTONS[1].button(page).click();
      await expect(stepStatus, answer.result).toHaveText(THREE_D_COPY.exportFailed, ARRIVE);
      expect(refused.answered()).toBe(2);
      await refused.stop();
    }
    await expect(page.locator("[data-brd-preview]")).toHaveCount(0);
  });
});
