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
 * (Phase 21, D-06: one rating per account per board).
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
 * It writes nothing. It prints exactly six lines:
 *   user_preferences: planer_max_depth_mm double precision, deck_skin_mm double precision, tip_style text, hidden_blank_makers text, rack_order text, starred_blanks text, brand_logo text, brand_logo_width integer, brand_logo_height integer, brand_layout text, brand_name text, brand_phone text, brand_address_1 text, brand_address_2 text, brand_contact text, brand_wall_logo text, brand_wall_logo_width integer, brand_wall_logo_height integer, display_name text, brand_in_shop boolean (20 of 20 columns); extra_center_thickness_mm absent (expected absent); user_preferences_display_name_key_idx present, every space ignored (expected present, every space ignored)
 *   models: locked boolean, is_public boolean, hidden_at timestamp with time zone, started_from_id uuid, started_from_name text, copy_count integer (6 of 6 columns)
 *   user_blanks: id uuid, clerk_user_id text, copy jsonb, rocker jsonb, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns)
 *   model_ratings: model_id uuid, clerk_user_id text, stars smallint, created_at timestamp with time zone, updated_at timestamp with time zone (5 of 5 columns)
 *   display name key: 7 of 7 spellings of Salt Line fold to saltline here, as the app folds them; this database's \s alone takes out a no-break space: yes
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
 * `model_ratings` (`model_ratings missing (0 of 5 columns)`). Exits 1 when fewer than
 * 20 of the 20 columns match their types, when fewer than 6 of the 6 `models` columns match theirs,
 * when fewer than 6 of the 6 `user_blanks` columns match theirs, when fewer than 5 of the 5
 * `model_ratings` columns match theirs, when the retired column's actual state differs from the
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
 *   production — quick task 260927-qrn, run once, in the founder's terminal, from the main checkout,
 *   only AFTER the deploy that stops naming the column is live: it pulls the production settings to
 *   a temporary file, checks the column is still there, runs the drop, checks it is gone, and
 *   deletes the file on exit. Any failed step stops the rest.
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts --before-drop && MIGRATE_ENV_FILE=.env.production.pull npx --no-install drizzle-kit migrate && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *   Earlier production runs (plan 12-10, quick 260926-wmf) used the check on its own, after
 *   `npm run db:migrate:prod`.
 *   production — Phase 15 go-live, the founder only (plan 15-13), from the main checkout. Adding
 *   rack_order is ADDITIVE, so it runs BEFORE the push (CLAUDE.md Database): check first (expected
 *   `rack_order missing (4 of 5 columns)`, exit 1), then migrate, then check again (expected
 *   `rack_order text (5 of 5 columns)`, exit 0, one more migration recorded).
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *     npm run db:migrate:prod
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *
 *   production — quick task 261008-lsy (the board lock), the founder only, from the main checkout.
 *   Adding `models.locked` is ADDITIVE, so it runs BEFORE the push (CLAUDE.md Database): check first
 *   (expected `locked missing (0 of 1 columns)`, exit 1), then migrate, then check again (expected
 *   `locked boolean (1 of 1 columns)`, exit 0, one more migration recorded). The same three commands
 *   as the Phase 15 go-live above:
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *     npm run db:migrate:prod
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *
 *   production — quick task 261016-usz (starred blanks on the shaper's account), the founder only,
 *   from the checkout that carries migration 0011 and the Vercel link (the main checkout). Adding
 *   `user_preferences.starred_blanks` is ADDITIVE, so it runs BEFORE the push (CLAUDE.md Database —
 *   every insert into user_preferences names every column, so code that knew the column before
 *   production had it would break every account setting's save): check first (expected
 *   `starred_blanks missing (5 of 6 columns)`, exit 1), then migrate, then check again (expected
 *   `starred_blanks text (6 of 6 columns)`, exit 0, one more migration recorded). The same three
 *   commands as above.
 *
 *   production — quick 261016-mkb (saved blanks with a custom rocker), the founder only, from the
 *   main checkout, at go-live (plan 03), AFTER 261016-usz's column above — the table is migration 0012, numbered
 *   behind that task's 0011. Adding the `user_blanks` table is ADDITIVE, so it runs BEFORE
 *   the push (CLAUDE.md Database): check first (expected `user_blanks missing (0 of 6 columns)`,
 *   exit 1), then migrate, then check again (expected `user_blanks: id uuid, … (6 of 6 columns)`,
 *   exit 0, one more migration recorded). The same three commands as the go-lives above:
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *     npm run db:migrate:prod
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *
 *   production — Phase 19 go-live (plan 19-08), the founder only, from the main checkout. Adding the
 *   twelve brand columns (the nine of migration 0014 and the three wall-logo columns of migration 0015)
 *   is ADDITIVE, so it runs BEFORE the push (CLAUDE.md Database): check first (expected the twelve
 *   `brand_…` columns `missing (6 of 18 columns)`, exit 1), then migrate, then check again (expected
 *   `(18 of 18 columns)`, exit 0, two more migrations recorded). The same three commands as the
 *   go-lives above.
 *
 *   production — Phase 21 go-live (plan 21-09), the founder only, from the main checkout. Migration 0016 (the
 *   Community Board Shop: five `models` columns, the `model_ratings` table and `user_preferences.display_name`) is
 *   ADDITIVE, so it runs BEFORE the push (CLAUDE.md Database). Migration 0017 (plan 21-10, D-31:
 *   `user_preferences.brand_in_shop`, the Show my logo in the Shop switch) and migration 0018 (plan 21-11, D-38: the
 *   unique index `user_preferences_display_name_key_idx` on the folded display name, no column) are additive too and
 *   land in the same one `npm run db:migrate:prod`, so production goes straight from 0015 to 0018: check first
 *   (expected `display_name missing, brand_in_shop missing (18 of 20 columns)` with
 *   `user_preferences_display_name_key_idx missing (expected present)`, `models: locked boolean, is_public missing, …
 *   (1 of 6 columns)` and `model_ratings missing (0 of 5 columns)`, exit 1), then migrate, then check again (expected
 *   `(20 of 20 columns)` with the index `present (expected present)`, `(6 of 6 columns)` and `(5 of 5 columns)`, exit 0,
 *   three more migrations recorded). The same three commands as the go-lives above:
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *     npm run db:migrate:prod
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *
 *   production — quick 261214-kh5, the founder only, from the main checkout. Migration 0019 rebuilds the display-name
 *   index under the same name so a space never makes a different name; it fails as a whole, changing nothing, if two
 *   accounts already hold names that differ only in spaces. So first run the clash query in the quick task's SUMMARY in
 *   Neon's console (it only reads) and change the throwaway account's name in the app until it lists no rows. Then the
 *   same three commands as the go-lives above, BEFORE the push: check first (expected the index
 *   `present, spaces counted (expected present, every space ignored)`, exit 1 — line 5 already reads 7 of 7, since it runs
 *   the new key itself, not the index), then
 *   `npm run db:migrate:prod`, then check again (expected `present, every space ignored (expected present, every space
 *   ignored)`, line 5 `7 of 7`, exit 0, one more migration recorded).
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
 *     npm run db:migrate:prod
 *     bash -c 'trap "rm -f .env.production.pull" EXIT INT TERM; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-preference-columns.ts'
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
    `display name key: ${spellingsAgreeing} of ${DISPLAY_NAME_SPELLINGS.length} spellings of Salt Line fold to ` +
      `${DISPLAY_NAME_FOLDED} here, as the app folds them; this database's \\s alone takes out a no-break space: ` +
      `${bareTakesNoBreakSpace ? "yes" : "no"}`,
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
