/**
 * What the pricing page's three cards and its table say, worked out from the tier table (Phase 27, BILL-01, D-03). Move a
 * feature to another tier in `lib/entitlements/tier-table.ts` and its tick and its card's bullet move here with it, with
 * no word retyped, so the page can never promise what a tier does not give.
 *
 * This file holds the shape only: which bullets and rows there are, in what order, and which features each one stands
 * for. The words are in `pricing-copy.ts`, found by the same keys.
 *
 * - A bullet sits on the card of the lowest tier that has all of its features. A bullet with no feature is always free
 *   and sits on the free tier's card.
 * - A row is ticked for every tier that has all of its features. If a row's features come to stand on different tiers,
 *   the row parts into one row per feature, so a tick is never half true.
 * - The board counts come from the table's limits.
 *
 * Pure: it imports only the tier table, so a test hands it a table with something moved and watches the page follow. Its
 * answer is plain data, which the server hands to the page.
 */

import {
  FEATURES,
  LIMITS,
  TIER_IDS,
  TIER_NAMES,
  TIER_PRICE_CENTS,
  type FeatureId,
  type PaidTierId,
  type TierId,
} from "@/lib/entitlements/tier-table";

/** Paying by the month or by the year: the page's one switch. */
export type PricingInterval = "month" | "year";

type FeatureTable = Readonly<Record<FeatureId, TierId>>;
type LimitTable = Readonly<Record<TierId, Readonly<{ savedBoards: number; privateBoards: number }>>>;

/** What a tier gives in saved boards: how many, how many of them private, and whether a new one starts private. */
export interface PricingBoards {
  saved: number;
  private: number;
  startPrivate: boolean;
}

interface BulletSource {
  key: string;
  /** The features the bullet names. None: always free. */
  features: readonly FeatureId[];
  /** Set on a bullet that says this tier's own board counts; it always sits on that tier's card. */
  boardsOf?: TierId;
  /** Left off the free card once the free tier has this feature, because the bullet would then be untrue. */
  unlessFreeHas?: FeatureId;
}

/** The cards' bullets, in the order a card lists them. */
export const PRICING_BULLETS = [
  { key: "screens", features: [] },
  { key: "makers", features: [] },
  { key: "boards-free", features: [], boardsOf: "free" },
  // The free order form carries our small line.
  { key: "prints", features: [], unlessFreeHas: "order-form-clean" },
  { key: "full-size", features: ["full-size-printing"] },
  { key: "boards-low", features: [], boardsOf: "low" },
  { key: "photo", features: ["photo-trace"] },
  { key: "brd", features: ["brd-export", "brd-open"] },
  { key: "order-form-clean", features: ["order-form-clean"] },
  { key: "cad", features: ["step-export", "dxf-export"] },
  { key: "long-sheet", features: ["long-sheet"] },
  { key: "logo", features: ["branding", "shop-logo"] },
  { key: "boards-high", features: [], boardsOf: "high" },
] as const satisfies readonly BulletSource[];

export type PricingBulletKey = (typeof PRICING_BULLETS)[number]["key"];

/** The table's groups, in order. */
export const PRICING_GROUPS = ["designing", "boards", "printing", "files", "brand"] as const;

export type PricingGroupKey = (typeof PRICING_GROUPS)[number];

/** A word a cell can read, in place of a tick: how a new board starts, and how the order form prints. */
export type PricingWord = "public" | "private" | "with-line" | "clean" | "logo";

/** One cell of the table: the tier has it, does not have it, or a short value. */
export type PricingCell =
  | { kind: "tick" }
  | { kind: "blank" }
  | { kind: "count"; count: number }
  /** How many saved boards may be private, beside how many may be saved at all. */
  | { kind: "private-count"; count: number; saved: number }
  | { kind: "word"; word: PricingWord };

/** Every row the table can draw, the parted ones included. */
export type PricingRowKey =
  | "screens"
  | "makers"
  | "board-files"
  | "brd-preview"
  | "photo"
  | "saved-boards"
  | "private-boards"
  | "new-boards"
  | "overview-sheet"
  | "order-form"
  | "full-size"
  | "full-size-rail"
  | "long-sheet"
  | "brd-export"
  | "brd-open"
  | "cad"
  | "step"
  | "dxf"
  | "logo-order-form"
  | "logo-places"
  | "logo-bay"
  | "logo-shop";

interface RowSource {
  key: PricingRowKey;
  group: PricingGroupKey;
  /** The features the row stands for. None: always free. */
  features: readonly FeatureId[];
  /** A row that reads a value rather than a tick. */
  reads?: "saved" | "private" | "start" | "order-form";
  /** The row's own key for each feature, for when its features stand on different tiers. */
  parts?: Partial<Record<FeatureId, PricingRowKey>>;
}

