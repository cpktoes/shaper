import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The seller's name and address stay where the founder put them (Phase 30, D-19; T-30-37, T-30-38, T-30-45).
 *
 * Both payment windows show every buyer who is selling. The name and the street address are the founder's own, and the
 * address is his home, so where they can be read and where they can go is held by a test that reads the code, in the
 * house idiom (`lib/entitlements/switch-source.test.ts`): read the real files, strip comments, check a structural
 * property, and try each detector on an invented offender before trusting it.
 *
 * 1. The two settings are read from the server's own settings in one file, `lib/seller-server.ts`, as plain property
 *    reads. No other file of the app, its components, its library or its scripts names either.
 * 2. That file is imported by the billing actions alone: no layout, no page and nothing under `components/`. So the
 *    name and the address are never part of a page's own HTML or of a prop; they travel only in one action's answer.
 * 3. That file holds no log call and no throw, so a value can reach neither a log nor an error. Every sentence the
 *    billing actions log about the seller is one fixed text.
 * 4. The action that answers a window, and its stand-in, are counted against no limit: asking who is selling never
 *    uses up the reads of a plan a shaper coming back from paying needs.
 * 5. The seller is outside the words that are stored with a yes, and outside every version: no words file imports a
 *    seller file or names a seller at all. So a changed address asks nobody to agree again.
 * 6. No file anywhere holds a setting's name beside a value, tests, browser tests and comments included, other than
 *    the browser suite's own config, whose two values are made up and say so.
 * 7. Neither setting has a twin behind the prefix that hands a setting to browsers.
 * 8. The window asks once, holds the box and the button until the answer has drawn, and on a site with no seller to
 *    show draws neither.
 *
 * They are text checks: a determined rewrite could slip past one. They are here so that an ordinary edit (a default
 * typed beside a setting's name, the reader imported by a page to "show the address in the footer") fails a test and is
 * looked at by a person.
 *
 * **This file types no real name and no real address, and never spells a setting's name beside a value**: the names
 * are put together below, and every invented value says it is made up.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

const READER = "lib/seller-server.ts";
const WORDS_AROUND = "lib/billing/seller-line.ts";
const ACTIONS = "app/actions/billing.ts";
const WINDOW = "components/billing/agreement-window.tsx";
const SUITE_CONFIG = "playwright.config.ts";
const PROD_SUITE_CONFIG = "playwright.prod.config.ts";

/** The words files: what a yes is stored with, and what works out its version. */
const WORDS_FILES = ["lib/billing/billing-copy.ts", "lib/billing/early-copy.ts", "lib/billing/checkout.ts", "lib/billing/move-up.ts"];

/** The two settings' names, put together here so this file never holds one beside a value. */
const SETTING_STEM = ["SHAPER", "SELLER", ""].join("_");
const NAME_SETTING = `${SETTING_STEM}NAME`;
const ADDRESS_SETTING = `${SETTING_STEM}ADDRESS`;
const SETTINGS = [NAME_SETTING, ADDRESS_SETTING];
/** Either setting's name, or anything else spelled on the same stem. */
const ANY_SETTING = `${SETTING_STEM}[A-Z0-9_]+`;
/** The prefix Next gives a setting the browser may read. */
const PUBLIC_PREFIX = ["NEXT", "PUBLIC", ""].join("_");

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|[^:"'`])\/\/.*$/, "$1"))
    .join("\n");
}

const read = (relativePath: string) => readFileSync(join(REPO_ROOT, relativePath), "utf8");
const code = (relativePath: string) => stripComments(read(relativePath));

const SKIP_DIRS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);
const CODE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;

