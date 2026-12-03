import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  blankPicker,
  blankRockerLine,
  cardButton,
  customRockerDialog,
  firstFittingCard,
  openBlankPicker,
  openCustomizeRocker,
  openRocker,
  pickedCard,
} from "./helpers/blank-picker";
import { goToScreen } from "./helpers/screens";
import { dismissChrome, partsOn, sheetPages } from "./helpers/sheet-pages";

/**
 * The Summary order form's Blank field (quick 260926-wkh; rewritten against the printed pages in quick 261202-v6c, plan 08).
 * Page 2 of the order form, the Shaper Reference sheet, ends with a shaded Shaper Use Only box — the shop's own record of the
 * job. Its Blank field has two states:
 *
 * - The board has no blank (a fresh board, or one whose blank was removed on ROCKER): an empty ruled line the shop writes the
 *   blank on by hand.
 * - The board was designed on a blank picked on ROCKER: that blank prints there, read-only, as vendor, name and rocker —
 *   `Natural`, or the note as ordered (quick 261016-mkb, D-02), read here off ROCKER's own BLANK button so the two are proved
 *   to agree — then where the board's centre sits on the blank, in ROCKER's own words (quick 260927-0fq): `— centered` at the
 *   starting spot, or `— center 1/16" toward nose` and the like once the board has been slid.
 *
 * SUMMARY draws page 2 as SVG from the description the PDF is built from, so the field is read by its part names:
 * `shaper-blank-label` (BLANK:), `shaper-blank-rule` (the ruled line) and `shaper-blank` (the words standing on it, absent with
 * no blank). A field cut short would end in `…`; the on-screen proof here is that the words equal the full composed line and
 * stand no wider than the line they sit on.
 *
 * Retired with the HTML sheet (plan 08's ledger): the two measurements that fed every one of the catalogue's 200-odd blank names
 * and the widest placement note, and the founder's three-change custom note, through the browser's own text measuring on screen
 * and in print media. Their promises are carried, in both systems, by `order-form-page-2.test.ts` ("every blank in the catalogue
 * prints whole in the Blank field with the widest placement note any board can carry", which includes the custom note), measured
 * with the very font metrics the page is drawn with. A test of the print media no longer applies: SUMMARY has one drawing, the
 * one that prints.
 *
 * Like `rocker-blanks.spec.ts`, this runs signed out with no database: `playwright.config.ts` sets `SHAPER_BLANKS_SOURCE=seed-csv`
 * for its own dev server, so ROCKER's list reads the committed catalogue CSVs. No blank name is ever typed here — the expected
 * name is read off ROCKER's card before it's picked.
 *
 * The Summary's design lives in memory and resets on a full page load, so the picked blank has to reach the Summary by the app's
 * own SUMMARY link, never a fresh `page.goto`.
 */

/** The slider sitting under a label — ROCKER's Placement slider shares a parent with its `Placement — ...` caption. */
function sliderUnder(page: Page, label: RegExp): Locator {
  return page.getByText(label).locator("xpath=..").getByRole("slider");
}

/** Pick the first blank under FITS THIS BOARD in the PICK A BLANK popup and return its maker. */
async function pickFirstFittingBlank(page: Page): Promise<string> {
  await openBlankPicker(page);
  const card = firstFittingCard(page);
  const vendor = (await card.getAttribute("data-vendor")) ?? "";
  expect(vendor.length).toBeGreaterThan(0);
  await cardButton(card).click();
  await expect(blankPicker(page)).toBeHidden();
  await expect(pickedCard(page)).toBeVisible();
  return vendor;
}

/**
 * The blank as ROCKER names it right now — `vendor name rocker` — read off the BLANK button's name and rocker lines (quick
 * 261016-mkb, D-02), so the order form is proved to agree with ROCKER.
 */
async function rockerBlankName(page: Page, vendor: string): Promise<string> {
  const name = (await pickedCard(page).locator("[data-blank-name]").innerText()).trim();
  const rocker = (await blankRockerLine(page).innerText()).trim();
  expect(name.length).toBeGreaterThan(0);
  expect(rocker.length).toBeGreaterThan(0);
  return `${vendor} ${name} ${rocker}`;
}

/** Walk to SUMMARY by the app's own link — a full page load would reset the design in memory. */
async function goToSummary(page: Page) {
  await goToScreen(page, "SUMMARY");
  await expect(page).toHaveURL(/\/design\/summary$/);
}

/** Page 2, the Shaper Reference sheet. */
function referencePage(page: Page): Locator {
  return sheetPages(page).nth(1);
}

/** What the Blank field prints: the words standing on its ruled line (none when the board has no blank). */
function blankFieldValue(page: Page): Locator {
  return partsOn(referencePage(page), "shaper-blank");
}

