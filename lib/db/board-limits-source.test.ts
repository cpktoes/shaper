/**
 * The promise of Phase 28 is in its name: saved-board limits that never take a board away. This file holds that promise
 * in place by reading the code itself (plan 28-11, D-04, D-12; T-28-46, T-28-48).
 *
 * It lists every place the app writes the boards table and what each one may do. A new write, or a new caller of one,
 * fails here until a person adds it to the list with its reason. It also proves that nothing that reacts to a plan
 * changing (the account webhook, the billing files, the entitlement reader and the plan scripts) writes a board or
 * imports anything that can, that every Server Action that makes a board or makes one private asks the limit first, and
 * that saving over, renaming, locking and deleting never do.
 *
 * The files are read with the TypeScript compiler's own parser, so a comment or a word in a string can't stand in for
 * code. What a database does with the guarded statements is `board-writes.test.ts`'s and the race script's job; what the
 * actions answer is the action tests'. This file only asks who writes, and who may.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { handleClerkEvent, type ClerkWebhookDeps } from "@/lib/clerk-webhook";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

const SCHEMA = "lib/db/schema.ts";
const DESIGN_ACTIONS = "app/design/actions.ts";
const ACCOUNT_ACTIONS = "app/actions/account.ts";
const SHOP_ACTIONS = "app/actions/shop.ts";
const BOARD_WRITES = "lib/db/board-writes.ts";
const COPY_COUNT = "lib/db/copy-count.ts";
const SHOP_WRITES = "lib/db/shop-writes.ts";
const ACCOUNT_DELETION = "lib/db/account-deletion.ts";
const CLERK_ROUTE = "app/api/webhooks/clerk/route.ts";
const RACE_SCRIPT = "scripts/check-board-limits.ts";

/** A set of source files by their path from the repository root: the real ones, or a made-up set for a self-test. */
type Repo = ReadonlyMap<string, string>;

/** Every code file that ships or that someone runs: the app, its libraries, its screens and the scripts. */
function readRepo(): Repo {
  const files = new Map<string, string>();
  const add = (full: string) => files.set(relative(REPO_ROOT, full).split(sep).join("/"), readFileSync(full, "utf8"));
  const isCode = (name: string) => /\.(ts|tsx|mjs)$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts");
  const visit = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (name !== "__fixtures__" && name !== "node_modules") visit(full);
      } else if (isCode(name)) add(full);
    }
  };
  for (const dir of ["app", "lib", "components", "scripts"]) visit(join(REPO_ROOT, dir));
  for (const name of readdirSync(REPO_ROOT)) {
    if (isCode(name) && statSync(join(REPO_ROOT, name)).isFile()) add(join(REPO_ROOT, name));
  }
  return files;
}

const parsed = new Map<string, ts.SourceFile>();
function parse(path: string, source: string): ts.SourceFile {
  const key = `${path}\n${source}`;
  let file = parsed.get(key);
  if (!file) {
    const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, kind);
    parsed.set(key, file);
  }
  return file;
}

function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  node.forEachChild((child) => walk(child, visit));
}

/** The repository file an import names, or null for a package. */
function resolveImport(repo: Repo, from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = specifier.slice(2);
  else if (specifier.startsWith(".")) base = join(dirname(from), specifier).split(sep).join("/");
  else return null;
  const tries = [base, `${base}.ts`, `${base}.tsx`, `${base}.mjs`, `${base}/index.ts`, `${base}/index.tsx`];
  return tries.find((candidate) => repo.has(candidate)) ?? null;
}

/** One thing a file takes from another file in the repository at run time. `name` is "*" for the whole module. */
interface Taken {
  from: string;
  name: string;
  local: string;
}

/** What has been read from a set of files already, so each file is walked once. */
function remembered<T>(store: WeakMap<Repo, Map<string, T>>, repo: Repo, key: string, work: () => T): T {
  let kept = store.get(repo);
  if (!kept) store.set(repo, (kept = new Map()));
  if (!kept.has(key)) kept.set(key, work());
  return kept.get(key)!;
}

const imports = new WeakMap<Repo, Map<string, Taken[]>>();
const scans = new WeakMap<Repo, Map<string, { writes: Write[]; handedOn: string[] }>>();

/** Every run-time import of another repository file: static, dynamic (`await import()`) and re-exported. */
function importsOf(repo: Repo, path: string): Taken[] {
  return remembered(imports, repo, path, () => readImports(repo, path));
}

function readImports(repo: Repo, path: string): Taken[] {
  const taken: Taken[] = [];
  const file = parse(path, repo.get(path)!);
  const take = (specifier: ts.Expression, name: string, local: string) => {
    if (!ts.isStringLiteralLike(specifier)) return;
    const from = resolveImport(repo, path, specifier.text);
    if (from !== null) taken.push({ from, name, local });
  };
  walk(file, (node) => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      if (!clause) return take(node.moduleSpecifier, "*", "*");
      if (clause.isTypeOnly) return;
      if (clause.name) take(node.moduleSpecifier, "default", clause.name.text);
      const bindings = clause.namedBindings;
      if (!bindings) return;
      if (ts.isNamespaceImport(bindings)) return take(node.moduleSpecifier, "*", bindings.name.text);
      for (const element of bindings.elements) {
        if (!element.isTypeOnly) take(node.moduleSpecifier, (element.propertyName ?? element.name).text, element.name.text);
      }
      return;
    }
    if (ts.isExportDeclaration(node) && node.moduleSpecifier && !node.isTypeOnly) {
      const clause = node.exportClause;
      if (!clause || !ts.isNamedExports(clause)) return take(node.moduleSpecifier, "*", "*");
      for (const element of clause.elements) {
        if (!element.isTypeOnly) take(node.moduleSpecifier, (element.propertyName ?? element.name).text, element.name.text);
      }
      return;
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      // `const { a, b } = await import("…")` takes those names; any other shape takes the whole module.
      const awaited = ts.isAwaitExpression(node.parent) ? node.parent : node;
      const holder = awaited.parent;
      if (ts.isVariableDeclaration(holder) && ts.isObjectBindingPattern(holder.name)) {
        for (const element of holder.name.elements) {
          const name = element.propertyName ?? element.name;
          if (ts.isIdentifier(name) && ts.isIdentifier(element.name)) take(node.arguments[0], name.text, element.name.text);
        }
      } else take(node.arguments[0], "*", "*");
    }
  });
  return taken;
}

