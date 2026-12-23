/**
 * From a board's settings to its surface, in one place (Phase 26, D-05): the outline, the side profile, the fins as FINS
 * places them, the board the bottom is read against, the rails as RAILS reads them, and the closed 3D surface.
 *
 * Every file the server makes for a shaper (the STEP solid, the 3D .dxf, the .brd) is written from the surface this
 * gives, and the Community Board Shop draws its wire board from the same call (`lib/shop/shop-wire.ts`). One chain, so
 * a file can never describe a different board from the one a shaper saw drawn, and the server and the Shop can never
 * drift apart.
 *
 * These are the seven steps the Shop's wire drawing ran, lifted out unchanged and in the same order. They are also the
 * 3D page's own chain: `lib/export/design-surface.test.ts` holds this surface, to the last bit, to a second copy of the
 * chain written out on its own, on all 151 fixture boards.
 *
 * It reads only the settings named in `DesignSurfaceFields`, so a saved board, a board the page sends and a preset can
 * each be passed whole. A board with no bottom of its own reads the opening, flat bottom.
 *
 * Pure: no React, browser or database import. Everything from `lib/geometry/` is read, never changed; nothing here
 * converts a number.
 */
import { buildBoardSurface, type BoardSurface } from "../geometry/board-surface";
import type { BoardSideProfile } from "../geometry/board-profile";
import { DEFAULT_BOTTOM, type BottomBoard } from "../geometry/bottom";
import {
  designBottomBoard,
  designCrossSectionInput,
  designFinPlacement,
  designSideProfile,
  deriveEffectiveRails,
  LIVE_DESIGN_RULES,
  type DesignSummaryFields,
} from "../geometry/design";
import type { FinPlacementResult } from "../geometry/fins";
import { buildOutline, type OutlineGeometry } from "../geometry/outline";
import type { RailBandSpec } from "../geometry/rail-bands";

/**
 * The settings the chain reads, and no others: the outline, the rails and whether they read the foil's thickness, the
 * foil, the hand-set rocker, the blank, the bottom, the fins and FINS' Import Template box. Both a saved board's fields
 * (`DesignSnapshotFields`) and a rack card's (`DesignSummaryFields`) fit as they are.
 */
export type DesignSurfaceFields = Pick<
  DesignSummaryFields,
  "outline" | "rails" | "foil" | "railsImportFoilThickness" | "rocker" | "blank" | "bottom" | "fins" | "finsImportTemplate"
>;

/** Everything the chain works out on its way to the surface: a file needs more than the surface alone. */
export interface DesignSurface {
  /** The outline, built. */
  geometry: OutlineGeometry;
  /** The rocker and the deck, under the live design rules. */
  profile: BoardSideProfile;
  /** The fins exactly as FINS places them. */
  placement: FinPlacementResult;
  /** The board's facts the bottom is read against. */
  board: BottomBoard;
  /** The rails as RAILS reads them (their thickness from the foil when the board says so). */
  rails: RailBandSpec;
  /** The closed surface, with the board's own bottom cut into it. */
  surface: BoardSurface;
}

/** The board's surface and everything worked out on the way to it. */
export function designSurface(fields: DesignSurfaceFields): DesignSurface {
  const geometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const placement = designFinPlacement(fields);
  const board = designBottomBoard(fields.outline, geometry, profile, placement);
  const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
  const sections = designCrossSectionInput(geometry, profile, rails, fields.outline.length, {
    bottom: fields.bottom ?? DEFAULT_BOTTOM,
    board,
  });
  const surface = buildBoardSurface({ sections, geometry, rockerAt: profile.rockerAt });
  return { geometry, profile, placement, board, rails, surface };
}
