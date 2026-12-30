import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Source-contract tests, in the same idiom as lib/theme.test.ts (which reads a source file and
 * asserts it agrees with a rule). These are the machine-checkable form of this phase's central
 * access-control mitigation (T-02-02..04): a shaper editing another shaper's board by guessing
 * or reusing its row id (IDOR). They fail loudly if a later edit reintroduces that shape.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const ACTIONS_PATH = join(REPO_ROOT, "app/design/actions.ts");
const QUERIES_PATH = join(REPO_ROOT, "lib/db/queries.ts");
const UNITS_ACTIONS_PATH = join(REPO_ROOT, "app/actions/units.ts");
const PRINT_INSTRUCTIONS_ACTIONS_PATH = join(REPO_ROOT, "app/actions/print-instructions.ts");
const FIT_DEFAULTS_ACTIONS_PATH = join(REPO_ROOT, "app/actions/fit-defaults.ts");
const BLANK_MAKERS_ACTIONS_PATH = join(REPO_ROOT, "app/actions/blank-makers.ts");
const RACK_ORDER_ACTIONS_PATH = join(REPO_ROOT, "app/actions/rack-order.ts");
// Quick 261016-usz (2026-10-16): the shaper's starred blanks, saved on their account.
const STARRED_BLANKS_ACTIONS_PATH = join(REPO_ROOT, "app/actions/starred-blanks.ts");
const ACCOUNT_ACTIONS_PATH = join(REPO_ROOT, "app/actions/account.ts");
// Phase 19 (2026-12-07): the premium shaper's brand, saved on their account.
const BRAND_ACTIONS_PATH = join(REPO_ROOT, "app/actions/brand.ts");
const USER_BLANKS_ACTIONS_PATH = join(REPO_ROOT, "app/actions/user-blanks.ts");
// Phase 21 (21-10, D-31): a Pro shaper's Show my logo in the Shop switch, saved on their account.
const BRAND_IN_SHOP_ACTIONS_PATH = join(REPO_ROOT, "app/actions/brand-in-shop.ts");
// Phase 21 (21-05, D-04): the shaper's display name, saved on their account (21-08 walks it).
const DISPLAY_NAME_ACTIONS_PATH = join(REPO_ROOT, "app/actions/display-name.ts");
// Phase 29 (plan 29-01): starting a checkout and reading the caller's own plan back from Stripe.
const BILLING_ACTIONS_PATH = join(REPO_ROOT, "app/actions/billing.ts");
// Phase 32 (plan 32-07, D-12): the shaper's own answer to the email question.
const EMAIL_ANSWER_ACTIONS_PATH = join(REPO_ROOT, "app/actions/email-answer.ts");
const BLANKS_READ_PATH = join(REPO_ROOT, "lib/db/blanks.ts");
const SCHEMA_PATH = join(REPO_ROOT, "lib/db/schema.ts");

/** Strips `//` line comments and `/* *\/` block comments, same helper as lib/auth/open-access.test.ts. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

/** Every `export async function NAME(params) {` declaration, with its full body (naive
 * brace-matched — sufficient for this file's small, flat function bodies). */
function exportedAsyncFunctions(source: string): { name: string; params: string; body: string }[] {
  const results: { name: string; params: string; body: string }[] = [];
  const re = /export\s+async\s+function\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)[^{]*\{/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    const [, name, params] = match;
    const bodyStart = match.index + match[0].length;
    let depth = 1;
    let i = bodyStart;
    for (; i < source.length && depth > 0; i++) {
      if (source[i] === "{") depth++;
      else if (source[i] === "}") depth--;
    }
    results.push({ name, params, body: source.slice(bodyStart, i - 1) });
  }
  return results;
}

/** Every exported function signature (async or not) — used for the no-owner-parameter check,
 * which also applies to `listModels` (a plain read function, not a Server Action). */
function exportedFunctionSignatures(source: string): { name: string; params: string }[] {
  const results: { name: string; params: string }[] = [];
  const re = /export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    results.push({ name: match[1], params: match[2] });
  }
  return results;
}

