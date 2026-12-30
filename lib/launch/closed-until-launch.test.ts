import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SWITCH_MODES, entitlementsFor, switchMode, type AccountRecord } from "@/lib/entitlements/reader";
import { launchNoticeAt } from "./launch-day";

/**
 * NOTHING CAN BE BOUGHT BEFORE PLANS START (Phase 31, plan 31-05; LAUNCH-03, D-07; T-31-40, T-31-41).
 *
 * The pricing page opens to be read before launch day, and the thank-you email links to it. It draws no buying button,
 * but a button is not what sells a plan: a billing action on the server is, and anyone who can reach the site can call
 * one by hand. So this file holds the server's own refusal, and holds the launch day away from it.
 *
 * 1. **Every door is on a list.** Each action `app/actions/billing.ts` exports is on one of the two lists below: the
 *    doors that can start or change a purchase, and the doors that cannot. A new action on neither fails here by name.
 * 2. **Every buying door refuses first.** Each one answers that payment is not open when the server says plans are
 *    not on, before it calls anything but "who is asking" and "are plans on".
 * 3. **Closed means the switch.** What those doors ask is the server's own answer to whether plans are on (the
 *    go-live switch), and names nothing of the launch day.
 * 4. **The setting opens nothing.** No billing action, nothing under `lib/billing` or `lib/entitlements`, and neither
 *    of the two server readers beside them imports the launch day's reader or any file under `lib/launch`, directly or
 *    through another file.
 * 5. **A notice showing means payment closed.** Plans are on only when the switch is exactly on and the site is not
 *    a Preview, and the launch notice shows only when it is told plans are not on. So there is no state in which the
 *    page to be read is drawn while a door is open.
 * 6. **The doors, called.** Every action is called for a signed-in account with the switch off, at interim and on a
 *    Preview, whatever the launch day holds. Each answers that payment is not open, and nothing asks for Stripe's client.
 *
 * The billing code is read as TypeScript reads it, so a sentence in a comment can never trip a rule, and each detector
 * is tried on a made-up offender before it is trusted. The launch setting's name is put together from two parts, so
 * this file is not a second place it stands whole (`launch-day-source.test.ts`).
 *
 * This file changes no billing code. If a rule here finds a door without its refusal, that is a finding for the
 * founder, not something to patch around.
 */

// ---------------------------------------------------------------------------------------------------------------------------
// The two lists. Every new billing action goes on exactly one.
// ---------------------------------------------------------------------------------------------------------------------------

/** The doors that can start or change a purchase, each with what it does. Each must refuse first while plans are not on. */
const BUYING_DOORS: Readonly<Record<string, string>> = {
  startCheckout: "starts a first purchase: it stores the shaper's yes and opens Stripe's payment page",
  moveUpOffer: "the first step of a move up: it asks Stripe what the caller's plan can change to and answers the words to agree to",
  startMoveUp: "starts the change to the higher plan: it stores the yes and opens Stripe's page for that change",
  openPortal: "opens Stripe's own page for the caller's plan, where a plan is cancelled, a card is changed and an owed bill is paid",
};

/** The doors that cannot, each with one plain line saying why. */
const OTHER_DOORS: Readonly<Record<string, string>> = {
  refreshMyPlan: "It reads back what Stripe already holds for the caller's own customer. It takes no plan, price or yes, and opens no page.",
  myPlanStamp: "It answers a short text of what plan the caller holds, from their own record. It asks nothing of Stripe and writes nothing.",
  readMyPlan: "It answers the one view the Your plan page draws, from the caller's own record. It takes nothing from the browser and opens no page.",
};

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const ACTIONS = "app/actions/billing.ts";
const THIS_TEST = "lib/launch/closed-until-launch.test.ts";
const LAUNCH_READER = "lib/launch-day-server.ts";
const LAUNCH_FOLDER = "lib/launch/";
const SETTING = ["SHAPER", "LAUNCH_DAY"].join("_");

const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");
const parse = (source: string) => ts.createSourceFile("file.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);

// ---------------------------------------------------------------------------------------------------------------------------
// Reading the actions file
// ---------------------------------------------------------------------------------------------------------------------------

type Fn = ts.FunctionDeclaration | ts.ArrowFunction | ts.FunctionExpression;

interface ActionsFile {
  /** Every function the file declares at its top level, by name. */
  functions: Map<string, Fn>;
  /** Every value the file exports: in a `"use server"` file each one is an action a browser can call. */
  actions: string[];
  /** Where each imported name comes from. */
  importedFrom: Map<string, string>;
}

const isExported = (node: ts.Node) => ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);

function readActionsFile(source: string): ActionsFile {
  const functions = new Map<string, Fn>();
  const actions: string[] = [];
  const importedFrom = new Map<string, string>();
  for (const statement of parse(source).statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const named = statement.importClause?.namedBindings;
      if (named && ts.isNamedImports(named)) for (const element of named.elements) importedFrom.set(element.name.text, statement.moduleSpecifier.text);
    } else if (ts.isFunctionDeclaration(statement)) {
      const name = statement.name?.text ?? "default";
      functions.set(name, statement);
      if (isExported(statement)) actions.push(name);
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) continue;
        const made = declaration.initializer;
        if (made && (ts.isArrowFunction(made) || ts.isFunctionExpression(made))) functions.set(declaration.name.text, made);
        if (isExported(statement)) actions.push(declaration.name.text);
      }
    } else if (ts.isExportDeclaration(statement) && !statement.isTypeOnly) {
      // `export { a, b as c }`, and `export * from`, which hands on a whole file's worth at once.
      if (statement.exportClause && ts.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) if (!element.isTypeOnly) actions.push(element.name.text);
      } else actions.push(`everything from ${statement.moduleSpecifier?.getText() ?? "another file"}`);
    } else if (ts.isExportAssignment(statement)) actions.push("default");
  }
  return { functions, actions, importedFrom };
}

