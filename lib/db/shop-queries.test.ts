import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Source-contract tests for the Community Board Shop's public reads (Phase 21, D-22; T-21-01, T-21-02) — the sibling
 * of `ownership.test.ts`, whose walk this file stays outside on purpose (a public read cannot be scoped to its reader,
 * 21-RESEARCH.md Pitfall 1). They read the source and fail loudly if a later edit lets a private or hidden board out,
 * selects an owner, or types the score's constants into the SQL.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

const source = stripComments(readFileSync(join(REPO_ROOT, "lib/db/shop-queries.ts"), "utf8"));
const actionSource = stripComments(readFileSync(join(REPO_ROOT, "app/actions/shop-board.ts"), "utf8"));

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

describe("the Shop's public reads (lib/db/shop-queries.ts)", () => {
  it("has statements to check", () => {
    expect(statements(source).length).toBeGreaterThanOrEqual(3);
  });

  it("every statement reads only public, unhidden boards", () => {
    for (const statement of statements(source)) {
      expect(statement, statement.slice(0, 80)).toMatch(/eq\(\s*models\.isPublic\s*,\s*true\s*\)/);
      expect(statement, statement.slice(0, 80)).toMatch(/isNull\(\s*models\.hiddenAt\s*\)/);
    }
  });

  // The ONE place a select may mention the owner's column: the `own` flag, which leaves the database as a boolean. Matched
  // as a whole expression so nothing else can ride along inside it (review WT-05).
  const OWN_FLAG =
    /own:\s*viewerId === null\s*\?\s*sql<boolean>`false`\s*:\s*sql<boolean>`\(\$\{models\.clerkUserId\} = \$\{viewerId\}\)`/g;

  it("every select names its columns, and none names the owner", () => {
    expect(source).not.toMatch(/\.select\s*\(\s*\)/);
    const shapes = selectShapes(source);
    expect(shapes.length).toBeGreaterThanOrEqual(3);
    for (const shape of shapes) {
      expect(shape).not.toMatch(/clerkUserId\s*:/);
      // Whatever the select carries, take the own flag away and no owner column is left — whichever line it is written on.
      expect(shape.replace(OWN_FLAG, ""), shape.slice(0, 80)).not.toMatch(/clerkUserId/);
    }
  });

  it("the owner column appears only in the display-name join and inside the own flag — counted by occurrence, not by line", () => {
    const uses = source.match(/models\.clerkUserId/g) ?? [];
    expect(uses).toHaveLength(2);
    expect(source.match(/eq\(\s*userPreferences\.clerkUserId\s*,\s*models\.clerkUserId\s*\)/g) ?? []).toHaveLength(1);
    expect(source.match(OWN_FLAG) ?? []).toHaveLength(1);
  });

  it("writes nothing and asks no session itself", () => {
    expect(source).not.toMatch(/\bdb\s*\.\s*(insert|update|delete|execute)\s*\(/);
    expect(source).not.toMatch(/from\s+["']next\/headers["']/);
    expect(source).not.toMatch(/from\s+["']@clerk\/nextjs\/server["']/);
  });

  it("writes the score from the two constants, never a typed number", () => {
    expect(source).toContain("SHOP_PRIOR_VOTES");
    expect(source).toContain("SHOP_PRIOR_MEAN");
    const sqlTemplates = source.match(/sql(?:<[^>]*>)?`[^`]*`/g) ?? [];
    for (const template of sqlTemplates) {
      expect(template, template).not.toMatch(/\b3\.5\b/);
      expect(template.replace(/\$\{[^}]*\}/g, ""), template).not.toMatch(/\b5\b/);
    }
  });

  it("leans on a fixed middling 3.5, never on an average of the Shop's ratings (quick 261214-kh3)", () => {
    expect(source).toContain("SHOP_PRIOR_MEAN");
    expect(source).toContain("SHOP_PRIOR_VOTES");
    // The two names the live Shop-wide average went by, in one regex: neither may come back.
    expect(source).not.toMatch(/SHOP_PRIOR_MEAN_FALLBACK|\bshopMean\b/);
  });

  it("averages only per board: one avg(, in the statement grouped by board (quick 261214-kh3)", () => {
    expect(source.match(/avg\(/g) ?? []).toHaveLength(1);
    const averaging = statements(source).filter((statement) => statement.includes("avg("));
    expect(averaging).toHaveLength(1);
    expect(averaging[0]).toContain(".groupBy(modelRatings.modelId)");
  });

  it("writes the score as rating.ts's weightedRating, one division, in the same order (quick 261214-kh3)", () => {
    const match = source.match(/const score = sql<number>`([^`]*)`/);
    expect(match).not.toBeNull();
    expect(match![1].replace(/\s+/g, " ").trim()).toBe(
      "((${count})::float * ${average} + ${SHOP_PRIOR_VOTES} * ${SHOP_PRIOR_MEAN}::float) / ((${count}) + ${SHOP_PRIOR_VOTES})",
    );
  });

  it("stays the public read: no isNotNull anywhere, and never the founder's read of hidden boards (quick 261213-363)", () => {
    expect(source).not.toMatch(/\bisNotNull\b/);
    expect(source).not.toMatch(/shop-hidden-queries/);
  });

  it("orders rated boards first, then by score, count, date and id — a total order", () => {
    const order = source.slice(source.indexOf(".orderBy("));
    const tokens = ["> 0) desc", "${score} desc", "${count} desc", "desc(models.updatedAt)", "desc(models.id)"];
    let at = 0;
    for (const token of tokens) {
      const found = order.indexOf(token, at);
      expect(found, token).toBeGreaterThanOrEqual(0);
      at = found;
    }
  });
});

describe("Open as a Copy never writes the original (app/actions/shop-board.ts)", () => {
  it("holds no insert, update or delete", () => {
    expect(actionSource).not.toMatch(/\bdb\s*\.\s*(insert|update|delete)\s*\(/);
    expect(actionSource).toMatch(/^"use server";/);
  });

  it("checks the id before reading", () => {
    expect(actionSource).toMatch(/boardIdOf\(id\)/);
  });
});
