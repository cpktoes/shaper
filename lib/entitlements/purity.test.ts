import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The tier table and the reader stay pure, and the server's reader can never write (Phase 25, SRV-02). Source-contract
 * tests in the idiom of `components/brand/brand-source.test.ts` and `lib/billing/stripe-isolation.test.ts`: read the
 * real files, strip comments (so a sentence in a comment can never trip an assertion), and check a structural property.
 * Each rule is a small pure detector that answers a plain sentence or null, tried on invented offenders as well as run
 * over the real files.
 *
 * Why it matters: the reader takes a record, the switch's state, whether the caller is signed in, a view and the time,
 * and nothing else. If it could import Clerk, a session's claims would have a way in; if the server's reader could
 * write, the dev picker would stop being a view and become a grant.
 *
 * Phase 30 (plan 30-01) changed one rule here on purpose, in the open. The reader used to import the tier table and
 * nothing else. It now also imports `./founding`, the one rule for an early user's dates, because the free month is
 * worked out from the launch moment on the account's record and those dates must come from one place. That file is
 * held to the strictest rule there is: like the tier table it imports nothing at all, so nothing new can reach the
 * reader through it. The reader's allow-list below is therefore two files, and `founding.ts` is the fourth pure file.
 * Every other rule stands as it was, the one that `entitlementsFor` takes only record, mode, signedIn, view and now
 * included: the launch moment arrives on the record, not as a sixth thing passed in.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

const TIER_TABLE = "lib/entitlements/tier-table.ts";
const READER = "lib/entitlements/reader.ts";
const BOARD_LIMITS = "lib/entitlements/board-limits.ts";
const FOUNDING = "lib/entitlements/founding.ts";

/** Everything the reader may import (Phase 30): the tier table, and the early users' dates, which itself imports nothing. */
const READER_MAY_IMPORT: readonly string[] = ["./tier-table", "./founding"];
const SERVER_READER = "lib/entitlements-server.ts";

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

function read(relativePath: string): string {
  return readFileSync(join(REPO_ROOT, relativePath), "utf8");
}

const SKIP_DIRS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);

/** Every `.ts`/`.tsx` source file under these folders, test files left out, as repository-relative paths. */
function sourceFiles(...folders: string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(path);
      } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts")) {
        out.push(relative(REPO_ROOT, path));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out;
}

/** True when a file's first statement is the `"use client"` directive (it runs in the browser). */
function isClientFile(source: string): boolean {
  return /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(source);
}

/**
 * Every module a file reaches, as written: `import … from`, `export … from`, a bare `import "…"`, a dynamic
 * `import("…")` and a `require("…")`, in single, double or back-tick quotes.
 */
