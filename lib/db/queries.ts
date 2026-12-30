/**
 * Plain async read functions — never Server Actions, because reads belong in Server Components
 * (RESEARCH.md Architectural Responsibility Map). `listModels` is called only from
 * app/page.tsx, a Server Component that has already derived `clerkId` itself via `await auth()`;
 * the parameter here is never client-supplied, so this file has nothing resembling a client-sent
 * owner field even though the function does take an identifier — see lib/db/ownership.test.ts's
 * "no caller-supplied owner parameter" check, which this signature is written to satisfy while
 * still scoping every read.
 */

import { desc, eq } from "drizzle-orm";
import { db } from "./client";
import { accountEntitlements, models, userPreferences } from "./schema";
import { parseUnitsPreference } from "@/lib/units-preference";
import { parsePrintRailInstructionsPreference } from "@/lib/print-instructions-preference";
import {
  parseFitDefaultValue,
  parseTipStyleValue,
  type FitDefaultsPreference,
} from "@/lib/fit-defaults-preference";
import { parseHiddenBlankMakersColumn } from "@/lib/blank-makers-preference";
import { parseRackOrderColumn } from "@/lib/models/rack-order";
import { parseStarredBlanksText, type StarredBlank } from "@/lib/starred-blanks-preference";
import { brandFromRow, type StoredBrand } from "@/lib/brand-preference";
import type { BlankVendor } from "@/lib/blanks/vendors";
import type { UnitsSystem } from "@/lib/geometry/units";

export interface ListedModel {
  id: string;
  name: string;
  snapshot: unknown;
  updatedAt: Date;
  /** Whether the shaper has locked this board (quick 261008-lsy); null or false means unlocked. */
  locked: boolean | null;
  /** Phase 21 (D-01): whether the board stands in the Community Board Shop. */
  isPublic: boolean;
  /** Phase 21 (D-17): when the founder hid the board from the Shop; null means not hidden. */
  hiddenAt: Date | null;
  /** Phase 21 (D-12, D-24): the Shop board this one was copied from, by name; null means none. */
  startedFromName: string | null;
}

/**
 * Every saved board for one shaper, newest-touched first (id descending as the tiebreak so the
 * order is stable across renders of the same second).
 *
 * Read-only contract: this function performs a `select` and nothing else — no counters, no
 * last-viewed stamp, no write of any kind — so calling it twice returns the same rows and
 * changes nothing in the database. That also means the rack reflects rows committed as of the
 * page render that called this: a change made to a board from another tab or another device
 * shows up only on the next navigation here. This phase promises no live cross-tab sync.
 */
export async function listModels(clerkId: string): Promise<ListedModel[]> {
  return db.select({
      id: models.id,
      name: models.name,
      snapshot: models.snapshot,
      updatedAt: models.updatedAt,
      locked: models.locked,
      isPublic: models.isPublic,
      hiddenAt: models.hiddenAt,
      startedFromName: models.startedFromName,
    })
    .from(models)
    .where(eq(models.clerkUserId, clerkId))
    .orderBy(desc(models.updatedAt), desc(models.id));
}

/**
 * A shaper's saved units preference, or `null` when the row is missing (no preferences row yet
 * — the account has never had anything written to it) or when its `units` column holds
 * anything outside the two registered systems (a hand-edit, a legacy value, table drift). The
 * value is run through `parseUnitsPreference`'s allow-list rather than trusted as-is, so a junk
 * column value reads as "no choice" and renders Imperial instead of crashing or being honored.
 *
 * Read-only contract, same register as `listModels`: one `select`, no counters, no last-seen
 * stamp, no write of any kind.
 */
export async function readUnitsPreference(clerkId: string): Promise<UnitsSystem | null> {
  const [row] = await db.select({ units: userPreferences.units })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  return parseUnitsPreference(row?.units ?? null);
}

/**
 * A shaper's saved "Include Rail Band Instructions in Print" preference, or `null` when the row
 * is missing or its column holds anything outside a real boolean (a hand-edit, table drift).
 * Follows `readUnitsPreference` exactly — one `select`, run through the allow-list parser,
 * nothing written.
 */
