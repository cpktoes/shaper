import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { priceText } from "@/lib/pricing/price-text";
import { TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS } from "./tier-table";

/**
 * A tier's name and a normal price are typed once, in the tier table (Phase 27, D-01, D-02; T-27-07, T-27-08). A source
 * test in the house idiom (`lib/entitlements/switch-source.test.ts`): read the real files, strip comments, check a
 * structural property, and try each detector on an invented offender before trusting it.
 *
 * Why it matters to a shaper: the pricing page, every lock window, the founder's picker and Stripe's receipts all say a
 * plan's name and price. If one of them typed its own copy, a price could read one figure on the page and another on
 * the card, or a plan could be renamed in one place and not the next. So every one of them reads
 * `lib/entitlements/tier-table.ts`, and this test fails the day a file types its own.
 *
 * It walks every `.ts` and `.tsx` file under `app/`, `components/`, `lib/` and `scripts/` that is not a unit test, and
 * holds six rules:
 *
 * 1. Outside the tier table, no file holds a tier's name in capitals as a whole word.
 * 2. No file under `lib/` or `scripts/` holds an old stand-in name ("Low tier", "High tier") inside a string. This one
 *    rule leaves `components/` and `app/` out on purpose: the founder's picker (`components/tier-picker.tsx`) still
 *    types its three old labels until plan 27-07 lands in this same wave, and that plan holds the picker's labels to
 *    the table with a test of its own.
 * 3. Outside the tier table, no file holds a normal price as typed dollars.
 * 4. The Stripe price list reads the four normal prices and types none of them, and types the four founders' half
 *    prices itself: those must stay there, so they are never in the tier table and never in a page.
 * 5. No file under `app/` or `components/` imports the Stripe price list, by any spelling of its path, so the founders'
 *    prices cannot reach a browser. Unit tests are not walked, so a test may read it.
 * 6. In the phase's files of words, no tier name is written in lower or mixed case. The three names are also everyday
 *    English words (a fair price, a good rail, an epic day), so a lower or mixed-case form is flagged only where it
 *    stands as a name: followed by the word plan, tier or shaper, or straight after "comes with", "come with" or
 *    "back to". Anything looser would fail an honest sentence.
 *
 * This file never types a tier's name or a price either: every pattern and every invented offender below is built from
 * `TIER_NAMES` and `TIER_PRICE_CENTS`. The values themselves are pinned in `lib/entitlements/tier-table.test.ts`.
 *
 * They are text checks: a determined rewrite could slip past one. Rule 5 sees a direct import only, not a file that
 * hands the price list on. They are here so that an ordinary edit (a price typed into a sentence, a name typed on a
 * button, a page reaching for the price list) fails a test and is looked at by a person.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

const TIER_TABLE = "lib/entitlements/tier-table.ts";
const CATALOGUE = "lib/billing/stripe-catalog.ts";
const TEST_CHECKOUT = "lib/billing/test-checkout.ts";

/** The catalogue as an import resolves to it: a path from the repository root with no extension. */
const CATALOGUE_MODULE = CATALOGUE.replace(/\.ts$/, "");

/** The stand-in names the two paid products carried from Phase 24 until this phase. Typed here because a test is not walked. */
const OLD_STAND_IN_NAMES = ["Low tier", "High tier"] as const;

/** The folders whose strings may no longer hold a stand-in name (rule 2). `components/` and `app/` are left out: see the header. */
const NO_STAND_IN_FOLDERS = ["lib/", "scripts/"] as const;

/** The folders whose files a browser may load, so none of them may import the price list (rule 5). */
const BROWSER_FOLDERS = ["app/", "components/"] as const;

/**
 * The phase's files of words (rule 6). Each is checked when it exists, so the two that only gain the phase's words in a
 * later plan are held from the day they do.
 */
const COPY_FILES = [
  "components/locks/lock-copy.ts",
  "lib/pricing/pricing-copy.ts",
  "components/brand/your-brand-copy.ts",
  "lib/shop/shop-copy.ts",
] as const;

/** The three names, read from the table. */
const NAMES: readonly string[] = TIER_IDS.map((id) => TIER_NAMES[id]);

