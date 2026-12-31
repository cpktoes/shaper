import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Source-reading contracts for the legal pages (quick 261006-fom), in the same idiom as
 * `lib/privacy/wiring.test.ts`: the pieces the browser suite cannot prove, because they only
 * matter on a production deploy (the files Vercel ships beside the pages) or never run under Node
 * at all (the lockfile pins).
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const PACKAGE_JSON_PATH = join(REPO_ROOT, "package.json");
const PACKAGE_LOCK_PATH = join(REPO_ROOT, "package-lock.json");
const NEXT_CONFIG_PATH = join(REPO_ROOT, "next.config.ts");
const LEGAL_PAGE_PATH = join(REPO_ROOT, "components", "legal", "legal-page.tsx");
const SIGN_IN_DIALOG_PATH = join(REPO_ROOT, "components", "auth", "sign-in-dialog.tsx");
const LAYOUT_PATH = join(REPO_ROOT, "app", "layout.tsx");
const BILLING_ACTIONS_PATH = join(REPO_ROOT, "app", "actions", "billing.ts");
const AGREEMENT_WINDOW_PATH = join(REPO_ROOT, "components", "billing", "agreement-window.tsx");

/** Every source file under a folder, tests and fixtures left out, as paths from the repo's root with forward slashes. */
function sourceFilesUnder(folder: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === "node_modules" || name === "__fixtures__" || name.startsWith(".")) continue;
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|tsx|mts|mjs)$/.test(name) && !/\.(test|spec)\.[a-z]+$/.test(name)) out.push(relative(REPO_ROOT, full).split(sep).join("/"));
    }
  };
  walk(join(REPO_ROOT, folder));
  return out;
}

/** The registry's own integrities, read with `npm view` at plan time (2026-10-06) — see this quick
 * task's PLAN.md package legitimacy audit (T-261006-SC). */
const PINS = [
  {
    name: "react-markdown",
    version: "10.1.0",
    integrity:
      "sha512-qKxVopLT/TyA6BX3Ue5NwabOsAzm0Q7kAPwq6L+wWDwisYs7R8vZ0nRXqq6rkueboxpkjvLGU9fWifiX/ZZFxQ==",
  },
  {
    name: "remark-gfm",
    version: "4.0.1",
    integrity:
      "sha512-1quofZ2RQ9EWdeN34S79+KExV1764+wCUGop5CPL1WGdD0ocPpu91lzPGbwWMECpEpd42kJGQwzRfyov9j4yNg==",
  },
] as const;

/** Strips `//` line comments and `/* *\/` block comments, the idiom lib/privacy/wiring.test.ts
 * uses, so a mention of a pattern inside a comment never false-positives an assertion below. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

describe("the markdown packages are pinned (T-261006-SC)", () => {
  const pkg = JSON.parse(readFileSync(PACKAGE_JSON_PATH, "utf8"));
  const lock = JSON.parse(readFileSync(PACKAGE_LOCK_PATH, "utf8"));

  it.each(PINS)("package.json depends on exactly $name $version, no caret", ({ name, version }) => {
    expect(pkg.dependencies[name]).toBe(version);
  });

  it.each(PINS)("package-lock.json installs $name $version with the registry's own integrity", (pin) => {
    const entry = lock.packages[`node_modules/${pin.name}`];
    expect(entry.version).toBe(pin.version);
    expect(entry.integrity).toBe(pin.integrity);
  });
});

describe("next.config.ts ships the founder's files with the pages that read them (T-261006-05)", () => {
  const stripped = stripComments(readFileSync(NEXT_CONFIG_PATH, "utf8"));

  it("names the Terms file for /terms and the Privacy file for /privacy", () => {
    expect(stripped).toContain("outputFileTracingIncludes");
    expect(stripped).toMatch(/"\/terms":\s*\["\.\/content\/legal\/terms\.md"\]/);
    expect(stripped).toMatch(/"\/privacy":\s*\["\.\/content\/legal\/privacy\.md"\]/);
  });

  // Phase 30, D-17 (T-30-33). The day the Terms are dated is read from their file by the root layout and by the
  // billing Server Actions, which belong to no one page: without the file beside every route, no plan could be agreed
  // to from the live site. The key is the one that targets every route.
  // The Privacy file is beside every route for the launch window's line about the new policy, on the home page and the
  // design pages: without it there the line would never show on the live site.
  it("names both files for every route as well: the Terms' day is read wherever a plan can be chosen, the Privacy page's wherever the launch note stands", () => {
    expect(stripped).toMatch(/"\/\*":\s*\["\.\/content\/legal\/terms\.md", "\.\/content\/legal\/privacy\.md"\]/);
    // One list, three entries: nothing else is packed with every route.
    const list = /outputFileTracingIncludes:\s*\{([\s\S]*?)\}/.exec(stripped)?.[1] ?? "";
    expect([...list.matchAll(/"([^"]+)":/g)].map((found) => found[1])).toEqual(["/terms", "/privacy", "/*"]);
  });
});

describe("components/legal/legal-page.tsx reads the file at each visit", () => {
  const stripped = stripComments(readFileSync(LEGAL_PAGE_PATH, "utf8"));

  it("awaits connection() before it reads the document", () => {
    const connectionAt = stripped.indexOf("await connection(");
    const readAt = stripped.indexOf("readLegalDocument(", connectionAt);
    expect(connectionAt).toBeGreaterThanOrEqual(0);
    expect(readAt).toBeGreaterThan(connectionAt);
  });
});

/**
 * The consent line (quick 261006-fom, D-04, P-3). Clerk never loads on this suite's fake keys, so
 * the dialog cannot be opened in a browser test: these source contracts, with the server render in
 * components/auth/sign-up-consent.test.ts, are the honest proof, and the founder sees the real
 * dialog at the review.
 */
