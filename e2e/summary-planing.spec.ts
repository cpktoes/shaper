import { expect, test, type Locator, type Page } from "@playwright/test";
import { openRocker, pickFirstFittingBlank } from "./helpers/blank-picker";
import { goToScreen } from "./helpers/screens";
import { dismissChrome, partTexts, partsOn, pdfPageCount, printedPdf, sheetPages } from "./helpers/sheet-pages";
import { finRoundingNote } from "../lib/geometry/fins";
import { formatWholePasses, wholePasses } from "../lib/geometry/measure-display";
import { planingTable, thinningLine } from "../lib/geometry/planing";
import { DEFAULT_FIT_DEFAULTS } from "../lib/fit-defaults-preference";
import { presetDesignFields } from "../lib/blanks/preset-blanks";
import { designSideProfile, LIVE_DESIGN_RULES } from "../lib/geometry/design";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import { THINNING_START_MIN_MM } from "../lib/geometry/tip-taper";
import { parseImperial, parseMetric, type Mm, type UnitsSystem } from "../lib/geometry/units";

/**
 * Browser proof for the order form's PLANING table (Phase 13 item 8, the founder's 2026-09-29 redirect to page 2, beside the rail
 * markings, condensed to make room; reworked into a small Deck/Bottom table by quick 260928-tst: "Let's organize this like the
 * rail dims. Deck and Bottom are headers."; rewritten against the printed pages in quick 261202-v6c, plan 08).
 *
 * Runs signed out on the seed-CSV catalogue, exactly like `summary-blank.spec.ts`: `playwright.config.ts` sets
 * `SHAPER_BLANKS_SOURCE=seed-csv` for its own dev server, so ROCKER's list reads the committed catalogue CSVs and no database is
 * touched.
 *
 * Nothing here is typed. Every expected value in cases A and B is read off ROCKER's own screen before the Summary is reached — the
 * one exception is the no-blank sentence in case A, which is the module's own fixed wording (`lib/geometry/planing.ts`'s
 * `NO_BLANK_LINE`).
 *
 * Page 2 is SVG drawn from the description the PDF is built from, so the table is read by its part names: `planing-header`
 * (Deck, Bottom), `planing-label` (Foam Off, Passes), `planing-cell` (four numbers, in the order deck foam off, bottom foam off,
 * deck passes, bottom passes), `planing-footnote` and `planing-thinning` (each a line of words; a long one is drawn as two lines,
 * split at a space). The fin notes are `fin-note`, the rail marks `rail-bands-*`.
 *
 * Phase 14 (D-12, UI-SPEC §8) added one line under the PLANING footnote with a blank picked — where each tip's thinning starts.
 * Case A proves it absent with no blank, case B reads it in both systems and re-words its two starts with the app's own
 * `thinningLine`, and case C proves the PDF holds the two pages.
 *
 * Retired with the HTML sheet (plan 08's ledger), beside the unit tests that carry them now:
 *
 * - "on paper, both pages print at true size on Letter and A4" (a `page.pdf()` of the HTML sheet, read for its page boxes): no
 *   longer applies. The PDF is built in the app at one size, A4's width by Letter's height; `summary-print-pdf.spec.ts` pins the
 *   MediaBox (595.28 x 792) and `sheet-pdf.test.ts` "is A4's width by Letter's height: 595.28 x 792 points".
 * - "the rail markings never wrap and a quad's fins still clear the shop box, with the widest numbers any board can carry, on a
 *   computer's print and at every phone print width" (a sweep over every candidate string, written into the live DOM and measured
 *   at nine widths): carried, in both systems, by `order-form-page-2.test.ts` — "every label, number and header fits its column on
 *   one line, at its size", "the widest number any rail cell can carry fits its column (the foil's whole thickness range, in
 *   half-millimetre steps)", "with the widest numbers any board can carry every cell fits its column, the box grows to hold them
 *   and the rail markings stay one line", "the longest thinning line any board can print is two lines, broken before "nose",
 *   inside the box", "every number clears its label, and the last row clears the notes and the Shaper Use Only box" and "the
 *   longest row label, beside the widest number the app's own fin boards give it, is never cut even in a third of the panel". A
 *   page has one size now, so a width sweep no longer applies. The browser keeps its own version of the quad below, on the real page.
 * - The BOTTOM CONTOURS fit sweep that lived in this file moved, rewritten, to `summary-bottom-page.spec.ts`; its measurements of
 *   the browser's own print layout are carried by `order-form-bottom-pages.test.ts` "nothing on any bottom page runs past its
 *   sheet, in both systems (P-10, S-08)".
 */

const SYSTEMS: UnitsSystem[] = ["imperial", "metric"];

