import { expect, test, type Page } from "@playwright/test";
import { goToScreen } from "./helpers/screens";
import { openAppSettings } from "./helpers/settings";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { presetDesignFields } from "../lib/blanks/preset-blanks";
import { designSideProfile, LIVE_DESIGN_RULES } from "../lib/geometry/design";
import { DEFAULT_FOIL_SPEC, type FoilStationKey } from "../lib/geometry/foil";
import { formatDimBare, formatMark, formatMarkBare } from "../lib/geometry/measure-display";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import { mm, type Mm } from "../lib/geometry/units";

/**
 * 11-10: how a new board starts.
 *
 * 1. D-19 — a brand-new board nobody has touched follows App Default Settings' fit and tip defaults: set
 *    Nose Tip Thickness there and the ROCKER screen's Nose Tip reads it at once. The first edit
 *    (here, one keyboard nudge of the Tail Tip slider) makes the tips the board's own, so a later
 *    change to the default leaves the board alone (D-09).
 * 2. D-03 — a preset opens sitting in its blank: after Shortboard, the ROCKER drawing shows the
 *    blank's silhouette and the DATASHEET has a `BLANK — …` group.
 * 3. Quick 261003-n52 — the Longboard's DATASHEET reads its blank's own numbers (the 9'4"B, the
 *    Longboard's blank since 2026-10-03; since Phase 22, D-05/D-21, the figures from its maker's file
 *    rather than page 61 of the printed catalogue), and its Your Board and Foam Off rows read the app's
 *    own figures for that board.
 * 4. Quick 261003-n52 — the same BLANK rows in Metric: whole millimetres for Rocker and Thickness,
 *    centimetres to one decimal for Width.
 *
 * Helpers are copied locally, as every spec in this suite does (`fit-defaults.spec.ts` for the
 * dialog, `undo-redo.spec.ts` for keyboard slider input, `phone-trip.spec.ts` for tapping the tab
 * bar). The store lives in memory, so every move between screens after a preset pick is a
 * client-side link click — a `goto` would reload the page and lose the board.
 */

const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";
const TOOLBAR_TIP_DISMISSAL_KEY = "shaper-toolbar-tip-dismissed";

async function dismissBannerAndTip(page: Page) {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "true");
  }, BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, TOOLBAR_TIP_DISMISSAL_KEY);
}

/** Types a Nose Tip Thickness default in App Default Settings' fit part (opened through the shared
 * helper, gear or ☰ whichever the window shows), commits it with Enter, and closes it with Done. */
async function setNoseTipDefault(page: Page, value: string) {
  const dialog = await openAppSettings(page);
  const field = dialog.getByRole("textbox", { name: "Nose Tip Thickness", exact: true });
  await field.fill(value);
  await field.press("Enter");
  await expect(field).toHaveValue(`${value}"`);
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();
}

/** From the setup screen: start the Longboard preset, go client-side to ROCKER, open the DATASHEET.
 * The Start Shaping click is retried until the outline URL shows (a click before hydration does
 * nothing); the move to ROCKER is a client-side link click because a `goto` would lose the board. */
