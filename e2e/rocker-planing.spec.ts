import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { openRocker, pickFirstFittingBlank } from "./helpers/blank-picker";
import { goToScreen } from "./helpers/screens";
import { openFoilAdvanced } from "./helpers/rocker-sidebar";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { DEFAULT_FIT_DEFAULTS, FIT_DEFAULTS_RANGE_IN } from "../lib/fit-defaults-preference";
import { presetDesignFields } from "../lib/blanks/preset-blanks";
import { designSideProfile, LIVE_DESIGN_RULES } from "../lib/geometry/design";
import { formatWholePasses, measureSlider, wholePasses } from "../lib/geometry/measure-display";
import { planingStations } from "../lib/geometry/planing";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import type { Mm, UnitsSystem } from "../lib/geometry/units";

/**
 * The browser proof of ROCKER's PLANING tab (quick 261019-gqo, plan 02, 2026-10-19).
 *
 * The founder's words: "Lets move the controls data table (passes) to a new "PLANING" tab and add a OFF DECK
 * column too." Their answers: five stations with ROCKER, OFF DECK and OFF BOTTOM and the planer passes for the
 * deck and the bottom at every station (decision 1); PLANING sits before DATASHEET (decision 2); on a phone the
 * tabs use short words (D-11).
 *
 * What this proves, by the plan's decisions:
 * - D-08: on a computer the tabs read VIEWER, PLANING, DATASHEET left to right, and there is no TOP VIEW tab.
 * - D-09: with no blank picked PLANING asks the shaper to pick one first and draws no table.
 * - D-07, D-04: the Longboard preset's table, cell by cell, in Imperial and in Metric — ROCKER, OFF DECK and
 *   OFF BOTTOM with the whole passes plus what is left under each foam figure, and the Planer Max Depth note.
 *   Every cell is worked out here from the live Longboard preset and its blank through the app's own maths
 *   (`presetDesignFields`, `designSideProfile`, `planingStations`), never typed — until Phase 22 these were plan
 *   figure M1, typed from the printed 9'4"B; the Longboard now opens in its maker's file (D-26), so the table
 *   follows the preset wherever it moves next.
 * - D-09: every sidebar control is live on PLANING — nothing inert — and two Deck Skin presses move the table and
 *   the sidebar's line together with no request leaving the page (plan figure M2); the Advanced fold opens from
 *   PLANING, shows Fine tune from and the two 12" rows live, and closes again.
 *
 * - D-08, D-11, D-09 on a small screen (both upright phones, then the real sideways iPhone 844 x 390 and Pixel 7
 *   landscape): the tabs named VIEWER, TOP VIEW, PLANING, DATASHEET sit left to right; upright, TOP VIEW's
 *   drawn word is TOP and DATASHEET's DATA, sideways the full words (the tabs keep their full names for screen
 *   readers either way, which is how every tab here is found); with the first fitting blank PLANING has five
 *   stations of five non-empty cells, nothing scrolls sideways, the panel keeps its 8-dot reading margin, no
 *   sidebar control is inert, and the Advanced fold opens and closes in the stacked controls.
 *
 * `dismissChrome` and the two sideways device constants are copied from `e2e/rocker-live-controls.spec.ts`;
 * opening ROCKER and picking a blank go through `helpers/blank-picker.ts`, starting the Longboard through the
 * setup screen as `rocker-cut.spec.ts` does. Every describe title carries "261019-gqo".
 */

const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";
const TOOLBAR_TIP_DISMISSAL_KEY = "shaper-toolbar-tip-dismissed";

async function dismissChrome(page: Page) {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "true");
  }, BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, TOOLBAR_TIP_DISMISSAL_KEY);
}

function tab(page: Page, name: "VIEWER" | "PLANING" | "DATASHEET" | "TOP VIEW"): Locator {
  return page.getByRole("tab", { name, exact: true });
}