/** The outermost named function a node sits in, or "(top of file)". */
function functionNameOf(node: ts.Node): string {
  let name = "(top of file)";
  for (let at: ts.Node | undefined = node; at; at = at.parent) {
    if (ts.isFunctionDeclaration(at) && at.name) name = at.name.text;
    else if (
      (ts.isArrowFunction(at) || ts.isFunctionExpression(at)) &&
      ts.isVariableDeclaration(at.parent) &&
      ts.isIdentifier(at.parent.name)
    ) {
      name = at.parent.name.text;
    }
  }
  return name;
}

/** One statement that writes the boards table. */
interface Write {
  file: string;
  fn: string;
  verb: "insert" | "update" | "delete";
  /** The columns it names, as the source writes them, or null when it names none this scan can read. */
  columns: Record<string, string> | null;
  node: ts.Node;
}

/** What the table is called in one file: the names bound to it, and the names of the whole schema module. */
function tableNamesIn(repo: Repo, path: string): { tables: Set<string>; schemas: Set<string> } {
  const tables = new Set<string>(path === SCHEMA ? ["models"] : []);
  const schemas = new Set<string>();
  for (const { from, name, local } of importsOf(repo, path)) {
    if (from !== SCHEMA) continue;
    if (name === "models") tables.add(local);
    if (name === "*") schemas.add(local);
  }
  return { tables, schemas };
}

const RAW_WRITE = /\b(insert\s+into|update|delete\s+from|truncate(?:\s+table)?|merge\s+into)\s+(?:only\s+)?(?:"?public"?\.)?"?models\b/i;

/**
 * Every write of the boards table in one file, through the query builder on any connection or through raw statement
 * text, and every place the table itself is handed to something this scan does not know (`handedOn`).
 */
function scanFile(repo: Repo, path: string): { writes: Write[]; handedOn: string[] } {
  return remembered(scans, repo, path, () => readWrites(repo, path));
}

function readWrites(repo: Repo, path: string): { writes: Write[]; handedOn: string[] } {
  const file = parse(path, repo.get(path)!);
  const { tables, schemas } = tableNamesIn(repo, path);
  const isTable = (node: ts.Node): boolean =>
    (ts.isIdentifier(node) && tables.has(node.text)) ||
    (ts.isPropertyAccessExpression(node) &&
      node.name.text === "models" &&
      ts.isIdentifier(node.expression) &&
      schemas.has(node.expression.text));
  const writes: Write[] = [];
  const handedOn: string[] = [];

  /** The object handed to `.set(…)` or `.values(…)` later in the same chain, as column name to source text. */
  const columnsOf = (call: ts.CallExpression, method: string): Record<string, string> | null => {
    for (let at: ts.Node = call; ts.isPropertyAccessExpression(at.parent) && ts.isCallExpression(at.parent.parent); at = at.parent.parent) {
      const next = at.parent.parent as ts.CallExpression;
      if ((at.parent as ts.PropertyAccessExpression).name.text !== method) continue;
      const [value] = next.arguments;
      if (!value || !ts.isObjectLiteralExpression(value)) return null;
      return Object.fromEntries(
        value.properties.map((property) => {
          if (ts.isShorthandPropertyAssignment(property)) return [property.name.text, property.name.text];
          if (ts.isPropertyAssignment(property)) return [property.name.getText(file), property.initializer.getText(file)];
          return [property.getText(file), "?"];
        }),
      );
    }
    return null;
  };

  const rawText = (node: ts.Node): string | null => {
    if (ts.isTemplateExpression(node)) {
      return node.templateSpans.reduce(
        (text, span) => `${text}${isTable(span.expression) ? "models" : "?"}${span.literal.text}`,
        node.head.text,
      );
    }
    return ts.isStringLiteralLike(node) ? node.text : null;
  };

  walk(file, (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text;
      if ((method === "insert" || method === "update" || method === "delete") && node.arguments[0] && isTable(node.arguments[0])) {
        const columns = method === "insert" ? columnsOf(node, "values") : method === "update" ? columnsOf(node, "set") : null;
        writes.push({ file: path, fn: functionNameOf(node), verb: method, columns, node });
      }
    }
    const text = rawText(node);
    const raw = text === null ? null : RAW_WRITE.exec(text);
    if (raw) {
      const word = raw[1].toLowerCase();
      const verb = word.startsWith("insert") ? "insert" : word === "update" || word.startsWith("merge") ? "update" : "delete";
      writes.push({ file: path, fn: functionNameOf(node), verb, columns: null, node });
    }
    // The table handed on as a value: reading from it, writing to it and naming it in a statement are the known ways.
    if (isTable(node) && ts.isCallExpression(node.parent) && node.parent.arguments.includes(node as ts.Expression)) {
      const callee = node.parent.expression;
      const method = ts.isPropertyAccessExpression(callee) ? callee.name.text : callee.getText(file);
      if (!/^(from|insert|update|delete|leftJoin|innerJoin|rightJoin|fullJoin)$/.test(method)) {
        handedOn.push(`${path}: the boards table is handed to ${method}()`);
      }
    }
  });
  return { writes, handedOn };
}

/** Every write in a set of files. */
function writesIn(repo: Repo): Write[] {
  return [...repo.keys()].sort().flatMap((path) => scanFile(repo, path).writes);
}

/** One line of the list, so a scan and the list can be compared as text. */
function siteLine(site: { file: string; fn: string; verb: string; columns: readonly string[] | null }): string {
  const columns = site.columns === null ? "" : ` (${[...site.columns].sort().join(", ")})`;
  return `${site.file} : ${site.fn} : ${site.verb}${columns}`;
}

const lineOfWrite = (write: Write) => siteLine({ ...write, columns: write.columns === null ? null : Object.keys(write.columns) });

/** What a place that writes the boards table is allowed to do. */
type May =
  | "make a board"
  | "change a board's design or name"
  | "lock or unlock a board"
  | "delete a board on its owner's own press"
  | "set a board public or private on its owner's own press"
  | "raise a copy count"
  | "the founder's hide and unhide"
  | "remove an account's boards when the account itself is deleted"
  | "the race proof's own test rows, under an invented owner";

interface Site {
  file: string;
  fn: string;
  verb: "insert" | "update" | "delete";
  columns: readonly string[] | null;
  may: May;
  why: string;
}

