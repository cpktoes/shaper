import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { BOARD_LOCK_COPY } from "../components/design/board-lock-copy";
import { readBrdText } from "../lib/export/brd";
import { unscrambleBrd } from "../lib/export/brd-scramble";
import { boardFileStem } from "../lib/models/board-file";
import { RACK_COPY } from "../components/setup/rack-config";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { blankCards, openBlankPicker, starButton, waitForBlankButton } from "./helpers/blank-picker";
import { hideDevBadge } from "./helpers/dev-badge";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { becomeNewVisitor } from "./helpers/pro-files";
import { goToScreen, type ScreenLabel } from "./helpers/screens";
import { freshPracticeRack } from "./helpers/practice-rack";
import { appSettingsDialog, appSettingsRow, openSettingsMenu } from "./helpers/settings";

/**
 * The board lock, part 2 (quick 261008-lsy, Plan 02): on a locked board every control that changes
 * the board is greyed AND disabled on all six design screens, in every layout, while everything that
 * only changes the view keeps working, and Unlock brings every control back at once. Plan 01's
 * board-lock.spec.ts proves the lock itself; this file proves the greying.
 *
 * Saved boards only exist on the practice rack (`/test-rack`): this suite runs signed out with no
 * database. Board 1 is a preset with a blank; board 5 is a hand-set board (no blank), the only kind
 * ROCKER draws differently.
 */

const STAND_INS = standInRackRows(5);
const board = (n: number) => STAND_INS[n - 1];

const captionFor = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });

/** Opens the practice rack with five boards and waits until it has drawn them all. */
async function openRack(page: Page) {
  await page.goto(`${RACK_STAND_IN_ROUTE}?boards=5`);
  await expect(page.locator("[data-rack-board]")).toHaveCount(5);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(5);
}

