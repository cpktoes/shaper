import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { BOTTOM_COPY } from "../components/bottom/bottom-copy";
import { presetDesignFields } from "../lib/blanks/preset-blanks";
import { BOTTOM_DEPTH_STEP_IN, tidyRailRoll, type BottomCutName } from "../lib/geometry/bottom";
import { summarizeDesign } from "../lib/geometry/design";
import { formatBottomDepth } from "../lib/geometry/measure-display";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import { inchesToMm, type Mm } from "../lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "../lib/geometry/volume";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { bottomFloorScanSettled, showBottomSection } from "./helpers/bottom";
import { boardWithBottom } from "./helpers/bottom-print";
import { importedReadout } from "./helpers/imported-readout";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { goToScreen } from "./helpers/screens";

/**
 * A belly on Symmetrical (50/50) rails (quick 261226-skr; the founder, 2026-12-26), on the stock Longboard, whose three
 * rails are Symmetrical: the belly's foam comes off once, sanded into the rail's own roll.
 *
 * - RAILS marks the full board, before the belly is cut (D-03): with the Continuous Belly its readout card, its caption
 *   and every figure on DATA are the flat board's own, while the center's drawing shows the belly rising off the flat
 *   bottom and stopping at the rail's own roll, short of the rail's edge.
 * - Untick Symmetrical at the center and that rail alone is thinned by the belly before it is marked, as every ordinary
 *   rail is, and the caption names BOTTOM. The nose and the tail read as they did.
 * - VOLUME reads the litres the app's own `summarizeDesign` gives that board, fewer than the flat board's (D-01).
 * - BOTTOM says when a cut takes no foam off (D-02): under the Tri-Plane's Depth, in its own words, whole and inside the
 *   screen; never at Depth 0, never under the belly; and DATA's Foam off reads nothing for the Tri-Plane.
 * - It says the same of a nose concave's Rail Roll, under its own row (the founder, 2026-12-27): there while the roll takes
 *   nothing, gone at the first step that takes foam, gone at Depth 0, and gone with Symmetrical off at the nose.
 *
 * Every expected figure is the page's own first reading or the app's own maths; none is typed.
 */

const BELLY: BottomCutName = "Continuous Belly / Rolled Mid";
const TRI_PLANE: BottomCutName = "Tri-Plane Hull Center";
const TEARDROP: BottomCutName = "Teardrop Nose Concave";

const isPhone = (testInfo: TestInfo) => testInfo.project.name !== "desktop";
const fold = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

test.beforeEach(async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
  await forgetOpenBoardOnEveryLoad(page);
});

/** Opens the stock Longboard from the home page, as a shaper does. */
async function openLongboard(page: Page) {
  const preset = BOARD_PRESETS.find((p) => p.id === "longboard")!;
  await page.goto("/");
  const card = page
    .getByRole("button")
    .filter({ hasText: preset.name })
    .filter({ hasText: /Start Shaping|\d\.\d L/ })
    .first();
  await expect(async () => {
    if (!/\/design\/outline$/.test(page.url()) && (await card.count()) > 0) {
      await card.scrollIntoViewIfNeeded({ timeout: 2_000 });
      await card.click({ timeout: 2_000 });
    }
    await expect(page).toHaveURL(/\/design\/outline$/, { timeout: 5_000 });
  }).toPass({ timeout: 90_000 });
}