/** The table's rows, in order. */
export const PRICING_ROWS: readonly RowSource[] = [
  { key: "screens", group: "designing", features: [] },
  { key: "makers", group: "designing", features: [] },
  { key: "board-files", group: "designing", features: [] },
  { key: "brd-preview", group: "designing", features: [] },
  { key: "photo", group: "designing", features: ["photo-trace"] },
  { key: "saved-boards", group: "boards", features: [], reads: "saved" },
  { key: "private-boards", group: "boards", features: ["private-boards"], reads: "private" },
  { key: "new-boards", group: "boards", features: ["private-by-default"], reads: "start" },
  { key: "overview-sheet", group: "printing", features: [] },
  { key: "order-form", group: "printing", features: ["order-form-clean", "branding"], reads: "order-form" },
  { key: "full-size", group: "printing", features: ["full-size-printing"] },
  { key: "full-size-rail", group: "printing", features: ["full-size-printing"] },
  { key: "long-sheet", group: "printing", features: ["long-sheet"] },
  { key: "brd-export", group: "files", features: ["brd-export"] },
  { key: "brd-open", group: "files", features: ["brd-open"] },
  { key: "cad", group: "files", features: ["step-export", "dxf-export"], parts: { "step-export": "step", "dxf-export": "dxf" } },
  { key: "logo-order-form", group: "brand", features: ["branding"] },
  { key: "logo-places", group: "brand", features: ["branding", "shop-logo"], parts: { branding: "logo-bay", "shop-logo": "logo-shop" } },
];

export interface PricingBullet {
  key: PricingBulletKey;
  /** The tier's board counts, on the one bullet of each card that says them. */
  boards?: PricingBoards;
}

export interface PricingCardModel {
  tier: TierId;
  name: string;
  /** The two prices in US cents; null for the free tier. */
  cents: { month: number; year: number } | null;
  /** The name of the tier below, whose contents this one adds to; null for the free tier. */
  below: string | null;
  bullets: PricingBullet[];
}

export interface PricingRow {
  key: PricingRowKey;
  features: FeatureId[];
  cells: Record<TierId, PricingCell>;
}

export interface PricingModel {
  cards: PricingCardModel[];
  groups: { key: PricingGroupKey; rows: PricingRow[] }[];
}

const isPaid = (tier: TierId): tier is PaidTierId => tier !== "free";

/** The pricing page for a tier table and its board limits: the app's own, unless a test hands it another. */
export function buildPricingModel(features: FeatureTable = FEATURES, limits: LimitTable = LIMITS): PricingModel {
  const rank = (tier: TierId) => TIER_IDS.indexOf(tier);
  const has = (tier: TierId, feature: FeatureId) => rank(tier) >= rank(features[feature]);
  const hasAll = (tier: TierId, wanted: readonly FeatureId[]) => wanted.every((feature) => has(tier, feature));
  const eachTier = (cell: (tier: TierId) => PricingCell): Record<TierId, PricingCell> => ({
    free: cell("free"),
    low: cell("low"),
    high: cell("high"),
  });

  const boards = (tier: TierId): PricingBoards => ({
    saved: limits[tier].savedBoards,
    private: has(tier, "private-boards") ? limits[tier].privateBoards : 0,
    startPrivate: has(tier, "private-by-default"),
  });

  const cardOf = (bullet: BulletSource): TierId | null => {
    if (bullet.boardsOf) return bullet.boardsOf;
    if (bullet.unlessFreeHas && has("free", bullet.unlessFreeHas)) return null;
    return TIER_IDS.find((tier) => hasAll(tier, bullet.features)) ?? null;
  };

  const readCell = (reads: NonNullable<RowSource["reads"]>, tier: TierId): PricingCell => {
    const counts = boards(tier);
    switch (reads) {
      case "saved":
        return { kind: "count", count: counts.saved };
      case "private":
        return { kind: "private-count", count: counts.private, saved: counts.saved };
      case "start":
        return { kind: "word", word: counts.startPrivate ? "private" : "public" };
      case "order-form":
        if (!has(tier, "order-form-clean")) return { kind: "word", word: "with-line" };
        return { kind: "word", word: has(tier, "branding") ? "logo" : "clean" };
    }
  };

  const rowsFrom = (row: RowSource): PricingRow[] => {
    const { reads, parts } = row;
    if (reads) return [{ key: row.key, features: [...row.features], cells: eachTier((tier) => readCell(reads, tier)) }];
    const ticks = (wanted: readonly FeatureId[]) => eachTier((tier) => ({ kind: hasAll(tier, wanted) ? "tick" : "blank" }));
    const parted = new Set(row.features.map((feature) => features[feature])).size > 1;
    if (!parted) return [{ key: row.key, features: [...row.features], cells: ticks(row.features) }];
    return row.features.map((feature) => ({ key: parts?.[feature] ?? row.key, features: [feature], cells: ticks([feature]) }));
  };

  return {
    cards: TIER_IDS.map((tier, at) => ({
      tier,
      name: TIER_NAMES[tier],
      cents: isPaid(tier) ? { ...TIER_PRICE_CENTS[tier] } : null,
      below: at === 0 ? null : TIER_NAMES[TIER_IDS[at - 1]],
      bullets: PRICING_BULLETS.filter((bullet) => cardOf(bullet) === tier).map((bullet: BulletSource & { key: PricingBulletKey }) =>
        bullet.boardsOf ? { key: bullet.key, boards: boards(tier) } : { key: bullet.key },
      ),
    })),
    groups: PRICING_GROUPS.map((key) => ({
      key,
      rows: PRICING_ROWS.filter((row) => row.group === key).flatMap(rowsFrom),
    })),
  };
}
