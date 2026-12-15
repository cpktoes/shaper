/**
 * SEEDS THE BLANK CATALOGUE — loads the shipped catalogue (`lib/blanks/shipped-catalog.ts`: the four committed
 * vendor catalogues under `db/seed/blanks/` with the makers' own Shape3D figures laid over them from
 * `shape3d-blanks.generated.json`, Phase 22 — never a CSV parse of its own) and writes it into the `blanks`
 * table: one row per blank, its stations exactly as the catalogue printed them (or, for a blank with a maker's
 * file, as the file gives them every six inches), converted once to millimetres, with an empty cell stored as
 * null — never 0, and never an interpolated value (R8). A blank with a file also carries its curves, the name of
 * its default plug where it has no Natural file, and its other plug rockers, as whole records; a blank without
 * one stores null in those three columns. Nothing but figures and the allow-listed plug names is written — no
 * file name and no text from inside a maker's file is in any column (D-01, D-02).
 *
 * Safe to run again: the whole catalogue goes in as ONE `INSERT … ON CONFLICT (vendor, name)
 * DO UPDATE` statement, so a blank already there is updated in place rather than duplicated. The
 * Neon HTTP driver has no interactive transactions, and it does not need one — a single statement
 * is atomic on its own: either every blank lands or none does. WITHOUT `--prune` the seed only ever
 * adds or updates: it can never remove a blank.
 *
 * `--prune` takes out of the table the blanks that are no longer in the catalogue files. After the
 * upsert it removes every blank whose maker and name are both missing from the files — one
 * statement per blank, matched on maker AND name, one line printed per blank removed:
 *   removed (no longer in the catalogue): <maker> <name>
 * Use it after a blank is renamed in, or withdrawn from, the catalogue files: the next plain run
 * would otherwise fail its count check and name the blank. It is guarded — it refuses, removing
 * nothing and exiting 1, when the catalogue read is empty or when more than
 * `MAX_BLANKS_REMOVED_PER_RUN` (5, in lib/blanks/prune.ts) blanks would go in one run. `--check`
 * never writes, so `--check --prune` is refused before any database work. A board a shaper has
 * already saved is never affected: it carries its own copy of its blank.
 *
 * Every run ends with a read-only count of what the table now holds:
 *   blanks: <total> (US Blanks <n>, Arctic Foam <n>, Marko Foam <n>, Millennium Foam <n>); pickable: <n>
 * then exits 1, with one plain line saying what was expected and what was found, when the table
 * is empty, when its total differs from the catalogue's own count (read through `readShippedCatalog`,
 * never a typed number), or when any one vendor's count differs from that vendor's count in the
 * catalogue — so `--check` fails on an unseeded or half-seeded table, not only on a wrong row.
 * It then prints how many stored blanks carry a maker's curves:
 *   file-backed: <n> of <total> carry curves
 * Finally it checks that every stored blank reads back exactly as the shipped catalogue gives it — stations,
 * curves, default plug name and plug rockers included (exit 1 if one does not).
 *
 * Commands (D-20: nothing in package.json — no npm script, no dependency; `--no-install` means npx
 * can only ever run the tsx already in node_modules, never download one):
 *
 *   development (reads the Neon development branch's settings on its own):
 *     npx --no-install tsx scripts/seed-blanks.ts
 *   development, also removing blanks that have left the catalogue files:
 *     npx --no-install tsx scripts/seed-blanks.ts --prune
 *   read-only check, writes nothing:
 *     npx --no-install tsx scripts/seed-blanks.ts --check
 *   production — the founder only, from the main checkout, ONLY after the migration has run on production AND the
 *   code is pushed and deployed (CLAUDE.md, Database: an additive migration first, then the deploy, then the seed).
 *   THE RECIPE CHANGED (December 2026): Vercel now marks DATABASE_URL and every other Postgres URL Secret, so
 *   `npx vercel env pull --environment=production` writes `[SENSITIVE]` placeholders instead of the real
 *   settings, and `npm run db:migrate:prod` — which pulls that way — silently applies nothing. The founder writes a
 *   small settings file by hand from the connection details on Neon's console for the production branch (DATABASE_URL
 *   for this script), keeps it out of git (the `.env*` pattern already is) and deletes it when the run is done. Name
 *   it in the variable each step reads:
 *     SEED_ENV_FILE=<that file> npx --no-install tsx scripts/seed-blanks.ts
 *     SEED_ENV_FILE=<that file> npx --no-install tsx scripts/seed-blanks.ts --check
 *   (the migration reads MIGRATE_ENV_FILE and the column check CHECK_ENV_FILE the same way — see
 *   scripts/check-preference-columns.ts). No connection string is ever written into the repository, a plan or a message.
 *   After a blank is renamed or withdrawn, the seeding run takes --prune as well, as in development.
 *
 * Which env file is read is controlled by `SEED_ENV_FILE` (default `.env.local`, resolved from the
 * current directory), mirroring `MIGRATE_ENV_FILE` in drizzle.config.ts: when the file exists, any
 * DATABASE_URL / DATABASE_URL_UNPOOLED already in the shell is dropped first, because
 * `process.loadEnvFile` never overwrites a variable that already exists. The connection string is
 * never printed. The database client reads DATABASE_URL the moment it loads, so it is imported only
 * after the env file is loaded.
 */

