import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";
import { NATURAL_ROCKER_OPTION_NAME } from "../../lib/geometry/blank-rockers";

/**
 * The one way every browser test reaches ROCKER's blank and picks one (quick 261015-ve9). Since
 * sketch 015 B the BLANK section is a single button that opens the PICK A BLANK popup, where every
 * blank long enough for the board is a drawn card, FITS THIS BOARD first. No spec types a catalogue
 * name or count: they pick "the first card under FITS THIS BOARD" and read its name off the page.
 */

/** The BLANK section's one button — the board's own blank, or Pick a Blank. */
export function blankButton(page: Page): Locator {
  // Only the one that can be seen. The ready button streams in inside React's hidden chunk and is swapped
  // in a tick later, so for that tick the page holds two — the fallback and the hidden ready one — and a
  // bare locator trips strict mode (the full suite saw it once, 2026-11-14; fast task 213).
  return page.locator("[data-blank-button]").filter({ visible: true });
}

/** The BLANK button while a blank is picked — it carries the blank's name and Change Blank. */
export function pickedCard(page: Page): Locator {
  return page.locator("[data-picked-blank]").filter({ visible: true });
}

/** The PICK A BLANK popup. */
export function blankPicker(page: Page): Locator {
  return page.getByRole("dialog", { name: "Pick a Blank" });
}

/** The cards in the popup, in one group or both. */
export function blankCards(dialog: Locator, group?: "starred" | "fits" | "wontFit"): Locator {
  return dialog.locator(group ? `li[data-blank-card][data-group="${group}"]` : "li[data-blank-card]");
}

/** Waits until React owns the BLANK button with the catalogue judged — a tap before then reaches nothing. */
export async function waitForBlankButton(page: Page): Promise<void> {
  await expect(blankButton(page)).toBeVisible({ timeout: 30_000 });
  // The button streams in server-rendered, inside its own Suspense boundary, and becomes live only
  // once React hydrates that boundary (WebKit showed it: a tap too early is lost), so wait until
  // React owns the ready button.
  await page.waitForFunction(
    () => {
      const el = document.querySelector("[data-blank-button][data-catalog-ready]");
      return !!el && Object.keys(el).some((key) => key.startsWith("__reactFiber"));
    },
    undefined,
    { timeout: 30_000 },
  );
}

/** Opens ROCKER and waits for its BLANK button to be live. */
export async function openRocker(page: Page): Promise<void> {
  await page.goto("/design/rocker");
  await waitForBlankButton(page);
}

