"use server";

/**
 * The Community Board Shop's preview fetch (Phase 21, D-10, D-13): one public board's full design, for the preview's
 * side and bottom drawings and for `Open as a Copy`. Anyone may ask — signed in or not — and the answer is only ever a
 * public, unhidden board's design and its id and name for the copy's `Started from` memory; never an owner.
 *
 * Read-only: this file writes nothing (`lib/db/shop-queries.test.ts` counts no insert, update or delete here). Opening a
 * copy never touches the original — the copy is a new, unsaved board in the browser.
 *
 * Server Functions are reachable by a direct POST, so the id is checked here: a uuid (`boardIdOf`), or a stand-in id that
 * only the dev-only stand-in honours; anything else answers `not-public`, as does a board that is private, hidden, gone
 * or unreadable.
 */

import { boardIdOf } from "@/lib/account/import-designs";
import { parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { readShopBoard } from "@/lib/shop-server";
import type { ShopRefusal } from "@/lib/shop/shop-refusal";
import { shopStandInIdOf } from "@/lib/shop/shop-stand-in";

export type OpenShopBoardResult =
  | { ok: true; fields: DesignSnapshotFields; startedFrom: { id: string; name: string } }
  | ShopRefusal;

export async function openShopBoard(id: unknown): Promise<OpenShopBoardResult> {
  const boardId = boardIdOf(id) ?? shopStandInIdOf(id);
  if (boardId === null) return { ok: false, reason: "not-public" };
  try {
    const row = await readShopBoard(boardId);
    if (row === null) return { ok: false, reason: "not-public" };
    const fields = parseSnapshot(row.snapshot);
    return { ok: true, fields, startedFrom: { id: row.id, name: row.name } };
  } catch (error) {
    console.error(`Shaper: the Shop board ${boardId} could not be opened`, error);
    return { ok: false, reason: "not-public" };
  }
}