import { existsSync } from "node:fs";
import path from "node:path";
// Pure and import-free, so it is safe to load before the env file is read.
import { planBlankRemoval, readSeedOptions, staleBlanks } from "../lib/blanks/prune";
import { KNOWN_BLANK_VENDORS } from "../lib/blanks/vendors";

async function main(): Promise<void> {
  const options = readSeedOptions(process.argv.slice(2));
  if (options.status === "refused") {
    console.error(options.reason);
    process.exitCode = 1;
    return;
  }
  const { check: checkOnly, prune } = options;

  const envFile = path.resolve(process.cwd(), process.env.SEED_ENV_FILE ?? ".env.local");
  if (existsSync(envFile)) {
    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
    process.loadEnvFile(envFile);
  } else if (process.env.SEED_ENV_FILE) {
    throw new Error(`SEED_ENV_FILE names ${process.env.SEED_ENV_FILE}, which does not exist`);
  }
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "no DATABASE_URL — run this from the project folder that holds .env.local, or set SEED_ENV_FILE",
    );
  }

  // Relative imports on purpose: the script always uses the lib/ files that sit next to it.
  const { and, eq, sql } = await import("drizzle-orm");
  const { db } = await import("../lib/db/client");
  const { blanks } = await import("../lib/db/schema");
  const { blankRecordToRow, blankRowToRecord } = await import("../lib/db/blanks");
  const { SEED_CSV_DIR } = await import("../lib/blanks/seed-files");
  const { readShippedCatalog } = await import("../lib/blanks/shipped-catalog");
  const { isPickable } = await import("../lib/blanks/catalog");

  const catalog = readShippedCatalog(SEED_CSV_DIR);

  if (!checkOnly) {
    // `excluded.<column>` is the row the insert proposed. Only a column name taken from the schema
    // object ever reaches sql.raw — never a value from the CSVs, which travel as parameters.
    const excluded = (column: { name: string }) => sql.raw(`excluded."${column.name}"`);
    await db
      .insert(blanks)
      .values(catalog.map(blankRecordToRow))
      .onConflictDoUpdate({
        target: [blanks.vendor, blanks.name],
        set: {
          lengthMm: excluded(blanks.lengthMm),
          deckLengthMm: excluded(blanks.deckLengthMm),
          volumeLitres: excluded(blanks.volumeLitres),
          catalogSlug: excluded(blanks.catalogSlug),
          pdfPage: excluded(blanks.pdfPage),
          catalogUrl: excluded(blanks.catalogUrl),
          stations: excluded(blanks.stations),
          // Phase 22: the maker's own curves, the default plug's name and the other plug rockers — null where a blank has none.
          curves: excluded(blanks.curves),
          rockerName: excluded(blanks.rockerName),
          rockers: excluded(blanks.rockers),
          updatedAt: new Date(),
        },
      });

    // --prune only: take out the blanks that have left the catalogue files. The plan decides what
    // may go (and refuses on an empty catalogue or more than the limit); the statement below is
    // this script's only delete, one per blank, matched on maker AND name, values as parameters.
    if (prune) {
      const inTable = await db.select({ vendor: blanks.vendor, name: blanks.name }).from(blanks);
      const plan = planBlankRemoval(inTable, catalog);
      if (plan.status === "refused") {
        console.error(plan.reason);
        process.exitCode = 1;
      } else if (plan.blanks.length === 0) {
        console.log("nothing to remove: every blank in the table is in the catalogue files");
      } else {
        for (const blank of plan.blanks) {
          const removed = await db.delete(blanks)
            .where(and(eq(blanks.vendor, blank.vendor), eq(blanks.name, blank.name)))
            .returning({ vendor: blanks.vendor, name: blanks.name });
          for (const row of removed) {
            console.log(`removed (no longer in the catalogue): ${row.vendor} ${row.name}`);
          }
        }
      }
    }
  }

  // Read-only from here on.
  const rows = await db
    .select({
      vendor: blanks.vendor,
      name: blanks.name,
      lengthMm: blanks.lengthMm,
      deckLengthMm: blanks.deckLengthMm,
      volumeLitres: blanks.volumeLitres,
      catalogSlug: blanks.catalogSlug,
      pdfPage: blanks.pdfPage,
      catalogUrl: blanks.catalogUrl,
      stations: blanks.stations,
      curves: blanks.curves,
      rockerName: blanks.rockerName,
      rockers: blanks.rockers,
    })
    .from(blanks);
  const stored = rows.map(blankRowToRecord);

  const perVendor = (vendor: string) => stored.filter((record) => record.vendor === vendor).length;
  console.log(
    `blanks: ${stored.length} (${KNOWN_BLANK_VENDORS.map((vendor) => `${vendor} ${perVendor(vendor)}`).join(", ")}); pickable: ${stored.filter(isPickable).length}`,
  );
  console.log(`file-backed: ${stored.filter((record) => record.curves).length} of ${stored.length} carry curves`);

  // The counts first: an empty or short table fails here, in --check mode too (WR-03). Every
  // expected number is counted from the catalogue itself.
  const vendors = [...new Set([...catalog, ...stored].map((record) => record.vendor))];
  const vendorMismatches = vendors
    .map((vendor) => ({
      vendor,
      expected: catalog.filter((record) => record.vendor === vendor).length,
      found: perVendor(vendor),
    }))
    .filter(({ expected, found }) => expected !== found);
  if (stored.length === 0 || stored.length !== catalog.length || vendorMismatches.length > 0) {
    const byVendor = vendorMismatches.map(({ vendor, expected, found }) => `${vendor} expected ${expected}, found ${found}`);
    console.error(
      `The blanks table does not hold the whole catalogue: expected ${catalog.length} blanks, found ${stored.length}` +
        (byVendor.length > 0 ? ` (${byVendor.join("; ")})` : "") +
        ".",
    );
    process.exitCode = 1;
  }

  // Without --prune, name any blank the table holds that the catalogue files no longer have. (With
  // --prune a refusal has already said why, so this line is not printed.)
  const leftOver = staleBlanks(stored, catalog);
  if (!prune && leftOver.length > 0) {
    console.error(
      `  no longer in the catalogue files: ${leftOver.map((blank) => `${blank.vendor} ${blank.name}`).join(", ")} — run the seed with --prune to remove ${leftOver.length === 1 ? "it" : "them"}`,
    );
    process.exitCode = 1;
  }

  // Every stored blank must read back exactly as the shipped catalogue gives it — every station value at full
  // precision, every empty cell still null, every curve knot and plug rocker unchanged.
  const expected = new Map(catalog.map((record) => [`${record.vendor}\u0000${record.name}`, record]));
  const differing = stored.filter((record) => {
    const shipped = expected.get(`${record.vendor}\u0000${record.name}`);
    return !shipped || JSON.stringify(shipped) !== JSON.stringify(record);
  });
  const missing = catalog.length - (stored.length - differing.length);
  console.log(
    `matching the shipped catalogue exactly: ${stored.length - differing.length} of ${catalog.length}`,
  );
  if (differing.length > 0) {
    for (const record of differing) {
      console.error(`  differs from (or is not in) the shipped catalogue: ${record.vendor} ${record.name}`);
    }
    process.exitCode = 1;
  }
  if (missing > 0) {
    console.error(`  ${missing} catalogue blank(s) are not in the table`);
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(
    `Could not seed the blank catalogue: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
