/**
 * Drizzle schema. There is deliberately no local `users` table: Clerk is the source of truth
 * for identity, and nothing here duplicates it — every table below is keyed by the Clerk user
 * id rather than owning an identity row of its own (RESEARCH.md Alternatives, assumption A2).
 *
 * `models` holds one row per saved board. The `snapshot` column holds the full serialized
 * `DesignSnapshot` (lib/models/design-snapshot.ts) — outline, rails, fins, volume,
 * finsImportTemplate, boardName, finSystem, wrapped with a version number. This file only
 * describes storage shape; it never validates or interprets that JSON — that boundary lives
 * entirely in lib/models/design-snapshot.ts. The nullable `locked` column (quick 261008-lsy) is a
 * setting about the saved record, not the design: it never touches `snapshot`.
 *
 * `userPreferences` (05-02, extended 08-02) holds one row per shaper for account-level
 * settings — the units system (Imperial/Metric, UNIT-03) and, from Phase 8, whether to include
 * the Rail Band Instructions sheet when printing (PRNT-05). Unlike `models`, `clerkUserId` here
 * is the **primary key**, not just an indexed column: a shaper has exactly one preferences row,
 * so a write is a natural upsert rather than an insert-many. Both `units` and
 * `printRailInstructions` are **nullable on purpose** — "this shaper hasn't chosen yet" is a
 * real, distinct state from an explicit choice (D-10 for units, D-07/Pitfall 3 for the print
 * toggle), and each column has to be able to say so; neither carries a `.notNull()` or a
 * `.default()`. This is not a users table by another name: it holds per-user *preferences*, not
 * identity — Clerk still owns that.
 *
 * Phase 11 (D-09) adds five more columns to the same row: the shaper's fit and tip defaults —
 * Extra Length, Extra Center Thickness and Width Margin (the three rules that decide which real
 * blanks a board fits into, D-04/D-05), and the Nose and Tail Tip thicknesses a new board starts
 * from. All five are millimetres, stored as `double precision`, and all five are nullable with no
 * default for the same reason as `units`: "this shaper hasn't chosen" is a real state, and the app
 * shows the standard default until they do. Phase 12 (D-10) retired Extra Center Thickness, and
 * migration 0008 (quick task 260927-qrn, D-19) dropped its column, so four of those five remain.
 * Every read of these columns goes through
 * `lib/fit-defaults-preference.ts`'s allow-list, and every read of this table selects only the
 * columns it needs — so the existing units and print reads never ask for a column that a
 * not-yet-migrated database doesn't have. Quick task 260926-wmf adds one more nullable text column,
 * `hidden_blank_makers`: the blank makers a shaper has switched off, read through
 * `lib/blank-makers-preference.ts`'s allow-list. Quick task 261016-usz adds another, `starred_blanks`:
 * the blanks a shaper starred in ROCKER's PICK A BLANK popup, read through
 * `lib/starred-blanks-preference.ts`'s allow-list.
 *
 * `blanks` (Phase 11) holds the four vendor foam-blank catalogues — one row per blank, public
 * catalogue data that belongs to no shaper, so it has no owner column at all and is read through
 * its own file (`lib/db/blanks.ts`), never through the owner-scoped `queries.ts`. It stores the
 * catalogue's RAW stations only (R8): each station exactly as the catalogue printed it, converted
 * once to millimetres by the tested reader, with `null` for a cell the catalogue left empty (never
 * 0). Nothing interpolated is ever stored — curves through the stations are drawn on top of these
 * rows, so the curve method can change without re-seeding. The stations live in ONE `jsonb` column
 * rather than a normalised stations table: a board's chosen blank is copied into the board by value
 * (D-01), and a jsonb list makes that copy a straight object copy, while also making per-station
 * columns (`t12`, `n6`, …) impossible — blanks carry anywhere from 5 to 15 stations. Unique on
 * (vendor, name) so the seed can upsert. Filled by `scripts/seed-blanks.ts` from the committed CSVs
 * under `db/seed/blanks/`.
 *
 * `userBlanks` (quick 261016-mkb, 2026-10-16) holds the blanks a shaper has saved as their own: a
 * catalogue blank with its rocker as ordered from the maker. The founder's decision: "it should not
 * replace the natural rocker blank, but essentially add a new blank to our catalogue". One row per
 * saved blank, keyed like `models` (uuid id, indexed `clerk_user_id`): the base blank's catalogue
 * rows BY VALUE in `copy`, exactly as a board keeps its blank (D-01), and the rocker as ordered in
 * `rocker`. Private to the shaper — never the makers' `blanks` table, which stays the printed
 * figures. Every read goes through `lib/saved-blanks-preference.ts`'s strict reader; every write
 * through `app/actions/user-blanks.ts`, scoped to the session's own id.
 *
 * `accountEntitlements` (Phase 25, migration 0021) is the app's own account record: which tier an account has been
 * granted, and where the grant came from. One row per account that holds a grant, keyed by `clerk_user_id` as the
 * primary key like `userPreferences`; an account with no row is a free account. `grant_tier` is `low` or `high`,
 * `grant_source` says where it came from (`hand-mark`: moved from the Pro mark the founder used to set by hand in
 * Clerk, D-08; `site-owner`: the site owner's own account, D-10) and `grant_ends_at` is null for a grant with no end
 * date. All three are text or a timestamp with the allow-list in code (`lib/entitlements/tier-table.ts`), never a CHECK,
 * so a later phase can add a value without widening a constraint in production. Later phases add their own columns
 * beside these (billing in Phase 29, the founding shapers' months in Phase 30) and write only those, so no writer can
 * overwrite another's. It has three readers: `readAccountEntitlement` in `lib/db/queries.ts` (called by
 * `lib/entitlements-server.ts` alone, for a signed-in account's own tier), the left join that brings back a board
 * owner's tier for the Shop logo (`lib/db/shop-logo-queries.ts`), and the founder's move script
 * (`scripts/move-hand-marks.ts`), which also writes it (it adds rows, and removes them only on `--remove-unmarked`).
 * The check script `scripts/check-preference-columns.ts` reads its column names. A row is deleted with its account
 * (`lib/db/account-deletion.ts`).
 *
 * `proFileEvents` (Phase 26, migration 0022) counts the Pro files the server made for a signed-in shaper: one row per
 * file that was really made and handed over (a STEP file, a 3D .dxf, a One Long Sheet or a .brd), with whose it was,
 * which kind, and when. It exists for one rule, the founder's 25 files an hour (D-08): before a file is made the server
 * counts the account's rows of the last hour, and after it is made adds one and drops that account's rows older than a
 * day, so the table never grows past a day of files per shaper. It holds no board and no file. The kinds allowed in
 * `kind` live in code (`PRO_FILE_KINDS` in `lib/pro-files/protocol.ts`), never in a CHECK, so a later kind needs no
 * constraint widened in production. Its one index serves the hourly count: an account's rows, newest first. It is
 * read and written only through `lib/pro-files/cap-store.ts`, and a shaper's rows are deleted with their account
 * (`lib/db/account-deletion.ts`).
 *
 * Billing (Phase 29, migration 0023) adds eleven columns to `accountEntitlements`, beside the grant's and all nullable:
 * the account's one Stripe customer (`stripe_customer_id`, unique, so a customer belongs to one account), the plan
 * Stripe holds for it (`stripe_subscription_id`), and what the app last read from Stripe about that plan: its tier
 * (`paid_tier`, `low` or `high`), whether it bills by the month or the year (`paid_interval`), Stripe's own word for its
 * state (`paid_status`), when the paid time ends (`paid_period_end`), when a cancelled plan stops (`paid_cancel_at`),
 * when a card first failed (`past_due_since`), when a refund was noticed (`refunded_at`), when Stripe was last asked
 * (`billing_synced_at`) and how many plans Stripe held as live at that moment (`paid_plan_count`: more than one is a
 * mistake the founder is told about). Billing writes only these eleven columns, through `lib/db/billing-writes.ts`, and
 * never the grant's; the grant's writers never write these. What the facts mean for a shaper is decided in one place,
 * `paidStanding` in `lib/entitlements/reader.ts`, at the moment a page asks, so no job has to run when paid time ends.
 * The texts are allow-listed in code, never in a CHECK.
 *
 * The early users' reward (Phase 30, migration 0024) adds two more columns to `accountEntitlements`, both nullable.
 * `founding_launch_at` is the launch moment, and holding one is what makes an account an early user: the free month and
 * the 60 days of half price are both worked out from it, in one place (`lib/entitlements/founding.ts`), at the moment a
 * page asks. It is written only by the early users' script the founder runs (plan 30-05), never by a page, a Server
 * Action or billing, and an account with none is simply not an early user. `paid_amount_cents` is what the plan really
 * charges each period, as last read from Stripe, so a half-price plan can be told from a full-price one; billing writes
 * it beside its other facts and writes nothing else of these two.
 *
 * `billingConsents` (Phase 29, migration 0023, D-01) is the record of what a shaper agreed to before going to Stripe's
 * checkout: one row per press of the agreement window's button, written before any request to Stripe, holding the
 * account, when, whether it was a new plan or a move up (`kind`: `new` or `move-up`), the plan's tier, monthly or yearly,
 * the price in cents and its currency, the version of the words and the exact words shown. `checkout_session_id` is
 * filled in once Stripe has made the checkout. THESE ROWS ARE KEPT WHEN THE ACCOUNT IS DELETED: California asks a seller
 * to keep proof of consent for three years, or one year after the plan ends if that is longer (D-01), and the privacy
 * page already says records kept for legal reasons stay. So this is the one table with a `clerk_user_id` column that
 * `lib/db/account-deletion.ts` leaves alone, by a named exception in its test. Its index serves the count of an
 * account's rows in the last hour (ten an hour at most). Written only through `lib/db/billing-writes.ts`.
 *
 * `planChoices` (Phase 32, migration 0025, D-11) keeps what a shaper chose in the choose-a-plan window, at their first
 * signed-in visit after plans started: one row per account, keyed by `clerk_user_id` as the primary key, so nobody is
 * asked twice. It holds the choice as a short word, whether they were asked as an early user, which version of the
 * window's words they were shown, and when. The row is written once and never changed. IT DECIDES NOTHING: no rule
 * about what an account may open reads it, and an early user who never chooses has the same free month. The allowed
 * choices live in `lib/db/plan-choice-writes.ts`, never in a CHECK, and that file holds its only reads and writes. The
 * row is deleted with its account (`lib/db/account-deletion.ts`).
 *
 * `emailAnswers` (Phase 32, migration 0025, D-12) keeps each answer to "may we email you news and offers?": one row per
 * answer that changed something, so the newest row is what holds now and the older ones show every change of mind. A
 * row holds the account, when, yes or no, where it was given (the choose-a-plan window or App Default Settings), the
 * version of the words and the exact words shown, so a yes can be proved later. No row is ever changed. It has nothing
 * to do with what an account may open either. The two places live in `lib/db/plan-choice-writes.ts`, never in a CHECK,
 * with its only reads and writes. Its index serves the newest answer of an account. Unlike `billingConsents`, these
 * rows are NOT kept once the account is gone: they are deleted with it (`lib/db/account-deletion.ts`).
 */

