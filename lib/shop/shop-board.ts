/**
 * A Community Board Shop card's record (Phase 21, D-14, D-15): what the server hands the browser for each board on the
 * shelf and on `/shop`. Built from the public read's rows by `shopCardsFromRows`, on the server.
 *
 * A card carries the board's stored outline (about 225 bytes — the browser draws the lying board from it with
 * `buildOutline` + `outlineTileArt`), its four numbers (`summary`, worked out by the rack's own `rackBoardFigures`, so a
 * Shop card and a rack card quote one litres figure), its rating and a display name — never the snapshot, never an
 * owner. The preview fetches the full board by id when it opens.
 *
 * A row whose snapshot will not parse, or whose figures cannot be worked out, is dropped and logged by id only — the
 * rack's own rule (`rackModelsAndDrops`): one bad board never takes the Shop down.
 *
 * Pure: no React, browser or database import (the row type is a type only).
 */

import type { BrandLogo } from "@/lib/brand-preference";
import type { OutlineSpec } from "@/lib/geometry/board";
import { designFinPlacement, type DesignSummary } from "@/lib/geometry/design";
import type { FinMark } from "@/lib/geometry/fins";
import type { ShopRow } from "@/lib/db/shop-queries";
import { parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { rackBoardFigures } from "@/lib/models/rack-models";

/**
 * One fin on a card's board: FINS' own line from the trailing dot to the leading dot, in millimetres off the tail and
 * across from the stringer (signed, so a left fin and a right fin are told apart). The four numbers a card needs to draw
 * the fin and nothing more (sketch 024, round five: "Cards need fins").
 */
export type ShopCardFin = Pick<FinMark, "offTail" | "lateral" | "leadingOffTail" | "leadingLateral">;

/** One board on a Shop card. */
export interface ShopCard {
  id: string;
  name: string;
  outline: OutlineSpec;
  summary: DesignSummary;
  /** The board's fins as FINS places them (`designFinPlacement`), for the card's standing board. */
  fins: ShopCardFin[];
  ratingAverage: number | null;
  ratingCount: number;
  /** The reader's own stars on this board, or null. */
  myStars: number | null;
  copyCount: number;
  startedFromName: string | null;
  displayName: string | null;
  /** When the board was last saved, as an ISO string. */
  updatedAt: string;
  /** Whether the reader owns this board. */
  own: boolean;
}

/**
 * One board's preview, as `openShopBoard` answers it (D-10, D-30, D-33): the full design, the id and name a copy remembers
 * as `Started from`, and — only for a Pro owner who has a logo and left `Show my logo in the Shop` on — that owner's
 * paper logo, already through the order form's allow-list on the server. Never the owner's id. The cards (`ShopCard`)
 * never carry a logo.
 */
export interface ShopBoardPreview {
  fields: DesignSnapshotFields;
  startedFrom: { id: string; name: string };
  logo?: BrandLogo | null;
}

/** Who is looking, as the browser may know it: two booleans, never a claim. */
export interface ShopViewer {
  signedIn: boolean;
  /** Only the founder can hide or unhide a board (D-17, D-26; quick 261213-363). */
  canHide: boolean;
}

/** The home shelf's read: the cards and how many boards stand in the Shop, or a failure. */
export type ShopRead = { ok: true; cards: ShopCard[]; total: number; viewer: ShopViewer } | { ok: false };

/** One `/shop` page's read. */
export type ShopPageRead =
  | { ok: true; cards: ShopCard[]; total: number; page: number; pages: number; viewer: ShopViewer }
  | { ok: false };

/**
 * The founder's Hidden boards section's read (quick 261213-363): the hidden boards as the Shop's own cards, or a failure.
 * Anyone but the founder is never handed this at all — the server answers null for them — so a failure here says nothing to
 * anybody else.
 */
export type ShopHiddenRead = { ok: true; cards: ShopCard[]; viewer: ShopViewer } | { ok: false };

/**
 * The rows as cards, in their order, less any row that cannot be drawn. A Shop board is read with no Tip Style of the
 * owner's: a Phase 11 blank on it is carried over as Pin deck (the owner's preference is not the reader's business).
 */
export function shopCardsFromRows(
  rows: readonly ShopRow[],
  log: (message: string, error: unknown) => void = (message, error) => console.error(message, error),
): ShopCard[] {
  return rows.flatMap((row) => {
    try {
      const fields = parseSnapshot(row.snapshot);
      const { summary } = rackBoardFigures(fields);
      const card: ShopCard = {
        id: row.id,
        name: row.name,
        outline: fields.outline,
        summary,
        fins: designFinPlacement(fields).marks.map(({ offTail, lateral, leadingOffTail, leadingLateral }) => ({
          offTail,
          lateral,
          leadingOffTail,
          leadingLateral,
        })),
        ratingAverage: row.ratingAverage,
        ratingCount: row.ratingCount,
        myStars: row.myStars,
        copyCount: row.copyCount,
        startedFromName: row.startedFromName,
        displayName: row.displayName,
        updatedAt: row.updatedAt.toISOString(),
        own: row.own,
      };
      return [card];
    } catch (error) {
      log(`Shaper: dropped unreadable Shop board ${row.id}`, error);
      return [];
    }
  });
}
