/**
 * CHECKS THE ACCOUNT SETTINGS COLUMNS — a read-only proof that the shaper's newer account settings
 * have somewhere to live: `user_preferences` holds `planer_max_depth_mm` (double precision),
 * `deck_skin_mm` (double precision) and `tip_style` (text), migration 0006 (Phase 12 D-01, D-03,
 * D-04), and `hidden_blank_makers` (text), migration 0007 (quick task 260926-wmf: the blank makers a
 * shaper switched off in the gear menu), and `rack_order` (text), migration 0009 (Phase 15 D-03: the
 * shaper's own order of their saved boards on the Board Rack), and `starred_blanks` (text), migration
 * 0011 (quick task 261016-usz: the blanks a shaper starred in ROCKER's PICK A BLANK popup, kept on
 * their account so the stars follow them to any device). It also reports the state of the retired
 * `extra_center_thickness_mm` column — dropped by migration 0008 (quick task 260927-qrn, D-19). It
 * also checks that `models` holds `locked` (boolean), migration 0010 (quick task 261008-lsy: whether
 * the shaper has locked a saved board so it can't be changed by accident). And it checks that the
 * `user_blanks` table exists with its six columns, migration 0011 (quick 261016-mkb: the blanks a
 * shaper saves as their own, each a catalogue blank with its rocker as ordered from the maker).
 * And line 1 also checks the nine brand columns, migration 0014 (Phase 19, D-06: a premium shaper's
 * own logo, its pixel size, its layout and five lines of name and address for the order form, kept
 * on their account): `brand_logo` text, `brand_logo_width` integer, `brand_logo_height` integer,
 * `brand_layout` text, `brand_name` text, `brand_phone` text, `brand_address_1` text,
 * `brand_address_2` text and `brand_contact` text. And the three wall-logo columns, migration 0015 (Phase 19, D-26: a
 * premium shaper's optional second logo for the 3D bay's walls, and its pixel size): `brand_wall_logo` text,
 * `brand_wall_logo_width` integer and `brand_wall_logo_height` integer. And `display_name` text, migration 0016 (Phase 21,
 * D-04: the name shown with a shaper's public boards in the Community Board Shop), and `brand_in_shop` boolean, migration
 * 0017 (Phase 21, D-31: whether a premium shaper's logo shows on their public boards' Shop preview; null reads as on).
 * Line 1 then reads `pg_indexes` for `user_preferences_display_name_key_idx`, migration 0018 (Phase 21, D-38: one display
 * name per shaper — an index, not a column, so the count of columns does not change), rebuilt under the same name by
 * migration 0019 (quick 261214-kh5, the founder's ruling of 2026-12-14) so names are compared with every space ignored and
 * case folded; it reads the index's own definition and says whether it ignores every space.
 * Line 2 also checks the five
 * Shop columns migration 0016 adds to `models` (Phase 21, D-01, D-12, D-17, D-21): `is_public` boolean,
 * `hidden_at` timestamp with time zone, `started_from_id` uuid, `started_from_name` text and `copy_count`
 * integer. And line 4 checks that the `model_ratings` table exists with its five columns, migration 0016
 * (Phase 21, D-06: one rating per account per board). And line 7 checks that the `account_entitlements` table exists
 * with its six columns and its primary key, migration 0021 (Phase 25: the app's own record of each account's tier —
 * which tier an account has been granted, where the grant came from and when it ends; an account with no row is a free
 * account). The primary key is read from `pg_indexes` (`account_entitlements_pkey`) because the script that moves the
 * hand-marked accounts into the table relies on it to do nothing when an account is already there.
 * And line 8 checks that the `pro_file_events` table exists with its four columns and its index, migration 0022
 * (Phase 26: the count behind the limit of 25 Pro files an hour — one row for each file the server made for an
 * account: the account, which file, when). The index is read from `pg_indexes` (`pro_file_events_user_time_idx`)
 * because the count is read on every tap and must not walk the whole table.
 * And line 7 also checks the eleven billing columns migration 0023 adds to `account_entitlements` (Phase 29: what Stripe
 * says about an account's paid plan, kept beside the grant so one read answers both): `stripe_customer_id` text,
 * `stripe_subscription_id` text, `paid_tier` text, `paid_interval` text, `paid_status` text, `paid_period_end`,
 * `paid_cancel_at`, `past_due_since`, `refunded_at` and `billing_synced_at` timestamp with time zone, and
 * `paid_plan_count` integer, with the index that lets one Stripe customer belong to one account only
 * (`account_entitlements_stripe_customer_idx`). And line 7 also checks the two columns migration 0024 adds to
 * `account_entitlements` (Phase 30, the early users' reward): `founding_launch_at` timestamp with time zone (the launch
 * moment, and the mark that makes an account an early user: its free month and its 60 days of half price are both
 * worked out from it) and `paid_amount_cents` integer (what the account's plan really charges each period, so a
 * half-price plan can be told from a full-price one). And line 9 checks that the `billing_consents` table exists with its eleven
 * columns and its index, migration 0023 (Phase 29, D-01: one row for each yes given in the agreement window before paying:
 * the account, when, the plan, monthly or yearly, the price in cents, the currency, the version of the words and the
 * words themselves, and Stripe's checkout once there is one). The index is read from `pg_indexes`
 * (`billing_consents_owner_idx`) because the limit on starts in an hour is read through it.
 * And line 10 checks that the `plan_choices` table exists with its five columns, migration 0025 (Phase 32, D-11: what a
 * shaper chose in the choose-a-plan window, one row for each account: the account, the choice, whether they were asked
 * as an early user, the version of the words and when). And line 11 checks that the `email_answers` table exists with
 * its seven columns and its index, migration 0025 (Phase 32, D-12: one row for each answer to the email question: its
 * own id, the account, when, yes or no, where it was given, the version of the words and the words themselves). The
 * index is read from `pg_indexes` (`email_answers_owner_idx`) because an account's newest answer is read through it.
 *
 * By default the retired column is expected ABSENT: from migration 0008 on, "gone" is the normal
 * state everywhere the check runs. Pass `--before-drop` for the one case where PRESENT is expected
 * instead — production's single run just before its own DROP (a removal deploys first and drops
 * after, D-19, CLAUDE.md Database "removals wait for the deploy"). Any other option is refused
 * before any database work, with exit 1.
 *
 * Why a separate check at all: `drizzle-kit migrate` prints "migrations applied successfully" even
 * when it applied nothing, so that line proves nothing on its own. This script asks the database.
 *
 * It writes nothing. It prints exactly twelve lines:
 *   user_preferences: planer_max_depth_mm double precision, deck_skin_mm double precision, tip_style text, hidden_blank_makers text, rack_order text, starred_blanks text, brand_logo text, brand_logo_width integer, brand_logo_height integer, brand_layout text, brand_name text, brand_phone text, brand_address_1 text, brand_address_2 text, brand_contact text, brand_wall_logo text, brand_wall_logo_width integer, brand_wall_logo_height integer, display_name text, brand_in_shop boolean (20 of 20 columns); extra_center_thickness_mm absent (expected absent); user_preferences_display_name_key_idx present, every space ignored (expected present, every space ignored)
 *   models: locked boolean, is_public boolean, hidden_at timestamp with time zone, started_from_id uuid, started_from_name text, copy_count integer (6 of 6 columns)
 *   user_blanks: id uuid, clerk_user_id text, copy jsonb, rocker jsonb, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns)
 *   model_ratings: model_id uuid, clerk_user_id text, stars smallint, created_at timestamp with time zone, updated_at timestamp with time zone (5 of 5 columns)
 *   blanks: curves jsonb, rocker_name text, rockers jsonb (3 of 3 columns)
 *   display name key: 7 of 7 spellings of Salt Line fold to saltline here, as the app folds them; this database's \s alone takes out a no-break space: yes
 *   account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone, stripe_customer_id text, stripe_subscription_id text, paid_tier text, paid_interval text, paid_status text, paid_period_end timestamp with time zone, paid_cancel_at timestamp with time zone, past_due_since timestamp with time zone, refunded_at timestamp with time zone, billing_synced_at timestamp with time zone, paid_plan_count integer, founding_launch_at timestamp with time zone, paid_amount_cents integer (19 of 19 columns), primary key present, customer index present
 *   pro_file_events: id bigint, clerk_user_id text, kind text, made_at timestamp with time zone (4 of 4 columns), index present
 *   billing_consents: id uuid, clerk_user_id text, created_at timestamp with time zone, kind text, tier text, interval text, amount_cents integer, currency text, words_version text, words text, checkout_session_id text (11 of 11 columns), index present
 *   plan_choices: clerk_user_id text, choice text, asked_as_early_user boolean, words_version text, chosen_at timestamp with time zone (5 of 5 columns)
 *   email_answers: id uuid, clerk_user_id text, answered_at timestamp with time zone, said_yes boolean, place text, words_version text, words text (7 of 7 columns), index present
 *   drizzle migrations recorded: <n>
 * with `missing` in place of any column it did not find, and the retired column's line-1 ending one
 * of `present (expected present)`, `absent (expected absent)`, `present (expected absent)` or
 * `absent (expected present)`, followed by the index's `present, every space ignored (expected present, every space ignored)`, `present, spaces counted
 * (expected present, every space ignored)` (still migration 0018's key) or `missing (expected present, every space ignored)`.
 * Line 5 runs the index's own expression over seven spellings of `Salt Line` (a no-break space and a tab among them) and
 * counts those whose key equals both the app's `displayNameKey` and `saltline`; it also says whether this database's bare
 * `\s` takes out a no-break space (`yes` or `no`, a fact about its collation provider — the index names the no-break
 * space either way). Line 2 reads `missing` in place of any `models` column it did not find
 * (`models: locked boolean, is_public missing, … (1 of 6 columns)` before migration 0016). Line 3 reads `missing` in place of any `user_blanks` column it did not find, and
 * `user_blanks missing (0 of 6 columns)` when the table is not there at all; line 4 the same for
 * `model_ratings` (`model_ratings missing (0 of 5 columns)`). Line 5 (`blanks:`, migration 0020, Phase 22) reads `missing` in
 * place of any of the three new `blanks` columns it did not find (`blanks: curves missing, rocker_name missing, rockers missing
 * (0 of 3 columns)` before the migration). Line 7 (`account_entitlements:`, migrations 0021, 0023 and 0024, Phases 25, 29 and
 * 30) reads `missing` in place of any of the nineteen columns it did not find (the eleven billing columns before migration
 * 0023: `… stripe_customer_id missing, … paid_plan_count missing, founding_launch_at missing, paid_amount_cents missing
 * (6 of 19 columns)`; the early users' two before migration 0024: `… founding_launch_at missing, paid_amount_cents missing
 * (17 of 19 columns)`), ends `primary key missing` when the table has no primary key and `customer index missing` when it
 * has no `account_entitlements_stripe_customer_idx`, and reads `account_entitlements missing (0 of 19 columns)` when the
 * table is not there at all. Line 8 (`pro_file_events:`,
 * migration 0022, Phase 26) reads `missing` in place of any of the four columns it did not find, ends `index missing`
 * when the table has no `pro_file_events_user_time_idx`, and reads `pro_file_events missing (0 of 4 columns)` when the
 * table is not there at all. Line 9 (`billing_consents:`, migration 0023, Phase 29) reads `missing` in place of any of the
 * eleven columns it did not find, ends `index missing` when the table has no `billing_consents_owner_idx`, and reads
 * `billing_consents missing (0 of 11 columns)` when the table is not there at all. Lines 10 and 11 (`plan_choices:` and
 * `email_answers:`, migration 0025, Phase 32) read `missing` in place of any column they did not find, and
 * `plan_choices missing (0 of 5 columns)` and `email_answers missing (0 of 7 columns)` when the tables are not there at
 * all; line 11 ends `index missing` when the table has no `email_answers_owner_idx`. Exits 1 when fewer than
 * 20 of the 20 columns match their types, when fewer than 6 of the 6 `models` columns match theirs,
 * when fewer than 6 of the 6 `user_blanks` columns match theirs, when fewer than 5 of the 5
 * `model_ratings` columns match theirs, when fewer than 3 of the 3 `blanks` curve columns match theirs, when fewer than 19 of
 * the 19 `account_entitlements` columns match theirs or its primary key or its customer index is missing, when fewer than 4
 * of the 4 `pro_file_events` columns match theirs or its index is missing, when fewer than 11 of the 11 `billing_consents`
 * columns match theirs or its index is missing, when fewer than 5 of the 5 `plan_choices` columns match theirs, when fewer
 * than 7 of the 7 `email_answers` columns match theirs or its index is missing, when the retired column's actual state differs from the
 * expected one, when migration 0018's index is missing, when the index still counts spaces (migration 0019 not
 * applied), or when fewer than 7 of the 7 spellings agree on line 5. Only column names, their types
 * and a count are ever printed — never the connection string, never row data. When the check itself
 * fails (the database can't be reached, say) it prints one fixed sentence with the error's kind and
 * code only — never the driver's message, which can name the database host — unless `--verbose` is
 * added to the command, which appends that message for debugging.
 *
 * `--thin-tips` (Phase 13 item 4, read-only, one more select, counts only): one more line —
 *   account tip defaults under {floor}: nose n, tail m (of r accounts with settings)
 * {floor} is the fit check's own floor (`MIN_FOIL_THICKNESS_MM`, formatted); r is every row in
 * `user_preferences`; n and m count `nose_tip_thickness_mm` / `tail_tip_thickness_mm` under it,
 * with a bound `sql` parameter, never a string-built limit. Never changes the exit code.
 *
 * Commands (D-20: nothing in package.json — no npm script, no dependency; `--no-install` means npx
 * can only ever run the tsx already in node_modules, never download one):
 *
 *   development, from the main checkout (reads .env.local — the Neon development branch):
 *     npx --no-install tsx scripts/check-preference-columns.ts
 *     npx --no-install tsx scripts/check-preference-columns.ts --thin-tips
 *   development, from a worktree (names the main checkout's env file):
 *     CHECK_ENV_FILE=/Users/kontoes/Code/shaper/.env.local npx --no-install tsx scripts/check-preference-columns.ts
 *   production — the founder only, from the main checkout. THE RECIPE CHANGED (December 2026): Vercel now marks
 *   DATABASE_URL and every other Postgres URL Secret, so `npx vercel env pull --environment=production` writes
 *   `[SENSITIVE]` placeholders instead of the real settings, and `npm run db:migrate:prod` — which pulls that way —
 *   silently applies nothing. Instead the founder writes a small settings file by hand, from the connection details
 *   on Neon's console for the production branch (DATABASE_URL, and DATABASE_URL_UNPOOLED for the migration), keeps
 *   it out of git (the `.env*` pattern already is) and deletes it when the run is done. Name that file in the one
 *   variable each step reads, from the main checkout:
 *     CHECK_ENV_FILE=<that file> npx --no-install tsx scripts/check-preference-columns.ts      (this check)
 *     MIGRATE_ENV_FILE=<that file> npx --no-install drizzle-kit migrate                         (the migration)
 *     SEED_ENV_FILE=<that file> npx --no-install tsx scripts/seed-blanks.ts                     (the blank catalogue)
 *   No connection string is ever written into the repository, a plan or a message. An ADDITIVE migration runs
 *   BEFORE the push (CLAUDE.md, Database): check first (expect the new columns `missing` and exit 1), then migrate,
 *   then check again (expect every column present, exit 0, one more migration recorded). A removal waits for the
 *   deploy and uses `--before-drop` for the check just before its own DROP. Every earlier go-live (the account
 *   settings, the board lock, starred blanks, saved blanks, the brand columns, the Community Board Shop and the
 *   display-name index) followed that order and is in production; their expected lines are the ones this
 *   script now prints.
 *
 *   Phase 22 (migration 0020, the blank catalogue's curves) — ADDITIVE, so before the push: the three new columns
 *   on `blanks` read `curves missing, rocker_name missing, rockers missing (0 of 3 columns)` and exit 1 first, then
 *   `curves jsonb, rocker_name text, rockers jsonb (3 of 3 columns)` and exit 0 after the migration.
 *
 *   Phase 25 (migration 0021, the account record) — ADDITIVE, so before the push: line 7 reads
 *   `account_entitlements missing (0 of 6 columns)` and exit 1 first, then `account_entitlements: clerk_user_id text, …
 *   (6 of 6 columns), primary key present` and exit 0 after the migration, with one more migration recorded.
 *
 *   Phase 26 (migration 0022, the count of Pro files made) — ADDITIVE, so before the push: line 8 reads
 *   `pro_file_events missing (0 of 4 columns)` and exit 1 first, then `pro_file_events: id bigint, clerk_user_id text,
 *   kind text, made_at timestamp with time zone (4 of 4 columns), index present` and exit 0 after the migration, with
 *   one more migration recorded.
 *
 *   Phase 29 (migration 0023, billing) — ADDITIVE, so before the push: line 7 reads the eleven billing columns as
 *   `missing`, `(6 of 17 columns), primary key present, customer index missing`, line 9 reads `billing_consents missing
 *   (0 of 11 columns)` and exit 1 first, then `(17 of 17 columns), primary key present, customer index present`,
 *   `billing_consents: id uuid, … (11 of 11 columns), index present` and exit 0 after the migration, with one more
 *   migration recorded. The live site reads these columns as soon as the code that names them is deployed, so this
 *   one goes to production before that push. (Those counts are of the seventeen columns the record had then. Since
 *   migration 0024 this line counts nineteen, so the same two states read `(6 of 19 columns)` and `(17 of 19 columns)`.)
 *
 *   Phase 30 (migration 0024, the early users' reward) — ADDITIVE, so before the push: line 7 reads the two new
 *   columns as `founding_launch_at missing, paid_amount_cents missing (17 of 19 columns), primary key present, customer
 *   index present` and exit 1 first, then `… founding_launch_at timestamp with time zone, paid_amount_cents integer
 *   (19 of 19 columns), primary key present, customer index present` and exit 0 after the migration, with one more
 *   migration recorded. Every signed-in page reads the launch moment as soon as the code that names it is deployed,
 *   so this one goes to production before that push too. A production that has not had migration 0023 yet takes both
 *   in one run of the migrate command: its first check then reads `(6 of 19 columns)` and `billing_consents missing
 *   (0 of 11 columns)`, and its second `(19 of 19 columns)`, `(11 of 11 columns)` and two more migrations recorded.
 *
 *   Phase 32 (migration 0025, the plan choice and the email answers) — ADDITIVE, so before the push: line 10 reads
 *   `plan_choices missing (0 of 5 columns)`, line 11 `email_answers missing (0 of 7 columns)` and exit 1 first, then
 *   `plan_choices: clerk_user_id text, … (5 of 5 columns)`, `email_answers: id uuid, … (7 of 7 columns), index present`
 *   and exit 0 after the migration, with one more migration recorded. Deleting an account names both tables as soon as
 *   the code that does is deployed, so this one goes to production before that push too. A production that has had
 *   neither 0023 nor 0024 takes all three in one run of the migrate command: three more migrations recorded.
 *
 * Which env file is read is controlled by `CHECK_ENV_FILE` (default `.env.local`, resolved from the
 * current directory), mirroring `SEED_ENV_FILE` in scripts/seed-blanks.ts: when the file exists, any
 * DATABASE_URL / DATABASE_URL_UNPOOLED already in the shell is dropped first, because
 * `process.loadEnvFile` never overwrites a variable that already exists. The database client reads
 * DATABASE_URL the moment it loads, so it is imported only after the env file is loaded.
 */

