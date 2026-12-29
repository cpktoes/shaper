import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * The pricing page's own files, held on their source (Phase 27, BILL-01, T-27-10). Each file is read as TypeScript reads
 * it, so a sentence in a comment can never trip a rule, and each detector is tried on an invented offender first.
 *
 * - None imports the billing code: Stripe's catalogue holds the founders' prices, and a page that imported it would send
 *   them to every browser.
 * - None types a price: every figure comes from the tier table.
 * - The card types no colour: each plan's band is the theme's own, set in `app/globals.css` (D-20, D-21).
 * - None types a word a shaper reads: they are all in `lib/pricing/pricing-copy.ts`, the founder's one page to mark up.
 *
 * An early user's own prices (Phase 30) do reach that one account's page, and they arrive as a value the server hands
 * down, worked out for the account it found to be an early user (`lib/early-user-server.ts`, imported by the page's
 * server file alone). No pricing file imports them, so the rules above stand as they were: the page a visitor or any
 * other shaper loads carries no early price at all.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Every non-test source file under the page's two folders, as repository-relative paths. */
function pricingFiles(): string[] {
  return ["components/pricing", "app/pricing"].flatMap((folder) =>
    readdirSync(join(REPO_ROOT, folder))
      .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
      .map((name) => `${folder}/${name}`)
      .sort(),
  );
}

interface Found {
  imports: string[];
  /** Every string and template piece in the code, class names and import paths included. */
  strings: string[];
  /** Words typed where a shaper would read or hear them: between tags, or in a spoken-name attribute. */
  typedWords: string[];
}

/** The attributes a shaper reads or hears. */
const SPOKEN = new Set(["aria-label", "aria-description", "aria-roledescription", "title", "alt", "placeholder"]);
/** More than two letters in a row is a word; punctuation and a single space are not. */
const A_WORD = /\p{L}{3,}/u;

function look(source: string): Found {
  const found: Found = { imports: [], strings: [], typedWords: [] };
  const file = ts.createSourceFile("file.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (node: ts.Node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      found.imports.push(node.moduleSpecifier.text);
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [target] = node.arguments;
      if (target && ts.isStringLiteralLike(target)) found.imports.push(target.text);
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      found.strings.push(node.text);
    }
    if (ts.isJsxText(node)) {
      found.strings.push(node.text);
      if (A_WORD.test(node.text)) found.typedWords.push(node.text.trim());
    }
    // A string in braces between tags is typed text too: {"Free"}.
    if (ts.isJsxExpression(node) && node.expression && ts.isStringLiteralLike(node.expression)) {
      const attribute = ts.isJsxAttribute(node.parent) ? node.parent.name.getText(file) : null;
      if ((attribute === null || SPOKEN.has(attribute)) && A_WORD.test(node.expression.text)) found.typedWords.push(node.expression.text);
    }
    if (ts.isJsxAttribute(node) && SPOKEN.has(node.name.getText(file)) && node.initializer && ts.isStringLiteral(node.initializer)) {
      if (A_WORD.test(node.initializer.text)) found.typedWords.push(node.initializer.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const namesBilling = (specifier: string) => /(?:^|\/)lib\/billing(?:\/|$)/.test(specifier) || /(?:^|\/)billing\//.test(specifier);
const typesAPrice = (text: string) => /\$\s*\d/.test(text);
/** A typed colour: `#d2b887`, `bg-[#fff]`, or an rgb()/hsl()/oklch() figure. */
const typesAColour = (text: string) => /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i.test(text);

describe("the pricing page's source", () => {
  const files = pricingFiles();

  it("is the four parts and the page", () => {
    expect(files).toEqual([
      "components/pricing/plan-button.tsx",
      "components/pricing/pricing-card.tsx",
      "components/pricing/pricing-table.tsx",
      "components/pricing/pricing-view.tsx",
      "app/pricing/page.tsx",
    ]);
  });

  it("the detectors catch what they are for", () => {
    const offender = look(`
      import { PRICES } from "@/lib/billing/stripe-catalog";
      const later = import("../../lib/billing/prices");
      // a comment may say $6 a month
      export const Bad = () => <p title="Our plans" className="text-sm">Choose a plan for $6 {"or yearly"} – ok</p>;
    `);
    expect(offender.imports.filter(namesBilling)).toEqual(["@/lib/billing/stripe-catalog", "../../lib/billing/prices"]);
    expect(offender.strings.some(typesAPrice)).toBe(true);
    expect(offender.typedWords).toEqual(["Our plans", "Choose a plan for $6", "or yearly"]);
    const clean = look(`import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
      // $6 a month
      export const Good = () => <p aria-label={PRICING_COPY.free} className="text-sm font-bold">{PRICING_COPY.free} – {" "}</p>;`);
    expect(clean.imports.filter(namesBilling)).toEqual([]);
    expect(clean.strings.some(typesAPrice)).toBe(false);
    expect(clean.typedWords).toEqual([]);
  });

  it("the card reads its three bands from the theme and types no colour of its own", () => {
    expect(["bg-[#d2b887]", "#fff", "rgb(1, 2, 3)"].map(typesAColour)).toEqual([true, true, true]);
    expect(["bg-surf-tier-high-band", "/#plans"].map(typesAColour)).toEqual([false, false]);
    const { strings } = look(readFileSync(join(REPO_ROOT, "components/pricing/pricing-card.tsx"), "utf8"));
    expect(strings.filter(typesAColour)).toEqual([]);
    expect(strings.filter((text) => text.includes("surf-tier-"))).toEqual(
      ["free", "low", "high"].map((tier) => `bg-surf-tier-${tier}-band text-surf-tier-${tier}-ink`),
    );
  });

  for (const path of files) {
    it(`${path}: no billing import, no typed price, no typed word`, () => {
      const found = look(readFileSync(join(REPO_ROOT, path), "utf8"));
      expect(found.imports.length).toBeGreaterThan(0);
      expect(found.imports.filter(namesBilling), "the founders' prices must never reach a browser").toEqual([]);
      expect(found.strings.filter(typesAPrice), "read prices from TIER_PRICE_CENTS").toEqual([]);
      expect(found.typedWords, "put the words in lib/pricing/pricing-copy.ts").toEqual([]);
    });
  }
});
