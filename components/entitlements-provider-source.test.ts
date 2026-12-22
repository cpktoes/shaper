import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The page's one answer about the shaper's tier (Phase 25, TIER-07, SRV-02), pinned on the source in the idiom of
 * `components/brand/brand-source.test.ts`: read the real files, strip comments (so a doc comment can never trip an
 * assertion), and check a structural property.
 *
 * - The provider is a browser file that keeps nothing in the browser and imports no server file, only types.
 * - The root layout hands the tier down once, in the same `Promise.all` as the other settings, and mounts the provider
 *   outside the brand's, so the brand's and the community's screens can read it.
 */

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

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

/** True when a file's first statement is the `"use client"` directive (it runs in the browser). */
function isClientFile(source: string): boolean {
  return /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(source);
}

/** Every import statement in a file, as written (comments stripped). */
function importStatementsOf(source: string): string[] {
  return [...stripComments(source).matchAll(/(?:^|\n)\s*(import\s[^;]*?from\s+["'][^"']+["'])/g)].map((m) => m[1]);
}

const BROWSER_STORAGE = /\b(?:localStorage|sessionStorage|indexedDB)\b|document\s*\.\s*cookie/;
const PROVIDER = "components/entitlements-provider.tsx";
const LAYOUT = "app/layout.tsx";

describe("the tier's provider keeps nothing in the browser and reaches no server file", () => {
  const raw = read(PROVIDER);
  const source = stripComments(raw);

  it("is a client file", () => {
    expect(isClientFile(raw)).toBe(true);
  });

  it("uses no web storage and no document cookie", () => {
    expect(source).not.toMatch(BROWSER_STORAGE);
  });

  it("reads no session claim and no Clerk metadata", () => {
    expect(source).not.toMatch(/@clerk\/|useUser|useAuth|sessionClaims|publicMetadata|isPremiumClaims/);
  });

  it("imports React and nothing else except types", () => {
    for (const statement of importStatementsOf(raw)) {
      if (/from\s+["']react["']$/.test(statement)) continue;
      expect(statement, statement).toMatch(/^import\s+type\s/);
    }
  });

  it("never imports the server's reader, not even for a type", () => {
    expect(source).not.toMatch(/entitlements-server/);
  });
});

describe("the root layout hands the tier down once, beside the other settings", () => {
  const layout = stripComments(read(LAYOUT));

  it("awaits resolveEntitlementsHandoff() inside the same Promise.all as resolveBrandHandoff()", () => {
    const all = layout.match(/await\s+Promise\.all\(\[([\s\S]*?)\]\)/);
    expect(all).not.toBeNull();
    const entries = all![1];
    expect(entries).toMatch(/resolveBrandHandoff\(\)/);
    expect(entries).toMatch(/resolveEntitlementsHandoff\(\)/);
    expect(layout.match(/resolveEntitlementsHandoff\(\)/g) ?? []).toHaveLength(1);
  });

  it("imports the handoff from the server's reader and the provider from components/", () => {
    expect(layout).toMatch(/import\s*\{\s*resolveEntitlementsHandoff\s*\}\s*from\s*"@\/lib\/entitlements-server"/);
    expect(layout).toMatch(/import\s*\{\s*EntitlementsProvider\s*\}\s*from\s*"@\/components\/entitlements-provider"/);
  });

  it("mounts EntitlementsProvider once, opening before BrandProvider and closing after it", () => {
    expect(layout.match(/<EntitlementsProvider\b/g) ?? []).toHaveLength(1);
    const open = layout.indexOf("<EntitlementsProvider");
    const close = layout.indexOf("</EntitlementsProvider>");
    expect(open).toBeGreaterThan(-1);
    expect(open).toBeLessThan(layout.indexOf("<BrandProvider"));
    expect(close).toBeGreaterThan(layout.indexOf("</BrandProvider>"));
    expect(layout).toMatch(/<EntitlementsProvider\s+handoff=\{entitlementsHandoff\}>/);
  });
});
