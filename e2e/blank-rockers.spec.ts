import { expect, test, type Locator, type Page } from "@playwright/test";
import { CURVE_OFFER_WORDS, PRINTED_CATALOG_NOTE } from "../lib/geometry/blank-card-text";
import {
  bentRockerUseLabel,
  FOOTER_WORDS,
  plugSetAsideNote,
  resetRockerLabel,
  setAsideNoteFor,
} from "../lib/geometry/custom-rocker-text";
import { makerStandardRocker } from "../lib/geometry/maker-default-rockers";
import {
  blankButton,
  blankPicker,
  blankRockerLine,
  cardButton,
  cardNumbers,
  catalogueCards,
  closeBlankPicker,
  curveOffer,
  curveOfferUse,
  customizePlugNote,
  datasheetBlankRows,
  fileBackedBlankNames,
  fileBackedRockers,
  forgetCurvesOnOpenBoard,
  openBlankPicker,
  openCustomizeRocker,
  openRocker,
  pickBlankNamed,
  pickedCard,
  printedNote,
  removeThisBlank,
  rockerChooser,
  rockerOption,
} from "./helpers/blank-picker";
import { mm, mmToInches } from "../lib/geometry/units";
import { hideDevBadge } from "./helpers/dev-badge";
import { storedOpenBoard } from "./helpers/open-board";
import { showTab } from "./helpers/rocker-sidebar";
import { openPhoneMenu, screenTile } from "./helpers/screens";

/**
 * The makers' own curves reaching ROCKER (Phase 22, D-05 to D-07): a blank read from its maker's
 * Shape3D file is picked by the name the committed generated file gives it, the Pick a Blank card's
 * length is the file's own, and the DATASHEET's blank rows carry a figure at every station — no dash,
 * because the stations are sampled from the maker's curve every six inches.
 *
 * Then what a shaper sees of it (22-05; 22-UI-SPEC §A–§F): the rocker chooser on a Pick a Blank card
 * (Natural first and checked, a tap redraws the card for that rocker without moving it, a pick stores
 * it), its keys, the `From the printed catalog` note, the maker's-curve offer under Customize Rocker,
 * Customize Rocker on a board picked on a plug (it opens on Natural and says the plug is set aside),
 * the plug's name on the BLANK button, the DATASHEET and the phone's ROCKER tile, and the 44-dot touch
 * boxes on a finger.
 *
 * Never types a catalogue name or figure: names and lengths are read from
 * db/seed/blanks/shape3d-blanks.generated.json or off the page. The suite has no database and no
 * maker's file — `playwright.config.ts` sets `SHAPER_BLANKS_SOURCE=seed-csv`, whose stand-in reads the
 * CSVs with the generated file laid over them.
 */

const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";
const TOOLBAR_TIP_DISMISSAL_KEY = "shaper-toolbar-tip-dismissed";
const DASH_NOTE = "A dash (—) means the catalog prints no number there.";
const PHONES = ["iphone", "android"];

test.beforeEach(async ({ page }) => {
  // Each test loads ROCKER at least twice and walks a popup or two; a loaded dev server needs room.
  test.setTimeout(120_000);
  // The dev server's corner badge sits over a phone's bottom-left footer button (Cancel).
  await hideDevBadge(page);
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "true");
  }, BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, TOOLBAR_TIP_DISMISSAL_KEY);
});

/** The generated file's blanks by `{vendor}|{name}`. */
const ROCKERS = new Map(fileBackedRockers().map((blank) => [`${blank.vendor}|${blank.name}`, blank]));

/** A pill's words for an entry: the maker's name, or Natural. */
const pillName = (name: string | null) => name ?? "Natural";

/** Every maker's card in the open popup as `{vendor, name}`, in the order drawn. */
async function cardsOnPage(dialog: Locator): Promise<{ vendor: string; name: string }[]> {
  return catalogueCards(dialog).evaluateAll((els) =>
    els.map((el) => ({ vendor: el.getAttribute("data-vendor") ?? "", name: el.getAttribute("data-name") ?? "" })),
  );
}

