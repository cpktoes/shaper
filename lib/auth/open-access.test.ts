import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Source-reading test in the same spirit as lib/theme.test.ts: reads proxy.ts and every file
 * under app/ and asserts the source agrees with D-01 (the design tool stays fully open to
 * anonymous shapers). This is the machine-checkable form of the phase's central "no route
 * gating" decision — it fails loudly if a future edit reintroduces a `.protect()` call, which
 * would silently start redirecting signed-out shapers away from the design tool.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const PROXY_PATH = join(REPO_ROOT, "proxy.ts");
const DEPRECATED_MIDDLEWARE_PATH = join(REPO_ROOT, "middleware.ts");
const APP_DIR = join(REPO_ROOT, "app");

/** Every .ts/.tsx file under a directory, recursing into subdirectories. */
function collectSourceFiles(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

/**
 * Strips `//` line comments and `/* *\/` block comments so a mention of `.protect(` inside a
 * doc-comment (like the ones in this very file, or in proxy.ts explaining what NOT to do)
 * doesn't false-positive the assertion below.
 */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

describe("open access (D-01)", () => {
  it("has a proxy.ts at the current Next.js file-convention name", () => {
    expect(existsSync(PROXY_PATH)).toBe(true);
  });

  it("has no file at the deprecated middleware.ts name", () => {
    expect(existsSync(DEPRECATED_MIDDLEWARE_PATH)).toBe(false);
  });

  it("runs clerkMiddleware() in proxy.ts", () => {
    const source = readFileSync(PROXY_PATH, "utf8");
    expect(source).toMatch(/clerkMiddleware\s*\(/);
  });

  it("never calls Clerk's route-guard method anywhere in proxy.ts or app/", () => {
    const files = [PROXY_PATH, ...(statSync(APP_DIR, { throwIfNoEntry: false }) ? collectSourceFiles(APP_DIR) : [])];
    const offenders: string[] = [];
    for (const file of files) {
      const stripped = stripComments(readFileSync(file, "utf8"));
      if (/\.protect\s*\(/.test(stripped)) {
        offenders.push(file);
      }
    }
    expect(offenders, `Found .protect() calls in: ${offenders.join(", ")}`).toEqual([]);
  });

  it("the Contact page is a public route (quick 260929-u1t)", () => {
    const contactPagePath = join(APP_DIR, "contact", "page.tsx");
    expect(existsSync(contactPagePath)).toBe(true);

    const stripped = stripComments(readFileSync(contactPagePath, "utf8"));
    expect(stripped).not.toMatch(/\bredirect\s*\(/);
    expect(stripped).not.toMatch(/\bnotFound\s*\(/);
    expect(stripped).not.toMatch(/\.protect\s*\(/);
    expect(stripped).not.toMatch(/RedirectToSignIn/);

    // proxy.ts never builds a protected-route list to begin with — this is the helper such a
    // list would start from, so its absence here is the mechanical proof that no route (this one
    // included) can be gated behind a matcher.
    const proxySource = stripComments(readFileSync(PROXY_PATH, "utf8"));
    expect(proxySource).not.toContain("createRouteMatcher");
  });

  it("the Privacy page is a public route (quick 260930-03d)", () => {
    const privacyPagePath = join(APP_DIR, "privacy", "page.tsx");
    expect(existsSync(privacyPagePath)).toBe(true);

    const stripped = stripComments(readFileSync(privacyPagePath, "utf8"));
    expect(stripped).not.toMatch(/\bredirect\s*\(/);
    expect(stripped).not.toMatch(/\bnotFound\s*\(/);
    expect(stripped).not.toMatch(/\.protect\s*\(/);
    expect(stripped).not.toMatch(/RedirectToSignIn/);

    const proxySource = stripComments(readFileSync(PROXY_PATH, "utf8"));
    expect(proxySource).not.toContain("createRouteMatcher");
  });

  it("the Terms page is a public route (quick 261006-fom)", () => {
    const termsPagePath = join(APP_DIR, "terms", "page.tsx");
    expect(existsSync(termsPagePath)).toBe(true);

    const stripped = stripComments(readFileSync(termsPagePath, "utf8"));
    expect(stripped).not.toMatch(/\bredirect\s*\(/);
    expect(stripped).not.toMatch(/\bnotFound\s*\(/);
    expect(stripped).not.toMatch(/\.protect\s*\(/);
    expect(stripped).not.toMatch(/RedirectToSignIn/);

    const proxySource = stripComments(readFileSync(PROXY_PATH, "utf8"));
    expect(proxySource).not.toContain("createRouteMatcher");
  });

  it("the Pricing page is a public route (Phase 27)", () => {
    const pricingPagePath = join(APP_DIR, "pricing", "page.tsx");
    expect(existsSync(pricingPagePath)).toBe(true);

    const stripped = stripComments(readFileSync(pricingPagePath, "utf8"));
    expect(stripped).not.toMatch(/\bredirect\s*\(/);
    expect(stripped).not.toMatch(/\.protect\s*\(/);
    expect(stripped).not.toMatch(/RedirectToSignIn/);
    // Not found is expected here, unlike the pages above: until charging starts, or a launch day is set (plan 31-05), the page does not exist for anyone.
    // It asks whether charging has started, never who is looking.
    expect(stripped).toMatch(/if \(!entitlements\.live\) notFound\(\)/);
    expect(stripped.match(/\bnotFound\s*\(/g)).toHaveLength(1);

    const proxySource = stripComments(readFileSync(PROXY_PATH, "utf8"));
    expect(proxySource).not.toContain("createRouteMatcher");
  });

  it("the FAQ page is a public route (Phase 31)", () => {
    const faqPagePath = join(APP_DIR, "faq", "page.tsx");
    expect(existsSync(faqPagePath)).toBe(true);

    const stripped = stripComments(readFileSync(faqPagePath, "utf8"));
    expect(stripped).not.toMatch(/\bredirect\s*\(/);
    expect(stripped).not.toMatch(/\.protect\s*\(/);
    expect(stripped).not.toMatch(/RedirectToSignIn/);
    // Not found is expected here, as on the Pricing page: the page is there once plans are on or a launch day is set.
    // It asks only that, never who is looking.
    expect(stripped).toMatch(/if \(!open\) notFound\(\)/);
    expect(stripped.match(/\bnotFound\s*\(/g)).toHaveLength(1);
    expect(stripped).not.toMatch(/\b(?:signedIn|userId)\b/);

    const proxySource = stripComments(readFileSync(PROXY_PATH, "utf8"));
    expect(proxySource).not.toContain("createRouteMatcher");
  });

  it("the Shop page is a public route (Phase 21)", () => {
    const shopPagePath = join(APP_DIR, "shop", "page.tsx");
    expect(existsSync(shopPagePath)).toBe(true);

    const stripped = stripComments(readFileSync(shopPagePath, "utf8"));
    expect(stripped).not.toMatch(/\.protect\s*\(/);
    expect(stripped).not.toMatch(/RedirectToSignIn/);
    expect(stripped).not.toMatch(/\bnotFound\s*\(/);
    expect(stripped).not.toMatch(/\bauth\s*\(/);
    expect(stripped).not.toMatch(/\bcurrentUser\s*\(/);

    // The one redirect a public page may carry is the page-clamp: a page number past the end goes to the last page,
    // so a visitor never meets an error for a page number. It is a template string beginning `/shop?page=`.
    const redirects = [...stripped.matchAll(/\bredirect\s*\(([^)]*)\)/g)];
    expect(redirects.length).toBeLessThanOrEqual(1);
    for (const match of redirects) {
      expect(match[1]!.trim().startsWith("`/shop?page=")).toBe(true);
    }

    const proxySource = stripComments(readFileSync(PROXY_PATH, "utf8"));
    expect(proxySource).not.toContain("createRouteMatcher");
  });

  it("the Clerk webhook is a public route guarded only by Clerk's signature (quick 260930-ckm)", () => {
    const webhookRoutePath = join(APP_DIR, "api", "webhooks", "clerk", "route.ts");
    expect(existsSync(webhookRoutePath)).toBe(true);

    const stripped = stripComments(readFileSync(webhookRoutePath, "utf8"));

    // O1: declares an async POST function and imports verifyWebhook from @clerk/nextjs/webhooks.
    expect(stripped).toMatch(/export\s+async\s+function\s+POST\s*\(/);
    expect(stripped).toContain('from "@clerk/nextjs/webhooks"');

    // O2: no other HTTP-method export, and no call to auth(, currentUser(, redirect(, notFound(
    // or .protect( — word-boundary regexes so verifyWebhook( never matches any of these.
    for (const method of ["GET", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]) {
      expect(stripped).not.toMatch(new RegExp(`export\\s+async\\s+function\\s+${method}\\s*\\(`));
    }
    expect(stripped).not.toMatch(/\bauth\s*\(/);
    expect(stripped).not.toMatch(/\bcurrentUser\s*\(/);
    expect(stripped).not.toMatch(/\bredirect\s*\(/);
    expect(stripped).not.toMatch(/\bnotFound\s*\(/);
    expect(stripped).not.toMatch(/\.protect\s*\(/);

    // O3: proxy.ts still runs clerkMiddleware on this route (the "/(api|trpc)(.*)" matcher) and
    // gates nothing (D-01) — already proved above, repeated here as the contract this test leans on.
    const proxySource = stripComments(readFileSync(PROXY_PATH, "utf8"));
    expect(proxySource).toContain("/(api|trpc)(.*)");
    expect(proxySource).not.toContain("createRouteMatcher");
  });

  it("the Stripe webhook is a public route guarded only by Stripe's signature: one async POST and nothing else (Phase 29, plan 29-04)", () => {
    const webhookRoutePath = join(APP_DIR, "api", "webhooks", "stripe", "route.ts");
    expect(existsSync(webhookRoutePath)).toBe(true);

    const stripped = stripComments(readFileSync(webhookRoutePath, "utf8"));

    // S1: declares an async POST function and hands the request to the handler that checks Stripe's signature.
    expect(stripped).toMatch(/export\s+async\s+function\s+POST\s*\(/);
    expect(stripped).toMatch(/\bhandleStripeWebhook\s*\(/);
    expect(stripped).toMatch(/\bverifyStripeMessage\s*\(/);

    // S2: that POST is the file's one export. No other HTTP method, written as a function or as a constant, and no
    // setting exported beside it.
    for (const method of ["GET", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]) {
      expect(stripped).not.toMatch(new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`));
      expect(stripped).not.toMatch(new RegExp(`export\\s+(?:const|let|var)\\s+${method}\\b`));
    }
    expect(stripped.match(/\bexport\b/g) ?? []).toHaveLength(1);

    // S3: the same rules as the Clerk webhook. Stripe's own server is never signed in, so a guard of Clerk's or a
    // redirect here would refuse every real message.
    expect(stripped).not.toMatch(/\bauth\s*\(/);
    expect(stripped).not.toMatch(/\bcurrentUser\s*\(/);
    expect(stripped).not.toMatch(/\bredirect\s*\(/);
    expect(stripped).not.toMatch(/\bnotFound\s*\(/);
    expect(stripped).not.toMatch(/\.protect\s*\(/);

    // S4: proxy.ts still runs clerkMiddleware on this route and gates nothing (D-01), as for the Clerk webhook above.
    const proxySource = stripComments(readFileSync(PROXY_PATH, "utf8"));
    expect(proxySource).toContain("/(api|trpc)(.*)");
    expect(proxySource).not.toContain("createRouteMatcher");
  });

  it("the Pro files' route is open to a request and decides for itself: POST only, no guard of Clerk's, no redirect (Phase 26)", () => {
    const proFilesRoutePath = join(APP_DIR, "api", "pro-files", "route.ts");
    expect(existsSync(proFilesRoutePath)).toBe(true);

    const stripped = stripComments(readFileSync(proFilesRoutePath, "utf8"));

    // P1: one async POST function, handed to the serving code that asks the tier itself.
    expect(stripped).toMatch(/export\s+async\s+function\s+POST\s*\(/);
    expect(stripped).toMatch(/\bserveProFile\s*\(/);

    // P2: no other HTTP method, written as a function or as a constant. A file is made by a POST and by nothing else,
    // so a link, a prefetch or a picture tag can never ask for one.
    for (const method of ["GET", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]) {
      expect(stripped).not.toMatch(new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`));
      expect(stripped).not.toMatch(new RegExp(`export\\s+(?:const|let|var)\\s+${method}\\b`));
    }
    expect(stripped.match(/export\s+(?:async\s+)?function\b/g) ?? []).toHaveLength(1);

    // P3: no route guard and no redirect. A signed-out or free caller is answered 401 or 403 by the route's own code
    // (lib/pro-files/serve.ts), with a line the page can read; a redirect to a sign-in page would save as the "file".
    expect(stripped).not.toMatch(/\bauth\s*\(/);
    expect(stripped).not.toMatch(/\bcurrentUser\s*\(/);
    expect(stripped).not.toMatch(/\bredirect\s*\(/);
    expect(stripped).not.toMatch(/\bnotFound\s*\(/);
    expect(stripped).not.toMatch(/\.protect\s*\(/);

    // P4: proxy.ts still runs clerkMiddleware on this route and gates nothing (D-01), as for the webhook above.
    const proxySource = stripComments(readFileSync(PROXY_PATH, "utf8"));
    expect(proxySource).toContain("/(api|trpc)(.*)");
    expect(proxySource).not.toContain("createRouteMatcher");
  });
});