import { existsSync } from "node:fs";
import path from "node:path";

/**
 * The Phase 12 columns, then quick task 260926-wmf's, then Phase 15's, then quick task 261016-usz's,
 * then Phase 19's (migrations 0014 and 0015), then Phase 21's (0016 and 0017), and the type each must have.
 */
const NEW_COLUMNS = [
  { name: "planer_max_depth_mm", type: "double precision" },
  { name: "deck_skin_mm", type: "double precision" },
  { name: "tip_style", type: "text" },
  { name: "hidden_blank_makers", type: "text" },
  // Phase 15 D-03, migration 0009: the shaper's own order of their saved boards.
  { name: "rack_order", type: "text" },
  // Quick task 261016-usz, migration 0011: the blanks a shaper starred in ROCKER's PICK A BLANK popup.
  { name: "starred_blanks", type: "text" },
  // Phase 19 D-06, migration 0014: a premium shaper's own brand for the order form.
  { name: "brand_logo", type: "text" },
  { name: "brand_logo_width", type: "integer" },
  { name: "brand_logo_height", type: "integer" },
  { name: "brand_layout", type: "text" },
  { name: "brand_name", type: "text" },
  { name: "brand_phone", type: "text" },
  { name: "brand_address_1", type: "text" },
  { name: "brand_address_2", type: "text" },
  { name: "brand_contact", type: "text" },
  // Phase 19 D-26, migration 0015: a premium shaper's optional second logo, for the 3D bay's walls.
  { name: "brand_wall_logo", type: "text" },
  { name: "brand_wall_logo_width", type: "integer" },
  { name: "brand_wall_logo_height", type: "integer" },
  // Phase 21 D-04, migration 0016: the name shown with a shaper's public boards in the Shop.
  { name: "display_name", type: "text" },
  // Phase 21 D-31, migration 0017: whether a premium shaper's logo shows on their public boards' Shop preview.
  { name: "brand_in_shop", type: "boolean" },
] as const;