/** The maker's card for one blank in the open popup (never a saved twin). */
function cardFor(dialog: Locator, blank: { vendor: string; name: string }): Locator {
  return dialog.locator(
    `li[data-blank-card][data-vendor=${JSON.stringify(blank.vendor)}][data-name=${JSON.stringify(blank.name)}]` +
      `:not(:has([data-saved-blank]))`,
  );
}

/** Where a card stands among its group's cards. */
async function indexInGroup(card: Locator): Promise<number> {
  return card.evaluate((el) => Array.from(el.parentElement?.children ?? []).indexOf(el));
}

/** The pills' words, in the order drawn. */
async function pillNames(card: Locator): Promise<string[]> {
  return rockerChooser(card)
    .locator("[data-rocker-option]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-rocker-option") ?? ""));
}

/**
 * The first card in the open popup whose blank comes in two or more rockers with a Natural first —
 * read off the page, its rockers off the generated file.
 */
async function firstPlugCard(dialog: Locator): Promise<{ card: Locator; entries: { name: string | null; lengthMm: number }[] }> {
  const blank = (await cardsOnPage(dialog))
    .map((b) => ROCKERS.get(`${b.vendor}|${b.name}`))
    .find((r) => r !== undefined && r.entries.length >= 2 && r.entries[0].name === null);
  expect(blank, "a listed blank comes with plug rockers and a Natural").toBeDefined();
  return { card: cardFor(dialog, blank!), entries: blank!.entries };
}

/** Picks the first listed blank with a Natural and plug rockers on its first plug; returns the plug's name. */
async function pickFirstPlug(page: Page): Promise<string> {
  const dialog = await openBlankPicker(page);
  const { card, entries } = await firstPlugCard(dialog);
  const plug = pillName(entries[1].name);
  await rockerOption(card, plug).click();
  await expect(rockerOption(card, plug)).toHaveAttribute("aria-checked", "true");
  await cardButton(card).click();
  await expect(dialog).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText(plug);
  return plug;
}

/** The first listed file-backed blank on its Natural, picked by name; returns it. */
async function pickFirstFileBackedNatural(page: Page): Promise<{ vendor: string; name: string; lengthMm: number }> {
  const dialog = await openBlankPicker(page);
  const blank = (await cardsOnPage(dialog))
    .map((b) => ROCKERS.get(`${b.vendor}|${b.name}`))
    .find((r) => r !== undefined && r.entries[0].name === null);
  expect(blank, "a listed blank is read from its maker's file").toBeDefined();
  await closeBlankPicker(page);
  await pickBlankNamed(page, blank!.vendor, blank!.name);
  return { vendor: blank!.vendor, name: blank!.name, lengthMm: blank!.entries[0].lengthMm };
}

const undoButton = (page: Page) => page.getByRole("button", { name: "Undo", exact: true }).filter({ visible: true });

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

