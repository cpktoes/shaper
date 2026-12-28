import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The server never takes the browser's word for a tier, and a write never guesses when the tier cannot be read
 * (Phase 25, SRV-02; T-25-08, T-25-04). Two rules that lived in reviewers' heads, held here by reading the code.
 *
 * A Server Action's parameters are whatever the caller sends: a crafted request can put anything in them. So:
 *
 * 1. No Server Action has a parameter named for what an account may do: premium, tier, plan, features, proFiles or
 *    entitlements, alone or as one word of a longer name (isPremium, tierId), as a parameter, as a name taken out of
 *    one, or as a field of a type written in the parameter list. What an account may do is asked on the server, of
 *    `resolveEntitlements()`. (When Phase 29 lets a shaper choose what to BUY, that choice is not what they HAVE: name
 *    it for the price it picks, and this rule stays as it is.)
 * 2. Every Server Action that asks the reader and then writes to the database stops when the answer is "could not
 *    read", before its first write. The way to stop is to ask `requireEntitlements()`, which throws on an unreadable
 *    record, so a free answer can never be guessed by a caller that forgot to look (review WR-04); the older shape,
 *    `if (tier.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE);` after `resolveEntitlements()`, is a stop too. A
 *    record that could not be read is not a free account. Guessing free would publish a Pro shaper's private board.
 * 3. The server's tier file is imported by no browser file, and the one pure reader behind it is called from nowhere
 *    else, so there is one way to ask.
 * 4. A route handler is held to the same two rules (Phase 26, SRV-01; the part of review note WR-04 that Rule 2 left
 *    open, since Rule 2 reads Server Action files only). In every `route.ts` under `app/api/` and in the Pro files' own
 *    code (`lib/pro-files/`, its shared `protocol.ts` apart), a function that reads what a tier includes has first
 *    stopped on the unreadable answer: a route that handed a file out on a tier it could not read would be guessing,
 *    just as a write would. And none of those files takes what an account may do from the request's own form, header
 *    or search text, which are whatever the caller sends, exactly as a Server Action's parameters are.
 *
 * Each rule is a small pure function that answers a plain sentence or null, tried on invented offenders and then run
 * over the real files (the idiom of `lib/db/ownership.test.ts` and `lib/billing/stripe-isolation.test.ts`). The files
 * are found by walking the code fresh on every run, so an action added next month is covered the day it appears, and a
 * function this scan cannot read fails the scan instead of slipping past it.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

const WALKED_FOLDERS = ["app", "components", "lib", "scripts", "db"];
const CODE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const TEST_FILE = /\.test\.(?:[cm]?[jt]s|[jt]sx)$/;
const SKIPPED_FOLDERS = new Set(["node_modules", "__fixtures__", "test-results", "playwright-report"]);

const SERVER_READER = "lib/entitlements-server.ts";
const PURE_READER_FOLDER = "lib/entitlements/";

/** The words a parameter may not be named for: what an account has, as the browser might claim it. */
const TIER_WORDS = new Set(["premium", "tier", "tiers", "plan", "plans", "feature", "features", "entitlement", "entitlements", "pro"]);

const blank = (text: string) => text.replace(/[^\n]/g, " ");

/** Where a regular expression literal that starts at `at` ends, or `at` itself when the slash there is a division. */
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
 * The source with every comment blanked out, in place, so every character keeps its position. With `blankStrings` the
 * insides of strings, template literals and regular expressions are blanked too (their quotes and `${ }` stay), which
 * leaves only code: a brace or a word inside a string can then never be mistaken for one in the code. The same reader
 * as `lib/entitlements/old-mark.test.ts` (the house copies these helpers and does not share them between test files).
 */
function strip(source: string, blankStrings: boolean): string {
  const remembered = (blankStrings ? CODE_ONLY : COMMENTS_STRIPPED).get(source);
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
      let closedBy = "";
      while (i < n) {
        if (source[i] === "\\") i += 2;
        else if (source[i] === "`") {
          i++;
          inTemplate = false;
          closedBy = "`";
          break;
        } else if (source[i] === "$" && source[i + 1] === "{") {
          i += 2;
          holes.push(0);
          inTemplate = false;
          closedBy = "${";
          break;
        } else i++;
      }
      i = Math.min(i, n);
      const text = source.slice(start, i);
      out += blankStrings ? blank(text.slice(0, text.length - closedBy.length)) + closedBy : text;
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
      out += blank(source.slice(i, stop));
      i = stop;
    } else if (c === '"' || c === "'") {
      const start = i;
      i++;
      while (i < n && source[i] !== c && source[i] !== "\n") i += source[i] === "\\" ? 2 : 1;
      const closed = source[i] === c;
      if (closed) i++;
      i = Math.min(i, n);
      const text = source.slice(start, i);
      out += blankStrings ? c + blank(text.slice(1, closed ? -1 : undefined)) + (closed ? c : "") : text;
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
      const end = regexEnd(source, i);
      if (end > i) {
        const text = source.slice(i, end);
        const lastSlash = text.lastIndexOf("/");
        out += blankStrings ? "/" + blank(text.slice(1, lastSlash)) + text.slice(lastSlash) : text;
        i = end;
      } else {
        out += c;
        i++;
      }
    } else {
      plainRun.lastIndex = i;
      const run = plainRun.exec(source);
      const text = run ? run[0] : c;
      out += text;
      i += text.length;
    }
  }
  (blankStrings ? CODE_ONLY : COMMENTS_STRIPPED).set(source, out);
  return out;
}

/** Each source is read once however many rules ask: the whole tree is walked by several of them. */
const COMMENTS_STRIPPED = new Map<string, string>();
const CODE_ONLY = new Map<string, string>();

/** Comments blanked, strings kept: for what a file imports and for its directives. */
const stripComments = (source: string) => strip(source, false);
/** Comments and the insides of strings blanked: code alone, for reading functions. */
const codeOnly = (source: string) => strip(source, true);

/** True when a file's first statement is this directive (`"use client"` runs in the browser, `"use server"` is Server Actions). */
function startsWithDirective(source: string, directive: "use client" | "use server"): boolean {
  return new RegExp(`^\\s*["']${directive}["']`).test(stripComments(source));
}