/** The PLANING table's five station keys, nose to tail, and the five cells each carries. */
const STATIONS = ["noseTip", "nose12", "center", "tail12", "tailTip"] as const;
const CELLS = ["rocker", "offDeck", "offBottom", "deckPasses", "bottomPasses"] as const;
type Cell = (typeof CELLS)[number];

/** One cell of one station of the table, by the test hooks the tab carries. */
function planingCell(page: Page, station: (typeof STATIONS)[number], cell: Cell): Locator {
  return page.locator(`[data-rocker-planing-station="${station}"] [data-rocker-planing-cell="${cell}"]`);
}

/** Every cell of the table, station by station, as the page prints it. */
async function readTable(page: Page): Promise<Record<string, Record<Cell, string>>> {
  const out: Record<string, Record<Cell, string>> = {};
  for (const station of STATIONS) {
    const row = {} as Record<Cell, string>;
    for (const cell of CELLS) row[cell] = ((await planingCell(page, station, cell).innerText()) ?? "").trim();
    out[station] = row;
  }
  return out;
}

/** Starts the Longboard preset from the setup screen and walks (client-side) to ROCKER. */
async function openLongboardRocker(page: Page) {
  await page.goto("/");
  const longboard = page.getByRole("button").filter({ hasText: "Longboard" }).filter({ hasText: "Start Shaping" });
  await expect(async () => {
    await longboard.first().click();
    await page.waitForURL("**/design/outline", { timeout: 2_000 });
  }).toPass({ timeout: 60_000 }); // a cold dev server compiles the outline screen on this first click
  await goToScreen(page, "ROCKER");
}

/** A `SliderRow`'s slider, found by the start of its label line. */
function sliderUnder(page: Page, label: RegExp): Locator {
  return page.getByText(label).locator("xpath=..").getByRole("slider");
}

type PlaningTableText = Record<(typeof STATIONS)[number], Record<Cell, string>>;

/** The Longboard preset as it opens: its own fields, its own blank, at the default Planer Max Depth. */
const LONGBOARD_FIELDS = presetDesignFields(BOARD_PRESETS.find((preset) => preset.id === "longboard")!);
const PLANER_MAX_DEPTH = DEFAULT_FIT_DEFAULTS.planerMaxDepth;

/**
 * The Longboard's PLANING table as the app works it out — `planingStations` over `designSideProfile` of the live
 * preset — after `deckSkinPresses` presses of the Deck Skin slider's right arrow (each one slider step, through the
 * slider's own `measureSlider`, as the page builds it). Never typed: it follows the preset and its blank.
 */
function longboardPlaning(system: UnitsSystem, deckSkinPresses = 0) {
  let fields = LONGBOARD_FIELDS;
  if (deckSkinPresses > 0) {
    const skin = designSideProfile(fields, LIVE_DESIGN_RULES).blank!.cut.deckSkin;
    const range = FIT_DEFAULTS_RANGE_IN.deckSkin;
    const slider = measureSlider(skin, range, range.step, 1, system);
    fields = { ...fields, blank: { ...fields.blank!, deckSkin: slider.toMm(slider.value + deckSkinPresses * slider.step) } };
  }
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const rows = planingStations(profile, PLANER_MAX_DEPTH, system)!;
  const table = {} as PlaningTableText;
  for (const row of rows) {
    table[row.key] = {
      rocker: row.rocker,
      offDeck: row.offDeck.text,
      offBottom: row.offBottom.text,
      deckPasses: row.deckPasses,
      bottomPasses: row.bottomPasses,
    };
  }
  // The sidebar's full-passes line counts the same two figures at the center (`board-on-blank.tsx`).
  const passes = (depth: Mm) => formatWholePasses(wholePasses(depth, PLANER_MAX_DEPTH, system), system);
  return { table, fullPasses: { deck: passes(profile.blank!.cut.deckSkin), bottom: passes(profile.blank!.centerGap) } };
}