/** The four normal prices in cents, read from the table: each paid tier by the month and by the year. */
const NORMAL_CENTS: readonly number[] = Object.values(TIER_PRICE_CENTS).flatMap((price) => [price.month, price.year]);

/** The four founders' prices in cents: exactly half of each normal price (Phase 24, D-08). Worked out, never typed. */
const FOUNDERS_CENTS: readonly number[] = NORMAL_CENTS.map((cents) => cents / 2);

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
const CODE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test\.tsx?$/;

/** Every `.ts` and `.tsx` file under these folders that is not a unit test, as repository-relative paths. */
function sourceFiles(folders: readonly string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name) && !name.startsWith(".")) walk(path);
      } else if (CODE_FILE.test(name) && !name.endsWith(".d.ts") && !TEST_FILE.test(name)) {
        out.push(relative(REPO_ROOT, path).split(sep).join("/"));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

const WALKED_FOLDERS = ["app", "components", "lib", "scripts"];
const WALKED = sourceFiles(WALKED_FOLDERS);

const escapeForPattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------------------------------------------------------------------------------------------------------------------
// Rule 1: a tier's name in capitals
// ---------------------------------------------------------------------------------------------------------------------

/** Any of the three names as a whole word, in the capitals the table stores. */
const NAME_IN_CAPITALS = new RegExp(`\\b(?:${NAMES.map(escapeForPattern).join("|")})\\b`);

/** Judges one file's code (comments already stripped). A plain sentence, or null when the file types no tier name. */
function typedNameViolation(path: string, stripped: string): string | null {
  if (path === TIER_TABLE) return null;
  const found = stripped.match(NAME_IN_CAPITALS);
  if (!found) return null;
  return `${path} types the tier name ${found[0]}: a tier's name is typed once, in ${TIER_TABLE}, so read it from TIER_NAMES there instead`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Rule 2: an old stand-in name inside a string
// ---------------------------------------------------------------------------------------------------------------------

/** Every string in a file's code: in double quotes, in single quotes (both on one line) or in back-ticks. */
const STRING_LITERAL = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\[\s\S])*`/g;

/** Judges one file's code. A plain sentence, or null when no string in it holds a stand-in name or the folder is not held. */
function standInNameViolation(path: string, stripped: string): string | null {
  if (!NO_STAND_IN_FOLDERS.some((folder) => path.startsWith(folder))) return null;
  for (const literal of stripped.match(STRING_LITERAL) ?? []) {
    const found = OLD_STAND_IN_NAMES.find((name) => literal.includes(name));
    if (found) {
      return `${path} still types the old stand-in name "${found}" in a string: the plans have real names now, typed once in ${TIER_TABLE}, so read the name from TIER_NAMES there instead`;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Rule 3: a normal price as typed dollars
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Each normal price as a shaper reads it, written by `priceText` from the table's cents: a dollar sign and the amount,
 * with or without `.00`, and not running on into more digits (so a larger figure that only starts the same, or the
 * same dollars with other cents, is a different price and is not flagged).
 */
const TYPED_PRICES: readonly RegExp[] = NORMAL_CENTS.map((cents) => new RegExp(`${escapeForPattern(priceText(cents))}(?:\\.00)?(?![.,]?\\d)`));

/** Judges one file's code. A plain sentence, or null when the file types no normal price. */
function typedPriceViolation(path: string, stripped: string): string | null {
  if (path === TIER_TABLE) return null;
  for (const pattern of TYPED_PRICES) {
    const found = stripped.match(pattern);
    if (found) {
      return `${path} types the price ${found[0]}: a normal price is typed once, as cents in ${TIER_TABLE}, so read it from TIER_PRICE_CENTS there and write it with priceText instead`;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Rule 4: the price list reads the normal prices and types the founders'
// ---------------------------------------------------------------------------------------------------------------------

/** True when a figure stands in the code as a number of its own, with `1_500` read as `1500`. */
function typesTheNumber(stripped: string, figure: number): boolean {
  const plain = stripped.replace(/(\d)_(?=\d)/g, "$1");
  return new RegExp(`(?<![\\w.])${figure}(?![\\w.])`).test(plain);
}

/** Judges the price list's code. One plain sentence for each figure that is typed and should not be, or is missing. */
function catalogueCentsViolations(stripped: string): string[] {
  const said: string[] = [];
  for (const cents of NORMAL_CENTS) {
    if (typesTheNumber(stripped, cents)) {
      said.push(`${CATALOGUE} types the normal price ${cents} cents: it is typed once, in ${TIER_TABLE}, so read it from TIER_PRICE_CENTS there instead`);
    }
  }
  for (const cents of FOUNDERS_CENTS) {
    if (!typesTheNumber(stripped, cents)) {
      said.push(`${CATALOGUE} no longer types the founders' price ${cents} cents: the founders' half prices are typed in the price list and nowhere else, so put it back there`);
    }
  }
  return said;
}

// ---------------------------------------------------------------------------------------------------------------------
// Rule 5: no page or component imports the price list
// ---------------------------------------------------------------------------------------------------------------------

/** Every module a file imports, exports from, lazily imports or requires, in quotes or back-ticks. */
function specifiersOf(stripped: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\bfrom\s*["'`]([^"'`\n]+)["'`]/g,
    /\bimport\s*["'`]([^"'`\n]+)["'`]/g,
    /\bimport\s*\(\s*["'`]([^"'`$\n]+)["'`]\s*\)/g,
    /\brequire\s*\(\s*["'`]([^"'`$\n]+)["'`]\s*\)/g,
  ];
  for (const pattern of patterns) for (const match of stripped.matchAll(pattern)) found.push(match[1]);
  return found;
}

/**
 * True when an import written in `from` lands on the price list, however the path is spelled: by the project's alias,
 * by a relative path, from the repository's root, with or without an extension, or the long way round through `..`.
 */
function namesTheCatalogue(from: string, specifier: string): boolean {
  const bare = specifier.replace(/\.(?:[cm]?[jt]sx?)$/, "");
  const target = bare.startsWith("@/")
    ? posix.normalize(bare.slice(2))
    : bare.startsWith(".")
      ? posix.normalize(posix.join(posix.dirname(from), bare))
      : posix.normalize(bare);
  return target === CATALOGUE_MODULE || target.endsWith(`/${CATALOGUE_MODULE}`);
}

/** Judges one file's code. A plain sentence, or null when the file is no page or component, or does not import the price list. */
function catalogueImportViolation(path: string, stripped: string): string | null {
  if (!BROWSER_FOLDERS.some((folder) => path.startsWith(folder))) return null;
  const found = specifiersOf(stripped).find((specifier) => namesTheCatalogue(path, specifier));
  if (found === undefined) return null;
  return `${path} imports the Stripe price list (${found}): it holds the founders' half prices, which must never reach a browser, so read a name or a normal price from ${TIER_TABLE} instead`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Rule 6: a tier's name in lower or mixed case, in the files of words
// ---------------------------------------------------------------------------------------------------------------------

/**
 * A tier's name standing as a name, in any casing: straight after "comes with", "come with" or "back to", or followed
 * by plan, tier or shaper. The names are everyday words too, which is why nothing looser is looked for (see the header).
 */
const NAME_AS_A_NAME = new RegExp(
  `\\b(?:comes?\\s+with|back\\s+to)\\s+(${NAMES.map(escapeForPattern).join("|")})\\b|\\b(${NAMES.map(escapeForPattern).join("|")})\\s+(?:plan|tier|shaper)s?\\b`,
  "gi",
);

/** Judges one file of words. A plain sentence, or null when every tier name in it that stands as a name is in capitals. */
function nameCasingViolation(path: string, stripped: string): string | null {
  for (const match of stripped.matchAll(NAME_AS_A_NAME)) {
    const written = match[1] ?? match[2];
    if (!NAMES.includes(written)) {
      return `${path} writes the tier name ${written.toUpperCase()} as "${written}" in "${match[0]}": a tier's name is always the capitals stored in ${TIER_TABLE}, so read it from TIER_NAMES there instead`;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------
// The real files
// ---------------------------------------------------------------------------------------------------------------------

describe("the files this test reads are the ones that exist", () => {
  it("walks the app, its components, its library and its scripts, and no unit test", () => {
    expect(WALKED.length).toBeGreaterThan(400);
    for (const folder of ["app/", "components/", "lib/", "scripts/"]) {
      expect(WALKED.some((path) => path.startsWith(folder)), folder).toBe(true);
    }
    expect(WALKED).toEqual(
      expect.arrayContaining([
        TIER_TABLE,
        CATALOGUE,
        TEST_CHECKOUT,
        "components/tier-picker.tsx",
        "components/locks/lock-copy.ts",
        "lib/pricing/pricing-copy.ts",
        "app/pricing/page.tsx",
        "scripts/stripe-catalog.ts",
      ]),
    );
    expect(WALKED.filter((path) => TEST_FILE.test(path))).toEqual([]);
  });

  it("the names and the prices it looks for come from the tier table: three names in capitals, four normal prices, four at half", () => {
    expect(NAMES).toHaveLength(3);
    expect(new Set(NAMES).size).toBe(3);
    for (const name of NAMES) expect(name).toMatch(/^[A-Z]{3,}$/);
    expect(NORMAL_CENTS).toHaveLength(4);
    expect(new Set([...NORMAL_CENTS, ...FOUNDERS_CENTS]).size).toBe(8);
    for (const cents of [...NORMAL_CENTS, ...FOUNDERS_CENTS]) expect(Number.isInteger(cents), String(cents)).toBe(true);
    expect(TYPED_PRICES).toHaveLength(4);
    for (const cents of NORMAL_CENTS) expect(priceText(cents)).toMatch(/^\$\d+$/);
  });

  it("at least the two files of words plan 27-01 wrote are there to be read", () => {
    const present = COPY_FILES.filter((path) => existsSync(join(REPO_ROOT, path)));
    expect(present).toEqual(expect.arrayContaining(["components/locks/lock-copy.ts", "lib/pricing/pricing-copy.ts"]));
  });
});

describe("a tier's name is typed once, in the tier table (D-01, D-02)", () => {
  it("no file outside the tier table types a tier's name in capitals", () => {
    const offenders = WALKED.map((path) => typedNameViolation(path, code(path))).filter((said) => said !== null);
    expect(offenders).toEqual([]);
  });

  it("the tier table types each name exactly once", () => {
    const table = code(TIER_TABLE);
    for (const name of NAMES) {
      expect(table.match(new RegExp(`\\b${escapeForPattern(name)}\\b`, "g")) ?? [], name).toHaveLength(1);
      expect(table, name).toContain(`"${name}"`);
    }
  });

  it("no string under lib/ or scripts/ still holds an old stand-in name", () => {
    const offenders = WALKED.map((path) => standInNameViolation(path, code(path))).filter((said) => said !== null);
    expect(offenders).toEqual([]);
  });

  it("the Stripe price list and the founder's test-checkout labels build their names from the tier table", () => {
    expect(code(CATALOGUE)).toMatch(/import\s*\{[^}]*\bTIER_NAMES\b[^}]*\}\s*from\s*"@\/lib\/entitlements\/tier-table"/);
    expect(code(CATALOGUE)).toMatch(/\$\{TIER_NAMES\[/);
    expect(code(TEST_CHECKOUT)).toMatch(/import\s*\{[^}]*\bTIER_NAMES\b[^}]*\}\s*from\s*"@\/lib\/entitlements\/tier-table"/);
    expect(code(TEST_CHECKOUT)).toMatch(/\$\{TIER_NAMES\[/);
  });

  it("no file of words writes a tier's name in lower or mixed case", () => {
    const present = COPY_FILES.filter((path) => existsSync(join(REPO_ROOT, path)));
    const offenders = present.map((path) => nameCasingViolation(path, code(path))).filter((said) => said !== null);
    expect(offenders).toEqual([]);
  });
});

describe("a normal price is typed once, in the tier table (D-02, T-27-08)", () => {
  it("no file outside the tier table types a normal price in dollars", () => {
    const offenders = WALKED.map((path) => typedPriceViolation(path, code(path))).filter((said) => said !== null);
    expect(offenders).toEqual([]);
  });

  it("the tier table types each normal price in cents exactly once, and none of the founders' prices", () => {
    const table = code(TIER_TABLE).replace(/(\d)_(?=\d)/g, "$1");
    for (const cents of NORMAL_CENTS) {
      expect(table.match(new RegExp(`(?<![\\w.])${cents}(?![\\w.])`, "g")) ?? [], String(cents)).toHaveLength(1);
    }
    for (const cents of FOUNDERS_CENTS) expect(typesTheNumber(table, cents), String(cents)).toBe(false);
  });

  it("the Stripe price list reads the four normal prices and types none of them, and types the four founders' prices itself", () => {
    expect(catalogueCentsViolations(code(CATALOGUE))).toEqual([]);
    expect(code(CATALOGUE)).toMatch(/import\s*\{[^}]*\bTIER_PRICE_CENTS\b[^}]*\}\s*from\s*"@\/lib\/entitlements\/tier-table"/);
    expect(code(CATALOGUE).match(/\bTIER_PRICE_CENTS\.(?:low|high)\.(?:month|year)\b/g) ?? []).toHaveLength(4);
  });
});

describe("the founders' prices cannot reach a browser (T-27-07)", () => {
  it("no file under app/ or components/ imports the Stripe price list", () => {
    const offenders = WALKED.map((path) => catalogueImportViolation(path, code(path))).filter((said) => said !== null);
    expect(offenders).toEqual([]);
  });

  it("the walk can see an import of the price list: the billing files that read it are found", () => {
    const readers = WALKED.filter((path) => specifiersOf(code(path)).some((specifier) => namesTheCatalogue(path, specifier)));
    expect(readers).toEqual(expect.arrayContaining([TEST_CHECKOUT, "lib/billing/portal-configs.ts", "scripts/stripe-catalog.ts"]));
    expect(readers.filter((path) => BROWSER_FOLDERS.some((folder) => path.startsWith(folder)))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The detectors see what they claim (invented files)
// ---------------------------------------------------------------------------------------------------------------------

describe("the detectors see what they claim", () => {
  const LOW_NAME = TIER_NAMES.low;
  const HIGH_NAME = TIER_NAMES.high;
  const FREE_NAME = TIER_NAMES.free;
  const MONTH = priceText(TIER_PRICE_CENTS.low.month);
  const YEAR = priceText(TIER_PRICE_CENTS.low.year);
  const HIGH_MONTH = priceText(TIER_PRICE_CENTS.high.month);
  const HIGH_YEAR = priceText(TIER_PRICE_CENTS.high.year);
  const lower = (name: string) => name.toLowerCase();
  const firstCapital = (name: string) => `${name[0]}${name.slice(1).toLowerCase()}`;

  it("an invented page that types a tier's name is caught with a plain sentence naming the file", () => {
    const source = `export function Card() {\n  return <h2>${LOW_NAME}</h2>;\n}\n`;
    expect(typedNameViolation("app/pricing/page.tsx", stripComments(source))).toBe(
      `app/pricing/page.tsx types the tier name ${LOW_NAME}: a tier's name is typed once, in lib/entitlements/tier-table.ts, so read it from TIER_NAMES there instead`,
    );
  });

  it.each([
    ["a button's words", "components/3d/three-d-screen.tsx", `const label = "Export STEP File: ${HIGH_NAME}";\n`, HIGH_NAME],
    ["a sentence in a window", "components/locks/lock-copy.ts", `export const line = \`Printing is free on ${FREE_NAME}.\`;\n`, FREE_NAME],
    ["a script's printed line", "scripts/report.ts", `console.log('${LOW_NAME} accounts:', count);\n`, LOW_NAME],
    ["a name used as a key", "lib/pricing/pricing-model.ts", `export const order = { ${LOW_NAME}: 1 };\n`, LOW_NAME],
    ["a second table of names", "lib/billing/stripe-catalog.ts", `const NAMES = { low: "${LOW_NAME}", high: "${HIGH_NAME}" };\n`, LOW_NAME],
  ])("an invented offender, %s, is caught", (_name, path, source, named) => {
    expect(typedNameViolation(path, stripComments(source))).toContain(`${path} types the tier name ${named}:`);
  });

  it("the tier table itself, a name read from it, a comment, and a longer word in capitals are let through", () => {
    expect(typedNameViolation(TIER_TABLE, code(TIER_TABLE))).toBeNull();
    expect(typedNameViolation("components/locks/lock-copy.ts", "export const title = `Comes with ${TIER_NAMES[tier]}`;\n")).toBeNull();
    expect(typedNameViolation("lib/x.ts", stripComments(`// ${LOW_NAME} is the paid tier\n/** ${HIGH_NAME} too */\nexport const x = 1;\n`))).toBeNull();
    expect(typedNameViolation("lib/x.ts", `export const ${LOW_NAME}NESS = 1;\nexport const A_${HIGH_NAME}_DAY = 2;\n`)).toBeNull();
    expect(typedNameViolation("lib/x.ts", `export const a = "a ${lower(LOW_NAME)} rail and a ${lower(FREE_NAME)} curve";\n`)).toBeNull();
  });

  it.each([
    ["the price list as it was before this plan", "lib/billing/stripe-catalog.ts", '  { id: "shaper_low", tier: "low", name: "Low tier" },\n', "Low tier"],
    ["a test-checkout label as it was", "lib/billing/test-checkout.ts", '    label: "High tier monthly",\n', "High tier"],
    ["a script, in single quotes", "scripts/stripe-test-checkout.ts", "console.log('Low tier checkout made');\n", "Low tier"],
    ["a back-tick string over two lines", "lib/emails/receipt.ts", "export const body = `Thanks.\nYou are on the High tier now.`;\n", "High tier"],
  ])("an invented offender, %s, is caught with a plain sentence", (_name, path, source, named) => {
    const said = standInNameViolation(path, stripComments(source));
    expect(said).toContain(`${path} still types the old stand-in name "${named}" in a string:`);
    expect(said).toContain("read the name from TIER_NAMES");
  });

  it("a stand-in name in a comment is fine, and so is one in the picker until plan 27-07 moves its labels", () => {
    expect(standInNameViolation("lib/billing/stripe-catalog.ts", stripComments("// Was: Low tier and High tier.\nexport const x = 1;\n"))).toBeNull();
    expect(standInNameViolation("lib/billing/stripe-catalog.ts", stripComments('/** Until Phase 27 these read "Low tier". */\nexport const x = 1;\n'))).toBeNull();
    expect(standInNameViolation("lib/x.ts", 'export const a = "the low tier and the high tier";\n')).toBeNull();
    expect(standInNameViolation("components/tier-picker.tsx", '  { value: "low", label: "Low tier" },\n')).toBeNull();
  });

  it("an invented window that types a price is caught with a plain sentence naming the file", () => {
    const source = `export const line = "Opens a .brd file as a board. It is ${MONTH} a month.";\n`;
    expect(typedPriceViolation("components/locks/lock-copy.ts", stripComments(source))).toBe(
      `components/locks/lock-copy.ts types the price ${MONTH}: a normal price is typed once, as cents in lib/entitlements/tier-table.ts, so read it from TIER_PRICE_CENTS there and write it with priceText instead`,
    );
  });

  it.each([
    ["the yearly price", "app/pricing/page.tsx", `<p>${YEAR} a year</p>\n`, YEAR],
    ["the other plan's monthly price", "app/pricing/page.tsx", `<p>or ${HIGH_MONTH}/month</p>\n`, HIGH_MONTH],
    ["the other plan's yearly price at a sentence's end", "lib/pricing/pricing-copy.ts", `export const a = "A year is ${HIGH_YEAR}.";\n`, HIGH_YEAR],
    ["a price with its cents", "lib/billing/test-checkout.ts", `    label: "monthly, ${MONTH}.00",\n`, `${MONTH}.00`],
    ["a price in a script", "scripts/report.ts", `console.log("at ${YEAR} each");\n`, YEAR],
  ])("an invented offender, %s, is caught", (_name, path, source, named) => {
    expect(typedPriceViolation(path, stripComments(source))).toContain(`${path} types the price ${named}:`);
  });

  it("a larger figure, other cents, a price written from the table and a comment are let through", () => {
    expect(typedPriceViolation("lib/x.ts", `export const a = "${MONTH}0 and ${YEAR}5 and ${HIGH_YEAR},000";\n`)).toBeNull();
    expect(typedPriceViolation("lib/x.ts", `export const a = "${MONTH}.50 and ${HIGH_MONTH}.99";\n`)).toBeNull();
    expect(typedPriceViolation("lib/x.ts", "export const a = `${priceText(TIER_PRICE_CENTS.low.month)} a month`;\n")).toBeNull();
    expect(typedPriceViolation("lib/x.ts", stripComments(`/** \`600\` reads \`${MONTH}\`. */\n// ${YEAR} a year\nexport const x = 1;\n`))).toBeNull();
    expect(typedPriceViolation(TIER_TABLE, `export const note = "${MONTH}";\n`)).toBeNull();
  });

  it("a price list that types a normal price again, or drops a founders' price, is caught with a plain sentence each", () => {
    const [lowMonth, lowYear, highMonth, highYear] = NORMAL_CENTS;
    const founders = FOUNDERS_CENTS.map((cents) => `  { set: "founders", cents: ${cents} },`).join("\n");
    const reads = "  { set: \"normal\", cents: TIER_PRICE_CENTS.low.month },\n";
    expect(catalogueCentsViolations(`${reads}${founders}\n`)).toEqual([]);

    const typedAgain = `  { set: "normal", cents: ${lowMonth} },\n${founders}\n`;
    expect(catalogueCentsViolations(typedAgain)).toEqual([
      `lib/billing/stripe-catalog.ts types the normal price ${lowMonth} cents: it is typed once, in lib/entitlements/tier-table.ts, so read it from TIER_PRICE_CENTS there instead`,
    ]);
    expect(catalogueCentsViolations(`  { cents: ${String(highYear).replace(/(\d{2})(\d{3})$/, "$1_$2")} },\n${founders}\n`)).toHaveLength(1);
    expect(catalogueCentsViolations(`const all = [${lowYear}, ${highMonth}];\n${founders}\n`)).toHaveLength(2);

    const dropped = `${reads}${FOUNDERS_CENTS.slice(1).map((cents) => `  { cents: ${cents} },`).join("\n")}\n`;
    expect(catalogueCentsViolations(dropped)).toEqual([
      `lib/billing/stripe-catalog.ts no longer types the founders' price ${FOUNDERS_CENTS[0]} cents: the founders' half prices are typed in the price list and nowhere else, so put it back there`,
    ]);
    // A founders' price that only sits inside a longer number or a name is not that price typed.
    expect(catalogueCentsViolations(`${reads}const a = ${FOUNDERS_CENTS[0]}5; const price_${FOUNDERS_CENTS[0]} = 1;\n${FOUNDERS_CENTS.slice(1).join(", ")}\n`)).toHaveLength(1);
  });

  it("an invented page that imports the price list is caught with a plain sentence naming the file", () => {
    const source = 'import { PRICES } from "@/lib/billing/stripe-catalog";\nexport default function Page() { return null; }\n';
    expect(catalogueImportViolation("app/pricing/page.tsx", stripComments(source))).toBe(
      "app/pricing/page.tsx imports the Stripe price list (@/lib/billing/stripe-catalog): it holds the founders' half prices, which must never reach a browser, so read a name or a normal price from lib/entitlements/tier-table.ts instead",
    );
  });

  it.each([
    ["a component, by a relative path", "components/pricing/plan-card.tsx", 'import { PRICES } from "../../lib/billing/stripe-catalog";'],
    ["a component, with the extension", "components/pricing/plan-card.tsx", 'import { PRICES } from "@/lib/billing/stripe-catalog.ts";'],
    ["a page that wants only a type", "app/pricing/page.tsx", 'import type { CataloguePrice } from "@/lib/billing/stripe-catalog";'],
    ["a page, by a lazy import", "app/pricing/page.tsx", 'const { PRICES } = await import("@/lib/billing/stripe-catalog");'],
    ["a page, by a back-tick lazy import", "app/pricing/page.tsx", "const { PRICES } = await import(`@/lib/billing/stripe-catalog`);"],
    ["a route, by a require", "app/api/prices/route.ts", 'const { PRICES } = require("@/lib/billing/stripe-catalog");'],
    ["a component that hands it on", "components/pricing/prices.ts", 'export { PRICES } from "@/lib/billing/stripe-catalog";'],
    ["a page, the long way round", "app/pricing/page.tsx", 'import { PRICES } from "@/lib/entitlements/../billing/stripe-catalog";'],
    ["a page, from the repository's root", "app/pricing/page.tsx", 'import { PRICES } from "lib/billing/stripe-catalog";'],
    ["a page, by a bare import", "app/pricing/page.tsx", 'import "../../lib/billing/stripe-catalog";'],
  ])("an invented offender, %s, is caught", (_name, path, line) => {
    expect(catalogueImportViolation(path, stripComments(`${line}\nexport const x = 1;\n`))).toContain(`${path} imports the Stripe price list (`);
  });

  it("the tier table, a file that only starts the same, a comment, and the billing folder's own files are let through", () => {
    const fine = (path: string, line: string) => catalogueImportViolation(path, stripComments(`${line}\nexport const x = 1;\n`));
    expect(fine("app/pricing/page.tsx", 'import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";')).toBeNull();
    expect(fine("app/pricing/page.tsx", 'import { x } from "@/lib/billing/stripe-catalog-words";')).toBeNull();
    expect(fine("app/pricing/page.tsx", 'import { x } from "./stripe-catalog";')).toBeNull();
    expect(fine("app/pricing/page.tsx", '// import { PRICES } from "@/lib/billing/stripe-catalog";')).toBeNull();
    expect(fine("lib/billing/portal-configs.ts", 'import { PRICES } from "./stripe-catalog";')).toBeNull();
    expect(fine("scripts/stripe-catalog.ts", 'import { PRICES } from "../lib/billing/stripe-catalog";')).toBeNull();
  });

  it("an invented file of words that writes a name in lower case is caught with a plain sentence naming the file", () => {
    const source = `export const title = "Open as a Board comes with ${lower(LOW_NAME)}";\n`;
    expect(nameCasingViolation("components/locks/lock-copy.ts", stripComments(source))).toBe(
      `components/locks/lock-copy.ts writes the tier name ${LOW_NAME} as "${lower(LOW_NAME)}" in "comes with ${lower(LOW_NAME)}": a tier's name is always the capitals stored in lib/entitlements/tier-table.ts, so read it from TIER_NAMES there instead`,
    );
  });

  it.each([
    ["a first capital before the word plan", `export const a = "The ${firstCapital(HIGH_NAME)} plan has it all.";\n`, firstCapital(HIGH_NAME)],
    ["lower case before the word tier", `export const a = "on the ${lower(FREE_NAME)} tier";\n`, lower(FREE_NAME)],
    ["a first capital before the word shaper", `export const a = "A ${firstCapital(LOW_NAME)} shaper can do this.";\n`, firstCapital(LOW_NAME)],
    ["lower case before plans", `export const a = "See the ${lower(LOW_NAME)} plans.";\n`, lower(LOW_NAME)],
    ["a first capital straight after come with", `export const a = "Both come with ${firstCapital(HIGH_NAME)}.";\n`, firstCapital(HIGH_NAME)],
    ["lower case straight after back to", `export const a = "You are back to ${lower(FREE_NAME)}.";\n`, lower(FREE_NAME)],
    ["a mix of cases", `export const a = "comes with ${LOW_NAME.slice(0, 2)}${lower(LOW_NAME).slice(2)}";\n`, `${LOW_NAME.slice(0, 2)}${lower(LOW_NAME).slice(2)}`],
  ])("an invented offender, %s, is caught", (_name, source, written) => {
    const said = nameCasingViolation("lib/pricing/pricing-copy.ts", stripComments(source));
    expect(said).toContain(`lib/pricing/pricing-copy.ts writes the tier name ${written.toUpperCase()} as "${written}"`);
    expect(said).toContain("read it from TIER_NAMES");
  });

  it("an everyday use of the same words, the name read from the table, and a comment are let through", () => {
    const fine = (source: string) => nameCasingViolation("components/locks/lock-copy.ts", stripComments(source));
    expect(fine(`export const a = "A ${lower(LOW_NAME)} rail starts with a ${lower(FREE_NAME)} curve. What an ${lower(HIGH_NAME)} day.";\n`)).toBeNull();
    expect(fine(`export const a = "${firstCapital(LOW_NAME)} to go. ${firstCapital(FREE_NAME)} enough.";\n`)).toBeNull();
    expect(fine("export const title = `${subject} comes with ${TIER_NAMES[tier]}`;\n")).toBeNull();
    expect(fine("export const line = `You are back to ${TIER_NAMES.free}.`;\n")).toBeNull();
    expect(fine(`// comes with ${lower(LOW_NAME)}, the ${lower(HIGH_NAME)} plan\nexport const x = 1;\n`)).toBeNull();
  });
});
