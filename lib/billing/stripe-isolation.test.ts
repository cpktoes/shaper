import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Phase 24, SC4: Stripe's SDK is in the project, and nothing a shaper's browser runs may ever touch it or the key it reads.
 * A promise like that is kept by a test that reads the code, not by care.
 *
 * Every rule below walks the real source fresh on every run (the idiom of lib/photo-isolation.test.ts), so a file added next
 * month is caught the day it appears. Comments are stripped before any match, so a doc comment that talks about Stripe can
 * never trip a rule. Each rule is a small pure function over a file's path and source, so a case can hand it an invented
 * offender and see it fail: a walk that cannot fail proves nothing.
 *
 * The importer rule is written as a boundary (the billing folder, plus the scripts named for Stripe) and never as a list of
 * today's files, so a new file under lib/billing/ needs no edit here.
 *
 * Phase 29 (plan 29-01) changed this file on purpose, because Phase 29 is where the app starts to use Stripe: a shaper presses
 * a button, and the server asks Stripe for a checkout. Until then nothing outside the billing folder could reach a billing
 * file that imports the SDK, and the old side-door rule said so by looking at each file's own imports. That is no longer the
 * whole promise, and it is no longer enough either: a component could reach the SDK through a file that reaches it. So:
 *
 * - **The server's ways in are a named list** (`SERVER_ENTRY_POINTS`): the Server Action files and route files that may reach
 *   Stripe. Each must be a `"use server"` file or a route file, which is what makes it safe: a browser that imports a
 *   `"use server"` file gets a way to call it and none of its code, and a route file is never imported at all. A later plan
 *   that adds a webhook or another action adds its file to the list, in the open, and nothing else here changes.
 * - **Nothing a browser can load may reach Stripe, however many files stand between** (the browser rule). From every file a
 *   browser can load (every `"use client"` file, and everything under components/) the imports are followed to the end,
 *   stopping only at a server entry point. Reaching a file that imports the SDK, or that names the key's setting, fails,
 *   and the sentence says which file, through which files.
 * - **Every other file keeps the old rule**: outside the billing folder, the scripts named for Stripe and the server entry
 *   points, no file may import a billing file that imports the SDK.
 *
 * The price list (`stripe-catalog.ts`) spells the key's setting and holds the founders' prices, so the browser rule also keeps
 * both out of every browser: no page a shaper loads can reach it.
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
  // Phase 29 (plan 29-01): Stripe's answer turned into the facts the app keeps, and where a shaper lands after paying.
  "lib/billing/plan-state.ts",
  "lib/billing/return-path.ts",
  // Phase 29 (plan 29-04): what one write of a plan's copy changed, as the founder is told it.
  "lib/billing/plan-change.ts",
];

/**
 * The server's ways in to Stripe (Phase 29): the Server Action files and route files that may reach a billing file that
 * imports the SDK. See the header. Each is held to be a `"use server"` file or a route file. A plan that adds one adds it here.
 */
export const SERVER_ENTRY_POINTS = [
  "app/actions/billing.ts",
  // Plan 29-04: the address Stripe posts its own messages to. A route file, so nothing imports it. It reads the signing
  // secret's name and Stripe's verifier from the client file, which is why it is named here.
  "app/api/webhooks/stripe/route.ts",
  // Plan 29-07: Delete my account ends the account's plan at Stripe before anything is deleted, so the file its action
  // lives in is handed billing's own dependencies. A "use server" file: the Your data page that calls it gets a way to
  // call it and none of its code.
  "app/actions/account.ts",
  // Plan 29-07: an account deleted from Clerk's side has its plan ended first too, so the address Clerk's own messages
  // arrive at is handed billing's dependencies as well. A route file: nothing imports it, the server runs it for a
  // request that Clerk has signed.
  "app/api/webhooks/clerk/route.ts",
];

/** The key's setting, by either of the two names the code has for it: the setting's own, and the constant that holds it. */
const KEY_SETTING = /\bSTRIPE_SECRET_KEY\b|\bSTRIPE_KEY_ENV\b/;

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
 * Stripe's SDK, unless it is one of the server's named ways in. `stripeBilling` is those billing files, from
 * `billingFilesImportingStripe`. Answers the plain sentence the failure shows, or null when the file is fine.
 */