test("a blank's rocker chooser: Natural first and checked, a tap redraws the card in place, a pick names the plug everywhere", async ({
  page,
}, testInfo) => {
  await openRocker(page);
  const dialog = await openBlankPicker(page);
  const { card, entries } = await firstPlugCard(dialog);
  const chooser = rockerChooser(card);
  await expect(chooser).toHaveAttribute("aria-label", /^Rocker for /);

  // Natural first and checked, then the maker's names in the generated file's (allow-list) order.
  expect(await pillNames(card)).toEqual(entries.map((e) => pillName(e.name)));
  await expect(chooser.locator("[role=radio]").first()).toHaveAttribute("aria-checked", "true");
  await expect(card.locator("[data-blank-card-rocker]")).toHaveText("Natural");

  // A tap on the second pill redraws the card for that rocker, and the card stays where it stood.
  const plug = entries[1];
  const plugName = pillName(plug.name);
  const before = await indexInGroup(card);
  const group = await card.getAttribute("data-group");
  await rockerOption(card, plugName).click();
  await expect(rockerOption(card, plugName)).toHaveAttribute("aria-checked", "true");
  await expect(rockerOption(card, "Natural")).toHaveAttribute("aria-checked", "false");
  await expect(card.locator("[data-blank-card-rocker]")).toHaveText(plugName);
  const length = Number(await card.getAttribute("data-length-mm"));
  expect(Math.abs(length - plug.lengthMm)).toBeLessThanOrEqual(0.01);
  expect(await indexInGroup(card)).toBe(before);
  await expect(card).toHaveAttribute("data-group", group ?? "");
  // A pill tap never picks the card: the popup is still open.
  await expect(dialog).toBeVisible();
  await expect(cardButton(card)).toHaveAttribute("aria-label", new RegExp(` ${plugName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(,|$)`));

  // Picking the card stores that rocker: the BLANK button, the DATASHEET and the phone's ROCKER tile name it.
  await cardButton(card).click();
  await expect(dialog).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText(plugName);
  await showTab(page, "DATASHEET");
  await expect(page.locator("[data-datasheet-blank-rocker]").filter({ visible: true })).toHaveText(plugName);
  if (PHONES.includes(testInfo.project.name)) {
    await openPhoneMenu(page);
    // The tile's second line, under `On a {blank}`.
    await expect(screenTile(page, "ROCKER").locator("[data-tile-rocker]")).toHaveText(plugName);
    await page.keyboard.press("Escape");
  }

  // Reopened, the board's own card opens on the board's rocker and is the one marked Currently selected.
  await showTab(page, "VIEWER");
  const again = await openBlankPicker(page);
  const own = (await firstPlugCard(again)).card;
  await expect(rockerOption(own, plugName)).toHaveAttribute("aria-checked", "true");
  await expect(own.locator("[data-on-board]")).toHaveCount(1);
  await rockerOption(own, "Natural").click();
  await expect(own.locator("[data-on-board]")).toHaveCount(0);
});

test("the chooser's keys: arrows move and check, wrapping, Home and End, Space checks, Enter never picks", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "keyboard on a computer");
  await openRocker(page);
  const dialog = await openBlankPicker(page);
  const { card, entries } = await firstPlugCard(dialog);
  const radios = rockerChooser(card).locator("[role=radio]");
  const names = entries.map((e) => pillName(e.name));
  const last = names.length - 1;
  const checked = async () => (await pillNames(card))[await radios.evaluateAll((els) => els.findIndex((el) => el.getAttribute("aria-checked") === "true"))];

  // One tab stop: the checked pill.
  expect(await radios.evaluateAll((els) => els.map((el) => (el as HTMLElement).tabIndex))).toEqual(names.map((_, i) => (i === 0 ? 0 : -1)));
  await radios.first().focus();
  await page.keyboard.press("ArrowRight");
  expect(await checked()).toBe(names[1]);
  await expect(rockerOption(card, names[1])).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  expect(await checked()).toBe(names[last]);
  await expect(rockerOption(card, names[last])).toBeFocused();
  await page.keyboard.press("Home");
  expect(await checked()).toBe(names[0]);
  await page.keyboard.press("End");
  expect(await checked()).toBe(names[last]);
  await page.keyboard.press("ArrowDown");
  expect(await checked()).toBe(names[0]);

  // Space checks the focused pill.
  await rockerOption(card, names[1]).focus();
  await page.keyboard.press("Space");
  expect(await checked()).toBe(names[1]);

  // Enter on a pill leaves the popup open and the board without a blank.
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await expect(pickedCard(page)).toHaveCount(0);
});

test("one rocker draws no chooser; a blank with no maker's file says From the printed catalog, one with a file says nothing", async ({
  page,
}) => {
  await openRocker(page);
  const dialog = await openBlankPicker(page);
  const listed = await cardsOnPage(dialog);

  const single = listed.find((b) => ROCKERS.get(`${b.vendor}|${b.name}`)?.entries.length === 1);
  expect(single, "a listed blank has a maker's file and one rocker").toBeDefined();
  const singleCard = cardFor(dialog, single!);
  await expect(singleCard.locator("[data-rocker-chooser]")).toHaveCount(0);
  await expect(printedNote(singleCard)).toHaveCount(0);

  const printed = listed.find((b) => !ROCKERS.has(`${b.vendor}|${b.name}`));
  expect(printed, "a listed blank has no maker's file").toBeDefined();
  const printedCard = cardFor(dialog, printed!);
  await expect(printedNote(printedCard)).toHaveText(PRINTED_CATALOG_NOTE);
  await expect(printedCard.locator("[data-rocker-chooser]")).toHaveCount(0);
  // The note sits directly under the maker line.
  const before = await printedNote(printedCard).evaluate((el) => el.previousElementSibling?.textContent ?? "");
  expect(before.toUpperCase()).toContain(printed!.vendor.toUpperCase());
});

