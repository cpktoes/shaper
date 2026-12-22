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
      '"use server";\nimport { entitlementsFor } from "@/lib/entitlements/reader";\nconst mine = entitlementsFor({ record: sent, switchOn: true, view: null, now: new Date() });\n',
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
    const call = "export const x = entitlementsFor({ record: null, switchOn: false, view: null, now: new Date() });\n";
    expect(readerCallViolation("lib/entitlements-server.ts", call)).toBeNull();
    expect(readerCallViolation("lib/entitlements/reader.ts", call)).toBeNull();
    expect(readerCallViolation("lib/brand-server.ts", "// entitlementsFor decides; this file asks resolveEntitlements()\nexport const x = 1;\n")).toBeNull();
    expect(clientImportViolation("app/design/actions.ts", '"use server";\nimport { resolveEntitlements } from "@/lib/entitlements-server";\n')).toBeNull();
  });
});