/**
 * Quick 261008-lsy's `locked` (migration 0010), then Phase 21's five Community Board Shop columns
 * (migration 0016), and the type each must have.
 */
const MODELS_COLUMNS = [
  { name: "locked", type: "boolean" },
  { name: "is_public", type: "boolean" },
  { name: "hidden_at", type: "timestamp with time zone" },
  { name: "started_from_id", type: "uuid" },
  { name: "started_from_name", type: "text" },
  { name: "copy_count", type: "integer" },
] as const;

/** Phase 21 D-06, migration 0016: one rating per account per board, every column and its type. */
const MODEL_RATINGS_COLUMNS = [
  { name: "model_id", type: "uuid" },
  { name: "clerk_user_id", type: "text" },
  { name: "stars", type: "smallint" },
  { name: "created_at", type: "timestamp with time zone" },
  { name: "updated_at", type: "timestamp with time zone" },
] as const;

/**
 * Retired by Phase 12 D-10, dropped by migration 0008 (quick task 260927-qrn, D-19). Expected
 * absent unless `--before-drop`.
 */
const RETIRED_COLUMN = "extra_center_thickness_mm";

/** Phase 21 D-38, migration 0018: the unique index on the folded display name. Expected present. */
const DISPLAY_NAME_INDEX = "user_preferences_display_name_key_idx";

