import { expect, test, type Locator, type Page } from "@playwright/test";
import { dismissChrome, instructionsPreference, partTexts, partsOn, sheetPages } from "./helpers/sheet-pages";

/**
 * The Rail Band Instructions page's line key (quick 260910-jfp, PRNT-05; rewritten against the printed pages in quick
 * 261202-v6c, plan 08).
 *
 * With "Include Rail Band Instructions in Print" ticked, SUMMARY's last page draws the rail plan and side figure with only the
 * lines the shaper left ticked, and a key naming exactly those lines, in the legend's own order, beside the drawing. The nine
 * ticks under the print buttons are the RAILS tab's own set, so ticking one here changes the page above it at once.
 *
 * The page is SVG drawn from the description the PDF is built from, so the key is read by its part names:
 * `rail-figure-key-name` (a line's name) and `rail-figure-key-swatch` (its colour dot); the figure's card is
 * `rail-figure-card` and its plan picture `rail-figure-plan-image`.
 *
 * Retired with the HTML sheet (plan 08's ledger): the sweep that toggled the key on and off at seven print widths between 560
 * and 900 dots and measured the card's height, the drawing's width and every sheet's overflow in print media. What it proved
 * is carried by `drawings/rail-plan-side.test.ts` ("stands in the blank paper beside the drawing, clear of it and inside the
 * card", "the drawing is as tall as the card's inside ...", "every item stands inside the card, at the page's size and at a
 * smaller one, in both systems") and `order-form-rail-instructions.test.ts` ("nothing on the page runs past the sheet or onto the
 * page mark", "the two drawings and the gap between them fill the column"); the page has one size now, so a width sweep no
 * longer applies. The browser still proves the heart of it on the real page below: ticking every line off and on moves neither
 * the card nor the drawing by half a dot.
 */

/** `RAIL_REFERENCE_LEGEND`'s own nine labels, in its own order (`rail-plan-side-figure.tsx`) — copied rather than imported, since
 * this file drives the browser through the rendered page rather than through the module graph. */
const RAIL_LINE_KEY_LABELS = [
  "Deck Mark 1",
  "Deck Band 1",
  "Deck Mark 3",
  "Deck Band 2",
  "Deck Mark 3 Center (full board)",
  "Rail Mark 1",
  "Rail Band 1",
  "Rail Tuck 1",
  "Tuck blend to hard tail",
];

/** Half a screen dot. */
const TOLERANCE_PX = 0.5;

/** The nine ticks under the print buttons, in their own block. */
function tickBlock(page: Page): Locator {
  return page.getByText("Lines on the instructions sheet:", { exact: true }).locator("xpath=..");
}