import type { BlankCurves, BlankRecord, BlankRockerOption, BlankStation } from "@/lib/geometry/blank";
import type { BlankRockerSpec } from "@/lib/geometry/custom-rocker";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const models = pgTable(
  "models",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull(),
    name: text("name").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    // Quick task 261008-lsy: whether the shaper has locked this board so opening it can never change
    // it. Null or false means unlocked; true means locked. A setting about the saved record, never
    // part of the design, so it never touches `snapshot` and a copy can never carry it forward.
    locked: boolean("locked"),
    // Phase 21 (D-01, D-21), migration 0016: the Community Board Shop. Every column below is additive.
    // Whether the board stands in the Shop. Defaults false, so every board saved before the Shop stays
    // private; the default also lets the old, still-deployed code insert a row without naming it.
    isPublic: boolean("is_public").notNull().default(false),
    // When the founder hid the board from the Shop (D-17); null = not hidden. Sticky: a hidden board
    // stays out of the Shop even while it is public.
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    // The Shop board this one was opened from as a copy (D-12). No foreign key: the name column below
    // keeps the line after the original is deleted.
    startedFromId: uuid("started_from_id"),
    // The original's name at the time of the copy, for the `Started from {name}` line without a join.
    startedFromName: text("started_from_name"),
    // How many shapers have saved a copy of this board (D-12); counted, not yet shown.
    copyCount: integer("copy_count").notNull().default(0),
  },
  (table) => [
    index("models_clerk_user_id_idx").on(table.clerkUserId),
    // The Shop's public read filters on the first two and orders unrated boards by the third.
    index("models_shop_idx").on(table.isPublic, table.hiddenAt, table.updatedAt),
  ],
);

