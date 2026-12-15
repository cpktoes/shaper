import { expect, test } from "@playwright/test";
import {
  blankPicker,
  cardNumbers,
  datasheetBlankRows,
  fileBackedBlankNames,
  openBlankPicker,
  openRocker,
  pickBlankNamed,
  pickedCard,
} from "./helpers/blank-picker";
import { showTab } from "./helpers/rocker-sidebar";

/**
 * The makers' own curves reaching ROCKER (Phase 22, D-05 to D-07): a blank read from its maker's
 * Shape3D file is picked by the name the committed generated file gives it, the Pick a Blank card's
 * length is the file's own, and the DATASHEET's blank rows carry a figure at every station — no dash,
 * because the stations are sampled from the maker's curve every six inches.
 *
 * Never types a catalogue name or figure: both are read from db/seed/blanks/shape3d-blanks.generated.json.
 * The suite has no database and no maker's file — `playwright.config.ts` sets
 * `SHAPER_BLANKS_SOURCE=seed-csv`, whose stand-in reads the CSVs with the generated file laid over them.
 */

const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";
const TOOLBAR_TIP_DISMISSAL_KEY = "shaper-toolbar-tip-dismissed";
const DASH_NOTE = "A dash (—) means the catalog prints no number there.";

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "true");
  }, BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, TOOLBAR_TIP_DISMISSAL_KEY);
});

test("a blank read from its maker's file is picked at the file's length, with a figure at every station", async ({
  page,
}) => {
  const [blank] = fileBackedBlankNames();
  expect(blank, "the generated file holds at least one blank").toBeDefined();

  await openRocker(page);
  const dialog = await openBlankPicker(page);
  await dialog.getByRole("searchbox", { name: "Search blanks" }).fill(`${blank.vendor} ${blank.name}`);
  const card = dialog.locator(
    `li[data-blank-card][data-vendor=${JSON.stringify(blank.vendor)}][data-name=${JSON.stringify(blank.name)}]` +
      `:not(:has([data-saved-blank]))`,
  );
  await expect(card).toHaveCount(1);
  const [lengthMm] = await card.evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-length-mm"))));
  expect(Math.abs(lengthMm - blank.lengthMm)).toBeLessThanOrEqual(0.01);
  // Every card's length is a number (the card read above among them).
  expect((await cardNumbers(dialog, "data-length-mm")).every((n) => n !== null)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(blankPicker(page)).toBeHidden();

  await pickBlankNamed(page, blank.vendor, blank.name);
  await expect(pickedCard(page)).toContainText(blank.name);

  await showTab(page, "DATASHEET");
  const cells = await datasheetBlankRows(page);
  expect(cells.length).toBeGreaterThanOrEqual(15);
  for (const cell of cells) expect(cell).not.toBe("—");
  await expect(page.getByText(DASH_NOTE, { exact: true })).toHaveCount(0);
});