/**
 * THE LIST. Every statement in the code that writes the boards table. Adding a line here is a decision: say what the new
 * place may do and why, and check it against D-12 (a plan changing writes nothing).
 */
const BOARD_WRITE_SITES: readonly Site[] = [
  {
    file: DESIGN_ACTIONS,
    fn: "saveModel",
    verb: "insert",
    columns: ["clerkUserId", "isPublic", "name", "snapshot", "startedFromId", "startedFromName"],
    may: "make a board",
    why: "a first save with no limit in force; with one, the guarded insert writes instead",
  },
  {
    file: DESIGN_ACTIONS,
    fn: "saveModel",
    verb: "update",
    columns: ["name", "snapshot", "updatedAt"],
    may: "change a board's design or name",
    why: "Save and autosave over the shaper's own unlocked board; never counted (D-04)",
  },
  {
    file: DESIGN_ACTIONS,
    fn: "renameModel",
    verb: "update",
    columns: ["name", "snapshot", "updatedAt"],
    may: "change a board's design or name",
    why: "Rename; the name inside the design is kept the same as the name beside it",
  },
  {
    file: DESIGN_ACTIONS,
    fn: "duplicateModel",
    verb: "insert",
    columns: ["clerkUserId", "isPublic", "locked", "name", "snapshot"],
    may: "make a board",
    why: "Duplicate with no limit in force; with one, the guarded insert writes instead",
  },
  {
    file: DESIGN_ACTIONS,
    fn: "deleteModel",
    verb: "delete",
    columns: null,
    may: "delete a board on its owner's own press",
    why: "Delete, confirmed on the rack; a locked board is left",
  },
  {
    file: DESIGN_ACTIONS,
    fn: "setModelLocked",
    verb: "update",
    columns: ["locked"],
    may: "lock or unlock a board",
    why: "the Lock row of the board's menu",
  },
  {
    file: DESIGN_ACTIONS,
    fn: "setModelPublic",
    verb: "update",
    columns: ["isPublic"],
    may: "set a board public or private on its owner's own press",
    why: "the Shop row of the board's menu; the one place a saved board can become public",
  },
  {
    file: ACCOUNT_ACTIONS,
    fn: "importMyDesigns",
    verb: "insert",
    columns: ["clerkUserId", "id", "isPublic", "locked", "name", "snapshot"],
    may: "make a board",
    why: "Import my designs keeping the file's id, with no limit in force",
  },
  {
    file: ACCOUNT_ACTIONS,
    fn: "importMyDesigns",
    verb: "insert",
    columns: ["clerkUserId", "isPublic", "locked", "name", "snapshot"],
    may: "make a board",
    why: "Import my designs under a new id, with no limit in force",
  },
  {
    file: BOARD_WRITES,
    fn: "guardedBoardInsert",
    verb: "insert",
    columns: null,
    may: "make a board",
    why: "the one insert used while a limit is in force: it writes only while there is room",
  },
  {
    file: BOARD_WRITES,
    fn: "guardedCopyBump",
    verb: "update",
    columns: ["copyCount"],
    may: "raise a copy count",
    why: "a Shop copy that landed counts once on its original",
  },
  {
    file: BOARD_WRITES,
    fn: "guardedGoPrivate",
    verb: "update",
    columns: ["isPublic"],
    may: "set a board public or private on its owner's own press",
    why: "Make Private while a limit is in force: private only, never public",
  },
  {
    file: COPY_COUNT,
    fn: "copyCountIncrement",
    verb: "update",
    columns: ["copyCount"],
    may: "raise a copy count",
    why: "a Shop copy's count on its original, with no limit in force",
  },
  {
    file: SHOP_WRITES,
    fn: "hideModelById",
    verb: "update",
    columns: ["hiddenAt"],
    may: "the founder's hide and unhide",
    why: "the founder takes a board out of the Shop; it stays its owner's",
  },
  {
    file: SHOP_WRITES,
    fn: "hideModelById",
    verb: "update",
    columns: ["startedFromName"],
    may: "the founder's hide and unhide",
    why: "copies of a hidden board stop naming it",
  },
  {
    file: SHOP_WRITES,
    fn: "unhideModelById",
    verb: "update",
    columns: ["hiddenAt"],
    may: "the founder's hide and unhide",
    why: "the founder puts a hidden board back",
  },
  {
    file: ACCOUNT_DELETION,
    fn: "accountDeletionStatements",
    verb: "delete",
    columns: null,
    may: "remove an account's boards when the account itself is deleted",
    why: "Delete my account, and Clerk's signed user.deleted message",
  },
  {
    file: RACE_SCRIPT,
    fn: "main",
    verb: "delete",
    columns: null,
    may: "the race proof's own test rows, under an invented owner",
    why: "removes every row the proof made, on the development database only",
  },
  {
    file: RACE_SCRIPT,
    fn: "main",
    verb: "insert",
    columns: null,
    may: "the race proof's own test rows, under an invented owner",
    why: "the boards the Make Private race changes",
  },
  {
    file: RACE_SCRIPT,
    fn: "main",
    verb: "insert",
    columns: ["clerkUserId", "id", "isPublic", "name", "snapshot"],
    may: "the race proof's own test rows, under an invented owner",
    why: "the one original the copy-count step copies",
  },
];

/**
 * Who may call each exported function that writes a board, directly or through another. A new caller is a new place a
 * board is written from, so it fails until it is added here.
 */