/** What is wrong with the two lists for these actions, in plain sentences. None when every action is on exactly one. */
function listProblems(actions: readonly string[], buying: readonly string[], others: readonly string[]): string[] {
  const said: string[] = [];
  for (const name of actions) {
    const onBuying = buying.includes(name);
    const onOthers = others.includes(name);
    if (!onBuying && !onOthers) {
      said.push(
        `${name} is a billing action on neither list. Every new billing action must be put on one list or the other in ${THIS_TEST}: ` +
          "the doors that can start or change a purchase, which must answer that payment is not open before anything else, " +
          "or the doors that cannot, with one plain line saying why. That is what keeps a plan from being bought before plans start.",
      );
    }
    if (onBuying && onOthers) said.push(`${name} is on both lists: a door either can start or change a purchase or it cannot`);
  }
  for (const name of [...buying, ...others]) {
    if (!actions.includes(name)) said.push(`${name} is on a list and is no longer a billing action: take it off, or put its new name on`);
  }
  return said;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Reading one door
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * The three ways the actions file asks the server whether plans are on, and the part of each answer that says so:
 * `paymentIsOpen()` is the answer itself, `buyerOnRecord()` carries it as `open`, `requireEntitlements()` as `live`.
 */
const ASKS: Readonly<Record<string, string | null>> = { paymentIsOpen: null, buyerOnRecord: "open", requireEntitlements: "live" };

/** What a function may call before its refusal, beside asking the switch. */
interface Rule {
  mayComeFirst: readonly string[];
  /** True where the refusal may be the Your plan page's own "not open" view. */
  viewCounts?: boolean;
}

/** Every call and every `new` inside a node, in the order written, with where each starts. */
function callsIn(node: ts.Node): { name: string; at: number }[] {
  const found: { name: string; at: number }[] = [];
  const visit = (child: ts.Node) => {
    if (ts.isCallExpression(child) || ts.isNewExpression(child)) found.push({ name: child.expression.getText(), at: child.getStart() });
    ts.forEachChild(child, visit);
  };
  visit(node);
  return found.sort((a, b) => a.at - b.at);
}

/** Every name a function keeps the switch's answer under, with which question gave it and where it was asked. */
function answersIn(fn: Fn): Map<string, { asked: string; at: number }> {
  const kept = new Map<string, { asked: string; at: number }>();
  const askedBy = (value: ts.Expression | undefined): string | null => {
    const call = value && ts.isAwaitExpression(value) ? value.expression : null;
    if (!call || !ts.isCallExpression(call) || !ts.isIdentifier(call.expression) || call.arguments.length > 0) return null;
    return Object.hasOwn(ASKS, call.expression.text) ? call.expression.text : null;
  };
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      const asked = askedBy(node.initializer);
      if (asked) kept.set(node.name.text, { asked, at: node.getStart() });
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left)) {
      const asked = askedBy(node.right);
      if (asked) kept.set(node.left.text, { asked, at: node.getStart() });
    }
    ts.forEachChild(node, visit);
  };
  visit(fn);
  return kept;
}

/** The parts of a condition joined by "or": when any one of them is true, the whole is. A part joined by "and" stays whole. */
function eitherOf(condition: ts.Expression): ts.Expression[] {
  if (ts.isParenthesizedExpression(condition)) return eitherOf(condition.expression);
  if (ts.isBinaryExpression(condition) && condition.operatorToken.kind === ts.SyntaxKind.BarBarToken) return [...eitherOf(condition.left), ...eitherOf(condition.right)];
  return [condition];
}

/** True for `!open`, `!buyer.open` and `!held.live`, where the name holds the switch's answer asked before `before`. */
function saysClosed(part: ts.Expression, answers: Map<string, { asked: string; at: number }>, before: number): boolean {
  if (!ts.isPrefixUnaryExpression(part) || part.operator !== ts.SyntaxKind.ExclamationToken) return false;
  const tested = part.operand;
  const [name, field] = ts.isIdentifier(tested) ? [tested.text, null] : ts.isPropertyAccessExpression(tested) && ts.isIdentifier(tested.expression) ? [tested.expression.text, tested.name.text] : [null, null];
  if (name === null) return false;
  const answer = answers.get(name);
  return answer !== undefined && answer.at < before && ASKS[answer.asked] === field;
}

const isKind = (value: ts.Expression, kind: string) =>
  ts.isObjectLiteralExpression(value) &&
  value.properties.some((property) => ts.isPropertyAssignment(property) && property.name.getText() === "kind" && ts.isStringLiteralLike(property.initializer) && property.initializer.text === kind);

