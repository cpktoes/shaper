import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Phase 24, SC4: Stripe's SDK is in the project, and nothing a shaper's browser or the live site runs may touch it yet. A
 * promise like that is kept by a test that reads the code, not by care.
 *
 * Every rule below walks the real source fresh on every run (the idiom of lib/photo-isolation.test.ts), so a file added next
 * month is caught the day it appears. Comments are stripped before any match, so a doc comment that talks about Stripe can
 * never trip a rule. Each rule is a small pure function over a file's path and source, so the last case can hand it an
 * invented offender and see it fail: a walk that cannot fail proves nothing.
 *
 * The importer rule is written as a boundary (the billing folder, plus the scripts named for Stripe) and never as a list of
 * today's files, so the phases that add checkout, the portal and the webhook under lib/billing/ never need to edit this test.
 *
 * A second rule closes the way round the first: a file outside that boundary may not import a billing file that itself imports
 * Stripe's SDK, because that would carry the SDK (and the key it reads) into a page or a browser bundle through the side door.
 * It reads the billing folder fresh, so a Stripe-importing file added there is covered the day it appears.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** The folders walked: everything that is code. Anything the site serves or a script runs is in one. */
const WALKED_FOLDERS = ["app", "components", "lib", "db", "scripts"];

/** Every code file at the repository root (proxy.ts, next.config.ts and whatever is added, such as instrumentation.ts) is walked too. */
const ROOT_CODE_FILE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;

/** The root files the walk must always see: they run on every request or every build. */
const ROOT_FILES_THAT_MUST_BE_SEEN = ["proxy.ts", "next.config.ts"];

/** The one folder whose files may import Stripe's SDK. */
export const STRIPE_IMPORTER_FOLDER = "lib/billing/";

/** The scripts that may import it: any script whose name starts `stripe-`. */
export const STRIPE_IMPORTER_SCRIPTS = /^scripts\/stripe-.*\.ts$/;

/** The pure billing modules: the price list, the rules and the plans of work, with no SDK, no framework and no database. */
export const PURE_BILLING_MODULES = [
  "lib/billing/stripe-catalog.ts",
  "lib/billing/portal-configs.ts",
  "lib/billing/founders-guard.ts",
  "lib/billing/test-checkout.ts",
];

/**
 * The one import a pure billing module may take from outside lib/billing: the tier table, where each tier's name and normal
 * price is typed once (Phase 27, D-02). The tier table imports nothing itself (lib/entitlements/purity.test.ts), so a module
 * that reads it is still pure. Allowed by this one spelling, the project's alias, so there is one line to look for.
 */
export const TIER_TABLE_IMPORT = "@/lib/entitlements/tier-table";

/** True only for the tier table by the project's alias, with or without its extension. No other outside file is let in. */
function namesTheTierTable(specifier: string): boolean {
  return specifier === TIER_TABLE_IMPORT || specifier === `${TIER_TABLE_IMPORT}.ts`;
}

/** Strips `//` line comments and block comments. A `//` inside a string such as a web address is left alone: it is only a
 * comment where it follows whitespace or starts the line. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

interface SourceFile {
  /** Path from the repository root, always with forward slashes. */
  path: string;
  /** The source, comments stripped. */
  source: string;
}

/** Every code file under the walked folders, tests included, plus every code file at the root, read fresh. */
function walkSource(): SourceFile[] {
  const found: SourceFile[] = [];
  const read = (full: string) => {
    found.push({
      path: relative(REPO_ROOT, full).split(sep).join("/"),
      source: stripComments(readFileSync(full, "utf8")),
    });
  };
  const visit = (directory: string) => {
    for (const name of readdirSync(directory)) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      const full = join(directory, name);
      if (statSync(full).isDirectory()) {
        visit(full);
        continue;
      }
      if (!/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(name) || name.endsWith(".d.ts")) continue;
      read(full);
    }
  };
  for (const folder of WALKED_FOLDERS) visit(join(REPO_ROOT, folder));
  for (const name of readdirSync(REPO_ROOT)) {
    if (name.startsWith(".") || name.endsWith(".d.ts") || !ROOT_CODE_FILE.test(name)) continue;
    const full = join(REPO_ROOT, name);
    if (statSync(full).isFile()) read(full);
  }
  return found;
}