test.describe("ROCKER's PLANING tab on a computer (quick 261019-gqo)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's own tab list; the phones have their own describes");
    await dismissChrome(page);
  });

  test("the tabs read VIEWER, PLANING, DATASHEET left to right, with no TOP VIEW tab", async ({ page }) => {
    await openRocker(page);
    await expect(tab(page, "PLANING")).toBeVisible({ timeout: 30_000 });
    await expect(tab(page, "TOP VIEW")).toHaveCount(0);
    const lefts: number[] = [];
    for (const name of ["VIEWER", "PLANING", "DATASHEET"] as const) {
      const box = await tab(page, name).boundingBox();
      expect(box, name).not.toBeNull();
      lefts.push(box!.x);
    }
    expect(lefts[0]).toBeLessThan(lefts[1]);
    expect(lefts[1]).toBeLessThan(lefts[2]);
  });

  test("with no blank picked, PLANING says to pick a blank first and draws no table", async ({ page }) => {
    await openRocker(page);
    await tab(page, "PLANING").click();
    await expect(tab(page, "PLANING")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("[data-rocker-planing-empty]")).toHaveText(
      "Pick a blank first — the planing numbers come from the blank your board is cut from.",
    );
    await expect(page.locator("[data-rocker-planing]")).toHaveCount(0);
    await expect(page.locator("aside [inert]")).toHaveCount(0);
  });

  test("the Longboard's PLANING table reads the app's own figures cell by cell, in Imperial and in Metric", async ({
    page,
  }) => {
    test.slow(); // the Longboard is started twice (Imperial, then Metric) in this one test
    await openLongboardRocker(page);
    await tab(page, "PLANING").click();
    await expect(page.locator("[data-rocker-planing]")).toBeVisible();
    await expect(page.locator("[data-rocker-planing-empty]")).toHaveCount(0);
    await expect(page.locator("[data-rocker-planing-station]")).toHaveCount(5);
    expect(await readTable(page)).toEqual(longboardPlaning("imperial").table);
    // The station names, nose to tail, and the note naming the shaper's Planer Max Depth.
    const names = page.locator("[data-rocker-planing-station]").locator("xpath=./div[1]");
    await expect(names).toHaveText(["Nose Tip", 'Nose @ 12"', "Center", 'Tail @ 12"', "Tail Tip"]);
    const note = page.locator("[data-rocker-planing-note]");
    await expect(note).toContainText('At 1/8" a pass — your Planer Max Depth.');
    await expect(note).toContainText("a figure after the + is the foam left for one last, lighter pass");
    await expect(note).not.toContainText("poke out");

    // The same board in Metric: the chosen system is read when the page loads, so set it and start again.
    // The first Longboard is kept in the browser now (quick 261019-ep5), so forget it first — otherwise the
    // home page asks "Start a new design?" instead of opening the second one.
    await forgetOpenBoardOnEveryLoad(page);
    await page.evaluate(() => window.localStorage.setItem("shaper-units", "metric"));
    await openLongboardRocker(page);
    await tab(page, "PLANING").click();
    await expect(page.locator("[data-rocker-planing-station]")).toHaveCount(5);
    expect(await readTable(page)).toEqual(longboardPlaning("metric").table);
    await expect(names).toHaveText(["Nose Tip", "Nose @ 30.5 cm", "Center", "Tail @ 30.5 cm", "Tail Tip"]);
    await expect(note).toContainText("At 3 mm a pass — your Planer Max Depth.");
  });

  test("every sidebar control is live on PLANING: two Deck Skin presses move the table and the sidebar line, with no request", async ({
    page,
  }) => {
    await openLongboardRocker(page);
    await tab(page, "PLANING").click();
    await expect(page.locator("[data-rocker-planing]")).toBeVisible();
    await expect(page.locator("aside [inert]")).toHaveCount(0);

    // R14: the Deck Skin is store state, so nothing goes to any server. Clerk's own sign-in boot traffic and
    // browser-internal blob: loads are left out (the filter `rocker-cut.spec.ts` uses).
    const requests: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (url.startsWith("blob:") || /clerk\.accounts\.dev|\/__clerk\//.test(url)) return;
      requests.push(`${request.method()} ${url}`);
    });

    const skin = sliderUnder(page, /^Deck Skin — /);
    await skin.focus();
    await skin.press("ArrowRight");
    await skin.press("ArrowRight");

    // Two presses of the Deck Skin's right arrow (1/8" -> 1/4" at the preset's skin). The table after them is worked
    // out the same way from the pressed board, never typed: every station's OFF DECK and its passes move, and the
    // foam off the bottom moves with them, while the board's rocker stays exactly where it was.
    const before = longboardPlaning("imperial");
    const pressed = longboardPlaning("imperial", 2);
    const table = await readTable(page);
    expect(table).toEqual(pressed.table);
    for (const station of STATIONS) {
      expect(table[station].offDeck, station).not.toBe(before.table[station].offDeck);
      expect(table[station].rocker, station).toBe(before.table[station].rocker);
    }
    await expect(page.locator("[data-full-passes]")).toHaveText(
      `Full passes at the center — Deck ${pressed.fullPasses.deck} · Bottom ${pressed.fullPasses.bottom}`,
    );
    expect(requests, `requests during the presses: ${requests.join(", ")}`).toHaveLength(0);
  });

  test("the Advanced fold opens from PLANING, its Fine tune from pair and two 12\" rows are live, and it closes again", async ({
    page,
  }) => {
    await openLongboardRocker(page);
    await tab(page, "PLANING").click();
    await expect(page.locator("[data-rocker-planing]")).toBeVisible();
    await openFoilAdvanced(page);
    const aside = page.locator("aside");
    await expect(aside.getByRole("group", { name: "Fine tune from" })).toBeVisible();
    await expect(aside.getByText(/^Nose @ 12" — /)).toBeVisible();
    await expect(aside.getByText(/^Tail @ 12" — /)).toBeVisible();
    await expect(aside.getByRole("button", { name: /Reset Fine-Tune/ })).toBeVisible();
    await expect(page.locator("aside [inert]")).toHaveCount(0);
    // And it closes again.
    await aside.getByRole("button", { name: /^Advanced\s*[▾▸]$/ }).click();
    await expect(aside.getByRole("group", { name: "Fine tune from" })).toBeHidden();
    await expect(tab(page, "PLANING")).toHaveAttribute("aria-selected", "true");
  });
});

// The real sideways iPhone width (844 CSS px), built the way `rocker-live-controls.spec.ts` does — Playwright's own
// `iPhone 14 landscape` reports an emulator's 750 x 340, so its viewport is swapped for the 844 x 390 real hardware
// reported.
const {
  defaultBrowserType: iphoneLandscapeBrowserType,
  viewport: iphoneLandscapeEmulatorViewport,
  ...iphoneLandscapeRest
} = devices["iPhone 14 landscape"];
void iphoneLandscapeBrowserType;
void iphoneLandscapeEmulatorViewport;
const realSidewaysIphone = { ...iphoneLandscapeRest, viewport: { width: 844, height: 390 } };

const { defaultBrowserType: pixel7LandscapeBrowserType, ...pixel7Landscape } = devices["Pixel 7 landscape"];
void pixel7LandscapeBrowserType;

/** The tab's own drawn words — what a shaper reads. `innerText` leaves out a span the width switch hides. */
async function drawnWords(page: Page, name: "VIEWER" | "TOP VIEW" | "PLANING" | "DATASHEET"): Promise<string> {
  return (await tab(page, name).innerText()).trim();
}

/**
 * Everything a small screen must show. `upright` is true below the 820-dot line (the short words TOP and DATA),
 * false on a phone held sideways (the full words).
 */
async function expectPlaningOnSmallScreen(page: Page, upright: boolean) {
  await openRocker(page);
  // On a phone the tab strip settles only after hydration (see `phone-rails.spec.ts`'s note).
  await expect(tab(page, "TOP VIEW")).toBeVisible({ timeout: 30_000 });
  await pickFirstFittingBlank(page);

  // The four tabs, left to right, in the founder's order.
  const lefts: number[] = [];
  for (const name of ["VIEWER", "TOP VIEW", "PLANING", "DATASHEET"] as const) {
    const box = await tab(page, name).boundingBox();
    expect(box, name).not.toBeNull();
    lefts.push(box!.x);
  }
  expect(lefts[0]).toBeLessThan(lefts[1]);
  expect(lefts[1]).toBeLessThan(lefts[2]);
  expect(lefts[2]).toBeLessThan(lefts[3]);

  // The drawn words: short upright, whole sideways.
  await expect.poll(() => drawnWords(page, "TOP VIEW")).toBe(upright ? "TOP" : "TOP VIEW");
  await expect.poll(() => drawnWords(page, "DATASHEET")).toBe(upright ? "DATA" : "DATASHEET");
  expect(await drawnWords(page, "VIEWER")).toBe("VIEWER");
  expect(await drawnWords(page, "PLANING")).toBe("PLANING");

  await tab(page, "PLANING").click();
  await expect(tab(page, "PLANING")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("[data-rocker-planing-station]")).toHaveCount(5);
  for (const station of STATIONS) {
    for (const cell of CELLS) {
      const text = ((await planingCell(page, station, cell).innerText()) ?? "").trim();
      expect(text.length, `${station} ${cell}`).toBeGreaterThan(0);
    }
  }

  // Nothing scrolls sideways: not the table, not the panel it sits in, not the page.
  const table = page.locator("[data-rocker-planing]");
  expect(await table.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const panelFits = await page.locator("[data-viewer-panel] > div").first().evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(panelFits).toBe(true);
  const viewportWidth = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewportWidth);

  // The panel keeps the 8-dot reading margin, as DATASHEET does.
  await expect(page.locator("[data-viewer-panel]")).toHaveCSS("padding-left", "8px");

  // Every sidebar control is live, and the Advanced fold opens and closes in the stacked controls.
  await expect(page.locator("aside [inert]")).toHaveCount(0);
  await openFoilAdvanced(page);
  const aside = page.locator("aside");
  await expect(aside.getByRole("group", { name: "Fine tune from" })).toBeVisible();
  await aside.getByRole("button", { name: /^Advanced\s*[▾▸]$/ }).click();
  await expect(aside.getByRole("group", { name: "Fine tune from" })).toBeHidden();
}

test.describe("ROCKER's PLANING tab on an upright phone (quick 261019-gqo)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "the phone projects, at their own viewports");
    await dismissChrome(page);
  });

  test("the tabs read VIEWER · TOP · PLANING · DATA, and PLANING shows five full rows with nothing scrolling sideways", async ({
    page,
  }) => {
    await expectPlaningOnSmallScreen(page, true);
  });
});

test.describe("ROCKER's PLANING tab on a phone held sideways (quick 261019-gqo) — iPhone", () => {
  test.use({ ...realSidewaysIphone });

  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "iphone", "this describe supplies its own device (a real sideways iPhone)");
    await dismissChrome(page);
  });

  test("the tabs keep their full words, and PLANING shows five full rows", async ({ page }) => {
    await expectPlaningOnSmallScreen(page, false);
  });
});

test.describe("ROCKER's PLANING tab on a phone held sideways (quick 261019-gqo) — Pixel 7", () => {
  test.use({ ...pixel7Landscape });

  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "android", "this describe supplies its own device (Pixel 7 landscape)");
    await dismissChrome(page);
  });

  test("the tabs keep their full words, and PLANING shows five full rows", async ({ page }) => {
    await expectPlaningOnSmallScreen(page, false);
  });
});