/** True when a statement does nothing but return the answer that payment is not open. */
function answersNotOpen(statement: ts.Statement, viewCounts: boolean): boolean {
  const only = ts.isBlock(statement) && statement.statements.length === 1 ? statement.statements[0] : statement;
  if (!ts.isReturnStatement(only) || !only.expression) return false;
  const value = only.expression;
  if (isKind(value, "not-open")) return true;
  // The Your plan page's view of the same answer: `fixedPlanView("not-open")`.
  return (
    viewCounts &&
    ts.isCallExpression(value) &&
    value.expression.getText() === "fixedPlanView" &&
    value.arguments.length === 1 &&
    ts.isStringLiteralLike(value.arguments[0]) &&
    value.arguments[0].text === "not-open"
  );
}

/** Where a function's refusal stands: its first top-level `if` that answers "not open" whenever the switch says closed. */
function refusalIn(fn: Fn, rule: Rule): ts.IfStatement | null {
  if (!fn.body || !ts.isBlock(fn.body)) return null;
  const answers = answersIn(fn);
  for (const statement of fn.body.statements) {
    if (!ts.isIfStatement(statement) || !answersNotOpen(statement.thenStatement, rule.viewCounts === true)) continue;
    if (eitherOf(statement.expression).some((part) => saysClosed(part, answers, statement.getStart()))) return statement;
  }
  return null;
}

/** The line a node starts on, counted from 1. */
const lineOf = (node: ts.Node) => node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;

/** What is wrong with one function's refusal, as a plain sentence, or null when it refuses first. */
function refusalProblem(name: string, fn: Fn, rule: Rule): string | null {
  const refusal = refusalIn(fn, rule);
  if (refusal === null) return `${name} never answers that payment is not open when the server says plans are not on`;
  const before = refusal.getStart();
  const early = callsIn(fn)
    .filter((call) => call.at < before && !rule.mayComeFirst.includes(call.name) && !Object.hasOwn(ASKS, call.name))
    .map((call) => call.name);
  if (early.length > 0) return `${name} calls ${[...new Set(early)].join(", ")} before it answers that payment is not open`;
  // An answer that sends the browser somewhere is never written above the refusal either.
  let sends = false;
  const visit = (node: ts.Node) => {
    if (ts.isObjectLiteralExpression(node) && node.getStart() < before && isKind(node, "go")) sends = true;
    ts.forEachChild(node, visit);
  };
  visit(fn);
  return sends ? `${name} answers an address to go to before it answers that payment is not open` : null;
}

/** The function a door hands a caller with no session to (`if (!userId) return standIn(...)`), or null for none. */
function handoffOf(fn: Fn): string | null {
  if (!fn.body || !ts.isBlock(fn.body)) return null;
  for (const statement of fn.body.statements) {
    if (!ts.isIfStatement(statement) || statement.expression.getText() !== "!userId") continue;
    const only = ts.isBlock(statement.thenStatement) && statement.thenStatement.statements.length === 1 ? statement.thenStatement.statements[0] : statement.thenStatement;
    if (ts.isReturnStatement(only) && only.expression && ts.isCallExpression(only.expression) && ts.isIdentifier(only.expression.expression)) return only.expression.expression.text;
  }
  return null;
}

/** Every identifier in a function, as written. */
function namesIn(fn: Fn): string[] {
  const names: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node)) names.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(fn);
  return names;
}

/** What a door may call before its refusal: who is asking, and the stand-in it hands a caller with no session to. */
const doorRule = (fn: Fn, viewCounts = false): Rule => ({ mayComeFirst: ["auth", ...(handoffOf(fn) ? [handoffOf(fn)!] : []), ...(viewCounts ? ["fixedPlanView"] : [])], viewCounts });
/** What a stand-in may call before its refusal: whether the browser suite's stand-in is in play at all. */
const standInRule = (viewCounts = false): Rule => ({ mayComeFirst: ["billingStandInForRequest", ...(viewCounts ? ["fixedPlanView"] : [])], viewCounts });

// ---------------------------------------------------------------------------------------------------------------------------
// Following imports
// ---------------------------------------------------------------------------------------------------------------------------

/** Every file a source imports, exports from or loads lazily, as written. */
function importsOf(source: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) found.push(node.moduleSpecifier.text);
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText() === "require")) {
      const [target] = node.arguments;
      if (target && ts.isStringLiteralLike(target)) found.push(target.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(parse(source));
  return found;
}

/** A way of reading a file by its repository path: its text, or null when there is no such file. */
type ReadFile = (path: string) => string | null;

/** The repository file an import names, or null for a package. */
function fileOf(from: string, specifier: string, readFile: ReadFile): string | null {
  const base = specifier.startsWith("@/") ? specifier.slice(2) : specifier.startsWith(".") ? posix.normalize(posix.join(posix.dirname(from), specifier)) : null;
  if (base === null) return null;
  return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((path) => readFile(path) !== null) ?? null;
}

const isLaunchFile = (path: string) => path === LAUNCH_READER || path.startsWith(LAUNCH_FOLDER);

/**
 * Every way from these files to the launch day's code, through however many files, each as "a → b → c". The walk also
 * answers how many files it reached, so a walk that reached nothing can be told from one that found nothing.
 */
function waysToLaunch(starts: readonly string[], readFile: ReadFile): { ways: string[]; reached: number } {
  const cameFrom = new Map<string, string | null>();
  const queue: [string, string | null][] = starts.map((start) => [start, null]);
  const ways: string[] = [];
  while (queue.length > 0) {
    const [path, from] = queue.shift()!;
    if (cameFrom.has(path)) continue;
    cameFrom.set(path, from);
    if (isLaunchFile(path)) {
      const chain = [path];
      for (let at = from; at !== null; at = cameFrom.get(at) ?? null) chain.unshift(at);
      ways.push(chain.join(" → "));
      continue;
    }
    const source = readFile(path);
    if (source === null) continue;
    for (const specifier of importsOf(source)) {
      const next = fileOf(path, specifier, readFile);
      if (next !== null && !cameFrom.has(next)) queue.push([next, path]);
    }
  }
  return { ways, reached: cameFrom.size };
}

const onDisk: ReadFile = (path) => {
  const full = join(REPO_ROOT, path);
  return existsSync(full) && statSync(full).isFile() ? readFileSync(full, "utf8") : null;
};

/** Every source file under a folder that is not a test or a test's fixture, as repository paths. */
function sourcesUnder(folder: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(REPO_ROOT, folder))) {
    const path = `${folder}/${name}`;
    if (statSync(join(REPO_ROOT, path)).isDirectory()) {
      if (name !== "__fixtures__") out.push(...sourcesUnder(path));
    } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out.sort();
}