/** Picks a section's cut on BOTTOM, retried until React owns the menu. */
async function pickSection(page: Page, section: "nose" | "center", name: BottomCutName) {
  await goToScreen(page, "BOTTOM");
  await showBottomSection(page, section);
  const echo = page.locator(`[data-bottom-card="${section}"] [data-bottom-cut-echo]`);
  await expect(async () => {
    await page.getByRole("combobox", { name: BOTTOM_COPY.cutSelectName(section) }).click();
    await page.getByRole("option", { name, exact: true }).click({ timeout: 2_000 });
    await expect(echo).toHaveText(name, { timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
  await bottomFloorScanSettled(page);
}

const pickCenter = (page: Page, name: BottomCutName) => pickSection(page, "center", name);
const centerCard = (page: Page) => page.locator('[data-bottom-card="center"]');
const noFoamNote = (page: Page) => page.locator("[data-bottom-no-foam]");
const railsTab = (page: Page, name: "VIEWER" | "DATA") =>
  page.getByRole("tablist").filter({ hasText: "INSTRUCTIONS" }).getByRole("tab", { name, exact: true });

/** RAILS' readout card: its caption, and its three figures nose to tail. */
async function readoutCard(page: Page): Promise<{ caption: string; figures: string[] }> {
  const card = page.locator("aside").getByRole("group", { name: /^From ROCKER/i });
  await expect(card).toBeVisible({ timeout: 60_000 });
  return { caption: (await card.getAttribute("aria-label")) ?? fold(await card.textContent()), figures: (await card.locator("dd").allTextContents()).map(fold) };
}

/** Every figure of RAILS' DATA tab, row by row. */
async function railsData(page: Page): Promise<string[]> {
  await railsTab(page, "DATA").click();
  const lastMark = page.getByText("Bottom Tuck 3", { exact: true }).last();
  await expect(lastMark).toBeAttached();
  // The table is the box three up from the row's name: row, group, table. Each of its rows is read cell by cell.
  const read = await lastMark.evaluate((name) => {
    const table = name.parentElement!.parentElement!.parentElement!;
    const rows = [...table.children].flatMap((group) => [...group.children]);
    return rows.map((row) => [...(row.children.length ? row.children : [row])].map((cell) => (cell.textContent ?? "").replace(/\s+/g, " ").trim()).join(" | "));
  });
  await railsTab(page, "VIEWER").click();
  return read;
}

/** The center's plot, on a phone behind its CENTER tab. */
async function centerPlot(page: Page, testInfo: TestInfo): Promise<Locator> {
  if (isPhone(testInfo)) {
    const tab = page.getByRole("tablist").filter({ hasText: "NOSE" }).getByRole("tab", { name: "CENTER" });
    await expect(async () => {
      await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true", { timeout: 1_000 });
    }).toPass({ timeout: 30_000 });
  }
  const plot = page.locator(`[data-rail-plot-row="${isPhone(testInfo) ? "phone" : "desktop"}"] [data-rail-section-plot="center"]`);
  await expect(plot).toBeVisible({ timeout: 60_000 });
  return plot;
}

/** The mark dots and the planed bottom's points (none on a flat bottom), in the drawing's own units (y grows downward). */
async function drawn(plot: Locator): Promise<{ dots: string[]; right: number; bottom: { x: number; y: number }[] }> {
  return plot.evaluate((svg) => {
    const circles = [...svg.querySelectorAll("circle")];
    return {
      dots: circles.map((c) => `${c.getAttribute("cx")},${c.getAttribute("cy")}`),
      right: Math.max(...circles.map((c) => Number(c.getAttribute("cx")))),
      bottom: (svg.querySelector("[data-rail-planed-bottom]")?.getAttribute("points") ?? "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((pair) => {
          const [x, y] = pair.split(",").map(Number);
          return { x, y };
        }),
    };
  });
}

test("RAILS marks the full board under the belly, and only a rail that is not Symmetrical is thinned by it", async ({ page }, testInfo) => {
  await openLongboard(page);
  await goToScreen(page, "RAILS");
  const flat = await readoutCard(page);
  const flatData = await railsData(page);
  const flatPlot = await drawn(await centerPlot(page, testInfo));
  expect(flatData.filter((row) => /\d"/.test(row)).length).toBeGreaterThan(8);
  expect(flatPlot.bottom).toEqual([]);

  await pickCenter(page, BELLY);
  await goToScreen(page, "RAILS");
  await expect(importedReadout(page.locator("aside"), "From ROCKER & FOIL")).toBeVisible({ timeout: 60_000 });
  expect(await readoutCard(page)).toEqual(flat);
  expect(await railsData(page)).toEqual(flatData);

  // The drawing: every mark where the flat board has it, and the belly's line above the flat bottom, rising toward the
  // rail and ending short of its edge.
  const plot = await centerPlot(page, testInfo);
  await expect(plot.locator("[data-rail-planed-bottom]")).toHaveCount(1);
  const belly = await drawn(plot);
  expect(belly.dots).toEqual(flatPlot.dots);
  const [first, last] = [belly.bottom[0], belly.bottom.at(-1)!];
  expect(last.y).toBeLessThan(first.y - 1);
  expect(last.x).toBeGreaterThan(first.x);
  expect(last.x).toBeLessThan(belly.right - 10);
  for (let k = 1; k < belly.bottom.length; k++) expect(belly.bottom[k].y).toBeLessThanOrEqual(belly.bottom[k - 1].y + 1e-6);

  // Symmetrical off at the center: that rail is thinned by the belly first, and the card says where the figures come from.
  const box = page.locator('[data-rail-group="center"]').getByRole("checkbox", { name: "Symmetrical" });
  await box.click();
  await expect(box).not.toBeChecked();
  await expect(importedReadout(page.locator("aside"), "From ROCKER, FOIL & BOTTOM")).toBeVisible();
  const thinned = await readoutCard(page);
  expect(thinned.figures[0]).toBe(flat.figures[0]);
  expect(thinned.figures[1]).not.toBe(flat.figures[1]);
  expect(thinned.figures[2]).toBe(flat.figures[2]);
  await box.click();
  await expect(importedReadout(page.locator("aside"), "From ROCKER & FOIL")).toBeVisible();
  expect(await readoutCard(page)).toEqual(flat);
});

test("VOLUME counts the belly once: the app's own litres for that board, fewer than the flat board's", async ({ page }) => {
  const fields = {
    ...presetDesignFields(BOARD_PRESETS.find((p) => p.id === "longboard")!),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
  };
  const { bottom } = boardWithBottom("longboard", { center: BELLY });
  const [cut, flat] = [summarizeDesign({ ...fields, bottom }).volumeLitres, summarizeDesign(fields).volumeLitres];
  expect(cut).toBeLessThan(flat);

  await openLongboard(page);
  const litres = page.getByText("Estimated Volume", { exact: true }).first().locator("xpath=following-sibling::span[1]/span[1]");
  await goToScreen(page, "VOLUME");
  await expect(litres).toHaveText(`${flat.toFixed(2)} L`, { timeout: 60_000 });
  await pickCenter(page, BELLY);
  await goToScreen(page, "VOLUME");
  await expect(litres).toHaveText(`${cut.toFixed(2)} L`, { timeout: 60_000 });
});

test("BOTTOM says the Tri-Plane takes no foam off, under its Depth, and never at Depth 0 or under the belly", async ({ page }) => {
  await openLongboard(page);
  await pickCenter(page, BELLY);
  await expect(noFoamNote(page)).toHaveCount(0);

  await pickCenter(page, TRI_PLANE);
  const note = centerCard(page).locator("[data-bottom-no-foam]");
  await expect(note).toHaveText(BOTTOM_COPY.takesNoFoam);
  await expect(noFoamNote(page)).toHaveCount(1);
  await note.scrollIntoViewIfNeeded();
  await expect(note).toBeInViewport({ ratio: 1 });
  // Whole: nothing of it is cut off by its own box, or by the side of the screen.
  const fits = await note.evaluate((el) => {
    const { left, right } = el.getBoundingClientRect();
    return el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight && left >= 0 && right <= window.innerWidth;
  });
  expect(fits).toBe(true);
  // It stands right under the Depth slider.
  const slider = page.getByRole("slider", { name: BOTTOM_COPY.sliderName("center", BOTTOM_COPY.depth), exact: true });
  const [noteBox, trackBox] = [(await note.boundingBox())!, (await slider.locator("xpath=ancestor::*[@data-slot='slider'][1]").boundingBox())!];
  expect(noteBox.y).toBeGreaterThanOrEqual(trackBox.y);
  expect(noteBox.y - (trackBox.y + trackBox.height)).toBeLessThan(40);

  // DATA agrees: no foam off, and the same litres before and after.
  const bottomTabs = page.getByRole("tablist").filter({ hasText: "DATA" });
  await bottomTabs.getByRole("tab", { name: BOTTOM_COPY.dataTab, exact: true }).click();
  const line = fold(await page.locator("[data-bottom-litres]").textContent());
  const [, off, now, before] = /^Foam off (\d+\.\d\d) L · (\d+\.\d\d) L now, (\d+\.\d\d) L before/.exec(line) ?? [];
  expect(Number(off)).toBe(0);
  expect(now).toBe(before);
  await bottomTabs.getByRole("tab", { name: BOTTOM_COPY.viewerTab, exact: true }).click();

  // At Depth 0 there is no cut to speak of; one step up it is back.
  await showBottomSection(page, "center");
  await slider.press("Home");
  await expect(note).toHaveCount(0);
  await bottomFloorScanSettled(page);
  await expect(noFoamNote(page)).toHaveCount(0);
  await slider.press("ArrowRight");
  await expect(note).toHaveText(BOTTOM_COPY.takesNoFoam);

  await pickCenter(page, BELLY);
  await expect(noFoamNote(page)).toHaveCount(0);
});

test("BOTTOM says a nose concave's Rail Roll takes no foam off, under its row, until the roll is deep enough or Symmetrical is off", async ({ page }) => {
  // The deepest 1/64" step that leaves the board's litres as they are with no roll, by the app's own maths.
  const fields = {
    ...presetDesignFields(BOARD_PRESETS.find((p) => p.id === "longboard")!),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
  };
  const { bottom } = boardWithBottom("longboard", { nose: TEARDROP });
  const litres = (railRoll: Mm) => summarizeDesign({ ...fields, bottom: { ...bottom, nose: tidyRailRoll("nose", { ...bottom.nose, railRoll }) } }).volumeLitres;
  const without = litres(inchesToMm(0));
  let steps = 0;
  while (steps < 32 && litres(inchesToMm((steps + 1) * BOTTOM_DEPTH_STEP_IN)) === without) steps++;
  expect(steps).toBeGreaterThan(1);
  expect(steps).toBeLessThan(31);

  await openLongboard(page);
  await pickSection(page, "nose", TEARDROP);
  const card = page.locator('[data-bottom-card="nose"]');
  const note = card.locator("[data-bottom-roll-no-foam]");
  const roll = page.getByRole("slider", { name: BOTTOM_COPY.sliderName("nose", BOTTOM_COPY.railRoll), exact: true });
  const rollReads = (k: number) =>
    expect(card.getByText(/^Rail Roll — /).first()).toHaveText(`${BOTTOM_COPY.railRoll} — ${formatBottomDepth(inchesToMm(k * BOTTOM_DEPTH_STEP_IN), "imperial")}`);
  // At 0 there is no roll to speak of.
  await rollReads(0);
  await expect(note).toHaveCount(0);

  // One step up it is there, whole, right under its own slider.
  await roll.press("ArrowRight");
  await rollReads(1);
  await expect(note).toHaveText(BOTTOM_COPY.railRollTakesNoFoam);
  await expect(noFoamNote(page)).toHaveCount(0);
  await note.scrollIntoViewIfNeeded();
  await expect(note).toBeInViewport({ ratio: 1 });
  const fits = await note.evaluate((el) => {
    const { left, right } = el.getBoundingClientRect();
    return el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight && left >= 0 && right <= window.innerWidth;
  });
  expect(fits).toBe(true);
  const [noteBox, trackBox] = [(await note.boundingBox())!, (await roll.locator("xpath=ancestor::*[@data-slot='slider'][1]").boundingBox())!];
  expect(noteBox.y).toBeGreaterThanOrEqual(trackBox.y);
  expect(noteBox.y - (trackBox.y + trackBox.height)).toBeLessThan(40);

  // It stays to the last step that takes nothing and goes at the next, the slider still in hand; one step back, it is back.
  for (let k = 1; k < steps; k++) await page.keyboard.press("ArrowRight");
  await rollReads(steps);
  await bottomFloorScanSettled(page);
  await expect(note).toHaveText(BOTTOM_COPY.railRollTakesNoFoam);
  await page.keyboard.press("ArrowRight");
  await rollReads(steps + 1);
  await expect(note).toHaveCount(0);
  await bottomFloorScanSettled(page);
  await expect(note).toHaveCount(0);
  await expect(roll).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await rollReads(steps);
  await expect(note).toHaveText(BOTTOM_COPY.railRollTakesNoFoam);

  // Greyed at Depth 0, the row gives its own reason and not this one.
  const depth = page.getByRole("slider", { name: BOTTOM_COPY.sliderName("nose", BOTTOM_COPY.depth), exact: true });
  await depth.press("Home");
  await expect(card.locator("[data-bottom-roll-hint]")).toHaveText(BOTTOM_COPY.railRollNeedsDepth);
  await expect(note).toHaveCount(0);
  await depth.press("ArrowRight");
  await expect(note).toHaveText(BOTTOM_COPY.railRollTakesNoFoam);

  // Symmetrical off at the nose: an ordinary rail gives the roll's foam up, so nothing is said; ticked again, it is back.
  const symmetrical = async (on: boolean) => {
    await goToScreen(page, "RAILS");
    if (isPhone(test.info())) await page.getByRole("tablist").filter({ hasText: "NOSE" }).getByRole("tab", { name: "NOSE" }).click();
    const box = page.locator('[data-rail-group="nose"]').getByRole("checkbox", { name: "Symmetrical" });
    await expect(async () => {
      if ((await box.isChecked()) !== on) await box.click({ timeout: 2_000 });
      await expect(box).toBeChecked({ checked: on, timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
    await goToScreen(page, "BOTTOM");
    await showBottomSection(page, "nose");
    await rollReads(steps);
    await bottomFloorScanSettled(page);
  };
  await symmetrical(false);
  await expect(note).toHaveCount(0);
  await symmetrical(true);
  await expect(note).toHaveText(BOTTOM_COPY.railRollTakesNoFoam);
});