/** Every code file under these folders as repository-relative paths; unit tests are left out unless asked for. */
function sourceFiles(folders: readonly string[], options: { tests?: boolean } = {}): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name) && !name.startsWith(".")) walk(path);
      } else if (CODE_FILE.test(name) && !name.endsWith(".d.ts") && (options.tests === true || !TEST_FILE.test(name))) {
        out.push(relative(REPO_ROOT, path).split(sep).join("/"));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

/** The code files that sit at the repository's root: the proxy and the configs. */
function rootFiles(): string[] {
  return readdirSync(REPO_ROOT)
    .filter((name) => CODE_FILE.test(name) && !name.endsWith(".d.ts") && statSync(join(REPO_ROOT, name)).isFile())
    .sort();
}

/** The app's own code: what a server runs and a browser loads. */
const APP_FOLDERS = ["app", "components", "lib"];
/** Everything that is code: the app, its scripts, its browser tests and the database's own files. */
const EVERY_FOLDER = [...APP_FOLDERS, "scripts", "e2e", "db"];

const APP = sourceFiles(APP_FOLDERS);
const WALKED = sourceFiles(EVERY_FOLDER);
const EVERYTHING = [...sourceFiles(EVERY_FOLDER, { tests: true }), ...rootFiles()];

/** True when a file's first statement is the `"use client"` directive (it runs in the browser). */
function isBrowserFile(source: string): boolean {
  return /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(source);
}

/**
 * The text of one function, from its name to the brace that closes it. The body is taken to open at the first brace
 * after the parameters close, which holds for every function read here: none has a brace in its return type.
 */
function functionText(source: string, name: string): string {
  const start = source.search(new RegExp(`(?:export )?(?:async )?function ${name}\\(`));
  if (start < 0) throw new Error(`no function ${name}`);
  let at = source.indexOf("(", start);
  let depth = 0;
  for (; at < source.length; at += 1) {
    if (source[at] === "(") depth += 1;
    else if (source[at] === ")") {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  const open = source.indexOf("{", at);
  if (open < 0) throw new Error(`${name} has no body`);
  depth = 0;
  for (at = open; at < source.length; at += 1) {
    if (source[at] === "{") depth += 1;
    else if (source[at] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, at + 1);
    }
  }
  throw new Error(`${name} never closes`);
}

// ---------------------------------------------------------------------------------------------------------------------
// The detectors. Each is a small pure function over a file's path and text, so a case can hand it an invented offender.

const NAMES_A_SETTING = new RegExp(`\\b${ANY_SETTING}\\b`);
const IMPORTS_THE_READER = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)["'`][^"'`]*seller-server["'`]/;
const IMPORTS_A_SELLER_FILE = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)["'`][^"'`]*seller-(?:server|line)["'`]/;

/** Rule 1, for one file's code (comments stripped): only the reader names a setting. A sentence, or null. */
function settingViolation(path: string, stripped: string): string | null {
  if (path === READER) return null;
  const found = stripped.match(NAMES_A_SETTING);
  return found ? `${path} names ${found[0]}: the seller's two settings are read in ${READER} and named nowhere else in the app` : null;
}

/** Rule 2, for one file's code: only the billing actions import the reader. A sentence, or null. */
function readerImportViolation(path: string, stripped: string): string | null {
  if (path === ACTIONS || !IMPORTS_THE_READER.test(stripped)) return null;
  if (isBrowserFile(stripped) || path.startsWith("components/")) {
    return `${path} is loaded by a browser and imports ${READER}: the seller's name and address reach a browser only as the answer of the one action a payment window asks`;
  }
  if (/(?:^|\/)(?:layout|page|template|default|loading|error|not-found)\.tsx?$/.test(path)) {
    return `${path} is a page or a layout and imports ${READER}: the seller's name and address are never part of a page's own HTML`;
  }
  return `${path} imports ${READER}: only ${ACTIONS} reads the seller's name and address`;
}

/** Rule 3: the reader logs nothing and throws nothing. A sentence, or null. */
function readerQuietViolation(stripped: string): string | null {
  if (/\bconsole\s*\.\s*\w+|\blogger\b|\bprocess\s*\.\s*std(?:out|err)\b/.test(stripped)) return `${READER} logs: a value it read could reach a log`;
  if (/\bthrow\b|\bnew\s+\w*Error\b|\bassert\w*\s*\(/.test(stripped)) return `${READER} throws: a value it read could reach an error`;
  return null;
}

/** Rule 4: the name of anything that counts a caller's asks or holds them to a limit. */
const COUNTS_ASKS = /\b(?:planReads|portalOpens|billLooks|moveUpAsks|countedFor|peekVisitorWindow|recordVisitorHit)\b|\b\w+_LIMIT\b|\b\w+_WINDOW_MS\b|VisitorWindow/;

/** Rule 4, for one function's text: it is counted against no limit. A sentence, or null. */
function countedViolation(name: string, body: string): string | null {
  const found = body.match(COUNTS_ASKS);
  return found ? `${name} names ${found[0]}: asking who is selling is counted against no limit, and uses up nobody's reads of a plan` : null;
}

/** Rule 5, for one words file's code: it imports no seller file and names no seller. A sentence, or null. */
function wordsViolation(path: string, stripped: string): string | null {
  if (IMPORTS_A_SELLER_FILE.test(stripped)) {
    return `${path} imports a seller file: the seller's line is outside the words a yes is stored with, and outside their version`;
  }
  const found = stripped.match(/\b\w*seller\w*\b/i);
  return found ? `${path} names ${found[0]}: no words function takes a seller, so a changed address changes no version` : null;
}

/**
 * Rule 6: a setting's name with a value typed beside it. The value may follow a colon or an equals sign, sit after a
 * comma as a second argument, stand as a fallback, or be written the way a shell or an env file sets one.
 */
const NAME_BESIDE_A_VALUE = new RegExp(
  [
    // SETTING: "value", SETTING = "value", SETTING: `value`
    `\\b${ANY_SETTING}["'\`]?\\s*\\]?\\s*[:=]\\s*["'\`]`,
    // "SETTING", "value"   (a setter's two arguments)
    `["'\`]${ANY_SETTING}["'\`]\\s*,\\s*["'\`]`,
    // process.env.SETTING ?? "value", process.env.SETTING || "value"
    `\\b${ANY_SETTING}\\b["'\`]?\\s*\\]?\\s*(?:\\?\\?|\\|\\|)\\s*["'\`]`,
    // SETTING=value   (a shell line, an env file's line, a command in a string)
    `\\b${ANY_SETTING}=[^\\s=&|;)"'\`]`,
  ].join("|"),
);

/** Rule 6, for one file's whole text, comments included. A sentence that never repeats the value, or null. */
function valueViolation(path: string, source: string): string | null {
  if (path === SUITE_CONFIG) return null;
  return NAME_BESIDE_A_VALUE.test(source)
    ? `${path} holds a seller setting's name beside a value: the name and the address live in the founder's own settings and in no file`
    : null;
}

/** Rule 7, for one file's whole text: no twin of either setting behind the public prefix. A sentence, or null. */
function publicTwinViolation(path: string, source: string): string | null {
  const found = source.match(new RegExp(`${PUBLIC_PREFIX}[A-Z0-9_]*SELLER[A-Z0-9_]*`));
  return found ? `${path} names ${found[0]}: the seller's name and address have no setting a browser can read` : null;
}

// ---------------------------------------------------------------------------------------------------------------------

describe("the files this test reads are the ones that exist", () => {
  it("walks the app, its components, its library, its scripts and its browser tests, and the root's configs", () => {
    expect(WALKED.length).toBeGreaterThan(400);
    for (const folder of ["app/", "components/", "lib/", "scripts/", "e2e/"]) {
      expect(WALKED.some((path) => path.startsWith(folder)), folder).toBe(true);
    }
    expect(WALKED).toEqual(expect.arrayContaining([READER, WORDS_AROUND, ACTIONS, WINDOW, ...WORDS_FILES, "app/layout.tsx", "e2e/seller-line.spec.ts"]));
    expect(EVERYTHING).toEqual(expect.arrayContaining([SUITE_CONFIG, PROD_SUITE_CONFIG, "next.config.ts", "proxy.ts", "lib/seller-server.test.ts"]));
    expect(EVERYTHING.length).toBeGreaterThan(WALKED.length);
  });

  it("the two settings are the seller's name and the seller's address, on one stem", () => {
    expect(SETTINGS).toEqual([`${SETTING_STEM}NAME`, `${SETTING_STEM}ADDRESS`]);
    expect(SETTING_STEM.startsWith(PUBLIC_PREFIX)).toBe(false);
    for (const setting of SETTINGS) expect(setting).toMatch(NAMES_A_SETTING);
  });
});

describe("the two settings are read in one server file", () => {
  it("no file of the app, its components or its library names either setting, but the reader", () => {
    expect(APP.map((path) => settingViolation(path, code(path))).filter((said) => said !== null)).toEqual([]);
    expect(APP.filter((path) => NAMES_A_SETTING.test(code(path)))).toEqual([READER]);
  });

  it("nor does any script, any file of the database's, or any code file at the root but the browser suite's config", () => {
    const others = [...sourceFiles(["scripts", "db"]), ...rootFiles()].filter((path) => NAMES_A_SETTING.test(code(path)));
    expect(others).toEqual([SUITE_CONFIG]);
  });

  it("the reader reads each once, as a plain property read, beside the build's own word for where it runs", () => {
    const reader = code(READER);
    for (const setting of SETTINGS) {
      expect(reader.match(new RegExp(setting, "g")) ?? [], setting).toHaveLength(1);
      expect(reader, setting).toMatch(new RegExp(`process\\.env\\.${setting}\\b`));
    }
    expect(reader).toMatch(
      new RegExp(`sellerAnswerOf\\(\\{\\s*nodeEnv:\\s*process\\.env\\.NODE_ENV,\\s*name:\\s*process\\.env\\.${NAME_SETTING},\\s*address:\\s*process\\.env\\.${ADDRESS_SETTING},?\\s*\\}\\)`),
    );
    // Three reads and no more, none through a variable, and none taken when the file is loaded.
    expect(reader.match(/process\.env\b/g)).toHaveLength(3);
    expect(reader).not.toMatch(/process\.env\s*\[/);
    expect(functionText(reader, "sellerAnswer")).toContain("process.env.NODE_ENV");
    expect(reader.replace(functionText(reader, "sellerAnswer"), "")).not.toMatch(/process\.env\b/);
  });

  it("the reader imports nothing at all, and is no file a browser loads", () => {
    const reader = code(READER);
    expect(reader).not.toMatch(/\bimport\b|\brequire\s*\(/);
    expect(isBrowserFile(read(READER))).toBe(false);
  });

  it("the reader holds no log call and no throw", () => {
    expect(readerQuietViolation(code(READER))).toBeNull();
  });

  it("neither setting has a twin behind the prefix that hands a setting to browsers, in any file", () => {
    expect(EVERYTHING.map((path) => publicTwinViolation(path, read(path))).filter((said) => said !== null)).toEqual([]);
  });

  it("the app's own config hands the browser no setting", () => {
    const config = code("next.config.ts");
    expect(config).not.toMatch(NAMES_A_SETTING);
    expect(config).not.toMatch(/\benv\s*:/);
  });
});

describe("the reader is imported by the billing actions alone", () => {
  it("one file imports it, and that file is the billing actions", () => {
    const importers = WALKED.filter((path) => path !== READER && IMPORTS_THE_READER.test(code(path)));
    expect(importers).toEqual([ACTIONS]);
    expect(read(ACTIONS).trimStart().startsWith('"use server"')).toBe(true);
  });

  it("no layout, no page and nothing a browser loads breaks the rule", () => {
    expect(WALKED.map((path) => readerImportViolation(path, code(path))).filter((said) => said !== null)).toEqual([]);
  });

  it("nothing but the billing actions names the reader's answer either", () => {
    const naming = WALKED.filter((path) => path !== READER && /\bsellerAnswer(?:Of)?\b|\bSellerAnswer\b/.test(code(path)));
    expect(naming).toEqual([ACTIONS]);
  });

  it("the root layout hands the window what it handed it before: the early view and the Terms' day, and nothing of the seller", () => {
    const layout = code("app/layout.tsx");
    expect(layout).toContain("<AgreementWindow early={earlyUser} termsDay={termsDay} />");
    expect(layout).not.toMatch(/seller/i);
  });

  it("no page, no layout and no component but the window names the seller at all", () => {
    const naming = sourceFiles(["app", "components"]).filter((path) => /seller/i.test(code(path)));
    expect(naming).toEqual([ACTIONS, WINDOW]);
  });
});

describe("the billing actions: who is answered, what is logged, and what is counted", () => {
  const actions = code(ACTIONS);
  const sellerLine = functionText(actions, "sellerLine");
  const standIn = functionText(actions, "standInSellerLine");

  it("the action takes nothing, finds out who is asking first, and hands a caller with no session to its stand-in", () => {
    expect(actions).toMatch(/export async function sellerLine\(\): Promise<SellerLineResult>/);
    expect(sellerLine).toMatch(/\{\s*const \{ userId \} = await auth\(\);\s*if \(!userId\) return standInSellerLine\(\);/);
    expect(standIn).toMatch(/\{\s*const choice = await billingStandInForRequest\(\);\s*if \(choice === null\) return \{ kind: "sign-in" \};/);
  });

  it("the settings are read only after the same checks a sale makes: payment open, a key, the app's own site", () => {
    const steps = ["await auth()", "paymentIsOpen()", "billingDepsForServer()", "allowedOrigin(", "return sellerAnswer();"].map((step) => sellerLine.indexOf(step));
    for (const at of steps) expect(at).toBeGreaterThanOrEqual(0);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(sellerLine.match(/sellerAnswer\(\)/g)).toHaveLength(1);
    expect(sellerLine.match(/kind: "not-open"/g)).toHaveLength(3);
    // The stand-in asks whether payment is open the way its neighbours do, and then answers through the same reader.
    const standInSteps = ["billingStandInForRequest()", "paymentIsOpen()", "billingStandInPaymentOpen(choice)", "return sellerAnswer();"].map((step) => standIn.indexOf(step));
    for (const at of standInSteps) expect(at).toBeGreaterThanOrEqual(0);
    expect(standInSteps).toEqual([...standInSteps].sort((a, b) => a - b));
    expect(standIn.match(/sellerAnswer\(\)/g)).toHaveLength(1);
  });

  it("the action catches everything, and answers a failure as missing with one fixed sentence", () => {
    expect(sellerLine).toMatch(/\} catch \{[^}]*console\.error\("[^"$]+"\);\s*return \{ kind: "missing" \};\s*\}/);
    expect(sellerLine.match(/console\.\w+\(/g)).toHaveLength(1);
    expect(standIn).not.toMatch(/console\./);
  });

  it("neither the action nor its stand-in is counted against a limit", () => {
    expect(countedViolation("sellerLine", sellerLine)).toBeNull();
    expect(countedViolation("standInSellerLine", standIn)).toBeNull();
  });

  it("neither asks anything of Stripe, reads anything but the caller's own plan, or writes anything", () => {
    for (const [name, body] of [
      ["sellerLine", sellerLine],
      ["standInSellerLine", standIn],
    ] as const) {
      expect(body, name).not.toMatch(/syncForOwner|startCheckoutFor|startMoveUpFor|moveUpOfferFor|portal|readAccountEntitlement|\.store\b|\bdb\b/i);
      expect(body, name).not.toMatch(/\b(insert|update|delete|upsert|save|write|record)\w*\(/i);
      expect(body, name).not.toMatch(/cookies\(|revalidate|redirect\(/);
    }
    // The key's own check is the one thing asked of the billing code: is there a key at all.
    expect(sellerLine.match(/\bdeps\b/g)).toEqual(["deps", "deps"]);
  });

  it.each([
    ["startCheckout", "startCheckoutFor(", "nothing was sold"],
    ["startMoveUp", "startMoveUpFor(", "no move up was started"],
  ])("%s refuses on a site with no seller to show, before anything is stored, counted or asked of Stripe", (name, sells, ending) => {
    const body = functionText(actions, name);
    const refusal = body.indexOf('if (sellerAnswer().kind === "missing")');
    expect(refusal, name).toBeGreaterThan(body.indexOf("allowedOrigin("));
    expect(refusal, name).toBeLessThan(body.indexOf(sells));
    const counted = body.indexOf("countedFor(");
    if (counted >= 0) expect(refusal, name).toBeLessThan(counted);
    // One fixed sentence, then try again.
    const said = new RegExp(`if \\(sellerAnswer\\(\\)\\.kind === "missing"\\) \\{\\s*console\\.error\\("billing: the seller's name and address are not set on this site, so ${ending}"\\);\\s*return \\{ kind: "try-again" \\};\\s*\\}`);
    expect(body, name).toMatch(said);
    expect(body.match(/sellerAnswer\(\)/g), name).toHaveLength(1);
  });

  it("the reader's answer is used four times in the file and is never handed to a log, to the words or to Stripe", () => {
    expect(actions.match(/sellerAnswer\(\)/g)).toHaveLength(4);
    // Each use is a bare return or a look at which kind it is: never a value read out of it.
    expect(actions.match(/(?:return |if \()sellerAnswer\(\)[^\n]*/g)).toEqual([
      "return sellerAnswer();",
      'if (sellerAnswer().kind === "missing") {',
      'if (sellerAnswer().kind === "missing") {',
      "return sellerAnswer();",
    ]);
    expect(actions).not.toMatch(/sellerAnswer\(\)\.(?:name|address)/);
    // No log call anywhere in the file is handed anything of the seller's.
    for (const call of actions.match(/console\.\w+\([^;]*\);/g) ?? []) expect(call).not.toMatch(/sellerAnswer|\.name\b|\.address\b/);
  });
});

describe("the seller is outside the words that are stored, and outside every version", () => {
  it.each(WORDS_FILES.map((path) => [path]))("%s imports no seller file and names no seller", (path) => {
    expect(wordsViolation(path, code(path))).toBeNull();
  });

  it("the words around the seller import the support address and nothing else, and hold no setting", () => {
    const words = code(WORDS_AROUND);
    expect([...words.matchAll(/from "([^"]+)"/g)].map((found) => found[1])).toEqual(["@/lib/contact/message"]);
    expect(words).not.toMatch(/process\s*\.\s*env\b/);
    expect(words).not.toMatch(NAMES_A_SETTING);
  });

  it("the words around the seller are imported by the window alone", () => {
    const importers = WALKED.filter((path) => path !== WORDS_AROUND && /["'`][^"'`]*seller-line["'`]/.test(code(path)) && !path.startsWith("e2e/"));
    expect(importers).toEqual([WINDOW]);
  });

  it("nothing that stores a yes names a seller: the record of a yes has no place for one", () => {
    for (const path of ["lib/db/billing-writes.ts", "lib/db/schema.ts", "lib/billing/billing-stand-in.ts", "lib/billing/server-deps.ts"]) {
      expect(code(path), path).not.toMatch(/seller/i);
    }
  });
});

describe("no file holds a setting's name beside a value", () => {
  it("in the app, its scripts, its browser tests, its unit tests and the root's configs, comments included", () => {
    expect(EVERYTHING.map((path) => valueViolation(path, read(path))).filter((said) => said !== null)).toEqual([]);
  });

  it("the browser suite's own config is the one exception: both values are there, and each says it is made up", () => {
    const config = read(SUITE_CONFIG);
    expect(NAME_BESIDE_A_VALUE.test(config)).toBe(true);
    for (const setting of SETTINGS) {
      const values = [...config.matchAll(new RegExp(`\\b${setting}:\\s*"([^"]*)"`, "g"))].map((found) => found[1]);
      expect(values, setting).toHaveLength(1);
      expect(values[0], setting).toContain("Example");
      // Named once in the code, as that one value: the suite never reads this machine's own.
      expect(code(SUITE_CONFIG).match(new RegExp(setting, "g")) ?? [], setting).toHaveLength(1);
    }
    expect(code(SUITE_CONFIG)).not.toMatch(new RegExp(`process\\.env\\.${SETTING_STEM}`));
  });

  it("the production-build suite's config names neither: it drops the whole block", () => {
    expect(read(PROD_SUITE_CONFIG)).not.toMatch(NAMES_A_SETTING);
  });

  it("every made-up name and address in a test or a browser test says it is made up", () => {
    // The tests that play a seller hold these two texts and no other name or address for one.
    for (const path of ["lib/seller-server.test.ts", "lib/billing/seller-line.test.ts", "e2e/seller-line.spec.ts"]) {
      const source = read(path);
      for (const found of source.match(/\b\d+ [A-Z][a-z]+ (?:Street|Road|Avenue|Lane|Drive|Way|Court|Boulevard)\b[^"`']*/g) ?? []) {
        expect(found, path).toContain("Example");
      }
    }
  });
});

describe("the window asks once, waits for the answer, and sells nothing on a site with no seller to show", () => {
  const window_ = code(WINDOW);

  it("is a file a browser loads, and the only one that asks who is selling", () => {
    expect(isBrowserFile(read(WINDOW))).toBe(true);
    const asking = WALKED.filter((path) => !path.startsWith("e2e/") && path !== ACTIONS && /\bsellerLine\b/.test(code(path)));
    expect(asking).toEqual([WINDOW]);
    expect(window_.match(/\bsellerLine\(\)/g)).toHaveLength(1);
  });

  it("keeps an answer that draws a block for as long as the page stays open, in the page's own memory and nowhere else", () => {
    const ask = functionText(window_, "askSellerLine");
    expect(ask).toMatch(/sellerAsking \?\?= sellerLine\(\)/);
    expect(ask).toMatch(/if \(answer\.kind === "seller" \|\| answer\.kind === "not-set"\) sellerKept = answer;\s*else sellerAsking = null;/);
    // A call that fails is a site with no seller to show.
    expect(ask).toMatch(/\.catch\(\(\): SellerLineResult => \(\{ kind: "missing" \}\)\)/);
    expect(window_).not.toMatch(/setItem|document\.cookie|indexedDB/);
    // The seller is never a prop: the window takes what it took before.
    expect(window_).toMatch(/export function AgreementWindow\(\{\s*early = null,\s*termsDay = null,\s*\}:/);
  });

  it("draws the block from the server's answer alone, with the words around it from their own file", () => {
    expect(window_).toContain("data-agreement-seller={sellerDrawn.kind}");
    expect(window_.match(/SELLER_COPY\.soldBy\(([^)]*)\)/g)).toEqual(["SELLER_COPY.soldBy(sellerDrawn.name, sellerDrawn.address)"]);
    expect(window_.match(/\.address\b/g)).toHaveLength(1);
    expect(window_).toContain("{SELLER_BY_EMAIL}");
    expect(window_).toContain("{SELLER_COPY.notSet}");
    // On the screen it stands between the line that names the Terms and the box: written between them, drawn bottom to top.
    const box = window_.indexOf("data-agreement-tick");
    const block = window_.indexOf("data-agreement-seller={");
    const terms = window_.indexOf("data-agreement-terms ");
    expect(box).toBeGreaterThan(window_.indexOf("flex-col-reverse"));
    expect(box).toBeLessThan(block);
    expect(block).toBeLessThan(terms);
  });

  it("until the answer has drawn the box can't be ticked and the button can't be pressed", () => {
    expect(window_).toMatch(/const sellerAnswered = seller !== null && !noSeller;/);
    expect(window_).toMatch(/disabled=\{waiting \|\| !sellerAnswered\}/);
    expect(window_).toMatch(/data-agreement-go disabled=\{!sellerAnswered \|\| !ticked \|\| waiting\}/);
    expect(window_).toMatch(/const go = async \(\) => \{\s*if \(!sellerAnswered \|\| /);
  });

  it("on a site with no seller to show there is no box and no button on to Stripe's page: the try-again line and Cancel", () => {
    expect(window_).toMatch(/const noSeller = seller !== null && seller\.kind === "missing";/);
    expect(window_).toMatch(/\{!noSeller && \(\s*<label /);
    expect(window_).toMatch(/\{!noSeller && \(\s*<Button type="button" data-lock-exempt data-agreement-go /);
    expect(window_).toMatch(/\{noSeller \? BILLING_COPY\.refusals\.tryAgain : said\}/);
    // One box and one button on to Stripe's page in the whole file, each behind that check.
    expect(window_.match(/data-agreement-tick/g)).toHaveLength(1);
    expect(window_.match(/data-agreement-go/g)).toHaveLength(1);
  });
});

describe("the detectors see what they claim", () => {
  const MADE_UP_NAME = "Example Seller (a made-up name)";
  const MADE_UP_ADDRESS = "1 Example Street, Example Town, CA 00000";

  it("an invented layout that imports the reader is caught with a plain sentence", () => {
    const layout = `import { sellerAnswer } from "@/lib/seller-server";\nexport default function RootLayout() {\n  const seller = sellerAnswer();\n  return <footer>{seller.kind}</footer>;\n}\n`;
    expect(readerImportViolation("app/layout.tsx", stripComments(layout))).toBe(
      `app/layout.tsx is a page or a layout and imports ${READER}: the seller's name and address are never part of a page's own HTML`,
    );
  });

  it.each([
    ["a page", "app/pricing/page.tsx", 'import { sellerAnswer } from "@/lib/seller-server";\n', "is a page or a layout"],
    ["a component", "components/site-footer.tsx", 'import { sellerAnswer } from "@/lib/seller-server";\n', "is loaded by a browser"],
    ["a browser file outside components", "lib/pricing/seller-badge.tsx", '"use client";\nimport { sellerAnswer } from "../seller-server";\n', "is loaded by a browser"],
    ["another action file", "app/actions/account.ts", '"use server";\nimport { sellerAnswer } from "@/lib/seller-server";\n', `only ${ACTIONS} reads`],
    ["a route", "app/api/seller/route.ts", 'const { sellerAnswer } = await import("@/lib/seller-server");\n', `only ${ACTIONS} reads`],
    ["a script", "scripts/print-seller.ts", 'const { sellerAnswer } = require("../lib/seller-server");\n', `only ${ACTIONS} reads`],
  ])("an invented offender, %s that imports the reader, is caught", (_name, path, source, expected) => {
    expect(readerImportViolation(path, stripComments(source))).toContain(expected);
  });

  it("an invented words file that takes a seller is caught with a plain sentence", () => {
    const words = `export function agreementWords(lookupKey: unknown, termsDay: string, seller: { name: string }) {\n  return { lines: [seller.name] };\n}\n`;
    expect(wordsViolation("lib/billing/billing-copy.ts", stripComments(words))).toBe(
      "lib/billing/billing-copy.ts names seller: no words function takes a seller, so a changed address changes no version",
    );
  });

  it.each([
    ["imports the words around the seller", 'import { SELLER_COPY } from "./seller-line";\nexport const x = SELLER_COPY;\n', "imports a seller file"],
    ["imports the reader", 'import { sellerAnswer } from "@/lib/seller-server";\n', "imports a seller file"],
    ["puts the seller's line in the stored text", "export const text = (soldBy: string, sellerLine: string) => [soldBy, sellerLine].join();\n", "names sellerLine"],
    ["works a version out with the seller in it", "export const version = (termsDay: string, SELLER: string) => termsDay + SELLER;\n", "names SELLER"],
  ])("an invented words file that %s is caught", (_name, source, expected) => {
    expect(wordsViolation("lib/billing/early-copy.ts", stripComments(source))).toContain(expected);
  });

  it("an invented action that counts its calls is caught with a plain sentence", () => {
    const counted = `export async function sellerLine(): Promise<SellerLineResult> {\n  const { userId } = await auth();\n  if (!userId) return standInSellerLine();\n  if (!countedFor(planReads, userId, PLAN_READ_LIMIT)) return { kind: "missing" };\n  return sellerAnswer();\n}\n`;
    expect(countedViolation("sellerLine", functionText(counted, "sellerLine"))).toBe(
      "sellerLine names countedFor: asking who is selling is counted against no limit, and uses up nobody's reads of a plan",
    );
  });

  it.each([
    ["a window of its own", "const sellerAsks: VisitorWindowStore = new Map();"],
    ["the plan reads' own count", "recordVisitorHit({ store: planReads, key: userId, nowMs, windowMs });"],
    ["a look at the plan reads' count", "if (!peekVisitorWindow({ store, key: userId, nowMs, limit, windowMs }).allowed) return null;"],
    ["a limit of its own", "if (asks > SELLER_ASK_LIMIT) return null;"],
    ["the move up's count", "if (!countedFor(moveUpAsks, userId, 20)) return null;"],
  ])("an invented action that names %s is caught", (_name, line) => {
    expect(countedViolation("sellerLine", `async function sellerLine() {\n  ${line}\n}`)).toContain("is counted against no limit");
  });

  it("an invented file with a setting's name beside a value is caught, in a sentence that does not repeat the value", () => {
    const said = valueViolation("lib/seller-defaults.ts", `export const seller = { ${NAME_SETTING}: "${MADE_UP_NAME}" };\n`);
    expect(said).toBe("lib/seller-defaults.ts holds a seller setting's name beside a value: the name and the address live in the founder's own settings and in no file");
    expect(said).not.toContain("Example");
  });

  it.each([
    ["an object's value", (setting: string, value: string) => `const env = { ${setting}: "${value}" };\n`],
    ["an assignment to the server's settings", (setting: string, value: string) => `process.env.${setting} = "${value}";\n`],
    ["an assignment by brackets", (setting: string, value: string) => `process.env["${setting}"] = '${value}';\n`],
    ["a fallback typed beside the read", (setting: string, value: string) => `const address = process.env.${setting} ?? "${value}";\n`],
    ["an older fallback", (setting: string, value: string) => `const address = process.env.${setting} || \`${value}\`;\n`],
    ["a test that stubs it with a literal", (setting: string, value: string) => `vi.stubEnv("${setting}", "${value}");\n`],
    ["a shell line in a comment", (setting: string, value: string) => `// run with ${setting}=${value.replace(/ /g, "_")} npm run dev\nexport const x = 1;\n`],
    ["an env file's line in a script's text", (setting: string, value: string) => `const file = \`${setting}="${value}"\\n\`;\n`],
    ["a browser test's server settings", (setting: string, value: string) => `test.use({ env: { ${setting}: '${value}' } });\n`],
  ])("a setting's name beside %s is caught, for the name and for the address", (_name, offender) => {
    expect(valueViolation("lib/anything.ts", offender(NAME_SETTING, MADE_UP_NAME))).toContain("beside a value");
    expect(valueViolation("e2e/anything.spec.ts", offender(ADDRESS_SETTING, MADE_UP_ADDRESS))).toContain("beside a value");
  });

  it("an invented reader that logs or throws is caught", () => {
    expect(readerQuietViolation('export function sellerAnswer() {\n  console.log("seller", process.env.X);\n  return null;\n}\n')).toContain("logs");
    expect(readerQuietViolation('export function sellerAnswer() {\n  if (!process.env.X) throw new Error("no seller");\n  return null;\n}\n')).toContain("throws");
    expect(readerQuietViolation("export function sellerAnswer() {\n  return new TypeError(process.env.X);\n}\n")).toContain("throws");
  });

  it("an invented file that reads a setting outside the reader, or names a public twin, is caught", () => {
    expect(settingViolation("components/site-footer.tsx", `export const name = process.env.${NAME_SETTING};\n`)).toContain(`names ${NAME_SETTING}`);
    expect(settingViolation("app/terms/page.tsx", `const { ${ADDRESS_SETTING} } = process.env;\n`)).toContain(`names ${ADDRESS_SETTING}`);
    expect(publicTwinViolation("lib/anything.ts", `const a = process.env.${PUBLIC_PREFIX}${ADDRESS_SETTING};\n`)).toContain("no setting a browser can read");
    expect(publicTwinViolation("lib/anything.ts", `// set ${PUBLIC_PREFIX}SELLER_ADDRESS in Vercel\n`)).toContain("no setting a browser can read");
  });

  it("the real files, a comment and a read with no value beside it are let through", () => {
    expect(settingViolation(READER, code(READER))).toBeNull();
    expect(settingViolation("lib/anything.ts", stripComments(`// ${NAME_SETTING} is read in ${READER}\nexport const x = 1;\n`))).toBeNull();
    expect(readerImportViolation(ACTIONS, code(ACTIONS))).toBeNull();
    expect(readerImportViolation("lib/anything.ts", 'import { SELLER_COPY } from "@/lib/billing/seller-line";\n')).toBeNull();
    expect(valueViolation(READER, read(READER))).toBeNull();
    expect(valueViolation("lib/seller-server.test.ts", `vi.stubEnv("${NAME_SETTING}", values.name);\n`)).toBeNull();
    expect(valueViolation("lib/anything.ts", `if (process.env.${NAME_SETTING} === undefined) return;\n`)).toBeNull();
    expect(valueViolation("lib/anything.ts", `name: process.env.${NAME_SETTING}, address: process.env.${ADDRESS_SETTING} });\n`)).toBeNull();
    expect(valueViolation(SUITE_CONFIG, read(SUITE_CONFIG))).toBeNull();
    expect(wordsViolation("lib/billing/checkout.ts", stripComments("/** Stripe is the seller (Managed Payments). */\nexport const x = 1;\n"))).toBeNull();
    expect(countedViolation("sellerLine", "async function sellerLine() {\n  return sellerAnswer();\n}")).toBeNull();
  });
});
