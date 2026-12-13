"use server";

/**
 * The Community Board Shop's three actions on a board (Phase 21, 21-03): a signed-in shaper rates it, reports it, and —
 * the founder alone — hides it.
 *
 * Server Functions are public POST endpoints, so every argument is untrusted and every right is decided here, from the
 * session and the database, never from the browser (D-22): each action awaits `auth()` first; the arguments pass zod
 * before any database call; no signature accepts an owner, a plan or a role. Every statement lives in
 * `lib/db/shop-writes.ts` — this file holds no `db.` call of its own — and `lib/db/shop-writes.test.ts` pins all of it.
 *
 * This file is deliberately NOT in `lib/db/ownership.test.ts`'s walked list (21-RESEARCH.md Pattern 2): a rating and a
 * report act on someone else's board by its id, and the founder's hide updates a board he does not own, so none of them
 * can be scoped to the caller's own rows. The refusals stand in for that: `not-public` for a board outside the Shop,
 * `own-board` for the reader's own, `not-founder` for anyone but the founder.
 *
 * A refusal is a value, never a throw (`ShopRefusal`), so the preview can show the right words.
 *
 * The dev-only stand-in (`lib/shop-stand-in-server.ts`) answers when there is no Clerk user and its cookie plays a
 * signed-in reader — only ever outside a production build with the flag set by `playwright.config.ts` (T-21-03).
 */

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { resolveContactDeliveryForRequest } from "@/lib/contact-server";
import { sendWithResend } from "@/lib/contact/delivery";
import { hideModelById, ratingSummaryOf, reportTargetOf, shopWriteTargetOf, upsertRating } from "@/lib/db/shop-writes";
import { isFounderClaims } from "@/lib/founder";
import { buildReportNotice, SHOP_REPORT_LINK } from "@/lib/shop/report-notice";
import { readShopLogo } from "@/lib/shop-logo-server";
import type { ShopRefusal } from "@/lib/shop/shop-refusal";
import { takeShopReportSlotForRequest } from "@/lib/shop-report-server";
import { standInHideForRequest, standInRateForRequest, standInReportForRequest } from "@/lib/shop-stand-in-server";

const SIGNED_OUT: ShopRefusal = { ok: false, reason: "signed-out" };
const NOT_PUBLIC: ShopRefusal = { ok: false, reason: "not-public" };

const rateInput = z.object({ id: z.uuid(), stars: z.number().int().min(1).max(5) });
const boardInput = z.uuid();

export type RateModelResult = { ok: true; average: number | null; count: number } | ShopRefusal;

export type ReportModelResult = { ok: true; delivered: boolean } | ShopRefusal;

export type HideModelResult = { ok: true } | ShopRefusal;

/** The two pages the Shop stands on, read again so the new figures (and the Shop's order) show. */
function refreshTheShop(): void {
  revalidatePath("/");
  revalidatePath("/shop");
}

/**
 * Rates a board 1 to 5 stars for the signed-in reader (D-06, D-07, D-08): one rating per account per board, changeable
 * any time, never on the reader's own board. Answers the board's fresh plain mean and count, so the line beside the stars
 * updates without a reload.
 */
export async function rateModel(modelId: unknown, stars: unknown): Promise<RateModelResult> {
  const { userId } = await auth();
  if (!userId) {
    const standIn = await standInRateForRequest(modelId, stars);
    if (standIn !== null && standIn.ok) refreshTheShop();
    return standIn ?? SIGNED_OUT;
  }
  const input = rateInput.safeParse({ id: modelId, stars });
  if (!input.success) return NOT_PUBLIC;
  const target = await shopWriteTargetOf(input.data.id, userId);
  if (target === null) return NOT_PUBLIC;
  if (target.own) return { ok: false, reason: "own-board" };
  await upsertRating({ modelId: target.id, userId, stars: input.data.stars });
  const { average, count } = await ratingSummaryOf(target.id);
  refreshTheShop();
  return { ok: true, average, count };
}

/**
 * Reports a board to support@ (D-17, D-28): one plain-text email naming the board — its name, its id, its shaper's
 * display name, the Shop's link and the time — and never the shaper who reported it. Signed in only; five an hour per
 * account (T-21-09). Nothing is written to the database. With no way to send on this server (no Resend key) the answer is
 * `delivered: false`, never a throw; a failed send is logged by `sendWithResend` as its status and error name only.
 */
export async function reportModel(modelId: unknown): Promise<ReportModelResult> {
  const { userId } = await auth();
  if (!userId) return (await standInReportForRequest(modelId)) ?? SIGNED_OUT;
  const id = boardInput.safeParse(modelId);
  if (!id.success) return NOT_PUBLIC;
  // The board is looked up first, so a card that went private under a shaper's thumb (or an id that never was a board)
  // answers "not public" without costing one of their five reports an hour (review WR-04). The limiter still bounds the
  // emails that actually go out, which is what it is for.
  const board = await reportTargetOf(id.data);
  if (board === null) return NOT_PUBLIC;
  if (!takeShopReportSlotForRequest(userId)) return { ok: false, reason: "too-many-reports" };
  // Whether the board's preview shows its maker's logo, worked out afresh here (21-10, D-34): never a flag from the browser.
  const showedLogo = (await readShopLogo(board.id)) !== null;
  const delivery = await resolveContactDeliveryForRequest();
  if (delivery.kind === "none") return { ok: true, delivered: false };
  if (delivery.kind === "stand-in") return { ok: true, delivered: delivery.outcome === "sent" };
  const body = buildReportNotice({
    boardId: board.id,
    boardName: board.name,
    displayName: board.displayName,
    link: SHOP_REPORT_LINK,
    now: new Date(),
    showedLogo,
  });
  const { ok } = await sendWithResend(body, delivery.apiKey, fetch, "Shop report");
  return { ok: true, delivered: ok };
}

/**
 * Hides a board from the Shop — the founder alone (D-17, D-26), re-checked from the session's claims on every call; the
 * browser only ever sees the server's `canHide` boolean. The board stays its owner's, private, its design and name
 * untouched; every copy's `Started from` name is blanked (D-27). One-way by design: the founder un-hides by hand in the
 * database, and the copies' lines do not come back.
 */
export async function hideModel(modelId: unknown): Promise<HideModelResult> {
  const { userId, sessionClaims } = await auth();
  if (!userId) return (await standInHideForRequest(modelId)) ?? SIGNED_OUT;
  if (!isFounderClaims(sessionClaims)) return { ok: false, reason: "not-founder" };
  const id = boardInput.safeParse(modelId);
  if (!id.success) return NOT_PUBLIC;
  await hideModelById(id.data);
  refreshTheShop();
  return { ok: true };
}