async function openLongboardDatasheet(page: Page) {
  await page.goto("/");
  const longboard = page.getByRole("button").filter({ hasText: "Longboard" }).filter({ hasText: "Start Shaping" });
  await expect(async () => {
    await longboard.first().click();
    await page.waitForURL("**/design/outline", { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await goToScreen(page, "ROCKER");
  await page.getByRole("tab", { name: "DATASHEET" }).click();
}

test.describe("a new board", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "iphone", "desktop and android only (11-10's plan)");
    await dismissBannerAndTip(page);
  });

  test("an untouched board follows the tip defaults in App Default Settings, until the shaper touches it (D-19)", async ({
    page,
  }) => {
    await page.goto("/design/rocker");
    // INPUTS' `Nose Tip — …` and `Tail Tip — …` label lines (quick 261019-gqo: the two tip sliders live
    // there now; before that they were the Rocker & Foil grid's two Tip thickness value boxes).
    const inputs = page.locator("[data-rocker-inputs]");
    const noseTip = inputs.getByText(/^Nose Tip — /);
    const tailTip = inputs.getByText(/^Tail Tip — /);
    await expect(noseTip).toHaveText(`Nose Tip — ${formatMark(DEFAULT_FOIL_SPEC.noseTip, "imperial")}`);

    // Nobody has touched this board: a new Nose Tip default shows on it straight away.
    await setNoseTipDefault(page, "3/8");
    await expect(noseTip).toHaveText('Nose Tip — 3/8"');

    // The first edit — one keyboard step of the Tail Tip thickness slider — starts the board.
    const tailBefore = await tailTip.textContent();
    await page.getByRole("slider", { name: "Tail Tip Thickness", exact: true }).press("ArrowRight");
    await expect(tailTip).not.toHaveText(tailBefore ?? "");

    // From now on the board keeps its own tips: a new default does not reach it. 3/4" is neither
    // the board's own 3/8" nor the out-of-the-box 1/2", so typing it is plainly a new choice
    // rather than a return to the default.
    await setNoseTipDefault(page, "3/4");
    await expect(noseTip).toHaveText('Nose Tip — 3/8"');
  });

  test("a preset opens sitting in its blank: the drawing shows the blank and the DATASHEET lists it (D-03)", async ({
    page,
  }) => {
    await page.goto("/");
    const shortboard = page.getByRole("button").filter({ hasText: "Shortboard" }).filter({ hasText: "Start Shaping" });
    await expect(async () => {
      await shortboard.first().click();
      await page.waitForURL("**/design/outline", { timeout: 2_000 });
    }).toPass({ timeout: 20_000 });

    // Client-side, the way this layout's shaper moves (the desktop nav, or the phone menu's ROCKER
    // tile), so the board in progress comes along.
    await goToScreen(page, "ROCKER");

    await expect(page.locator("[data-blank-silhouette]").first()).toBeAttached();

    await page.getByRole("tab", { name: "DATASHEET" }).click();
    await expect(page.getByText(/^BLANK — /)).toBeVisible();
  });

  test("the Longboard's DATASHEET reads its blank's own numbers, and Your Board and Foam Off read the app's own figures (quick 261003-n52)", async ({
    page,
  }) => {
    await openLongboardDatasheet(page);

    // The group label says which stations its rows are; the footnotes say what Foam Off is read
    // under, and the dash note stays away because the 9'4"B's file holds every value (its nose-tip
    // width is stored as 0, with the catalogue's own note that the page prints none).
    await expect(page.getByText(/^BLANK — /)).toHaveText(
      /^BLANK — US BLANKS 9'4"B\s*\(catalog's N0 · N12 · C · T12 · T0\)$/,
    );
    await expect(page.locator("[data-datasheet-foam-off-note]")).toBeVisible();
    await expect(page.locator("[data-datasheet-dash-note]")).toHaveCount(0);

    // The 9'4"B's own five stations, nose tip to tail tip, and the app's own Your Board and Foam Off figures for
    // the 9'0" Longboard cut from it — every cell worked out here, never typed. Until Phase 22 these were page 61
    // of the US Blanks June 2025 catalogue, read by eye on 2026-10-03; the Longboard now opens in the figures from
    // the maker's file (D-05, D-21), so a change that moves them still shows here.
    const longboard = BOARD_PRESETS.find((preset) => preset.id === "longboard")!;
    const fields = presetDesignFields(longboard);
    const blank = fields.blank;
    const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
    const NOSE_TO_TAIL: readonly { label: string; key: FoilStationKey }[] = [
      { label: "N0", key: "noseTip" },
      { label: "N12", key: "nose12" },
      { label: "C", key: "center" },
      { label: "T12", key: "tail12" },
      { label: "T0", key: "tailTip" },
    ];
    const printed = NOSE_TO_TAIL.map(({ label }) => blank.copy.stations.find((s) => s.label === label)!);
    const imperial = (value: number | null) => (value === null ? "—" : formatMarkBare(mm(value), "imperial"));
    const imperialDim = (value: number | null) => (value === null ? "—" : formatDimBare(mm(value), "imperial"));
    // A Foam Off cell reads a value that prints as zero as zero, never "-0" (rocker-datasheet.tsx's foamOffCell).
    const foamOff = (value: Mm) => {
      const text = formatMarkBare(value, "imperial");
      return /^-?0"?$/.test(text) ? formatMarkBare(mm(0), "imperial") : text;
    };

    await expect(page.locator('[data-datasheet-blank-row="rocker"] > div')).toHaveText([
      "Rocker",
      ...printed.map((s) => imperial(s.rockerMm)),
    ]);
    await expect(page.locator('[data-datasheet-blank-row="thickness"] > div')).toHaveText([
      "Thickness",
      ...printed.map((s) => imperial(s.thicknessMm)),
    ]);
    await expect(page.locator('[data-datasheet-blank-row="width"] > div')).toHaveText([
      "Width",
      ...printed.map((s) => imperialDim(s.widthMm)),
    ]);

    await expect(page.locator('[data-datasheet-board-row="rocker"] > div')).toHaveText([
      "Rocker",
      ...NOSE_TO_TAIL.map(({ key }) => formatMarkBare(profile.stationRocker[key], "imperial")),
    ]);
    await expect(page.locator('[data-datasheet-foam-off="bottom"] > div')).toHaveText([
      "Bottom",
      ...NOSE_TO_TAIL.map(({ key }) => foamOff(profile.blank!.foamOffBottom[key])),
    ]);
  });

  test("in Metric the Longboard's BLANK rows read the catalogue's numbers in millimetres and centimetres (quick 261003-n52)", async ({
    page,
  }) => {
    await page.addInitScript(() => window.localStorage.setItem("shaper-units", "metric"));
    await openLongboardDatasheet(page);

    // The expected cells are computed from the preset's own copy of the blank, never typed.
    const generated = JSON.parse(
      readFileSync(join(__dirname, "..", "lib", "blanks", "preset-blanks.generated.json"), "utf8"),
    ) as {
      picks: Record<string, { vendor: string; name: string }>;
      blanks: {
        vendor: string;
        name: string;
        stations: { label: string; rockerMm: number | null; thicknessMm: number | null; widthMm: number | null }[];
      }[];
    };
    const pick = generated.picks.longboard;
    const blank = generated.blanks.find((b) => b.vendor === pick.vendor && b.name === pick.name)!;
    const stationsNoseToTail = ["N0", "N12", "C", "T12", "T0"].map((label) => blank.stations.find((s) => s.label === label)!);

    const rocker = stationsNoseToTail.map((s) => formatMarkBare(mm(s.rockerMm!), "metric"));
    const thickness = stationsNoseToTail.map((s) => formatMarkBare(mm(s.thicknessMm!), "metric"));
    const width = stationsNoseToTail.map((s) => formatDimBare(mm(s.widthMm!), "metric"));

    await expect(page.locator('[data-datasheet-blank-row="rocker"] > div')).toHaveText(["Rocker (mm)", ...rocker]);
    await expect(page.locator('[data-datasheet-blank-row="thickness"] > div')).toHaveText([
      "Thickness (mm)",
      ...thickness,
    ]);
    await expect(page.locator('[data-datasheet-blank-row="width"] > div')).toHaveText(["Width (cm)", ...width]);

    // A unit slip cannot pass: whole millimetres for the marks, centimetres to one decimal for the width.
    for (const cell of [...rocker, ...thickness]) expect(cell).toMatch(/^\d+$/);
    for (const cell of width) expect(cell).toMatch(/^\d+\.\d$/);
  });
});
