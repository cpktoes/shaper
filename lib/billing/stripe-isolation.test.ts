import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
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
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** The folders walked: everything that is code. Anything the site serves or a script runs is in one. */
const WALKED_FOLDERS = ["app", "components", "lib", "db", "scripts"];

/** Two files at the root that run on every request or every build, walked as well. */
const WALKED_ROOT_FILES = ["proxy.ts", "next.config.ts"];

/** The one folder whose files may import Stripe's SDK. */
export const STRIPE_IMPORTER_FOLDER = "lib/billing/";

/** The scripts that may import it: any script whose name starts `stripe-`. */
export const STRIPE_IMPORTER_SCRIPTS = /^scripts\/stripe-.*\.ts$/;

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

/** Every code file under the walked folders, tests included, plus the two root files, read fresh. */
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
  for (const file of WALKED_ROOT_FILES) {
    const full = join(REPO_ROOT, file);
    if (existsSync(full)) read(full);
  }
  return found;
}

/** Every module specifier a source imports, exports from, dynamically imports or requires. */
function specifiersOf(source: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) for (const match of source.matchAll(pattern)) found.push(match[1]);
  return found;
}

/** True when a specifier names Stripe's SDK: the package itself, or a file inside it. */
function namesStripe(specifier: string): boolean {
  return specifier === "stripe" || specifier.startsWith("stripe/");
}

/** True when a file imports Stripe's SDK in any of the four ways. */
function importsStripe(source: string): boolean {
  return specifiersOf(source).some(namesStripe);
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

describe("who may import Stripe's SDK (SC4, T-24-05)", () => {
  const files = walkSource();

  it("the walk reads the real source: the folders, the two root files and the catalogue script", () => {
    expect(files.length).toBeGreaterThan(200);
    const paths = files.map((file) => file.path);
    for (const file of WALKED_ROOT_FILES) expect(paths).toContain(file);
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

  it.each([
    ["a default import", 'import Stripe from "stripe";'],
    ["a type import", "import type Stripe from 'stripe';"],
    ["a bare import", 'import "stripe";'],
    ["a dynamic import", 'const { default: Stripe } = await import("stripe");'],
    ["a require", 'const Stripe = require("stripe");'],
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

  it.each([
    ["a package that only starts with the same letters", 'import x from "stripe-mock";'],
    ["Stripe's browser package", 'import { loadStripe } from "@stripe/stripe-js";'],
    ["a local file named for Stripe", 'import { PRICES } from "@/lib/billing/stripe-catalog";'],
    ["a comment that mentions an import", '// import Stripe from "stripe"\nexport const x = 1;'],
  ])("%s is not an import of Stripe's SDK", (_name, source) => {
    expect(stripeImporterViolation("app/page.tsx", stripComments(source))).toBeNull();
  });
});