export type ModelRow = typeof models.$inferSelect;

/**
 * Phase 21 (D-06, D-21), migration 0016: one rating per account per board. The primary key is the
 * pair, which is also the upsert's target; `stars` is a whole number from 1 to 5, held by a check.
 * Deleting a board deletes its ratings (ON DELETE CASCADE), so no rating outlives its board.
 */
export const modelRatings = pgTable(
  "model_ratings",
  {
    modelId: uuid("model_id")
      .notNull()
      .references(() => models.id, { onDelete: "cascade" }),
    clerkUserId: text("clerk_user_id").notNull(),
    stars: smallint("stars").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.modelId, t.clerkUserId] }),
    check("model_ratings_stars_check", sql`${t.stars} between 1 and 5`),
  ],
);

export const userPreferences = pgTable("user_preferences", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  units: text("units"),
  printRailInstructions: boolean("print_rail_instructions"),
  extraLengthMm: doublePrecision("extra_length_mm"),
  widthMarginMm: doublePrecision("width_margin_mm"),
  noseTipThicknessMm: doublePrecision("nose_tip_thickness_mm"),
  tailTipThicknessMm: doublePrecision("tail_tip_thickness_mm"),
  // Phase 12 (D-01, D-03, D-04): the shaper's Planer Max Depth and Deck Skin defaults (both
  // millimetres) and Tip Style default (Pin deck / Bottom; the allowed values live in the reader's
  // allow-list, lib/fit-defaults-preference.ts). Null = not chosen, like every column above.
  planerMaxDepthMm: doublePrecision("planer_max_depth_mm"),
  deckSkinMm: doublePrecision("deck_skin_mm"),
  tipStyle: text("tip_style"),
  // Quick task 260926-wmf: the blank makers a shaper switched OFF in the gear menu's BLANK MAKERS
  // tick boxes, as JSON text of catalogue vendor names (e.g. `["Arctic Foam"]`). Null = not chosen,
  // which means every maker is on. The allow-list lives in lib/blank-makers-preference.ts.
  hiddenBlankMakers: text("hidden_blank_makers"),
  // Phase 15 (D-03): the shaper's own order of their saved boards on the Board Rack, as JSON text of
  // board ids (saved boards only). Null = not arranged yet, which is today's automatic order. Read
  // through lib/models/rack-order.ts's allow-list, so a drifted value reads as not arranged.
  rackOrder: text("rack_order"),
  // Quick task 261016-usz (2026-10-16): the blanks a shaper starred in ROCKER's PICK A BLANK popup, as
  // JSON text of `[maker, name]` pairs in the order they were starred. Null = never starred on this
  // account. Read through lib/starred-blanks-preference.ts's allow-list, so a drifted value keeps only
  // well-formed pairs and malformed text reads as no stars.
  starredBlanks: text("starred_blanks"),
  // Phase 19 (D-06): the premium shaper's own brand, kept on the account and read only for a premium
  // account (lib/brand-preference.ts's allow-list, so only a real PNG ever comes back out). Every column
  // is nullable and nothing is filled in for existing rows.
  // The shaper's logo as a PNG data URL of at most 500,000 characters; null = no logo uploaded.
  brandLogo: text("brand_logo"),
  // The logo's width in pixels, written together with brand_logo.
  brandLogoWidth: integer("brand_logo_width"),
  // The logo's height in pixels, written together with brand_logo.
  brandLogoHeight: integer("brand_logo_height"),
  // Where the logo sits on page 1's logo box: `top` or `left`; null = not chosen yet.
  brandLayout: text("brand_layout"),
  // The company or shaper name, trimmed; null = not typed.
  brandName: text("brand_name"),
  // The phone line, trimmed; null = not typed.
  brandPhone: text("brand_phone"),
  // The first address line, trimmed; null = not typed.
  brandAddress1: text("brand_address_1"),
  // The second address line, trimmed; null = not typed.
  brandAddress2: text("brand_address_2"),
  // The email or website line, trimmed; null = not typed.
  brandContact: text("brand_contact"),
  // Phase 19 (D-26), migration 0015: the shaper's optional second logo, for the 3D bay's walls only, as a PNG data URL
  // of at most 500,000 characters; null = none (the walls hang the paper logo). Written together with its size.
  brandWallLogo: text("brand_wall_logo"),
  // The wall logo's width in pixels, written together with brand_wall_logo.
  brandWallLogoWidth: integer("brand_wall_logo_width"),
  // The wall logo's height in pixels, written together with brand_wall_logo.
  brandWallLogoHeight: integer("brand_wall_logo_height"),
  // Phase 21 (D-04), migration 0016: the name shown with the shaper's public boards in the Community
  // Board Shop; null = none, and no name is shown.
  displayName: text("display_name"),
  // Phase 21 (D-31), migration 0017: whether a premium shaper's paper logo shows on their public boards' Shop preview —
  // nullable on purpose, null reads as on (`brandInShopOf`), so every existing account starts with it on.
  brandInShop: boolean("brand_in_shop"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
},
  // Phase 21 (D-38), migration 0018: one display name per shaper, compared trimmed, space runs collapsed and case folded;
  // the partial `where` leaves every account that has not picked a name yet out of the index.
  // Quick 261214-kh5, migration 0019: names compared with every space taken out, so `Salt Line` and `SaltLine` cannot both be held.
  () => [
    uniqueIndex("user_preferences_display_name_key_idx")
      .on(sql`lower(regexp_replace(display_name, '[\\s\\u00a0]', '', 'g'))`)
      .where(sql`display_name is not null`),
  ],
);