export async function readPrintRailInstructionsPreference(clerkId: string): Promise<boolean | null> {
  const [row] = await db.select({ printRailInstructions: userPreferences.printRailInstructions })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  return parsePrintRailInstructionsPreference(row?.printRailInstructions ?? null);
}

/**
 * A shaper's seven saved fit and tip defaults — Extra Length, Planer Max Depth and Width Margin
 * (the rules that decide which blanks fit, Phase 12 D-10), and the Deck Skin, Nose Tip, Tail Tip
 * and Tip Style a new board starts with — with `null` for each one they haven't chosen. The six
 * numbers are millimetres. A missing row reads as seven nulls; each number column is run through
 * `parseFitDefaultValue`'s allow-list (finite, inside that setting's bounds) and the Tip Style
 * through `parseTipStyleValue` (exactly `pinDeck` or `bottom`), so a hand-edited or drifted value
 * reads as "not chosen" and the standard default shows instead.
 *
 * Selects exactly these seven columns and nothing else — a projection, never the whole row — so
 * this read and the units/print reads above each ask only for the columns they use. The retired
 * Extra Center Thickness column was dropped by migration 0008 (D-19, quick task 260927-qrn).
 *
 * Read-only contract, same register as `listModels`: one `select`, no counters, no last-seen
 * stamp, no write of any kind.
 */
export async function readFitDefaultsPreference(clerkId: string): Promise<FitDefaultsPreference> {
  const [row] = await db.select({
      extraLengthMm: userPreferences.extraLengthMm,
      planerMaxDepthMm: userPreferences.planerMaxDepthMm,
      widthMarginMm: userPreferences.widthMarginMm,
      deckSkinMm: userPreferences.deckSkinMm,
      noseTipThicknessMm: userPreferences.noseTipThicknessMm,
      tailTipThicknessMm: userPreferences.tailTipThicknessMm,
      tipStyle: userPreferences.tipStyle,
    })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  return {
    extraLength: parseFitDefaultValue("extraLength", row?.extraLengthMm ?? null),
    planerMaxDepth: parseFitDefaultValue("planerMaxDepth", row?.planerMaxDepthMm ?? null),
    widthMargin: parseFitDefaultValue("widthMargin", row?.widthMarginMm ?? null),
    deckSkin: parseFitDefaultValue("deckSkin", row?.deckSkinMm ?? null),
    noseTipThickness: parseFitDefaultValue("noseTipThickness", row?.noseTipThicknessMm ?? null),
    tailTipThickness: parseFitDefaultValue("tailTipThickness", row?.tailTipThicknessMm ?? null),
    tipStyle: parseTipStyleValue(row?.tipStyle ?? null),
  };
}

/**
 * The blank makers a shaper has switched off in the gear menu's BLANK MAKERS tick boxes (quick task
 * 260926-wmf), or `null` when the row is missing or they have never chosen — which the app shows as
 * every maker on. The column's JSON text is run through `parseHiddenBlankMakersColumn`'s allow-list,
 * so a hand-edited or drifted value keeps only makers the app knows, and malformed text (or a value
 * hiding every maker) reads as "not chosen".
 *
 * Selects exactly this one column and nothing else, so the reads above never ask for it and this
 * one never asks for theirs.
 *
 * Read-only contract, same register as `listModels`: one `select`, no counters, no last-seen
 * stamp, no write of any kind.
 */
export async function readBlankMakersPreference(clerkId: string): Promise<BlankVendor[] | null> {
  const [row] = await db.select({ hiddenBlankMakers: userPreferences.hiddenBlankMakers })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  return parseHiddenBlankMakersColumn(row?.hiddenBlankMakers ?? null);
}

/**
 * The shaper's own order of their saved boards on the Board Rack (Phase 15, D-03), or `null` when
 * the row is missing or they have never arranged it — which the rack shows as today's automatic
 * order. The column's JSON text is run through `parseRackOrderColumn`'s allow-list, so a drifted or
 * hand-edited value keeps only well-formed ids, and malformed text reads as "not arranged".
 *
 * Selects exactly this one column and nothing else, so the reads above never ask for it and this
 * one never asks for theirs.
 *
 * Read-only contract, same register as `listModels`: one `select`, no counters, no last-seen
 * stamp, no write of any kind.
 */