/** Quick 261214-kh5, migration 0019: the index's key, every space taken out, then lower case — the schema's own text. */
const DISPLAY_NAME_KEY_EXPRESSION = "lower(regexp_replace(display_name, '[\\s\\u00a0]', '', 'g'))";

/** The part of the index's definition, as Postgres prints it, that carries 0019's fold: the pattern and its empty replacement. */
const DISPLAY_NAME_KEY_FOLD = "'[\\s\\u00a0]'::text, ''::text";

/** Seven spellings of one name, a no-break space and a tab among them, and the one key they must all fold to. */
const DISPLAY_NAME_SPELLINGS = ["Salt Line", "SaltLine", "SALT LINE", "  Salt   Line  ", "S a l t L i n e", "Salt\u00a0Line", "Salt\tLine"];
const DISPLAY_NAME_FOLDED = "saltline";

/**
 * Phase 22 (D-09, D-18, D-20), migration 0020: the blank catalogue's three new columns — a blank's default
 * entry's curves (jsonb), the name of its default plug when it has no Natural file (text) and its other plug
 * rockers (jsonb) — and the type each must have.
 */
const BLANKS_COLUMNS = [
  { name: "curves", type: "jsonb" },
  { name: "rocker_name", type: "text" },
  { name: "rockers", type: "jsonb" },
] as const;