export type UserPreferenceRow = typeof userPreferences.$inferSelect;

export const blanks = pgTable(
  "blanks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    vendor: text("vendor").notNull(),
    name: text("name").notNull(),
    lengthMm: doublePrecision("length_mm").notNull(),
    deckLengthMm: doublePrecision("deck_length_mm"),
    volumeLitres: doublePrecision("volume_litres"),
    catalogSlug: text("catalog_slug").notNull(),
    pdfPage: integer("pdf_page").notNull(),
    /** The maker's own page for the blank, in full, or null where it has none (quick 261114-vwo, migration 0013). */
    catalogUrl: text("catalog_url"),
    stations: jsonb("stations").$type<BlankStation[]>().notNull(),
    /**
     * Phase 22 (D-09, D-20), migration 0020: the blank's default rocker entry's own curves, read from the
     * maker's Shape3D file — a rocker, a thickness and a width curve as a few dozen knots each. Null on a
     * blank that has no file (it keeps its printed stations alone).
     */
    curves: jsonb("curves").$type<BlankCurves>(),
    /**
     * Phase 22 (D-18), migration 0020: the maker's name for the default entry's plug rocker, set only on a blank
     * whose file set has no Natural file — its closest plug stands first under its own name (`MO6`, `HG9`). Null
     * everywhere else, where the default entry is the blank's Natural.
     */
    rockerName: text("rocker_name"),
    /**
     * Phase 22 (D-09, D-20), migration 0020: the blank's OTHER plug rockers, each a whole record of its own
     * (its own length, litres, stations and curves), in the chooser's order after the default. Null where
     * the blank has only its default.
     */
    rockers: jsonb("rockers").$type<BlankRockerOption[]>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("blanks_vendor_name_idx").on(table.vendor, table.name)],
);

