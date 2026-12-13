/**
 * A Community Board Shop board's 3D wire model (sketch 024, round sixteen — the founder: "3D with bottom and rocker"): the
 * board's surface as the 3D page and the exports build it (`designCrossSectionInput` → `buildBoardSurface` → `wireLines`),
 * and its fins as the 3D page stands them (`placedFins`), thinned by `wireModel`. Worked out in a background worker
 * (`components/shop/shop-wire.worker.ts`), since a surface takes 55–180 ms to build.
 *
 * Pure: no React, browser or database import.
 */

import { DEFAULT_BOTTOM } from "@/lib/geometry/bottom";
import { buildBoardSurface, wireLines } from "@/lib/geometry/board-surface";
import {
  designBottomBoard,
  designCrossSectionInput,
  designFinPlacement,
  designSideProfile,
  deriveEffectiveRails,
  LIVE_DESIGN_RULES,
} from "@/lib/geometry/design";
import { placedFins } from "@/lib/geometry/fin-outline";
import { DEFAULT_FIN_PLACEMENT_SPEC } from "@/lib/geometry/fins";
import { buildOutline } from "@/lib/geometry/outline";
import { surfaceFacing } from "@/lib/geometry/wire-facing";
import { wireModel, type WireModel } from "@/lib/geometry/wire-view";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";

/** The board's wire model: the 3D page's surface and fins, thinned and centred, every line's points carrying which way the
 * skin faces there (`surfaceFacing`, quick 261212-w0v) so the drawing can put each piece over or under the board's fill. */
export function shopWireModel(fields: DesignSnapshotFields): WireModel {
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
  const spec = fields.fins ?? DEFAULT_FIN_PLACEMENT_SPEC;
  const fins = placedFins(placement.marks, spec.finSetup, spec.twinTemplate, fields.outline.length, profile.rockerAt);
  return wireModel(surface, wireLines(surface), fins, fields.outline.length, surfaceFacing(surface));
}