/** Every module specifier a source imports, exports from, dynamically imports or requires, in quotes or back-ticks. */
function specifiersOf(source: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    // A back-tick string with nothing computed in it is the same import as a quoted one.
    /\bimport\s*\(\s*["'`]([^"'`$]+)["'`]\s*\)/g,
    /\brequire\s*\(\s*["'`]([^"'`$]+)["'`]\s*\)/g,
  ];
  for (const pattern of patterns) for (const match of source.matchAll(pattern)) found.push(match[1]);
  return found;
}

/** True when a specifier names Stripe's SDK: the package itself, or a file inside it. */
function namesStripe(specifier: string): boolean {
  return specifier === "stripe" || specifier.startsWith("stripe/");
}

/** True when a file imports Stripe's SDK in any of the ways above. */
function importsStripe(source: string): boolean {
  return specifiersOf(source).some(namesStripe);
}

/**
 * True when a specifier names the site owner's mark, `lib/founder` (who may Unhide a Shop board). The founders' price is a
 * different thing with a similar name, and no billing rule may ever be decided by the site owner's mark.
 */
function namesSiteOwnerMark(specifier: string): boolean {
  return /(?:^|\/)founder(?:\.[cm]?[jt]sx?)?$/.test(specifier);
}

/** Importer rule: who may import Stripe's SDK. Answers the plain sentence the failure shows, or null when the file is fine. */
function stripeImporterViolation(path: string, source: string): string | null {
  if (!importsStripe(source)) return null;
  if (path.startsWith(STRIPE_IMPORTER_FOLDER) || STRIPE_IMPORTER_SCRIPTS.test(path)) return null;
  return (
    `${path} imports stripe. Only the files under ${STRIPE_IMPORTER_FOLDER} and the scripts named scripts/stripe-*.ts may ` +
    `import Stripe's SDK, so no page, no component and nothing that runs on every request can reach Stripe or its key.`
  );
}

/** The pure billing module a specifier names, as a path from the repository root, or null when it names anything else. */
function pureBillingModuleNamed(specifier: string): string | null {
  const local = /^\.\/([^/]+?)(?:\.ts)?$/.exec(specifier) ?? /^@\/lib\/billing\/([^/]+?)(?:\.ts)?$/.exec(specifier);
  if (!local) return null;
  const path = `${STRIPE_IMPORTER_FOLDER}${local[1]}.ts`;
  return PURE_BILLING_MODULES.includes(path) ? path : null;
}

/**
 * Pure-module rule: a pure billing module may import only from another pure billing module and from the tier table, so never
 * Stripe's SDK, React, Next, the database, a `node:` module, the site owner's `lib/founder` or any other file outside
 * lib/billing. Answers the plain sentence the failure shows, or null when the file is fine.
 */
function pureModuleViolation(path: string, source: string): string | null {
  const outside = specifiersOf(source).filter(
    (specifier) => pureBillingModuleNamed(specifier) === null && !namesTheTierTable(specifier),
  );
  if (outside.length === 0) return null;
  return (
    `${path} imports ${outside.join(", ")}. It is a pure billing module: its figures and rules are tested with no Stripe ` +
    `account and no network, so it may import only from another pure billing module (${PURE_BILLING_MODULES.join(", ")}) ` +
    `and from the tier table (${TIER_TABLE_IMPORT}), which imports nothing.`
  );
}

/**
 * Where a specifier points, as a path from the repository root without its extension, or null for a package or anything not
 * written as a project path. `from` is the importing file's own path, so a relative specifier can be followed.
 */
function resolvedPath(from: string, specifier: string): string | null {
  const stripExtension = (value: string) => value.replace(/\.(?:[cm]?[jt]sx?)$/, "");
  if (specifier.startsWith("@/")) return stripExtension(specifier.slice(2));
  if (specifier.startsWith(".")) return stripExtension(posix.normalize(posix.join(posix.dirname(from), specifier)));
  return null;
}

/** The billing files (tests aside) that import Stripe's SDK, as paths from the repository root without their extension. */
function billingFilesImportingStripe(files: readonly SourceFile[]): string[] {
  return files
    .filter((file) => file.path.startsWith(STRIPE_IMPORTER_FOLDER) && !/\.test\.[cm]?[jt]sx?$/.test(file.path) && importsStripe(file.source))
    .map((file) => file.path.replace(/\.(?:[cm]?[jt]sx?)$/, ""));
}

/**
 * Side-door rule: a file outside the billing folder and the scripts named for Stripe may not import a billing file that imports
 * Stripe's SDK. `stripeBilling` is those billing files, from `billingFilesImportingStripe`. Answers the plain sentence the
 * failure shows, or null when the file is fine.
 */
function billingSideDoorViolation(path: string, source: string, stripeBilling: readonly string[]): string | null {
  if (path.startsWith(STRIPE_IMPORTER_FOLDER) || STRIPE_IMPORTER_SCRIPTS.test(path)) return null;
  const reached = specifiersOf(source).filter((specifier) => {
    const target = resolvedPath(path, specifier);
    return target !== null && stripeBilling.includes(target);
  });
  if (reached.length === 0) return null;
  return (
    `${path} imports ${reached.join(", ")}, a billing file that imports Stripe's SDK. Only the files under ${STRIPE_IMPORTER_FOLDER} ` +
    `and the scripts named scripts/stripe-*.ts may reach Stripe, so no page, no component and nothing that runs on every request ` +
    `can pull the SDK or its key in through a billing file.`
  );
}

describe("who may import Stripe's SDK (SC4, T-24-05)", () => {
  const files = walkSource();

  it("the walk reads the real source: the folders, every root code file and the catalogue script", () => {
    expect(files.length).toBeGreaterThan(200);
    const paths = files.map((file) => file.path);
    for (const file of ROOT_FILES_THAT_MUST_BE_SEEN) expect(paths).toContain(file);
    // Every root file is walked, not only the two that must be seen: the config files at the root are there too.
    expect(paths).toContain("vitest.config.ts");
    expect(paths.some((path) => !path.includes("/") && path.endsWith(".mjs"))).toBe(true);
    expect(paths).toContain("scripts/stripe-catalog.ts");
    expect(paths.some((path) => path.startsWith("app/"))).toBe(true);
    expect(paths.some((path) => path.startsWith("components/"))).toBe(true);
  });

  it("no file outside lib/billing/ and scripts/stripe-*.ts imports stripe", () => {
    const violations = files.flatMap((file) => stripeImporterViolation(file.path, file.source) ?? []);
    expect(violations).toEqual([]);
  });

  it("the catalogue script is seen importing stripe, so the walk is known to see a dynamic import", () => {
    const script = files.find((file) => file.path === "scripts/stripe-catalog.ts");
    expect(script).toBeDefined();
    expect(importsStripe(script?.source ?? "")).toBe(true);
    expect(script?.source).toContain('import("stripe")');
    expect(stripeImporterViolation("scripts/stripe-catalog.ts", script?.source ?? "")).toBeNull();
  });

  it("no file outside lib/billing/ and scripts/stripe-*.ts imports a billing file that imports stripe", () => {
    const stripeBilling = billingFilesImportingStripe(files);
    const violations = files.flatMap((file) => billingSideDoorViolation(file.path, file.source, stripeBilling) ?? []);
    expect(violations).toEqual([]);
  });

  it("the billing folder is read fresh: the files that import stripe there are found, and the pure ones are not among them", () => {
    const stripeBilling = billingFilesImportingStripe(files);
    for (const pure of PURE_BILLING_MODULES) expect(stripeBilling).not.toContain(pure.replace(/\.ts$/, ""));
    for (const path of stripeBilling) expect(path.startsWith(STRIPE_IMPORTER_FOLDER)).toBe(true);
  });

  it.each([
    ["a default import", 'import Stripe from "stripe";'],
    ["a type import", "import type Stripe from 'stripe';"],
    ["a bare import", 'import "stripe";'],
    ["a dynamic import", 'const { default: Stripe } = await import("stripe");'],
    ["a require", 'const Stripe = require("stripe");'],
    ["a back-tick dynamic import", "const { default: Stripe } = await import(`stripe`);"],
    ["a back-tick require", "const Stripe = require(`stripe`);"],
    ["a dynamic import split over lines", 'const { default: Stripe } = await import(\n  "stripe"\n);'],
    ["a file inside the package", 'import { x } from "stripe/esm/Error.js";'],
  ])("an invented offender, an app route with %s, is caught with a plain sentence", (_name, line) => {
    const said = stripeImporterViolation("app/api/checkout/route.ts", `${line}\nexport async function POST() {}\n`);
    expect(said).toContain("app/api/checkout/route.ts imports stripe");
    expect(said).toContain("lib/billing/");
  });

  it.each([
    ["a component", "components/pricing/subscribe-button.tsx"],
    ["a library file outside the billing folder", "lib/premium.ts"],
    ["the request proxy", "proxy.ts"],
    ["the build settings", "next.config.ts"],
    ["a script not named for Stripe", "scripts/seed-blanks.ts"],
    ["a script that only has stripe inside its name", "scripts/my-stripe-thing.ts"],
    ["a folder that only starts like the billing folder", "lib/billing-old/client.ts"],
  ])("an invented offender, %s, is caught as well", (_name, path) => {
    expect(stripeImporterViolation(path, 'import Stripe from "stripe";')).toContain(`${path} imports stripe`);
  });

  it.each([
    ["a file in the billing folder", "lib/billing/stripe-client.ts"],
    ["a test in the billing folder", "lib/billing/stripe-client.test.ts"],
    ["a script named for Stripe", "scripts/stripe-test-checkout.ts"],
  ])("%s may import stripe", (_name, path) => {
    expect(stripeImporterViolation(path, 'import Stripe from "stripe";')).toBeNull();
  });

  describe("the side door: a billing file that imports stripe, reached from outside", () => {
    const stripeBilling = ["lib/billing/stripe-client", "lib/billing/checkout"];
    const body = "\nexport const x = 1;\n";

    it.each([
      ["a page, by the project's alias", "app/pricing/page.tsx", 'import { stripeClient } from "@/lib/billing/stripe-client";'],
      ["a page, with the extension", "app/pricing/page.tsx", 'import { stripeClient } from "@/lib/billing/stripe-client.ts";'],
      ["a component, by a relative path", "components/pricing/button.tsx", 'import { go } from "../../lib/billing/checkout";'],
      ["a route handler, by a dynamic import", "app/api/checkout/route.ts", 'const m = await import("@/lib/billing/checkout");'],
      ["a back-tick dynamic import", "app/api/checkout/route.ts", "const m = await import(`@/lib/billing/checkout`);"],
      ["the request proxy", "proxy.ts", 'import { stripeClient } from "./lib/billing/stripe-client";'],
      ["a library file outside the billing folder", "lib/premium.ts", 'import { go } from "./billing/checkout";'],
      ["a root file", "instrumentation.ts", 'import { go } from "@/lib/billing/checkout";'],
    ])("an invented offender, %s, is caught with a plain sentence", (_name, path, line) => {
      const said = billingSideDoorViolation(path, `${line}${body}`, stripeBilling);
      expect(said).toContain(`${path} imports`);
      expect(said).toContain("a billing file that imports Stripe's SDK");
      expect(said).toContain("lib/billing/");
    });

    it.each([
      ["a file in the billing folder", "lib/billing/portal.ts", 'import { go } from "./checkout";'],
      ["a script named for Stripe", "scripts/stripe-catalog.ts", 'import { go } from "../lib/billing/checkout";'],
      ["a page using a pure billing module", "app/pricing/page.tsx", 'import { PRICES } from "@/lib/billing/stripe-catalog";'],
      ["a page using a file whose name only starts the same", "app/pricing/page.tsx", 'import { x } from "@/lib/billing/checkout-copy";'],
      ["a page importing a package", "app/pricing/page.tsx", 'import { x } from "checkout";'],
      ["a comment that mentions the import", "app/pricing/page.tsx", stripComments('// import { go } from "@/lib/billing/checkout"')],
    ])("%s is fine", (_name, path, line) => {
      expect(billingSideDoorViolation(path, `${line}${body}`, stripeBilling)).toBeNull();
    });

    it("finds a billing file that imports stripe from the source it is handed, tests aside", () => {
      const invented: SourceFile[] = [
        { path: "lib/billing/stripe-client.ts", source: 'import Stripe from "stripe";' },
        { path: "lib/billing/stripe-client.test.ts", source: 'import Stripe from "stripe";' },
        { path: "lib/billing/stripe-catalog.ts", source: "export const x = 1;" },
        { path: "lib/other/thing.ts", source: 'import Stripe from "stripe";' },
      ];
      expect(billingFilesImportingStripe(invented)).toEqual(["lib/billing/stripe-client"]);
    });
  });

  it.each([
    ["a package that only starts with the same letters", 'import x from "stripe-mock";'],
    ["Stripe's browser package", 'import { loadStripe } from "@stripe/stripe-js";'],
    ["a local file named for Stripe", 'import { PRICES } from "@/lib/billing/stripe-catalog";'],
    ["a comment that mentions an import", '// import Stripe from "stripe"\nexport const x = 1;'],
  ])("%s is not an import of Stripe's SDK", (_name, source) => {
    expect(stripeImporterViolation("app/page.tsx", stripComments(source))).toBeNull();
  });
});

describe("the pure billing modules import nothing from outside (D-13)", () => {
  const files = walkSource();

  it.each(PURE_BILLING_MODULES.map((path) => [path]))("%s exists and imports only from another pure billing module", (path) => {
    const file = files.find((entry) => entry.path === path);
    expect(file, `${path} is missing`).toBeDefined();
    expect(pureModuleViolation(path, file?.source ?? "")).toBeNull();
  });

  it("the founders' rule never imports the site owner's mark (lib/founder): the two founders are different things", () => {
    const guard = files.find((entry) => entry.path === "lib/billing/founders-guard.ts");
    expect(guard, "lib/billing/founders-guard.ts is missing").toBeDefined();
    const specifiers = specifiersOf(guard?.source ?? "");
    expect(specifiers).toEqual(["./stripe-catalog"]);
    expect(specifiers.filter(namesSiteOwnerMark)).toEqual([]);
  });

  it.each([
    ["by the project's own alias", "@/lib/founder"],
    ["by a relative path", "../founder"],
    ["from the lib folder", "lib/founder"],
    ["with its extension", "../founder.ts"],
  ])("the site owner's mark is recognised %s", (_name, specifier) => {
    expect(namesSiteOwnerMark(specifier)).toBe(true);
  });

  it.each([
    ["the founders' rule itself", "./founders-guard"],
    ["the price list", "./stripe-catalog"],
    ["a file that only ends in the same letters", "@/lib/cofounder"],
  ])("%s is not the site owner's mark", (_name, specifier) => {
    expect(namesSiteOwnerMark(specifier)).toBe(false);
  });

  it("the portal setups are seen importing the price list, so the walk is known to see a pure module's import", () => {
    const portal = files.find((entry) => entry.path === "lib/billing/portal-configs.ts");
    expect(specifiersOf(portal?.source ?? "")).toEqual(["./stripe-catalog"]);
  });

  it("the price list reads the tier table and nothing else, so each tier's name and normal price is typed once (Phase 27, D-02)", () => {
    const catalogue = files.find((entry) => entry.path === "lib/billing/stripe-catalog.ts");
    expect(specifiersOf(catalogue?.source ?? "")).toEqual([TIER_TABLE_IMPORT]);
  });

  it("the test checkouts read the price list, the founders' rule and the tier table, and nothing else", () => {
    const checkouts = files.find((entry) => entry.path === "lib/billing/test-checkout.ts");
    expect([...specifiersOf(checkouts?.source ?? "")].sort()).toEqual(["./founders-guard", "./stripe-catalog", TIER_TABLE_IMPORT].sort());
  });

  it("the tier table is a real file that imports nothing, so letting it in keeps the pure modules pure", () => {
    const tierTable = files.find((entry) => entry.path === `${TIER_TABLE_IMPORT.slice(2)}.ts`);
    expect(tierTable, "lib/entitlements/tier-table.ts is missing").toBeDefined();
    expect(specifiersOf(tierTable?.source ?? "")).toEqual([]);
  });

  it.each([
    ["by the project's alias", 'import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";'],
    ["with its extension", 'import { TIER_NAMES } from "@/lib/entitlements/tier-table.ts";'],
    ["as a type", 'import type { TierId } from "@/lib/entitlements/tier-table";'],
  ])("a pure module importing the tier table %s is fine", (_name, line) => {
    expect(pureModuleViolation("lib/billing/stripe-catalog.ts", `${line}\nexport const x = 1;\n`)).toBeNull();
  });

  it.each([
    ["the tier reader beside the tier table", 'import { entitlementsFor } from "@/lib/entitlements/reader";', "@/lib/entitlements/reader"],
    ["the lock rule beside the tier table", 'import { lockOf } from "@/lib/entitlements/lock";', "@/lib/entitlements/lock"],
    ["the server's tier file", 'import { resolveEntitlements } from "@/lib/entitlements-server";', "@/lib/entitlements-server"],
    ["the tier table by a relative path", 'import { TIER_NAMES } from "../entitlements/tier-table";', "../entitlements/tier-table"],
    ["a file that only starts like the tier table", 'import { x } from "@/lib/entitlements/tier-table-copy";', "@/lib/entitlements/tier-table-copy"],
    ["the price words the page uses", 'import { priceText } from "@/lib/pricing/price-text";', "@/lib/pricing/price-text"],
  ])("an invented offender, a pure module importing %s, is still caught: only the tier table is let in", (_name, line, named) => {
    const said = pureModuleViolation("lib/billing/stripe-catalog.ts", `import { TIER_NAMES } from "${TIER_TABLE_IMPORT}";\n${line}\nexport const x = 1;\n`);
    expect(said).toContain(`lib/billing/stripe-catalog.ts imports ${named}.`);
    expect(said).toContain("pure billing module");
    expect(said).toContain(TIER_TABLE_IMPORT);
  });

  it.each([
    ["Stripe's SDK", 'import type Stripe from "stripe";', "stripe"],
    ["React", 'import { useState } from "react";', "react"],
    ["Next", 'import { headers } from "next/headers";', "next/headers"],
    ["the database", 'import { db } from "@/lib/db/client";', "@/lib/db/client"],
    ["a node module", 'import { readFileSync } from "node:fs";', "node:fs"],
    ["the site owner's mark", 'import { isFounderClaims } from "@/lib/founder";', "@/lib/founder"],
    ["the site owner's mark by a relative path", 'import { isFounderClaims } from "../founder";', "../founder"],
    ["a billing file that is not pure", 'import { stripeClient } from "./stripe-client";', "./stripe-client"],
    ["a file in a folder under billing", 'import { x } from "./server/checkout";', "./server/checkout"],
  ])("an invented offender, a pure module importing %s, is caught with a plain sentence", (_name, line, named) => {
    const said = pureModuleViolation("lib/billing/stripe-catalog.ts", `${line}\nexport const x = 1;\n`);
    expect(said).toContain(`lib/billing/stripe-catalog.ts imports ${named}`);
    expect(said).toContain("pure billing module");
  });

  it.each([
    ["by a relative path", 'import { PRICES } from "./stripe-catalog";'],
    ["with its extension", 'import { PRICES } from "./stripe-catalog.ts";'],
    ["by the project's own alias", 'import { PORTAL_SETUPS } from "@/lib/billing/portal-configs";'],
    ["as a type", 'import type { CatalogueSet } from "./stripe-catalog";'],
  ])("a pure module importing another pure module %s is fine", (_name, line) => {
    expect(pureModuleViolation("lib/billing/portal-configs.ts", line)).toBeNull();
  });
});