test.describe("Summary — the Shaper Use Only box's Blank field", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
  });

  test("with no blank picked, the Blank field is a ruled line for the shop to write in", async ({ page }) => {
    await page.goto("/design/summary");
    await expect(sheetPages(page)).toHaveCount(2);
    const reference = referencePage(page);
    // The caption and the ruled line are there; nothing stands on the line.
    await expect(partsOn(reference, "shaper-blank-label")).toHaveText("BLANK:");
    await expect(partsOn(reference, "shaper-blank-rule")).toHaveCount(1);
    await expect(blankFieldValue(page)).toHaveCount(0);
  });

  test("a blank picked on ROCKER prints on the order form as vendor, name, Natural, then — centered", async ({ page }) => {
    await openRocker(page);
    const vendor = await pickFirstFittingBlank(page);
    await expect(blankRockerLine(page)).toHaveText("Natural");
    const expected = await rockerBlankName(page, vendor);
    // A freshly picked blank puts the board's centre at the blank's centre, and ROCKER says so.
    await expect(page.getByText("Placement — centered", { exact: true })).toBeVisible();

    await goToSummary(page);
    await expect(blankFieldValue(page)).toHaveText(`${expected} — centered`);
    await expect(partsOn(referencePage(page), "shaper-blank-rule")).toHaveCount(1);
  });

  test("a blank with a custom rocker prints its note where Natural would be, as ROCKER names it (D-02)", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the Customize Rocker popup's own phone layouts are proved in rocker-custom.spec.ts");
    await openRocker(page);
    const vendor = await pickFirstFittingBlank(page);
    const dialog = await openCustomizeRocker(page);
    const thumb = dialog.getByRole("slider", { exact: true, name: "Nose rocker change" });
    await thumb.focus();
    for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
    await expect(thumb).toHaveAttribute("aria-valuetext", '+1/2"');
    await dialog.getByRole("button", { name: "Use and save as a new blank" }).click();
    await expect(customRockerDialog(page)).toBeHidden();
    await expect(blankRockerLine(page)).toHaveText('+1/2"N');
    const expected = await rockerBlankName(page, vendor);
    expect(expected.endsWith(' +1/2"N')).toBe(true);

    await goToSummary(page);
    await expect(blankFieldValue(page)).toHaveText(`${expected} — centered`);
    await expectBlankPrintsWhole(page, `${expected} — centered`);
  });

  for (const system of ["imperial", "metric"] as const) {
    test(`after sliding the board along its blank on ROCKER, the Blank line says where its centre sits, in ROCKER's own words (${system})`, async ({
      page,
    }) => {
      if (system === "metric") {
        await page.addInitScript(() => window.localStorage.setItem("shaper-units", "metric"));
      }
      await openRocker(page);
      const expected = await rockerBlankName(page, await pickFirstFittingBlank(page));

      // One step toward the nose — the slider's left end is the nose. No placement is typed here:
      // the words are read off ROCKER's own label and must reach the Summary unchanged.
      const placement = sliderUnder(page, /^Placement — /);
      await placement.focus();
      await placement.press("ArrowLeft");
      const label = page.getByText(/^Placement — .+ toward nose$/);
      await expect(label).toBeVisible();
      const words = ((await label.textContent()) ?? "").replace(/^Placement — /, "");
      if (system === "imperial") {
        expect(words).toContain('"');
      } else {
        // A changed units key must never quietly turn this into a second Imperial run.
        expect(words).toMatch(/ mm /);
        expect(words).not.toContain('"');
      }

      await goToSummary(page);
      await expect(blankFieldValue(page)).toHaveText(`${expected} — center ${words}`);
    });

    test(`slid as far toward the nose as ROCKER allows, the blank still prints whole on its ruled line (${system})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "measures the drawn page; one engine is enough");
      if (system === "metric") {
        await page.addInitScript(() => window.localStorage.setItem("shaper-units", "metric"));
      }
      await openRocker(page);
      const expected = await rockerBlankName(page, await pickFirstFittingBlank(page));

      // The slider's own left end: the widest placement note the board can carry on this blank.
      const placement = sliderUnder(page, /^Placement — /);
      await placement.focus();
      await placement.press("Home");
      const label = page.getByText(/^Placement — .+ toward nose$/);
      await expect(label).toBeVisible();
      const words = ((await label.textContent()) ?? "").replace(/^Placement — /, "");

      await goToSummary(page);
      const line = `${expected} — center ${words}`;
      await expect(blankFieldValue(page)).toHaveText(line);
      await expectBlankPrintsWhole(page, line);
    });
  }
});

/**
 * The Blank line is whole: its words are the full composed line (a line cut for room would end in an ellipsis), the measured
 * width the page gave it fits the ruled line it stands on, and the browser's own drawing of those letters ends before that
 * line does. The check can fail: a line of many names run together is drawn past the rule's end.
 */
async function expectBlankPrintsWhole(page: Page, line: string) {
  const reference = referencePage(page);
  const value = blankFieldValue(page);
  await expect(value).toHaveCount(1);
  expect(await value.textContent()).not.toContain("…");
  expect(((await value.textContent()) ?? "").replace(/\s+/g, " ").trim()).toBe(line);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const fit = await reference.evaluate((svg) => {
    const text = svg.querySelector('text[data-sheet-part="shaper-blank"]') as SVGTextElement | null;
    const rule = svg.querySelector('line[data-sheet-part="shaper-blank-rule"]') as SVGLineElement | null;
    if (!text || !rule) throw new Error("the Blank field's text or rule is missing");
    const textRect = text.getBoundingClientRect();
    const ruleRect = rule.getBoundingClientRect();
    const ruleMm = Math.abs(rule.x2.baseVal.value - rule.x1.baseVal.value);
    // The same drawn text, repeated, runs past the rule: proof the check below can fail.
    const original = text.textContent;
    text.textContent = `${original} ${original} ${original}`;
    const longRight = text.getBoundingClientRect().right;
    text.textContent = original;
    return {
      textMm: Number(text.getAttribute("data-sheet-width-mm")),
      ruleMm,
      textRight: textRect.right,
      ruleRight: ruleRect.right,
      longRight,
    };
  });
  expect(fit.textMm, "the measured width of the line fits its rule").toBeLessThanOrEqual(fit.ruleMm);
  expect(fit.textRight, "the browser draws the line inside its rule").toBeLessThanOrEqual(fit.ruleRight + 0.5);
  expect(fit.longRight, "the check can fail: three of them overrun the rule").toBeGreaterThan(fit.ruleRight);
}