export async function readRackOrder(clerkId: string): Promise<string[] | null> {
  const [row] = await db.select({ rackOrder: userPreferences.rackOrder })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  return parseRackOrderColumn(row?.rackOrder ?? null);
}

/**
 * The blanks a shaper starred in ROCKER's PICK A BLANK popup (quick task 261016-usz, D-03), as
 * `[maker, name]` pairs in starring order. The column's JSON text is run through
 * `parseStarredBlanksText`'s allow-list, so a missing row, a null column (never starred on this
 * account) or malformed text all read as no stars, and a drifted value keeps only well-formed pairs.
 * A failed read is NOT turned into "no stars" here — it throws, and `lib/starred-blanks-server.ts`
 * reports it as unreadable (P-3).
 *
 * Selects exactly this one column and nothing else, so the reads above never ask for it and this
 * one never asks for theirs.
 *
 * Read-only contract, same register as `listModels`: one `select`, no counters, no last-seen
 * stamp, no write of any kind.
 */
export async function readStarredBlanksPreference(clerkId: string): Promise<StarredBlank[]> {
  const [row] = await db.select({ starredBlanks: userPreferences.starredBlanks })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  return parseStarredBlanksText(row?.starredBlanks ?? null);
}

/**
 * A premium shaper's own brand (Phase 19, D-06): their logo, its size, its layout and the five lines,
 * and their optional wall logo for the 3D bay with its size (plan 19-09, D-26), read through
 * `brandFromRow`'s allow-list, so a missing row reads as the empty brand and only a real
 * PNG logo of the stored size ever comes back out, paper or wall (T-19-08, T-19-42). A failed read is NOT turned into "no
 * brand" here — it throws, and `lib/brand-server.ts` reports it as unreadable (P-3).
 *
 * Called only for a premium account, with the session's own `userId` (D-05, T-19-09). Selects
 * exactly the twelve brand columns and nothing else — no other read selects the logo, and this one
 * never asks for the other settings.
 *
 * Read-only contract, same register as `listModels`: one `select`, no counters, no last-seen
 * stamp, no write of any kind.
 */
export async function readBrandPreference(clerkId: string): Promise<StoredBrand> {
  const rows = await db.select({
    brandLogo: userPreferences.brandLogo,
    brandLogoWidth: userPreferences.brandLogoWidth,
    brandLogoHeight: userPreferences.brandLogoHeight,
    brandLayout: userPreferences.brandLayout,
    brandName: userPreferences.brandName,
    brandPhone: userPreferences.brandPhone,
    brandAddress1: userPreferences.brandAddress1,
    brandAddress2: userPreferences.brandAddress2,
    brandContact: userPreferences.brandContact,
    brandWallLogo: userPreferences.brandWallLogo,
    brandWallLogoWidth: userPreferences.brandWallLogoWidth,
    brandWallLogoHeight: userPreferences.brandWallLogoHeight,
  })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId))
    .limit(1);
  return brandFromRow(rows[0]);
}

/**
 * A shaper's own display name (Phase 21, D-04, D-22): the name their public boards are credited with, or `null` when
 * they have none — no preferences row, an empty column, or anything that is not text. Empty is the default and means
 * no credit is shown anywhere.
 *
 * Called by `lib/community-server.ts` and by the writes that put a board in the Shop (`saveModel`, `duplicateModel`,
 * `setModelPublic`, `importMyDesigns`; quick 261215-s5k), always with the session's own `userId`, so the settings field
 * shows the shaper their own name and nobody else's. Selects exactly the one column. Read-only contract, same register as
 * `readUnitsPreference`: one `select`, nothing written.
 */