/** The files that decide what can be bought and what a shaper holds. */
const MONEY_FILES = [ACTIONS, ...sourcesUnder("lib/billing"), ...sourcesUnder("lib/entitlements"), "lib/entitlements-server.ts", "lib/early-user-server.ts"];

// ---------------------------------------------------------------------------------------------------------------------------
// The made-up offenders
// ---------------------------------------------------------------------------------------------------------------------------

const MADE_UP = readActionsFile(`
"use server";
import { paymentIsOpen } from "./somewhere";
export type Answer = { kind: string };

/** Refuses first, as a door should. */
export async function refusesFirst(plan: unknown) {
  const { userId } = await auth();
  if (!userId) return pretend(plan);
  let open: boolean;
  try {
    open = await paymentIsOpen();
  } catch {
    return { kind: "try-again" };
  }
  if (!open) return { kind: "not-open" };
  const deps = billingDepsForServer();
  return startCheckoutFor(deps, { plan });
}

/** Sells with no refusal at all. */
export async function sellsWithNoRefusal(plan: unknown) {
  const { userId } = await auth();
  if (!userId) return { kind: "sign-in" };
  // if (!open) return { kind: "not-open" }; a comment is not a refusal
  const deps = billingDepsForServer();
  return startCheckoutFor(deps, { plan });
}

/** Reaches Stripe, then refuses. */
export async function reachesStripeFirst(plan: unknown) {
  const { userId } = await auth();
  const deps = billingDepsForServer();
  const buyer = await buyerOnRecord();
  if (!buyer.open) return { kind: "not-open" };
  return startCheckoutFor(deps, { plan });
}

/** Refuses only when something else is true as well. */
export const refusesOnlySometimes = async (plan: unknown, agreed: unknown) => {
  const held = await requireEntitlements();
  if (!held.live && agreed !== true) return { kind: "not-open" };
  return startCheckoutFor(billingDepsForServer(), { plan });
};

/** Asks the launch day, not the switch. */
export async function asksTheLaunchDay(plan: unknown) {
  const open = await launchDayHasCome();
  if (!open) return { kind: "not-open" };
  return startCheckoutFor(billingDepsForServer(), { plan });
}

/** Tests the wrong part of the answer. */
export async function testsTheWrongPart(plan: unknown) {
  const buyer = await buyerOnRecord();
  if (!buyer.early) return { kind: "not-open" };
  return startCheckoutFor(billingDepsForServer(), { plan });
}

/** Sends the browser on before it refuses. */
export async function sendsThenRefuses(agreed: unknown) {
  const open = await paymentIsOpen();
  if (agreed === true) return { kind: "go", url: "https://example.com/pay" };
  if (!open) return { kind: "not-open" };
  return { kind: "try-again" };
}

async function pretend(plan: unknown) {
  return { kind: "sign-in", plan };
}
export { pretend as handedOnUnderANewName };
`);

const madeUp = (name: string) => MADE_UP.functions.get(name)!;

// ---------------------------------------------------------------------------------------------------------------------------
// 1 to 4: the source
// ---------------------------------------------------------------------------------------------------------------------------

const REAL = readActionsFile(read(ACTIONS));
const door = (name: string): Fn => {
  const fn = REAL.functions.get(name);
  if (!fn) throw new Error(`${ACTIONS} has no function named ${name}`);
  return fn;
};