describe("components/auth/sign-in-dialog.tsx draws the consent line under Clerk's card", () => {
  const stripped = stripComments(readFileSync(SIGN_IN_DIALOG_PATH, "utf8"));

  it("renders SignUpConsent exactly once, after the SignIn element", () => {
    expect(stripped.match(/<SignUpConsent\b/g) ?? []).toHaveLength(1);
    const signInAt = stripped.indexOf("<SignIn ");
    expect(signInAt).toBeGreaterThanOrEqual(0);
    expect(stripped.indexOf("<SignUpConsent")).toBeGreaterThan(signInAt);
  });

  it("keeps the one combined SignIn withSignUp, never a separate SignUp", () => {
    expect(stripped).toContain('<SignIn routing="hash" withSignUp forceRedirectUrl={here} signUpForceRedirectUrl={here} />');
    expect(stripped).not.toMatch(/<SignUp\b/);
  });
});

describe("app/layout.tsx gives Clerk's card footer a Terms link beside Privacy", () => {
  const stripped = stripComments(readFileSync(LAYOUT_PATH, "utf8"));

  it("sets termsPageUrl: TERMS_ROUTE beside privacyPageUrl: PRIVACY_ROUTE", () => {
    expect(stripped).toMatch(/options: \{ privacyPageUrl: PRIVACY_ROUTE, termsPageUrl: TERMS_ROUTE \}/);
  });

  it("imports TERMS_ROUTE from lib/legal/documents", () => {
    expect(stripped).toContain('import { TERMS_ROUTE } from "@/lib/legal/documents"');
  });
});

