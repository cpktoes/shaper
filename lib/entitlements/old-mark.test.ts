import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Nothing reads the old Pro mark any more (Phase 25, success criterion 3; D-09, SRV-02, T-25-01).
 *
 * Before the tiers, an account was Pro because the founder set a mark on it by hand in Clerk's dashboard, and one small
 * file read that mark out of the session. That file is deleted. The mark itself stays in Clerk until go-live (D-09), so
 * it has to turn nothing on: if any code read it again, setting it by hand would be a way to Pro with no payment.
 *
 * This test is the lock on that door. It walks every code file the site serves or a script runs, fresh on every run, so
 * a file added next month is covered the day it appears. Three rules, each a small pure function that answers a plain
 * sentence or null, tried on invented offenders as well as run over the real files (the idiom of
 * `lib/billing/stripe-isolation.test.ts`): a walk that cannot fail proves nothing.
 *
 * 1. No file names the mark's shapes: the deleted reader's function and constant, an import of its file, a read of
 *    `plan` out of anything called metadata, the text `plan: "pro"`, the key `["plan"]`, and Clerk's two spellings of an
 *    account's public metadata. Two files are let off, and only two: `lib/entitlements/hand-mark.ts`, the one place the
 *    mark's shape is written down, and the founder's own `scripts/move-hand-marks.ts`, which copies marked accounts
 *    into the app's account record. That list is never made longer. A reader found here is moved onto
 *    `resolveEntitlements()`, not let off.
 * 2. The session's claims are read for the founder's role and for nothing else. The shapes in rule 1 can be stepped
 *    round with a renamed variable; the claims cannot, because every use of them must be the hand-over to
 *    `isFounderClaims`. The role is a separate mark that stays exactly as it is (D-10).
 * 3. `lib/entitlements/hand-mark.ts` is imported by the move script and the move's rules, and by nothing else.
 *
 * What is NOT banned: the bare word `plan` (the move has a plan of work, and Phase 29's billing will use the word), the
 * text `"pro"` by itself (the Shop stand-in has a viewer called that), and the words premium and Pro. A later phase that
 * needs a key called `plan` inside something called metadata, such as a Stripe object, should call the key something
 * else: that pair of words is the old mark.
 *
 * Test files are not walked: they name the shapes on purpose, as this one does.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** The folders walked: everything that is code. Anything the site serves or a script runs is in one. */
const WALKED_FOLDERS = ["app", "components", "lib", "scripts", "db"];

/** A code file. Every one at the repository root (proxy.ts, next.config.ts, and whatever is added) is walked too. */
const CODE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const TEST_FILE = /\.test\.(?:[cm]?[jt]s|[jt]sx)$/;
const SKIPPED_FOLDERS = new Set(["node_modules", "__fixtures__", "test-results", "playwright-report"]);

/** The reader this phase deleted, and its test. */
const DELETED_READER = "lib/premium.ts";
const DELETED_READER_TEST = "lib/premium.test.ts";

/** The only two files that may say what the old mark looked like. Not a list to add to. */
const MAY_NAME_THE_MARK: readonly string[] = ["lib/entitlements/hand-mark.ts", "scripts/move-hand-marks.ts"];

/** The file the mark's shape lives in, without its extension, and the only two files that may import it. */
const HAND_MARK_MODULE = "lib/entitlements/hand-mark";
const MAY_IMPORT_HAND_MARK: readonly string[] = ["lib/entitlements/move-plan.ts", "scripts/move-hand-marks.ts"];

const WHAT_TO_DO =
  "A mark set by hand in Clerk must turn nothing on: ask resolveEntitlements() in lib/entitlements-server.ts what the account may do.";

/**
 * Where a regular expression literal that starts at `at` ends, or `at` itself when the slash there is a division. A
 * slash starts a regular expression after an operator, an opening bracket or a word such as `return`, and only when its
 * closing slash is on the same line.
 */
function regexEnd(source: string, at: number): number {
  let before = at - 1;
  while (before >= 0 && /\s/.test(source[before])) before--;
  const afterOperator = before < 0 || "(,=:[!&|?{};+-*%~^".includes(source[before]);
  const afterWord = /\b(?:return|typeof|case|void|else)$/.test(source.slice(Math.max(0, before - 9), before + 1));
  if (!afterOperator && !afterWord) return at;
  let inClass = false;
  for (let i = at + 1; i < source.length; i++) {
    const c = source[i];
    if (c === "\n") return at;
    if (c === "\\") i++;
    else if (c === "[") inClass = true;
    else if (c === "]") inClass = false;
    else if (c === "/" && !inClass) {
      let end = i + 1;
      while (end < source.length && /[a-z]/.test(source[end])) end++;
      return end;
    }
  }
  return at;
}

/**
 * The source with every comment blanked out and every line still on its own line number.
 *
 * It reads strings, template literals and regular expressions as it goes, which the shorter helper in the other source
 * tests does not. That matters here: `"**\/*.ts"` in a string looks like the start of a block comment, and a helper that
 * believed it would blank real code up to the end of the next comment, hiding it from this scan. Wherever this reader
 * is unsure it keeps the text, so a doubt can only make the scan fail out loud, never pass in silence. One known limit:
 * two slashes in the words of a JSX element (a web address written into the page) blank the rest of that one line.
 */
function stripComments(source: string): string {
  const remembered = STRIPPED.get(source);
  if (remembered !== undefined) return remembered;
  const n = source.length;
  const plainRun = /[^"'`/{}]+/y;
  /** One entry per `${` still open inside a template literal: how many `{` are open inside it. */
  const holes: number[] = [];
  let inTemplate = false;
  let out = "";
  let i = 0;
  while (i < n) {
    if (inTemplate) {
      const start = i;
      while (i < n) {
        if (source[i] === "\\") i += 2;
        else if (source[i] === "`") {
          i++;
          inTemplate = false;
          break;
        } else if (source[i] === "$" && source[i + 1] === "{") {
          i += 2;
          holes.push(0);
          inTemplate = false;
          break;
        } else i++;
      }
      i = Math.min(i, n);
      out += source.slice(start, i);
      continue;
    }
    const c = source[i];
    const next = source[i + 1];
    if (c === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      const stop = end === -1 ? n : end;
      out += " ".repeat(stop - i);
      i = stop;
    } else if (c === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      out += source.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else if (c === '"' || c === "'") {
      const start = i;
      i++;
      while (i < n && source[i] !== c && source[i] !== "\n") i += source[i] === "\\" ? 2 : 1;
      if (source[i] === c) i++;
      i = Math.min(i, n);
      out += source.slice(start, i);
    } else if (c === "`") {
      out += c;
      i++;
      inTemplate = true;
    } else if (c === "{") {
      if (holes.length > 0) holes[holes.length - 1]++;
      out += c;
      i++;
    } else if (c === "}") {
      if (holes.length > 0) {
        if (holes[holes.length - 1] === 0) {
          holes.pop();
          inTemplate = true;
        } else holes[holes.length - 1]--;
      }
      out += c;
      i++;
    } else if (c === "/") {
      const end = Math.max(regexEnd(source, i), i + 1);
      out += source.slice(i, end);
      i = end;
    } else {
      plainRun.lastIndex = i;
      const run = plainRun.exec(source);
      const text = run ? run[0] : c;
      out += text;
      i += text.length;
    }
  }
  STRIPPED.set(source, out);
  return out;
}

/** Each source is read once however many rules ask: the whole tree is walked by several of them. */
const STRIPPED = new Map<string, string>();

/**
 * Every module a file reaches, as written: `import … from`, `export … from`, a bare `import "…"`, a dynamic
 * `import("…")` and a `require("…")`, in single, double or back-tick quotes. Takes source with its comments stripped.
 */
function importsOf(stripped: string): { specifier: string; index: number }[] {
  return [
    ...stripped.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/(?:^|\n)\s*import\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/\bimport\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
    ...stripped.matchAll(/\brequire\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
  ].map((m) => ({ specifier: m[1], index: m.index + m[0].lastIndexOf(m[1]) }));
}

/** The repository path an import points at, without its extension; null for a package. */
function resolveImport(from: string, specifier: string): string | null {
  const bare = specifier.replace(/\.(?:[cm]?[jt]s|[jt]sx)$/, "");
  if (bare.startsWith("@/")) return bare.slice(2);
  if (bare.startsWith(".")) return posix.normalize(posix.join(posix.dirname(from), bare));
  return null;
}

/** The shapes of the old mark, each with what to say when one is found. */
const MARK_SHAPES: readonly { found: RegExp; what: string }[] = [
  { found: /\bisPremiumClaims\b/, what: "names isPremiumClaims, the deleted reader of the old Pro mark" },
  { found: /\bPREMIUM_PLAN\b/, what: "names PREMIUM_PLAN, the deleted reader's constant" },
  { found: /\bpublicMetadata\b/, what: "names publicMetadata, where Clerk keeps the old Pro mark on an account" },
  { found: /\bpublic_metadata\b/, what: "names public_metadata, where Clerk keeps the old Pro mark on an account" },
  { found: /[mM]etadata\s*(?:\?\s*\.|!\s*\.|\.)\s*plan\b/, what: "reads metadata.plan, the old Pro mark" },
  { found: /[mM]etadata\b[^()\n]*\)\s*(?:\?\s*\.|!\s*\.|\.)\s*plan\b/, what: "reads plan out of a cast metadata, the old Pro mark" },
  { found: /\{[^{}]*\bplan\b[^{}]*\}\s*=\s*[^;\n]*[mM]etadata\b/, what: "takes plan out of metadata, the old Pro mark" },
  { found: /\[\s*["'`]plan["'`]\s*\]/, what: 'reads the key ["plan"], the old Pro mark\'s key' },
  { found: /(?:\bplan|["'`]plan["'`])\s*:\s*["'`]pro["'`]/, what: 'writes plan: "pro", the old Pro mark' },
  {
    found: /\.\s*plan\s*[!=]==?\s*["'`]pro["'`]|["'`]pro["'`]\s*[!=]==?\s*[\w.?!]*\.\s*plan\b/,
    what: 'compares a plan to "pro", the old Pro mark',
  },
];

/** A file's import of the deleted reader, by any path that ends in its name. */
const DELETED_READER_IMPORT = /(?:^|\/)premium(?:\.(?:[cm]?[jt]s|[jt]sx))?$/;

/** The two things the session's claims may be used for: being taken from the session, and being handed to the founder's check. */
const CLAIMS_TAKEN_FROM_THE_SESSION = /\{\s*(?:\w+\s*,\s*)*sessionClaims\s*(?:,\s*\w+\s*)*,?\s*\}\s*=\s*await\s+auth\(\)/g;
const CLAIMS_HANDED_TO_THE_FOUNDER_CHECK = /\bisFounderClaims\(\s*sessionClaims\s*\)/g;

/**
 * Everything in a file that reads, or could read, the old mark: each with its line and what it is, in the order the
 * rules are written above (the mark's shapes by where they stand, then an import of the deleted reader, then the
 * session's claims used for anything but the founder's check). Judges the text alone, whatever the file is.
 */
function markFindings(source: string): { line: number; what: string }[] {
  const stripped = stripComments(source);
  const lineOf = (index: number) => stripped.slice(0, index).split("\n").length;

  const shapes = MARK_SHAPES.flatMap(({ found, what }) => {
    const at = stripped.search(found);
    return at === -1 ? [] : [{ at, what }];
  }).sort((a, b) => a.at - b.at);

  const imports = importsOf(stripped)
    .filter((entry) => DELETED_READER_IMPORT.test(entry.specifier))
    .map((entry) => ({ at: entry.index, what: `imports ${entry.specifier}, the deleted reader of the old Pro mark` }));

  const blank = (text: string) => " ".repeat(text.length);
  const otherUse = stripped
    .replace(CLAIMS_TAKEN_FROM_THE_SESSION, blank)
    .replace(CLAIMS_HANDED_TO_THE_FOUNDER_CHECK, blank)
    .search(/\bsessionClaims\b/);
  const claims =
    otherUse === -1
      ? []
      : [{ at: otherUse, what: "uses the session's claims for something other than the founder's check (isFounderClaims), and the old Pro mark rides in those claims" }];

  return [...shapes, ...imports, ...claims].map(({ at, what }) => ({ line: lineOf(at), what }));
}

/**
 * Rules 1 and 2. Answers a plain sentence naming the file, the line and what was found, or null. The two files that may
 * say what the mark looked like are let off by their exact paths.
 */
function oldMarkViolation(path: string, source: string): string | null {
  if (MAY_NAME_THE_MARK.includes(path)) return null;
  const [first] = markFindings(source);
  return first ? `${path} line ${first.line} ${first.what}. ${WHAT_TO_DO}` : null;
}

/** Rule 3. Answers a plain sentence when a file other than the move's two imports the file the mark's shape lives in, or null. */
function handMarkImporterViolation(path: string, source: string): string | null {
  if (MAY_IMPORT_HAND_MARK.includes(path)) return null;
  const reached = importsOf(stripComments(source)).filter(
    (entry) => resolveImport(path, entry.specifier) === HAND_MARK_MODULE || /(?:^|\/)hand-mark(?:\.(?:[cm]?[jt]s|[jt]sx))?$/.test(entry.specifier),
  );
  if (reached.length === 0) return null;
  return `${path} imports ${reached[0].specifier}: the old Pro mark's shape is read by the founder's move script and its rules alone (${MAY_IMPORT_HAND_MARK.join(", ")}). ${WHAT_TO_DO}`;
}

interface SourceFile {
  /** Path from the repository root, always with forward slashes. */
  path: string;
  /** The source as written, comments and all. */
  source: string;
}

/** Every code file under the walked folders and at the repository root, test files left out, read fresh. */
function walkSource(): SourceFile[] {
  const found: SourceFile[] = [];
  const take = (full: string) => {
    found.push({ path: relative(REPO_ROOT, full).split(sep).join("/"), source: readFileSync(full, "utf8") });
  };
  const wanted = (name: string) => CODE_FILE.test(name) && !TEST_FILE.test(name);
  const visit = (directory: string) => {
    for (const name of readdirSync(directory)) {
      if (SKIPPED_FOLDERS.has(name) || name.startsWith(".")) continue;
      const full = join(directory, name);
      if (statSync(full).isDirectory()) visit(full);
      else if (wanted(name)) take(full);
    }
  };
  for (const folder of WALKED_FOLDERS) {
    const full = join(REPO_ROOT, folder);
    if (existsSync(full)) visit(full);
  }
  for (const name of readdirSync(REPO_ROOT)) {
    const full = join(REPO_ROOT, name);
    if (wanted(name) && statSync(full).isFile()) take(full);
  }
  return found.sort((a, b) => a.path.localeCompare(b.path));
}

// Read and judged once while the file loads, not inside a test, so a busy machine cannot time one test out.
const SOURCE = walkSource();
const sourceOf = (path: string) => SOURCE.find((file) => file.path === path)?.source;
const notNull = (said: string | null): said is string => said !== null;

/** The files whose stripped text is not the length, or the line count, of the file itself. */
const MOVED_BY_STRIPPING = SOURCE.filter((file) => {
  const stripped = stripComments(file.source);
  return stripped.length !== file.source.length || stripped.split("\n").length !== file.source.split("\n").length;
}).map((file) => file.path);
const MARK_OFFENDERS = SOURCE.map((file) => oldMarkViolation(file.path, file.source)).filter(notNull);
const HAND_MARK_IMPORTERS = SOURCE.filter((file) =>
  importsOf(stripComments(file.source)).some((entry) => resolveImport(file.path, entry.specifier) === HAND_MARK_MODULE),
).map((file) => file.path);
const HAND_MARK_OFFENDERS = SOURCE.map((file) => handMarkImporterViolation(file.path, file.source)).filter(notNull);
const CLAIMS_READERS = SOURCE.filter((file) => /\bsessionClaims\b/.test(stripComments(file.source)));

describe("the comment reader this scan trusts", () => {
  it("blanks block, line and JSX comments and keeps every line on its own line number", () => {
    const source = '/**\n * isPremiumClaims lived here.\n */\nconst a = 1; // publicMetadata\nconst b = <p>{/* metadata.plan */}</p>;\n';
    const stripped = stripComments(source);
    expect(stripped.split("\n")).toHaveLength(source.split("\n").length);
    expect(stripped).not.toMatch(/isPremiumClaims|publicMetadata|metadata\.plan/);
    expect(stripped).toContain("const a = 1;");
    expect(stripped).toContain("const b = <p>{");
  });

  it.each([
    ["a file pattern in a string that looks like the start of a block comment", 'const files = ["**/*.ts"];\nconst mark = user.publicMetadata;\n/** A note. */\n'],
    ["a web address in a string", 'const from = "https://example.test/a"; const mark = user.publicMetadata;\n'],
    ["a web address in a template literal", "const from = `https://example.test/${id}`; const mark = user.publicMetadata;\n"],
    ["a block comment's opening inside a template literal", "const said = `/* ${count} files`;\nconst mark = user.publicMetadata;\n/** A note. */\n"],
    ["a regular expression that holds a quote and two slashes", "const found = /[\"']https?:\\/\\//.test(text); const mark = user.publicMetadata;\n"],
  ])("%s hides no code that follows it", (_name, source) => {
    expect(stripComments(source)).toContain("user.publicMetadata");
    expect(oldMarkViolation("app/api/me/route.ts", source)).toContain("names publicMetadata");
  });

  it("over every real file it blanks in place: not one character is added or dropped, so a line number is the file's own", () => {
    expect(SOURCE.length).toBeGreaterThan(100);
    expect(MOVED_BY_STRIPPING).toEqual([]);
  });

  it("a comment after such a string is still blanked", () => {
    const source = 'const files = ["**/*.ts"]; // reads publicMetadata\nconst found = /["\']/.test(text); /* isPremiumClaims */\n';
    expect(stripComments(source)).not.toMatch(/publicMetadata|isPremiumClaims/);
  });
});

describe("the detector, on invented offenders", () => {
  it.each([
    [
      "a claims read of the mark through optional chaining",
      "app/design/actions.ts",
      'const { sessionClaims } = await auth();\nconst pro = sessionClaims?.metadata?.plan === "pro";\n',
      "app/design/actions.ts line 2 reads metadata.plan",
    ],
    [
      "a re-export of the old reader's function",
      "lib/brand-server.ts",
      'export { isPremiumClaims } from "@/lib/premium";\n',
      "lib/brand-server.ts line 1 names isPremiumClaims",
    ],
    [
      "a read of an account's public metadata in a route handler",
      "app/api/me/route.ts",
      "export async function GET() {\n  const user = await (await clerkClient()).users.getUser(id);\n  return Response.json({ pro: user.publicMetadata.plan });\n}\n",
      "app/api/me/route.ts line 3 names publicMetadata",
    ],
    [
      "Clerk's other spelling of it, in the webhook",
      "app/api/webhooks/clerk/route.ts",
      "const marked = event.data.public_metadata;\n",
      "line 1 names public_metadata",
    ],
    [
      "an object literal setting the mark",
      "lib/brand/brand-stand-in.ts",
      'export const PRETEND_CLAIMS = { metadata: { plan: "pro" } };\n',
      'line 1 writes plan: "pro"',
    ],
    ["the same, with the key in quotes", "lib/shop/shop-stand-in.ts", "const claims = { metadata: { 'plan': 'pro' } };\n", 'writes plan: "pro"'],
    ["a bracket read of the mark's key", "lib/community-server.ts", 'const mark = record["plan"];\n', 'reads the key ["plan"]'],
    ["an import of the deleted file by the project's alias", "app/page.tsx", 'import { something } from "@/lib/premium";\n', "app/page.tsx line 1 imports @/lib/premium"],
    ["an import of it by a relative path", "lib/brand/brand-write.ts", 'import { something } from "../premium";\n', "imports ../premium"],
    ["an import of it from beside it, with the extension", "lib/brand-server.ts", 'import { something } from "./premium.ts";\n', "imports ./premium.ts"],
    ["a dynamic import of it", "components/setup/board-rack.tsx", 'const reader = await import("@/lib/premium");\n', "imports @/lib/premium"],
    ["the old reader's constant", "lib/shop/shop-logo.ts", "const pro = mark === PREMIUM_PLAN;\n", "names PREMIUM_PLAN"],
    [
      "the old reader's own body, written out again with another name",
      "lib/pro.ts",
      'export function isPro(claims: unknown) {\n  const metadata = (claims as { metadata?: unknown }).metadata;\n  const mark = "pro";\n  return (metadata as { plan?: unknown }).plan === mark;\n}\n',
      "lib/pro.ts line 4 reads plan out of a cast metadata",
    ],
    ["the mark taken out of metadata by name", "lib/pro.ts", "const { plan } = claims.metadata;\n", "takes plan out of metadata"],
    ["the mark compared after the metadata was renamed", "lib/pro.ts", 'const m = readClaims();\nif (m.plan === "pro") unlock();\n', 'line 2 compares a plan to "pro"'],
    ["the same comparison written the other way round", "lib/pro.ts", 'if ("pro" !== m.plan) lock();\n', 'compares a plan to "pro"'],
    [
      "the session's claims handed to anything but the founder's check",
      "app/actions/brand.ts",
      "const { userId, sessionClaims } = await auth();\nconst pro = looksPro(sessionClaims);\n",
      "app/actions/brand.ts line 2 uses the session's claims for something other than the founder's check",
    ],
    [
      "the session's claims taken under another name",
      "app/actions/brand.ts",
      "const { sessionClaims: c } = await auth();\nconst pro = looksPro(c);\n",
      "line 1 uses the session's claims for something other than the founder's check",
    ],
    ["the session's claims read in the browser", "components/setup/board-rack.tsx", '"use client";\nconst { sessionClaims } = useAuth();\n', "line 2 uses the session's claims"],
    ["the session's claims read without taking them apart", "lib/shop-server.ts", "const session = await auth();\nconst m = session.sessionClaims;\n", "line 2 uses the session's claims"],
  ])("%s is caught with a plain sentence", (_name, path, source, expected) => {
    const said = oldMarkViolation(path, source);
    expect(said).toContain(path);
    expect(said).toContain(expected);
    expect(said).toContain("ask resolveEntitlements() in lib/entitlements-server.ts");
  });

  it.each([
    ["the bare word for a plan of work", "const plan = planMove(accounts, rows);\nfor (const id of plan.removable) drop(id);\nconst said = `plan: ${key}`;\n"],
    ["a subscription's plan and a price's plan", "const price = subscription.plan.id;\nconst item = { plan: lookupKey, tier: 'high' };\nconst w = FIGURE_COLUMNS.plan;\n"],
    ["the Shop stand-in's viewer called pro", 'if (choice === "pro") return { signedIn: true, premium: true };\nconst CHOICES = ["free", "pro", "founder"] as const;\n'],
    ["the words premium and Pro", 'const premium = handoff.kind === "premium";\nreturn { ok: false, reason: "not-premium" };\n'],
    [
      "the session's claims read for the founder's role",
      "const { userId, sessionClaims } = await auth();\nif (!isFounderClaims(sessionClaims)) return { ok: false, reason: \"not-founder\" };\n",
    ],
    ["the claims taken alone and handed over in one line", "const { sessionClaims } = await auth();\nreturn { canHide: Boolean(userId) && isFounderClaims( sessionClaims ) };\n"],
    ["the session's user id alone", "const { userId } = await auth();\nconst tier = await resolveEntitlements();\n"],
    [
      "everything, inside comments",
      '/**\n * The old reader was isPremiumClaims in `lib/premium.ts`; it read metadata.plan === "pro" from sessionClaims.\n */\n// import { isPremiumClaims } from "@/lib/premium";\nconst a = <p>{/* publicMetadata, public_metadata, ["plan"], { plan: "pro" } */}</p>;\n',
    ],
  ])("it does not fire on %s", (_name, source) => {
    expect(oldMarkViolation("app/design/actions.ts", source)).toBeNull();
  });

  it("the two files that may name the mark are let off by their exact paths, and no look-alike path is", () => {
    const mark = 'export const handMarkOf = (publicMetadata: { plan?: unknown }) => publicMetadata.plan === "pro";\n';
    for (const path of MAY_NAME_THE_MARK) expect(oldMarkViolation(path, mark)).toBeNull();
    for (const path of [
      "lib/entitlements/hand-mark-reader.ts",
      "lib/entitlements/hand-mark.tsx",
      "app/lib/entitlements/hand-mark.ts",
      "lib/hand-mark.ts",
      "scripts/move-hand-marks-again.ts",
      "scripts/old/move-hand-marks.ts",
    ]) {
      expect(oldMarkViolation(path, mark), path).toContain(`${path} line 1 names publicMetadata`);
    }
  });

  it("the list of files let off is exactly two long", () => {
    expect(MAY_NAME_THE_MARK).toEqual(["lib/entitlements/hand-mark.ts", "scripts/move-hand-marks.ts"]);
  });
});

describe("no file reads the old Pro mark (success criterion 3)", () => {
  it("the walk reads the whole of the code: more than a hundred files, and the ones a check lives in", () => {
    expect(SOURCE.length).toBeGreaterThan(100);
    const paths = SOURCE.map((file) => file.path);
    for (const mustSee of [
      "proxy.ts",
      "next.config.ts",
      "app/layout.tsx",
      "app/design/actions.ts",
      "app/actions/account.ts",
      "app/actions/brand.ts",
      "app/api/webhooks/clerk/route.ts",
      "components/entitlements-provider.tsx",
      "lib/entitlements-server.ts",
      "lib/brand-server.ts",
      "lib/community-server.ts",
      "lib/shop-logo-server.ts",
      "lib/founder.ts",
      "lib/entitlements/hand-mark.ts",
      "scripts/move-hand-marks.ts",
    ]) {
      expect(paths, mustSee).toContain(mustSee);
    }
    expect(paths.filter((path) => TEST_FILE.test(path))).toEqual([]);
  });

  it("no file in app/, components/, lib/, scripts/ or at the root names the mark, but the two that are let off", () => {
    expect(MARK_OFFENDERS).toEqual([]);
  });

  it("the file the mark's shape lives in really does hold it: the detector sees the mark, and only the path lets it off", () => {
    const handMark = sourceOf("lib/entitlements/hand-mark.ts");
    expect(handMark).toBeDefined();
    expect(markFindings(handMark!).map((found) => found.what)).toContain("names publicMetadata, where Clerk keeps the old Pro mark on an account");
    expect(oldMarkViolation("lib/entitlements/hand-mark.ts", handMark!)).toBeNull();
    expect(oldMarkViolation("lib/shop/shop-logo.ts", handMark!)).toContain("lib/shop/shop-logo.ts line");
  });

  it("the old reader and its test are gone", () => {
    expect(existsSync(join(REPO_ROOT, DELETED_READER)), `${DELETED_READER} is back`).toBe(false);
    expect(existsSync(join(REPO_ROOT, DELETED_READER_TEST)), `${DELETED_READER_TEST} is back`).toBe(false);
    expect(SOURCE.map((file) => file.path)).not.toContain(DELETED_READER);
  });
});

describe("the session's claims are read for the founder's role alone (D-10)", () => {
  it("the founder's check still reads them, in the files it always did, and each passes the rule", () => {
    const readers = CLAIMS_READERS;
    expect(readers.map((file) => file.path)).toEqual(expect.arrayContaining(["app/actions/shop.ts", "app/page.tsx", "lib/shop-server.ts"]));
    for (const file of readers) {
      expect(stripComments(file.source), file.path).toMatch(/\bisFounderClaims\(\s*sessionClaims\s*\)/);
      expect(oldMarkViolation(file.path, file.source), file.path).toBeNull();
    }
  });

  it("the founder's own reader is not mistaken for the old one", () => {
    const founder = sourceOf("lib/founder.ts");
    expect(founder).toBeDefined();
    expect(stripComments(founder!)).toMatch(/export function isFounderClaims\(claims: unknown\): boolean/);
    expect(markFindings(founder!)).toEqual([]);
  });
});

describe("the mark's shape is read by the founder's move alone (SRV-02)", () => {
  it("lib/entitlements/hand-mark.ts is imported by the move script and the move's rules, and by no other file", () => {
    expect(HAND_MARK_IMPORTERS).toEqual(["lib/entitlements/move-plan.ts", "scripts/move-hand-marks.ts"]);
    expect(HAND_MARK_IMPORTERS).toEqual([...MAY_IMPORT_HAND_MARK]);
  });

  it("no file in the walk breaks the rule", () => {
    expect(HAND_MARK_OFFENDERS).toEqual([]);
  });

  it.each([
    ["a Server Action, by the project's alias", "app/actions/brand.ts", 'import { handMarkOf } from "@/lib/entitlements/hand-mark";'],
    ["a page, by a relative path", "app/page.tsx", 'import { handMarkOf } from "../lib/entitlements/hand-mark";'],
    ["a component, by a relative path", "components/setup/board-rack.tsx", 'import { handMarkOf } from "../../lib/entitlements/hand-mark";'],
    ["the server's reader, from the folder above", "lib/entitlements-server.ts", 'import { handMarkOf } from "./entitlements/hand-mark";'],
    ["the reader beside it", "lib/entitlements/reader.ts", 'import { handMarkOf } from "./hand-mark";'],
    ["the reader beside it, for a type alone", "lib/entitlements/reader.ts", 'import type { ClerkAccount } from "./hand-mark";'],
    ["a library file, by a dynamic import", "lib/brand-server.ts", 'const m = await import("@/lib/entitlements/hand-mark");'],
    ["a file that hands it on", "lib/entitlements/tier-table.ts", 'export * from "./hand-mark.ts";'],
    ["another script", "scripts/seed-blanks.ts", 'import { accountFromClerk } from "../lib/entitlements/hand-mark";'],
    ["the request proxy", "proxy.ts", 'import { handMarkOf } from "./lib/entitlements/hand-mark";'],
  ])("an invented offender, %s, is caught with a plain sentence", (_name, path, line) => {
    const said = handMarkImporterViolation(path, `${line}\nexport const x = 1;\n`);
    expect(said).toContain(`${path} imports`);
    expect(said).toContain("the founder's move script and its rules alone");
  });

  it("the move script and the move's rules may import it, and a comment that names it is no import", () => {
    const line = 'import { accountFromClerk } from "../lib/entitlements/hand-mark";\n';
    expect(handMarkImporterViolation("scripts/move-hand-marks.ts", line)).toBeNull();
    expect(handMarkImporterViolation("lib/entitlements/move-plan.ts", 'import type { ClerkAccount } from "./hand-mark";\n')).toBeNull();
    expect(handMarkImporterViolation("lib/founder.ts", '// import { handMarkOf } from "./entitlements/hand-mark";\nexport const x = 1;\n')).toBeNull();
  });
});