describe("1. every billing action is on one of the two lists", () => {
  it("the reader sees a file's actions, however they are exported, and none of its types", () => {
    expect(MADE_UP.actions).toEqual([
      "refusesFirst",
      "sellsWithNoRefusal",
      "reachesStripeFirst",
      "refusesOnlySometimes",
      "asksTheLaunchDay",
      "testsTheWrongPart",
      "sendsThenRefuses",
      "handedOnUnderANewName",
    ]);
    expect(readActionsFile('export * from "./more-actions";\nexport default async function () {}\n').actions).toEqual(['everything from "./more-actions"', "default"]);
  });

  it("an action on neither list is named, and told where it must go", () => {
    const said = listProblems(["startCheckout", "giveAwayAPlan"], ["startCheckout"], []);
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("giveAwayAPlan is a billing action on neither list");
    expect(said[0]).toContain("Every new billing action must be put on one list or the other");
    expect(listProblems(["a"], ["a"], ["a"])).toEqual(["a is on both lists: a door either can start or change a purchase or it cannot"]);
    expect(listProblems(["a"], ["a"], ["gone"])).toEqual(["gone is on a list and is no longer a billing action: take it off, or put its new name on"]);
    expect(listProblems(["a", "b"], ["a"], ["b"])).toEqual([]);
  });

  it("the real file's actions are read, and each is on exactly one list", () => {
    expect(REAL.actions.length).toBeGreaterThanOrEqual(7);
    expect(listProblems(REAL.actions, Object.keys(BUYING_DOORS), Object.keys(OTHER_DOORS))).toEqual([]);
  });

  it("every door on the second list says why it cannot start or change a purchase", () => {
    for (const [name, why] of Object.entries({ ...BUYING_DOORS, ...OTHER_DOORS })) expect(why.length, name).toBeGreaterThan(40);
  });
});

describe("2. every buying door refuses first", () => {
  it("the detector passes a door that refuses first, and names each kind of door that does not", () => {
    expect(refusalProblem("refusesFirst", madeUp("refusesFirst"), doorRule(madeUp("refusesFirst")))).toBeNull();
    const said = (name: string) => refusalProblem(name, madeUp(name), doorRule(madeUp(name)));
    expect(said("sellsWithNoRefusal")).toBe("sellsWithNoRefusal never answers that payment is not open when the server says plans are not on");
    expect(said("reachesStripeFirst")).toBe("reachesStripeFirst calls billingDepsForServer before it answers that payment is not open");
    expect(said("refusesOnlySometimes")).toBe("refusesOnlySometimes never answers that payment is not open when the server says plans are not on");
    expect(said("asksTheLaunchDay")).toBe("asksTheLaunchDay never answers that payment is not open when the server says plans are not on");
    expect(said("testsTheWrongPart")).toBe("testsTheWrongPart never answers that payment is not open when the server says plans are not on");
    expect(said("sendsThenRefuses")).toBe("sendsThenRefuses answers an address to go to before it answers that payment is not open");
  });

  it("a stand-in may not be called before the refusal unless it is the one the door hands a caller with no session to", () => {
    expect(handoffOf(madeUp("refusesFirst"))).toBe("pretend");
    expect(handoffOf(madeUp("sellsWithNoRefusal"))).toBeNull();
    expect(refusalProblem("refusesFirst", madeUp("refusesFirst"), { mayComeFirst: ["auth"] })).toBe("refusesFirst calls pretend before it answers that payment is not open");
  });

  for (const name of Object.keys(BUYING_DOORS)) {
    it(`${name}: answers that payment is not open before it calls anything but who is asking and whether plans are on`, () => {
      const fn = door(name);
      expect(refusalProblem(name, fn, doorRule(fn))).toBeNull();
      // And the refusal stands above the first line that reaches for Stripe's client, a checkout or a stored yes.
      const refusal = refusalIn(fn, doorRule(fn))!;
      const reaching = callsIn(fn).filter((call) => /Stripe|Deps|For$|countedFor/.test(call.name));
      expect(reaching.length, `${name} reaches for Stripe somewhere`).toBeGreaterThan(0);
      for (const call of reaching) expect(call.at, `${call.name} in ${name}`).toBeGreaterThan(refusal.getEnd());
    });

    it(`${name}: the stand-in it hands a caller with no session to refuses first too`, () => {
      const handoff = handoffOf(door(name));
      expect(handoff, `${name} hands a caller with no session on`).not.toBeNull();
      expect(REAL.actions, `${handoff} is not itself an action`).not.toContain(handoff);
      expect(refusalProblem(handoff!, door(handoff!), standInRule())).toBeNull();
    });
  }

  it("the real file with a buying door's refusal taken out is caught, door by door", () => {
    const source = read(ACTIONS);
    for (const name of Object.keys(BUYING_DOORS)) {
      const refusal = refusalIn(door(name), doorRule(door(name)))!;
      const without = readActionsFile(source.slice(0, refusal.getStart()) + source.slice(refusal.getEnd())).functions.get(name)!;
      expect(refusalProblem(name, without, doorRule(without))).toBe(`${name} never answers that payment is not open when the server says plans are not on`);
    }
  });

  it("the doors that cannot buy are closed while plans are not on as well, each before anything else", () => {
    for (const name of Object.keys(OTHER_DOORS)) {
      const fn = door(name);
      expect(refusalProblem(name, fn, doorRule(fn, true)), name).toBeNull();
      const handoff = handoffOf(fn);
      expect(handoff, name).not.toBeNull();
      expect(refusalProblem(handoff!, door(handoff!), standInRule(true)), handoff!).toBeNull();
    }
  });

  it("where each buying door's refusal stands today", () => {
    // Read from the file, never typed: the summary of this plan quotes these lines.
    const lines = Object.fromEntries(Object.keys(BUYING_DOORS).map((name) => [name, lineOf(refusalIn(door(name), doorRule(door(name)))!)]));
    for (const [name, line] of Object.entries(lines)) expect(read(ACTIONS).split("\n")[line - 1], name).toContain('return { kind: "not-open" }');
  });
});