describe("ownership (D-11's counterpart: never trust client-supplied identity)", () => {
  const actionsSource = stripComments(readFileSync(ACTIONS_PATH, "utf8"));
  const queriesSource = stripComments(readFileSync(QUERIES_PATH, "utf8"));
  const unitsActionsSource = stripComments(readFileSync(UNITS_ACTIONS_PATH, "utf8"));
  const printInstructionsActionsSource = stripComments(readFileSync(PRINT_INSTRUCTIONS_ACTIONS_PATH, "utf8"));
  const fitDefaultsActionsSource = stripComments(readFileSync(FIT_DEFAULTS_ACTIONS_PATH, "utf8"));
  const blankMakersActionsSource = stripComments(readFileSync(BLANK_MAKERS_ACTIONS_PATH, "utf8"));
  const rackOrderActionsSource = stripComments(readFileSync(RACK_ORDER_ACTIONS_PATH, "utf8"));
  const starredBlanksActionsSource = stripComments(readFileSync(STARRED_BLANKS_ACTIONS_PATH, "utf8"));
  const brandActionsSource = stripComments(readFileSync(BRAND_ACTIONS_PATH, "utf8"));
  // Quick 261006-g4u (2026-10-06, D-07): the Your data page's Export and Delete actions.
  const accountActionsSource = stripComments(readFileSync(ACCOUNT_ACTIONS_PATH, "utf8"));
  // Quick 261016-mkb (2026-10-16, D-09): a shaper's saved blanks — read, save, update, remove.
  const userBlanksActionsSource = stripComments(readFileSync(USER_BLANKS_ACTIONS_PATH, "utf8"));
  const brandInShopActionsSource = stripComments(readFileSync(BRAND_IN_SHOP_ACTIONS_PATH, "utf8"));
  const displayNameActionsSource = stripComments(readFileSync(DISPLAY_NAME_ACTIONS_PATH, "utf8"));
  const billingActionsSource = stripComments(readFileSync(BILLING_ACTIONS_PATH, "utf8"));
  const emailAnswerActionsSource = stripComments(readFileSync(EMAIL_ANSWER_ACTIONS_PATH, "utf8"));

  it("every exported async function in app/design/actions.ts, app/actions/units.ts, app/actions/print-instructions.ts, app/actions/fit-defaults.ts, app/actions/blank-makers.ts, app/actions/rack-order.ts, app/actions/starred-blanks.ts, app/actions/brand.ts, app/actions/brand-in-shop.ts and app/actions/display-name.ts awaits auth() before any database call", () => {
    const fns = [
      ...exportedAsyncFunctions(actionsSource),
      ...exportedAsyncFunctions(unitsActionsSource),
      ...exportedAsyncFunctions(printInstructionsActionsSource),
      ...exportedAsyncFunctions(fitDefaultsActionsSource),
      ...exportedAsyncFunctions(blankMakersActionsSource),
      ...exportedAsyncFunctions(rackOrderActionsSource),
      ...exportedAsyncFunctions(starredBlanksActionsSource),
      ...exportedAsyncFunctions(brandActionsSource),
      ...exportedAsyncFunctions(accountActionsSource),
      ...exportedAsyncFunctions(userBlanksActionsSource),
      ...exportedAsyncFunctions(brandInShopActionsSource),
      ...exportedAsyncFunctions(displayNameActionsSource),
      ...exportedAsyncFunctions(billingActionsSource),
      ...exportedAsyncFunctions(emailAnswerActionsSource),
    ];
    expect(fns.length).toBeGreaterThan(0);
    for (const fn of fns) {
      const authIndex = fn.body.indexOf("await auth()");
      const dbCallIndex = fn.body.search(/\bdb\.(select|insert|update|delete)\s*\(/);
      expect(authIndex, `${fn.name} never calls await auth()`).toBeGreaterThanOrEqual(0);
      if (dbCallIndex >= 0) {
        expect(
          authIndex,
          `${fn.name} calls a database method before await auth()`,
        ).toBeLessThan(dbCallIndex);
      }
    }
  });

  it("no exported function signature (including app/actions/starred-blanks.ts's and app/actions/brand.ts's) accepts a caller-supplied owner parameter", () => {
    const signatures = [
      ...exportedFunctionSignatures(actionsSource),
      ...exportedFunctionSignatures(queriesSource),
      ...exportedFunctionSignatures(unitsActionsSource),
      ...exportedFunctionSignatures(printInstructionsActionsSource),
      ...exportedFunctionSignatures(fitDefaultsActionsSource),
      ...exportedFunctionSignatures(blankMakersActionsSource),
      ...exportedFunctionSignatures(rackOrderActionsSource),
      ...exportedFunctionSignatures(starredBlanksActionsSource),
      ...exportedFunctionSignatures(brandActionsSource),
      ...exportedFunctionSignatures(accountActionsSource),
      ...exportedFunctionSignatures(userBlanksActionsSource),
      ...exportedFunctionSignatures(brandInShopActionsSource),
      ...exportedFunctionSignatures(displayNameActionsSource),
      ...exportedFunctionSignatures(billingActionsSource),
      ...exportedFunctionSignatures(emailAnswerActionsSource),
    ];
    expect(signatures.length).toBeGreaterThan(0);
    const offenders = signatures.filter((fn) => /userId|ownerId|clerkUserId/.test(fn.params));
    expect(offenders, JSON.stringify(offenders)).toEqual([]);
  });

  it("app/design/actions.ts exports exactly the six expected actions and no others", () => {
    // Written before renameModel/duplicateModel/deleteModel exist (02-04's RED step) — a further
    // action added later without being named here fails this test loudly rather than silently
    // skipping the ownership checks above. Phase 21 (21-04) adds setModelPublic.
    const fns = exportedAsyncFunctions(actionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["deleteModel", "duplicateModel", "renameModel", "saveModel", "setModelLocked", "setModelPublic"]);
  });

  it("app/actions/units.ts exports exactly the expected action and no others", () => {
    // Mirrors the assertion above for app/design/actions.ts — a second action added here later
    // without being named fails this test loudly rather than silently skipping these contracts.
    const fns = exportedAsyncFunctions(unitsActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["saveUnitsPreference"]);
  });

  it("app/actions/print-instructions.ts exports exactly the expected action and no others", () => {
    // Mirrors the assertion above for app/actions/units.ts.
    const fns = exportedAsyncFunctions(printInstructionsActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["savePrintRailInstructionsPreference"]);
  });

  it("app/actions/fit-defaults.ts exports exactly the expected action and no others", () => {
    // Mirrors the assertion above for app/actions/print-instructions.ts (Phase 11, D-09).
    const fns = exportedAsyncFunctions(fitDefaultsActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["saveFitDefaultsPreference"]);
  });

  it("app/actions/blank-makers.ts exports exactly the expected action and no others", () => {
    // Mirrors the assertion above for app/actions/fit-defaults.ts (quick task 260926-wmf).
    const fns = exportedAsyncFunctions(blankMakersActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["saveBlankMakersPreference"]);
  });

  it("app/actions/rack-order.ts exports exactly the expected action and no others", () => {
    // Mirrors the assertion above for app/actions/blank-makers.ts (Phase 15, R8, D-03).
    const fns = exportedAsyncFunctions(rackOrderActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["saveRackOrder"]);
  });

  it("app/actions/starred-blanks.ts exports exactly the expected action and no others", () => {
    // Mirrors the assertion above for app/actions/rack-order.ts (quick 261016-usz, D-06).
    const fns = exportedAsyncFunctions(starredBlanksActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["saveStarredBlanksPreference"]);
  });

  it("app/actions/brand.ts exports exactly the expected actions and no others", () => {
    // Mirrors the assertion above for app/actions/starred-blanks.ts (Phase 19, D-05, D-06, D-26): the logo with its
    // size, the layout and lines, and the wall logo with its size.
    const fns = exportedAsyncFunctions(brandActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["saveBrandLogo", "saveBrandPreference", "saveBrandWallLogo"]);
  });

  it("app/actions/account.ts exports exactly the expected actions and no others", () => {
    // Mirrors the assertion above for app/actions/rack-order.ts (quick 261006-g4u, D-07): the Your
    // data page's Export my designs and Delete my account — and, since quick 261103-k8o, Import my
    // designs with the read of the shaper's own board ids its preview needs.
    const fns = exportedAsyncFunctions(accountActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["deleteMyAccount", "exportMyDesigns", "importMyDesigns", "listMyBoardIds"]);
  });

  it("app/actions/user-blanks.ts exports exactly the expected actions and no others", () => {
    // Mirrors the assertion above for app/actions/account.ts (quick 261016-mkb, D-09): a shaper's
    // saved blanks — the list read, a save, an edit in place and a removal.
    const fns = exportedAsyncFunctions(userBlanksActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["listSavedBlanks", "removeUserBlank", "saveUserBlank", "updateUserBlank"]);
  });

  it("app/actions/brand-in-shop.ts exports exactly the expected action and no others", () => {
    // Mirrors the assertion above for app/actions/print-instructions.ts (Phase 21, 21-10, D-31).
    const fns = exportedAsyncFunctions(brandInShopActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["saveBrandInShopPreference"]);
  });

  it("app/actions/billing.ts exports exactly the expected actions and no others, and each awaits auth() before anything else", () => {
    // Phase 29 (plan 29-01): the account is always the session's own. No action takes an account, a customer or a
    // plan's id, and nothing is asked of the reader, Stripe or the database before the caller is known.
    const fns = exportedAsyncFunctions(billingActionsSource);
    // Seven again since Phase 30's D-25: the eighth answered a payment window who is selling, and no window says that
    // any more. None of the seven answers it (lib/billing/no-seller-source.test.ts holds the name gone).
    const names = fns.map((fn) => fn.name).sort();
    expect(names).toEqual(["moveUpOffer", "myPlanStamp", "openPortal", "readMyPlan", "refreshMyPlan", "startCheckout", "startMoveUp"]);
    expect(names).toHaveLength(7);
    expect(names.filter((name) => /sell/i.test(name))).toEqual([]);
    for (const fn of fns) {
      const authIndex = fn.body.indexOf("await auth()");
      expect(authIndex, `${fn.name} never calls await auth()`).toBeGreaterThanOrEqual(0);
      for (const later of [
        "requireEntitlements(",
        "paymentIsOpen(",
        "billingDepsForServer(",
        "moveUpStripeForServer(",
        "startCheckoutFor(",
        "moveUpOfferFor(",
        "startMoveUpFor(",
        "syncForOwner(",
        "headers(",
      ]) {
        const at = fn.body.indexOf(later);
        if (at >= 0) expect(authIndex, `${fn.name} reaches ${later}) before await auth()`).toBeLessThan(at);
      }
      // Signed out is answered before anything else is done. Each action hands that caller to its own stand-in function
      // (plan 29-11), whose first two lines answer "sign in" unless the browser suite's stand-in is in play.
      const handedTo = /await auth\(\);\s*if \(!userId\) return (standIn\w+)\([^;]*\);/.exec(fn.body.slice(authIndex, authIndex + 120))?.[1];
      expect(handedTo, fn.name).toBeDefined();
      const standIn = billingActionsSource.slice(billingActionsSource.indexOf(`async function ${handedTo}(`));
      expect(standIn.slice(standIn.indexOf("> {") + 3), handedTo).toMatch(
        /^\s*const choice = await billingStandInForRequest\(\);\s*if \(choice === null\) return \{ kind: "sign-in" \};/,
      );
    }
    expect(fns.find((fn) => fn.name === "refreshMyPlan")!.params.trim()).toBe("");
    expect(fns.find((fn) => fn.name === "myPlanStamp")!.params.trim()).toBe("");
    expect(fns.find((fn) => fn.name === "readMyPlan")!.params.trim()).toBe("");
    expect(fns.find((fn) => fn.name === "openPortal")!.params).toBe("page: unknown, returnTo: unknown");
    // Plan 30-11 (D-24): one thing more, the browser's time zone, which only decides how the day of a first payment is
    // written in the words. Still no price, no amount, no customer and no moment.
    expect(fns.find((fn) => fn.name === "startCheckout")!.params).toBe("lookupKey: unknown, agreed: unknown, wordsVersion: unknown, returnTo: unknown, timeZone: unknown");
    // Moving up (plan 29-06): the browser names no plan, no price and no amount. It sends its yes, the version of the
    // words it showed, the page to come back to, and its time zone, which only decides how a day is written.
    expect(fns.find((fn) => fn.name === "moveUpOffer")!.params).toBe("timeZone: unknown");
    expect(fns.find((fn) => fn.name === "startMoveUp")!.params).toBe("agreed: unknown, wordsVersion: unknown, returnTo: unknown, timeZone: unknown");
  });

  it("app/actions/display-name.ts exports exactly the expected action and no others", () => {
    // Mirrors the assertion above for app/actions/brand-in-shop.ts (Phase 21, 21-05, D-04, D-22; walked since 21-08): the
    // one write of the name public boards are credited with. Its upsert names clerkUserId from the session.
    const fns = exportedAsyncFunctions(displayNameActionsSource).map((fn) => fn.name).sort();
    expect(fns).toEqual(["saveDisplayName"]);
  });

  it("app/actions/user-blanks.ts constrains every update and delete on BOTH the row id and the owner", () => {
    for (const verb of ["update", "delete"]) {
      const start = userBlanksActionsSource.search(new RegExp(`\\bdb\\.${verb}\\s*\\(`));
      expect(start, `no db.${verb} in app/actions/user-blanks.ts`).toBeGreaterThanOrEqual(0);
      const statement = userBlanksActionsSource.slice(start, userBlanksActionsSource.indexOf(";", start));
      expect(statement).toMatch(/and\(\s*eq\(\s*userBlanks\.id\s*,[^)]*\),\s*eq\(\s*userBlanks\.clerkUserId\s*,\s*userId\s*\)\s*\)/);
    }
  });

  // The walked list. Six Shop files are NOT in it, on purpose, and each is named with its own proof in "files kept out of
  // the owner walk on purpose" below: a public read by a board's id (`lib/db/shop-queries.ts`, `lib/db/shop-logo-queries.ts`),
  // a rating or a founder's hide or Unhide landing on someone ELSE's board (`app/actions/shop.ts`, `lib/db/shop-writes.ts`),
  // the founder's read of the boards he hid (`lib/db/shop-hidden-queries.ts`, quick 261213-363), and the one cross-owner
  // counter (`lib/db/copy-count.ts`). None of them can be scoped to the caller's own rows without breaking what
  // it is for (21-RESEARCH.md Pattern 2).
  it("every Drizzle statement touching an owned table (app/actions/brand.ts's included) constrains on the owning-user column", () => {
    for (const [label, source] of [
      ["app/design/actions.ts", actionsSource],
      ["lib/db/queries.ts", queriesSource],
      ["app/actions/units.ts", unitsActionsSource],
      ["app/actions/print-instructions.ts", printInstructionsActionsSource],
      ["app/actions/fit-defaults.ts", fitDefaultsActionsSource],
      ["app/actions/blank-makers.ts", blankMakersActionsSource],
      ["app/actions/rack-order.ts", rackOrderActionsSource],
      ["app/actions/starred-blanks.ts", starredBlanksActionsSource],
      ["app/actions/brand.ts", brandActionsSource],
      ["app/actions/account.ts", accountActionsSource],
      ["app/actions/user-blanks.ts", userBlanksActionsSource],
      ["app/actions/brand-in-shop.ts", brandInShopActionsSource],
      ["app/actions/display-name.ts", displayNameActionsSource],
    ] as const) {
      // Split on each db.<verb>( call so every statement is inspected against the text between
      // it and the NEXT db call (or end of source) — the statement's own where/values clause.
      const callRe = /\bdb\.(select|insert|update|delete)\s*\(/g;
      const calls: { verb: string; start: number }[] = [];
      let m: RegExpExecArray | null;
      while ((m = callRe.exec(source))) {
        calls.push({ verb: m[1], start: m.index });
      }
      expect(calls.length, `${label}: expected at least one db call`).toBeGreaterThan(0);
      calls.forEach((call, i) => {
        const end = i + 1 < calls.length ? calls[i + 1].start : source.length;
        const statement = source.slice(call.start, end);
        if (call.verb === "insert") {
          // An insert establishes ownership by setting the column explicitly in its values,
          // not by a WHERE clause (there's nothing to constrain on a row that doesn't exist yet).
          expect(statement, `${label}: insert does not set clerkUserId`).toMatch(/clerkUserId\s*:/);
        } else {
          // Generalised to accept any table's clerkUserId column (an identifier followed by
          // `.clerkUserId`), not just `models.clerkUserId` — so `userPreferences.clerkUserId`
          // in the units read/write is checked by the same assertion, not a second copy of it.
          expect(statement, `${label}: ${call.verb} does not scope by clerkUserId`).toMatch(
            /eq\(\s*[A-Za-z_][A-Za-z0-9_]*\.clerkUserId\s*,/,
          );
        }
      });
    }
  });
});

/**
 * The brand actions (Phase 19, D-05, T-19-21): premium is decided on the server on every write. Each action asks
 * `brandWriteAllowed` right after `await auth()` and before any database call, and neither refreshes a page — the
 * provider already shows the change, and a refresh would only send the logo back down (research Pitfall 8).
 *
 * Phase 25 (SRV-02; T-25-01): what `brandWriteAllowed` is handed is the one reader's answer over the account's own
 * record (`requireEntitlements`, which throws on a record that could not be read), never the session's claims, and a record that could not be read throws before the gate
 * is asked and before any database call.
 */
describe("every brand write re-checks premium on the server (Phase 19, D-05)", () => {
  const brandSource = stripComments(readFileSync(BRAND_ACTIONS_PATH, "utf8"));

  it("each brand action asks brandWriteAllowed after await auth() and before any database call", () => {
    const fns = exportedAsyncFunctions(brandSource);
    // The wall logo's save too (plan 19-09, D-26, T-19-43).
    expect(fns.map((fn) => fn.name).sort()).toEqual(["saveBrandLogo", "saveBrandPreference", "saveBrandWallLogo"]);
    for (const fn of fns) {
      const authIndex = fn.body.indexOf("await auth()");
      const gateIndex = fn.body.search(/\bbrandWriteAllowed\s*\(/);
      const dbCallIndex = fn.body.search(/\bdb\.(select|insert|update|delete)\s*\(/);
      expect(gateIndex, `${fn.name} in ${BRAND_ACTIONS_PATH} never asks brandWriteAllowed`).toBeGreaterThan(authIndex);
      expect(dbCallIndex, `${fn.name} in ${BRAND_ACTIONS_PATH} writes nothing`).toBeGreaterThan(gateIndex);
    }
  });

  it("each brand action hands the gate the one reader's answer, and an unreadable tier throws before the gate and before any database call (Phase 25, SRV-02)", () => {
    for (const fn of exportedAsyncFunctions(brandSource)) {
      const authIndex = fn.body.indexOf("await auth()");
      const signedOut = fn.body.indexOf("if (!userId) return signedOutBrandSave();");
      const asked = fn.body.indexOf("const entitlements = await requireEntitlements();");
      // requireEntitlements throws on an unreadable record itself: there is no answer in hand to forget to check.
      const unreadable = asked;
      const gate = fn.body.search(/if\s*\(!brandWriteAllowed\(\{\s*userId,\s*entitlements\s*\}\)\)\s*return brandRefused\("locked"\)/);
      const dbCallIndex = fn.body.search(/\bdb\.(select|insert|update|delete)\s*\(/);
      // A signed-out caller is turned away first, exactly as before: the practice path never asks the tier.
      expect(signedOut, `${fn.name} no longer turns a signed-out caller away first`).toBeGreaterThan(authIndex);
      expect(asked, `${fn.name} never asks the one reader`).toBeGreaterThan(signedOut);
      expect(fn.body, `${fn.name} tests unreadable by hand instead of asking requireEntitlements`).not.toMatch(/\.unreadable\b/);
      expect(gate, `${fn.name} asks the gate before it has refused an unreadable tier`).toBeGreaterThan(unreadable);
      expect(dbCallIndex, `${fn.name} writes before the gate`).toBeGreaterThan(gate);
      // The session's claims are not read at all: a Pro mark set by hand in Clerk unlocks nothing (T-25-01).
      expect(fn.body, `${fn.name} still reads the session's claims`).not.toMatch(/sessionClaims|isPremiumClaims/);
    }
    expect(brandSource).not.toMatch(/lib\/premium/);
    // The gate itself reads nothing but the answer it is handed.
    const gateSource = stripComments(readFileSync(join(REPO_ROOT, "lib/brand/brand-write.ts"), "utf8"));
    expect(gateSource).not.toMatch(/sessionClaims|isPremiumClaims|lib\/premium/);
    expect(gateSource).toMatch(/entitlements\.has\("branding"\)/);
  });

  it("each brand action answers { saved } and never resolves with nothing: a declined save must not look like a landed one (WR-01)", () => {
    const sourceWithComments = readFileSync(BRAND_ACTIONS_PATH, "utf8");
    for (const fn of exportedAsyncFunctions(brandSource)) {
      expect(sourceWithComments, `${fn.name} must be typed Promise<BrandSaveResult>`).toMatch(
        new RegExp(`export\\s+async\\s+function\\s+${fn.name}\\s*\\([^)]*\\)\\s*:\\s*Promise<BrandSaveResult>`),
      );
      expect(fn.body, `${fn.name} has a bare return: a declined save would look saved`).not.toMatch(/\breturn\s*;/);
      expect(fn.body, `${fn.name} never answers saved: true`).toMatch(/\bBRAND_SAVED\b|saved:\s*true/);
      expect(fn.body, `${fn.name} never answers a refusal`).toMatch(/\bbrandRefused\s*\(|saved:\s*false/);
    }
  });

  it("no brand action refreshes a page or a cache", () => {
    expect(brandSource).not.toMatch(/\brevalidate(Path|Tag)\b|\brefresh\s*\(/);
  });
});

/**
 * The vendor blank catalogue (Phase 11) is public data that belongs to no shaper, so it cannot pass
 * the owned-table loop above and is deliberately NOT in it. It is held to a stricter contract
 * instead: its one read file only ever SELECTs, only from `blanks`, never names a shaper's table
 * and takes no identity — and the `blanks` table itself has no owner column and no
 * station-numbered columns (its stations live in one jsonb list, R8).
 */
describe("the public blank catalogue read (Phase 11)", () => {
  const blanksSource = stripComments(readFileSync(BLANKS_READ_PATH, "utf8"));
  const schemaSource = stripComments(readFileSync(SCHEMA_PATH, "utf8"));

  /** The `blanks` pgTable block of schema.ts, from its declaration to its row type. */
  function blanksTableBlock(): string {
    const start = schemaSource.search(/pgTable\(\s*"blanks"/);
    const end = schemaSource.indexOf("export type BlankRow", start);
    expect(start, "schema.ts declares no blanks table").toBeGreaterThanOrEqual(0);
    expect(end, "schema.ts exports no BlankRow type after the blanks table").toBeGreaterThan(start);
    return schemaSource.slice(start, end);
  }

  it("lib/db/blanks.ts reads, and never inserts, updates or deletes", () => {
    expect(blanksSource).toMatch(/\bdb\s*\.\s*select\s*\(/);
    expect(blanksSource).not.toMatch(/\bdb\s*\.\s*(insert|update|delete|execute)\s*\(/);
    expect(blanksSource).not.toMatch(/\bsql\s*`/);
  });

  it("every select in lib/db/blanks.ts reads from the blanks table and nothing else", () => {
    const selects = [...blanksSource.matchAll(/\bdb\s*\.\s*select\s*\(/g)].map((m) => m.index);
    expect(selects.length).toBeGreaterThan(0);
    selects.forEach((start, i) => {
      const end = i + 1 < selects.length ? selects[i + 1] : blanksSource.length;
      const statement = blanksSource.slice(start, end);
      const froms = [...statement.matchAll(/\.from\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)/g)].map((m) => m[1]);
      expect(froms, "a select in lib/db/blanks.ts reads from something other than blanks").toEqual([
        "blanks",
      ]);
    });
    // Never a shaper's table, not even by name.
    expect(blanksSource).not.toMatch(/\b(models|userPreferences)\b/);
  });

  it("no function exported from lib/db/blanks.ts takes a shaper identity", () => {
    const signatures = exportedFunctionSignatures(blanksSource);
    expect(signatures.map((fn) => fn.name).sort()).toEqual([
      "blankRecordToRow",
      "blankRowToRecord",
      "loadPickableBlanks",
    ]);
    const offenders = signatures.filter((fn) => /userId|ownerId|clerkUserId|clerkId/.test(fn.params));
    expect(offenders, JSON.stringify(offenders)).toEqual([]);
  });

  it("the blanks table has no owner column", () => {
    expect(blanksTableBlock()).not.toMatch(/clerk_user_id|clerkUserId|owner|user_id/i);
  });

  it("the blanks table has no column named after a station — the stations are one jsonb list", () => {
    const block = blanksTableBlock();
    expect(block).toMatch(/jsonb\(\s*"stations"\s*\)/);
    const columnNames = [...block.matchAll(/\b[a-zA-Z]+\(\s*("[^"]+")/g)].map((m) => m[1]);
    expect(columnNames).toContain('"vendor"');
    const stationLike = columnNames.filter((name) => /"(t|n)\d+"|"c_|station_\d/i.test(name));
    expect(stationLike).toEqual([]);
  });
});

/**
 * The board lock (quick 261008-lsy): a locked board is protected on the server too, so a stale tab,
 * a second device or a crafted call can neither save over it nor delete it, a copy never carries the
 * lock forward, and locking never touches the design or "Last touched".
 */
describe("the board lock (quick 261008-lsy)", () => {
  const actionsSource = stripComments(readFileSync(ACTIONS_PATH, "utf8"));
  const body = (name: string) => {
    const fn = exportedAsyncFunctions(actionsSource).find((candidate) => candidate.name === name);
    expect(fn, `${name} not found`).toBeDefined();
    return fn!.body;
  };
  /** The text of the first `db.<verb>(` statement in a body, up to the next db call. */
  const statement = (source: string, verb: string) => {
    const start = source.search(new RegExp(`\\bdb\\.${verb}\\s*\\(`));
    expect(start, `no db.${verb} call`).toBeGreaterThanOrEqual(0);
    const rest = source.slice(start + 1);
    const next = rest.search(/\bdb\.(select|insert|update|delete)\s*\(/);
    return next < 0 ? source.slice(start) : source.slice(start, start + 1 + next);
  };

  it("saveModel's update refuses a locked row (the lock condition is in its WHERE)", () => {
    expect(statement(body("saveModel").slice(body("saveModel").indexOf("db.update")), "update")).toMatch(
      /models\.locked\}\s*is not true/,
    );
  });

  it("deleteModel's delete refuses a locked row", () => {
    expect(statement(body("deleteModel"), "delete")).toMatch(/models\.locked\}\s*is not true/);
  });

  it("duplicateModel's copy is unlocked and the source's lock is never read", () => {
    const fn = body("duplicateModel");
    expect(statement(fn, "insert")).toMatch(/locked:\s*false/);
    expect(statement(fn, "select")).not.toMatch(/models\.locked/);
  });

  it("setModelLocked writes the lock and nothing else: not the design, not updatedAt", () => {
    const update = statement(body("setModelLocked"), "update");
    expect(update).toMatch(/\.set\(\{\s*locked\s*\}\)/);
    expect(update).not.toMatch(/updatedAt|snapshot/);
  });
});

/**
 * Import my designs (quick 261103-k8o, plan 02, R3): an import only ever ADDS boards. Nothing on the
 * account is ever overwritten or removed, a locked board included, so the action holds no update and
 * no delete; every board it writes is unlocked; and an insert that carries the file's own board id
 * does nothing on a clash, so another account's board with that id is never touched. The preview's
 * read of the shaper's own ids is one select and nothing else.
 */
describe("Import my designs only adds (quick 261103-k8o)", () => {
  const accountSource = stripComments(readFileSync(ACCOUNT_ACTIONS_PATH, "utf8"));
  const body = (name: string) => {
    const fn = exportedAsyncFunctions(accountSource).find((candidate) => candidate.name === name);
    expect(fn, `${name} not found`).toBeDefined();
    return fn!.body;
  };
  /** Every `db.<verb>(` statement in a body, each up to the next db call. */
  const statements = (source: string) => {
    const starts = [...source.matchAll(/\bdb\.(select|insert|update|delete)\s*\(/g)].map((m) => ({
      verb: m[1],
      start: m.index,
    }));
    return starts.map((call, i) => ({
      verb: call.verb,
      text: source.slice(call.start, i + 1 < starts.length ? starts[i + 1].start : source.length),
    }));
  };

  it("importMyDesigns never updates or deletes anything", () => {
    expect(body("importMyDesigns")).not.toMatch(/\bdb\.(update|delete)\s*\(/);
  });

  it("every board importMyDesigns writes is unlocked, and the write that keeps the file's id does nothing on a clash", () => {
    const inserts = statements(body("importMyDesigns")).filter(
      (statement) => statement.verb === "insert" && /db\.insert\(\s*models\s*\)/.test(statement.text),
    );
    expect(inserts.length).toBeGreaterThan(0);
    for (const insert of inserts) expect(insert.text).toMatch(/locked:\s*false/);
    // The values written, `.values({ … })` alone — never the `.returning({ id: … })` after it.
    const valuesOf = (text: string) => {
      const open = text.indexOf(".values(");
      const close = text.indexOf("})", open);
      // A statement with no `.values(` (or one never closed) must fail loudly, not slice from -1 into the next statement.
      expect(open, `no .values( in ${text.slice(0, 60)}`).toBeGreaterThanOrEqual(0);
      expect(close, `.values( is never closed in ${text.slice(0, 60)}`).toBeGreaterThan(open);
      return text.slice(open, close);
    };
    const keepingId = inserts.filter((insert) => /[{,]\s*id:/.test(valuesOf(insert.text)));
    expect(keepingId).toHaveLength(1);
    expect(keepingId[0].text).toMatch(/\.onConflictDoNothing\(/);
  });

  it("listMyBoardIds reads with exactly one select and nothing else", () => {
    const found = statements(body("listMyBoardIds"));
    expect(found.map((statement) => statement.verb)).toEqual(["select"]);
    expect(found[0].text).toMatch(/eq\(\s*models\.clerkUserId\s*,\s*userId\s*\)/);
  });
});

/**
 * Who can see a board (Phase 21, 21-04; T-21-06, T-21-07, T-21-16): visibility is written once, at the insert, from the
 * account's tier — never by an edit, never from the browser — and only `setModelPublic` changes it afterwards,
 * on the shaper's own row. A copy's one write to its original is `copy_count + 1`, naming nobody.
 *
 * Phase 25 (SRV-02; T-25-01, T-25-04): the account's tier is asked of the one reader (`requireEntitlements` over the
 * app's own account record, which throws when the record could not be read), never read from the session's claims, and a
 * tier that could not be read stops a first save, a copy and an import before anything is inserted.
 */
describe("the Community Board Shop's visibility (Phase 21, 21-04)", () => {
  const actionsSource = stripComments(readFileSync(ACTIONS_PATH, "utf8"));
  const accountSource = stripComments(readFileSync(ACCOUNT_ACTIONS_PATH, "utf8"));
  const copyCountSource = stripComments(readFileSync(join(REPO_ROOT, "lib/db/copy-count.ts"), "utf8"));
  const body = (source: string, name: string) => {
    const fn = exportedAsyncFunctions(source).find((candidate) => candidate.name === name);
    expect(fn, `${name} not found`).toBeDefined();
    return fn!.body;
  };
  /** The `.set({ … })` or `.values({ … })` text of the first `db.<verb>(` statement at or after `from`. */
  const clause = (source: string, verb: "update" | "insert", from = 0) => {
    const start = source.indexOf(`db.${verb}(`, from);
    expect(start, `no db.${verb}(`).toBeGreaterThanOrEqual(0);
    const key = verb === "update" ? ".set(" : ".values(";
    const open = source.indexOf(key, start);
    return source.slice(open, source.indexOf("})", open) + 2);
  };

  it("saveModel's insert writes isPublic, and its update's .set never names it (D-01, D-05: an edit can't change visibility)", () => {
    const save = body(actionsSource, "saveModel");
    expect(clause(save, "insert")).toMatch(/\bisPublic\b/);
    const update = clause(save, "update");
    expect(update).toMatch(/name:\s*trimmed/);
    expect(update).not.toMatch(/isPublic/);
  });

  it("saveModel decides public from the account's tier and checks the name before any insert", () => {
    const save = body(actionsSource, "saveModel");
    expect(save).toMatch(/const\s+isPublic\s*=\s*!entitlements\.has\("private-by-default"\)/);
    const blocked = save.indexOf("isBlockedName(");
    expect(blocked).toBeGreaterThanOrEqual(0);
    expect(blocked).toBeLessThan(save.indexOf("db.insert("));
  });

  it("saveModel's update path refuses a blocked new name on a public board before it writes (D-17, review WR-01)", () => {
    const save = body(actionsSource, "saveModel");
    const updateAt = save.indexOf("db.update(");
    const refusals = [...save.matchAll(/isBlockedName\(/g)].map((m) => m.index!);
    // One check for the first save (before the insert), one for the update (before the update).
    expect(refusals.some((at) => at > save.indexOf("db.insert(") && at < updateAt)).toBe(true);
    expect(save.slice(0, updateAt)).toMatch(/existing\?\.isPublic\s*&&\s*existing\.name\s*!==\s*trimmed\)\s*return\s*\{\s*ok:\s*false,\s*reason:\s*"blocked-name"/);
  });

  it("no other update in app/design/actions.ts writes isPublic: only setModelPublic's", () => {
    for (const fn of exportedAsyncFunctions(actionsSource)) {
      if (fn.name === "setModelPublic") continue;
      let from = 0;
      while (fn.body.indexOf("db.update(", from) >= 0) {
        const at = fn.body.indexOf("db.update(", from);
        expect(clause(fn.body, "update", at), `${fn.name} writes isPublic in an update`).not.toMatch(/isPublic/);
        from = at + 1;
      }
    }
  });

  it("setModelPublic writes isPublic alone, constrained on both the row id and the owner", () => {
    const fn = body(actionsSource, "setModelPublic");
    const update = fn.slice(fn.indexOf("db.update("));
    expect(update.slice(0, update.indexOf(";"))).toMatch(/\.set\(\{\s*isPublic\s*\}\)/);
    expect(update.slice(0, update.indexOf(";"))).toMatch(
      /and\(\s*eq\(\s*models\.id\s*,\s*modelId\s*\)\s*,\s*eq\(\s*models\.clerkUserId\s*,\s*userId\s*\)\s*\)/,
    );
  });

  it("setModelPublic refuses private on a tier without private boards, asking the one reader before any statement (D-02; Phase 25, SRV-02)", () => {
    const fn = body(actionsSource, "setModelPublic");
    const firstStatement = fn.search(/\bdb\.(select|update)\(/);
    // Signed in: the reader is asked, an unreadable record throws, and the refusal follows, all ahead of the database.
    const asked = fn.indexOf("const entitlements = await requireEntitlements();");
    const refusal = fn.search(/!entitlements\.has\("private-boards"\)\)\s*return\s*\{\s*ok:\s*false,\s*reason:\s*"not-premium"/);
    expect(asked).toBeGreaterThanOrEqual(0);
    expect(refusal).toBeGreaterThan(asked);
    expect(refusal).toBeLessThan(firstStatement);
    // The practice rack's signed-out branch asks the same reader for the same feature.
    expect(fn).toMatch(/!isPublic\s*&&\s*!\(await requireEntitlements\(\)\)\.has\("private-boards"\)/);
    // The session's claims are not read here at all: a Pro mark set by hand in Clerk decides nothing.
    expect(fn).not.toMatch(/sessionClaims|isPremiumClaims/);
  });

  it("a first save, a copy and an import stop before their first insert when the account's tier can't be read (Phase 25, T-25-04)", () => {
    for (const [name, source] of [
      ["saveModel", actionsSource],
      ["duplicateModel", actionsSource],
      ["importMyDesigns", accountSource],
    ] as const) {
      const fn = body(source, name);
      const firstInsert = fn.indexOf("db.insert(");
      expect(firstInsert, `${name} inserts nothing`).toBeGreaterThanOrEqual(0);
      // The house shape, in order: ask the reader through requireEntitlements (it throws on an unreadable record, so
      // nothing is decided on a guess), and only then decide and write.
      const asked = fn.indexOf("const entitlements = await requireEntitlements();");
      const unreadable = asked;
      const decided = fn.indexOf('entitlements.has("private-by-default")');
      expect(asked, `${name} never asks the one reader`).toBeGreaterThanOrEqual(0);
      expect(fn, `${name} tests unreadable by hand instead of asking requireEntitlements`).not.toMatch(/\.unreadable\b/);
      expect(decided, `${name} decides before it has refused an unreadable tier`).toBeGreaterThan(unreadable);
      expect(decided, `${name} inserts before it has decided`).toBeLessThan(firstInsert);
      expect(unreadable, `${name} inserts before it has refused an unreadable tier`).toBeLessThan(firstInsert);
      // The session's claims are not read at all: a Pro mark set by hand in Clerk decides nothing (T-25-01).
      expect(fn, `${name} still reads the session's claims`).not.toMatch(/sessionClaims|isPremiumClaims/);
    }
    // Neither action file imports the old claim reader any more.
    expect(actionsSource).not.toMatch(/lib\/premium/);
    expect(accountSource).not.toMatch(/lib\/premium/);
  });

  it("duplicateModel and importMyDesigns decide visibility from the account's tier", () => {
    const duplicate = body(actionsSource, "duplicateModel");
    expect(duplicate).toMatch(/await requireEntitlements\(\)/);
    expect(duplicate).toMatch(/const\s+isPublic\s*=\s*!entitlements\.has\("private-by-default"\)/);
    const importer = body(accountSource, "importMyDesigns");
    expect(importer).toMatch(/await requireEntitlements\(\)/);
    expect(importer).toMatch(/const\s+premium\s*=\s*entitlements\.has\("private-by-default"\)/);
    // Each insert is bounded to its OWN text — from its `db.insert(` to the next db call, and within that to the close of
    // its `.values({ … })` — so a statement with no `.returning(` (or one that borrows an `isPublic` written in a later
    // statement) can never pass by accident (review WT-07).
    const inserts = importer
      .split(/(?=\bdb\.(?:select|insert|update|delete)\s*\()/)
      .filter((statement) => statement.startsWith("db.insert("));
    expect(inserts.length).toBeGreaterThan(0);
    for (const insert of inserts) {
      const open = insert.indexOf(".values(");
      expect(open, `no .values( in ${insert.slice(0, 60)}`).toBeGreaterThanOrEqual(0);
      const close = insert.indexOf("})", open);
      expect(close, `.values( is never closed in ${insert.slice(0, 60)}`).toBeGreaterThan(open);
      expect(insert.slice(open, close + 2), insert.slice(0, 60)).toMatch(/\bisPublic\b/);
    }
  });

  it("a board goes public only from an account with a display name: the name is read on the server before the write (quick 261215-s5k)", () => {
    const read = "readDisplayNamePreference(userId)";
    // saveModel: exactly once, in the first-save branch, after the blocked-name refusal and before the insert.
    const save = body(actionsSource, "saveModel");
    expect(save.split(read).length - 1).toBe(1);
    expect(save.indexOf(read)).toBeGreaterThan(save.indexOf("isBlockedName("));
    expect(save.indexOf(read)).toBeLessThan(save.indexOf("db.insert("));
    expect(save).toMatch(/isPublic\s*&&\s*\(await readDisplayNamePreference\(userId\)\)\s*===\s*null\)\s*return\s*\{\s*ok:\s*false,\s*reason:\s*"no-display-name"/);
    // duplicateModel: before its insert.
    const duplicate = body(actionsSource, "duplicateModel");
    expect(duplicate.indexOf(read)).toBeGreaterThanOrEqual(0);
    expect(duplicate.indexOf(read)).toBeLessThan(duplicate.indexOf("db.insert("));
    expect(duplicate).toMatch(/isPublic\s*&&\s*\(await readDisplayNamePreference\(userId\)\)\s*===\s*null\)\s*return\s*\{\s*saved:\s*false,\s*reason:\s*"no-display-name"/);
    // setModelPublic: inside the going-public branch, before the update.
    const setPublic = body(actionsSource, "setModelPublic");
    expect(setPublic.indexOf(read)).toBeGreaterThan(setPublic.indexOf("if (isPublic) {"));
    expect(setPublic.indexOf(read)).toBeLessThan(setPublic.indexOf("db.update("));
    expect(setPublic).toMatch(/readDisplayNamePreference\(userId\)\)\s*===\s*null\)\s*return\s*\{\s*ok:\s*false,\s*reason:\s*"no-display-name"/);
    // A private write never reads it.
    for (const name of ["renameModel", "setModelLocked", "deleteModel"]) {
      expect(body(actionsSource, name), `${name} reads the display name`).not.toMatch(/readDisplayNamePreference/);
    }
    // The import keeps every board: with no name each goes in private, and a Pro shaper's boards never read it.
    const importer = body(accountSource, "importMyDesigns");
    expect(importer).toMatch(/const\s+named\s*=\s*premium\s*\?\s*true\s*:\s*\(await readDisplayNamePreference\(userId\)\)\s*!==\s*null/);
    expect(importer).toMatch(/const\s+isPublic\s*=\s*premium\s*\?\s*false\s*:\s*named\s*&&\s*!isBlockedName\(write\.name\)/);
  });

  it("a copy's one write to its original is copy_count + 1 by id, naming no owner", () => {
    expect(copyCountSource).toMatch(/copyCount:\s*sql`\$\{models\.copyCount\}\s*\+\s*1`/);
    // Only a board that is in the Shop counts (review WR-02): public and not hidden, beside the id.
    expect(copyCountSource).toMatch(
      /\.where\(\s*and\(\s*eq\(\s*models\.id\s*,\s*originalId\s*\)\s*,\s*eq\(\s*models\.isPublic\s*,\s*true\s*\)\s*,\s*isNull\(\s*models\.hiddenAt\s*\)\s*\)\s*\)/,
    );
    expect(copyCountSource).not.toMatch(/clerkUserId|userId/);
    expect(body(actionsSource, "saveModel")).toMatch(/db\.batch\(\[\s*insert\s*,\s*copyCountIncrement\(startedFromId\)\s*\]\)/);
  });
});

/**
 * The files kept OUT of the owner walk on purpose (Phase 21, 21-08; 21-RESEARCH.md Pattern 2). The walk above proves every
 * statement is scoped to the caller's own rows; these six files cannot be, because what they do is cross a board's owner:
 * a public read finds a board by its id for anyone, a rating or a report lands on a board somebody else made, the founder's
 * hide — and, like it, his Unhide (quick 261213-363) — updates a board he does not own, scoped by the founder check rather
 * than the owner column; the founder reads the boards he hid (quick 261213-363); and a copy raises its original's count.
 * Each is named here with the proof that stands in for the walk, so a new file in this family is a decision somebody had to make, not a gap nobody saw. The Shop's
 * one delete — a shaper taking back their own rating (quick 261213-34o) — is held to the walk's own rule here.
 *
 * Phase 29 (plan 29-04) adds a seventh, for a different reason: `lib/db/billing-writes.ts` is keyed by Stripe's customer.
 * Its case below says why and names its proof.
 */
describe("files kept out of the owner walk on purpose (Phase 21, 21-08)", () => {
  const exists = (path: string) => existsSync(join(REPO_ROOT, path));
  const readSource = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");

  it("app/actions/shop.ts: lib/db/shop-writes.test.ts covers it, naming the action file and the founder's Unhide", () => {
    expect(exists("app/actions/shop.ts")).toBe(true);
    expect(exists("lib/db/shop-writes.test.ts")).toBe(true);
    const proof = readSource("lib/db/shop-writes.test.ts");
    expect(proof).toContain("app/actions/shop.ts");
    expect(proof).toContain("unhideModel");
    expect(proof).toContain("unhideModelById");
  });

  it("lib/db/shop-writes.ts: lib/db/shop-writes.test.ts covers it, naming the write file", () => {
    expect(exists("lib/db/shop-writes.ts")).toBe(true);
    expect(readSource("lib/db/shop-writes.test.ts")).toContain("lib/db/shop-writes.ts");
  });

  it("lib/db/shop-queries.ts: lib/db/shop-queries.test.ts is its sibling, pinning the public predicate", () => {
    expect(exists("lib/db/shop-queries.ts")).toBe(true);
    expect(exists("lib/db/shop-queries.test.ts")).toBe(true);
    expect(readSource("lib/db/shop-queries.test.ts")).toContain("shop-queries");
  });

  it("lib/db/shop-logo-queries.ts: the one Shop read that selects an owner's id (on the server, for the premium check, never returned); lib/db/shop-logo-queries.test.ts is its proof", () => {
    expect(exists("lib/db/shop-logo-queries.ts")).toBe(true);
    expect(exists("lib/db/shop-logo-queries.test.ts")).toBe(true);
    expect(readSource("lib/db/shop-logo-queries.test.ts")).toContain("shop-logo-queries");
  });

  it("lib/db/shop-hidden-queries.ts: the founder's read of the boards he hid; lib/db/shop-hidden-queries.test.ts is its proof (quick 261213-363)", () => {
    expect(exists("lib/db/shop-hidden-queries.ts")).toBe(true);
    expect(exists("lib/db/shop-hidden-queries.test.ts")).toBe(true);
    expect(readSource("lib/db/shop-hidden-queries.test.ts")).toContain("lib/db/shop-hidden-queries.ts");
  });

  it("lib/db/copy-count.ts: one statement, one update of models, no owner named, no insert, no delete, no select (R6)", () => {
    expect(exists("lib/db/copy-count.ts")).toBe(true);
    const source = stripComments(readSource("lib/db/copy-count.ts"));
    expect(source).not.toMatch(/clerkUserId/);
    expect(source.match(/\bdb\.update\(models\)/g) ?? []).toHaveLength(1);
    expect(source).not.toMatch(/\bdb\.(insert|delete|select)\s*\(/);
  });

  // Phase 29 (plan 29-04). Billing's own statements cannot be held to the owner walk either: most are keyed by Stripe's
  // customer, not by the account's id, because that is how Stripe's own messages name an account. A message is acted on
  // only after Stripe's signature on it has been checked (lib/billing/webhook.ts), so the customer's id is vouched for by
  // Stripe; the statements a shaper's own press reaches are keyed by the session's own id (app/actions/billing.ts, walked
  // above). The file takes its database as a parameter and never says `db.`, so the walk could not read it anyway.
  it("lib/db/billing-writes.ts: keyed by Stripe's customer or by the session's own id; lib/db/billing-writes.test.ts pins every statement's SQL", () => {
    expect(exists("lib/db/billing-writes.ts")).toBe(true);
    expect(exists("lib/db/billing-writes.test.ts")).toBe(true);
    expect(readSource("lib/db/billing-writes.test.ts")).toContain("lib/db/billing-writes.ts");
    const source = stripComments(readSource("lib/db/billing-writes.ts"));
    // Every function that updates the account record is handed whose it is, the account's own id or its Stripe customer,
    // and names that very value against its own column.
    const updaters = source.split(/(?=\bexport\s+(?:async\s+)?function\s)/).filter((part) => /\.update\s*\(\s*accountEntitlements\b/.test(part));
    expect(updaters.length).toBeGreaterThan(0);
    for (const body of updaters) {
      expect(body, body.slice(0, 80)).toMatch(/eq\(\s*accountEntitlements\.(clerkUserId|stripeCustomerId)\s*,\s*\1\s*\)/);
    }
    // And it takes nothing away: no statement here deletes.
    expect(source).not.toMatch(/\.delete\s*\(/);
  });

  it("lib/db/shop-writes.ts: every delete names the owning user, in the walk's own form (quick 261213-34o — a shaper takes back only their own rating)", () => {
    const source = stripComments(readSource("lib/db/shop-writes.ts"));
    // Each statement read from its `db.` call to the next, as the walk reads them.
    const deletes = source
      .split(/(?=\bdb\.(?:select|insert|update|delete|batch)\s*\()/)
      .filter((statement) => statement.startsWith("db.delete("));
    expect(deletes.length).toBeGreaterThan(0);
    for (const statement of deletes) {
      expect(statement, statement.slice(0, 80)).toMatch(/eq\(\s*[A-Za-z_][A-Za-z0-9_]*\.clerkUserId\s*,/);
    }
  });
});