const WRITER_CALLERS: Readonly<Record<string, readonly string[]>> = {
  [`${DESIGN_ACTIONS}#saveModel`]: ["components/design/design-store.tsx"],
  [`${DESIGN_ACTIONS}#renameModel`]: ["components/design/board-name-tab.tsx", "components/setup/board-rack.tsx"],
  [`${DESIGN_ACTIONS}#duplicateModel`]: ["components/setup/board-rack.tsx"],
  [`${DESIGN_ACTIONS}#deleteModel`]: ["components/setup/board-rack.tsx"],
  [`${DESIGN_ACTIONS}#setModelLocked`]: ["components/design/save-button.tsx", "components/setup/board-rack.tsx"],
  [`${DESIGN_ACTIONS}#setModelPublic`]: ["components/setup/board-rack.tsx"],
  [`${ACCOUNT_ACTIONS}#importMyDesigns`]: ["components/account/import-designs-section.tsx"],
  [`${ACCOUNT_ACTIONS}#deleteMyAccount`]: ["components/account/your-data-page.tsx"],
  [`${SHOP_ACTIONS}#hideModel`]: ["components/shop/shop-preview-dialog.tsx"],
  [`${SHOP_ACTIONS}#unhideModel`]: ["components/setup/board-rack.tsx", "components/shop/shop-preview-dialog.tsx"],
  [`${BOARD_WRITES}#guardedBoardInsert`]: [ACCOUNT_ACTIONS, DESIGN_ACTIONS, RACE_SCRIPT],
  [`${BOARD_WRITES}#guardedCopyBump`]: [DESIGN_ACTIONS, RACE_SCRIPT],
  [`${BOARD_WRITES}#guardedGoPrivate`]: [DESIGN_ACTIONS, RACE_SCRIPT],
  [`${COPY_COUNT}#copyCountIncrement`]: [DESIGN_ACTIONS],
  [`${SHOP_WRITES}#hideModelById`]: [SHOP_ACTIONS],
  [`${SHOP_WRITES}#unhideModelById`]: [SHOP_ACTIONS],
  [`${ACCOUNT_DELETION}#accountDeletionStatements`]: [],
  [`${ACCOUNT_DELETION}#deleteAccountData`]: [ACCOUNT_ACTIONS, CLERK_ROUTE],
};

type Fn = ts.FunctionDeclaration | ts.ArrowFunction | ts.FunctionExpression;