/** Taps the BLANK button and waits for the popup and its first card. Returns the popup. */
export async function openBlankPicker(page: Page): Promise<Locator> {
  const dialog = blankPicker(page);
  // A popup still animating shut is not open; wait for it to go before tapping again.
  await expect(page.locator("[data-blank-picker][data-closed]")).toHaveCount(0);
  await expect(async () => {
    if (!(await dialog.isVisible())) await blankButton(page).click();
    await expect(dialog).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await expect(blankCards(dialog).first()).toBeVisible({ timeout: 10_000 });
  return dialog;
}

/** The first card under FITS THIS BOARD, in the open popup. */
export function firstFittingCard(page: Page): Locator {
  return blankCards(blankPicker(page), "fits").first();
}

/** A card's pick button — the transparent button laid over the whole card, named `Use {vendor} {name}
 * {rocker}…` (`Natural`, or a saved blank's note). */
export function cardButton(card: Locator): Locator {
  return card.getByRole("button", { name: /^Use / });
}

/** Opens the popup, picks the first fitting blank and returns its name as the page shows it. */
export async function pickFirstFittingBlank(page: Page): Promise<string> {
  await openBlankPicker(page);
  const card = firstFittingCard(page);
  const name = (await card.locator("[data-blank-name]").innerText()).trim();
  expect(name.length).toBeGreaterThan(0);
  await cardButton(card).click();
  await expect(blankPicker(page)).toBeHidden();
  await expect(pickedCard(page)).toContainText(name);
  return name;
}

/** Opens the popup, searches `{vendor} {name}` and picks the maker's natural blank — its button reads
 * `Use {vendor} {name} Natural` (quick 261016-mkb, D-02). */
export async function pickBlankNamed(page: Page, vendor: string, name: string): Promise<void> {
  const dialog = await openBlankPicker(page);
  await dialog.getByRole("searchbox", { name: "Search blanks" }).fill(`${vendor} ${name}`);
  // The label is `Use {vendor} {name} Natural`, plus `, doesn't fit: …` on a greyed card — so match
  // it exactly or up to that comma, never a longer name that merely starts the same, and never a
  // saved twin (`Use {vendor} {name} +1/2"N`). JSON.stringify gives a quoted CSS string with any inch
  // mark in the name escaped.
  const label = `Use ${vendor} ${name} Natural`;
  const button = dialog.locator(
    `li[data-blank-card] button[aria-label=${JSON.stringify(label)}], ` +
      `li[data-blank-card] button[aria-label^=${JSON.stringify(`${label},`)}]`,
  );
  await expect(button).toHaveCount(1);
  await button.click();
  await expect(dialog).toBeHidden();
}

/** Closes the popup with Escape and waits for it to go. */
export async function closeBlankPicker(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(blankPicker(page)).toBeHidden();
}

/** A card's star (quick 261015-ve9, D-06) — named `Star …` or `Unstar …`, so found by its marker. */
export function starButton(card: Locator): Locator {
  return card.locator("[data-star]");
}

/** A visible button in the popup by its accessible name (a switch, a range chip, Starred only). */
export function chip(dialog: Locator, name: string | RegExp): Locator {
  return dialog.getByRole("button", { name });
}

/** A maker chip in the popup's filter bar — the same setting as Settings → Blank Makers (D-12). */
export function makerChip(dialog: Locator, vendor: string): Locator {
  return dialog.locator(`[data-maker-chip=${JSON.stringify(vendor)}]`);
}

/**
 * A `data-*` number off every card in the popup, in the order they are drawn (one group, or all).
 * An empty attribute (a blank whose catalogue prints no volume) reads as null.
 */
export async function cardNumbers(
  dialog: Locator,
  attr: string,
  group?: "starred" | "fits" | "wontFit",
): Promise<(number | null)[]> {
  return blankCards(dialog, group).evaluateAll(
    (els, name) =>
      els.map((el) => {
        const raw = el.getAttribute(name);
        return raw === null || raw === "" ? null : Number(raw);
      }),
    attr,
  );
}

/** ROCKER's Customize Rocker button, right under the BLANK button (quick 261016-mkb, D-04). */
export function customizeRockerButton(page: Page): Locator {
  return page.locator("[data-customize-rocker]");
}

/** The CUSTOMIZE ROCKER popup, under either of its titles. */
export function customRockerDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: /^(Customize|Edit Custom) Rocker$/i });
}

/** Taps Customize Rocker (or Edit Custom Rocker) and waits for its popup. Returns the popup. */
export async function openCustomizeRocker(page: Page): Promise<Locator> {
  const dialog = customRockerDialog(page);
  // A popup still animating shut is not open; wait for it to go before tapping again.
  await expect(page.locator("[data-customize-rocker-dialog][data-closed]")).toHaveCount(0);
  await expect(async () => {
    if (!(await dialog.isVisible())) await customizeRockerButton(page).click();
    await expect(dialog).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  return dialog;
}

/** ROCKER's Center Thickness slider (the one INPUTS holds; there is no typed box any more, quick 261018-ejc). */
export function centerThicknessSlider(page: Page): Locator {
  return page.locator("[data-rocker-inputs]").getByRole("slider", { name: "Center Thickness", exact: true });
}

/**
 * Nudges Center Thickness with the keyboard once React owns the slider, then expects INPUTS to read
 * `Center Thickness — {expected}`. One ArrowRight press is one 1/16" step in Imperial (ArrowLeft for a
 * negative count), so the board's default 2 1/2" reads 2 3/4" after four presses.
 */
export async function nudgeCenterThickness(page: Page, sixteenths: number, expected: string): Promise<void> {
  const slider = centerThicknessSlider(page);
  await expect(slider).toBeVisible();
  await expect
    .poll(() => slider.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))))
    .toBe(true);
  await slider.focus();
  const key = sixteenths < 0 ? "ArrowLeft" : "ArrowRight";
  for (let i = 0; i < Math.abs(sixteenths); i += 1) await page.keyboard.press(key);
  await expect(page.locator("[data-rocker-inputs]")).toContainText(`Center Thickness — ${expected}`);
}

