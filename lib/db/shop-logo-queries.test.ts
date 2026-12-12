import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Source-contract tests for the Shop preview's logo reads (Phase 21, plan 21-10, D-33; T-21-27, Phase 19 D-05) — the
 * sibling of `shop-queries.test.ts`, outside `ownership.test.ts`'s walk for the same reason. They read the source and fail
 * loudly if a later edit lets a private or hidden board's owner be read, selects the owner's id anywhere but the one
 * place, reads the logo itself before Clerk has said premium, writes anything, or lets another module import the reads.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

const source = stripComments(readFileSync(join(REPO_ROOT, "lib/db/shop-logo-queries.ts"), "utf8"));

/** Each `db.select(` statement: the text from it to the next one, or the end of the file. */
function statements(text: string): string[] {
  const starts: number[] = [];
  const re = /\bdb\s*\.\s*select\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) starts.push(match.index);
  return starts.map((start, i) => text.slice(start, i + 1 < starts.length ? starts[i + 1] : text.length));
}

/** One exported function's body, from its `export async function name(` to the next `export`, or the end. */
function functionBody(text: string, name: string): string {
  const start = text.indexOf(`export async function ${name}(`);
  if (start < 0) throw new Error(`no function ${name}`);
  const next = text.indexOf("export ", start + 1);
  return text.slice(start, next < 0 ? text.length : next);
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

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe("the Shop preview's logo reads (lib/db/shop-logo-queries.ts)", () => {
  it("has its two statements", () => {
    expect(statements(source)).toHaveLength(2);
  });

  it("every statement reads only a public, unhidden board", () => {
    for (const statement of statements(source)) {
      expect(statement, statement.slice(0, 80)).toMatch(/eq\(\s*models\.isPublic\s*,\s*true\s*\)/);
      expect(statement, statement.slice(0, 80)).toMatch(/isNull\(\s*models\.hiddenAt\s*\)/);
    }
  });

  it("writes nothing", () => {
    expect(source).not.toMatch(/\bdb\s*\.\s*(insert|update|delete|batch|execute|transaction)\b/);
  });

  it("selects the owner's id only under the key ownerId, and only in shopLogoOwnerOf", () => {
    const shapes = selectShapes(source);
    expect(shapes).toHaveLength(2);
    const withOwner = shapes.filter((shape) => /models\.clerkUserId/.test(shape));
    expect(withOwner).toHaveLength(1);
    expect(withOwner[0]).toMatch(/\bownerId\s*:\s*models\.clerkUserId\b/);
    expect(selectShapes(functionBody(source, "shopLogoOwnerOf"))[0]).toMatch(/\bownerId\s*:\s*models\.clerkUserId\b/);
    expect(functionBody(source, "shopLogoColumnsOf")).not.toMatch(/ownerId/);
    for (const shape of shapes) expect(shape).not.toMatch(/clerkUserId\s*:/);
  });

  it("selects the logo itself only in shopLogoColumnsOf; the first statement only asks whether there is one", () => {
    const owner = selectShapes(functionBody(source, "shopLogoOwnerOf"))[0];
    expect(owner).not.toMatch(/:\s*userPreferences\.brandLogo\b/);
    expect(owner).not.toMatch(/userPreferences\.brandLogo(Width|Height)\b/);
    expect(owner).toMatch(/\$\{\s*userPreferences\.brandLogo\s*\}\s*is not null/);
    const columns = selectShapes(functionBody(source, "shopLogoColumnsOf"))[0];
    expect(columns).toMatch(/:\s*userPreferences\.brandLogo\s*,/);
    expect(columns).toMatch(/:\s*userPreferences\.brandLogoWidth\b/);
    expect(columns).toMatch(/:\s*userPreferences\.brandLogoHeight\b/);
    // Every mention of the logo column ITSELF — two: the `is not null` test in the first select and the `src:` column in the
    // second. `brandLogoWidth` and `brandLogoHeight` are not counted (`\b` fails before the `W` and the `H`). Raising this
    // number means the column is read somewhere else too, which Phase 19 D-05 forbids: do not "fix" it to match a change.
    expect(source.match(/userPreferences\.brandLogo\b/g) ?? []).toHaveLength(2);
  });

  it("is imported only by lib/shop-logo-server.ts", () => {
    const importers = ["app", "components", "lib"]
      .flatMap((dir) => sourceFiles(join(REPO_ROOT, dir)))
      .filter((file) => /from\s+["'][^"']*shop-logo-queries["']/.test(readFileSync(file, "utf8")))
      .map((file) => relative(REPO_ROOT, file).split(sep).join("/"))
      .sort();
    expect(importers).toEqual(["lib/shop-logo-server.ts"]);
  });
});
