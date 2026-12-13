import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Source-contract tests for the founder's read of the boards he hid (quick 261213-363, the founder's ruling of
 * 2026-12-13) — the sibling of `shop-queries.test.ts`, in its idiom, and the proof that stands in for
 * `ownership.test.ts`'s walk (this read crosses a board's owner on purpose). It fails loudly if a later edit lets a
 * private board out, selects an owner, writes anything, or asks the session itself.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

const source = stripComments(readFileSync(join(REPO_ROOT, "lib/db/shop-hidden-queries.ts"), "utf8"));

/** Each `db.select(` statement: the text from it to the next db call, or the end of the file. */
function statements(text: string): string[] {
  const starts: number[] = [];
  const re = /\bdb\s*\.\s*select\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) starts.push(match.index);
  return starts.map((start, i) => text.slice(start, i + 1 < starts.length ? starts[i + 1] : text.length));
}

/** Every `select({ … })` object literal, brace-matched. */
function selectShapes(text: string): string[] {
  const shapes: string[] = [];
  const re = /\.select\s*\(\s*\{/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    let depth = 1;
    let i = match.index + match[0].length;
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === "{") depth++;
      else if (text[i] === "}") depth--;
    }
    shapes.push(text.slice(match.index, i));
  }
  return shapes;
}

// The ONE place a select may mention the owner's column: the `own` flag, which leaves the database as a boolean.
const OWN_FLAG = /own:\s*sql<boolean>`\(\$\{models\.clerkUserId\} = \$\{viewerId\}\)`/g;

describe("the founder's read of the boards he hid (lib/db/shop-hidden-queries.ts)", () => {
  it("has statements to check", () => {
    expect(statements(source).length).toBeGreaterThanOrEqual(2);
  });

  it("every statement reads only boards that are public and hidden", () => {
    for (const statement of statements(source)) {
      expect(statement, statement.slice(0, 80)).toMatch(/eq\(\s*models\.isPublic\s*,\s*true\s*\)/);
      expect(statement, statement.slice(0, 80)).toMatch(/isNotNull\(\s*models\.hiddenAt\s*\)/);
    }
    // Never the public read's predicate the other way round.
    expect(source).not.toMatch(/isNull\(\s*models\.hiddenAt\s*\)/);
  });

  it("every select names its columns, and none names the owner", () => {
    expect(source).not.toMatch(/\.select\s*\(\s*\)/);
    const shapes = selectShapes(source);
    expect(shapes.length).toBeGreaterThanOrEqual(2);
    for (const shape of shapes) {
      expect(shape).not.toMatch(/clerkUserId\s*:/);
      expect(shape.replace(OWN_FLAG, ""), shape.slice(0, 80)).not.toMatch(/clerkUserId/);
    }
  });

  it("the owner column appears only in the display-name join, the reader's own stars and the own flag", () => {
    // Four in all: the display-name join's two sides, the reader's own stars, and the own flag.
    expect(source.match(/clerkUserId/g) ?? []).toHaveLength(4);
    expect(source.match(/models\.clerkUserId/g) ?? []).toHaveLength(2);
    expect(source.match(/eq\(\s*userPreferences\.clerkUserId\s*,\s*models\.clerkUserId\s*\)/g) ?? []).toHaveLength(1);
    expect(source.match(/eq\(\s*mine\.clerkUserId\s*,\s*viewerId\s*\)/g) ?? []).toHaveLength(1);
    expect(source.match(OWN_FLAG) ?? []).toHaveLength(1);
  });

  it("writes nothing and asks no session itself — the caller decides who may read", () => {
    expect(source).not.toMatch(/\bdb\s*\.\s*(insert|update|delete|execute|batch)\s*\(/);
    expect(source).not.toMatch(/\.(insert|update|delete)\s*\(/);
    expect(source).not.toMatch(/\bauth\s*\(/);
    expect(source).not.toMatch(/from\s+["']next\/headers["']/);
    expect(source).not.toMatch(/from\s+["']@clerk\/nextjs\/server["']/);
    expect(source).not.toMatch(/["']use server["']/);
  });

  it("lists newest-hidden first, then by id, and never more than its limit of 100", () => {
    expect(source).toMatch(/\.orderBy\(\s*desc\(\s*models\.hiddenAt\s*\)\s*,\s*desc\(\s*models\.id\s*\)\s*\)/);
    expect(source).toMatch(/export const HIDDEN_BOARDS_LIMIT = 100;/);
    expect(source).toMatch(/\.limit\(\s*HIDDEN_BOARDS_LIMIT\s*\)/);
  });

  it("takes the public read's row TYPE alone, never a value from it", () => {
    expect(source).toMatch(/import type \{ ShopRow \} from "\.\/shop-queries";/);
    expect(source.match(/from\s+["']\.\/shop-queries["']/g) ?? []).toHaveLength(1);
  });
});