/** Walk to SUMMARY by the app's own link — a full page load would reset the design in memory. */
async function goToSummary(page: Page) {
  await goToScreen(page, "SUMMARY");
  await expect(page).toHaveURL(/\/design\/summary$/);
}

/**
 * Picks the system before the page loads: the localStorage key, and the cookie the server paints its first page from. Metric needs
 * both: with the key alone, the first server-rendered paint would still be Imperial.
 */
async function selectSystem(page: Page, system: UnitsSystem) {
  if (system === "metric") {
    await page.addInitScript(() => window.localStorage.setItem("shaper-units", "metric"));
    await page.context().addCookies([{ name: "shaper-units", value: "metric", domain: "localhost", path: "/" }]);
  }
}

/** Page 2, the Shaper Reference sheet. */
function referencePage(page: Page): Locator {
  return sheetPages(page).nth(1);
}

/** A run of lines drawn as one note, joined back into its words. */
async function note(sheet: Locator, part: string): Promise<string> {
  return (await partTexts(sheet, part)).join(" ");
}

test.describe("Summary — the PLANING table (Phase 13 item 8, quick 260928-r9h; reworked 260928-tst)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
  });

  for (const system of SYSTEMS) {
    test(`with no blank picked, the PLANING table shows dashes and says to pick a blank (${system})`, async ({ page }) => {
      await selectSystem(page, system);
      await page.goto("/design/summary");
      await expect(sheetPages(page)).toHaveCount(2);
      const reference = referencePage(page);

      await expect(partsOn(reference, "box-planing-caption")).toHaveText("PLANING");
      expect(await partTexts(reference, "planing-header")).toEqual(["Deck", "Bottom"]);
      expect(await partTexts(reference, "planing-label")).toEqual(["Foam Off", "Passes"]);
      expect(await partTexts(reference, "planing-cell")).toEqual(["—", "—", "—", "—"]);
      expect(await note(reference, "planing-footnote")).toBe("Pick a blank on ROCKER for the planing numbers.");
      // Phase 14 (D-12): with no blank there is no thinning start to print, so no line at all.
      await expect(partsOn(reference, "planing-thinning")).toHaveCount(0);
    });

    test(`the Longboard's printed PLANING table reads whole passes plus the rest (${system})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to pin the figures");
      test.slow(); // the Longboard preset starts from the setup screen, which can be slow on a cold dev server
      // Quick 261019-gqo, plan 03 (D-12, the founder's "match it"): the Longboard opens sitting in its blank (US Blanks 9'4"B, since
      // Phase 22 its maker's file, D-26). The four cells and the footnote are worked out here from the live preset through the app's
      // own maths — `designSideProfile` of `presetDesignFields`, worded by `planingTable` at the default Planer Max Depth, the same
      // call the order form makes — never typed, so they follow the preset wherever it moves next.
      const expected = planingTable(
        designSideProfile(presetDesignFields(BOARD_PRESETS.find((preset) => preset.id === "longboard")!), LIVE_DESIGN_RULES),
        DEFAULT_FIT_DEFAULTS.planerMaxDepth,
        system,
      );
      await selectSystem(page, system);
      await page.goto("/");
      const longboard = page.getByRole("button").filter({ hasText: "Longboard" }).filter({ hasText: "Start Shaping" });
      // A press that lands before React owns the button does nothing, so wait for the button to be React's first.
      await longboard.first().evaluate(async (el) => {
        for (let i = 0; i < 400 && !Object.keys(el).some((k) => k.startsWith("__reactFiber")); i++) {
          await new Promise((r) => setTimeout(r, 50));
        }
      });
      await expect(async () => {
        await longboard.first().click();
        await page.waitForURL("**/design/outline", { timeout: 5_000 });
      }).toPass({ timeout: 60_000 });
      await goToSummary(page);

      const reference = referencePage(page);
      await expect(partsOn(reference, "planing-cell")).toHaveCount(4);
      expect(await partTexts(reference, "planing-cell")).toEqual(expected.rows.flatMap((row) => [row.deck, row.bottom]));
      expect(await note(reference, "planing-footnote")).toBe(
        system === "imperial" ? 'At the center, at 1/8" a pass — your Planer Max Depth.' : "At the center, at 3 mm a pass — your Planer Max Depth.",
      );
      expect(await note(reference, "planing-footnote")).toBe(expected.footnote);
    });

    test(`with a blank picked, the PLANING table prints ROCKER's own foam off and the passes as whole passes plus the rest, the deck's worked the same way (${system})`, async ({
      page,
    }) => {
      await selectSystem(page, system);
      await openRocker(page);
      await pickFirstFittingBlank(page);

      const skinRaw = (await page.getByText(/^Deck Skin — /).textContent()) ?? "";
      const skin = skinRaw.replace(/^Deck Skin — /, "");

      // Quick 261019-gqo: the station readouts left the sidebar, so the center's foam off the bottom is read off the DATASHEET's
      // FOAM OFF Bottom row (its Center cell, the 4th `div`: label, nose tip, nose 12", center) — the same side-profile number —
      // and the bottom's passes are worked out from the printed numbers, exactly as the deck's are below.
      const depthRaw = (await page.getByText(/ a pass — your Planer Max Depth\.$/).textContent()) ?? "";
      await page.getByRole("tab", { name: "DATASHEET" }).click();
      const centerCell = ((await page.locator('[data-datasheet-foam-off="bottom"] > div').nth(3).textContent()) ?? "").trim();
      const offBottom = system === "metric" ? `${centerCell} mm` : centerCell;

      const depthMatch = depthRaw.match(/^At (.+) a pass — your Planer Max Depth\.$/);
      expect(depthMatch, `ROCKER's depth line did not match the expected shape: "${depthRaw}"`).not.toBeNull();
      const depth = depthMatch![1];

      if (system === "imperial") {
        expect(offBottom.endsWith('"'), `Off Bottom @ Center "${offBottom}" is not an Imperial mark`).toBe(true);
      } else {
        expect(offBottom, `Off Bottom @ Center "${offBottom}" is not a Metric mark`).toMatch(/ mm$/);
      }

      // Both pass counts are worked the same way — whole passes plus what is left (D-04, D-12), through the app's own
      // `wholePasses` / `formatWholePasses` — parsing ROCKER's own printed Deck Skin, Off Bottom and depth strings, never a typed
      // number (CLAUDE.md Rule 1).
      const parse = (s: string): Mm | null => (system === "imperial" ? parseImperial(s) : parseMetric(s, "mm"));
      const offBottomParsed = parse(offBottom);
      expect(offBottomParsed, `could not parse Off Bottom @ Center "${offBottom}"`).not.toBeNull();
      const depthParsed = parse(depth);
      expect(depthParsed, `could not parse the depth "${depth}"`).not.toBeNull();
      const bottomPasses = formatWholePasses(wholePasses(offBottomParsed!, depthParsed!, system), system);
      let deckPasses: string;
      if (skin === "none") {
        deckPasses = "0";
      } else {
        const skinParsed = parse(skin);
        expect(skinParsed, `could not parse Deck Skin "${skin}"`).not.toBeNull();
        deckPasses = formatWholePasses(wholePasses(skinParsed!, depthParsed!, system), system);
      }

      await goToSummary(page);
      const reference = referencePage(page);

      expect(await partTexts(reference, "planing-header")).toEqual(["Deck", "Bottom"]);
      expect(await partTexts(reference, "planing-label")).toEqual(["Foam Off", "Passes"]);
      expect(await partTexts(reference, "planing-cell")).toEqual([skin, offBottom, deckPasses, bottomPasses]);
      expect(await note(reference, "planing-footnote")).toBe(`At the center, at ${depth} a pass — your Planer Max Depth.`);

      // Phase 14 (D-12, UI-SPEC §8): one more line under the footnote, where each tip's thinning starts.
      const thinningText = await note(reference, "planing-thinning");
      expect(thinningText.startsWith("Thinning starts from the tip: nose "), `"${thinningText}"`).toBe(true);
      expect(thinningText, `"${thinningText}"`).toContain(", tail ");
      expect(thinningText.endsWith("."), `"${thinningText}" does not end with a full stop`).toBe(true);

      const parts = thinningText.match(/^Thinning starts from the tip: nose (.+), tail (.+)\.$/);
      expect(parts, `"${thinningText}" is not the thinning line's shape`).not.toBeNull();
      const [, noseText, tailText] = parts!;
      if (system === "metric") {
        // Running text carries its unit once, at the end (CLAUDE.md Rule 2).
        expect(thinningText.split(" cm").length - 1, `"${thinningText}": " cm" should appear exactly once`).toBe(1);
        expect(thinningText.endsWith(" cm."), `"${thinningText}" does not end " cm."`).toBe(true);
      } else {
        expect(noseText.endsWith('"'), `nose "${noseText}" is not an Imperial distance`).toBe(true);
        expect(tailText.endsWith('"'), `tail "${tailText}" is not an Imperial distance`).toBe(true);
      }

      // Read the two printed starts back and re-word them with the app's own `thinningLine`: the page must print exactly what the
      // words module says for those starts — nothing re-typed here.
      const readStart = (s: string): Mm | null => (system === "imperial" ? parseImperial(s) : parseMetric(s, "cm"));
      const nose = readStart(noseText);
      const tail = readStart(tailText);
      expect(nose, `could not read the nose start "${noseText}"`).not.toBeNull();
      expect(tail, `could not read the tail start "${tailText}"`).not.toBeNull();
      expect(thinningText).toBe(thinningLine(nose!, tail!, system));
      for (const start of [nose!, tail!]) {
        expect(start, "a thinning start shorter than the slider's own shortest").toBeGreaterThanOrEqual(THINNING_START_MIN_MM - 1);
      }
    });

    test(`in the PDF, with a blank picked, the PLANING table is on the back of two pages (${system})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "the computer's print frame is the one whose bytes are read");
      await selectSystem(page, system);
      await openRocker(page);
      await pickFirstFittingBlank(page);
      await goToSummary(page);

      const reference = referencePage(page);
      await expect(partsOn(reference, "planing-cell")).toHaveCount(4);
      expect(await partTexts(reference, "planing-cell")).not.toContain("—");
      // The thinning line is on the page, so the PDF built from it prints it (Phase 14, D-12).
      await expect(partsOn(reference, "planing-thinning").first()).toBeVisible();
      // The PDF is the pages shown: the form and the back.
      expect(pdfPageCount(await printedPdf(page))).toBe(2);
    });

    test(`the rail markings never wrap, and a quad's fins still clear the shop box (${system})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "measures the drawn page; one engine is enough");

      await selectSystem(page, system);
      await openRocker(page);
      await pickFirstFittingBlank(page);
      // A quad fills the Fin Placement box the most.
      await goToScreen(page, "FINS");
      await page.getByRole("button", { name: "Quad", exact: true }).first().click();
      await goToSummary(page);
      const reference = referencePage(page);
      await expect(partsOn(reference, "fin-note").first()).toBeVisible();

      // No rail mark, label, header or planing number is cut for room (a cut word ends in an ellipsis).
      for (const part of ["rail-bands-header", "rail-bands-group", "rail-bands-label", "rail-bands-cell", "planing-header", "planing-label", "planing-cell", "fin-label", "fin-value"]) {
        const texts = await partTexts(reference, part);
        expect(texts.length, `${part}: some of it is drawn`).toBeGreaterThan(0);
        expect(texts.filter((text) => text.includes("…")), `${part}: cut with an ellipsis`).toEqual([]);
      }
      // A quad has four fins' worth of rows: its Fin Placement notes and rows stay inside their box and clear of Shaper Use Only.
      const fit = await reference.evaluate((svg) => {
        const rect = (part: string) => svg.querySelector(`[data-sheet-part="${part}"]`)!.getBoundingClientRect();
        const finBox = rect("box-fin-placement");
        const shaperBox = rect("box-shaper-use");
        let lowestFinText = -Infinity;
        let outsideBox = 0;
        for (const part of ["fin-label", "fin-value", "fin-note"]) {
          for (const el of svg.querySelectorAll(`[data-sheet-part="${part}"]`)) {
            const r = el.getBoundingClientRect();
            lowestFinText = Math.max(lowestFinText, r.bottom);
            if (r.left < finBox.left - 0.5 || r.right > finBox.right + 0.5 || r.top < finBox.top - 0.5 || r.bottom > finBox.bottom + 0.5) outsideBox += 1;
          }
        }
        const planing = rect("box-planing");
        const railBands = rect("box-rail-bands");
        return {
          outsideBox,
          clearOfShopBox: shaperBox.top - lowestFinText,
          finBoxClearOfShopBox: shaperBox.top - finBox.bottom,
          headersLevel: Math.abs(planing.top - railBands.top),
        };
      });
      expect(fit.outsideBox, "a fin word outside its own box").toBe(0);
      expect(fit.clearOfShopBox, "the fin words run into the Shaper Use Only box").toBeGreaterThanOrEqual(0);
      expect(fit.finBoxClearOfShopBox, "the Fin Placement box runs into the Shaper Use Only box").toBeGreaterThanOrEqual(-0.5);
      expect(fit.headersLevel, "the PLANING and Rail Bands boxes start level").toBeLessThanOrEqual(0.5);
    });

    test(`the fin notes' last line is worded per system, under fin-note (${system})`, async ({ page }) => {
      // Quick 260928-vpi: computeFinPlacement no longer carries the rounding line, so the display layer appends
      // finRoundingNote(system) — proved here on the real page, on every project (the wording does not depend on a phone).
      await selectSystem(page, system);
      await page.goto("/design/summary");
      await expect(sheetPages(page)).toHaveCount(2);

      const notes = await partTexts(referencePage(page), "fin-note");
      expect(notes.length, `${system}: the fin notes have no lines`).toBeGreaterThan(0);
      const words = notes.join(" ");
      // The notes are wrapped to the panel, so the last note is read as the end of the run of lines: it ends the notes, whole.
      expect(words.endsWith(finRoundingNote(system)), `${system}: the fin notes' last line`).toBe(true);
      expect(words.split("All measurements round").length - 1, `${system}: exactly one note starts with "All measurements round"`).toBe(1);
    });
  }
});