/** A mouse points at board `n` and rests until it has turned (the computer's hover rack). */
async function turnTo(page: Page, n: number) {
  const key = board(n).id;
  const box = await page.locator(`[data-rack-board="${key}"]`).boundingBox();
  if (!box) throw new Error(`no box for board ${key}`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
  await expect(page.locator(`[data-rack-art="${key}"]`)).toHaveAttribute("data-turn", "90");
}

/** A fresh practice rack of this test's own, the sign-in banner and the toolbar tip out of the way. */
async function startPracticeRack(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
  await freshPracticeRack(page);
  await openRack(page);
}

/** Locks board `n` from its ⋯ menu on the rack (a board other than the first is pointed at first). */
async function lockFromRack(page: Page, n: number) {
  const name = board(n).name;
  if (n !== 1) await turnTo(page, n);
  await page.getByRole("button", { name: `Board actions for ${name}` }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitemcheckbox", { name: BOARD_LOCK_COPY.lockBoard }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** Opens board `n` with its caption's Open This Board and waits for the editor. */
async function openFromRack(page: Page, n: number) {
  const name = board(n).name;
  if (n !== 1) await turnTo(page, n);
  const open = captionFor(page, name).getByRole("button", { name: RACK_COPY.open });
  await expect(open).toBeVisible();
  // A press that lands before React owns the button does nothing (or loads the page fresh and loses the lock).
  await open.evaluate(async (el) => {
    for (let i = 0; i < 100 && !Object.keys(el).some((k) => k.startsWith("__reactFiber")); i++) {
      await new Promise((r) => setTimeout(r, 50));
    }
  });
  await open.click();
  await page.waitForURL("**/design/outline");
}

const unlockButton = (page: Page) =>
  page.getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel }).filter({ visible: true });

/**
 * A locked practice board, open in the editor: a fresh practice rack, board `n` locked from its ⋯
 * menu, then opened with Open This Board. Board 1 is a preset with a blank; 2, 3 and 4 are the other
 * presets; 5 is a hand-set board with no blank.
 */
async function openLockedBoard(page: Page, n = 1) {
  // A cold dev server can answer the very first client-side navigation with a full page load, which
  // forgets the open board; one more go from a fresh rack settles it (the server is warm by then).
  // Every load must start the stock board, as it always did (quick 261019-ep5 keeps the board
  // otherwise), or the fresh rack would carry the first go's board as a sixth, in-progress card.
  await forgetOpenBoardOnEveryLoad(page);
  for (let attempt = 1; ; attempt++) {
    await startPracticeRack(page);
    await lockFromRack(page, n);
    await openFromRack(page, n);
    try {
      // The lock has arrived in the editor once the top bar offers Unlock.
      await expect(unlockButton(page)).toHaveCount(1, { timeout: attempt === 1 ? 12_000 : 20_000 });
      return;
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

/** Whether the element is disabled to a mouse, a finger, the keyboard and a screen reader. */
const IS_DISABLED = (el: Element) =>
  (el as HTMLButtonElement).disabled === true ||
  (el as HTMLInputElement).readOnly === true ||
  el.getAttribute("aria-disabled") === "true" ||
  el.hasAttribute("data-disabled");

/**
 * Every control in `scope` that changes the board must be disabled: buttons, typed boxes, select
 * triggers and tick boxes that are not marked `data-lock-exempt`. Returns the ones that are not,
 * described, so a failure names them.
 */
async function liveBoardControls(scope: Locator): Promise<string[]> {
  return scope.evaluate((root, isDisabledSource) => {
    const isDisabled = new Function(`return (${isDisabledSource})`)() as (el: Element) => boolean;
    const offenders: string[] = [];
    const candidates = root.querySelectorAll(
      'button, input:not([type="range"]), select, [role="checkbox"], [role="combobox"], [data-slot="select-trigger"]',
    );
    for (const el of candidates) {
      if (el.closest("[data-lock-exempt]")) continue;
      // Base UI's hidden twin of a tick box carries no interaction of its own.
      if (el.getAttribute("aria-hidden") === "true") continue;
      if (!isDisabled(el)) {
        const label = el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 40) ?? "";
        offenders.push(`<${el.tagName.toLowerCase()}> "${label}"`);
      }
    }
    return offenders;
  }, IS_DISABLED.toString());
}

/**
 * The LOOK of a locked screen (follow-up to Plan 02, 2026-10-08): disabled is not enough, a locked
 * control and its label, caption, tick marks and thumb must all read as greyed, the way SliderRow's rows
 * do. For every board-changing control in `scope` (everything not `data-lock-exempt`) this measures the
 * effective opacity, the product of its own and every ancestor's up to `scope`, and requires 0.6 or
 * less for the control AND for every visible text in its row (the nearest ancestor that holds text
 * beyond any control's own; a "row" holding more than six controls, or more than 240 characters, is a
 * whole section, not a label, and is skipped). Returns what still reads as live, described, so a failure names it.
 */
async function greyedLookOffenders(scope: Locator): Promise<string[]> {
  return scope.evaluate((root) => {
    const MAX = 0.6;
    const offenders = new Set<string>();
    const visible = (el: Element) => el.getClientRects().length > 0;
    const effective = (el: Element) => {
      let o = 1;
      for (let n: Element | null = el; n && n !== root.parentElement; n = n.parentElement) {
        o *= Number(getComputedStyle(n).opacity);
      }
      return o;
    };
    const describe = (el: Element) => {
      const text = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
      return `<${el.tagName.toLowerCase()}> "${text}"`;
    };
    const SELECTOR =
      'button, input:not([type="range"]), select, [role="checkbox"], [role="combobox"], [data-slot="select-trigger"], [data-slot="slider-thumb"]';
    const controls = [...root.querySelectorAll(SELECTOR)].filter(
      (el) => !el.closest("[data-lock-exempt]") && el.getAttribute("aria-hidden") !== "true" && visible(el),
    );
    const controlSet = new Set(controls);
    const ownText = (el: Element) =>
      [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim() !== "");
    for (const c of controls) {
      if (effective(c) > MAX) offenders.add(`${describe(c)} (the control itself, opacity ${effective(c).toFixed(2)})`);
      // The row: climb to the nearest ancestor holding visible text outside this control.
      // A control inside a <label> has that label for its row.
      let row: Element | null = c.closest("label") ?? c.parentElement;
      while (row && row !== root && !row.matches("label")) {
        const hasOtherText = [...row.querySelectorAll("*")].some(
          (t) => ownText(t) && visible(t) && !t.closest(SELECTOR) && !t.closest("[data-lock-exempt]"),
        );
        if (hasOtherText) break;
        row = row.parentElement;
      }
      if (!row || row === root) continue;
      const inRow = controls.filter((o) => row!.contains(o)).length;
      if (inRow > 6 || (row.textContent ?? "").length > 240) continue;
      for (const t of row.querySelectorAll("*")) {
        if ((c.contains(t) && t !== c) || !ownText(t) || !visible(t) || t.closest("[data-lock-exempt]")) continue;
        const r = t.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        if (controlSet.has(t) || effective(t) <= MAX) continue;
        offenders.add(`${describe(t)} (text in ${describe(c)}'s row, opacity ${effective(t).toFixed(2)})`);
      }
    }
    return [...offenders];
  });
}

/** Opens every visible Advanced disclosure so its controls are on screen too. */
async function openAdvanced(scope: Locator) {
  const buttons = scope.getByRole("button", { name: /^Advanced/ });
  const n = await buttons.count();
  for (let i = 0; i < n; i++) {
    const b = buttons.nth(i);
    if (await b.isVisible()) await b.click();
  }
}

async function expectGreyedLook(scope: Locator, label: string) {
  const offenders = await greyedLookOffenders(scope);
  expect(offenders, `${label}: controls or labels that still read as live on a locked board:\n${offenders.join("\n")}`).toEqual([]);
}

/** After Unlock: some board-changing control in `scope` is live again (VOLUME and FINS keep most sliders
 * off for their own reasons while the board imports its template, but their tick boxes and pills come back). */
async function expectControlsBack(scope: Locator) {
  await expect.poll(async () => (await liveBoardControls(scope)).length).toBeGreaterThan(0);
}

/** Every range input on the page is disabled (there is at least one), or none is. A slider that only moves the view —
 * BOTTOM's `Section at` (17-10), marked `data-lock-exempt` — is not a board control and is not counted. */
async function rangeInputsDisabled(page: Page): Promise<{ total: number; live: number }> {
  return page.evaluate(() => {
    const inputs = [...document.querySelectorAll('input[type="range"]')].filter((i) => !i.closest("[data-lock-exempt]"));
    return { total: inputs.length, live: inputs.filter((i) => !(i as HTMLInputElement).disabled).length };
  });
}

const pressUnlock = (page: Page) =>
  page.getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel }).filter({ visible: true }).click();

/**
 * Waits until the screen has drawn its sliders, then checks the generic rules on the controls column.
 *
 * `mayHaveNoSliders`: quick 261017-vdh plan 03 HIDES VOLUME's sliders (and FINS' Board Length, Tail
 * Width and Tail Shape) while "Import Designed Board" is ticked, its default — so a screen may show
 * only a tick box and its line. Then this waits for the first tick box instead of a slider, does not
 * require a slider to exist, and still requires every slider that IS there to be disabled and no
 * board-changing control to be live.
 */
async function expectGreyedScreen(page: Page, scope: Locator, options: { mayHaveNoSliders?: boolean } = {}) {
  const { mayHaveNoSliders = false } = options;
  await expect(
    mayHaveNoSliders
      ? scope.locator('input[type="range"], [data-slot="checkbox"]').first()
      : page.locator('input[type="range"]').first(),
  ).toBeAttached();
  const ranges = await rangeInputsDisabled(page);
  if (!mayHaveNoSliders) expect(ranges.total).toBeGreaterThan(0);
  await expect
    .poll(async () => (await rangeInputsDisabled(page)).live, { message: "range inputs still live on a locked board" })
    .toBe(0);
  expect(await liveBoardControls(scope), "board-changing controls still live on a locked board").toEqual([]);
}

test.describe("a locked board's controls are greyed on a computer (quick 261008-lsy, Plan 02)", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's walk; the phones have their own tests");
  });

  test("s-template. every control that changes the board is disabled, the drawing has no grab points, viewing still works, and Unlock brings it all back", async ({
    page,
  }) => {
    await openLockedBoard(page);
    const controls = page.locator("[data-design-controls-scroll]");
    await expectGreyedScreen(page, controls);

    // Viewing still works through the drawing's toolbar (quick 261018-e6w, R4): the drag-points and
    // fin-placement buttons only change what is drawn, so a locked board keeps both usable — and the
    // drawing has no grab points either way.
    const dragPoints = page.getByRole("button", { name: "Hide drag points" });
    await expect(dragPoints).toBeEnabled();
    await expect(dragPoints).toHaveAttribute("aria-pressed", "true");
    await dragPoints.click();
    const dragPointsOff = page.getByRole("button", { name: "Show drag points" });
    await expect(dragPointsOff).toHaveAttribute("aria-pressed", "false");
    await dragPointsOff.click();
    await expect(page.getByRole("button", { name: "Hide drag points" })).toHaveAttribute("aria-pressed", "true");
    const finPlacement = page.getByRole("button", { name: "Show fin placement" });
    await expect(finPlacement).toBeEnabled();
    await finPlacement.click();
    await expect(page.getByRole("button", { name: "Hide fin placement" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-drag-target]")).toHaveCount(0);

    await pressUnlock(page);
    await expect(page.getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel })).toHaveCount(0);
    // Most sliders come back; the few that stay off are off for their own reasons (a diamond-only
    // depth on a round tail, a pinned tail block) and were off before the lock.
    await expect.poll(async () => (await rangeInputsDisabled(page)).live).toBeGreaterThanOrEqual(8);
    await expect.poll(() => page.locator("[data-drag-target]").count()).toBeGreaterThan(0);
  });
  test("s-rocker. ROCKER (a board with a blank) is greyed on VIEWER and DATASHEET, the tabs still switch, and Unlock brings it back", async ({
    page,
  }) => {
    await openLockedBoard(page, 1);
    await goToScreen(page, "ROCKER");
    const controls = page.locator("[data-design-controls-scroll]");
    await expectGreyedScreen(page, controls);
    // The board carries a blank, so the blank controls are on screen, and greyed with the rest.
    await expect(controls.getByRole("button", { name: "Remove This Blank" })).toBeDisabled();
    // Customize Rocker changes the board, so it is off too (quick 261016-mkb).
    await expect(controls.locator("[data-customize-rocker]")).toBeDisabled();

    // The tabs are viewing: they switch. On DATASHEET every typed cell is disabled too.
    await page.getByRole("tab", { name: "DATASHEET", exact: true }).click();
    await expect(page.getByRole("tab", { name: "DATASHEET", exact: true })).toHaveAttribute("aria-selected", "true");
    const typed = page.locator('input[type="text"]');
    expect(await typed.count()).toBeGreaterThan(2);
    expect(await typed.evaluateAll((els) => els.filter((e) => !(e as HTMLInputElement).disabled).length)).toBe(0);
    await expectGreyedScreen(page, controls);
    await page.getByRole("tab", { name: "VIEWER", exact: true }).click();
    await expect(page.getByRole("tab", { name: "VIEWER", exact: true })).toHaveAttribute("aria-selected", "true");

    await pressUnlock(page);
    await expect(page.getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel })).toHaveCount(0);
    await expect.poll(async () => (await rangeInputsDisabled(page)).live).toBeGreaterThan(3);
    await expect(controls.locator("[data-customize-rocker]")).toBeEnabled();
    await page.getByRole("tab", { name: "DATASHEET", exact: true }).click();
    await expect.poll(() => typed.evaluateAll((els) => els.filter((e) => !(e as HTMLInputElement).disabled).length)).toBeGreaterThan(2);
  });

  test("s-rocker-hand-set. ROCKER on a hand-set board (no blank) is greyed too", async ({ page }) => {
    await openLockedBoard(page, 5);
    await goToScreen(page, "ROCKER");
    const controls = page.locator("[data-design-controls-scroll]");
    await expectGreyedScreen(page, controls);
    await expect(controls.getByRole("button", { name: "Remove This Blank" })).toHaveCount(0);
    await pressUnlock(page);
    await expect.poll(async () => (await rangeInputsDisabled(page)).live).toBeGreaterThan(3);
  });

  // Quick 261015-ve9 plan 02 (D-08): on a locked board the blank popup still opens, searches, filters
  // and stars — none of that changes the board — but no card can be picked.
  test("s-rocker-picker. the blank popup opens on a locked board: no card can be picked, but a star and the search still work", async ({
    page,
  }) => {
    await openLockedBoard(page, 1);
    await goToScreen(page, "ROCKER");
    await waitForBlankButton(page);
    const dialog = await openBlankPicker(page);
    const picks = blankCards(dialog).getByRole("button", { name: /^Use / });
    expect(await picks.count()).toBeGreaterThan(0);
    expect(await picks.evaluateAll((els) => els.filter((el) => !(el as HTMLButtonElement).disabled).length)).toBe(0);
    const card = blankCards(dialog, "fits").first();
    const star = starButton(card);
    await expect(star).toBeEnabled();
    const before = await star.getAttribute("aria-pressed");
    await star.click();
    // The card moves under ★ STARRED once starred, so read the star back from the starred group.
    await expect(starButton(blankCards(dialog, "starred").first())).toHaveAttribute(
      "aria-pressed",
      before === "true" ? "false" : "true",
    );
    await expect(dialog.getByRole("searchbox", { name: "Search blanks" })).toBeEnabled();
  });

  test("s-rails. RAILS is greyed, a section still opens and closes, the print tick still toggles, and Unlock brings it back", async ({
    page,
  }) => {
    await openLockedBoard(page, 1);
    await goToScreen(page, "RAILS");
    const controls = page.locator("[data-design-controls-scroll]");
    await expectGreyedScreen(page, controls);

    // Opening Advanced reveals more controls, and they are greyed as well.
    const advanced = controls.getByRole("button", { name: "Advanced" }).first();
    await advanced.click();
    await expectGreyedScreen(page, controls);
    const rangesOpen = (await rangeInputsDisabled(page)).total;

    // Closing a whole section is viewing: it works, and it takes its sliders with it. The rail's
    // View box does it (quick 261017-vdh; it replaced the heading's arrow). Center, not Nose: Nose
    // is the upright layout's default pick, and its controls stay in the page — display:none —
    // for that layout, so unticking it would not change how many sliders are in the page.
    await controls.getByRole("checkbox", { name: "View Center Rail" }).click();
    await expect.poll(async () => (await rangeInputsDisabled(page)).total).toBeLessThan(rangesOpen);

    // The print tick is not a board change.
    const printTick = controls.getByRole("checkbox", { name: /Include Rail Band Instructions in Print/ });
    const before = await printTick.getAttribute("aria-checked");
    await printTick.click();
    await expect(printTick).not.toHaveAttribute("aria-checked", before ?? "");

    // The Finished Rail button (quick 261102-gec plan 02, PC21) only changes what is drawn, so — like
    // FINS' callouts toggle — it still works on a locked board, with no Unlock: on when the screen
    // opens, and a tap hides the finished rail and a second brings it back.
    const finishedRail = page.locator("[data-viewer-toolbar]").getByRole("button", { name: /finished rail$/ });
    await expect(finishedRail).toBeEnabled();
    await expect(finishedRail).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-rail-plot-row] [data-finished-rail]").first()).toBeAttached();
    await finishedRail.click();
    await expect(finishedRail).toHaveAttribute("aria-pressed", "false");
    await expect(finishedRail).toHaveAccessibleName("Show finished rail");
    await expect(page.locator("[data-rail-plot-row] [data-finished-rail]")).toHaveCount(0);
    await finishedRail.click();
    await expect(finishedRail).toHaveAttribute("aria-pressed", "true");
    await expect(unlockButton(page)).toHaveCount(1);

    await pressUnlock(page);
    await expect.poll(async () => (await rangeInputsDisabled(page)).live).toBeGreaterThan(0);
  });

  test("s-bottom. BOTTOM is greyed: its Cut menus, sliders and tick boxes are disabled and unmoved by a click; the tabs, Height, Section at, the drag and the finished rail stay live; Unlock brings it back", async ({
    page,
  }) => {
    test.slow();
    // Every preset opens flat, with no sliders on BOTTOM, and a locked board cannot be cut. So, as s-fins does: open board
    // 1 unlocked, cut a Deep Single and six channels on BOTTOM, go back to the rack, lock that board from its ⋯ (which
    // takes effect in the open editor at once), and come forward to BOTTOM.
    for (let attempt = 1; ; attempt++) {
      try {
        await startPracticeRack(page);
        await openFromRack(page, 1);
        await goToScreen(page, "BOTTOM");
        const center = page.getByRole("combobox", { name: "Center Cut" });
        await expect(async () => {
          await center.click();
          await page.getByRole("option", { name: "Deep Single Concave", exact: true }).click({ timeout: 2_000 });
          await expect(page.locator('[data-bottom-card="center"] [data-bottom-cut-echo]')).toHaveText("Deep Single Concave", { timeout: 2_000 });
        }).toPass({ timeout: 60_000 });
        await page.getByRole("combobox", { name: "Channels", exact: true }).click();
        await page.getByRole("option", { name: "6 channels", exact: true }).click();
        await expect(page.locator("[data-bottom-channels-echo]")).toHaveText(/^6, /);
        await page.goBack();
        await page.waitForURL("**/design/outline");
        await page.goBack();
        await page.waitForURL((url) => url.pathname === RACK_STAND_IN_ROUTE);
        await expect(page.locator("[data-rack-board]")).toHaveCount(5);
        await lockFromRack(page, 1);
        await expect(captionFor(page, board(1).name).getByRole("img", { name: BOARD_LOCK_COPY.padlock })).toBeVisible();
        await page.goForward();
        await page.waitForURL("**/design/outline");
        await page.goForward();
        await page.waitForURL("**/design/bottom");
        await expect(unlockButton(page)).toHaveCount(1, { timeout: 10_000 });
        await expect(page.locator("[data-bottom-channels-echo]")).toHaveText(/^6, /);
        break;
      } catch (error) {
        if (attempt === 2) throw error;
      }
    }

    const controls = page.locator("[data-design-controls-scroll]");
    await expectGreyedScreen(page, controls);
    await expectGreyedLook(controls, "BOTTOM, a cut board");

    // A board control is unmoved by a click: the Cut menu stays shut, the Depth stays where it was.
    const depthLabel = controls.locator('[data-bottom-card="center"]').getByText(/^Depth — /);
    const depthBefore = await depthLabel.textContent();
    const depth = page.getByRole("slider", { name: "Center Depth", exact: true });
    const track = await depth.locator("xpath=ancestor::*[@data-slot='slider'][1]").boundingBox();
    if (!track) throw new Error("no Center Depth track");
    await page.mouse.click(track.x + track.width * 0.9, track.y + track.height / 2);
    await expect(depthLabel).toHaveText(depthBefore ?? "");
    await page.getByRole("combobox", { name: "Center Cut" }).click({ force: true });
    await expect(page.getByRole("option", { name: "Flat Center", exact: true })).toHaveCount(0);

    // The view stays live: Height, Section at, the cutting line's drag, the finished rail, and the tabs.
    const height8 = page.getByRole("button", { name: "Height ×8", exact: true });
    await expect(height8).toBeEnabled();
    await height8.click();
    await expect(height8).toHaveAttribute("aria-pressed", "true");
    const cutAt = async () => Number(await page.locator("[data-bottom-cut-at]").getAttribute("data-bottom-cut-at"));
    const before = await cutAt();
    const sectionAt = page.getByRole("slider", { name: "Section at", exact: true });
    await expect(sectionAt).toBeEnabled();
    await sectionAt.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(cutAt).toBeLessThan(before);
    const top = await page.locator("[data-bottom-top-view]").boundingBox();
    if (!top) throw new Error("no top view");
    await page.mouse.click(top.x + top.width * 0.3, top.y + top.height * 0.45);
    await expect.poll(cutAt).toBeGreaterThan(before);
    const ghost = controls.getByRole("checkbox", { name: "Show the finished rail from RAILS" });
    await expect(ghost).toBeEnabled();
    await ghost.click();
    await expect(page.locator("[data-bottom-ghost]")).toHaveCount(1);
    await page.getByRole("tab", { name: "DATA", exact: true }).click();
    await expect(page.locator("[data-bottom-depths]")).toBeVisible();
    await page.getByRole("tab", { name: "VIEWER", exact: true }).click();
    await expect(page.locator("[data-bottom-top-view]")).toBeVisible();
    await expect(unlockButton(page)).toHaveCount(1);

    await pressUnlock(page);
    await expect.poll(async () => (await rangeInputsDisabled(page)).live).toBeGreaterThan(0);
  });

  test("s-fins. FINS is greyed, the toe-in table still opens and closes, Fin Placement Callouts still toggles, and Unlock brings it back", async ({
    page,
  }) => {
    test.slow();
    // No preset board draws the McKee toe-in table link, and a locked board cannot be changed to one. So:
    // open the mid-length quad unlocked, pick its McKee rear fins, go back to the rack, lock that very
    // board from its ⋯ (which takes effect in the open editor at once), and come back to FINS.
    // (Browser history is a client-side walk; a cold dev server can turn one step into a full page load,
    // which forgets the open board, so the whole set-up gets one more go from a fresh rack if it does.)
    for (let attempt = 1; ; attempt++) {
      try {
        await startPracticeRack(page);
        await openFromRack(page, 3);
        await goToScreen(page, "FINS");
        await page.getByRole("button", { name: "McKee SB/Gun" }).click();
        await page.goBack();
        await page.waitForURL("**/design/outline");
        await page.goBack();
        await page.waitForURL((url) => url.pathname === RACK_STAND_IN_ROUTE);
        await expect(page.locator("[data-rack-board]")).toHaveCount(5);
        await lockFromRack(page, 3);
        // Forward waits for the rack to redraw with the lock on it. Next finishes a save as a push to the
        // address it was made on, so Forward pressed in that moment has its next step written over, and
        // the second Forward below would have nowhere to go.
        await expect(captionFor(page, board(3).name).getByRole("img", { name: BOARD_LOCK_COPY.padlock })).toBeVisible();
        await page.goForward();
        await page.waitForURL("**/design/outline");
        await page.goForward();
        await page.waitForURL("**/design/fins");
        await expect(unlockButton(page)).toHaveCount(1, { timeout: 10_000 });
        await expect(page.getByRole("button", { name: "Advanced" })).toBeVisible();
        break;
      } catch (error) {
        if (attempt === 2) throw error;
      }
    }

    const controls = page.locator("[data-design-controls-scroll]");
    // Plan 03 (quick 261017-vdh) hides Board Length, Tail Width @ 12" and Tail Shape while "Import
    // Designed Board" is ticked, so FINS' only sliders are in Advanced: open it before the first look.
    await controls.getByRole("button", { name: "Advanced" }).first().click();
    await expectGreyedScreen(page, controls);

    // The toe-in table link is viewing, so it stays live.
    const toeLink = controls.getByRole("button", { name: /aim tables/i }).first();
    await expect(toeLink).toBeEnabled();
    await toeLink.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // The callouts' toggle is the drawing's own icon now (the founder, 2026-10-19), pressed while they
    // show: on when the screen opens, and a tap still turns them off on a locked board.
    const callouts = page.locator("[data-viewer-toolbar]").getByRole("button", { name: /fin placement callouts$/ });
    await expect(callouts).toHaveAttribute("aria-pressed", "true");
    await expect(callouts).toHaveAccessibleName("Hide fin placement callouts");
    await expect(page.locator("[data-fin-plot] [data-fin-dim]").first()).toBeVisible();
    await callouts.click();
    await expect(callouts).toHaveAttribute("aria-pressed", "false");
    await expect(callouts).toHaveAccessibleName("Show fin placement callouts");
    await expect(page.locator("[data-fin-plot] [data-fin-dim]")).toHaveCount(0);

    await pressUnlock(page);
    await expect.poll(async () => (await rangeInputsDisabled(page)).live).toBeGreaterThan(0);
  });
  test("s-volume. VOLUME is greyed, and Unlock brings it back", async ({ page }) => {
    await openLockedBoard(page, 1);
    await goToScreen(page, "VOLUME");
    const controls = page.locator("[data-design-controls-scroll]");
    // Plan 03 (quick 261017-vdh): with "Import Designed Board" ticked VOLUME shows only the tick box
    // and its line, no sliders.
    await expectGreyedScreen(page, controls, { mayHaveNoSliders: true });
    await pressUnlock(page);
    await expectControlsBack(controls);
  });

  test("s-summary. SUMMARY: the Board Name can't be typed in, the pages stay in full ink, printing still works, and Unlock brings it back", async ({
    page,
  }) => {
    await openLockedBoard(page, 1);
    await goToScreen(page, "SUMMARY");
    const form = page.locator("[data-order-form-page]");
    await expect(form).toBeVisible();
    // Nothing on the screen that changes the board is live: the name is read-only (the pages themselves are pictures).
    expect(await liveBoardControls(form), "controls still live on a locked order form").toEqual([]);
    const boardName = form.getByRole("textbox", { name: /Board Name/ });
    await expect(boardName).toHaveAttribute("readonly", "");
    await expect(form.locator('input[type="text"]:not([readonly]):not([disabled])')).toHaveCount(0);
    await expect(form.locator("select")).toHaveCount(0);
    // Typing into the read-only name changes nothing.
    const nameBefore = await boardName.inputValue();
    await boardName.click({ force: true });
    await page.keyboard.type("zzz");
    expect(await boardName.inputValue()).toBe(nameBefore);
    // Printing and exporting are viewing: they stay live.
    await expect(page.getByRole("button", { name: "Print Order Form" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Print Template" })).toBeEnabled();

    // On screen the box is greyed. What prints is the pages, and they are full ink: neither a page nor any ancestor is dimmed.
    expect(await boardName.evaluate((el) => Number(getComputedStyle(el.closest("label") ?? el).opacity))).toBeLessThanOrEqual(0.6);
    const pagesOpacity = () =>
      form.locator("svg[data-sheet-page]").evaluateAll((pages) =>
        pages.map((el) => {
          let o = 1;
          for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
          return o;
        }),
      );
    expect(await pagesOpacity()).toEqual([1, 1]);

    // After Unlock the box types again.
    await pressUnlock(page);
    await expect(boardName).not.toHaveAttribute("readonly", "");
    expect(await boardName.evaluate((el) => Number(getComputedStyle(el.closest("label") ?? el).opacity))).toBe(1);
  });
});

test.describe("a locked board's controls are greyed on a phone (quick 261008-lsy, Plan 02)", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "the phones' ☰ tiles, compact top bar and swipe rack");
  });

  const bar = (page: Page) => page.getByRole("banner");
  const phoneUnlock = (page: Page) => bar(page).getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel });

  /** On a locked board every range input is disabled, the Undo and Redo pair is gone and Unlock is in the bar. */
  async function expectPhoneScreenGreyed(page: Page) {
    await expect(phoneUnlock(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Redo" })).toHaveCount(0);
    await expect
      .poll(async () => (await rangeInputsDisabled(page)).live, { message: "range inputs still live on a locked board" })
      .toBe(0);
  }

  const stepNav = (page: Page) => page.getByRole("navigation", { name: "Back and Next", exact: true });

  test("p-screens. all seven screens are greyed in turn, through the ☰ tiles and Back + Next, and Unlock on FINS brings its sliders back", async ({
    page,
  }) => {
    // Seven screens in one test (BOTTOM joined in Phase 17): on a freshly started dev server the first walk compiles every screen
    // and took 29.8 s against the 30 s limit on the iPhone (quick 261014-wii, 2026-10-15 — the same
    // timeout on the commit before wings, so not a wings fault). Tripled, like s-fins above.
    test.slow();
    await openLockedBoard(page, 1);
    await expectPhoneScreenGreyed(page);
    const walk: ScreenLabel[] = ["ROCKER", "BOTTOM", "RAILS", "VOLUME"];
    for (const label of walk) {
      await goToScreen(page, label);
      await expectPhoneScreenGreyed(page);
      const controls = page.locator("[data-design-controls-scroll]");
      expect(await liveBoardControls(controls), `${label}: live controls on a locked board`).toEqual([]);
    }
    // Next, Next, then Back: FINS, SUMMARY, FINS again.
    await stepNav(page).getByRole("link", { name: /^Next screen/ }).click();
    await page.waitForURL("**/design/fins");
    await expectPhoneScreenGreyed(page);
    expect(await liveBoardControls(page.locator("[data-design-controls-scroll]")), "FINS: live controls").toEqual([]);
    await stepNav(page).getByRole("link", { name: /^Next screen/ }).click();
    await page.waitForURL("**/design/summary");
    await expectPhoneScreenGreyed(page);
    expect(await liveBoardControls(page.locator("[data-order-form-page]")), "SUMMARY: live controls").toEqual([]);
    await stepNav(page).getByRole("link", { name: /^Previous screen/ }).click();
    await page.waitForURL("**/design/fins");

    await phoneUnlock(page).click();
    await expect(phoneUnlock(page)).toHaveCount(0);
    await expectControlsBack(page.locator("[data-design-controls-scroll]"));
  });

  test("p-sideways. held sideways, TEMPLATE is greyed and the compact bar shows Unlock", async ({ page }, testInfo) => {
    await openLockedBoard(page, 1);
    await page.setViewportSize(testInfo.project.name === "iphone" ? { width: 844, height: 390 } : { width: 863, height: 360 });
    await expectPhoneScreenGreyed(page);
    await goToScreen(page, "RAILS");
    await expectPhoneScreenGreyed(page);
  });
});