export async function readDisplayNamePreference(clerkId: string): Promise<string | null> {
  const [row] = await db.select({ displayName: userPreferences.displayName })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  const value = row?.displayName;
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/**
 * A shaper's saved `Show my logo in the Shop` switch (Phase 21, plan 21-10, D-31), or `null` when the row is missing or
 * the column was never set (both read as on, `brandInShopOf`). Follows `readPrintRailInstructionsPreference`: one
 * `select` of one column, nothing written.
 */
export async function readBrandInShopPreference(clerkId: string): Promise<boolean | null> {
  const [row] = await db.select({ brandInShop: userPreferences.brandInShop })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  const value = row?.brandInShop;
  return typeof value === "boolean" ? value : null;
}

/**
 * An account's own record of its tier (Phase 25): the grant's tier text and its end date, and (Phase 29) what the app
 * last read from Stripe about the account's paid plan: its tier text, Stripe's word for its state, when the paid time
 * ends, when a cancelled plan stops and when a card first failed, and (Phase 30) the launch moment that makes an
 * account an early user. `null` when the account has no row (every free account that never started a checkout and is
 * no early user), and (30-REVIEW WR-01) what the stored plan really charges, in cents, which is how the reader tells a
 * plan bought in the free month from one paid for before the launch moment. One `select` of the nine columns the
 * reader needs, scoped to the account, nothing written. What the texts, dates and the figure mean is
 * `lib/entitlements/reader.ts`'s decision, not this read's. A
 * database error is left to propagate, so the caller can say the tier is unreadable instead of quietly treating the
 * account as free (`lib/entitlements-server.ts`).
 */
export async function readAccountEntitlement(clerkId: string): Promise<{
  grantTier: string | null;
  grantEndsAt: Date | null;
  paidTier: string | null;
  paidStatus: string | null;
  paidPeriodEnd: Date | null;
  paidCancelAt: Date | null;
  pastDueSince: Date | null;
  foundingLaunchAt: Date | null;
  paidAmountCents: number | null;
} | null> {
  const [row] = await db
    .select({
      grantTier: accountEntitlements.grantTier,
      grantEndsAt: accountEntitlements.grantEndsAt,
      paidTier: accountEntitlements.paidTier,
      paidStatus: accountEntitlements.paidStatus,
      paidPeriodEnd: accountEntitlements.paidPeriodEnd,
      paidCancelAt: accountEntitlements.paidCancelAt,
      pastDueSince: accountEntitlements.pastDueSince,
      foundingLaunchAt: accountEntitlements.foundingLaunchAt,
      paidAmountCents: accountEntitlements.paidAmountCents,
    })
    .from(accountEntitlements)
    .where(eq(accountEntitlements.clerkUserId, clerkId))
    .limit(1);
  if (!row) return null;
  return {
    grantTier: row.grantTier,
    grantEndsAt: row.grantEndsAt,
    paidTier: row.paidTier,
    paidStatus: row.paidStatus,
    paidPeriodEnd: row.paidPeriodEnd,
    paidCancelAt: row.paidCancelAt,
    pastDueSince: row.pastDueSince,
    foundingLaunchAt: row.foundingLaunchAt,
    paidAmountCents: row.paidAmountCents,
  };
}

/**
 * What an account's own paid plan is and what it really charges (Phase 30, plan 30-07): its tier text, whether it bills
 * by the month or the year, Stripe's word for its state, its dates, and the amount in cents. `null` when the account has
 * no row. One `select` of seven columns, scoped to the account, nothing written. Asked only by the pricing page, and only
 * for a shaper whose plan is paid for, so the card of their own plan can show the price they pay
 * (`resolvePaidPrice` in `lib/early-user-server.ts`). A database error is left to propagate.
 */
export async function readPaidPlanFacts(clerkId: string): Promise<{
  paidTier: string | null;
  paidInterval: string | null;
  paidStatus: string | null;
  paidPeriodEnd: Date | null;
  paidCancelAt: Date | null;
  pastDueSince: Date | null;
  paidAmountCents: number | null;
} | null> {
  const [row] = await db
    .select({
      paidTier: accountEntitlements.paidTier,
      paidInterval: accountEntitlements.paidInterval,
      paidStatus: accountEntitlements.paidStatus,
      paidPeriodEnd: accountEntitlements.paidPeriodEnd,
      paidCancelAt: accountEntitlements.paidCancelAt,
      pastDueSince: accountEntitlements.pastDueSince,
      paidAmountCents: accountEntitlements.paidAmountCents,
    })
    .from(accountEntitlements)
    .where(eq(accountEntitlements.clerkUserId, clerkId))
    .limit(1);
  return row ?? null;
}