describe("3. closed means the go-live switch, and nothing of the launch day", () => {
  it("paymentIsOpen is the server's own answer that plans are on, and nothing else", () => {
    const fn = door("paymentIsOpen");
    expect(callsIn(fn).map((call) => call.name)).toEqual(["requireEntitlements"]);
    expect(fn.body!.getText().replace(/\s+/g, " ")).toBe("{ return (await requireEntitlements()).live; }");
  });

  it("the buyer's record says open by that same answer, and nothing else", () => {
    const fn = door("buyerOnRecord");
    expect(callsIn(fn).map((call) => call.name).sort()).toEqual(["entitlementsOrThrow", "resolveEntitlements"]);
    const body = fn.body!.getText().replace(/\s+/g, " ");
    expect(body).toContain("const resolved = await resolveEntitlements();");
    expect(body).toContain("open: entitlementsOrThrow(resolved).live,");
  });

  it("both ask the one reader of the switch, and neither names anything of a launch", () => {
    for (const asked of ["requireEntitlements", "resolveEntitlements", "entitlementsOrThrow"]) expect(REAL.importedFrom.get(asked), asked).toBe("@/lib/entitlements-server");
    for (const name of ["paymentIsOpen", "buyerOnRecord"]) expect(namesIn(door(name)).filter((word) => /launch/i.test(word)), name).toEqual([]);
    // The detector for that does see such a name.
    expect(namesIn(madeUp("asksTheLaunchDay")).filter((word) => /launch/i.test(word))).toEqual(["asksTheLaunchDay", "launchDayHasCome"]);
  });

  it("the reader of the switch decides by the switch's own setting and Vercel's environment", () => {
    const reader = read("lib/entitlements-server.ts");
    expect(reader).toContain("return switchMode(process.env.SHAPER_TIERS_LIVE, process.env.VERCEL_ENV);");
    expect(reader).toContain("const mode = tiersLive();");
    expect(reader).toContain("entitlements: entitlementsFor({ record, mode, signedIn, view, now }),");
  });
});