export type BlankRow = typeof blanks.$inferSelect;

export const userBlanks = pgTable(
  "user_blanks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull(),
    // The base blank's catalogue rows by value, as a board keeps its blank (D-01).
    copy: jsonb("copy").$type<BlankRecord>().notNull(),
    // The rocker as ordered from the maker (D-01) — never natural: a saved blank always carries one.
    rocker: jsonb("rocker").$type<BlankRockerSpec>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("user_blanks_clerk_user_id_idx").on(table.clerkUserId)],
);

export type UserBlankRow = typeof userBlanks.$inferSelect;

export const accountEntitlements = pgTable("account_entitlements", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  grantTier: text("grant_tier"),
  grantSource: text("grant_source"),
  grantEndsAt: timestamp("grant_ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  // Billing's own eleven columns (Phase 29, migration 0023), all nullable. Only lib/db/billing-writes.ts writes them.
  // The account's one Stripe customer. Unique below, so one customer can never belong to two accounts.
  stripeCustomerId: text("stripe_customer_id"),
  // The plan Stripe holds for that customer, as last read.
  stripeSubscriptionId: text("stripe_subscription_id"),
  // `low` or `high`: the allow-list is the reader's, never a CHECK.
  paidTier: text("paid_tier"),
  // `month` or `year`.
  paidInterval: text("paid_interval"),
  // Stripe's own word for the plan's state (`active`, `past_due`, `canceled` and so on), stored as given.
  paidStatus: text("paid_status"),
  // When the time already paid for ends.
  paidPeriodEnd: timestamp("paid_period_end", { withTimezone: true }),
  // When a cancelled plan stops, or when an ended one stopped. Null for a plan that renews.
  paidCancelAt: timestamp("paid_cancel_at", { withTimezone: true }),
  // When a card first failed. Kept from the first failure, cleared as soon as the plan is no longer past due (D-06).
  pastDueSince: timestamp("past_due_since", { withTimezone: true }),
  // When a full refund was noticed (D-07). Written by the refund handling, not by the sync.
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
  // When Stripe was last asked. A write lands only when its own fetch started after this.
  billingSyncedAt: timestamp("billing_synced_at", { withTimezone: true }),
  // How many live plans Stripe held at the last sync. One is right; more is a mistake to tell the founder about.
  paidPlanCount: integer("paid_plan_count"),
  // The early users' two columns (Phase 30, migration 0024), both nullable.
  // The launch moment, and the mark that makes an account an early user: the free month and the 60 days of half price
  // are worked out from it (lib/entitlements/founding.ts). Written only by the early users' script the founder runs,
  // never by a page, a Server Action or billing. Null for every account that is not an early user.
  foundingLaunchAt: timestamp("founding_launch_at", { withTimezone: true }),
  // What the plan really charges each period, in cents, as last read from Stripe. Billing writes this one, and never
  // the launch moment.
  paidAmountCents: integer("paid_amount_cents"),
}, (table) => [uniqueIndex("account_entitlements_stripe_customer_idx").on(table.stripeCustomerId)]);