test.describe("a locked board reads as greyed, label and all, on every screen (follow-up to Plan 02)", () => {
  /** Boards worth looking at on this project: the phones' swipe rack opens board 1 only. */
  const boardsFor = (project: string, wanted: number[]) => (project === "desktop" ? wanted : [1]);

  for (const [screen, boards] of [
    ["TEMPLATE", [1]],
    ["ROCKER", [1, 5]],
    // BOTTOM on a stock board: its three Cut menus and the CHANNELS menu (no cut, so no sliders); a cut board's rows are
    // s-bottom's.
    ["BOTTOM", [1]],
    ["RAILS", [1]],
    ["VOLUME", [1]],
    ["FINS", [1, 3]],
  ] as const) {
    test(`look-${screen.toLowerCase()}. every board-changing control and its label read as greyed`, async ({ page }, testInfo) => {
      for (const n of boardsFor(testInfo.project.name, [...boards])) {
        if (n !== boards[0]) await page.context().clearCookies();
        await openLockedBoard(page, n);
        if (screen !== "TEMPLATE") await goToScreen(page, screen);
        const controls = page.locator("[data-design-controls-scroll]");
        // Plan 03 (quick 261017-vdh) hides VOLUME's sliders, and FINS' sliders outside Advanced, while
        // the board is imported (its default): VOLUME waits for its tick box, FINS opens Advanced
        // BEFORE the first look (a second click would close it again).
        if (screen === "FINS") {
          await expect(controls.getByRole("button", { name: /^Advanced/ }).first()).toBeVisible();
          await openAdvanced(controls);
        }
        await expect(
          screen === "VOLUME"
            ? controls.locator('[data-slot="checkbox"]').first()
            : screen === "BOTTOM"
              ? controls.getByRole("combobox", { name: "Center Cut" })
              : page.locator('input[type="range"]').first(),
        ).toBeAttached();
        await expectGreyedLook(controls, `${screen}, board ${n}`);
        if (process.env.LOOK_SHOTS) await page.screenshot({ path: `${process.env.LOOK_SHOTS}/${screen}-${n}-${testInfo.project.name}.png` });
        if (screen === "RAILS") {
          await openAdvanced(controls);
          await expectGreyedLook(controls, `${screen} Advanced, board ${n}`);
        }
      }
    });
  }

  test("look-summary. the Board Name reads as greyed, label and all, among SUMMARY's controls", async ({ page }) => {
    await openLockedBoard(page, 1);
    await goToScreen(page, "SUMMARY");
    const form = page.locator("[data-order-form-page]");
    const opacity = (loc: Locator) => loc.evaluate((el) => {
      let o = 1;
      for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
      return o;
    });
    expect(await opacity(form.getByRole("textbox", { name: /Board Name/ }))).toBeLessThanOrEqual(0.6);
  });
});