describe("4. the launch day's setting opens nothing", () => {
  it("the walk starts from the real money files and follows their imports", () => {
    expect(MONEY_FILES.length).toBeGreaterThan(30);
    expect(MONEY_FILES).toEqual(expect.arrayContaining([ACTIONS, "lib/billing/checkout.ts", "lib/billing/move-up.ts", "lib/billing/stripe-client.ts", "lib/entitlements/reader.ts"]));
    expect(waysToLaunch(MONEY_FILES, onDisk).reached).toBeGreaterThan(MONEY_FILES.length + 20);
  });

  it("the detector finds the launch reader behind a file, behind two, loaded lazily, and through the alias", () => {
    const files: Record<string, string> = {
      "lib/billing/direct.ts": 'import { resolveLaunchNotice } from "@/lib/launch-day-server";\n',
      "lib/billing/behind.ts": 'import { helper } from "./helper";\n',
      "lib/billing/helper.ts": 'export { dayOf } from "../shared/days";\n',
      "lib/shared/days.ts": 'import { launchNoticeAt } from "../launch/launch-day";\n',
      "lib/billing/lazy.ts": 'export async function later() { return import("../launch-day-server"); }\n',
      "lib/billing/clean.ts": '// import "@/lib/launch-day-server" in a comment opens nothing\nimport thing from "a-package";\nimport { cents } from "./prices";\n',
      "lib/billing/prices.ts": "export const cents = 1;\n",
      "lib/launch-day-server.ts": "export const resolveLaunchNotice = 1;\n",
      "lib/launch/launch-day.ts": "export const launchNoticeAt = 1;\n",
    };
    const pretend: ReadFile = (path) => files[path] ?? null;
    expect(waysToLaunch(["lib/billing/direct.ts"], pretend).ways).toEqual(["lib/billing/direct.ts → lib/launch-day-server.ts"]);
    expect(waysToLaunch(["lib/billing/behind.ts"], pretend).ways).toEqual(["lib/billing/behind.ts → lib/billing/helper.ts → lib/shared/days.ts → lib/launch/launch-day.ts"]);
    expect(waysToLaunch(["lib/billing/lazy.ts"], pretend).ways).toEqual(["lib/billing/lazy.ts → lib/launch-day-server.ts"]);
    expect(waysToLaunch(["lib/billing/clean.ts"], pretend)).toEqual({ ways: [], reached: 2 });
  });

  it("no billing action, billing file or entitlements file reaches the launch day's reader or any file under lib/launch", () => {
    expect(waysToLaunch(MONEY_FILES, onDisk).ways).toEqual([]);
  });

  it("none of them names the setting either", () => {
    expect(read(LAUNCH_READER)).toContain(SETTING);
    expect(MONEY_FILES.filter((path) => read(path).includes(SETTING))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------------
// 5: the two rules side by side
// ---------------------------------------------------------------------------------------------------------------------------

const NOW = new Date("2026-12-30T20:00:00Z");
const DAY_AHEAD = "2098-06-15";
const DAY_PAST = "2026-01-15";
const DAY_MS = 24 * 60 * 60 * 1000;

/** Accounts as the database could hold them, with nothing, a gift, a paid plan and an early user's launch moment. */
const RECORDS: readonly (AccountRecord | null)[] = [
  null,
  { grantTier: "high", grantEndsAt: null },
  { grantTier: null, grantEndsAt: null, paidTier: "low", paidStatus: "active", paidPeriodEnd: new Date(NOW.getTime() + 20 * DAY_MS) },
  { grantTier: null, grantEndsAt: null, foundingLaunchAt: new Date(NOW.getTime() - 5 * DAY_MS) },
];

describe("5. a launch notice showing means payment is closed", () => {
  const SETTINGS = [undefined, "", "0", "1", " 1", "1 ", "true", "on", "interim", "INTERIM", "interim "];
  const PLACES = [undefined, "", "production", "preview", "development"];

  it("plans are on only when the switch is exactly on and the site is not a Preview", () => {
    expect([...SWITCH_MODES]).toEqual(["off", "interim", "on"]);
    for (const setting of SETTINGS) {
      for (const place of PLACES) {
        const mode = switchMode(setting, place);
        expect(mode === "on", `${String(setting)} on ${String(place)}`).toBe(setting === "1" && place !== "preview");
        for (const record of RECORDS) {
          for (const signedIn of [false, true]) {
            const { live } = entitlementsFor({ record, mode, signedIn, view: null, now: NOW });
            expect(live, `${String(setting)} on ${String(place)}`).toBe(mode === "on");
          }
        }
      }
    }
  });

  it("the notice shows only when it is told plans are not on, so the page to be read is never drawn beside an open door", () => {
    for (const mode of SWITCH_MODES) {
      for (const record of RECORDS) {
        for (const signedIn of [false, true]) {
          // What a door asks, and what the pricing page and the notice are told, is this one answer.
          const { live } = entitlementsFor({ record, mode, signedIn, view: null, now: NOW });
          for (const day of [DAY_AHEAD, DAY_PAST, undefined, "2098-6-15"]) {
            const notice = launchNoticeAt(day, live, NOW);
            if (notice.kind !== "none") expect(live, `${mode}, ${String(day)}`).toBe(false);
            if (live) expect(notice.kind, `${mode}, ${String(day)}`).toBe("none");
          }
        }
      }
    }
    // And the comparison is not empty: with plans not on, a real day does show.
    expect(launchNoticeAt(DAY_AHEAD, false, NOW).kind).toBe("dated");
    expect(launchNoticeAt(DAY_PAST, false, NOW).kind).toBe("soon");
    expect(launchNoticeAt(DAY_AHEAD, true, NOW).kind).toBe("none");
  });

  it("the launch day's reader asks that same answer first, and tells the rule plans are not on only after it", () => {
    const reader = read(LAUNCH_READER);
    expect(reader).toContain("if ((await resolveEntitlements()).entitlements.live) return NO_LAUNCH_NOTICE;");
    expect(reader.indexOf("entitlements.live) return NO_LAUNCH_NOTICE;")).toBeLessThan(reader.indexOf("return launchNoticeAt(day, false, new Date());"));
    expect(reader.indexOf("return launchNoticeAt(day, false, new Date());")).toBeGreaterThan(0);
  });
});

describe("the pricing page takes the launch day's road only while plans are not on, and asks nothing about the reader on it (T-31-43)", () => {
  const page = read("app/pricing/page.tsx");
  const ASKS_THE_NOTICE = "const toRead = entitlements.live ? null : wordsToRead(await resolveLaunchNotice());";
  const DRAWS_FOR_NOBODY = "if (toRead !== null) return <PricingFrame model={buildPricingModel()} currentTier={null} toRead={toRead} />;";
  const ASKS_ABOUT_THE_READER = "await Promise.all([resolveEarlyUser(), resolvePaidPrice()]);";

  it("it asks for the notice only when plans are not on", () => {
    expect(page).toContain(ASKS_THE_NOTICE);
    expect(page.split("resolveLaunchNotice()").length - 1, "the page and its tab title each ask once").toBe(2);
  });

  it("the page to be read is built with no shaper, marks no plan as the reader's, and is sent before the reader's price or reward is asked for", () => {
    const [notice, nobody, reader] = [ASKS_THE_NOTICE, DRAWS_FOR_NOBODY, ASKS_ABOUT_THE_READER].map((line) => page.indexOf(line));
    expect(notice).toBeGreaterThan(0);
    expect(nobody).toBeGreaterThan(notice);
    expect(reader).toBeGreaterThan(nobody);
    // Each of the two questions about the reader is asked in that one place, below the return.
    for (const asked of ["resolveEarlyUser()", "resolvePaidPrice()"]) expect(page.split(asked).length - 1, asked).toBe(1);
  });
});

// ---------------------------------------------------------------------------------------------------------------------------
// 6: the doors, called
// ---------------------------------------------------------------------------------------------------------------------------

/** Who is asking, and from where. Clerk's session and the request are fakes: nothing here dials Clerk. */
const request = vi.hoisted(() => ({ userId: "user_before_launch" as string | null, origin: "https://www.shaperassistant.com" }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId: request.userId, sessionClaims: null })) }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => undefined })),
  headers: vi.fn(async () => ({ get: (name: string) => (name.toLowerCase() === "origin" ? request.origin : null) })),
}));