/**
 * Phase 25, migration 0021: the app's own record of each account's tier, every column and its type — the account,
 * the tier it was granted, where the grant came from, when it ends (empty for no end date) and the row's two dates.
 * Phase 29, migration 0023, adds the eleven after them: what Stripe says about the account's paid plan — its customer
 * and its plan at Stripe, the tier paid for, monthly or yearly, the plan's status, when the paid time ends, when a
 * cancelled plan stops, when a card first failed, when a refund was given, when Stripe was last read, and how many
 * plans are in force at once (one, unless something went wrong).
 * Phase 30, migration 0024, adds the last two: the launch moment that makes an account an early user, and what the
 * account's plan really charges each period.
 */
const ACCOUNT_ENTITLEMENTS_COLUMNS = [
  { name: "clerk_user_id", type: "text" },
  { name: "grant_tier", type: "text" },
  { name: "grant_source", type: "text" },
  { name: "grant_ends_at", type: "timestamp with time zone" },
  { name: "created_at", type: "timestamp with time zone" },
  { name: "updated_at", type: "timestamp with time zone" },
  { name: "stripe_customer_id", type: "text" },
  { name: "stripe_subscription_id", type: "text" },
  { name: "paid_tier", type: "text" },
  { name: "paid_interval", type: "text" },
  { name: "paid_status", type: "text" },
  { name: "paid_period_end", type: "timestamp with time zone" },
  { name: "paid_cancel_at", type: "timestamp with time zone" },
  { name: "past_due_since", type: "timestamp with time zone" },
  { name: "refunded_at", type: "timestamp with time zone" },
  { name: "billing_synced_at", type: "timestamp with time zone" },
  { name: "paid_plan_count", type: "integer" },
  // Phase 30, migration 0024: the early users' reward.
  { name: "founding_launch_at", type: "timestamp with time zone" },
  { name: "paid_amount_cents", type: "integer" },
] as const;

/** Phase 25, migration 0021: the account record's primary key, as Postgres names it. Expected present. */
const ACCOUNT_ENTITLEMENTS_KEY = "account_entitlements_pkey";

/** Phase 29, migration 0023: the index that lets one Stripe customer belong to one account only. Expected present. */
const ACCOUNT_ENTITLEMENTS_CUSTOMER_INDEX = "account_entitlements_stripe_customer_idx";

/**
 * Phase 29, migration 0023: each yes given in the agreement window before paying, every column and its type — the
 * row's own id, the account, when, what kind of yes, the plan, monthly or yearly, the price in cents, the currency,
 * the version of the words, the words themselves, and Stripe's checkout once there is one.
 */
const BILLING_CONSENTS_COLUMNS = [
  { name: "id", type: "uuid" },
  { name: "clerk_user_id", type: "text" },
  { name: "created_at", type: "timestamp with time zone" },
  { name: "kind", type: "text" },
  { name: "tier", type: "text" },
  { name: "interval", type: "text" },
  { name: "amount_cents", type: "integer" },
  { name: "currency", type: "text" },
  { name: "words_version", type: "text" },
  { name: "words", type: "text" },
  { name: "checkout_session_id", type: "text" },
] as const;

/** Phase 29, migration 0023: the index an account's own consents are read through (account, newest first). Expected present. */
const BILLING_CONSENTS_INDEX = "billing_consents_owner_idx";

/**
 * Phase 32, migration 0025: what a shaper chose in the choose-a-plan window, every column and its type — the account
 * (one row each), the choice, whether they were asked as an early user, the version of the words and when.
 */
const PLAN_CHOICES_COLUMNS = [
  { name: "clerk_user_id", type: "text" },
  { name: "choice", type: "text" },
  { name: "asked_as_early_user", type: "boolean" },
  { name: "words_version", type: "text" },
  { name: "chosen_at", type: "timestamp with time zone" },
] as const;

/**
 * Phase 32, migration 0025: each answer to the email question, every column and its type — the row's own id, the
 * account, when, yes or no, where it was given, the version of the words and the words themselves.
 */
const EMAIL_ANSWERS_COLUMNS = [
  { name: "id", type: "uuid" },
  { name: "clerk_user_id", type: "text" },
  { name: "answered_at", type: "timestamp with time zone" },
  { name: "said_yes", type: "boolean" },
  { name: "place", type: "text" },
  { name: "words_version", type: "text" },
  { name: "words", type: "text" },
] as const;

/** Phase 32, migration 0025: the index an account's own answers are read through (account, newest first). Expected present. */
const EMAIL_ANSWERS_INDEX = "email_answers_owner_idx";

/**
 * Phase 26, migration 0022: the count behind the limit of 25 Pro files an hour, every column and its type — the row's
 * own number, the account, which file was made and when.
 */
const PRO_FILE_EVENTS_COLUMNS = [
  { name: "id", type: "bigint" },
  { name: "clerk_user_id", type: "text" },
  { name: "kind", type: "text" },
  { name: "made_at", type: "timestamp with time zone" },
] as const;

/** Phase 26, migration 0022: the index the hourly count is read through (account, newest first). Expected present. */
const PRO_FILE_EVENTS_INDEX = "pro_file_events_user_time_idx";

