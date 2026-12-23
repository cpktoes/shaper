import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * No stand-in decides Pro on its own (Phase 25, plan 25-04; research Pitfall 4; T-25-20). A source-contract test in the
 * idiom of `components/brand/brand-source.test.ts`: read the real files, strip comments, check a structural property.
 *
 * The browser suite runs signed out, so three dev-only stand-ins let a test play a shaper: the brand stand-in's cookie,
 * the Shop stand-in's cookie, and the practice rack. Before this phase each of them answered "is this visitor Pro?" by
 * itself. Now there is one seam, `lib/entitlements-server.ts`: a stand-in hands the one reader a pretend account record
 * and the reader decides, under the real go-live switch and the real dev picker. A stand-in that kept answering on its
 * own would let a test see Pro where the reader says free, with no Pro mark anywhere for the old-mark scan to find.
 *
 * Two things are pinned here:
 *
 * 1. Every file that names the brand stand-in's cookie, each with the one thing it is allowed to learn from it. Only
 *    the seam may turn it into an answer about a tier. A new reader fails this test until someone adds it to the list
 *    with its reason.
 * 2. The Shop stand-in's pretend viewer carries a `premium` field (the part the cookie plays). It may be read only
 *    where it is handed straight to `standInEntitlements`, so the reader still decides.
 *
 * What the detectors below can and cannot see: they catch the plain ways of deciding Pro from a cookie (a yes or no
 * made from the cookie's choice, a premium flag written out, a tier worked out without the reader, a file that never
 * asks the reader at all). They are text checks, so a determined rewrite could slip past them; the pinned list is the
 * real guard, because it puts every new reader of the cookie in front of a person. The behaviour itself is proven at
 * run time in `lib/entitlements/handoffs.test.ts` and `lib/shop-logo-server.test.ts` (the dev picker set to Free over
 * a stand-in gives the free answer, which no file deciding from the cookie alone could give).
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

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

const SKIP_DIRS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);

/** Every `.ts`/`.tsx` source file under these folders, tests and fixtures left out, as repository-relative paths. */
function sourceFiles(...folders: string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(path);
      } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts")) {
        out.push(relative(REPO_ROOT, path).split(sep).join("/"));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

/** The index just past the `)` that closes the `(` at `open`, or -1 when it never closes. */
function closeOf(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i + 1;
  }
  return -1;
}

/** Every call of `name(` in the text: where the name starts and where the call's closing bracket ends. */
function callsOf(text: string, name: string): { start: number; end: number }[] {
  const calls: { start: number; end: number }[] = [];
  const re = new RegExp(`\\b${name}\\s*\\(`, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const end = closeOf(text, match.index + match[0].length - 1);
    if (end > 0) calls.push({ start: match.index, end });
  }
  return calls;
}

/** The names a file binds straight to a call of `fn(...)`: `const choice = fn(...)`. */
function namesBoundTo(text: string, fn: string): string[] {
  return [...text.matchAll(new RegExp(`\\b(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*(?::[^=;]+)?=\\s*(?:await\\s+)?${fn}\\s*\\(`, "g"))].map(
    (match) => match[1],
  );
}

/** The value written after each `premium:` key of an object literal, up to the next comma or closing brace at its own depth. */
function premiumValues(text: string): string[] {
  const values: string[] = [];
  const re = /\bpremium\s*:/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    let depth = 0;
    let i = match.index + match[0].length;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === "(" || c === "{" || c === "[") depth++;
      else if (c === ")" || c === "}" || c === "]") {
        if (depth === 0) break;
        depth--;
      } else if ((c === "," || c === ";") && depth === 0) break;
    }
    values.push(text.slice(match.index + match[0].length, i).trim());
  }
  // A type's `premium: boolean` says what a field is, not what it holds.
  return values.filter((value) => value !== "boolean");
}