/** The confirm popup Remove This Blank opens (quick 261018-ejc). */
export function removeBlankDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Remove this blank?" });
}

/**
 * Removes the picked blank the way a shaper now does: taps Remove This Blank, waits for the confirm
 * popup, taps its Remove Blank, and waits for the popup to go and the blank with it.
 */
export async function removeThisBlank(page: Page): Promise<void> {
  const dialog = removeBlankDialog(page);
  await page.getByRole("button", { name: "Remove This Blank", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Remove Blank", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(pickedCard(page)).toHaveCount(0);
}

/** The BLANK button's rocker line — `Natural`, or the note as ordered (D-02). */
export function blankRockerLine(page: Page): Locator {
  return page.locator("[data-blank-rocker]");
}

/** The shaper's saved blanks' cards in the popup — each marked Saved by you (quick 261016-mkb, D-09). */
export function savedCards(dialog: Locator): Locator {
  return dialog.locator("li[data-blank-card]:has([data-saved-blank])");
}

/** The makers' own cards in the popup — every card that is not one of the shaper's saved blanks. */
export function catalogueCards(dialog: Locator): Locator {
  return dialog.locator("li[data-blank-card]:not(:has([data-saved-blank]))");
}

/**
 * Opens the popup, searches the saved blank's whole name and picks it: its button reads
 * `Use {vendor} {name} {note}` (plus `, doesn't fit: …` on a greyed card), `displayName` being the
 * name and the note on one line — `9'4"B +1/2"N`.
 */
export async function pickSavedBlank(page: Page, vendor: string, displayName: string): Promise<void> {
  const dialog = await openBlankPicker(page);
  await dialog.getByRole("searchbox", { name: "Search blanks" }).fill(`${vendor} ${displayName}`);
  const label = `Use ${vendor} ${displayName}`;
  const button = savedCards(dialog).locator(
    `button[data-pick][aria-label=${JSON.stringify(label)}], button[data-pick][aria-label^=${JSON.stringify(`${label},`)}]`,
  );
  await expect(button).toHaveCount(1);
  await button.click();
  await expect(dialog).toBeHidden();
}

/**
 * The blanks the app reads from their makers' own Shape3D files (Phase 22): each one's maker, name and
 * length, read from the committed generated file — the same way `new-board.spec.ts` reads the presets'
 * generated file — so no spec types a name or a figure.
 */
export function fileBackedBlankNames(): { vendor: string; name: string; lengthMm: number }[] {
  const file = JSON.parse(
    readFileSync(join(__dirname, "..", "..", "db", "seed", "blanks", "shape3d-blanks.generated.json"), "utf8"),
  ) as { blanks: { vendor: string; name: string; lengthMm: number }[] };
  return file.blanks.map(({ vendor, name, lengthMm }) => ({ vendor, name, lengthMm }));
}

/**
 * Every rocker the generated file gives a blank, in the chooser's order (Phase 22, D-09, D-18): the
 * blank's own figures first, named by its `rockerName` (null = Natural), then its plug rockers as the
 * file lists them — each with its own length. Read from the committed file, never typed.
 */
export function fileBackedRockers(): {
  vendor: string;
  name: string;
  entries: { name: string | null; lengthMm: number }[];
}[] {
  const file = JSON.parse(
    readFileSync(join(__dirname, "..", "..", "db", "seed", "blanks", "shape3d-blanks.generated.json"), "utf8"),
  ) as {
    blanks: {
      vendor: string;
      name: string;
      lengthMm: number;
      rockerName?: string;
      rockers?: { name: string; lengthMm: number }[];
    }[];
  };
  return file.blanks.map((blank) => ({
    vendor: blank.vendor,
    name: blank.name,
    entries: [
      { name: blank.rockerName ?? null, lengthMm: blank.lengthMm },
      // A Natural standing among the alternates, where a maker's own default leads, reads as the Natural (null).
      ...(blank.rockers ?? []).map((rocker) => ({
        name: rocker.name === NATURAL_ROCKER_OPTION_NAME ? null : (rocker.name as string | null),
        lengthMm: rocker.lengthMm,
      })),
    ],
  }));
}

/** A card's rocker chooser (Phase 22, D-09): the radiogroup inside its band. */
export function rockerChooser(card: Locator): Locator {
  return card.locator("[data-rocker-chooser] [role=radiogroup]");
}

/** One pill of a card's rocker chooser, by the words it shows (`Natural`, `R-Fish`). */
export function rockerOption(card: Locator, name: string): Locator {
  return card.locator(`[data-rocker-option=${JSON.stringify(name)}]`);
}

/** A card's `From the printed catalog` note (D-15). */
export function printedNote(card: Locator): Locator {
  return card.locator("[data-blank-printed-note]");
}

/** ROCKER's maker's-curve offer line under Customize Rocker (D-08). */
export function curveOffer(page: Page): Locator {
  return page.locator("[data-blank-curve-offer]").filter({ visible: true });
}

/** The offer line's Use It button. */
export function curveOfferUse(page: Page): Locator {
  return curveOffer(page).locator("[data-blank-curve-offer-use]");
}

/** The Customize Rocker popup's note on a board picked on a plug rocker (D-10). */
export function customizePlugNote(dialog: Locator): Locator {
  return dialog.locator("[data-customize-rocker-plug-note]");
}

/** The sessionStorage flag that lets `forgetCurvesOnOpenBoard`'s edit run on exactly one load. */
const FORGET_CURVES_ONCE = "e2e-forget-curves-once";

/**
 * Makes the board this browser keeps (`shaper-open-board`) look like one saved before its blank's
 * maker's file arrived — its blank copy with no `curves` (and no `rockers`) — and reloads onto it.
 * The page going away writes its own copy as it leaves, so the edit is made at the start of the next
 * load (an init script, armed for that one load by a session flag), after the old page has gone and
 * before the app reads the copy. Waits for the BLANK button again.
 *
 * `locked: true` also makes it a locked saved board (a saved board's link, owner and lock, as the rack
 * leaves them in the kept copy; signed out, the owner rule keeps them), for the lock's own checks.
 */
export async function forgetCurvesOnOpenBoard(page: Page, options: { locked?: boolean } = {}): Promise<void> {
  await page.addInitScript(
    ([key, flag, locked]) => {
      try {
        if (window.sessionStorage.getItem(flag) !== "armed") return;
        window.sessionStorage.setItem(flag, "done");
        const raw = window.localStorage.getItem(key);
        if (raw === null) return;
        const stored = JSON.parse(raw);
        const copy = stored?.snapshot?.design?.blank?.copy;
        if (!copy) return;
        delete copy.curves;
        delete copy.rockers;
        if (locked) {
          stored.modelId = "e2e-locked-board";
          stored.ownerId = "e2e-shaper";
          stored.locked = true;
        }
        window.localStorage.setItem(key, JSON.stringify(stored));
      } catch {
        // Storage refused: the board stays as it was, and the test that needed the edit says so.
      }
    },
    ["shaper-open-board", FORGET_CURVES_ONCE, options.locked === true] as const,
  );
  await page.evaluate((flag) => window.sessionStorage.setItem(flag, "armed"), FORGET_CURVES_ONCE);
  await page.reload();
  await waitForBlankButton(page);
}

/** The DATASHEET's BLANK rows' station cells (Rocker, Thickness, Width), as the page shows them. */
export async function datasheetBlankRows(page: Page): Promise<string[]> {
  // The first cell of each row is its label; the five after it are the stations, nose to tail.
  return page
    .locator("[data-datasheet-blank-row] > div:not(:first-child)")
    .evaluateAll((cells) => cells.map((cell) => (cell.textContent ?? "").trim()));
}
