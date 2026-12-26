import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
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
 * - The brand context holds no Pro flag of its own (research Pitfall 5), so a brand that failed to load can never
 *   unlock a file, and each of the four screens that draws a Pro feature asks the hook about that one feature.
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

const SKIP_DIRS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);

/** Every `.ts`/`.tsx` source file under these folders, test files left out, as repository-relative paths. */
function sourceFiles(...folders: string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(path);
      } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts")) {
        out.push(relative(REPO_ROOT, path));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out;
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

describe("the brand context holds no Pro flag (research Pitfall 5)", () => {
  const brand = stripComments(read("components/brand-provider.tsx"));

  it("the context's type names neither premium nor proFiles", () => {
    const type = brand.match(/interface BrandContextValue \{([\s\S]*?)\n\}/);
    expect(type).not.toBeNull();
    expect(type![1]).not.toMatch(/\bproFiles\b/);
    expect(type![1]).not.toMatch(/\bpremium\b/);
  });

  it("the value it builds carries neither as a key", () => {
    const built = brand.match(/const value = useMemo\(\s*\(\) => \(\{([\s\S]*?)\}\),/);
    expect(built).not.toBeNull();
    expect(built![1]).not.toMatch(/\bproFiles\b/);
    expect(built![1]).not.toMatch(/(?:^|\n)\s*premium\s*(?::|,|\n)/);
  });

  it("no file under components/ or app/ takes either from useBrand()", () => {
    for (const file of sourceFiles("components", "app")) {
      const source = stripComments(read(file));
      expect(source, file).not.toMatch(/useBrand\(\)\s*\.\s*(?:premium|proFiles)\b/);
      for (const m of source.matchAll(/const\s*\{([^}]*)\}\s*=\s*useBrand\(\)/g)) {
        expect(m[1], file).not.toMatch(/\b(?:premium|proFiles)\b/);
      }
    }
  });
});

describe("each screen that draws a Pro feature asks the tier about that one feature (TIER-07)", () => {
  const screens: [file: string, asks: RegExp][] = [
    // The rack's Make public row: a tick that goes both ways needs private boards.
    ["components/setup/board-rack.tsx", /const premium = useEntitlements\(\)\.has\("private-boards"\);/],
    // The save box's line says a new board starts public: it asks whether this tier starts them private.
    // (Plan 27-15 reads the whole hand-off once and passes this answer to the line's one rule, `saveBoxLead`.)
    [
      "components/setup/board-name-prompt.tsx",
      /const \{[^}]*\bhas\b[^}]*\} = useEntitlements\(\);[\s\S]*saveBoxLead\(\{[^}]*\bstartsPrivate: has\("private-by-default"\),/,
    ],
    // The long sheet in the export preview; the local name `proFiles` is pinned by lib/export/pro-files-source.test.ts.
    ["components/template/export-preview-dialog.tsx", /const proFiles = useEntitlements\(\)\.has\("long-sheet"\);/],
  ];

  for (const [file, asks] of screens) {
    it(`${file} asks useEntitlements() for its feature`, () => {
      const source = stripComments(read(file));
      expect(source).toMatch(/import\s*\{\s*useEntitlements\s*\}\s*from\s*"@\/components\/entitlements-provider"/);
      expect(source).toMatch(asks);
    });
  }

  it("the 3D page opens its CAD pair only when the tier has both STEP and 3D .dxf", () => {
    const source = stripComments(read("components/3d/three-d-screen.tsx"));
    expect(source).toMatch(/import\s*\{\s*useEntitlements\s*\}\s*from\s*"@\/components\/entitlements-provider"/);
    expect(source).toMatch(/const entitlements = useEntitlements\(\);/);
    expect(source).toMatch(/const proFiles = entitlements\.has\("step-export"\) && entitlements\.has\("dxf-export"\);/);
  });

  it("no screen sends the hook's answer to a Server Action: it only draws", () => {
    for (const file of ["components/setup/board-rack.tsx", "components/setup/board-name-prompt.tsx", "components/3d/three-d-screen.tsx", "components/template/export-preview-dialog.tsx"]) {
      expect(stripComments(read(file)), file).not.toMatch(/\b(?:setModelPublic|saveModel|createModel)\([^)]*\b(?:premium|proFiles)\b/);
    }
  });
});