export type AccountEntitlementRow = typeof accountEntitlements.$inferSelect;

export const billingConsents = pgTable(
  "billing_consents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    // Kept after the account is deleted (D-01): see the header. Never a foreign key, for the same reason.
    clerkUserId: text("clerk_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // `new` (a first plan) or `move-up`. The allowed kinds live in code, never in a CHECK.
    kind: text("kind").notNull(),
    tier: text("tier").notNull(),
    interval: text("interval").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull(),
    // Which wording was shown, and the exact words themselves, so a later change of wording never rewrites the record.
    wordsVersion: text("words_version").notNull(),
    words: text("words").notNull(),
    // Stripe's checkout for this agreement, once it has been made.
    checkoutSessionId: text("checkout_session_id"),
  },
  (table) => [index("billing_consents_owner_idx").on(table.clerkUserId, table.createdAt.desc())],
);

export type BillingConsentRow = typeof billingConsents.$inferSelect;

export const proFileEvents = pgTable(
  "pro_file_events",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    clerkUserId: text("clerk_user_id").notNull(),
    // Which file was made. The allowed kinds live in PRO_FILE_KINDS (lib/pro-files/protocol.ts), never in a CHECK.
    kind: text("kind").notNull(),
    madeAt: timestamp("made_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("pro_file_events_user_time_idx").on(table.clerkUserId, table.madeAt.desc())],
);

export type ProFileEventRow = typeof proFileEvents.$inferSelect;

export const planChoices = pgTable("plan_choices", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  // `fair`, `good` or `epic`: the allow-list is PLAN_CHOICES in lib/db/plan-choice-writes.ts, never a CHECK.
  choice: text("choice").notNull(),
  // Whether the window asked them as an early user, free month and all, or as everyone else.
  askedAsEarlyUser: boolean("asked_as_early_user").notNull(),
  // Which wording of the window was shown.
  wordsVersion: text("words_version").notNull(),
  chosenAt: timestamp("chosen_at", { withTimezone: true }).defaultNow().notNull(),
});

export type PlanChoiceRow = typeof planChoices.$inferSelect;

export const emailAnswers = pgTable(
  "email_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull(),
    answeredAt: timestamp("answered_at", { withTimezone: true }).defaultNow().notNull(),
    // True for "yes, email me", false for no.
    saidYes: boolean("said_yes").notNull(),
    // Where the answer was given: EMAIL_ANSWER_PLACES in lib/db/plan-choice-writes.ts, never a CHECK.
    place: text("place").notNull(),
    // Which wording was shown, and the exact words themselves, so a later change of wording never rewrites the record.
    wordsVersion: text("words_version").notNull(),
    words: text("words").notNull(),
  },
  (table) => [index("email_answers_owner_idx").on(table.clerkUserId, table.answeredAt.desc())],
);

export type EmailAnswerRow = typeof emailAnswers.$inferSelect;