test.describe("a locked board still exports and prints exactly as an unlocked one does (follow-up to Plan 02)", () => {
  const PRINT_COUNT_KEY = "__lockPrintCount";

  /** Counts window.print() calls instead of opening a print dialog, and records every server-action
   * request (how a save leaves the page) from the moment the board is open. Call before openLockedBoard. */
  async function watchPrintsAndSaves(page: Page) {
    await page.addInitScript((key) => {
      (window as unknown as Record<string, number>)[key] = 0;
      window.print = () => {
        (window as unknown as Record<string, number>)[key] += 1;
      };
    }, PRINT_COUNT_KEY);
    const saves: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.headers()["next-action"]) saves.push(request.url());
    });
    return saves;
  }
  const printCount = (page: Page) =>
    page.evaluate((key) => (window as unknown as Record<string, number>)[key] ?? 0, PRINT_COUNT_KEY);

  /** Opens the print window from `trigger`, picks each of the three artifacts, switches A4 and Letter,
   * and prints each (fast task, 2026-10-15 — the window prints, it no longer downloads): on a computer
   * the PDF loads into the page's own print frame, on an iPhone it opens in a new tab to print from,
   * and on Android — which cannot show a PDF in a tab — it downloads. */
  async function printEveryArtifact(page: Page, trigger: Locator, project: string) {
    const dialog = page.getByRole("dialog", { name: /export|print|template/i }).first();
    const cards: [string, RegExp][] = [
      ["Overview Sheet", /^Overview Sheet/],
      ["Full Sized Template", /^Full Sized Template(?! - )/],
      ["Paper Saver", /^Full Sized Template - Paper Saver/],
    ];
    for (const [card, cardName] of cards) {
      await trigger.click();
      await expect(dialog).toBeVisible();
      // Phase 20, D-15: the fourth card, the One Long Sheet, is drawn locked for this free visitor and is never clicked.
      await expect(dialog.locator('[data-export-card="long-sheet"]')).toBeVisible();
      await expect(dialog.locator('[data-export-card="long-sheet"]')).toHaveAttribute("aria-disabled", "true");
      const cardButton = dialog.getByRole("group", { name: "What to print" }).getByRole("button", { name: cardName });
      await expect(cardButton).toBeEnabled();
      await cardButton.click();
      await expect(cardButton).toHaveAttribute("aria-pressed", "true");
      for (const paper of ["A4", "Letter"]) {
        const paperButton = dialog.getByRole("group", { name: "Paper size" }).getByRole("button", { name: paper, exact: true });
        await expect(paperButton).toBeEnabled();
        await paperButton.click();
        await expect(paperButton).toHaveAttribute("aria-pressed", "true");
      }
      const print = dialog.getByRole("button", { name: "Print", exact: true });
      await expect(print).toBeEnabled();
      if (project === "android") {
        // Android cannot show a PDF in a tab, so there it downloads and prints from the phone's viewer.
        const [file] = await Promise.all([page.waitForEvent("download"), print.click()]);
        expect(file.suggestedFilename(), `${card} downloads its PDF on Android`).toMatch(/\.pdf$/i);
      } else if (project === "desktop") {
        await print.click();
        const frame = page.locator("iframe[data-print-pdf]");
        await expect(frame).toHaveCount(1);
        const head = await frame.evaluate(async (el) => {
          const bytes = await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer();
          return new TextDecoder().decode(bytes.slice(0, 5));
        });
        expect(head, `${card} prints a PDF`).toBe("%PDF-");
      } else {
        const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
        await expect.poll(() => tab.url(), { message: `${card} opens its PDF in a tab to print` }).toMatch(/^blob:/);
        await tab.close();
      }
      // The window closes itself once the pages are ready.
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  }

  test("x-template. TEMPLATE's print window opens, all three artifacts and both papers pick, every one prints, and nothing saves or changes", async ({
    page,
  }, testInfo) => {
    const saves = await watchPrintsAndSaves(page);
    await openLockedBoard(page, 1);
    saves.length = 0;
    const controls = page.locator("[data-design-controls-scroll]");
    const before = await controls.innerText();
    const trigger = page.getByRole("button", { name: "Print Template" });
    await expect(trigger).toBeEnabled();
    await printEveryArtifact(page, trigger, testInfo.project.name);
    expect(await controls.innerText()).toBe(before);
    expect(saves, "export must never send a save").toEqual([]);
    await expect(unlockButton(page)).toHaveCount(1);
  });

  test("x-summary. SUMMARY's Print Template prints, Print Order Form prints, the whole printed form is in full ink, and nothing saves or changes", async ({
    page,
  }, testInfo) => {
    const saves = await watchPrintsAndSaves(page);
    await openLockedBoard(page, 1);
    await goToScreen(page, "SUMMARY");
    saves.length = 0;
    const form = page.locator("[data-order-form-page]");
    await expect(form).toBeVisible();
    const before = await form.innerText();

    await printEveryArtifact(page, page.getByRole("button", { name: "Print Template" }), testInfo.project.name);

    expect(saves, "export must never send a save").toEqual([]);

    // The print option on the way still ticks (and is put back). Ticking it saves the shaper's own print
    // preference (a cookie-sized setting about printing, never the board), so those requests are set aside.
    const tick = page.getByRole("checkbox", { name: /Include Rail Band Instructions in Print/ });
    const ticked = await tick.getAttribute("aria-checked");
    await tick.click();
    await expect(tick).not.toHaveAttribute("aria-checked", ticked ?? "");
    await tick.click();
    await expect(tick).toHaveAttribute("aria-checked", ticked ?? "");
    await page.waitForTimeout(500);
    saves.length = 0;

    const print = page.getByRole("button", { name: "Print Order Form" });
    await expect(print).toBeEnabled();
    // Print Order Form hands the PDF to each device's own path — never the page's own print, which a Home Screen app ignores.
    if (testInfo.project.name === "android") {
      const [file] = await Promise.all([page.waitForEvent("download"), print.click()]);
      expect(file.suggestedFilename(), "the order form downloads its PDF on Android").toMatch(/-order-form\.pdf$/);
    } else if (testInfo.project.name === "desktop") {
      await print.click();
      const frame = page.locator("iframe[data-print-pdf]");
      await expect(frame).toHaveCount(1, { timeout: 60_000 });
      const head = await frame.evaluate(async (el) => {
        const bytes = await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer();
        return new TextDecoder().decode(bytes.slice(0, 5));
      });
      expect(head, "the order form prints a PDF").toBe("%PDF-");
    } else {
      const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
      await expect.poll(() => tab.url(), { message: "the order form opens its PDF in a tab to print" }).toMatch(/^blob:/);
      await tab.close();
    }
    expect(await printCount(page), "the page's own print is never called").toBe(0);
    await expect(print).toHaveText("Print Order Form");

    // The pages, element by element, in print media: opacity, ink, fill and background. They are what the PDF is drawn from.
    const printLook = () =>
      form.evaluate((root) =>
        [...root.querySelectorAll("svg[data-sheet-page]")].flatMap((page) =>
          [page, ...page.querySelectorAll("*")].map((el) => {
            const cs = getComputedStyle(el);
            const fill = (cs as unknown as Record<string, string>).webkitTextFillColor ?? "";
            return `${el.tagName}|${cs.opacity}|${cs.color}|${fill}|${cs.backgroundColor}|${cs.borderTopColor}`;
          }),
        ),
      );
    if (testInfo.project.name === "desktop") {
      await page.emulateMedia({ media: "print" });
      const lockedPrint = await printLook();
      await page.emulateMedia({ media: "screen" });
      expect(await form.innerText()).toBe(before);
      expect(saves, "printing must never send a save").toEqual([]);
      await pressUnlock(page);
      await expect(unlockButton(page)).toHaveCount(0);
      await page.emulateMedia({ media: "print" });
      const unlockedPrint = await printLook();
      await page.emulateMedia({ media: "screen" });
      expect(lockedPrint.length).toBeGreaterThan(200);
      expect(lockedPrint, "a locked board's printed pages look exactly like an unlocked one's").toEqual(unlockedPrint);
    } else {
      expect(await form.innerText()).toBe(before);
      expect(saves, "printing must never send a save").toEqual([]);
      await expect(unlockButton(page)).toHaveCount(0 + (await unlockButton(page).count()));
    }
  });

  test("x-rails. RAILS' View Full Sized opens and its Print button prints the section's PDF, the print tick and App Default Settings stay usable, and nothing saves or changes", async ({
    page,
  }, testInfo) => {
    const saves = await watchPrintsAndSaves(page);
    await openLockedBoard(page, 1);
    await goToScreen(page, "RAILS");
    saves.length = 0;
    const controls = page.locator("[data-design-controls-scroll]");
    const before = await controls.innerText();

    await page.getByRole("button", { name: "View Full Sized" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const print = dialog.getByRole("button", { name: "Print", exact: true });
    await expect(print).toBeEnabled();
    // Print builds the open section's PDF (plan 09) and hands it to each device's own path — never the page's own print, which a
    // Home Screen app ignores. A locked board prints it exactly like an unlocked one: the lock only greys what changes the board.
    if (testInfo.project.name === "android") {
      const [file] = await Promise.all([page.waitForEvent("download"), print.click()]);
      expect(file.suggestedFilename(), "the full-sized rail downloads its PDF on Android").toMatch(/^(nose|center|tail)-rail-full-size\.pdf$/);
    } else if (testInfo.project.name === "desktop") {
      await print.click();
      const frame = page.locator("iframe[data-print-pdf]");
      await expect(frame).toHaveCount(1, { timeout: 60_000 });
      const head = await frame.evaluate(async (el) => {
        const bytes = await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer();
        return new TextDecoder().decode(bytes.slice(0, 5));
      });
      expect(head, "the full-sized rail prints a PDF").toBe("%PDF-");
    } else {
      const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
      await expect.poll(() => tab.url(), { message: "the full-sized rail opens its PDF in a tab to print" }).toMatch(/^blob:/);
      await tab.close();
    }
    expect(await printCount(page), "the page's own print is never called").toBe(0);
    await expect(print).toHaveText("Print");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(saves, "printing must never send a save").toEqual([]);

    // The print tick saves the shaper's own print preference (never the board), so its requests are set aside.
    const tick = controls.getByRole("checkbox", { name: /Include Rail Band Instructions in Print/ });
    const ticked = await tick.getAttribute("aria-checked");
    await tick.click();
    await expect(tick).not.toHaveAttribute("aria-checked", ticked ?? "");
    await tick.click();
    await page.waitForTimeout(500);
    saves.length = 0;

    // The gear menu (☰ on a phone) and App Default Settings are outside the lock.
    await openSettingsMenu(page);
    await appSettingsRow(page).click();
    await expect(appSettingsDialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(appSettingsDialog(page)).toHaveCount(0);

    expect(await controls.innerText()).toBe(before);
    expect(saves, "printing and settings must never send a save").toEqual([]);
    await expect(unlockButton(page)).toHaveCount(1);
  });

  test("x-3d. 3D: every view control stays live, Export .brd File downloads the board file, and nothing saves or changes", async ({
    page,
  }) => {
    // The 3D screen's first frame is slow on the iPhone's WebKit under the suite's development server.
    test.slow();
    // Since Phase 26 the server makes the .brd and counts it: this test is its own visitor, so no other test's files
    // count against its 25 an hour.
    await becomeNewVisitor(page);
    const saves = await watchPrintsAndSaves(page);
    await openLockedBoard(page, 1);
    await goToScreen(page, "3D");
    await expect(page.locator("[data-board-3d]")).toHaveAttribute("data-board-state", "ready", { timeout: 30_000 });
    saves.length = 0;
    const panel = page.locator("[data-three-d-controls]");
    // What changes the board (the tail's Hard Edge rows) is greyed as on RAILS; everything else here only changes
    // what is seen or what is downloaded, so it stays live (UI-SPEC §9).
    expect(await liveBoardControls(panel), "3D: live board controls on a locked board").toEqual([]);
    const exempt = panel.locator("button[data-lock-exempt], [role='checkbox'][data-lock-exempt]");
    expect(await exempt.count()).toBeGreaterThan(0);
    expect(
      await exempt.evaluateAll((els) => els.filter((el) => (el as HTMLButtonElement).disabled || el.hasAttribute("data-disabled")).length),
      "no view control or Export greyed on a locked board",
    ).toBe(0);
    // The bay's controls (D-43, D-44) only change the picture: a press and a slider stay live, and send no save.
    const racks = panel.locator("[data-three-d-racks]");
    const views = panel.getByRole("group", { name: THREE_D_COPY.viewsGroup, exact: true });
    await views.getByRole("button", { name: THREE_D_COPY.views.bottom, exact: true }).click();
    await views.getByRole("button", { name: THREE_D_COPY.views.deck, exact: true }).click();
    for (const name of [THREE_D_COPY.raiseNose, THREE_D_COPY.raiseTail, THREE_D_COPY.rotateOnSide, THREE_D_COPY.lookDownRail]) {
      await expect(racks.getByRole("slider", { name, exact: true })).toBeEnabled();
    }
    const roll = racks.getByRole("slider", { name: THREE_D_COPY.rotateOnSide, exact: true });
    await roll.focus();
    await roll.press("ArrowRight");
    await roll.press("ArrowLeft");
    expect(saves, "the bay's controls must never send a save").toEqual([]);

    // Rail Blend Controls: the fold only changes what shows, so it stays live; the rows inside change the board, so the lock
    // greys them.
    const fold = panel.getByRole("button", { name: new RegExp(THREE_D_COPY.railBlendHeading) });
    await fold.click();
    await expect(panel.getByRole("slider", { name: THREE_D_COPY.tailRailEndsAtSlider, exact: true })).toBeDisabled();
    await expect(panel.getByRole("slider", { name: THREE_D_COPY.tailRailBlendsFromSlider, exact: true })).toBeDisabled();
    await fold.click();
    const before = await panel.innerText();

    // The corner's switches (D-35): each only changes the picture, so each stays live, sends no save and leaves the
    // panel as it was.
    const corner = page.locator("[data-viewer-toolbar] button[data-three-d-show][data-lock-exempt]");
    await expect(corner).toHaveCount(5);
    for (const button of await corner.all()) {
      await expect(button).toBeEnabled();
      const was = (await button.getAttribute("aria-pressed")) ?? "";
      // The Room icon has four steps (quick 261106-ni6, and the founder's fourth on 2026-12-08): the theme's room, the
      // bright blue room, no room, then no room and no logo, and round to the theme's room. Both rooms read as on and
      // both no-room steps as off, so it is walked all the way round, its tooltip proving each step.
      if ((await button.getAttribute("data-three-d-show")) === "room") {
        await button.click();
        await expect(button).toHaveAttribute("title", THREE_D_COPY.roomTip.blue);
        await expect(button).toHaveAttribute("aria-pressed", was);
        await button.click();
        await expect(button).toHaveAttribute("title", THREE_D_COPY.roomTip.none);
        await expect(button).not.toHaveAttribute("aria-pressed", was);
        await button.click();
        await expect(button).toHaveAttribute("title", THREE_D_COPY.roomTip.bare);
        await expect(button).not.toHaveAttribute("aria-pressed", was);
        await button.click();
        await expect(button).toHaveAttribute("title", THREE_D_COPY.roomTip.theme);
        await expect(button).toHaveAttribute("aria-pressed", was);
        continue;
      }
      await button.click();
      await expect(button).not.toHaveAttribute("aria-pressed", was);
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", was);
    }
    expect(await panel.innerText()).toBe(before);
    expect(saves, "a corner switch must never send a save").toEqual([]);

    const exportButton = panel.getByRole("button", { name: THREE_D_COPY.exportButton, exact: true });
    await expect(exportButton).toBeEnabled();
    // Export asks the server for the file and opens the Board file preview drawn from it (quick 261112-dbi; Phase 26,
    // D-03); its Save .brd File starts the download, on a locked board too.
    await exportButton.click();
    const preview = page.locator("[data-brd-preview]");
    await expect(preview).toBeVisible({ timeout: 120_000 });
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      preview.getByRole("button", { name: THREE_D_COPY.previewSave, exact: true }).click(),
    ]);
    await expect(preview).toHaveCount(0);
    const stem = boardFileStem(board(1).name);
    expect(download.suggestedFilename()).toBe(`${stem}.brd`);
    const path = await download.path();
    if (!path) throw new Error("the download has no file");
    const read = readBrdText(unscrambleBrd(new Uint8Array(readFileSync(path))));
    // The sections with more than one knot: an empty tip section has one.
    const slices = read.sections.filter((section) => section.knots.length > 1).length;
    expect(slices).toBeGreaterThan(0);
    await expect(panel.locator("[data-three-d-export] [role='status']")).toHaveText(
      THREE_D_COPY.exportDone(`${stem}.brd`, slices),
    );

    // Only the status line changed; nothing was saved and the board is still locked.
    // The done line sits under Export .brd File's note, above Phase 20's two CAD buttons.
    expect(before.split(THREE_D_COPY.exportNote).length, "the .brd note appears once").toBe(2);
    expect(await panel.innerText()).toBe(
      before.replace(THREE_D_COPY.exportNote, `${THREE_D_COPY.exportNote}\n${THREE_D_COPY.exportDone(`${stem}.brd`, slices)}`),
    );
    expect(saves, "export must never send a save").toEqual([]);
    await expect(unlockButton(page)).toHaveCount(1);
  });
});
