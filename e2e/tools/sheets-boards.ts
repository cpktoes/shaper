/**
 * The boards the sheet tool measures and compares, and how a browser is made to open one (quick 261202-v6c).
 * Shared by `measure.sheets.ts` and `compare.sheets.ts`; the name does not end `.sheets.ts`, so Playwright does not take it
 * for a test file of its own.
 *
 * Every board is a stock one as the app itself holds it (`boardWithBottom`, the helper the BOTTOM specs use): its bottom cuts
 * are at the starting numbers BOTTOM gives them, never typed figures. A few are then changed in the one place a stock board
 * cannot be asked for (a blank's custom rocker, a quad fin setup).
 */
import { expect, type Page } from "@playwright/test";
import { boardWithBottom, openOnBoard, type BoardWithBottom, type BottomPicks } from "../helpers/bottom-print";
import { designFinPlacement } from "../../lib/geometry/design";
import type { FinPlacementSpec } from "../../lib/geometry/fins";
import { formatLength } from "../../lib/geometry/measure-display";
import { buildOutline } from "../../lib/geometry/outline";
import type { OutlineSpec } from "../../lib/geometry/board";
import { resolveWingStations, wingFinEdges } from "../../lib/geometry/wing-lock";
import { nextWing, outlineWithoutWings } from "../../lib/geometry/wings";
import { inchesToMm, type UnitsSystem } from "../../lib/geometry/units";

export interface ToolBoard {
  /** The file stem and the picture name. */
  name: string;
  /** What it exercises, in a line. */
  note: string;
  systems: UnitsSystem[];
  board: BoardWithBottom;
  /** Tick "Include Rail Band Instructions in Print" before measuring. */
  instructions: boolean;
}

const BOTH: UnitsSystem[] = ["imperial", "metric"];

/** A board's kept copy with a change made to its snapshot's design (the stock helper cannot ask for these). */
function withDesign(board: BoardWithBottom, change: (design: Record<string, unknown>) => void): BoardWithBottom {
  const copy = JSON.parse(board.kept) as { snapshot: { design: Record<string, unknown> } };
  change(copy.snapshot.design);
  return { ...board, kept: JSON.stringify(copy) };
}

function stock(preset: string, picks: BottomPicks = {}, size?: { lengthIn: number; widthIn: number }): BoardWithBottom {
  return boardWithBottom(preset, picks, size);
}

/**
 * A stock board with `count` wings put on it the way "+ Add a wing" does (the first at the front fins' trailing edge, the next
 * where TEMPLATE's rule stands it), worked out with the app's own maths. As `e2e/bottom-wings.spec.ts` builds its winged preset.
 */
function winged(board: BoardWithBottom, count: number): BoardWithBottom {
  return withDesign(board, (design) => {
    let outline = design.outline as OutlineSpec;
    const fins = design.fins as FinPlacementSpec;
    for (let n = 0; n < count; n += 1) {
      const edges = wingFinEdges(designFinPlacement({ outline, fins, finsImportTemplate: true }).marks);
      const wing = nextWing(outline.wings ?? [], edges, buildOutline(outlineWithoutWings(outline)), "imperial");
      outline = resolveWingStations({ ...outline, wings: [...(outline.wings ?? []), wing] }, fins, true).outline;
    }
    design.outline = outline;
  });
}

const EVERY_CUT: BottomPicks = { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 };

