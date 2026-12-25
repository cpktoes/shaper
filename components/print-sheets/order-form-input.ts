/**
 * Everything the printed order form reads about the board, in one plain object.
 *
 * Today's HTML sheet reads these from the design store and the shaper's preferences while it draws. The printed pages are
 * built by a pure function, so what they read is gathered here first (`components/summary/use-order-form-sheet-input.ts`
 * does the gathering for the screen; `__fixtures__/order-form-inputs.ts` does it for the tests). Nothing in the pages' own
 * code reaches back for anything else.
 *
 * Pure type: no React, no browser, no database.
 */
import type { RailReferenceGroup } from "@/components/rails/rail-reference-paths";
import type { SheetBrand } from "@/lib/brand-preference";
import type { BoardBlank } from "@/lib/geometry/blank";
import type { OutlineSpec } from "@/lib/geometry/board";
import type { BoardSideProfile } from "@/lib/geometry/board-profile";
import type { BottomBoard, BoardBottom, ResolvedBottom } from "@/lib/geometry/bottom";
import type { FinPlacementResult, FinSetup } from "@/lib/geometry/fins";
import type { OutlineGeometry } from "@/lib/geometry/outline";
import type { RailBandsOutput } from "@/lib/geometry/rail-bands";
import type { Litres, Mm, UnitsSystem } from "@/lib/geometry/units";
import type { BoardSection } from "@/lib/geometry/volume";

export interface OrderFormSheetInput {
  /** The shaper's chosen system: how every number prints. */
  system: UnitsSystem;
  /** The board's name as typed; empty prints as `Unnamed board`. */
  boardName: string;
  outline: OutlineSpec;
  outlineGeometry: OutlineGeometry;
  sideProfile: BoardSideProfile;
  /** The board's headline thickness: the planed figure (`railBands.center.boardThickness`), never the rail the bottom leaves. */
  boardThickness: Mm;
  /** What page 1's rail plots and page 2's table print: the rail bands with the bottom's lift taken off. */
  railBandsOnBottom: RailBandsOutput;
  finPlacement: FinPlacementResult;
  /** The fin setup the FINS screen chose (labels the Fin Placement box and the blank Fin System cell's note). */
  finSetup: FinSetup;
  quotedVolumeLitres: Litres;
  /** The board's own copy of the blank it was designed on, or null for a hand-set board. */
  blank: BoardBlank | null;
  bottom: BoardBottom;
  bottomBoard: BottomBoard;
  resolvedBottom: ResolvedBottom;
  /**
   * The litres' own section at one station (`builtSectionAt`, the design store's `bottomSectionAt`): the Bottom Contours
   * cross-sections end their foam where it ends (D-40). Null where nothing is cut.
   */
  bottomSectionAt: (station: Mm) => BoardSection | null;
  /** The Planer Max Depth the shaper set in App Default Settings (the PLANING table reads it). */
  planerMaxDepth: Mm;
  /** The "Include Rail Band Instructions in Print" tick. */
  printRailInstructions: boolean;
  /** The Rail Band Instructions sheet's ticked legend lines, in the legend's own order. */
  railLegendVisible: RailReferenceGroup[];
  /** The chosen theme's print shade as `#rrggbb` (the spine labels' fill, P-05). */
  printShade: string;
  /**
   * A premium shaper's own logo and lines, printed in page 1's logo box in place of the wordmark (Phase 19). Set only when
   * the server said the account is premium and a logo is stored (D-05, D-23); `null` prints today's sheet byte for byte.
   */
  brand: SheetBrand | null;
  /** Print `Designed with Shaper Assistant` at every page's foot (Phase 27, D-10); left out means no. A `brand` always wins over it. */
  designedWith?: boolean;
}