/** Quick 261016-mkb, migration 0011: the shaper's saved blanks, every column and its type. */
const USER_BLANKS_COLUMNS = [
  { name: "id", type: "uuid" },
  { name: "clerk_user_id", type: "text" },
  { name: "copy", type: "jsonb" },
  { name: "rocker", type: "jsonb" },
  { name: "created_at", type: "timestamp with time zone" },
  { name: "updated_at", type: "timestamp with time zone" },
] as const;

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  for (const arg of args) {
    if (arg !== "--before-drop" && arg !== "--thin-tips" && arg !== "--verbose") {
      console.error(`Unknown option "${arg}": the only options are --before-drop, --thin-tips and --verbose.`);
      process.exitCode = 1;
      return;
    }
  }
  const expectPresent = args.includes("--before-drop");
  const thinTipsFlag = args.includes("--thin-tips");

  const envFile = path.resolve(process.cwd(), process.env.CHECK_ENV_FILE ?? ".env.local");
  if (existsSync(envFile)) {
    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
    process.loadEnvFile(envFile);
  } else if (process.env.CHECK_ENV_FILE) {
    throw new Error(`CHECK_ENV_FILE names ${process.env.CHECK_ENV_FILE}, which does not exist`);
  }
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "no DATABASE_URL — run this from the project folder that holds .env.local, or set CHECK_ENV_FILE",
    );
  }

  // Relative imports on purpose: the script always uses the lib/ files that sit next to it.
  const { sql } = await import("drizzle-orm");
  const { db } = await import("../lib/db/client");
  const { FIT_EPSILON_MM, MIN_FOIL_THICKNESS_MM } = await import("../lib/geometry/blank-fit");
  const { formatMark } = await import("../lib/geometry/measure-display");
  const { displayNameKey } = await import("../lib/shop/display-name-choice");

  // Read-only: selects only, nothing else.
  const columnResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'user_preferences'
      and column_name in ('planer_max_depth_mm', 'deck_skin_mm', 'tip_style', 'hidden_blank_makers', 'rack_order', 'starred_blanks',
        'brand_logo', 'brand_logo_width', 'brand_logo_height', 'brand_layout', 'brand_name', 'brand_phone',
        'brand_address_1', 'brand_address_2', 'brand_contact', 'brand_wall_logo', 'brand_wall_logo_width',
        'brand_wall_logo_height', 'display_name', 'brand_in_shop', 'extra_center_thickness_mm')
  `);
  const found = new Map<string, string>();
  for (const row of columnResult.rows as Array<{ column_name: string; data_type: string }>) {
    found.set(String(row.column_name), String(row.data_type));
  }

  const modelsResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'models'
      and column_name in ('locked', 'is_public', 'hidden_at', 'started_from_id', 'started_from_name', 'copy_count')
  `);
  const modelsFound = new Map<string, string>();
  for (const row of modelsResult.rows as Array<{ column_name: string; data_type: string }>) {
    modelsFound.set(String(row.column_name), String(row.data_type));
  }
  const modelsPresent = MODELS_COLUMNS.filter(({ name, type }) => modelsFound.get(name) === type).length;

  const userBlanksResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'user_blanks'
  `);
  const userBlanksFound = new Map<string, string>();
  for (const row of userBlanksResult.rows as Array<{ column_name: string; data_type: string }>) {
    userBlanksFound.set(String(row.column_name), String(row.data_type));
  }
  const userBlanksPresent = USER_BLANKS_COLUMNS.filter(({ name, type }) => userBlanksFound.get(name) === type).length;

  const ratingsResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'model_ratings'
  `);
  const ratingsFound = new Map<string, string>();
  for (const row of ratingsResult.rows as Array<{ column_name: string; data_type: string }>) {
    ratingsFound.set(String(row.column_name), String(row.data_type));
  }
  const ratingsPresent = MODEL_RATINGS_COLUMNS.filter(({ name, type }) => ratingsFound.get(name) === type).length;

  // Read-only: the three columns Phase 22 adds to the blank catalogue, found by name.
  const blanksResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'blanks'
      and column_name in ('curves', 'rocker_name', 'rockers')
  `);
  const blanksFound = new Map<string, string>();
  for (const row of blanksResult.rows as Array<{ column_name: string; data_type: string }>) {
    blanksFound.set(String(row.column_name), String(row.data_type));
  }
  const blanksPresent = BLANKS_COLUMNS.filter(({ name, type }) => blanksFound.get(name) === type).length;

  // Read-only: the account record's table (Phase 25, migration 0021), every column, then its primary key by name.
  const entitlementsResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'account_entitlements'
  `);
  const entitlementsFound = new Map<string, string>();
  for (const row of entitlementsResult.rows as Array<{ column_name: string; data_type: string }>) {
    entitlementsFound.set(String(row.column_name), String(row.data_type));
  }
  const entitlementsPresent = ACCOUNT_ENTITLEMENTS_COLUMNS.filter(({ name, type }) => entitlementsFound.get(name) === type).length;
  const entitlementsKeyResult = await db.execute(sql`
    select indexname
    from pg_indexes
    where tablename = 'account_entitlements'
      and indexname = ${ACCOUNT_ENTITLEMENTS_KEY}
  `);
  const entitlementsKeyPresent = entitlementsKeyResult.rows.length > 0;
  const entitlementsCustomerIndexResult = await db.execute(sql`
    select indexname
    from pg_indexes
    where tablename = 'account_entitlements'
      and indexname = ${ACCOUNT_ENTITLEMENTS_CUSTOMER_INDEX}
  `);
  const entitlementsCustomerIndexPresent = entitlementsCustomerIndexResult.rows.length > 0;

  // Read-only: the count of Pro files made (Phase 26, migration 0022), every column, then its index by name.
  const proFileEventsResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'pro_file_events'
  `);
  const proFileEventsFound = new Map<string, string>();
  for (const row of proFileEventsResult.rows as Array<{ column_name: string; data_type: string }>) {
    proFileEventsFound.set(String(row.column_name), String(row.data_type));
  }
  const proFileEventsPresent = PRO_FILE_EVENTS_COLUMNS.filter(({ name, type }) => proFileEventsFound.get(name) === type).length;
  const proFileEventsIndexResult = await db.execute(sql`
    select indexname
    from pg_indexes
    where tablename = 'pro_file_events'
      and indexname = ${PRO_FILE_EVENTS_INDEX}
  `);
  const proFileEventsIndexPresent = proFileEventsIndexResult.rows.length > 0;

  // Read-only: the consents given before paying (Phase 29, migration 0023), every column, then its index by name.
  const billingConsentsResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'billing_consents'
  `);
  const billingConsentsFound = new Map<string, string>();
  for (const row of billingConsentsResult.rows as Array<{ column_name: string; data_type: string }>) {
    billingConsentsFound.set(String(row.column_name), String(row.data_type));
  }
  const billingConsentsPresent = BILLING_CONSENTS_COLUMNS.filter(({ name, type }) => billingConsentsFound.get(name) === type).length;
  const billingConsentsIndexResult = await db.execute(sql`
    select indexname
    from pg_indexes
    where tablename = 'billing_consents'
      and indexname = ${BILLING_CONSENTS_INDEX}
  `);
  const billingConsentsIndexPresent = billingConsentsIndexResult.rows.length > 0;

  // Read-only: the plan choices and the email answers (Phase 32, migration 0025), every column, then the answers' index.
  const planChoicesResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'plan_choices'
  `);
  const planChoicesFound = new Map<string, string>();
  for (const row of planChoicesResult.rows as Array<{ column_name: string; data_type: string }>) {
    planChoicesFound.set(String(row.column_name), String(row.data_type));
  }
  const planChoicesPresent = PLAN_CHOICES_COLUMNS.filter(({ name, type }) => planChoicesFound.get(name) === type).length;
  const emailAnswersResult = await db.execute(sql`
    select column_name, data_type
    from information_schema.columns
    where table_name = 'email_answers'
  `);
  const emailAnswersFound = new Map<string, string>();
  for (const row of emailAnswersResult.rows as Array<{ column_name: string; data_type: string }>) {
    emailAnswersFound.set(String(row.column_name), String(row.data_type));
  }
  const emailAnswersPresent = EMAIL_ANSWERS_COLUMNS.filter(({ name, type }) => emailAnswersFound.get(name) === type).length;
  const emailAnswersIndexResult = await db.execute(sql`
    select indexname
    from pg_indexes
    where tablename = 'email_answers'
      and indexname = ${EMAIL_ANSWERS_INDEX}
  `);
  const emailAnswersIndexPresent = emailAnswersIndexResult.rows.length > 0;

  // Read-only, the index's name a bound parameter, in the register of the column reads above.
  const indexResult = await db.execute(sql`
    select indexname, indexdef
    from pg_indexes
    where tablename = 'user_preferences'
      and indexname = ${DISPLAY_NAME_INDEX}
  `);
  const indexPresent = indexResult.rows.length > 0;
  const indexDef = String((indexResult.rows[0] as { indexdef?: unknown } | undefined)?.indexdef ?? "");
  const indexIgnoresSpaces = indexPresent && indexDef.includes(DISPLAY_NAME_KEY_FOLD);
  const indexState = !indexPresent ? "missing" : indexIgnoresSpaces ? "present, every space ignored" : "present, spaces counted";

  // Read-only: the index's own expression over each spelling, bound as a one-row derived table's display_name.
  let spellingsAgreeing = 0;
  for (const spelling of DISPLAY_NAME_SPELLINGS) {
    const keyResult = await db.execute(
      sql`select ${sql.raw(DISPLAY_NAME_KEY_EXPRESSION)} as k from (select ${spelling}::text as display_name) as probe`,
    );
    const databaseKey = (keyResult.rows[0] as { k?: unknown } | undefined)?.k;
    if (databaseKey === displayNameKey(spelling) && databaseKey === DISPLAY_NAME_FOLDED) spellingsAgreeing += 1;
  }
  const bareResult = await db.execute(sql`select regexp_replace('a' || chr(160) || 'b', '\\s', '', 'g') = 'ab' as bare`);
  const bareTakesNoBreakSpace = (bareResult.rows[0] as { bare?: unknown } | undefined)?.bare === true;

  const countResult = await db.execute(sql`select count(*) as n from drizzle.__drizzle_migrations`);
  const recorded = String((countResult.rows[0] as { n: unknown } | undefined)?.n ?? "?");

  const described = NEW_COLUMNS.map(({ name }) => `${name} ${found.get(name) ?? "missing"}`);
  const present = NEW_COLUMNS.filter(({ name, type }) => found.get(name) === type).length;
  const retiredPresent = found.has(RETIRED_COLUMN);
  const expectedWord = expectPresent ? "expected present" : "expected absent";
  const actualWord = retiredPresent ? "present" : "absent";

  console.log(
    `user_preferences: ${described.join(", ")} (${present} of ${NEW_COLUMNS.length} columns); ` +
      `${RETIRED_COLUMN} ${actualWord} (${expectedWord}); ` +
      `${DISPLAY_NAME_INDEX} ${indexState} (expected present, every space ignored)`,
  );
  console.log(
    `models: ${MODELS_COLUMNS.map(({ name }) => `${name} ${modelsFound.get(name) ?? "missing"}`).join(", ")} ` +
      `(${modelsPresent} of ${MODELS_COLUMNS.length} columns)`,
  );
  console.log(
    userBlanksFound.size === 0
      ? `user_blanks missing (0 of ${USER_BLANKS_COLUMNS.length} columns)`
      : `user_blanks: ${USER_BLANKS_COLUMNS.map(({ name }) => `${name} ${userBlanksFound.get(name) ?? "missing"}`).join(", ")} ` +
          `(${userBlanksPresent} of ${USER_BLANKS_COLUMNS.length} columns)`,
  );
  console.log(
    ratingsFound.size === 0
      ? `model_ratings missing (0 of ${MODEL_RATINGS_COLUMNS.length} columns)`
      : `model_ratings: ${MODEL_RATINGS_COLUMNS.map(({ name }) => `${name} ${ratingsFound.get(name) ?? "missing"}`).join(", ")} ` +
          `(${ratingsPresent} of ${MODEL_RATINGS_COLUMNS.length} columns)`,
  );
  console.log(
    `blanks: ${BLANKS_COLUMNS.map(({ name }) => `${name} ${blanksFound.get(name) ?? "missing"}`).join(", ")} ` +
      `(${blanksPresent} of ${BLANKS_COLUMNS.length} columns)`,
  );
  console.log(
    `display name key: ${spellingsAgreeing} of ${DISPLAY_NAME_SPELLINGS.length} spellings of Salt Line fold to ` +
      `${DISPLAY_NAME_FOLDED} here, as the app folds them; this database's \\s alone takes out a no-break space: ` +
      `${bareTakesNoBreakSpace ? "yes" : "no"}`,
  );
  console.log(
    entitlementsFound.size === 0
      ? `account_entitlements missing (0 of ${ACCOUNT_ENTITLEMENTS_COLUMNS.length} columns)`
      : `account_entitlements: ${ACCOUNT_ENTITLEMENTS_COLUMNS.map(({ name }) => `${name} ${entitlementsFound.get(name) ?? "missing"}`).join(", ")} ` +
          `(${entitlementsPresent} of ${ACCOUNT_ENTITLEMENTS_COLUMNS.length} columns), primary key ${entitlementsKeyPresent ? "present" : "missing"}, ` +
          `customer index ${entitlementsCustomerIndexPresent ? "present" : "missing"}`,
  );
  console.log(
    proFileEventsFound.size === 0
      ? `pro_file_events missing (0 of ${PRO_FILE_EVENTS_COLUMNS.length} columns)`
      : `pro_file_events: ${PRO_FILE_EVENTS_COLUMNS.map(({ name }) => `${name} ${proFileEventsFound.get(name) ?? "missing"}`).join(", ")} ` +
          `(${proFileEventsPresent} of ${PRO_FILE_EVENTS_COLUMNS.length} columns), index ${proFileEventsIndexPresent ? "present" : "missing"}`,
  );
  console.log(
    billingConsentsFound.size === 0
      ? `billing_consents missing (0 of ${BILLING_CONSENTS_COLUMNS.length} columns)`
      : `billing_consents: ${BILLING_CONSENTS_COLUMNS.map(({ name }) => `${name} ${billingConsentsFound.get(name) ?? "missing"}`).join(", ")} ` +
          `(${billingConsentsPresent} of ${BILLING_CONSENTS_COLUMNS.length} columns), index ${billingConsentsIndexPresent ? "present" : "missing"}`,
  );
  console.log(
    planChoicesFound.size === 0
      ? `plan_choices missing (0 of ${PLAN_CHOICES_COLUMNS.length} columns)`
      : `plan_choices: ${PLAN_CHOICES_COLUMNS.map(({ name }) => `${name} ${planChoicesFound.get(name) ?? "missing"}`).join(", ")} ` +
          `(${planChoicesPresent} of ${PLAN_CHOICES_COLUMNS.length} columns)`,
  );
  console.log(
    emailAnswersFound.size === 0
      ? `email_answers missing (0 of ${EMAIL_ANSWERS_COLUMNS.length} columns)`
      : `email_answers: ${EMAIL_ANSWERS_COLUMNS.map(({ name }) => `${name} ${emailAnswersFound.get(name) ?? "missing"}`).join(", ")} ` +
          `(${emailAnswersPresent} of ${EMAIL_ANSWERS_COLUMNS.length} columns), index ${emailAnswersIndexPresent ? "present" : "missing"}`,
  );
  console.log(`drizzle migrations recorded: ${recorded}`);

  if (thinTipsFlag) {
    // Read-only: one more select, a bound parameter for the floor, never a string-built limit.
    const floor = MIN_FOIL_THICKNESS_MM - FIT_EPSILON_MM;
    const thinResult = await db.execute(sql`
      select
        count(*) as total,
        count(*) filter (where nose_tip_thickness_mm < ${floor}) as nose,
        count(*) filter (where tail_tip_thickness_mm < ${floor}) as tail
      from user_preferences
    `);
    const thinRow = thinResult.rows[0] as { total: unknown; nose: unknown; tail: unknown } | undefined;
    const total = String(thinRow?.total ?? 0);
    const nose = String(thinRow?.nose ?? 0);
    const tail = String(thinRow?.tail ?? 0);
    console.log(
      `account tip defaults under ${formatMark(MIN_FOIL_THICKNESS_MM, "imperial")}: nose ${nose}, tail ${tail} ` +
        `(of ${total} accounts with settings)`,
    );
  }

  if (
    present !== NEW_COLUMNS.length ||
    modelsPresent !== MODELS_COLUMNS.length ||
    userBlanksPresent !== USER_BLANKS_COLUMNS.length ||
    ratingsPresent !== MODEL_RATINGS_COLUMNS.length ||
    blanksPresent !== BLANKS_COLUMNS.length ||
    entitlementsPresent !== ACCOUNT_ENTITLEMENTS_COLUMNS.length ||
    !entitlementsKeyPresent ||
    !entitlementsCustomerIndexPresent ||
    proFileEventsPresent !== PRO_FILE_EVENTS_COLUMNS.length ||
    !proFileEventsIndexPresent ||
    billingConsentsPresent !== BILLING_CONSENTS_COLUMNS.length ||
    !billingConsentsIndexPresent ||
    planChoicesPresent !== PLAN_CHOICES_COLUMNS.length ||
    emailAnswersPresent !== EMAIL_ANSWERS_COLUMNS.length ||
    !emailAnswersIndexPresent ||
    retiredPresent !== expectPresent ||
    !indexIgnoresSpaces ||
    spellingsAgreeing !== DISPLAY_NAME_SPELLINGS.length
  ) {
    process.exitCode = 1;
  }
}

/**
 * A failure in words that never quote the database driver: its own message can name the database
 * host (`getaddrinfo ENOTFOUND ep-…neon.tech`), so by default only the error's kind (`name`) and
 * its `code`, when it has one, are printed. `--verbose` appends the driver's message for debugging.
 */
function describeFailure(error: unknown): string {
  const name = error instanceof Error ? error.name : typeof error;
  const rawCode =
    typeof error === "object" && error !== null && "code" in error ? (error as { code: unknown }).code : undefined;
  const kind = rawCode === undefined || rawCode === null ? name : `${name}, code ${String(rawCode)}`;
  if (process.argv.includes("--verbose")) {
    return `(${kind}): ${error instanceof Error ? error.message : String(error)}`;
  }
  return `(${kind}). Run again with --verbose to see the database driver's own message.`;
}

main().catch((error: unknown) => {
  console.error(`Could not check the user_preferences columns ${describeFailure(error)}`);
  process.exitCode = 1;
});