/** The list the tool measures, in order. */
export function toolBoards(): ToolBoard[] {
  return [
    {
      name: "shortboard-flat",
      note: "a Shortboard with no blank and a flat bottom",
      systems: BOTH,
      board: stock("shortboard", {}, { lengthIn: 74, widthIn: 18.75 }),
      instructions: false,
    },
    {
      name: "shortboard-blank",
      note: "a Shortboard on its stock blank",
      systems: BOTH,
      board: stock("shortboard"),
      instructions: false,
    },
    {
      name: "shortboard-custom-rocker",
      note: "a Shortboard on a blank carrying a custom rocker (-1/4\" nose at 18\", +1/8\" tail at 36\")",
      systems: ["imperial"],
      board: withDesign(stock("shortboard"), (design) => {
        const blank = design.blank as Record<string, unknown>;
        blank.rocker = {
          changes: [
            { end: "nose", amount: inchesToMm(-1 / 4), fromTip: inchesToMm(18) },
            { end: "tail", amount: inchesToMm(1 / 8), fromTip: inchesToMm(36) },
          ],
        };
      }),
      instructions: false,
    },
    {
      name: "quad",
      note: "a Fish with a quad fin setup",
      systems: BOTH,
      board: withDesign(stock("fish"), (design) => {
        (design.fins as Record<string, unknown>).finSetup = "quad";
      }),
      instructions: false,
    },
    {
      name: "fish-swallow",
      note: "a Fish on its stock blank, with its swallow tail",
      systems: BOTH,
      board: stock("fish"),
      instructions: false,
    },
    {
      name: "winged",
      note: "a Shortboard with two wings",
      systems: BOTH,
      board: winged(stock("shortboard"), 2),
      instructions: false,
    },
    {
      name: "bottom-one-cut",
      note: "a Shortboard with one bottom cut (a Deep Single Concave) and the Rail Band Instructions ticked",
      systems: BOTH,
      board: stock("shortboard", { center: "Deep Single Concave" }),
      instructions: true,
    },
    {
      name: "bottom-split-12ft-instructions",
      note: "the 12'0\" x 31\" Longboard whose two tables split onto a sheet each, with the Rail Band Instructions ticked (last page)",
      systems: ["imperial"],
      board: stock("longboard", EVERY_CUT, { lengthIn: 144, widthIn: 31 }),
      instructions: true,
    },
    {
      name: "bottom-tables-own-sheet",
      note: "a Longboard whose bottom tables take a sheet of their own",
      systems: ["imperial"],
      board: stock("longboard", EVERY_CUT),
      instructions: false,
    },
    {
      name: "bottom-notes-own-sheet",
      note: "a 9'10\" Longboard with 8 channels, whose notes move to their own sheet",
      systems: ["imperial"],
      board: stock("longboard", EVERY_CUT, { lengthIn: 118, widthIn: 23 }),
      instructions: false,
    },
    {
      name: "bottom-split-12ft",
      note: "a 12'0\" x 31\" Longboard whose two tables split onto a sheet each",
      systems: BOTH,
      board: stock("longboard", EVERY_CUT, { lengthIn: 144, widthIn: 31 }),
      instructions: false,
    },
  ];
}

const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";
const TOOLBAR_TIP_DISMISSAL_KEY = "shaper-toolbar-tip-dismissed";

/** Keeps the one-time sign-in banner and toolbar tip off the page. */
export async function dismissChrome(page: Page): Promise<void> {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

/** The localStorage key and the cookie the server paints its first page from. */
export async function selectSystem(page: Page, system: UnitsSystem): Promise<void> {
  if (system !== "metric") return;
  await page.addInitScript(() => window.localStorage.setItem("shaper-units", "metric"));
  await page.context().addCookies([{ name: "shaper-units", value: "metric", domain: "localhost", path: "/" }]);
}

/** Opens a page on a board in a system: chrome dismissed, system chosen, board written for the app to read. */
export async function openOnToolBoard(page: Page, entry: ToolBoard, system: UnitsSystem, path: string): Promise<void> {
  await dismissChrome(page);
  await selectSystem(page, system);
  await openOnBoard(page, entry.board);
  await page.goto(path);
}

/** SUMMARY on a board, drawn and settled (the Rail Band Instructions ticked when the board asks), ready to be printed or measured. */
export async function openSummaryForPrint(page: Page, entry: ToolBoard, system: UnitsSystem): Promise<void> {
  await openOnToolBoard(page, entry, system, "/design/summary");
  const first = page.locator("[data-order-form-sheet]").first();
  await expect(first).toContainText(formatLength(entry.board.board.length, system), { timeout: 60_000 });
  if (entry.instructions) {
    const before = await page.locator("[data-order-form-sheet]").count();
    const label = page.getByText("Include Rail Band Instructions in Print", { exact: true });
    await expect(async () => {
      if ((await page.locator("[data-order-form-sheet]").count()) === before) await label.click({ timeout: 2_000 });
      await expect(page.locator("[data-order-form-sheet]")).toHaveCount(before + 1, { timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
  }
  await page.waitForTimeout(500);
}

