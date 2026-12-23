/**
 * A Community Board Shop board's 3D wire model (sketch 024, round sixteen — the founder: "3D with bottom and rocker"): the
 * board's surface as the 3D page and the exports build it (`designSurface` → `wireLines`),
 * and its fins as the 3D page stands them (`placedFins`), thinned by `wireModel`. Worked out in a background worker
 * (`components/shop/shop-wire.worker.ts`), since a surface takes 55–180 ms to build.
 *
 * Pure: no React, browser or database import.
 */

import { designSurface } from "@/lib/export/design-surface";
import { wireLines } from "@/lib/geometry/board-surface";
import { placedFins } from "@/lib/geometry/fin-outline";
import { DEFAULT_FIN_PLACEMENT_SPEC } from "@/lib/geometry/fins";
import { surfaceFacing } from "@/lib/geometry/wire-facing";
import { wireModel, type WireModel } from "@/lib/geometry/wire-view";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";

/** The board's wire model: the 3D page's surface and fins, thinned and centred, every line's points carrying which way the
 * skin faces there (`surfaceFacing`, quick 261212-w0v) so the drawing can put each piece over or under the board's fill. */
export function shopWireModel(fields: DesignSnapshotFields): WireModel {
  // The one chain every file the server makes is written from (`lib/export/design-surface.ts`, Phase 26 D-05).
  const { profile, placement, surface } = designSurface(fields);
  const spec = fields.fins ?? DEFAULT_FIN_PLACEMENT_SPEC;
  const fins = placedFins(placement.marks, spec.finSetup, spec.twinTemplate, fields.outline.length, profile.rockerAt);
  return wireModel(surface, wireLines(surface), fins, fields.outline.length, surfaceFacing(surface));
}