/** One line's tick by its own label. The whole label must match: "Deck Mark 3" is the start of "Deck Mark 3 Center (full board)". */
function lineTickCheckbox(page: Page, label: string): Locator {
  const wholeLabel = new RegExp("^\\s*" + label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*$");
  return tickBlock(page).locator("label", { hasText: wholeLabel }).locator('[data-slot="checkbox"]');
}

/** Sets every one of the nine ticks to `ticked`. Only clicks a box that disagrees, so a second call is a no-op. */
async function setAllLineTicks(page: Page, ticked: boolean) {
  for (const label of RAIL_LINE_KEY_LABELS) {
    const checkbox = lineTickCheckbox(page, label);
    if (((await checkbox.getAttribute("aria-checked")) === "true") !== ticked) await checkbox.click();
  }
}

/** The Rail Band Instructions page: the third, when the instructions are ticked on a flat board. */
function instructionsPage(page: Page): Locator {
  return sheetPages(page).nth(2);
}

/** The key's names as drawn, in drawing order. */
function keyNames(page: Page): Promise<string[]> {
  return partTexts(instructionsPage(page), "rail-figure-key-name");
}

async function openInstructions(page: Page) {
  await dismissChrome(page);
  await instructionsPreference(page, true);
  await page.goto("/design/summary");
  await expect(sheetPages(page)).toHaveCount(3);
  await expect(instructionsPage(page)).toHaveAttribute("aria-label", /Rail Band Reference/);
}

test.describe("Summary order form — rail plan/side line key (260910-jfp)", () => {
  test("the key costs no height, and the drawing does not shrink, with every line ticked or none", async ({ page }) => {
    test.setTimeout(90_000);
    await openInstructions(page);
    const sheet = instructionsPage(page);
    // The DOM's own rectangles, not Playwright's `boundingBox()`, which is stale for SVG parts in WebKit.
    const rect = (part: string) =>
      partsOn(sheet, part).evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height };
      });
    const measure = async () => {
      const card = await rect("rail-figure-card");
      const plan = await rect("rail-figure-plan-image");
      expect(card.width, "the figure's card is drawn").toBeGreaterThan(50);
      expect(plan.width, "the plan picture is drawn").toBeGreaterThan(20);
      return { cardHeight: card.height, cardWidth: card.width, planWidth: plan.width, planHeight: plan.height };
    };

    await setAllLineTicks(page, true);
    await expect.poll(async () => (await keyNames(page)).length, { message: "the key is drawn with every line ticked" }).toBe(RAIL_LINE_KEY_LABELS.length);
    const keyOn = await measure();
    await setAllLineTicks(page, false);
    await expect.poll(() => keyNames(page), { message: "no key at all with every line unticked" }).toEqual([]);
    await expect(partsOn(sheet, "rail-figure-key-swatch")).toHaveCount(0);
    const keyOff = await measure();

    expect(Math.abs(keyOn.cardHeight - keyOff.cardHeight), "the card's height moved with the key").toBeLessThanOrEqual(TOLERANCE_PX);
    expect(Math.abs(keyOn.cardWidth - keyOff.cardWidth), "the card's width moved with the key").toBeLessThanOrEqual(TOLERANCE_PX);
    expect(Math.abs(keyOn.planWidth - keyOff.planWidth), "the drawing's width moved with the key").toBeLessThanOrEqual(TOLERANCE_PX);
    expect(Math.abs(keyOn.planHeight - keyOff.planHeight), "the drawing's height moved with the key").toBeLessThanOrEqual(TOLERANCE_PX);

    // Leave every line ticked, the default a fresh session shows.
    await setAllLineTicks(page, true);
  });

  test("the key lists exactly the lines the shaper left ticked, in the legend's own order", async ({ page }) => {
    test.setTimeout(90_000);
    await openInstructions(page);

    await setAllLineTicks(page, true);
    await expect.poll(() => keyNames(page)).toEqual(RAIL_LINE_KEY_LABELS);
    // One swatch to a name.
    await expect(partsOn(instructionsPage(page), "rail-figure-key-swatch")).toHaveCount(RAIL_LINE_KEY_LABELS.length);

    await lineTickCheckbox(page, "Deck Mark 3").click();
    await lineTickCheckbox(page, "Rail Mark 1").click();
    await expect.poll(() => keyNames(page)).toEqual(RAIL_LINE_KEY_LABELS.filter((l) => l !== "Deck Mark 3" && l !== "Rail Mark 1"));

    // Ticked again in the other order, the key keeps the legend's order, not the order of ticking.
    await lineTickCheckbox(page, "Rail Mark 1").click();
    await lineTickCheckbox(page, "Deck Mark 3").click();
    await expect.poll(() => keyNames(page)).toEqual(RAIL_LINE_KEY_LABELS);

    await setAllLineTicks(page, false);
    await expect.poll(() => keyNames(page)).toEqual([]);
    // The page itself stays: its heading and the example rail still print.
    await expect(partsOn(instructionsPage(page), "instructions-heading")).toHaveCount(1);

    await setAllLineTicks(page, true);
  });
});