/** Every module a file reaches, as written, in single, double or back-tick quotes. */
function importsOf(source: string): string[] {
  const stripped = stripComments(source);
  return [
    ...stripped.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/(?:^|\n)\s*import\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/\bimport\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
    ...stripped.matchAll(/\brequire\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
  ].map((m) => m[1]);
}

/**
 * The position of the bracket that closes the one at `open`, or -1. Round, square and curly brackets are always
 * matched; angle brackets only when `open` is one (a type's `<…>`), and an arrow's `>` is never a closing one.
 */
function closing(code: string, open: number): number {
  const closers: Record<string, string> = { "(": ")", "{": "}", "[": "]", "<": ">" };
  const angle = code[open] === "<";
  const stack: string[] = [];
  for (let i = open; i < code.length; i++) {
    const c = code[i];
    if (c === "(" || c === "{" || c === "[" || (angle && c === "<")) stack.push(closers[c]);
    else if (c === ")" || c === "}" || c === "]" || (angle && c === ">" && code[i - 1] !== "=")) {
      if (stack.pop() !== c) return -1;
      if (stack.length === 0) return i;
    }
  }
  return -1;
}

/**
 * Where a function's body opens, given the position just after its parameter list: past a return type if there is one
 * (`: Promise<{ saved: boolean }>`, `: { ok: true } | null`), so a `{` inside the type is not taken for the body. -1
 * when no body follows.
 */
function bodyOpening(code: string, afterParams: number): number {
  let i = afterParams;
  const skipSpace = () => {
    while (i < code.length && /\s/.test(code[i])) i++;
  };
  skipSpace();
  if (code[i] !== ":") return code[i] === "{" ? i : -1;
  i++;
  for (;;) {
    skipSpace();
    if (code[i] === "|" || code[i] === "&") {
      i++;
      continue;
    }
    // One piece of the type: a bracketed group, a quoted literal, or a name.
    if (code[i] === "{" || code[i] === "(" || code[i] === "[") {
      const end = closing(code, i);
      if (end === -1) return -1;
      i = end + 1;
    } else if (code[i] === '"' || code[i] === "'" || code[i] === "`") {
      const end = code.indexOf(code[i], i + 1);
      if (end === -1) return -1;
      i = end + 1;
    } else {
      const start = i;
      while (i < code.length && /[\w$.]/.test(code[i])) i++;
      if (i === start) return -1;
    }
    // What may trail it: `<…>` and `[]`.
    for (;;) {
      skipSpace();
      if (code[i] !== "<" && code[i] !== "[") break;
      const end = closing(code, i);
      if (end === -1) return -1;
      i = end + 1;
    }
    if (code[i] === "|" || code[i] === "&") continue;
    if (code[i] === "=" && code[i + 1] === ">") {
      i += 2;
      continue;
    }
    return code[i] === "{" ? i : -1;
  }
}

interface ReadFunction {
  name: string;
  exported: boolean;
  /** The text between the parameter list's brackets, comments and string contents blanked. */
  params: string;
  /** The text between the body's braces, comments and string contents blanked. */
  body: string;
}

/**
 * Every function declared in a file, exported or not, with its parameter list and its whole body. Throws when it finds
 * a declaration it cannot read to the end: a function this scan skipped would be a function nobody checked.
 */
function functionsIn(path: string, source: string): ReadFunction[] {
  const code = codeOnly(source);
  const found: ReadFunction[] = [];
  const declaration = /(?:^|[\s;{}])(export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*(?=[<(])/g;
  let match: RegExpExecArray | null;
  while ((match = declaration.exec(code))) {
    const name = match[2];
    let open = match.index + match[0].length;
    if (code[open] === "<") {
      const typeParamsEnd = closing(code, open);
      open = typeParamsEnd === -1 ? -1 : code.indexOf("(", typeParamsEnd);
    }
    const close = open === -1 ? -1 : closing(code, open);
    const bodyOpen = close === -1 ? -1 : bodyOpening(code, close + 1);
    const bodyClose = bodyOpen === -1 ? -1 : closing(code, bodyOpen);
    if (bodyClose === -1) throw new Error(`${path}: this scan could not read the function ${name} to its end, so it cannot vouch for it`);
    found.push({ name, exported: match[1] !== undefined, params: code.slice(open + 1, close), body: code.slice(bodyOpen + 1, bodyClose) });
  }
  return found;
}

/** A parameter list cut at its top-level commas. */
function topLevelPieces(params: string): string[] {
  const pieces: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < params.length; i++) {
    const c = params[i];
    if (c === "(" || c === "{" || c === "[" || c === "<") depth++;
    else if (c === ")" || c === "}" || c === "]" || (c === ">" && params[i - 1] !== "=")) depth--;
    else if (c === "," && depth === 0) {
      pieces.push(params.slice(start, i));
      start = i + 1;
    }
  }
  pieces.push(params.slice(start));
  return pieces.map((piece) => piece.trim()).filter((piece) => piece !== "");
}

/**
 * Every name a caller can fill in through a parameter list: each parameter's own name, every name taken out of a
 * parameter written as `{ a, b }` or `[a, b]`, and every field of a type written out in the list.
 */
function namesACallerFills(params: string): string[] {
  const names: string[] = [];
  for (const piece of topLevelPieces(params)) {
    const text = piece.replace(/^\.\.\.\s*/, "");
    if (text.startsWith("{") || text.startsWith("[")) {
      const end = closing(text, 0);
      const pattern = end === -1 ? text : text.slice(0, end + 1);
      names.push(...[...pattern.matchAll(/[A-Za-z_$][\w$]*/g)].map((m) => m[0]));
    } else {
      const own = text.match(/^[A-Za-z_$][\w$]*/);
      if (own) names.push(own[0]);
    }
    names.push(...[...text.matchAll(/([A-Za-z_$][\w$]*)\s*\??\s*:/g)].map((m) => m[1]));
  }
  return [...new Set(names)];
}

/** A name's words, lower case: `isPremium` is is + premium, `proFiles` is pro + files, `tier_id` is tier + id. */
function wordsOf(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[\s_$]+/)
    .filter((word) => word !== "")
    .map((word) => word.toLowerCase());
}

/** Rule 1. Answers a plain sentence when a Server Action can be handed what an account may do, or null. */
function tierParameterViolation(path: string, fn: Pick<ReadFunction, "name" | "params">): string | null {
  const named = namesACallerFills(fn.params).find((name) => wordsOf(name).some((word) => TIER_WORDS.has(word)));
  if (named === undefined) return null;
  return `${fn.name} in ${path} takes ${named} from the caller. A Server Action's parameters are whatever the browser sends, so what an account may do is never one of them: ask resolveEntitlements() on the server.`;
}

const ASKS_THE_READER = /\b(?:resolveEntitlements|requireEntitlements)\s*\(/;
/** The best way to stop: this call throws on an unreadable record itself, so there is no answer to forget to check. */
const REQUIRES_THE_ANSWER = /\brequireEntitlements\s*\(/;
const DATABASE_WRITE = /\bdb\s*\.\s*(?:insert|update|delete|batch|execute)\s*\(/;
/** The stop: an `if` on the unreadable answer that throws or returns. Naming the answer anywhere else is not a stop. */
const STOPS_WHEN_UNREADABLE = /\bif\s*\(\s*[\w$.]+\s*\.\s*unreadable\s*\)\s*\{?\s*(?:throw|return)\b/;

/** Where a body first stops on an unreadable record: its call to `requireEntitlements`, or its `if (x.unreadable)` stop. -1 for never. */
function stopPosition(body: string): number {
  const places = [body.search(STOPS_WHEN_UNREADABLE), body.search(REQUIRES_THE_ANSWER)].filter((place) => place !== -1);
  return places.length === 0 ? -1 : Math.min(...places);
}

/** The functions in a file that write to the database themselves, or call one in the same file that does. */
function writersIn(functions: readonly ReadFunction[]): Set<string> {
  const writers = new Set(functions.filter((fn) => DATABASE_WRITE.test(fn.body)).map((fn) => fn.name));
  for (let grew = true; grew; ) {
    grew = false;
    for (const fn of functions) {
      if (writers.has(fn.name)) continue;
      if ([...writers].some((writer) => new RegExp(`\\b${writer.replace(/\$/g, "\\$")}\\s*\\(`).test(fn.body))) {
        writers.add(fn.name);
        grew = true;
      }
    }
  }
  return writers;
}

/** Where a body first writes: its own first database write, or its first call to a function in the same file that writes. -1 for never. */
function firstWrite(fn: ReadFunction, writers: ReadonlySet<string>): number {
  const places = [fn.body.search(DATABASE_WRITE)];
  for (const writer of writers) {
    if (writer !== fn.name) places.push(fn.body.search(new RegExp(`\\b${writer.replace(/\$/g, "\\$")}\\s*\\(`)));
  }
  const real = places.filter((place) => place !== -1);
  return real.length === 0 ? -1 : Math.min(...real);
}

/** True for a function that asks the reader what the account may do and also writes. */
function asksAndWrites(fn: ReadFunction, writers: ReadonlySet<string>): boolean {
  return ASKS_THE_READER.test(fn.body) && firstWrite(fn, writers) !== -1;
}

/**
 * Rule 2. Answers a plain sentence when a function asks the reader, writes, and does not stop on the unreadable answer
 * before its first write; null otherwise (and null for a function that never asks, or never writes).
 */
function guessingWriteViolation(path: string, fn: ReadFunction, writers: ReadonlySet<string>): string | null {
  if (!asksAndWrites(fn, writers)) return null;
  const stop = stopPosition(fn.body);
  if (stop !== -1 && stop < firstWrite(fn, writers)) return null;
  return `${fn.name} in ${path} asks the tier and writes before checking that the tier could be read. Stop first: ask requireEntitlements(), which throws when the record could not be read; a record that could not be read is not a free account.`;
}

/**
 * The shape this scan can read. Answers a plain sentence when a Server Action file exports something other than a
 * plain `export async function`, reaches the database under a name other than `db`, or when any file marks a function
 * as a Server Action from inside it; null otherwise.
 */
function actionShapeViolation(path: string, source: string): string | null {
  const stripped = stripComments(source);
  const isActionFile = startsWithDirective(source, "use server");
  const directives = [...stripped.matchAll(/(?:^|[\n{;])\s*["']use server["']/g)].length;
  if (directives > (isActionFile ? 1 : 0)) {
    return `${path} marks a function as a Server Action from inside it ("use server" below the top of the file). Write it as an export of a file whose first line is "use server", where this scan reads its parameters.`;
  }
  if (!isActionFile) return null;
  const odd = codeOnly(source).match(/(?:^|\n)[ \t]*export\s+(?!type\b|interface\b|async\s+function\b)([^\n]{0,40})/);
  if (odd) {
    return `${path} exports "${odd[1].trim()}" in a form this scan does not read. A Server Action is written export async function name(…) { … }, so its parameters and its writes can be checked.`;
  }
  for (const clientImport of stripped.matchAll(/import\s+([^;]*?)\s+from\s+["'][^"']*db\/client(?:\.ts)?["']/g)) {
    if (clientImport[1].replace(/\s+/g, " ") !== "{ db }") {
      return `${path} imports the database client as ${clientImport[1].replace(/\s+/g, " ")}. Import it as { db }: this scan finds a write by that name.`;
    }
  }
  return null;
}

/** Rule 3, first half. Answers a plain sentence when a browser file imports the server's tier file, or null. */
function clientImportViolation(path: string, source: string): string | null {
  if (!startsWithDirective(source, "use client")) return null;
  const reached = importsOf(source).filter((spec) => /(?:^|\/)entitlements-server(?:\.ts)?$/.test(spec));
  if (reached.length === 0) return null;
  return `${path} is a browser file and imports ${reached.join(", ")}: what an account may do is decided on the server and handed to the page.`;
}

/** Rule 3, second half. Answers a plain sentence when a file other than the server's reader names the pure reader's function, or null. */
function readerCallViolation(path: string, source: string): string | null {
  if (path === SERVER_READER || path.startsWith(PURE_READER_FOLDER)) return null;
  if (!/\bentitlementsFor\b/.test(codeOnly(source))) return null;
  return `${path} names entitlementsFor. The one way to ask what an account may do is ${SERVER_READER}, which hands the reader the account's own record and the real switch.`;
}

interface SourceFile {
  /** Path from the repository root, always with forward slashes. */
  path: string;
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

/** A file that holds Server Actions: its first line says so, or it sits where the app keeps them. */
function isActionFile(file: SourceFile): boolean {
  return startsWithDirective(file.source, "use server") || /^app\/(?:.*\/)?actions\.tsx?$/.test(file.path) || file.path.startsWith("app/actions/");
}

// Read and judged once while the file loads, not inside a test, so a busy machine cannot time one test out.
const SOURCE = walkSource();
const notNull = (said: string | null): said is string => said !== null;
const SHAPE_OFFENDERS = SOURCE.map((file) => actionShapeViolation(file.path, file.source)).filter(notNull);
const CLIENT_FILES = SOURCE.filter((file) => startsWithDirective(file.source, "use client"));
const CLIENT_IMPORT_OFFENDERS = SOURCE.map((file) => clientImportViolation(file.path, file.source)).filter(notNull);
const READER_OFFENDERS = SOURCE.map((file) => readerCallViolation(file.path, file.source)).filter(notNull);
const READER_CALLERS = SOURCE.filter((file) => /\bentitlementsFor\s*\(/.test(codeOnly(file.source))).map((file) => file.path);
const ACTION_FILES = SOURCE.filter(isActionFile);
const ACTIONS = ACTION_FILES.flatMap((file) => {
  const functions = functionsIn(file.path, file.source);
  const writers = writersIn(functions);
  return functions.filter((fn) => fn.exported).map((fn) => ({ path: file.path, fn, writers }));
});

/** One invented function, read the way a real one is. */
function invented(source: string): { fn: ReadFunction; writers: Set<string> } {
  const functions = functionsIn("app/actions/invented.ts", source);
  const fn = functions.find((candidate) => candidate.exported) ?? functions[0];
  return { fn, writers: writersIn(functions) };
}

describe("the scan reads every Server Action there is", () => {
  it("every file named actions.ts under app/ and every file under app/actions/ is a Server Action file, and each is read", () => {
    const paths = ACTION_FILES.map((file) => file.path);
    for (const mustSee of ["app/design/actions.ts", "app/actions/account.ts", "app/actions/brand.ts", "app/actions/brand-in-shop.ts", "app/actions/shop.ts"]) {
      expect(paths, mustSee).toContain(mustSee);
    }
    expect(paths.length).toBeGreaterThanOrEqual(15);
    for (const file of ACTION_FILES) {
      expect(startsWithDirective(file.source, "use server"), `${file.path} sits with the Server Actions and its first line is not "use server"`).toBe(true);
    }
  });

  it("every exported function in those files was read to its end: none was skipped", () => {
    for (const file of ACTION_FILES) {
      const declared = [...codeOnly(file.source).matchAll(/(?:^|\n)[ \t]*export\s+(?:default\s+)?(?:async\s+)?function\b/g)].length;
      const read = ACTIONS.filter((action) => action.path === file.path);
      expect(read.length, file.path).toBe(declared);
      expect(read.length, `${file.path} exports no action`).toBeGreaterThan(0);
      for (const { fn } of read) expect(fn.body.trim().length, `${fn.name} in ${file.path} was read as empty`).toBeGreaterThan(0);
    }
    expect(ACTIONS.length).toBeGreaterThanOrEqual(30);
  });

  it("the save action's parameter list and body are read whole, past the braces in its types", () => {
    const save = ACTIONS.find((action) => action.path === "app/design/actions.ts" && action.fn.name === "saveModel");
    expect(save).toBeDefined();
    expect(namesACallerFills(save!.fn.params)).toEqual(["modelId", "name", "snapshot", "startedFromBoard", "id"]);
    expect(save!.fn.body).toMatch(/await auth\(\)/);
    expect(save!.fn.body).toMatch(/revalidatePath\(/);
    const logo = ACTIONS.find((action) => action.fn.name === "saveBrandLogo");
    expect(namesACallerFills(logo!.fn.params)).toEqual(["logo", "dataUrl", "width", "height"]);
  });

  it("no file writes a Server Action in a shape this scan cannot read", () => {
    expect(SOURCE.length).toBeGreaterThan(100);
    expect(SHAPE_OFFENDERS).toEqual([]);
  });

  it.each([
    [
      "an action written as an arrow",
      "app/actions/invented.ts",
      '"use server";\n\nexport const saveModel = async (name: string, tier: string) => {\n  await db.insert(models).values({ name, tier });\n};\n',
      'exports "const saveModel = async (name: string, t',
    ],
    ["an action handed on from another file", "app/actions/invented.ts", '"use server";\n\nexport { saveModel } from "./elsewhere";\n', "in a form this scan does not read"],
    [
      "an action marked from inside a page's function",
      "app/pricing/page.tsx",
      'export default function Page() {\n  async function choose(formData: FormData) {\n    "use server";\n    await db.insert(models).values({ tier: formData.get("tier") });\n  }\n  return <form action={choose} />;\n}\n',
      "marks a function as a Server Action from inside it",
    ],
    [
      "a second directive lower in an action file",
      "app/actions/invented.ts",
      '"use server";\n\nexport async function a() {\n  "use server";\n  return 1;\n}\n',
      "marks a function as a Server Action from inside it",
    ],
    [
      "the database client under another name",
      "app/actions/invented.ts",
      '"use server";\n\nimport { db as store } from "@/lib/db/client";\n\nexport async function a() {\n  await store.insert(models);\n}\n',
      "imports the database client as { db as store }",
    ],
  ])("an invented offender, %s, is caught with a plain sentence", (_name, path, source, expected) => {
    const said = actionShapeViolation(path, source);
    expect(said).toContain(path);
    expect(said).toContain(expected);
  });

  it("the shape every real action has passes, and a comment that says use server is no directive", () => {
    const real = '"use server";\n\nimport { db } from "@/lib/db/client";\n\nexport type Result = { saved: boolean };\n\nexport async function save(value: unknown): Promise<Result> {\n  await db.insert(t);\n  return { saved: true };\n}\n';
    expect(actionShapeViolation("app/actions/invented.ts", real)).toBeNull();
    expect(actionShapeViolation("lib/shop-server.ts", '// never "use server" here\nexport const x = 1;\n')).toBeNull();
  });

  it("a function this scan cannot read to its end stops the scan instead of passing it", () => {
    expect(() => functionsIn("app/actions/invented.ts", '"use server";\n\nexport async function save(value: unknown): Promise<void>;\n')).toThrow(
      "app/actions/invented.ts: this scan could not read the function save to its end",
    );
  });

  it("a brace or a bracket inside a string, a template or a comment never ends a function early", () => {
    const source =
      'export async function save(note = "a) b } c"): Promise<{ ok: true } | { ok: false; reason: "x }" }> {\n  const said = `}} ${note} )`; // }\n  /* } */ await db.insert(t);\n  return { ok: true };\n}\n';
    const [fn] = functionsIn("app/actions/invented.ts", source);
    expect(fn.name).toBe("save");
    expect(namesACallerFills(fn.params)).toEqual(["note"]);
    expect(fn.body).toMatch(/db\.insert\(t\)/);
    expect(fn.body).toMatch(/return \{ ok: true \};\s*$/);
  });
});

describe("no Server Action takes the browser's word for a tier (T-25-08)", () => {
  it("no exported action has a parameter named for what an account may do", () => {
    expect(ACTIONS.length).toBeGreaterThan(0);
    const offenders = ACTIONS.map(({ path, fn }) => tierParameterViolation(path, fn)).filter((said) => said !== null);
    expect(offenders).toEqual([]);
  });

  it.each([
    ["a tier", "export async function saveModel(modelId: string | null, name: string, tier: string) {}", "takes tier from the caller"],
    ["a premium flag with a default", "export async function setModelPublic(modelId: string, isPublic: boolean, premium = false) {}", "takes premium from the caller"],
    ["a plan", "export async function saveModel(name: string, plan?: string) {}", "takes plan from the caller"],
    ["a list of features", "export async function saveBrandLogo(logo: unknown, features: readonly string[]) {}", "takes features from the caller"],
    ["the Pro files flag", "export async function exportBoard(id: string, proFiles: boolean) {}", "takes proFiles from the caller"],
    ["the entitlements themselves", "export async function saveBrandPreference(patch: BrandPatch, entitlements: Entitlements) {}", "takes entitlements from the caller"],
    ["a longer name with the word in it", "export async function saveModel(name: string, isPremium: boolean) {}", "takes isPremium from the caller"],
    ["a tier's id", "export async function saveModel(name: string, tierId: TierId) {}", "takes tierId from the caller"],
    ["a name with an underscore", "export async function saveModel(name: string, user_tier: string) {}", "takes user_tier from the caller"],
    ["a name taken out of an object parameter", "export async function saveBrand({ logo, entitlements }: BrandInput) {}", "takes entitlements from the caller"],
    ["a name taken out and renamed", "export async function saveBrand({ logo, tier: level }: BrandInput) {}", "takes tier from the caller"],
    ["a field of a type written in the list", "export async function importMyDesigns(input: { boards: unknown; plan: string }) {}", "takes plan from the caller"],
    ["a field two levels down", "export async function importMyDesigns(input: { boards: unknown; account: { premium?: boolean } }) {}", "takes premium from the caller"],
    ["a rest parameter", "export async function saveModel(name: string, ...features: string[]) {}", "takes features from the caller"],
    ["the last parameter after a generic type", "export async function saveModel(names: Map<string, number>, tier: string) {}", "takes tier from the caller"],
  ])("an invented action that takes %s is caught with a plain sentence", (_name, source, expected) => {
    const { fn } = invented(source);
    const said = tierParameterViolation("app/actions/invented.ts", fn);
    expect(said).toContain(`${fn.name} in app/actions/invented.ts`);
    expect(said).toContain(expected);
    expect(said).toContain("ask resolveEntitlements() on the server");
  });

  it.each([
    ["the save action's real parameters", "export async function saveModel(modelId: string | null, name: string, snapshot: unknown, startedFromBoard: { id: string; name: string } | null = null): Promise<SaveModelResult> {}"],
    ["a parameter whose TYPE is named for a tier", "export async function show(kind: TierId, value: Entitlements['tier']) {}"],
    ["words that only contain one", "export async function save(profile: Profile, planet: string, frontier: number, process: string, featured: boolean) {}"],
    ["no parameters at all", "export async function exportMyDesigns(): Promise<ExportMyDesignsResult> {}"],
    ["a form's data", "export async function sendContactMessage(previous: ContactFormState, formData: FormData): Promise<ContactFormState> {}"],
  ])("it does not fire on %s", (_name, source) => {
    expect(tierParameterViolation("app/actions/invented.ts", invented(source).fn)).toBeNull();
  });

  it("a tier named in the body, asked on the server, is exactly what the rule wants", () => {
    const source = 'export async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) throw new Error(M);\n  const premium = tier.entitlements.has("private-by-default");\n  await db.insert(models).values({ name, isPublic: !premium });\n}\n';
    expect(tierParameterViolation("app/actions/invented.ts", invented(source).fn)).toBeNull();
  });
});

describe("no write guesses when the tier cannot be read (T-25-04)", () => {
  const ASKING = ACTIONS.filter(({ fn, writers }) => asksAndWrites(fn, writers));

  it("the walk found the actions that ask the tier and write: the seven this phase moved, at least", () => {
    const names = ASKING.map(({ fn }) => fn.name);
    expect(names.length).toBeGreaterThanOrEqual(6);
    expect(names).toEqual(
      expect.arrayContaining(["saveModel", "duplicateModel", "setModelPublic", "importMyDesigns", "saveBrandLogo", "saveBrandWallLogo", "saveBrandPreference"]),
    );
  });

  it("each of them stops on the unreadable answer before its first write", () => {
    const offenders = ASKING.map(({ path, fn, writers }) => guessingWriteViolation(path, fn, writers)).filter((said) => said !== null);
    expect(offenders).toEqual([]);
    for (const { fn, writers } of ASKING) {
      const stop = stopPosition(fn.body);
      expect(stop, fn.name).toBeGreaterThanOrEqual(0);
      expect(stop, fn.name).toBeLessThan(firstWrite(fn, writers));
    }
  });

  it("every one of them asks through requireEntitlements, which throws on an unreadable record, and none still uses the bare answer (review WR-04)", () => {
    for (const { path, fn } of ASKING) {
      expect(fn.body, `${fn.name} in ${path} asks the tier and writes, so it asks requireEntitlements()`).toMatch(REQUIRES_THE_ANSWER);
      expect(fn.body, `${fn.name} in ${path} still carries the bare answer`).not.toMatch(/\bresolveEntitlements\s*\(/);
      expect(fn.body, `${fn.name} in ${path} still tests unreadable by hand`).not.toMatch(/\.unreadable\b/);
    }
  });

  it("every action that asks the reader at all is one of those, or writes nothing to the database", () => {
    for (const { fn, writers } of ACTIONS.filter((action) => ASKS_THE_READER.test(action.fn.body))) {
      if (firstWrite(fn, writers) === -1) expect(fn.body, fn.name).not.toMatch(DATABASE_WRITE);
    }
  });

  it.each([
    [
      "asks the reader and inserts with no check",
      'export async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  const isPublic = !tier.entitlements.has("private-by-default");\n  await db.insert(models).values({ name, isPublic });\n}\n',
    ],
    [
      "checks only after it has written",
      "export async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  await db.insert(models).values({ name });\n  if (tier.unreadable) throw new Error(M);\n}\n",
    ],
    [
      "names the unreadable answer in a log and writes anyway",
      'export async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) console.error("could not read");\n  await db.insert(models).values({ name });\n}\n',
    ],
    [
      "treats an unreadable tier as a free account",
      "export async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  const isPublic = tier.unreadable || !tier.entitlements.has(F);\n  await db.insert(models).values({ name, isPublic });\n}\n",
    ],
    [
      "writes through a helper in the same file before the check",
      "async function store(name: string) {\n  await db.update(models).set({ name });\n}\n\nexport async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  await store(name);\n  if (tier.unreadable) throw new Error(M);\n}\n",
    ],
    [
      "writes through a helper that calls a helper",
      "async function store(name: string) {\n  await db.delete(models);\n}\nasync function place(name: string) {\n  await store(name);\n}\n\nexport async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  await place(name);\n}\n",
    ],
    [
      "writes in a batch before the check",
      "export async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  await db.batch([a, b]);\n  if (tier.unreadable) throw new Error(M);\n}\n",
    ],
    [
      "checks in one branch's text only after another branch wrote",
      "export async function setModelPublic(id: string, isPublic: boolean) {\n  if (isPublic) await db.update(models).set({ isPublic });\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) throw new Error(M);\n  await db.update(models).set({ isPublic });\n}\n",
    ],
    [
      "asks requireEntitlements only after it has written",
      "export async function saveModel(name: string) {\n  await db.insert(models).values({ name });\n  const entitlements = await requireEntitlements();\n}\n",
    ],
    [
      "asks requireEntitlements only after a helper in the same file wrote",
      "async function store(name: string) {\n  await db.update(models).set({ name });\n}\n\nexport async function saveModel(name: string) {\n  await store(name);\n  const entitlements = await requireEntitlements();\n}\n",
    ],
  ])("an invented action that %s is caught with a plain sentence", (_name, source) => {
    const { fn, writers } = invented(source);
    const said = guessingWriteViolation("app/actions/invented.ts", fn, writers);
    expect(said).toContain(`${fn.name} in app/actions/invented.ts asks the tier and writes before checking that the tier could be read`);
    expect(said).toContain("not a free account");
  });

  it.each([
    [
      "the house shape: ask requireEntitlements, decide, write",
      'export async function saveModel(name: string) {\n  const entitlements = await requireEntitlements();\n  const isPublic = !entitlements.has("private-by-default");\n  await db.insert(models).values({ name, isPublic });\n}\n',
    ],
    [
      "requireEntitlements asked first, then a helper that writes",
      "async function store(name: string) {\n  await db.update(models).set({ name });\n}\n\nexport async function saveModel(name: string) {\n  await requireEntitlements();\n  await store(name);\n}\n",
    ],
    [
      "the older house shape: ask, stop, decide, write",
      'export async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE);\n  const isPublic = !tier.entitlements.has("private-by-default");\n  await db.insert(models).values({ name, isPublic });\n}\n',
    ],
    [
      "the stop written with braces",
      "export async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) {\n    throw new Error(M);\n  }\n  await db.insert(models).values({ name });\n}\n",
    ],
    [
      "a stop that answers a refusal instead of throwing",
      'export async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) return { ok: false, reason: "unreadable" };\n  await db.insert(models).values({ name });\n}\n',
    ],
    [
      "a read of the database before the ask",
      "export async function duplicateModel(id: string) {\n  const [source] = await db.select().from(models);\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) throw new Error(M);\n  await db.insert(models).values(source);\n}\n",
    ],
    [
      "a helper that writes, called after the stop",
      "async function store(name: string) {\n  await db.update(models).set({ name });\n}\n\nexport async function saveModel(name: string) {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) throw new Error(M);\n  await store(name);\n}\n",
    ],
    ["an action that writes and never asks the tier", "export async function saveUnitsPreference(system: string) {\n  await db.insert(userPreferences).values({ system });\n}\n"],
    ["an action that asks the tier and writes nothing", 'export async function canExport() {\n  return (await resolveEntitlements()).entitlements.has("step-export");\n}\n'],
    [
      "a write that is only words in a comment or a string",
      'export async function canExport() {\n  // await db.insert(models)\n  const said = "db.update(models)";\n  return (await resolveEntitlements()).entitlements.has(said);\n}\n',
    ],
  ])("it does not fire on %s", (_name, source) => {
    const { fn, writers } = invented(source);
    expect(guessingWriteViolation("app/actions/invented.ts", fn, writers)).toBeNull();
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Rule 4 (Phase 26, SRV-01; the remainder of Phase 25's review note WR-04): route handlers and the Pro files' own code.
// ---------------------------------------------------------------------------------------------------------------------

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;
/** A read of what a tier includes: the answer's `entitlements` field, or `has(` called on a value of that name. */
const READS_WHAT_A_TIER_INCLUDES = /\.\s*entitlements\b|\bentitlements\s*\??\.\s*has\s*\(/g;
/** The two calls that stop by throwing on an unreadable record, so there is no answer to forget to check. */
const THROWS_WHEN_UNREADABLE = /\b(?:requireEntitlements|entitlementsOrThrow)\s*\(/;
/** A named field read off a form, a header list or a search text: `.get("tier")`. Read with strings kept. */
const REQUEST_FIELD_READ = /\.\s*(?:get|getAll)\s*\(\s*(["'`])([^"'`\n]*)\1/g;
/** A property read straight off something a request was read into: `body.tier`, `searchParams.plan`. */
const REQUEST_PROPERTY_READ = /\b(?:body|form|formData|fields|params|searchParams|query|payload|json|input|headers|cookies)\s*\??\.\s*([A-Za-z_$][\w$]*)/g;

/** A route handler: a `route.ts` anywhere under `app/api/`. */
const isRouteFile = (path: string) => /^app\/api\/(?:.*\/)?route\.tsx?$/.test(path);
/** The Pro files' own code. `protocol.ts` is left out: it is shared with the browser and holds only names and limits. */
const isProFilesCode = (path: string) => path.startsWith("lib/pro-files/") && path !== "lib/pro-files/protocol.ts";

const tierReadsIn = (code: string) => code.match(READS_WHAT_A_TIER_INCLUDES)?.length ?? 0;
/** Where a body first reads what a tier includes. -1 for never. */
const firstTierRead = (body: string) => body.search(new RegExp(READS_WHAT_A_TIER_INCLUDES.source));

/** Where a body first stops on an unreadable record: Rule 2's two stops, or a call that throws on one. -1 for never. */
function handlerStopPosition(body: string): number {
  const places = [stopPosition(body), body.search(THROWS_WHEN_UNREADABLE)].filter((place) => place !== -1);
  return places.length === 0 ? -1 : Math.min(...places);
}

/**
 * Rule 4, first half. Answers a plain sentence when a function reads what a tier includes and has not stopped on the
 * unreadable answer before that first read; null otherwise (and null for a function that never reads one).
 */
function unreadableReadViolation(path: string, fn: ReadFunction): string | null {
  const read = firstTierRead(fn.body);
  if (read === -1) return null;
  const stop = handlerStopPosition(fn.body);
  if (stop !== -1 && stop < read) return null;
  return `${fn.name} in ${path} reads what the tier includes before checking that the tier could be read. Stop first: answer a refusal on \`if (tier.unreadable)\`, or ask requireEntitlements(), which throws. A record that could not be read is not a free account, and it is not a Pro one either.`;
}

/**
 * The shape this half of the scan can read. Answers a plain sentence when a route file exports an HTTP method as
 * anything but a function declaration, or when a file reads what a tier includes somewhere the function reader cannot
 * follow (an arrow function at the top of the file, a quoted field name); null otherwise.
 */
function handlerShapeViolation(path: string, source: string): string | null {
  const code = codeOnly(source);
  if (isRouteFile(path)) {
    const methods = HTTP_METHODS.join("|");
    const constant = code.match(new RegExp(`\\bexport\\s+(?:const|let|var)\\s+(${methods})\\b`));
    const listed = code.match(new RegExp(`\\bexport\\s*\\{[^}]*\\b(${methods})\\b[^}]*\\}`));
    const offender = constant?.[1] ?? listed?.[1];
    if (offender !== undefined) {
      return `${path} exports ${offender} as something other than a function. Write it as \`export async function ${offender}(request)\`, the shape this scan can read to its end.`;
    }
    if (/\bexport\s*\*\s*from\b/.test(code)) return `${path} passes on another file's exports. A route handler's methods are written in the route file, as functions this scan can read.`;
  }
  if (/\[\s*(["'`])entitlements\1\s*\]/.test(stripComments(source))) {
    return `${path} reads the tier's answer by a quoted field name, which this scan cannot follow. Read it as \`.entitlements\`.`;
  }
  const insideFunctions = functionsIn(path, source).reduce((sum, fn) => sum + tierReadsIn(fn.body), 0);
  if (insideFunctions < tierReadsIn(code)) {
    return `${path} reads what a tier includes outside a function this scan can read (an arrow function, or the top of the file). Move the read into a function declaration, after the stop on an unreadable answer.`;
  }
  return null;
}

/**
 * Rule 4, second half. Answers a plain sentence when a file takes what an account may do from the request itself: a
 * form field, a header or a search word named for a tier, or such a property of something the request was read into;
 * null otherwise. A request is whatever the caller sends, exactly as a Server Action's parameters are (Rule 1).
 */
function requestTierViolation(path: string, source: string): string | null {
  const namesATier = (name: string) => name.split(/[^A-Za-z0-9]+/).flatMap(wordsOf).some((word) => TIER_WORDS.has(word));
  const sentence = (named: string) =>
    `${path} reads ${named} from the request. A request is whatever the caller sends, so what an account may do is never read from it: ask resolveEntitlements() on the server.`;
  for (const match of stripComments(source).matchAll(REQUEST_FIELD_READ)) {
    if (namesATier(match[2])) return sentence(`"${match[2]}"`);
  }
  for (const match of codeOnly(source).matchAll(REQUEST_PROPERTY_READ)) {
    if (namesATier(match[1])) return sentence(match[1]);
  }
  return null;
}

const HANDLER_FILES = SOURCE.filter((file) => isRouteFile(file.path) || isProFilesCode(file.path));
const ROUTE_FILES = HANDLER_FILES.filter((file) => isRouteFile(file.path));
const HANDLER_FUNCTIONS = HANDLER_FILES.flatMap((file) => functionsIn(file.path, file.source).map((fn) => ({ path: file.path, fn })));
const TIER_READERS = HANDLER_FUNCTIONS.filter(({ fn }) => firstTierRead(fn.body) !== -1);
const HANDLER_SHAPE_OFFENDERS = HANDLER_FILES.map((file) => handlerShapeViolation(file.path, file.source)).filter(notNull);
const REQUEST_TIER_OFFENDERS = HANDLER_FILES.map((file) => requestTierViolation(file.path, file.source)).filter(notNull);

/** An invented route file's functions, each judged by Rule 4's first half; the sentences it earned. */
function inventedRoute(path: string, source: string): string[] {
  return functionsIn(path, source)
    .map((fn) => unreadableReadViolation(path, fn))
    .filter(notNull);
}

describe("no route handler hands anything out on a tier it could not read, or on the request's word (Phase 26, SRV-01; WR-04's remainder)", () => {
  // Plan 29-04 added the Stripe webhook to this list on purpose: it is the fourth route handler, and the one a plan's
  // news arrives by, so the walk must be seen to read it.
  it("the walk found the route handlers: the blank catalogue, the two webhooks and the Pro files, at least", () => {
    const paths = ROUTE_FILES.map((file) => file.path);
    expect(paths.length).toBeGreaterThanOrEqual(4);
    expect(paths).toEqual(
      expect.arrayContaining(["app/api/blank-catalog/route.ts", "app/api/webhooks/clerk/route.ts", "app/api/webhooks/stripe/route.ts", "app/api/pro-files/route.ts"]),
    );
    // Every one of them has an HTTP method this scan read to its end.
    for (const file of ROUTE_FILES) {
      const methods = functionsIn(file.path, file.source).filter((fn) => fn.exported && (HTTP_METHODS as readonly string[]).includes(fn.name));
      expect(methods.length, file.path).toBeGreaterThanOrEqual(1);
    }
  });

  it("the walk found the Pro files' own code, and the serving file is among the files that read a tier", () => {
    const paths = HANDLER_FILES.map((file) => file.path);
    expect(paths).toEqual(expect.arrayContaining(["lib/pro-files/serve.ts", "lib/pro-files/request.ts", "lib/pro-files/cap.ts", "lib/pro-files/long-sheet.ts"]));
    expect(paths).not.toContain("lib/pro-files/protocol.ts");
    expect(paths.filter((path) => /\.test\./.test(path))).toEqual([]);
    const readers = TIER_READERS.map(({ path, fn }) => `${fn.name} in ${path}`);
    expect(readers).toContain("serveProFile in lib/pro-files/serve.ts");
  });

  it("every function in those files that reads what a tier includes has stopped on the unreadable answer first", () => {
    expect(TIER_READERS.length).toBeGreaterThanOrEqual(1);
    const offenders = TIER_READERS.map(({ path, fn }) => unreadableReadViolation(path, fn)).filter(notNull);
    expect(offenders).toEqual([]);
    for (const { path, fn } of TIER_READERS) {
      const stop = handlerStopPosition(fn.body);
      expect(stop, `${fn.name} in ${path}`).toBeGreaterThanOrEqual(0);
      expect(stop, `${fn.name} in ${path}`).toBeLessThan(firstTierRead(fn.body));
    }
  });

  it("none of them reads a tier where this scan cannot follow, and no route exports a method it cannot read", () => {
    expect(HANDLER_SHAPE_OFFENDERS).toEqual([]);
  });

  it("none of them takes what an account may do from the request's own form, header or search text", () => {
    expect(REQUEST_TIER_OFFENDERS).toEqual([]);
  });

  it("an invented route that hands a file out after asking the tier, with no stop on an unreadable answer, is caught", () => {
    const said = inventedRoute(
      "app/api/invented-no-stop/route.ts",
      'export async function POST(request: Request) {\n  const tier = await resolveEntitlements();\n  if (!tier.entitlements.has("long-sheet")) return new Response("no", { status: 403 });\n  return new Response(await buildTheFile(request));\n}\n',
    );
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("POST in app/api/invented-no-stop/route.ts reads what the tier includes before checking that the tier could be read");
    expect(said[0]).toContain("not a free account");
  });

  it("the same route with the stop placed after the first read of what the tier includes is caught", () => {
    const said = inventedRoute(
      "app/api/invented-late-stop/route.ts",
      'export async function POST(request: Request) {\n  const tier = await resolveEntitlements();\n  const allowed = tier.entitlements.has("long-sheet");\n  if (tier.unreadable) return new Response("try again", { status: 503 });\n  if (!allowed) return new Response("no", { status: 403 });\n  return new Response(await buildTheFile(request));\n}\n',
    );
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("POST in app/api/invented-late-stop/route.ts reads what the tier includes before checking that the tier could be read");
  });

  it("the same route with the stop first passes", () => {
    const source =
      'export async function POST(request: Request) {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) return new Response("try again", { status: 503 });\n  if (!tier.entitlements.has("long-sheet")) return new Response("no", { status: 403 });\n  return new Response(await buildTheFile(request));\n}\n';
    expect(inventedRoute("app/api/invented-stop-first/route.ts", source)).toEqual([]);
    expect(handlerShapeViolation("app/api/invented-stop-first/route.ts", source)).toBeNull();
    expect(requestTierViolation("app/api/invented-stop-first/route.ts", source)).toBeNull();
  });

  it.each([
    [
      "names the unreadable answer in a log and goes on",
      'export async function POST() {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) console.error("could not read");\n  return tier.entitlements.has(F) ? file() : refuse();\n}\n',
    ],
    [
      "treats an unreadable tier as one that has the feature",
      "export async function POST() {\n  const tier = await resolveEntitlements();\n  const allowed = tier.unreadable || tier.entitlements.has(F);\n  return allowed ? file() : refuse();\n}\n",
    ],
    [
      "takes the entitlements out of the answer and asks them, with no stop",
      "export async function GET() {\n  const { entitlements } = await resolveEntitlements();\n  return entitlements.has(F) ? file() : refuse();\n}\n",
    ],
    [
      "reads the tier in a helper of the same file that never stops",
      "function allowed(tier: Answer) {\n  return tier.entitlements.has(F);\n}\n\nexport async function POST() {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) return refuse();\n  return allowed(tier) ? file() : refuse();\n}\n",
    ],
    [
      "asks requireEntitlements only after it has read the bare answer",
      "export async function POST() {\n  const tier = await resolveEntitlements();\n  const allowed = tier.entitlements.has(F);\n  await requireEntitlements();\n  return allowed ? file() : refuse();\n}\n",
    ],
  ])("an invented route that %s is caught", (_name, source) => {
    const said = inventedRoute("app/api/invented/route.ts", source);
    expect(said.length).toBeGreaterThanOrEqual(1);
    expect(said[0]).toContain("in app/api/invented/route.ts reads what the tier includes before checking that the tier could be read");
  });

  it.each([
    ["asks requireEntitlements, which throws on an unreadable record", "export async function POST() {\n  const entitlements = await requireEntitlements();\n  return entitlements.has(F) ? file() : refuse();\n}\n"],
    ["asks entitlementsOrThrow on the answer first", "export async function POST() {\n  const tier = await resolveEntitlements();\n  const entitlements = entitlementsOrThrow(tier);\n  return entitlements.has(F) ? file() : refuse();\n}\n"],
    ["writes the stop with braces", "export async function POST() {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) {\n    return refuse();\n  }\n  return tier.entitlements.has(F) ? file() : refuse();\n}\n"],
    ["never asks a tier at all", "export async function GET() {\n  const seen = new Set<string>();\n  return Response.json({ known: seen.has(K) });\n}\n"],
    ["only names a tier read in a comment or a string", 'export async function GET() {\n  // tier.entitlements.has("long-sheet")\n  return new Response("tier.entitlements.has(F)");\n}\n'],
  ])("it does not fire on a route that %s", (_name, source) => {
    expect(inventedRoute("app/api/invented/route.ts", source)).toEqual([]);
    expect(handlerShapeViolation("app/api/invented/route.ts", source)).toBeNull();
  });

  it.each([
    ["its own form", 'export async function POST(request: Request) {\n  const form = await request.formData();\n  if (form.get("tier") === "high") return file();\n  return refuse();\n}\n', 'reads "tier" from the request'],
    ["a header", 'export async function POST(request: Request) {\n  const premium = request.headers.get("x-shaper-premium") === "1";\n  return premium ? file() : refuse();\n}\n', 'reads "x-shaper-premium" from the request'],
    ["its search text", 'export async function GET(request: Request) {\n  const plan = new URL(request.url).searchParams.get("plan");\n  return plan === "pro" ? file() : refuse();\n}\n', 'reads "plan" from the request'],
    ["a JSON body's field", "export async function POST(request: Request) {\n  const body = await request.json();\n  return body.isPremium ? file() : refuse();\n}\n", "reads isPremium from the request"],
    ["a form read into an object", "export async function POST(request: Request) {\n  const fields = Object.fromEntries(await request.formData());\n  return fields.features ? file() : refuse();\n}\n", "reads features from the request"],
  ])("an invented route that takes its tier from %s is caught with a plain sentence", (_name, source, expected) => {
    const said = requestTierViolation("app/api/invented/route.ts", source);
    expect(said).toContain("app/api/invented/route.ts");
    expect(said).toContain(expected);
    expect(said).toContain("ask resolveEntitlements() on the server");
  });

  it("reading what the request is for (a kind, a token, a signature) is not taking a tier from it", () => {
    const source =
      'export async function POST(request: Request) {\n  const form = await request.formData();\n  const kind = form.get("kind");\n  const token = form.get("token");\n  const signed = request.headers.get("svix-signature");\n  // form.get("tier") is only a comment here\n  return new Response(String(kind) + String(token) + String(signed));\n}\n';
    expect(requestTierViolation("app/api/invented/route.ts", source)).toBeNull();
  });

  it.each([
    ["exports a method as a constant", "export const POST = async (request: Request) => {\n  const tier = await resolveEntitlements();\n  return tier.entitlements.has(F) ? file() : refuse();\n};\n", "exports POST as something other than a function"],
    ["exports a method from a list", "async function make(request: Request) {\n  return file();\n}\nexport { make as POST };\n", "exports POST as something other than a function"],
    ["passes on another file's exports", 'export * from "@/lib/somewhere/handlers";\n', "passes on another file's exports"],
    ["reads the answer by a quoted field name", 'export async function POST() {\n  const tier = await resolveEntitlements();\n  return tier["entitlements"].has(F) ? file() : refuse();\n}\n', "by a quoted field name"],
    ["reads the tier in an arrow function at the top of the file", "const allowed = (tier: Answer) => tier.entitlements.has(F);\n\nexport async function POST() {\n  const tier = await resolveEntitlements();\n  if (tier.unreadable) return refuse();\n  return allowed(tier) ? file() : refuse();\n}\n", "outside a function this scan can read"],
  ])("an invented route that %s is refused, because this scan could not vouch for it", (_name, source, expected) => {
    expect(handlerShapeViolation("app/api/invented/route.ts", source)).toContain(expected);
  });

  it("the Stripe webhook reads no tier and takes nothing about one from the request: a message only names a customer (Phase 29, plan 29-04)", () => {
    const WEBHOOK = "app/api/webhooks/stripe/route.ts";
    const route = HANDLER_FILES.find((file) => file.path === WEBHOOK);
    expect(route).toBeDefined();
    // It asks the tier nothing, so it can hand nothing out on one it could not read.
    expect(TIER_READERS.filter(({ path }) => path === WEBHOOK)).toEqual([]);
    expect(handlerShapeViolation(WEBHOOK, route!.source)).toBeNull();
    expect(requestTierViolation(WEBHOOK, route!.source)).toBeNull();
    // The route itself reads nothing from the request: no form, no JSON, no header, no search text. It hands the
    // request whole to the handler, which checks Stripe's signature before reading a word of it.
    const code = codeOnly(route!.source);
    expect(code).not.toMatch(/\brequest\s*\.\s*(?:formData|json|text|headers|url|nextUrl)\b/);
    expect(code.match(/\bhandleStripeWebhook\s*\(\s*request\s*,/g) ?? []).toHaveLength(2);
    // And the same scan does catch a webhook that takes a tier from what it was sent.
    const invented = 'export async function POST(request: Request) {\n  const body = await request.json();\n  return body.tier === "high" ? unlock() : refuse();\n}\n';
    expect(requestTierViolation(WEBHOOK, invented)).toContain("reads tier from the request");
  });

  it("the real serving code stops with a refusal before it looks at what the tier includes", () => {
    const serve = TIER_READERS.find(({ path, fn }) => path === "lib/pro-files/serve.ts" && fn.name === "serveProFile");
    expect(serve).toBeDefined();
    const body = serve!.fn.body;
    const stop = body.search(STOPS_WHEN_UNREADABLE);
    expect(stop).toBeGreaterThanOrEqual(0);
    expect(stop).toBeLessThan(firstTierRead(body));
    // And the real route file reads no tier itself: it hands the one reader to the serving code.
    expect(TIER_READERS.filter(({ path }) => path === "app/api/pro-files/route.ts")).toEqual([]);
  });
});

describe("there is one way to ask, and it is on the server (SRV-02)", () => {
  it("no browser file imports the server's tier file", () => {
    expect(CLIENT_FILES.length).toBeGreaterThan(10);
    expect(CLIENT_IMPORT_OFFENDERS).toEqual([]);
  });

  it("the pure reader's function is named only inside lib/entitlements/ and by the server's tier file", () => {
    expect(READER_OFFENDERS).toEqual([]);
    expect(READER_CALLERS).toEqual(["lib/entitlements-server.ts", "lib/entitlements/reader.ts"]);
  });

  it.each([
    ["a browser component importing the server's tier file", "components/setup/board-rack.tsx", '"use client";\n\nimport { resolveEntitlements } from "@/lib/entitlements-server";\n', clientImportViolation, "is a browser file and imports @/lib/entitlements-server"],
    ["a browser page importing it by a relative path", "app/design/3d/page.tsx", "'use client';\nimport { resolveEntitlements } from '../../../lib/entitlements-server';\n", clientImportViolation, "is a browser file and imports"],
    [
      "a Server Action working out a tier of its own",
      "app/design/actions.ts",
      '"use server";\nimport { entitlementsFor } from "@/lib/entitlements/reader";\nconst mine = entitlementsFor({ record: sent, mode: "on", signedIn: true, view: null, now: new Date() });\n',
      readerCallViolation,
      "app/design/actions.ts names entitlementsFor",
    ],
    [
      "a stand-in importing the pure reader under another name",
      "lib/shop-stand-in-server.ts",
      'import { entitlementsFor as decide } from "./entitlements/reader";\nexport const x = decide;\n',
      readerCallViolation,
      "lib/shop-stand-in-server.ts names entitlementsFor",
    ],
  ])("an invented offender, %s, is caught with a plain sentence", (_name, path, source, judge, expected) => {
    expect(judge(path, source)).toContain(expected);
  });

  it("the server's tier file, the reader's own folder and a comment are let through", () => {
    const call = "export const x = entitlementsFor({ record: null, mode: 'off', signedIn: false, view: null, now: new Date() });\n";
    expect(readerCallViolation("lib/entitlements-server.ts", call)).toBeNull();
    expect(readerCallViolation("lib/entitlements/reader.ts", call)).toBeNull();
    expect(readerCallViolation("lib/brand-server.ts", "// entitlementsFor decides; this file asks resolveEntitlements()\nexport const x = 1;\n")).toBeNull();
    expect(clientImportViolation("app/design/actions.ts", '"use server";\nimport { resolveEntitlements } from "@/lib/entitlements-server";\n')).toBeNull();
  });
});