function importsOf(source: string): string[] {
  const stripped = stripComments(source);
  return [
    ...stripped.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/(?:^|\n)\s*import\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/\bimport\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
    ...stripped.matchAll(/\brequire\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
  ].map((m) => m[1]);
}

/** What a pure entitlements file may never even name in its code: React, a database, Clerk, Next or the billing folder. */
const IMPURE_NAMES = /\breact\b|drizzle|@clerk|\bnext\/|lib\/billing|\bbilling\//i;

/**
 * Judges one of the pure files. `allowed` is the complete list of modules it may import (none for the tier table and
 * for the early users' dates, those two alone for the reader). Answers a plain sentence, or null when the file is pure.
 */
function pureFileViolation(path: string, source: string, allowed: readonly string[]): string | null {
  const strangers = importsOf(source).filter((spec) => !allowed.includes(spec));
  if (strangers.length > 0) {
    const may = allowed.length === 0 ? "nothing" : `only ${allowed.join(", ")}`;
    return `${path} imports ${strangers.join(", ")}: it may import ${may}, so no claim, database, Clerk or Stripe can reach the tier rules`;
  }
  const named = stripComments(source).match(IMPURE_NAMES);
  if (named) return `${path} names ${named[0]} in its code: the tier table and the reader know nothing of React, a database, Clerk, Next or billing`;
  return null;
}

/** A module that is, or opens, a database connection. */
const DATABASE_CLIENT = /(?:^|\/)db\/client(?:\.ts)?$|^drizzle-orm(?:\/|$)|^@neondatabase\/|(?:^|\/)db\/schema(?:\.ts)?$/;

/**
 * Judges the server's reader: it may read the account record through the one query, but it holds no database client
 * of its own and writes nothing, not even a cookie. Answers a plain sentence, or null.
 */
function serverReaderViolation(path: string, source: string): string | null {
  const clients = importsOf(source).filter((spec) => DATABASE_CLIENT.test(spec));
  if (clients.length > 0) {
    return `${path} imports ${clients.join(", ")}: the server's reader holds no database client, it only calls the one read in lib/db/queries.ts`;
  }
  const stripped = stripComments(source);
  const write = stripped.match(/\.\s*(insert|update|delete|batch|execute)\s*\(/);
  if (write) return `${path} calls .${write[1]}(: the server's reader never writes, so the dev picker stays a view and is never a grant`;
  if (/\.\s*set\s*\(/.test(stripped)) return `${path} calls .set(: the server's reader never writes, not even a cookie`;
  if (/\bsessionClaims\b|\bpublicMetadata\b|\bpublic_metadata\b/.test(stripped)) {
    return `${path} reads the session's claims or an account's metadata: a mark set by hand in Clerk must have no way in`;
  }
  return null;
}

/** Answers a plain sentence when a browser file imports the server's reader, or null. */
function clientImportViolation(path: string, source: string): string | null {
  if (!isClientFile(source)) return null;
  const reached = importsOf(source).filter((spec) => /(?:^|\/)entitlements-server(?:\.ts)?$/.test(spec));
  if (reached.length === 0) return null;
  return `${path} is a browser file and imports ${reached.join(", ")}: what an account may do is decided on the server and handed to the page`;
}

describe("the tier table imports nothing", () => {
  it("lib/entitlements/tier-table.ts has no import at all", () => {
    expect(importsOf(read(TIER_TABLE))).toEqual([]);
    expect(pureFileViolation(TIER_TABLE, read(TIER_TABLE), [])).toBeNull();
  });
});

describe("the reader imports only the tier table and the early users' dates", () => {
  it("lib/entitlements/reader.ts imports exactly ./tier-table and ./founding", () => {
    expect([...new Set(importsOf(read(READER)))].sort()).toEqual([...READER_MAY_IMPORT].sort());
    expect(pureFileViolation(READER, read(READER), READER_MAY_IMPORT)).toBeNull();
  });

  it("the reader with only the tier table allowed is caught: ./founding is a rule that was changed, not one that lapsed", () => {
    expect(pureFileViolation(READER, read(READER), ["./tier-table"])).toContain(`${READER} imports ./founding`);
  });

  it("no pure file names React, a database, Clerk, Next or the billing folder in its code", () => {
    for (const file of [TIER_TABLE, READER, FOUNDING]) expect(stripComments(read(file)), file).not.toMatch(IMPURE_NAMES);
  });

  it("the early users' dates are the fourth pure file: lib/entitlements/founding.ts has no import at all (Phase 30)", () => {
    const source = read(FOUNDING);
    expect(importsOf(source)).toEqual([]);
    expect(pureFileViolation(FOUNDING, source, [])).toBeNull();
    expect(stripComments(source), FOUNDING).not.toMatch(IMPURE_NAMES);
  });

  it("an invented dates file that imports anything at all, the tier table included, is caught", () => {
    const said = pureFileViolation(FOUNDING, 'import { TIER_IDS } from "./tier-table";\nexport const FREE_MONTHS = TIER_IDS.length;\n', []);
    expect(said).toContain(`${FOUNDING} imports ./tier-table`);
    expect(said).toContain("it may import nothing");
  });

  it("the saved-board rule is the third pure file: lib/entitlements/board-limits.ts imports exactly ./tier-table (Phase 28)", () => {
    const source = read(BOARD_LIMITS);
    expect(importsOf(source)).toEqual(["./tier-table"]);
    expect(pureFileViolation(BOARD_LIMITS, source, ["./tier-table"])).toBeNull();
    expect(stripComments(source), BOARD_LIMITS).not.toMatch(IMPURE_NAMES);
  });

  it("the reader's one function takes no claims: its parameter names only record, mode, signedIn, view and now", () => {
    const source = stripComments(read(READER));
    const signature = source.match(/export function entitlementsFor\(input:\s*\{([\s\S]*?)\}\):\s*Entitlements/);
    expect(signature, "entitlementsFor's signature").not.toBeNull();
    const names = [...signature![1].matchAll(/(\w+)\s*:/g)].map((m) => m[1]);
    expect(names).toEqual(["record", "mode", "signedIn", "view", "now"]);
  });

  it.each([
    ["Clerk's server", 'import { auth } from "@clerk/nextjs/server";'],
    ["Clerk, by a dynamic import", 'const { auth } = await import("@clerk/nextjs/server");'],
    ["Clerk, by a require", 'const clerk = require("@clerk/nextjs/server");'],
    ["Clerk, by a back-tick dynamic import", "const clerk = await import(`@clerk/nextjs/server`);"],
    ["React", 'import { cache } from "react";'],
    ["the request's cookies", 'import { cookies } from "next/headers";'],
    ["the database client", 'import { db } from "@/lib/db/client";'],
    ["the query file", 'import { readAccountEntitlement } from "../db/queries";'],
    ["Drizzle", 'import { eq } from "drizzle-orm";'],
    ["the billing folder", 'import { priceFor } from "@/lib/billing/catalogue";'],
    ["the old hand-mark reader", 'import { isPremiumClaims } from "@/lib/premium";'],
    ["a type from Clerk", 'import type { JwtPayload } from "@clerk/types";'],
  ])("an invented reader that imports %s is caught with a plain sentence", (_name, line) => {
    const invented = `import { FEATURES } from "./tier-table";\n${line}\nexport const x = FEATURES;\n`;
    const said = pureFileViolation(READER, invented, READER_MAY_IMPORT);
    expect(said).toContain(`${READER} imports`);
    expect(said).toContain("it may import only ./tier-table, ./founding");
  });

  it("an invented tier table that imports anything at all is caught", () => {
    const said = pureFileViolation(TIER_TABLE, 'import { z } from "zod";\nexport const TIER_IDS = [];\n', []);
    expect(said).toContain(`${TIER_TABLE} imports zod`);
    expect(said).toContain("it may import nothing");
  });

  it("an invented reader that only names Clerk in its code, with no import, is caught too", () => {
    const invented = 'import { FEATURES } from "./tier-table";\nexport const from = "@clerk/nextjs";\nexport const x = FEATURES;\n';
    expect(pureFileViolation(READER, invented, READER_MAY_IMPORT)).toContain("names @clerk");
  });

  it("a sentence in a comment is never mistaken for an import", () => {
    const commented = '/** Never import { auth } from "@clerk/nextjs/server" here. */\n// import React from "react";\nimport { FEATURES } from "./tier-table";\nexport const x = FEATURES;\n';
    expect(pureFileViolation(READER, commented, READER_MAY_IMPORT)).toBeNull();
  });
});

describe("the server's reader reads one record and writes nothing", () => {
  it("lib/entitlements-server.ts imports no database client and holds no insert, update or delete", () => {
    const source = read(SERVER_READER);
    expect(serverReaderViolation(SERVER_READER, source)).toBeNull();
    const stripped = stripComments(source);
    expect(stripped).not.toMatch(/\bdb\s*\.\s*(insert|update|delete)\b/);
    expect(importsOf(source).filter((spec) => DATABASE_CLIENT.test(spec))).toEqual([]);
  });

  it("it reaches the account record through the one read in lib/db/queries.ts, and through nothing else in lib/db/", () => {
    const fromDb = importsOf(read(SERVER_READER)).filter((spec) => /(?:^|\/)db\//.test(spec));
    expect(fromDb).toEqual(["./db/queries"]);
    expect(stripComments(read(SERVER_READER))).toMatch(/import\s*\{\s*readAccountEntitlement\s*\}\s*from\s*"\.\/db\/queries"/);
  });

  it("it takes only the user id from the session: the token's claims are never read", () => {
    const stripped = stripComments(read(SERVER_READER));
    expect(stripped).toMatch(/const\s*\{\s*userId\s*\}\s*=\s*await auth\(\)/);
    expect(stripped).not.toMatch(/sessionClaims|publicMetadata|public_metadata/);
  });

  it("it reads the server's settings as literal property accesses, the form Next inlines in a real build", () => {
    const stripped = stripComments(read(SERVER_READER));
    for (const name of ["NODE_ENV", "SHAPER_TIERS_LIVE", "VERCEL_ENV", "SHAPER_TIER_PICKER", "SHAPER_BRAND_STAND_IN"]) {
      expect(stripped, name).toContain(`process.env.${name}`);
    }
    expect(stripped).not.toMatch(/process\.env\s*\[/);
    expect(stripped).not.toMatch(/=\s*process\.env\s*[;,)\n]/);
    expect(stripped).not.toMatch(/const\s+\w+\s*=\s*process\.env\.NODE_ENV/);
  });

  it.each([
    ["imports the database client", 'import { db } from "./db/client";\nexport const x = db;', "imports ./db/client"],
    ["imports the client by the project's alias", 'import { db } from "@/lib/db/client";\nexport const x = db;', "imports @/lib/db/client"],
    ["imports the schema to write a row", 'import { accountEntitlements } from "./db/schema";\nexport const x = accountEntitlements;', "imports ./db/schema"],
    ["imports Drizzle", 'import { eq } from "drizzle-orm";\nexport const x = eq;', "imports drizzle-orm"],
    ["inserts a record for the picked tier", "export async function grant(db) { await db.insert(table).values({ grantTier: 'high' }); }", "calls .insert("],
    ["updates a record", "export async function grant(db) { await db\n    .update(table).set({ grantTier: 'high' }); }", "calls .update("],
    ["deletes a record", "export async function drop(db) { await db.delete(table); }", "calls .delete("],
    ["sets a cookie on the server", 'export async function pick(store) { store.set("shaper-tier-view", "high"); }', "calls .set("],
    ["reads the session's claims", "export async function ask() { const { userId, sessionClaims } = await auth(); return sessionClaims; }", "reads the session's claims"],
    ["reads an account's metadata", "export async function ask(user) { return user.publicMetadata.plan; }", "reads the session's claims or an account's metadata"],
  ])("an invented server reader that %s is caught with a plain sentence", (_name, source, expected) => {
    const said = serverReaderViolation(SERVER_READER, source);
    expect(said).toContain(SERVER_READER);
    expect(said).toContain(expected);
  });
});

describe("what an account may do is decided on the server only", () => {
  it("no browser file under app/ or components/ imports lib/entitlements-server", () => {
    const files = sourceFiles("app", "components");
    const clientFiles = files.filter((file) => isClientFile(read(file)));
    expect(clientFiles.length).toBeGreaterThan(10);
    const offenders = files.map((file) => clientImportViolation(file, read(file))).filter((said) => said !== null);
    expect(offenders).toEqual([]);
  });

  it("nothing under components/ imports it at all", () => {
    for (const file of sourceFiles("components")) {
      expect(importsOf(read(file)).filter((spec) => /entitlements-server/.test(spec)), file).toEqual([]);
    }
  });

  it.each([
    ["by the project's alias", 'import { resolveEntitlements } from "@/lib/entitlements-server";'],
    ["by a relative path", 'import { resolveEntitlements } from "../../lib/entitlements-server";'],
    ["by a dynamic import", 'const m = await import("@/lib/entitlements-server");'],
  ])("an invented browser component that imports it %s is caught with a plain sentence", (_name, line) => {
    const said = clientImportViolation("components/setup/board-rack.tsx", `"use client";\n\n${line}\nexport function Rack() { return null; }\n`);
    expect(said).toContain("components/setup/board-rack.tsx is a browser file and imports");
    expect(said).toContain("decided on the server");
  });

  it("a server file may import it", () => {
    const action = '"use server";\n\nimport { resolveEntitlements } from "@/lib/entitlements-server";\nexport async function go() { return resolveEntitlements(); }\n';
    expect(clientImportViolation("app/design/actions.ts", action)).toBeNull();
  });

  it("the Server Action that makes a board private is where it is asked today", () => {
    expect(importsOf(read("app/design/actions.ts"))).toContain("@/lib/entitlements-server");
  });
});