/** The account's record: the one read, answered by a fake, so nothing dials the database. */
const account = vi.hoisted(() => ({ read: vi.fn<(clerkId: string) => Promise<unknown>>(async () => null) }));
vi.mock("@/lib/db/queries", () => ({ readAccountEntitlement: account.read, readPaidPlanFacts: vi.fn(async () => null) }));

/**
 * The three places the actions get anything of Stripe's from: the billing dependencies and the two clients. Each is a
 * spy that answers "no key here", so nothing is ever sent, and a door that so much as asks for one is seen.
 */
const stripe = vi.hoisted(() => ({ deps: vi.fn(() => null), moveUp: vi.fn(() => null), portal: vi.fn(() => null) }));
vi.mock("@/lib/billing/server-deps", () => ({ billingDepsForServer: stripe.deps }));
vi.mock("@/lib/billing/stripe-client", () => ({ describeStripeError: () => "an error", moveUpStripeForServer: stripe.moveUp, portalStripeForServer: stripe.portal }));

const actions = (await import("@/app/actions/billing")) as unknown as Record<string, (...sent: unknown[]) => Promise<{ kind: string }>>;

/** One call of each door, with what a hand-made request could send. */
const PRESSES: Readonly<Record<string, unknown[]>> = {
  startCheckout: ["any-plan-at-all", true, "any-words", "/pricing", "America/Los_Angeles"],
  moveUpOffer: ["America/Los_Angeles"],
  startMoveUp: [true, "any-words", "/pricing", "America/Los_Angeles"],
  openPortal: ["cancel", "/pricing"],
  refreshMyPlan: [],
  myPlanStamp: [],
  readMyPlan: [],
};

const askedOfStripe = () => stripe.deps.mock.calls.length + stripe.moveUp.mock.calls.length + stripe.portal.mock.calls.length;

/** The server's settings for one case. A real build, so no picker and no stand-in is ever opened. */
function settings(values: { live?: string; place?: string; launchDay?: string }) {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SHAPER_TIERS_LIVE", values.live);
  vi.stubEnv("VERCEL_ENV", values.place);
  vi.stubEnv(SETTING, values.launchDay);
}

describe("6. the doors, called while plans are not on", () => {
  /** The switch in every state that is not on. */
  const CLOSED: readonly [string, string | undefined, string | undefined][] = [
    ["the switch unset", undefined, "production"],
    ["the switch off", "0", "production"],
    ["the switch at interim, as the live site is until launch", "interim", "production"],
    ["the switch mistyped", "true", "production"],
    ["the switch on, on a Preview", "1", "preview"],
  ];
  /** What the launch day's setting can hold: nothing, a day ahead, a day past, and a slip of the hand. */
  const LAUNCH_DAYS = [undefined, DAY_AHEAD, DAY_PAST, "2098-6-15"];

  beforeEach(() => {
    request.userId = "user_before_launch";
    account.read.mockReset();
    account.read.mockResolvedValue(null);
    for (const spy of Object.values(stripe)) spy.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("there is a call here for every action the file exports", () => {
    expect(Object.keys(PRESSES).sort()).toEqual([...REAL.actions].sort());
    for (const name of REAL.actions) expect(typeof actions[name], name).toBe("function");
  });

  for (const [state, live, place] of CLOSED) {
    it(`${state}: every door answers that payment is not open, whatever the launch day holds, and nothing asks for Stripe's client`, async () => {
      for (const launchDay of LAUNCH_DAYS) {
        for (const record of RECORDS) {
          settings({ live, place, launchDay });
          account.read.mockResolvedValue(record);
          for (const [name, sent] of Object.entries(PRESSES)) {
            const answer = await actions[name](...sent);
            expect(answer.kind, `${name}, launch day ${String(launchDay)}`).toBe("not-open");
          }
        }
      }
      expect(askedOfStripe()).toBe(0);
    });
  }

  it("the comparison is not empty: with plans on, the same calls do ask for Stripe's client", async () => {
    settings({ live: "1", place: "production", launchDay: DAY_AHEAD });
    for (const name of Object.keys(BUYING_DOORS)) {
      const before = askedOfStripe();
      // The spies answer "no key here", so the door stops there: asked, and nothing sent.
      expect((await actions[name](...PRESSES[name])).kind, name).toBe("not-open");
      expect(askedOfStripe(), `${name} asked for Stripe's client`).toBeGreaterThan(before);
    }
    expect((await actions.myPlanStamp()).kind).toBe("stamp");
  });

  it("a record that can't be read sells nothing either: try again, and nothing asks for Stripe's client", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const live of ["interim", "1"]) {
      settings({ live, place: "production", launchDay: DAY_AHEAD });
      account.read.mockRejectedValue(new Error("the database is away"));
      for (const name of Object.keys(BUYING_DOORS)) expect((await actions[name](...PRESSES[name])).kind, `${name}, switch ${live}`).toBe("try-again");
    }
    expect(askedOfStripe()).toBe(0);
    quiet.mockRestore();
  });

  it("nobody signed in is asked to sign in, at every door, in every state of the switch", async () => {
    request.userId = null;
    for (const live of [undefined, "interim", "1"]) {
      settings({ live, place: "production", launchDay: DAY_AHEAD });
      for (const [name, sent] of Object.entries(PRESSES)) expect((await actions[name](...sent)).kind, `${name}, switch ${String(live)}`).toBe("sign-in");
    }
    expect(askedOfStripe()).toBe(0);
  });
});
