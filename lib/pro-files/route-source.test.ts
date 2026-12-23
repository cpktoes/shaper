import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PRO_FILE_BUILD_LIMIT_MS, PRO_FILE_DOWNLOAD_MAX_MS, PRO_FILE_FIELDS, PRO_FILE_TIMEOUT_MS } from "./protocol";

/**
 * The Pro files' route takes its tier from one place and reads four fields (Phase 26, SRV-01; T-26-01, T-26-02). A
 * source test in the house idiom (`lib/entitlements/stand-in-source.test.ts`): read the real files, strip comments,
 * check a structural property.
 *
 * What the behaviour tests cannot say is what the code does NOT do. `serve.test.ts` proves that a request with a logo
 * or a tier written into it gets the same answer; this file proves there is no line that could read one. Four things:
 *
 * 1. The route asks `resolveEntitlements` of `@/lib/entitlements-server`, the one way to ask what an account may do,
 *    and neither it nor anything under `lib/pro-files/` works a tier out another way: no call of the pure reader's
 *    function, no read of a session's claims, no read of a setting the browser can see.
 * 2. `lib/pro-files/request.ts` reads the request's form through the four names of `PRO_FILE_FIELDS` and through no
 *    other name.
 * 3. `lib/pro-files/serve.ts` builds the file only after the cap has been checked, and counts it only after it is
 *    built: a refusal costs nothing, and a failure uses no slot of the 25.
 * 4. The go-live switch's setting is read by name in two files in the whole repository: the server's tier file and the
 *    pure reader that names it. A third reader would be a second opinion about whether the tiers are live.
 *
 * They are text checks: a determined rewrite could slip past one. They are here so that an ordinary edit (a field
 * added to the form, a shortcut to a tier) fails a test and is looked at by a person.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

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

/** Every `.ts`/`.tsx` source file under these folders, tests and fixtures left out, as repository-relative paths. */
function sourceFiles(...folders: string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name) && !name.startsWith(".")) walk(path);
      } else if (/\.(?:[cm]?[jt]s|[jt]sx)$/.test(name) && !/\.test\.[cm]?[jt]sx?$/.test(name) && !name.endsWith(".d.ts")) {
        out.push(relative(REPO_ROOT, path).split(sep).join("/"));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

/** The code files that sit at the repository's root (the proxy, the configs). */
function rootFiles(): string[] {
  return readdirSync(REPO_ROOT)
    .filter((name) => /\.(?:[cm]?[jt]s|[jt]sx)$/.test(name) && !name.endsWith(".d.ts") && statSync(join(REPO_ROOT, name)).isFile())
    .sort();
}

const ROUTE = "app/api/pro-files/route.ts";
const PRO_FILES_CODE = sourceFiles("lib/pro-files");
const ROUTE_AND_ITS_CODE = [ROUTE, ...PRO_FILES_CODE];

describe("the Pro files' route has one source of a tier", () => {
  it("the files this test reads are the ones that exist", () => {
    expect(existsSync(join(REPO_ROOT, ROUTE))).toBe(true);
    expect(PRO_FILES_CODE).toEqual(
      expect.arrayContaining([
        "lib/pro-files/cap-store.ts",
        "lib/pro-files/cap.ts",
        "lib/pro-files/headers.ts",
        "lib/pro-files/long-sheet.ts",
        "lib/pro-files/protocol.ts",
        "lib/pro-files/request.ts",
        "lib/pro-files/serve.ts",
        "lib/pro-files/visitor-cap.ts",
      ]),
    );
    expect(PRO_FILES_CODE.filter((path) => /\.test\./.test(path))).toEqual([]);
  });

  it("the route imports resolveEntitlements from the server's tier file and hands it to the serving code", () => {
    const route = code(ROUTE);
    expect(route).toMatch(/import\s*\{[^}]*\bresolveEntitlements\b[^}]*\}\s*from\s*"@\/lib\/entitlements-server"/);
    // Handed over as it is: by its own name, or as a field of that name. Never wrapped in something that could change the answer.
    expect(route).toMatch(/\bserveProFile\s*\(\s*request\s*,\s*\{[\s\S]*?(?:^|[\s,{])resolveEntitlements\s*[,}]/m);
    expect(route).not.toMatch(/resolveEntitlements\s*:/);
    // It is the only thing the route takes from a file about tiers.
    const tierImports = [...route.matchAll(/from\s*"(@\/lib\/entitlements[^"]*)"/g)].map((match) => match[1]);
    expect(tierImports).toEqual(["@/lib/entitlements-server"]);
  });

  it.each(ROUTE_AND_ITS_CODE)("%s works out no tier of its own", (path) => {
    const text = code(path);
    // The pure reader's function: only the server's tier file may hand it an account's record.
    expect(text).not.toMatch(/\bentitlementsFor\b/);
    // A session's claims, or Clerk asked directly: who is signed in comes with the reader's answer.
    expect(text).not.toMatch(/\bsessionClaims\b/);
    expect(text).not.toMatch(/\bpublicMetadata\b|\bprivateMetadata\b|\bunsafeMetadata\b/);
    expect(text).not.toMatch(/\b(?:auth|currentUser|clerkClient)\s*\(/);
    expect(text).not.toMatch(/from\s*"@clerk\//);
    // A setting whose name starts with the prefix Next gives the browser: nothing the browser can see decides here.
    expect(text).not.toMatch(/NEXT_PUBLIC_/);
    // The go-live switch itself: the reader's business, never the route's.
    expect(text).not.toMatch(/SHAPER_TIERS_LIVE|TIERS_LIVE_ENV/);
  });

  it("under lib/pro-files/, only the serving file reads what a tier includes, and it imports no reader at all", () => {
    const readers = PRO_FILES_CODE.filter((path) => /\.\s*entitlements\b|\bentitlements\s*\??\.\s*has\s*\(/.test(code(path)));
    expect(readers).toEqual(["lib/pro-files/serve.ts"]);
    // The serving file is handed the reader by the route (so its tests can hand it a written answer): it imports
    // neither the server's tier file nor the pure reader, only the features' names as a type.
    const serve = code("lib/pro-files/serve.ts");
    expect(serve).not.toMatch(/from\s*"@\/lib\/entitlements-server"/);
    expect(serve).not.toMatch(/from\s*"@\/lib\/entitlements\/reader"/);
    const tierImports = [...serve.matchAll(/import\s+(type\s+)?\{[^}]*\}\s*from\s*"(@\/lib\/entitlements[^"]*)"/g)].map((match) => `${match[1] ? "type " : ""}${match[2]}`);
    expect(tierImports).toEqual(["type @/lib/entitlements/tier-table"]);
  });
});

describe("the request is read through four names and no other", () => {
  const request = code("lib/pro-files/request.ts");

  it("the four names are kind, system, token and payload", () => {
    expect(PRO_FILE_FIELDS).toEqual({ kind: "kind", system: "system", token: "token", payload: "payload" });
  });

  it("every read of the form goes through PRO_FILE_FIELDS, each of the four exactly once", () => {
    // The form is the one URLSearchParams the body is read into.
    const made = [...request.matchAll(/\b(?:const|let)\s+(\w+)\s*=\s*new URLSearchParams\s*\(/g)].map((match) => match[1]);
    expect(made).toEqual(["form"]);
    const reads = [...request.matchAll(/\bform\s*\.\s*(\w+)\s*\(([^)]*)\)/g)].map((match) => ({ method: match[1], argument: match[2].trim() }));
    expect(reads.map((r) => r.method)).toEqual(["get", "get", "get", "get"]);
    expect(reads.map((r) => r.argument).sort()).toEqual(
      ["PRO_FILE_FIELDS.kind", "PRO_FILE_FIELDS.payload", "PRO_FILE_FIELDS.system", "PRO_FILE_FIELDS.token"].sort(),
    );
    // The form is never handed on whole, walked, or spread: nothing can read a fifth field from it.
    expect(request).not.toMatch(/\bform\s*\.\s*(?:getAll|entries|keys|values|forEach|has|toString)\b/);
    expect(request).not.toMatch(/\.\.\.\s*form\b|Object\.fromEntries\s*\(\s*form\b|\bfor\s*\([^)]*\bof\s+form\b/);
    // Five mentions in all: where it is made, and the four reads. (The content type's own text has the word between hyphens.)
    expect(request.match(/(?<![\w-])form(?![\w-])/g) ?? []).toHaveLength(5);
  });

  it("no field of the form is read by a quoted name, and the body is read no other way", () => {
    // Every quoted name handed to a .get( in the file is a header's, read off the request's own headers.
    const quoted = [...request.matchAll(/(\w+(?:\s*\.\s*\w+)*)\s*\.\s*get\s*\(\s*(["'`])([^"'`]*)\2/g)].map((match) => ({ from: match[1].replace(/\s/g, ""), name: match[3] }));
    expect(quoted.length).toBeGreaterThanOrEqual(3);
    for (const { from, name } of quoted) {
      expect(from, name).toBe("request.headers");
      expect(["sec-fetch-site", "origin", "content-length", "content-type"]).toContain(name);
    }
    expect(request).not.toMatch(/\.\s*formData\s*\(|\.\s*json\s*\(\s*\)|\.\s*searchParams\b/);
  });

  it("the serving code and the route read no field of the request themselves", () => {
    for (const path of [ROUTE, "lib/pro-files/serve.ts"]) {
      const text = code(path);
      expect(text, path).not.toMatch(/\.\s*formData\s*\(|\.\s*json\s*\(\s*\)|\.\s*text\s*\(\s*\)|\.\s*arrayBuffer\s*\(\s*\)|\.\s*searchParams\b|new URLSearchParams\b/);
      expect(text, path).not.toMatch(/\.\s*body\b/);
    }
    // What the serving code takes from the request, beyond handing it to the reader of the four fields: which
    // connection it came on (for the signed-out count) and whether it came over https (for the cookie).
    const serve = code("lib/pro-files/serve.ts");
    const headerReads = [...serve.matchAll(/\.\s*get\s*\(\s*(["'`])([^"'`]*)\1/g)].map((match) => match[2]);
    expect(headerReads).toEqual(["x-forwarded-proto"]);
  });
});

describe("a file is built after the cap says yes, and counted after it is built", () => {
  const serve = code("lib/pro-files/serve.ts");
  const at = (pattern: RegExp) => serve.search(pattern);

  it("for a signed-in shaper: the cap's check, then the builder, then the count", () => {
    const check = at(/\bcheckProFileCap\s*\(/);
    const build = at(/\bawait\s+build\s*\(/);
    const count = at(/\brecordProFile\s*\(/);
    expect(check).toBeGreaterThan(-1);
    expect(build).toBeGreaterThan(check);
    expect(count).toBeGreaterThan(build);
  });

  it("for a signed-out caller: the peek, then the builder, then the count", () => {
    const peek = at(/\bvisitorCap\s*\.\s*peek\s*\(/);
    const build = at(/\bawait\s+build\s*\(/);
    const count = at(/\bvisitorCap\s*\.\s*record\s*\(/);
    expect(peek).toBeGreaterThan(-1);
    expect(build).toBeGreaterThan(peek);
    expect(count).toBeGreaterThan(build);
  });

  it("the builder is called once, and each count is written once", () => {
    expect(serve.match(/\bbuild\s*\(/g) ?? []).toHaveLength(1);
    expect(serve.match(/\brecordProFile\s*\(/g) ?? []).toHaveLength(1);
    expect(serve.match(/\bvisitorCap\s*\.\s*record\s*\(/g) ?? []).toHaveLength(1);
    expect(serve.match(/\bcheckProFileCap\s*\(/g) ?? []).toHaveLength(1);
  });

  it("the tier is asked before the cap is read, and the stop on an unreadable tier comes before both", () => {
    const asked = at(/\bdeps\s*\.\s*resolveEntitlements\s*\(/);
    const stop = at(/\bif\s*\(\s*tier\s*\.\s*unreadable\s*\)\s*return\b/);
    const includes = at(/\btier\s*\.\s*entitlements\s*\.\s*has\s*\(/);
    const check = at(/\bcheckProFileCap\s*\(/);
    expect(asked).toBeGreaterThan(-1);
    expect(stop).toBeGreaterThan(asked);
    expect(includes).toBeGreaterThan(stop);
    expect(check).toBeGreaterThan(includes);
  });
});

describe("the times the page and the route keep agree (code review IN-06)", () => {
  const route = code(ROUTE);
  const delivery = code("components/pro-files/pro-file-delivery.ts");

  it("the route writes its longest answer out as a plain number of seconds, and the shared number is that many milliseconds", () => {
    const written = /export const maxDuration\s*=\s*(\d+)\s*;/.exec(route);
    expect(written).not.toBeNull();
    expect(Number(written![1]) * 1000).toBe(PRO_FILE_DOWNLOAD_MAX_MS);
    expect(PRO_FILE_DOWNLOAD_MAX_MS).toBe(120_000);
  });

  it("the page keeps the hidden frame a file is saved through for as long as the route allows a download", () => {
    // The frame's stay is the shared number itself, and the one timer that removes the frame after an answer uses it.
    expect(delivery).toMatch(/export const PRO_FILE_FRAME_LINGER_MS\s*=\s*PRO_FILE_DOWNLOAD_MAX_MS\s*;/);
    expect(delivery).toMatch(/setTimeout\(\s*\(\)\s*=>\s*frame\.remove\(\)\s*,\s*PRO_FILE_FRAME_LINGER_MS\s*\)/);
    // No other timer takes the frame away sooner: every other removal is at once (the wait ended with no file, or was cancelled).
    expect(delivery.match(/setTimeout\(\s*\(\)\s*=>\s*frame\.remove\(\)/g) ?? []).toHaveLength(1);
    // Three timers in the file, and only that one removes a frame: the fetch's own wait, the frame's stay, the last look for a cookie.
    expect(delivery.match(/\bsetTimeout\(/g) ?? []).toHaveLength(3);
  });

  it("a build's limit is inside the page's wait, and the page's wait is inside the route's longest answer", () => {
    expect(PRO_FILE_BUILD_LIMIT_MS).toBeLessThan(PRO_FILE_TIMEOUT_MS);
    expect(PRO_FILE_TIMEOUT_MS).toBeLessThan(PRO_FILE_DOWNLOAD_MAX_MS);
  });
});

describe("the go-live switch is read in one place", () => {
  /** Any naming of the switch's setting in code: the setting's own name, or the constant that holds it. */
  const NAMES_THE_SWITCH = /SHAPER_TIERS_LIVE|\bTIERS_LIVE_ENV\b/;

  it("in the app's own code, only the server's tier file and the pure reader name the setting", () => {
    const walked = sourceFiles("app", "components", "lib", "scripts", "db");
    expect(walked.length).toBeGreaterThan(300);
    const naming = walked.filter((path) => NAMES_THE_SWITCH.test(code(path)));
    expect(naming).toEqual(["lib/entitlements-server.ts", "lib/entitlements/reader.ts"]);
  });

  it("the server's tier file is the one that reads it from the server's settings; the pure reader only holds its name", () => {
    expect(code("lib/entitlements-server.ts")).toMatch(/process\s*\.\s*env\s*\.\s*SHAPER_TIERS_LIVE\b/);
    const reader = code("lib/entitlements/reader.ts");
    expect(reader).toMatch(/export const TIERS_LIVE_ENV\s*=\s*"SHAPER_TIERS_LIVE"/);
    expect(reader).not.toMatch(/process\s*\.\s*env\b/);
  });

  it("at the repository's root, the proxy and the app's config never name it; the two browser-suite configs pin it off and read nothing", () => {
    const naming = rootFiles().filter((name) => NAMES_THE_SWITCH.test(code(name)));
    expect(naming).toEqual(["playwright.config.ts", "playwright.prod.config.ts"]);
    for (const name of naming) {
      const text = code(name);
      // Written as a value handed to the server it starts: never read from this machine's settings.
      expect(text, name).toMatch(/SHAPER_TIERS_LIVE\s*:\s*"0"/);
      expect(text, name).not.toMatch(/process\s*\.\s*env\s*(?:\.\s*SHAPER_TIERS_LIVE\b|\[\s*["'`]SHAPER_TIERS_LIVE)/);
      expect(text.match(/SHAPER_TIERS_LIVE/g) ?? [], name).toHaveLength(1);
    }
  });
});