function billingSideDoorViolation(
  path: string,
  source: string,
  stripeBilling: readonly string[],
  entryPoints: readonly string[] = SERVER_ENTRY_POINTS,
): string | null {
  if (path.startsWith(STRIPE_IMPORTER_FOLDER) || STRIPE_IMPORTER_SCRIPTS.test(path) || entryPoints.includes(path)) return null;
  const reached = specifiersOf(source).filter((specifier) => {
    const target = resolvedPath(path, specifier);
    return target !== null && stripeBilling.includes(target);
  });
  if (reached.length === 0) return null;
  return (
    `${path} imports ${reached.join(", ")}, a billing file that imports Stripe's SDK. Only the files under ${STRIPE_IMPORTER_FOLDER}, ` +
    `the scripts named scripts/stripe-*.ts and the server's named ways in (${entryPoints.join(", ")}) may reach Stripe, so no page, ` +
    `no component and nothing that runs on every request can pull the SDK or its key in through a billing file.`
  );
}

const isTestFile = (path: string) => /\.test\.[cm]?[jt]sx?$/.test(path) || path.includes("/__fixtures__/");

/** True when a file's first statement is `"use client"`: the browser loads it. */
function isUseClient(source: string): boolean {
  return /^\s*["']use client["']/.test(source);
}

/** True when a file's first statement is `"use server"`: a browser that imports it gets a way to call it and none of its code. */
function isUseServer(source: string): boolean {
  return /^\s*["']use server["']/.test(source);
}

/** True for a route file: `route.ts` under app/. Nothing imports one; the server runs it for a request. */
function isRouteFile(path: string): boolean {
  return /^app\/(?:.*\/)?route\.[cm]?[jt]sx?$/.test(path);
}

/** Why a file may not be a server entry point, or null when it may. */
function entryPointViolation(path: string, source: string | undefined): string | null {
  if (source === undefined) return `${path} is named as a server entry point and is not a file.`;
  if (isUseServer(source) || isRouteFile(path)) return null;
  return (
    `${path} is named as a server entry point and is neither a "use server" file nor a route file. Only those two are safe ` +
    `to stop at: a browser that imports anything else gets its code, and everything that code imports.`
  );
}

/** True for a file a browser can load: a `"use client"` file anywhere, and everything under components/. Tests aside. */
function browserCanLoad(file: SourceFile): boolean {
  return !isTestFile(file.path) && (file.path.startsWith("components/") || isUseClient(file.source));
}

/** What makes a file one no browser may reach, or null. */
function stripeReach(source: string): string | null {
  if (importsStripe(source)) return "imports Stripe's SDK";
  if (KEY_SETTING.test(source)) return "names the key's setting";
  return null;
}

/**
 * Browser rule: from every file a browser can load, follow the imports to the end, stopping at a server entry point. Answers
 * one plain sentence for each such file that reaches a file importing Stripe's SDK or naming the key's setting, with the files
 * it went through. `files` is the source to walk, so a case can hand in an invented one.
 */
function browserReachViolations(files: readonly SourceFile[], entryPoints: readonly string[] = SERVER_ENTRY_POINTS): string[] {
  const byPath = new Map<string, SourceFile>();
  for (const file of files) byPath.set(file.path.replace(/\.(?:[cm]?[jt]sx?)$/, ""), file);
  const importsOf = new Map<string, SourceFile[]>();
  const followed = (file: SourceFile): SourceFile[] => {
    const known = importsOf.get(file.path);
    if (known) return known;
    const found = specifiersOf(file.source).flatMap((specifier) => {
      const target = resolvedPath(file.path, specifier);
      if (target === null) return [];
      return byPath.get(target) ?? byPath.get(`${target}/index`) ?? [];
    });
    importsOf.set(file.path, found);
    return found;
  };

  const violations: string[] = [];
  for (const root of files.filter(browserCanLoad)) {
    // Breadth first, remembering how each file was reached, so the sentence can say the shortest way there.
    const cameFrom = new Map<string, string | null>([[root.path, null]]);
    const queue: SourceFile[] = [root];
    for (const file of queue) {
      if (entryPoints.includes(file.path)) continue;
      const why = stripeReach(file.source);
      if (why !== null) {
        const through: string[] = [];
        for (let at: string | null = file.path; at !== null; at = cameFrom.get(at) ?? null) through.unshift(at);
        violations.push(
          `${root.path} can be loaded by a browser and reaches ${file.path}, which ${why} (${through.join(" -> ")}). Nothing a ` +
            `browser loads may reach Stripe or its key: go through one of the server's named ways in (${entryPoints.join(", ")}).`,
        );
        break;
      }
      for (const next of followed(file)) {
        if (cameFrom.has(next.path)) continue;
        cameFrom.set(next.path, file.path);
        queue.push(next);
      }
    }
  }
  return violations;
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

  it("no file outside lib/billing/, scripts/stripe-*.ts and the server's named ways in imports a billing file that imports stripe", () => {
    const stripeBilling = billingFilesImportingStripe(files);
    const violations = files.flatMap((file) => billingSideDoorViolation(file.path, file.source, stripeBilling) ?? []);
    expect(violations).toEqual([]);
  });

  it("nothing a browser can load reaches stripe or the key's setting, however many files stand between", () => {
    expect(browserReachViolations(files)).toEqual([]);
  });

  it("the browser rule reads the real source: hundreds of files a browser can load, the agreement window and the pricing button among them", () => {
    const loadable = files.filter(browserCanLoad).map((file) => file.path);
    expect(loadable.length).toBeGreaterThan(150);
    expect(loadable).toContain("components/billing/agreement-window.tsx");
    expect(loadable).toContain("components/billing/plan-return.tsx");
    expect(loadable).toContain("components/pricing/plan-button.tsx");
    expect(loadable.some((path) => path.startsWith("app/"))).toBe(true);
    expect(loadable.filter(isTestFile)).toEqual([]);
  });

  it("the agreement window is seen importing the billing action, and the action is seen reaching stripe: only the stop keeps the rule quiet", () => {
    const window_ = files.find((file) => file.path === "components/billing/agreement-window.tsx")!;
    expect(specifiersOf(window_.source)).toContain("@/app/actions/billing");
    // With no server entry point named, the very same source is a violation.
    const said = browserReachViolations(files, []);
    expect(said.some((sentence) => sentence.startsWith("components/billing/agreement-window.tsx can be loaded by a browser and reaches "))).toBe(true);
    expect(said.some((sentence) => sentence.includes("app/actions/billing.ts -> "))).toBe(true);
  });

  // Plan 29-07: the account actions reach Stripe through billing's one factory and never through the client file itself, so
  // the side-door rule has nothing to say about them. What needs the stop is the Your data page, which a browser loads.
  it("the Your data page is seen importing the account actions, and they are seen reaching stripe through the factory: only the stop keeps the rule quiet", () => {
    const page = files.find((file) => file.path === "components/account/your-data-page.tsx")!;
    expect(specifiersOf(page.source)).toContain("@/app/actions/account");
    const action = files.find((file) => file.path === "app/actions/account.ts")!;
    expect(isUseServer(action.source)).toBe(true);
    expect(specifiersOf(action.source)).toContain("@/lib/billing/server-deps");
    expect(specifiersOf(action.source)).toContain("@/lib/billing/end-plan");
    // The SDK's own file is never imported by the account actions: everything comes from the factory.
    expect(specifiersOf(action.source).filter((specifier) => /stripe-client/.test(specifier))).toEqual([]);
    expect(importsStripe(action.source)).toBe(false);
    // Taken off the list, the action is a way through, and the page is caught.
    const said = browserReachViolations(
      files,
      SERVER_ENTRY_POINTS.filter((path) => path !== "app/actions/account.ts"),
    );
    const aboutThePage = said.filter((sentence) => sentence.startsWith("components/account/your-data-page.tsx can be loaded by a browser and reaches "));
    expect(aboutThePage).toHaveLength(1);
    // The sentence names the way there, and it leads through the account actions.
    expect(aboutThePage[0]).toContain("(components/account/your-data-page.tsx -> app/actions/account.ts -> lib/billing/");
    // With the stop in place the rule has nothing to say about the page.
    expect(browserReachViolations(files).filter((sentence) => sentence.includes("your-data-page"))).toEqual([]);
  });

  // Plan 29-07: the Clerk webhook route reaches Stripe the same way, through the factory, and holds no SDK or key itself.
  it("the Clerk webhook route is a route file that reaches stripe through the factory alone, with no SDK and no key setting in it", () => {
    const route = files.find((file) => file.path === "app/api/webhooks/clerk/route.ts")!;
    expect(isRouteFile(route.path)).toBe(true);
    expect(specifiersOf(route.source)).toContain("@/lib/billing/server-deps");
    expect(specifiersOf(route.source)).toContain("@/lib/billing/end-plan");
    expect(specifiersOf(route.source).filter((specifier) => /stripe-client/.test(specifier))).toEqual([]);
    expect(stripeReach(route.source)).toBeNull();
    // No file a browser loads imports it: a route is run by the server, never imported.
    const importers = files.filter((file) => file.path !== route.path && !isTestFile(file.path) && specifiersOf(file.source).some((specifier) => /webhooks\/clerk\/route/.test(specifier)));
    expect(importers.map((file) => file.path)).toEqual([]);
  });

  it.each(SERVER_ENTRY_POINTS.map((path) => [path]))("%s, a server entry point, is a \"use server\" file or a route file", (path) => {
    expect(entryPointViolation(path, files.find((file) => file.path === path)?.source)).toBeNull();
  });

  // Plan 29-04 changed this case on purpose: the webhook route is the second way in, beside the billing action. Plan 29-07
  // changed it again: the account actions are the third and Clerk's webhook route the fourth, because an account that is
  // deleted, by either road, has its plan ended first. The list is still pinned whole, so another is a decision somebody
  // makes here.
  it("the billing action, the Stripe webhook route, the account actions and the Clerk webhook route are the ways in today, and the first two each reach a billing file that imports stripe", () => {
    expect(SERVER_ENTRY_POINTS).toEqual(["app/actions/billing.ts", "app/api/webhooks/stripe/route.ts", "app/actions/account.ts", "app/api/webhooks/clerk/route.ts"]);
    const route = files.find((file) => file.path === "app/api/webhooks/stripe/route.ts")!;
    expect(isRouteFile(route.path)).toBe(true);
    expect(billingSideDoorViolation(route.path, route.source, billingFilesImportingStripe(files), [])).toContain(
      "app/api/webhooks/stripe/route.ts imports @/lib/billing/stripe-client",
    );
    expect(billingSideDoorViolation(route.path, route.source, billingFilesImportingStripe(files))).toBeNull();
    const action = files.find((file) => file.path === "app/actions/billing.ts")!;
    const stripeBilling = billingFilesImportingStripe(files);
    expect(stripeBilling).toContain("lib/billing/stripe-client");
    // Not on the list, the same file is caught by the side-door rule.
    expect(billingSideDoorViolation(action.path, action.source, stripeBilling, [])).toContain("app/actions/billing.ts imports @/lib/billing/stripe-client");
    expect(billingSideDoorViolation(action.path, action.source, stripeBilling)).toBeNull();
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

  describe("the browser rule: a file a browser can load, reaching stripe through other files", () => {
    const client = '"use client";\n';
    const clean = "export const x = 1;\n";
    const stripeClient: SourceFile = { path: "lib/billing/stripe-client.ts", source: 'import Stripe from "stripe";\nexport const client = Stripe;\n' };
    const deps: SourceFile = { path: "lib/billing/server-deps.ts", source: 'import { client } from "./stripe-client";\nexport const deps = client;\n' };
    const action: SourceFile = { path: "app/actions/billing.ts", source: '"use server";\nimport { deps } from "@/lib/billing/server-deps";\nexport async function go() { return deps; }\n' };
    const ENTRY = ["app/actions/billing.ts"];

    it("a browser file that reaches stripe through two imports is caught, and the sentence says the way", () => {
      const invented: SourceFile[] = [
        { path: "components/pricing/buy-button.tsx", source: `${client}import { help } from "@/lib/pricing/helper";\n` },
        { path: "lib/pricing/helper.ts", source: 'import { deps } from "@/lib/billing/server-deps";\nexport const help = deps;\n' },
        deps,
        stripeClient,
      ];
      const said = browserReachViolations(invented, ENTRY);
      expect(said).toHaveLength(1);
      expect(said[0]).toContain("components/pricing/buy-button.tsx can be loaded by a browser and reaches lib/billing/stripe-client.ts, which imports Stripe's SDK");
      expect(said[0]).toContain("(components/pricing/buy-button.tsx -> lib/pricing/helper.ts -> lib/billing/server-deps.ts -> lib/billing/stripe-client.ts)");
      // The old rule, which looked at each file's own imports, saw nothing wrong with the component.
      expect(billingSideDoorViolation(invented[0].path, invented[0].source, ["lib/billing/stripe-client"], ENTRY)).toBeNull();
    });

    it.each([
      ["a component that imports the SDK's client directly", [{ path: "components/billing/pay.tsx", source: 'import { client } from "@/lib/billing/stripe-client";\n' }]],
      ["a component with no use client line: everything under components/ counts", [{ path: "components/billing/pay.tsx", source: 'import { deps } from "../../lib/billing/server-deps";\n' }]],
      ["a use client file outside components/", [{ path: "app/pricing/buy.tsx", source: `${client}import { deps } from "@/lib/billing/server-deps";\n` }]],
      ["a use client file in single quotes, after a comment was stripped", [{ path: "lib/hooks/use-pay.ts", source: "\n  'use client';\nimport { deps } from '@/lib/billing/server-deps';\n" }]],
      ["a component that loads it only when pressed", [{ path: "components/billing/pay.tsx", source: 'export const go = () => import("@/lib/billing/server-deps");\n' }]],
      ["a component that reaches it through a folder's index file", [
        { path: "components/billing/pay.tsx", source: 'import { help } from "@/lib/pay";\n' },
        { path: "lib/pay/index.ts", source: 'export { deps as help } from "@/lib/billing/server-deps";\n' },
      ]],
      ["a component that reaches it through a file that only exports it on", [
        { path: "components/billing/pay.tsx", source: 'import { help } from "@/lib/pay/barrel";\n' },
        { path: "lib/pay/barrel.ts", source: 'export * from "@/lib/billing/server-deps";\n' },
      ]],
    ] as [string, SourceFile[]][])("an invented offender, %s, is caught", (_name, invented) => {
      const said = browserReachViolations([...invented, deps, stripeClient, action], ENTRY);
      expect(said).toHaveLength(1);
      expect(said[0]).toContain(`${invented[0].path} can be loaded by a browser and reaches lib/billing/stripe-client.ts`);
      expect(said[0]).toContain("app/actions/billing.ts");
    });

    it.each([
      ["a file that reads the key by the setting's own name", "export const key = process.env.STRIPE_SECRET_KEY;\n"],
      ["a file that reads the key by the constant that holds the name", 'import { STRIPE_KEY_ENV } from "./names";\nexport const key = process.env[STRIPE_KEY_ENV];\n'],
      ["the price list itself, which spells the setting and holds the founders' prices", 'export const STRIPE_KEY_ENV = "STRIPE_SECRET_KEY";\n'],
    ])("an invented offender, a component reaching %s, is caught though nothing imports stripe", (_name, source) => {
      const said = browserReachViolations(
        [
          { path: "components/billing/pay.tsx", source: `${client}import { words } from "@/lib/billing/words";\n` },
          { path: "lib/billing/words.ts", source: 'import { key } from "./key";\nexport const words = key;\n' },
          { path: "lib/billing/key.ts", source },
          { path: "lib/billing/names.ts", source: clean },
        ],
        ENTRY,
      );
      expect(said).toHaveLength(1);
      expect(said[0]).toContain("reaches lib/billing/key.ts, which names the key's setting");
      expect(said[0]).toContain("(components/billing/pay.tsx -> lib/billing/words.ts -> lib/billing/key.ts)");
    });

    it("two browser files on the same way to stripe are each named", () => {
      const said = browserReachViolations(
        [
          { path: "components/billing/pay.tsx", source: 'import { help } from "./barrel";\n' },
          { path: "components/billing/barrel.ts", source: 'export * from "@/lib/billing/server-deps";\n' },
          deps,
          stripeClient,
        ],
        ENTRY,
      );
      expect(said.map((sentence) => sentence.split(" ")[0]).sort()).toEqual(["components/billing/barrel.ts", "components/billing/pay.tsx"]);
    });

    it("a component that calls a server entry point is fine: the walk stops there, though the action reaches stripe", () => {
      const invented: SourceFile[] = [
        { path: "components/billing/agreement-window.tsx", source: `${client}import { go } from "@/app/actions/billing";\nimport { words } from "@/lib/billing/words";\n` },
        { path: "lib/billing/words.ts", source: clean },
        action,
        deps,
        stripeClient,
      ];
      expect(browserReachViolations(invented, ENTRY)).toEqual([]);
      // Taken off the list, the action is a way through, and the component is caught.
      expect(browserReachViolations(invented, [])).toHaveLength(1);
    });

    it.each([
      ["a server file that is not use client and not under components/", [{ path: "lib/billing/webhook.ts", source: 'import { deps } from "./server-deps";\n' }]],
      ["a page drawn on the server", [{ path: "app/account/page.tsx", source: 'import { deps } from "@/lib/billing/server-deps";\n' }]],
      ["a component's test", [{ path: "components/billing/pay.test.ts", source: 'import { deps } from "@/lib/billing/server-deps";\n' }]],
      ["a fixture beside a component", [{ path: "components/billing/__fixtures__/fake.ts", source: 'import { deps } from "@/lib/billing/server-deps";\n' }]],
      ["a component importing a package of a similar name", [{ path: "components/billing/pay.tsx", source: `${client}import { loadStripe } from "@stripe/stripe-js";\n` }]],
      ["a component whose comment mentioned the import", [{ path: "components/billing/pay.tsx", source: stripComments(`${client}// import { deps } from "@/lib/billing/server-deps"\n`) }]],
      ["two components that import each other and nothing else", [
        { path: "components/billing/a.tsx", source: 'import { b } from "./b";\nexport const a = 1;\n' },
        { path: "components/billing/b.tsx", source: 'import { a } from "./a";\nexport const b = 2;\n' },
      ]],
    ] as [string, SourceFile[]][])("%s is not the browser rule's business", (_name, invented) => {
      expect(browserReachViolations([...invented, deps, stripeClient, action], ENTRY)).toEqual([]);
    });

    it.each([
      ["a library file that is not use server", "lib/billing/checkout.ts", 'import { deps } from "./server-deps";\n'],
      ["a use client file", "components/billing/pay.tsx", '"use client";\nexport const x = 1;\n'],
      ["a page", "app/pricing/page.tsx", "export default function Page() { return null; }\n"],
      ["a file that says use server only further down", "app/actions/late.ts", 'export const x = 1;\n"use server";\n'],
    ])("%s may not be named a server entry point", (_name, path, source) => {
      expect(entryPointViolation(path, source)).toContain(`${path} is named as a server entry point and is neither`);
    });

    it("a file that does not exist may not be named a server entry point", () => {
      expect(entryPointViolation("app/actions/gone.ts", undefined)).toContain("is not a file");
    });

    it.each([
      ["a use server file", "app/actions/billing.ts", '"use server";\nexport async function go() {}\n'],
      ["a use server file in single quotes", "app/design/actions.ts", "'use server';\n"],
      ["a route file", "app/api/webhooks/stripe/route.ts", 'import { deps } from "@/lib/billing/server-deps";\nexport async function POST() {}\n'],
    ])("%s may be", (_name, path, source) => {
      expect(entryPointViolation(path, source)).toBeNull();
    });

    it("a server entry point is let through the side door, and only by its exact path", () => {
      const stripeBilling = ["lib/billing/stripe-client"];
      const line = 'import { client } from "@/lib/billing/stripe-client";';
      expect(billingSideDoorViolation("app/actions/billing.ts", line, stripeBilling, ENTRY)).toBeNull();
      expect(billingSideDoorViolation("app/actions/billing-extra.ts", line, stripeBilling, ENTRY)).toContain("app/actions/billing-extra.ts imports");
      expect(billingSideDoorViolation("app/actions/billing.tsx", line, stripeBilling, ENTRY)).toContain("app/actions/billing.tsx imports");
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

  // Plan 30-04 shortened this list in the open: the test checkouts read the founders' rule for one thing, the portal
  // setup a plan's price opened, and that function is gone. Which price list a plan is on is said from its lookup key.
  it("the test checkouts read the price list and the tier table, and nothing else", () => {
    const checkouts = files.find((entry) => entry.path === "lib/billing/test-checkout.ts");
    expect([...specifiersOf(checkouts?.source ?? "")].sort()).toEqual(["./stripe-catalog", TIER_TABLE_IMPORT].sort());
  });

  it("Stripe's answer turned into facts reads the price list for the two products, and nothing else (Phase 29)", () => {
    const planState = files.find((entry) => entry.path === "lib/billing/plan-state.ts");
    expect(specifiersOf(planState?.source ?? "")).toEqual(["./stripe-catalog"]);
  });

  it("the return address rules import nothing at all (Phase 29)", () => {
    const returnPath = files.find((entry) => entry.path === "lib/billing/return-path.ts");
    expect(returnPath, "lib/billing/return-path.ts is missing").toBeDefined();
    expect(specifiersOf(returnPath?.source ?? "")).toEqual([]);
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