/** The top-level functions of one file, declared or held in a `const`, with whether each is exported. */
function functionsOf(repo: Repo, path: string): { name: string; exported: boolean; node: Fn }[] {
  type Found = { name: string; exported: boolean; node: Fn };
  const exported = (node: ts.Declaration) => (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Export) !== 0;
  return parse(path, repo.get(path)!).statements.flatMap((node): Found[] => {
    if (ts.isFunctionDeclaration(node)) return node.name && node.body ? [{ name: node.name.text, exported: exported(node), node }] : [];
    if (!ts.isVariableStatement(node)) return [];
    return node.declarationList.declarations.flatMap((held): Found[] => {
      const fn = held.initializer;
      if (!ts.isIdentifier(held.name) || !fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return [];
      return [{ name: held.name.text, exported: exported(held), node: fn }];
    });
  });
}

/** Every identifier a node uses as code. */
function namesUsed(node: ts.Node): Set<string> {
  const names = new Set<string>();
  walk(node, (child) => {
    if (ts.isIdentifier(child)) names.add(child.text);
  });
  return names;
}

/**
 * The exported functions of server and library code that write a board, themselves or by using one that does, as
 * `file#name`. Screens are left out: a screen that calls an action writes nothing itself, and who calls each writer is
 * listed by file below, screens included.
 */
function writingExports(repo: Repo): string[] {
  const writing = new Set(writesIn(repo).map((write) => `${write.file}#${write.fn}`));
  const files = [...repo.keys()]
    .filter((path) => !path.endsWith(".tsx"))
    .map((path) => ({ path, functions: functionsOf(repo, path), taken: importsOf(repo, path) }));
  for (let grew = true; grew; ) {
    grew = false;
    for (const { path, functions, taken } of files) {
      for (const { name, node } of functions) {
        if (writing.has(`${path}#${name}`)) continue;
        const used = namesUsed(node);
        const reaches =
          taken.some((one) => writing.has(`${one.from}#${one.name}`) && used.has(one.local)) ||
          functions.some((other) => other.name !== name && used.has(other.name) && writing.has(`${path}#${other.name}`));
        if (reaches) {
          writing.add(`${path}#${name}`);
          grew = true;
        }
      }
    }
  }
  return files
    .flatMap(({ path, functions }) => functions.filter((fn) => fn.exported).map((fn) => `${path}#${fn.name}`))
    .filter((key) => writing.has(key))
    .sort();
}

/** The files that import one export (or its whole module). */
function callersOf(repo: Repo, key: string): string[] {
  const [file, name] = key.split("#");
  return [...repo.keys()]
    .filter((path) => path !== file && importsOf(repo, path).some((t) => t.from === file && (t.name === name || t.name === "*")))
    .sort();
}

/** The files that react to a plan changing: every file under these folders, and these files by name. */
const PLAN_REACTOR_FOLDERS = ["app/api/webhooks/", "lib/billing/", "lib/entitlements/"];
const PLAN_REACTOR_FILES = [
  "lib/entitlements-server.ts",
  "lib/clerk-webhook.ts",
  "scripts/move-hand-marks.ts",
  // Phase 30 (plan 30-05): the early users' script. A plan the old Pro tag gave ending at the launch moment is one more
  // road to a lower plan, and it writes no board (D-07).
  "scripts/mark-early-users.ts",
  "scripts/stripe-catalog.ts",
  "scripts/stripe-test-checkout.ts",
  // Phase 29 (plan 29-01): the actions that start a checkout and read a plan back from Stripe, and the one file that
  // writes what Stripe says to the account record. A plan starting or ending never touches a board.
  "app/actions/billing.ts",
  "lib/db/billing-writes.ts",
];
const planReactorsIn = (repo: Repo) =>
  [...repo.keys()].filter((path) => PLAN_REACTOR_FILES.includes(path) || PLAN_REACTOR_FOLDERS.some((f) => path.startsWith(f))).sort();

/** Every file with a write in it that one file can reach by following its imports, itself included. */
function writersReachedFrom(repo: Repo, start: string): string[] {
  const writers = new Set(writesIn(repo).map((write) => write.file));
  const seen = new Set<string>([start]);
  for (const path of seen) for (const { from } of importsOf(repo, path)) seen.add(from);
  return [...seen].filter((path) => writers.has(path)).sort();
}

/**
 * The one thing a plan reactor may reach: the account webhook's delete. It runs for Clerk's `user.deleted` message alone,
 * which is an account being deleted and not a plan changing.
 */
const ALLOWED_REACH: Readonly<Record<string, readonly string[]>> = { [CLERK_ROUTE]: [ACCOUNT_DELETION] };

/** What a plan reactor reaches that it must not, one line each. */
function reactorOffences(repo: Repo): string[] {
  return planReactorsIn(repo).flatMap((path) =>
    writersReachedFrom(repo, path)
      .filter((writer) => !(ALLOWED_REACH[path] ?? []).includes(writer))
      .map((writer) => `${path} can write a board: it reaches ${writer}`),
  );
}

/** Every part of the limit that a write could reach for. */
const LIMIT_PARTS = [
  "requireEntitlements",
  "resolveEntitlements",
  "limitsInForce",
  "newBoardRefusal",
  "goingPrivateRefusal",
  "roomOf",
  "boardCounts",
  "ownerLock",
  "guardedBoardInsert",
  "guardedCopyBump",
  "guardedGoPrivate",
  "standInNewBoardRefusal",
  "standInGoingPrivateRefusal",
];

/** The Server Actions that make a board or make one private, found from their writes. */
function boardMakingActions(repo: Repo): { key: string; node: Fn; file: string }[] {
  const writes = writesIn(repo);
  return [...repo.keys()]
    .filter((path) => /^\s*(\/\*[\s\S]*?\*\/\s*)?["']use server["']/.test(repo.get(path)!))
    .flatMap((path) =>
      functionsOf(repo, path)
        .filter((fn) => fn.exported)
        .filter(({ name, node }) => {
          const used = namesUsed(node);
          if (used.has("guardedBoardInsert") || used.has("guardedGoPrivate")) return true;
          return writes.some(
            (write) =>
              write.file === path &&
              write.fn === name &&
              (write.verb === "insert" || (write.verb === "update" && !["true", undefined].includes(write.columns?.isPublic))),
          );
        })
        .map(({ name, node }) => ({ key: `${path}#${name}`, node, file: path })),
    );
}

/** The calls of a named function inside a node. */
function callsOf(node: ts.Node, name: string): ts.CallExpression[] {
  const calls: ts.CallExpression[] = [];
  walk(node, (child) => {
    if (ts.isCallExpression(child) && ts.isIdentifier(child.expression) && child.expression.text === name) calls.push(child);
  });
  return calls;
}

/** True when a guarded statement is sent in a batch behind the owner's lock. */
function behindTheLock(call: ts.CallExpression): boolean {
  const array = call.parent;
  if (!ts.isArrayLiteralExpression(array) || !ts.isCallExpression(array.parent)) return false;
  const [first, second] = array.elements;
  const batch = array.parent.expression;
  return (
    ts.isPropertyAccessExpression(batch) &&
    batch.name.text === "batch" &&
    second === call &&
    ts.isCallExpression(first) &&
    ts.isIdentifier(first.expression) &&
    first.expression.text === "ownerLock"
  );
}

/** The only two ways a limited branch may be asked for. One more condition would let a board slip past the limit. */
const LIMITED_CONDITIONS = ["limits !== null", "limits !== null && room !== null"];

/** The limited blocks of a function that always leave: by returning, or by going to the next board. */
function limitedBranches(node: ts.Node): ts.IfStatement[] {
  const branches: ts.IfStatement[] = [];
  walk(node, (child) => {
    if (!ts.isIfStatement(child) || !LIMITED_CONDITIONS.includes(child.expression.getText())) return;
    if (!ts.isBlock(child.thenStatement)) return;
    const last = child.thenStatement.statements.at(-1);
    if (last && (ts.isReturnStatement(last) || ts.isContinueStatement(last))) branches.push(child);
  });
  return branches;
}

/** What takes a board away. An action that makes boards may never use one, to make room or for any other reason. */
const TAKES_A_BOARD_AWAY = ["deleteModel", "deleteAccountData", "deleteMyAccount", "accountDeletionStatements", "hideModel", "hideModelById"];

/**
 * What is wrong with the account webhook's one allowed delete, one line each. The route may only hand it to the handler,
 * once, and the handler may only use it once, below the line that turns every message but `user.deleted` away.
 */
function accountDeleteOffences(routeSource: string, handlerSource: string): string[] {
  const offences: string[] = [];
  const route = parse("route.ts", routeSource);
  let named = 0;
  walk(route, (node) => {
    if (ts.isIdentifier(node) && node.text === "deleteAccountData") named += 1;
  });
  const [call, ...more] = callsOf(route, "deleteAccountData");
  const property = call?.parent.parent;
  const handedOver =
    call !== undefined &&
    ts.isArrowFunction(call.parent) &&
    ts.isPropertyAssignment(property) &&
    property.name.getText() === "deleteAccountData" &&
    ts.isCallExpression(property.parent.parent) &&
    property.parent.parent.expression.getText() === "handleClerkWebhook";
  // Its import, the property it is handed over as, and the one call.
  if (!handedOver || more.length > 0 || named !== 3) offences.push("the route does more with the account delete than hand it to the handler");

  const uses: number[] = [];
  const turnedAway: number[] = [];
  walk(parse("handler.ts", handlerSource), (node) => {
    if (ts.isPropertyAccessExpression(node) && node.name.text === "deleteAccountData") uses.push(node.getStart());
    if (!ts.isIfStatement(node) || node.expression.getText() !== 'event.type !== "user.deleted"' || !ts.isBlock(node.thenStatement)) return;
    const last = node.thenStatement.statements.at(-1);
    if (last && ts.isReturnStatement(last)) turnedAway.push(node.getEnd());
  });
  if (uses.length !== 1 || !turnedAway.some((end) => end < uses[0])) {
    offences.push("the handler can delete an account's boards for a message other than user.deleted");
  }
  return offences;
}

/** What is wrong with how one board-making action holds to the limit, one line each. */
function limitOffences(action: { key: string; node: Fn; file: string }, writes: Write[]): string[] {
  const offences: string[] = [];
  const say = (words: string) => offences.push(`${action.key} ${words}`);
  const body = action.node.getText();
  if (!/const entitlements = await requireEntitlements\(\);/.test(body)) say("does not ask requireEntitlements()");
  const asked = callsOf(action.node, "limitsInForce");
  if (asked.length === 0) say("never asks limitsInForce");
  for (const call of asked) {
    if (call.arguments.map((argument) => argument.getText()).join(", ") !== "entitlements") {
      say(`hands limitsInForce something other than the reader's answer: ${call.getText()}`);
    }
  }
  const used = namesUsed(action.node);
  for (const name of TAKES_A_BOARD_AWAY) if (used.has(name)) say(`uses ${name}, which takes a board away`);
  const guarded = [...callsOf(action.node, "guardedBoardInsert"), ...callsOf(action.node, "guardedGoPrivate")];
  if (guarded.length === 0) say("writes through no guarded statement");
  if (guarded.some((call) => !behindTheLock(call))) say("sends a guarded statement without the owner's lock in front of it");
  // Today's plain statements still run with no limit in force, so each must stand after a limited branch that leaves.
  const branches = limitedBranches(action.node);
  const [file, fn] = action.key.split("#");
  for (const write of writes.filter((w) => w.file === file && w.fn === fn)) {
    if (write.verb !== "insert" && !(write.verb === "update" && write.columns && "isPublic" in write.columns)) continue;
    const at = write.node.getStart();
    if (!branches.some((branch) => branch.getEnd() < at)) say(`has a plain ${write.verb} that can run while a limit is in force`);
  }
  return offences;
}

const REPO = readRepo();
const WRITES = writesIn(REPO);

/** The statements of a named function in a real file. */
function functionIn(path: string, name: string): Fn {
  const found = functionsOf(REPO, path).find((fn) => fn.name === name);
  if (!found) throw new Error(`no ${name} in ${path}`);
  return found.node;
}

describe("every place a board is written is on the list", () => {
  it("no statement writes the boards table that the list does not name, and none on the list is gone", () => {
    const found = WRITES.map(lineOfWrite).sort();
    const listed = BOARD_WRITE_SITES.map(siteLine).sort();
    const unlisted = [...found];
    for (const line of listed) if (unlisted.includes(line)) unlisted.splice(unlisted.indexOf(line), 1);
    expect(unlisted, "a board is written somewhere the list does not name: add it to BOARD_WRITE_SITES with its reason").toEqual([]);
    expect(found, "the list names a write that is no longer there").toEqual(listed);
  });

  it("each listed place says why, and only the listed files write boards", () => {
    for (const site of BOARD_WRITE_SITES) expect(site.why.length, siteLine(site)).toBeGreaterThan(10);
    expect([...new Set(WRITES.map((write) => write.file))].sort()).toEqual(
      [ACCOUNT_ACTIONS, ACCOUNT_DELETION, BOARD_WRITES, COPY_COUNT, DESIGN_ACTIONS, RACE_SCRIPT, SHOP_WRITES].sort(),
    );
  });

  it("the table is never handed to something this scan does not know", () => {
    expect([...REPO.keys()].flatMap((path) => scanFile(REPO, path).handedOn)).toEqual([]);
  });

  it("no insert writes over a board that is already there", () => {
    for (const write of WRITES.filter((w) => w.verb === "insert")) {
      // The whole chain the statement starts, or the statement text itself.
      let chain = write.node;
      while (ts.isPropertyAccessExpression(chain.parent) || (ts.isCallExpression(chain.parent) && chain.parent.expression === chain)) {
        chain = chain.parent;
      }
      expect(chain.getText(), lineOfWrite(write)).not.toMatch(/onConflictDoUpdate|do update/i);
    }
  });

  it("every exported function that writes a board is called only from the files listed for it", () => {
    expect(writingExports(REPO), "a new exported function writes a board: list it and its callers").toEqual(
      Object.keys(WRITER_CALLERS)
        .concat(`${CLERK_ROUTE}#POST`)
        .sort(),
    );
    for (const [key, callers] of Object.entries(WRITER_CALLERS)) {
      expect(callersOf(REPO, key), `${key} is called from somewhere new`).toEqual([...callers].sort());
    }
  });
});

describe("nothing that reacts to a plan changing can write a board (D-12)", () => {
  it("the webhook, the billing files, the entitlement reader and the plan scripts are all read", () => {
    const reactors = planReactorsIn(REPO);
    expect(reactors).toEqual(expect.arrayContaining([CLERK_ROUTE, ...PLAN_REACTOR_FILES]));
    expect(reactors.filter((path) => path.startsWith("lib/billing/")).length).toBeGreaterThan(2);
    expect(reactors.filter((path) => path.startsWith("lib/entitlements/")).length).toBeGreaterThan(2);
  });

  it("none of them writes, hides, publishes or deletes a board, or imports anything that can", () => {
    expect(reactorOffences(REPO)).toEqual([]);
  });

  it("the account delete is handed to the webhook's handler once, and used once, after every other message has left", () => {
    expect(accountDeleteOffences(REPO.get(CLERK_ROUTE)!, REPO.get("lib/clerk-webhook.ts")!)).toEqual([]);
  });

  it("the account webhook's one delete is for an account that is deleted, not for a plan that changed", async () => {
    const deleted: string[] = [];
    // Phase 29 (plan 29-07): the handler ends the account's plan at Stripe before the delete. It is its own dependency.
    const plansEnded: string[] = [];
    const deps: ClerkWebhookDeps = {
      signingSecretSet: true,
      verify: async () => {
        throw new Error("not used");
      },
      endPlan: async (id) => {
        plansEnded.push(id);
      },
      deleteAccountData: async (id) => {
        deleted.push(id);
        return { boards: 0, settings: 0, savedBlanks: 0, ratings: 0, entitlements: 0, proFileEvents: 0, planChoices: 0, emailAnswers: 0 };
      },
      notifySignUp: async () => "sent",
      log: () => {},
    };
    const event = (type: string) => ({ type, data: { id: "user_made-up-shaper" } }) as never;
    for (const type of ["user.updated", "subscription.updated", "subscription.deleted", "subscriptionItem.canceled", "subscriptionItem.ended"]) {
      await handleClerkEvent(event(type), deps);
      expect(deleted, type).toEqual([]);
      expect(plansEnded, type).toEqual([]);
    }
    await handleClerkEvent(event("user.deleted"), deps);
    expect(deleted).toEqual(["user_made-up-shaper"]);
    expect(plansEnded).toEqual(["user_made-up-shaper"]);
  });

  // Phase 29 (plan 29-07): Clerk's own deletion now ends the account's paid plan first. That gave the route billing's
  // files to import, and the handler one more thing it is handed. Neither may be a new way to a board.
  it("ending a plan first gives the account webhook no new way to a board: its reach is still the account delete alone", () => {
    expect(writersReachedFrom(REPO, CLERK_ROUTE)).toEqual([ACCOUNT_DELETION]);
    // The route is seen reaching billing, so the line above is about the route as it stands today.
    const reached = importsOf(REPO, CLERK_ROUTE).map((target) => target.from);
    expect(reached).toEqual(expect.arrayContaining(["lib/billing/end-plan.ts", "lib/billing/server-deps.ts", "lib/db/billing-writes.ts", "lib/account/account-data.ts"]));
    // And nothing the plan step itself reaches can write a board, the pure step it shares with Delete my account included.
    for (const path of ["lib/billing/end-plan.ts", "lib/billing/server-deps.ts", "lib/db/billing-writes.ts", "lib/account/account-data.ts"]) {
      expect(writersReachedFrom(REPO, path), path).toEqual([]);
    }
  });

  it("the plan step is handed to the handler as its own property, never the delete under another name, and is used once, between the line that turns other messages away and the delete", () => {
    const route = parse("route.ts", REPO.get(CLERK_ROUTE)!);
    const handed: ts.PropertyAssignment[] = [];
    walk(route, (node) => {
      if (!ts.isPropertyAssignment(node) || node.name.getText() !== "endPlan") return;
      if (ts.isCallExpression(node.parent.parent) && node.parent.parent.expression.getText() === "handleClerkWebhook") handed.push(node);
    });
    expect(handed).toHaveLength(1);
    expect(handed[0].getText()).not.toMatch(/deleteAccountData|\bdb\b/);
    expect(handed[0].getText()).toMatch(/endPlanOfAccount\(/);

    const uses: number[] = [];
    const deletes: number[] = [];
    const turnedAway: number[] = [];
    walk(parse("handler.ts", REPO.get("lib/clerk-webhook.ts")!), (node) => {
      if (ts.isPropertyAccessExpression(node) && node.name.text === "endPlan") uses.push(node.getStart());
      if (ts.isPropertyAccessExpression(node) && node.name.text === "deleteAccountData") deletes.push(node.getStart());
      if (!ts.isIfStatement(node) || node.expression.getText() !== 'event.type !== "user.deleted"' || !ts.isBlock(node.thenStatement)) return;
      const last = node.thenStatement.statements.at(-1);
      if (last && ts.isReturnStatement(last)) turnedAway.push(node.getEnd());
    });
    expect(uses).toHaveLength(1);
    expect(deletes).toHaveLength(1);
    expect(turnedAway).toHaveLength(1);
    expect(turnedAway[0]).toBeLessThan(uses[0]);
    expect(uses[0]).toBeLessThan(deletes[0]);
  });
});

describe("a new board and a new private board ask the limit; nothing else does (D-04)", () => {
  const actions = boardMakingActions(REPO);

  it("the Server Actions that make a board or make one private are these four", () => {
    expect(actions.map((action) => action.key).sort()).toEqual(
      [
        `${ACCOUNT_ACTIONS}#importMyDesigns`,
        `${DESIGN_ACTIONS}#duplicateModel`,
        `${DESIGN_ACTIONS}#saveModel`,
        `${DESIGN_ACTIONS}#setModelPublic`,
      ].sort(),
    );
  });

  it("each hands limitsInForce the reader's answer as it stands, and writes through the guarded statement while it applies", () => {
    expect(actions.flatMap((action) => limitOffences(action, WRITES))).toEqual([]);
  });

  it.each(["renameModel", "setModelLocked", "deleteModel"])("%s names none of the limit's parts", (name) => {
    const used = namesUsed(functionIn(DESIGN_ACTIONS, name));
    expect(LIMIT_PARTS.filter((part) => used.has(part))).toEqual([]);
  });

  it("saving over a saved board names none of them: everything after saveModel's first-save branch", () => {
    const statements = [...(functionIn(DESIGN_ACTIONS, "saveModel").body as ts.Block).statements];
    const firstSave = statements.findIndex((s) => ts.isIfStatement(s) && s.expression.getText() === "modelId === null");
    expect(firstSave).toBeGreaterThan(0);
    const saveOver = statements.slice(firstSave + 1);
    const used = new Set(saveOver.flatMap((statement) => [...namesUsed(statement)]));
    // The cut really is the save-over: it holds the update of a saved board.
    expect(saveOver.some((statement) => /db\.update\(models\)/.test(statement.getText()))).toBe(true);
    expect(LIMIT_PARTS.filter((part) => used.has(part))).toEqual([]);
  });
});

describe("only the owner's own press publishes, and only the founder hides", () => {
  it("a saved board can be set public in one function: setModelPublic", () => {
    const canPublish = WRITES.filter((w) => w.verb === "update" && w.columns && "isPublic" in w.columns && w.columns.isPublic !== "false");
    expect(canPublish.map((w) => `${w.file}#${w.fn}`)).toEqual([`${DESIGN_ACTIONS}#setModelPublic`]);
    expect(callersOf(REPO, `${DESIGN_ACTIONS}#setModelPublic`)).toEqual(["components/setup/board-rack.tsx"]);
  });

  it("the hidden mark is written only by the founder's own Shop writes", () => {
    const hides = WRITES.filter((w) => w.columns && "hiddenAt" in w.columns && w.file !== RACE_SCRIPT);
    expect(hides.map((w) => `${w.file}#${w.fn}`).sort()).toEqual([`${SHOP_WRITES}#hideModelById`, `${SHOP_WRITES}#unhideModelById`]);
    for (const [action, write] of [
      ["hideModel", "hideModelById"],
      ["unhideModel", "unhideModelById"],
    ]) {
      const body = functionIn(SHOP_ACTIONS, action).getText();
      const refusal = body.indexOf("if (!isFounderClaims(sessionClaims)) return");
      expect(refusal, `${action} does not check for the founder`).toBeGreaterThan(0);
      expect(body.indexOf(`await ${write}(`), `${action} writes before the founder check`).toBeGreaterThan(refusal);
    }
  });
});

describe("the detectors catch an offender and pass a clean file", () => {
  const made = (files: Record<string, string>): Repo => new Map([[SCHEMA, "export const models = {};"], ...Object.entries(files)]);
  const WEBHOOK = "app/api/webhooks/billing/route.ts";

  it("a webhook that writes the table is caught, by the builder, by an alias, by the whole schema and by raw text", () => {
    const offenders = [
      `import { db } from "@/lib/db/client"; import { models } from "@/lib/db/schema";
       export async function POST() { await db.update(models).set({ isPublic: true }); }`,
      `import { models as boards } from "@/lib/db/schema";
       export async function POST(tx: any) { await tx.delete(boards); }`,
      `import * as schema from "@/lib/db/schema";
       export async function POST(tx: any) { await tx.insert(schema.models).values({ name: "x" }); }`,
      `import { sql } from "drizzle-orm"; import { models } from "@/lib/db/schema";
       export async function POST(tx: any) { await tx.execute(sql\`update \${models} set is_public = true\`); }`,
      `export async function POST(tx: any) { await tx.execute('delete from "models"'); }`,
    ];
    for (const source of offenders) {
      expect(reactorOffences(made({ [WEBHOOK]: source })), source).toEqual([`${WEBHOOK} can write a board: it reaches ${WEBHOOK}`]);
    }
  });

  it("a webhook that only imports something that writes is caught, however long the way", () => {
    const repo = made({
      [WEBHOOK]: `import { drop } from "@/lib/plan-change"; export const POST = () => drop();`,
      "lib/plan-change.ts": `export async function drop() { const { hide } = await import("./hide"); await hide(); }`,
      "lib/hide.ts": `import { models } from "@/lib/db/schema"; export async function hide(db: any) { await db.update(models).set({ hiddenAt: 1 }); }`,
    });
    expect(reactorOffences(repo)).toEqual([`${WEBHOOK} can write a board: it reaches lib/hide.ts`]);
    expect(writingExports(repo)).toContain("lib/plan-change.ts#drop");
  });

  it("a clean webhook passes: it reads boards, writes another table and takes only a type from a writer", () => {
    const repo = made({
      [WEBHOOK]: `import type { Gone } from "@/lib/hide"; import { models, plans } from "@/lib/db/schema";
        /* db.delete(models) in a comment is not code */
        export async function POST(db: any) { await db.select().from(models); await db.update(plans).set({ tier: "low" }); }`,
      "lib/hide.ts": `import { models } from "@/lib/db/schema"; export type Gone = number; export async function hide(db: any) { await db.delete(models); }`,
    });
    expect(reactorOffences(repo)).toEqual([]);
    expect(writesIn(repo).map(lineOfWrite)).toEqual(["lib/hide.ts : hide : delete"]);
  });

  it("the table handed to an unknown helper is caught", () => {
    const repo = made({ "lib/x.ts": `import { models } from "@/lib/db/schema"; export const run = () => wipe(models);` });
    expect(scanFile(repo, "lib/x.ts").handedOn).toEqual(["lib/x.ts: the boards table is handed to wipe()"]);
  });

  it("an action that makes a board without asking the limit is caught, and one that asks passes", () => {
    const head = `"use server"; import { models } from "@/lib/db/schema";`;
    const careless = made({ "app/x.ts": `${head} export async function copy(db: any) { await db.insert(models).values({ name: "x" }); }` });
    const [action] = boardMakingActions(careless);
    expect(limitOffences(action, writesIn(careless))).toEqual([
      "app/x.ts#copy does not ask requireEntitlements()",
      "app/x.ts#copy never asks limitsInForce",
      "app/x.ts#copy writes through no guarded statement",
      "app/x.ts#copy has a plain insert that can run while a limit is in force",
    ]);
    const careful = made({
      "app/x.ts": `${head} export async function copy(db: any) {
        const entitlements = await requireEntitlements();
        const limits = limitsInForce(entitlements);
        if (limits !== null) { await db.batch([ownerLock(db, "o"), guardedBoardInsert(db, {}, limits)]); return; }
        await db.insert(models).values({ name: "x" });
      }`,
    });
    expect(limitOffences(boardMakingActions(careful)[0], writesIn(careful))).toEqual([]);
  });

  it("an action that slips past the limit, or takes a board away to make room, is caught", () => {
    const action = (condition: string, extra = "") =>
      made({
        "app/x.ts": `"use server"; import { models } from "@/lib/db/schema"; export const copy = async (db: any) => {
          const entitlements = await requireEntitlements();
          const limits = limitsInForce(entitlements); ${extra}
          if (${condition}) { await db.batch([ownerLock(db, "o"), guardedBoardInsert(db, {}, limits)]); return; }
          await db.insert(models).values({ name: "x" });
        };`,
      });
    const offences = (repo: Repo) => boardMakingActions(repo).flatMap((one) => limitOffences(one, writesIn(repo)));
    expect(offences(action("limits !== null"))).toEqual([]);
    expect(offences(action("limits !== null && !isCopy"))).toEqual(["app/x.ts#copy has a plain insert that can run while a limit is in force"]);
    expect(offences(action("limits !== null", "await deleteModel(oldest);"))).toEqual(["app/x.ts#copy uses deleteModel, which takes a board away"]);
  });

  it("an exported arrow function that reaches a writer is found", () => {
    const repo = made({
      "app/x.ts": `import { drop } from "@/lib/drop"; export const makeRoom = async () => { await drop(); };`,
      "lib/drop.ts": `import { models } from "@/lib/db/schema"; export async function drop(db: any) { await db.delete(models); }`,
    });
    expect(writingExports(repo)).toEqual(["app/x.ts#makeRoom", "lib/drop.ts#drop"]);
  });

  it("a second use of the account delete is caught, in the route and in the handler", () => {
    const route = REPO.get(CLERK_ROUTE)!;
    const handler = REPO.get("lib/clerk-webhook.ts")!;
    const inRoute = route.replace("  return handleClerkWebhook(", '  if (request.headers.get("x-plan")) await deleteAccountData(db, "x");\n  return handleClerkWebhook(');
    const inHandler = handler.replace(
      '  if (event.type !== "user.deleted") {',
      '  if (event.type.startsWith("subscription")) await deps.deleteAccountData("x");\n  if (event.type !== "user.deleted") {',
    );
    expect(inRoute).not.toBe(route);
    expect(inHandler).not.toBe(handler);
    expect(accountDeleteOffences(inRoute, handler)).toHaveLength(1);
    expect(accountDeleteOffences(route, inHandler)).toHaveLength(1);
  });

  it("the real repository is being read: the schema, the actions and the script are in it", () => {
    for (const path of [SCHEMA, DESIGN_ACTIONS, ACCOUNT_ACTIONS, RACE_SCRIPT, CLERK_ROUTE]) {
      expect(existsSync(join(REPO_ROOT, path)), path).toBe(true);
      expect(REPO.has(path), path).toBe(true);
    }
  });
});