describe("lib/legal/read-document.ts reads each file by a literal path the build can trace", () => {
  const READ_DOCUMENT_PATH = join(REPO_ROOT, "lib", "legal", "read-document.ts");
  const stripped = stripComments(readFileSync(READ_DOCUMENT_PATH, "utf8"));

  it("reads the Terms' day through the same reader and the same literal path, and names no other file", () => {
    expect(stripped).toContain('termsEffectiveDay(await readLegalDocument("terms"))');
    expect(stripped).toContain("export const readTermsDay = cache(readTermsDayNow);");
    // Two reads of a file in the whole module, both inside `readLegalDocument`, each by its literal.
    expect(stripped.match(/readFile\(/g) ?? []).toHaveLength(2);
    expect(stripped.match(/content\/legal\/[a-z-]+\.md/g) ?? []).toEqual(["content/legal/terms.md", "content/legal/privacy.md"]);
  });

  it("says one fixed sentence in the log when the day can't be read: no path, no error's own text", () => {
    expect(stripped.match(/console\.\w+\(/g) ?? []).toEqual(["console.error("]);
    expect(stripped).toContain("console.error(NO_TERMS_DAY)");
    expect(stripped).toMatch(/catch \{/);
    expect(stripped).not.toMatch(/catch \(/);
  });

  it("names both files as string literals, so Next packs just those two files with the pages", () => {
    // A path looked up through the map at run time ("Dynamic filesystem access") makes the build
    // ship the whole project folder with the page; a literal lets it trace exactly one file.
    expect(stripped).toContain('"content/legal/terms.md"');
    expect(stripped).toContain('"content/legal/privacy.md"');
    expect(stripped).not.toMatch(/readFile\([^)]*LEGAL_DOCUMENTS\[/);
  });

  it("keeps each literal equal to the map's entry through a `satisfies` check", () => {
    expect(stripped).toContain("satisfies typeof LEGAL_DOCUMENTS.terms.file");
    expect(stripped).toContain("satisfies typeof LEGAL_DOCUMENTS.privacy.file");
  });
});

/**
 * Who may read the founder's files (Phase 30, plan 30-06; T-30-33). `lib/legal/read-document.ts` opens files on the
 * server's disk, so no file a browser loads may import it: the day the Terms are dated reaches the window as a plain
 * text handed down by the root layout, and reaches the words a shaper agrees to inside the billing actions.
 */
describe("only the server reads the founder's files", () => {
  const IMPORTS_IT = /from\s+"(?:@\/lib\/legal\/read-document|(?:\.{1,2}\/)+(?:legal\/)?read-document)"|import\(\s*"[^"]*read-document"\s*\)/;
  const importers = ["app", "components", "lib", "scripts"]
    .flatMap(sourceFilesUnder)
    .filter((file) => file !== "lib/legal/read-document.ts")
    .filter((file) => IMPORTS_IT.test(stripComments(readFileSync(join(REPO_ROOT, file), "utf8"))))
    .sort();

  it("four files import it and no other: the legal pages' own component, the root layout, the billing actions and the launch day's reader", () => {
    // The launch day's reader, because the note on the site names the day the new terms apply (Phase 31, plan 31-07) and
    // the day the new privacy policy does.
    expect(importers).toEqual(["app/actions/billing.ts", "app/layout.tsx", "components/legal/legal-page.tsx", "lib/launch-day-server.ts"]);
  });

  it("none of the four is a file a browser loads", () => {
    for (const file of importers) {
      const source = readFileSync(join(REPO_ROOT, file), "utf8");
      expect(source, file).not.toMatch(/^\s*["']use client["']/m);
    }
    expect(readFileSync(BILLING_ACTIONS_PATH, "utf8").trimStart().startsWith('"use server"')).toBe(true);
  });

  it("the root layout reads the day beside its other reads and hands it to the window as a plain text", () => {
    const layout = stripComments(readFileSync(LAYOUT_PATH, "utf8"));
    expect(layout).toContain('import { readTermsDay } from "@/lib/legal/read-document"');
    const all = /await Promise\.all\(\[([\s\S]*?)\]\)/.exec(layout)?.[1] ?? "";
    expect(all).toContain("readTermsDay()");
    expect(layout.match(/readTermsDay\(/g) ?? []).toHaveLength(1);
    expect(layout).toContain("<AgreementWindow early={earlyUser} termsDay={termsDay} />");
  });

  it("the window is a file a browser loads, takes the day as a prop, and reads no file itself", () => {
    const source = readFileSync(AGREEMENT_WINDOW_PATH, "utf8");
    expect(source.trimStart().startsWith('"use client"')).toBe(true);
    const code = stripComments(source);
    expect(code).not.toMatch(/read-document|node:fs|content\/legal/);
    expect(code).toMatch(/termsDay = null/);
  });

  it("with no day a first plan's window has no box and no button on to Stripe's page: its title, the try-again line and Cancel", () => {
    const code = stripComments(readFileSync(AGREEMENT_WINDOW_PATH, "utf8"));
    const start = code.indexOf("function ClosedContent(");
    expect(start).toBeGreaterThanOrEqual(0);
    const closed = code.slice(start, code.indexOf("\nfunction ", start + 1));
    expect(closed).toContain("data-agreement-closed");
    expect(closed).toContain("BILLING_COPY.refusals.tryAgain");
    expect(closed).toContain("data-agreement-cancel");
    expect(closed).not.toMatch(/data-agreement-(tick|go)|type="checkbox"|startCheckout|startMoveUp|press\(/);
    // It is what the first-plan window becomes when its words or their version can't be built, and only then.
    expect(code).toMatch(/if \(words === null \|\| version === null\) \{[\s\S]*?<ClosedContent /);
    expect(code.match(/<ClosedContent /g) ?? []).toHaveLength(1);
  });

  it("every billing action that builds words reads the day on the server, after it has asked who is calling, and takes none from the browser", () => {
    const code = stripComments(readFileSync(BILLING_ACTIONS_PATH, "utf8"));
    for (const name of ["startCheckout", "moveUpOffer", "startMoveUp"]) {
      const start = code.indexOf(`export async function ${name}(`);
      expect(start, name).toBeGreaterThanOrEqual(0);
      const next = code.indexOf("\nexport async function ", start + 1);
      const action = code.slice(start, next < 0 ? undefined : next);
      const authAt = action.indexOf("await auth()");
      const dayAt = action.indexOf("termsDay: await readTermsDay()");
      expect(authAt, name).toBeGreaterThanOrEqual(0);
      expect(dayAt, name).toBeGreaterThan(authAt);
      // The action's own parameters name no day: what the browser sends is the plan, the yes, the version, a page, a zone.
      expect(/^export async function \w+\(([^)]*)\)/.exec(action)?.[1] ?? "", name).not.toMatch(/day|terms/i);
      // With no day the action answers try again, and says one fixed sentence in the log.
      expect(action, name).toContain('case "no-terms-day":');
    }
    // Nothing a browser sends is ever handed in as the day.
    expect(code).not.toMatch(/termsDay:\s*(?!await readTermsDay\(\)|string \| null)[A-Za-z]/);
  });
});