/** True when the file names the brand stand-in's cookie, by its constant or by its text. */
export function namesBrandStandInCookie(source: string): boolean {
  return /\bBRAND_STAND_IN_COOKIE\b|["'`]shaper-brand-stand-in["'`]/.test(stripComments(source));
}

/**
 * The ways one file turns the brand stand-in's cookie into an answer about Pro, in plain words; an empty list for a
 * file that only learns WHICH brand or logo from it. For every reader of the cookie but the one seam.
 */
export function proAnswersFromBrandCookie(source: string): string[] {
  const text = stripComments(source);
  const findings: string[] = [];

  if (!/\b(?:resolveEntitlements|standInEntitlements)\s*\(/.test(text)) {
    findings.push("never asks the reader, so whatever it unlocks came from the cookie");
  }

  for (const own of text.matchAll(/\b(PRETEND_HIGH_RECORD|entitlementsFor|isPremiumClaims|sessionClaims|publicMetadata)\b/g)) {
    findings.push(`works out a tier of its own (${own[1]})`);
  }

  // The cookie's choice used as a yes or no: straight on the call, or through a name it was bound to.
  for (const call of callsOf(text, "brandStandInChoice")) {
    if (/^\s*[!=]==?\s*null\b/.test(text.slice(call.end))) findings.push("turns the cookie's choice into a yes or no");
  }
  const choiceNames = namesBoundTo(text, "brandStandInChoice");
  for (const name of choiceNames) {
    const uses = [...text.matchAll(new RegExp(`\\b${name}\\s*[!=]==?\\s*null\\b|\\bnull\\s*[!=]==?\\s*${name}\\b`, "g"))];
    for (const use of uses) {
      // The one allowed test: "no cookie, so nothing to pick from", which answers nothing at all.
      const guard = new RegExp(`if\\s*\\(\\s*${name}\\s*===\\s*null\\s*\\)\\s*return\\s+null\\s*;`);
      const around = text.slice(Math.max(0, use.index - 8), use.index + use[0].length + 20);
      if (!guard.test(around)) findings.push(`turns the cookie's choice into a yes or no (${name})`);
    }
    if (new RegExp(`!!\\s*${name}\\b|\\bBoolean\\(\\s*${name}\\s*\\)|\\b${name}\\s*\\?\\s*(?:true|false)\\b`).test(text)) {
      findings.push(`turns the cookie's choice into a yes or no (${name})`);
    }
  }

  if (/\)\s*:\s*(?:Promise<\s*boolean\s*>|boolean)\s*(?:\{|=>)/.test(text)) {
    findings.push("has a function that answers yes or no");
  }

  // A premium flag may be the reader's own answer and nothing else: never written out, never made from the cookie.
  const fromCookie = new RegExp(`\\bnull\\b|brandStandIn|BRAND_STAND_IN${choiceNames.map((name) => `|\\b${name}\\b`).join("")}`);
  for (const value of premiumValues(text)) {
    if (/^\(await (?:standInEntitlements|resolveEntitlements)\(|^ownerEntitlements\(/.test(value)) continue;
    if (/^(?:true|false)\b/.test(value)) findings.push(`writes a premium flag out itself (premium: ${value})`);
    else if (fromCookie.test(value)) findings.push(`makes a premium flag from the cookie (premium: ${value})`);
  }

  return [...new Set(findings)];
}

/**
 * The places one file reads the Shop stand-in viewer's `premium` field without handing it straight to
 * `standInEntitlements`; an empty list when every read is handed to the reader (or there is none).
 */
export function loosePremiumReadsOfShopViewer(source: string): string[] {
  const text = stripComments(source);
  const findings: string[] = [];
  /** True when the `.premium` read ending at `end` and starting at `start` is the whole argument of `standInEntitlements(`. */
  const handedToReader = (start: number, end: number) =>
    /\bstandInEntitlements\s*\(\s*$/.test(text.slice(0, start)) && /^\s*\)/.test(text.slice(end));

  for (const call of callsOf(text, "shopStandInViewer")) {
    const after = text.slice(call.end).match(/^\s*\??\.\s*premium\b/);
    if (after && !handedToReader(call.start, call.end + after[0].length)) {
      findings.push("reads shopStandInViewer(...).premium without handing it to standInEntitlements");
    }
  }
  for (const name of namesBoundTo(text, "shopStandInViewer")) {
    for (const use of text.matchAll(new RegExp(`\\b${name}\\s*\\??\\.\\s*premium\\b`, "g"))) {
      if (!handedToReader(use.index, use.index + use[0].length)) {
        findings.push(`reads ${name}.premium without handing it to standInEntitlements`);
      }
    }
  }
  if (/\{[^{}]*\bpremium\b[^{}]*\}\s*=\s*(?:await\s+)?shopStandInViewer\s*\(/.test(text)) {
    findings.push("takes premium out of shopStandInViewer(...) by name");
  }
  return [...new Set(findings)];
}

/**
 * Every file that names the brand stand-in's cookie, and the one thing each may learn from it. Adding a reader means
 * adding a line here, with its reason, on purpose.
 */
const BRAND_COOKIE_READERS: Record<string, string> = {
  "lib/brand/brand-stand-in.ts": "the cookie's name and its list of brands: it reads no request",
  "lib/entitlements-server.ts": "the pretend record: the one seam that turns the cookie into a tier, by asking the reader",
  "lib/brand-server.ts": "which brand: the fixture logo, layout and lines to hand over, once the reader said branding",
  "lib/shop-logo-server.ts": "which logo: the stand-in viewer's own board in the Shop, once the reader said shop-logo",
};

/** The one file allowed to turn a stand-in's cookie into an answer about a tier. */
const THE_SEAM = "lib/entitlements-server.ts";

/** The file that defines the brand stand-in: pure, so it can answer nothing about a visitor. */
const BRAND_STAND_IN_RULES = "lib/brand/brand-stand-in.ts";

/** The file that defines the Shop stand-in's pretend viewers, where `premium` is the part each cookie plays. */
const SHOP_STAND_IN_RULES = "lib/shop/shop-stand-in.ts";

const TREE = sourceFiles("app", "lib", "components");

/**
 * Every file of the tree, read once and with its comments already stripped. It is read here, while the file loads, and
 * not inside a test: on a busy machine reading several hundred files can outlast a single test's five seconds.
 */
const SOURCE = new Map(TREE.map((file) => [file, stripComments(read(file))]));

/** One file's source with its comments stripped; an empty text for a file that is not in the tree. */
function sourceOf(file: string): string {
  return SOURCE.get(file) ?? "";
}

describe("who reads the brand stand-in's cookie, and what for (research Pitfall 4, T-25-20)", () => {
  it("the scan really walks the tree: the files it must find are in it", () => {
    expect(TREE.length).toBeGreaterThan(300);
    for (const file of [...Object.keys(BRAND_COOKIE_READERS), SHOP_STAND_IN_RULES, "lib/community-server.ts", "app/layout.tsx"]) {
      expect(TREE, file).toContain(file);
    }
  });

  it("the cookie is named only in the listed files, each with its reason", () => {
    const readers = TREE.filter((file) => namesBrandStandInCookie(sourceOf(file)));
    expect(readers).toEqual(Object.keys(BRAND_COOKIE_READERS).sort());
    for (const reason of Object.values(BRAND_COOKIE_READERS)) expect(reason.length).toBeGreaterThan(20);
  });

  it("the file that defines the stand-in reads no request: no cookies, no session, no database", () => {
    const source = sourceOf(BRAND_STAND_IN_RULES);
    expect(source).not.toMatch(/next\/headers|\bcookies\s*\(|@clerk\/|\bauth\s*\(|lib\/db\b|\.\/db\b/);
  });

  it.each(Object.keys(BRAND_COOKIE_READERS).filter((file) => file !== THE_SEAM && file !== BRAND_STAND_IN_RULES))(
    "%s learns which brand or logo from the cookie and never whether the visitor is Pro",
    (file) => {
      expect(sourceOf(file)).not.toBe("");
      expect(proAnswersFromBrandCookie(sourceOf(file))).toEqual([]);
    },
  );

  it("the seam is the one place the cookie becomes a pretend record, and it hands that record to the reader", () => {
    const source = sourceOf(THE_SEAM);
    expect(source).toMatch(/\bPRETEND_HIGH_RECORD\b/);
    expect(source).toMatch(/\bentitlementsFor\s*\(/);
    // Held to the same build-time guard as every stand-in: the literal NODE_ENV, the form Next inlines.
    expect(source).toMatch(/brandStandInEnabled\(\{\s*nodeEnv:\s*process\.env\.NODE_ENV\s*,\s*flag:\s*process\.env\.SHAPER_BRAND_STAND_IN\s*\}\)/);
    // And no other file in the tree makes a pretend record or calls the pure reader itself.
    const others = TREE.filter(
      (file) => file !== THE_SEAM && !file.startsWith("lib/entitlements/") && /\bPRETEND_HIGH_RECORD\b|\bentitlementsFor\s*\(/.test(sourceOf(file)),
    );
    expect(others).toEqual([]);
  });
});

describe("the Shop stand-in viewer's premium is only ever handed to the reader", () => {
  it("no file reads it loose", () => {
    const offenders = TREE.filter((file) => file !== SHOP_STAND_IN_RULES)
      .map((file) => ({ file, findings: loosePremiumReadsOfShopViewer(sourceOf(file)) }))
      .filter((entry) => entry.findings.length > 0);
    expect(offenders).toEqual([]);
  });

  it("it is handed to the reader in exactly the two files that play the viewer: the community handoff and the Shop logo", () => {
    const handed = TREE.filter((file) => /\bstandInEntitlements\s*\(\s*shopStandInViewer\s*\(/.test(sourceOf(file)));
    expect(handed).toEqual(["lib/community-server.ts", "lib/shop-logo-server.ts"]);
  });

  it("the stand-in's own rules file only says which part each cookie plays; it asks nobody and reads no request", () => {
    const source = sourceOf(SHOP_STAND_IN_RULES);
    expect(source).not.toMatch(/next\/headers|\bcookies\s*\(|@clerk\/|entitlements-server/);
  });
});

describe("the detectors catch an offender (so a green run above means something)", () => {
  const COOKIE_READ = `brandStandInChoice((await cookies()).get(BRAND_STAND_IN_COOKIE)?.value)`;

  it("a file that reads the cookie and returns a premium flag is caught", () => {
    const offender = `
      import { cookies } from "next/headers";
      import { BRAND_STAND_IN_COOKIE, brandStandInChoice } from "./brand/brand-stand-in";
      export async function standInSaysPro() {
        const choice = ${COOKIE_READ};
        return { premium: choice !== null };
      }
    `;
    expect(namesBrandStandInCookie(offender)).toBe(true);
    const findings = proAnswersFromBrandCookie(offender);
    expect(findings).toContain("never asks the reader, so whatever it unlocks came from the cookie");
    expect(findings).toContain("turns the cookie's choice into a yes or no (choice)");
    expect(findings).toContain("makes a premium flag from the cookie (premium: choice !== null)");
  });

  it("the old practice-rack form, a yes or no straight off the cookie, is caught even in a file that asks the reader elsewhere", () => {
    const offender = `
      import { resolveEntitlements } from "./entitlements-server";
      export async function standInPremium(): Promise<boolean> {
        return ${COOKIE_READ} !== null;
      }
      export async function other() { return (await resolveEntitlements()).entitlements.has("branding"); }
    `;
    const findings = proAnswersFromBrandCookie(offender);
    expect(findings).toContain("turns the cookie's choice into a yes or no");
    expect(findings).toContain("has a function that answers yes or no");
  });

  it("a guard that writes the flag out by hand is caught", () => {
    const offender = `
      import { standInEntitlements } from "./entitlements-server";
      export async function handoff() {
        await standInEntitlements(false);
        const picked = ${COOKIE_READ};
        if (picked === null) return { kind: "signed-in", premium: false };
        return { kind: "signed-in", premium: true };
      }
    `;
    const findings = proAnswersFromBrandCookie(offender);
    expect(findings).toContain("turns the cookie's choice into a yes or no (picked)");
    expect(findings).toContain("writes a premium flag out itself (premium: true)");
  });

  it("a file that makes its own pretend record, or reads the old mark, is caught", () => {
    const pretend = `
      const tier = entitlementsFor({ record: PRETEND_HIGH_RECORD, mode: "on", signedIn: true, view: null, now: new Date() });
      const which = ${COOKIE_READ};
      await resolveEntitlements();
    `;
    expect(proAnswersFromBrandCookie(pretend)).toContain("works out a tier of its own (PRETEND_HIGH_RECORD)");
    const oldMark = `await resolveEntitlements(); const pro = isPremiumClaims(sessionClaims); const which = ${COOKIE_READ};`;
    expect(proAnswersFromBrandCookie(oldMark)).toContain("works out a tier of its own (isPremiumClaims)");
  });

  it("the cookie named by its text instead of its constant is still a reader", () => {
    expect(namesBrandStandInCookie(`const raw = (await cookies()).get("shaper-brand-stand-in")?.value;`)).toBe(true);
    // The save stand-in's cookie is a different cookie, and a comment is not a read.
    expect(namesBrandStandInCookie(`const raw = (await cookies()).get("shaper-brand-stand-in-save")?.value;`)).toBe(false);
    expect(namesBrandStandInCookie(`// the shaper-brand-stand-in cookie, BRAND_STAND_IN_COOKIE\nexport const x = 1;`)).toBe(false);
  });

  it("a file that only picks WHICH brand, after the reader said yes, is clean", () => {
    const clean = `
      import { resolveEntitlements } from "./entitlements-server";
      async function standInBrand() {
        const choice = ${COOKIE_READ};
        if (choice === null) return null;
        const picked = BRAND_STAND_IN_CHOICES[choice];
        return { kind: "premium", brand: { logo: picked.logo } };
      }
      export async function handoff() {
        const tier = await resolveEntitlements();
        if (!tier.entitlements.has("branding")) return { kind: "locked" };
        return standInBrand();
      }
    `;
    expect(proAnswersFromBrandCookie(clean)).toEqual([]);
  });

  it("the Shop viewer's premium read loose is caught: used as it stands, kept in a variable, or taken out by name", () => {
    expect(loosePremiumReadsOfShopViewer(`return { premium: shopStandInViewer(choice).premium };`)).toEqual([
      "reads shopStandInViewer(...).premium without handing it to standInEntitlements",
    ]);
    expect(loosePremiumReadsOfShopViewer(`const viewer = shopStandInViewer(choice); if (viewer.premium) unlock();`)).toEqual([
      "reads viewer.premium without handing it to standInEntitlements",
    ]);
    expect(loosePremiumReadsOfShopViewer(`const { signedIn, premium } = shopStandInViewer(choice);`)).toEqual([
      "takes premium out of shopStandInViewer(...) by name",
    ]);
    // Handed to the reader, but not as the whole argument: the reader is no longer the one deciding.
    expect(loosePremiumReadsOfShopViewer(`await standInEntitlements(shopStandInViewer(choice).premium || fallback);`)).toHaveLength(1);
  });

  it("the Shop viewer's premium handed straight to the reader is clean, and so are its other fields", () => {
    expect(loosePremiumReadsOfShopViewer(`const p = (await standInEntitlements(shopStandInViewer(choice).premium)).has("branding");`)).toEqual([]);
    expect(
      loosePremiumReadsOfShopViewer(`const viewer = shopStandInViewer(choice); const p = await standInEntitlements(viewer.premium);`),
    ).toEqual([]);
    expect(loosePremiumReadsOfShopViewer(`const { signedIn, canHide } = shopStandInViewer(standIn.choice);`)).toEqual([]);
    expect(loosePremiumReadsOfShopViewer(`if (!shopStandInViewer(standIn.choice).canHide) return null;`)).toEqual([]);
  });
});