test("a board saved before its blank's file arrived is offered the maker's curve; Use It takes it in one Undo step", async ({
  page,
}, testInfo) => {
  await openRocker(page);
  await pickFirstFileBackedNatural(page);
  await expect(curveOffer(page)).toHaveCount(0);

  await forgetCurvesOnOpenBoard(page);
  await expect(curveOffer(page)).toBeVisible();
  await expect(curveOffer(page)).toContainText(CURVE_OFFER_WORDS.line);
  await expect(curveOfferUse(page)).toHaveText(CURVE_OFFER_WORDS.use);
  await expect(curveOfferUse(page)).toHaveAttribute("aria-label", /^Use the maker's curve for /);
  expect((await storedOpenBoard(page))?.snapshot.design.blank).toBeTruthy();
  if (PHONES.includes(testInfo.project.name)) {
    const box = await curveOfferUse(page).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }

  await curveOfferUse(page).click();
  await expect(curveOffer(page)).toHaveCount(0);
  await expect(blankButton(page)).toBeFocused();
  await expect
    .poll(async () => {
      const stored = await storedOpenBoard(page);
      return (stored?.snapshot.design.blank?.copy as { curves?: unknown } | undefined)?.curves !== undefined;
    })
    .toBe(true);

  // One Undo brings the old curve back, and the offer with it.
  await undoButton(page).click();
  await expect(curveOffer(page)).toBeVisible();

  // Remove This Blank takes the offer with the blank.
  await removeThisBlank(page);
  await expect(curveOffer(page)).toHaveCount(0);
});

test("Customize Rocker on a board picked on a plug opens on Natural and says the plug is set aside", async ({ page }) => {
  await openRocker(page);
  const plug = await pickFirstPlug(page);

  // Cancel changes nothing: the board stays on its plug.
  let dialog = await openCustomizeRocker(page);
  await expect(customizePlugNote(dialog)).toHaveText(plugSetAsideNote(plug));
  await expect(dialog.locator("[data-customize-rocker-note]")).toHaveText(/ · Natural$/);
  await dialog.getByRole("button", { name: FOOTER_WORDS.cancel, exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText(plug);

  // Use the natural rocker on an untouched draft puts the board on Natural.
  dialog = await openCustomizeRocker(page);
  await dialog.getByRole("button", { name: FOOTER_WORDS.useNatural, exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText("Natural");

  // On a Natural board the popup has no note.
  dialog = await openCustomizeRocker(page);
  await expect(customizePlugNote(dialog)).toHaveCount(0);
  await dialog.getByRole("button", { name: FOOTER_WORDS.cancel, exact: true }).click();
  await expect(dialog).toBeHidden();
});

// The founder, 2026-12-14: "Bend the first-listed plug, worded truthfully" — on a blank whose maker sent
// no Natural file (D-18), Customize bends the first-listed file and every line names it. Since 2026-12-18
// every such blank in the catalogue leads on the rocker Arctic named as its standard, and the note says so.
test("Customize Rocker on a blank with no Natural file bends its first-listed rocker, Arctic's standard where Arctic named one, and says so", async ({ page }) => {
  await openRocker(page);
  let picker = await openBlankPicker(page);
  const blank = (await cardsOnPage(picker))
    .map((b) => ROCKERS.get(`${b.vendor}|${b.name}`))
    .find((r) => r !== undefined && r.entries.length >= 2 && r.entries.every((e) => e.name !== null));
  expect(blank, "a listed blank comes with no Natural file and two or more rockers").toBeDefined();
  const first = blank!.entries[0].name!;
  const second = blank!.entries[1].name!;
  let card = cardFor(picker, blank!);

  // On a second rocker: the popup bends the first-listed one and names the second as set aside.
  await rockerOption(card, second).click();
  await cardButton(card).click();
  await expect(picker).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText(second);
  let dialog = await openCustomizeRocker(page);
  await expect(customizePlugNote(dialog)).toHaveText(setAsideNoteFor({ vendor: blank!.vendor, name: blank!.name, rockerName: first }, second));
  if (makerStandardRocker(blank!.vendor, blank!.name) === first) {
    await expect(customizePlugNote(dialog)).toContainText("standard rocker");
  }
  await expect(dialog.locator("[data-customize-rocker-note]")).toHaveText(new RegExp(` · ${escapeRegExp(first)}$`));
  await expect(dialog.getByRole("button", { name: resetRockerLabel(first), exact: true })).toBeVisible();
  // Its footer puts the board on the first-listed rocker, unbent.
  await dialog.getByRole("button", { name: bentRockerUseLabel(first), exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText(first);

  // On the first-listed rocker itself nothing is set aside: no note, and the header names it.
  dialog = await openCustomizeRocker(page);
  await expect(customizePlugNote(dialog)).toHaveCount(0);
  await expect(dialog.locator("[data-customize-rocker-note]")).toHaveText(new RegExp(` · ${escapeRegExp(first)}$`));
  await dialog.getByRole("button", { name: FOOTER_WORDS.cancel, exact: true }).click();
  await expect(dialog).toBeHidden();

  // A Natural blank's words are unchanged.
  picker = await openBlankPicker(page);
  const natural = (await cardsOnPage(picker))
    .map((b) => ROCKERS.get(`${b.vendor}|${b.name}`))
    .find((r) => r !== undefined && r.entries[0].name === null)!;
  card = cardFor(picker, natural);
  await cardButton(card).click();
  await expect(picker).toBeHidden();
  dialog = await openCustomizeRocker(page);
  await expect(dialog.getByRole("button", { name: resetRockerLabel(null), exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: FOOTER_WORDS.useNatural, exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: FOOTER_WORDS.cancel, exact: true }).click();
  await expect(dialog).toBeHidden();
});

/**
 * Shortens the open board with TEMPLATE's Board Length slider until its heading reads `label`, one inch a
 * press, so a shorter blank is long enough for it (a blank shorter than the board plus Extra Length is
 * never listed). Retried until React owns the slider, so a press before hydration is never lost.
 */
async function shortenBoardTo(page: Page, label: string): Promise<void> {
  await page.goto("/design/outline");
  const slider = page.getByRole("slider", { name: "Board Length" });
  const heading = page.getByText(`Board Length — ${label}`, { exact: true });
  await expect(async () => {
    if (await heading.isVisible()) return;
    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(heading).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 60_000 });
}

// The founder, 2026-12-18: "these new defaults act as the new natural for these blanks" — on a blank whose
// maker named its standard rocker, Customize Rocker bends that rocker, whatever the board sits on.
test("On Arctic's 5'8\" SB, Customize Rocker bends the maker's standard rocker", async ({ page }) => {
  // The blank led by a named rocker with the Natural among its alternates — read off the generated file.
  const blank = [...ROCKERS.values()].find(
    (r) => r.entries[0].name !== null && r.entries.slice(1).some((e) => e.name === null),
  );
  expect(blank, "a blank comes led by its maker's standard rocker with a Natural among the alternates").toBeDefined();
  const standard = blank!.entries[0].name!;
  // Every entry of it must be long enough to list: shorten the board to four inches under the shortest.
  const shortestIn = mmToInches(mm(Math.min(...blank!.entries.map((e) => e.lengthMm))));
  const boardIn = Math.floor(shortestIn) - 4;
  await shortenBoardTo(page, `${Math.floor(boardIn / 12)}'${boardIn % 12}"`);
  await openRocker(page);

  // Picked on its default rocker: nothing is set aside, and the popup names the standard.
  let picker = await openBlankPicker(page);
  await picker.getByRole("searchbox", { name: "Search blanks" }).fill(`${blank!.vendor} ${blank!.name}`);
  let card = cardFor(picker, blank!);
  await expect(rockerOption(card, standard)).toHaveAttribute("aria-checked", "true");
  await cardButton(card).click();
  await expect(picker).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText(standard);
  let dialog = await openCustomizeRocker(page);
  await expect(customizePlugNote(dialog)).toHaveCount(0);
  await expect(dialog.locator("[data-customize-rocker-note]")).toHaveText(new RegExp(` · ${escapeRegExp(standard)}$`));
  await dialog.getByRole("button", { name: FOOTER_WORDS.cancel, exact: true }).click();
  await expect(dialog).toBeHidden();

  // Picked on the old Natural: the popup opens on the standard, and its footer puts the board there.
  picker = await openBlankPicker(page);
  await picker.getByRole("searchbox", { name: "Search blanks" }).fill(`${blank!.vendor} ${blank!.name}`);
  card = cardFor(picker, blank!);
  await rockerOption(card, "Natural").click();
  await cardButton(card).click();
  await expect(picker).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText("Natural");
  dialog = await openCustomizeRocker(page);
  await expect(dialog.locator("[data-customize-rocker-note]")).toHaveText(new RegExp(` · ${escapeRegExp(standard)}$`));
  await expect(customizePlugNote(dialog)).toHaveText(
    setAsideNoteFor({ vendor: blank!.vendor, name: blank!.name, rockerName: standard }, "Natural"),
  );
  await dialog.getByRole("button", { name: bentRockerUseLabel(standard), exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText(standard);

  // A bend on the standard names it before the bend — the maker's order code, `HG9 +1/8"N`.
  dialog = await openCustomizeRocker(page);
  const nose = dialog.getByRole("slider", { exact: true, name: "Nose rocker change" });
  const before = await nose.getAttribute("aria-valuetext");
  await expect(async () => {
    await nose.focus();
    await page.keyboard.press("ArrowRight");
    expect(await nose.getAttribute("aria-valuetext")).not.toBe(before);
  }).toPass({ timeout: 20_000 });
  await dialog.getByRole("button", { name: FOOTER_WORDS.saveNew, exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(blankRockerLine(page)).toHaveText(new RegExp(`^${escapeRegExp(standard)} \\+`));
});

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test("on a locked board Use It is greyed out while the chooser's pills still browse", async ({ page }) => {
  await openRocker(page);
  await pickFirstFileBackedNatural(page);
  await forgetCurvesOnOpenBoard(page, { locked: true });
  await expect(curveOffer(page)).toBeVisible();
  await expect(curveOfferUse(page)).toBeDisabled();

  const dialog = await openBlankPicker(page);
  const { card, entries } = await firstPlugCard(dialog);
  const plugName = pillName(entries[1].name);
  await rockerOption(card, plugName).click();
  await expect(rockerOption(card, plugName)).toHaveAttribute("aria-checked", "true");
  await expect(card.locator("[data-blank-card-rocker]")).toHaveText(plugName);
  await expect(cardButton(card)).toBeDisabled();
});

test("on a finger every rocker pill has a 44-dot touch box", async ({ page }, testInfo) => {
  test.skip(!PHONES.includes(testInfo.project.name), "touch boxes are a finger's");
  await openRocker(page);
  const dialog = await openBlankPicker(page);
  const { card } = await firstPlugCard(dialog);
  const boxes = await rockerChooser(card)
    .locator("[role=radio]")
    .evaluateAll((els) =>
      els.map((el) => ({
        after: getComputedStyle(el, "::after").height,
        width: el.getBoundingClientRect().width,
        height: el.getBoundingClientRect().height,
      })),
    );
  expect(boxes.length).toBeGreaterThanOrEqual(2);
  for (const box of boxes) {
    expect(box.after).toBe("44px");
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(Math.round(box.height)).toBe(28);
  }
});
