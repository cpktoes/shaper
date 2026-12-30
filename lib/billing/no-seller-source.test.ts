import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_ORIGIN } from "@/lib/billing/return-path";
import { CONTACT_ADDRESS } from "@/lib/contact/message";
import type { AccountRecord } from "@/lib/entitlements/reader";
import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import {
  COPY_BY_EMAIL_WORDS,
  OFFERED_PLANS,
  agreementTextOf,
  agreementVersionOf,
  agreementWords,
  agreementWordsVersion,
  moveUpWords,
  moveUpWordsVersion,
  termsLineText,
  wordsMark,
  type AgreementWords,
  type PlanInterval,
} from "./billing-copy";
import { earlyAgreementVersion, earlyAgreementWords, earlyMoveUpVersion, earlyMoveUpWords, type EarlyAgreementInput, type EarlyMoveUpInput } from "./early-copy";

/**
 * Neither payment window shows who is selling, and nothing waits for it (Phase 30, D-25; T-30-75, T-30-76).
 *
 * The founder ruled on 2026-12-30 that his name and address come off both payment windows. The two server settings
 * that held them, the one file that read them, the action that sent them to an open window and the rule that a site
 * without them sells nothing were all removed, not switched off. This test is what keeps them gone, in the house form
 * of a source test (`lib/entitlements/switch-source.test.ts`): read the real files, strip comments, and try each
 * detector on an invented offender before trusting it.
 *
 * 1. No file under `app/`, `components/`, `lib/`, `e2e/` or `scripts/`, and none of the three config files at the
 *    root, names either of the two old settings. Comments count here: nothing has a reason to spell one any more.
 * 2. None of them holds, in its code, the two words the old line began with.
 * 3. None of them names, in its code, the action that answered a window who is selling, the two files that held the
 *    old line and its settings, or the marks the window drew it under.
 * 4. The words of every window, for every plan and every buyer, hold none of it, and hold the line on how to get a
 *    copy by email exactly once.
 * 5. That line is part of what a yes is stored with, and so part of every window's version.
 * 6. The two presses that sell (a first plan's and a move up's) go on, on a built site with neither old setting
 *    there, and log nothing: the real actions, with the session, the request, the record's one read and Stripe played
 *    by fakes.
 *
 * They are text checks: a determined rewrite could slip past one. They are here so that an ordinary edit (the line put
 * back "for the footer", a setting read again) fails a test and is looked at by a person.
 *
 * **This file spells none of what it looks for**: each is put together from parts below, so the test does not find
 * itself. It types no name, no street, no town and no ZIP.
 */

// The fakes for rule 6. Nothing here touches the words files the other rules read.
const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId: session.userId, sessionClaims: null })) }));

const request = vi.hoisted(() => ({ origin: null as string | null }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => undefined })),
  headers: vi.fn(async () => ({ get: (name: string) => (name === "origin" ? request.origin : null) })),
}));

const readAccountEntitlement = vi.hoisted(() => vi.fn<(clerkId: string) => Promise<AccountRecord | null>>(async () => null));
vi.mock("@/lib/db/queries", () => ({ readAccountEntitlement }));

const stripe = vi.hoisted(() => ({
  startCheckoutFor: vi.fn(async () => ({ kind: "go", url: "https://stripe.example.test/pay" })),
  startMoveUpFor: vi.fn(async () => ({ kind: "go", url: "https://stripe.example.test/move-up" })),
}));
vi.mock("@/lib/billing/server-deps", () => ({ billingDepsForServer: () => ({ now: () => new Date() }) }));
vi.mock("@/lib/billing/stripe-client", () => ({ describeStripeError: () => "an error", moveUpStripeForServer: () => ({}), portalStripeForServer: () => null }));
vi.mock("@/lib/billing/checkout", async (original) => ({ ...(await original<typeof import("@/lib/billing/checkout")>()), startCheckoutFor: stripe.startCheckoutFor }));
vi.mock("@/lib/billing/move-up", async (original) => ({ ...(await original<typeof import("@/lib/billing/move-up")>()), startMoveUpFor: stripe.startMoveUpFor }));
vi.mock("@/lib/legal/read-document", () => ({ readTermsDay: vi.fn(async () => "January 1, 2001") }));

const actions = await import("@/app/actions/billing");

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** The stem both old settings were spelled on. */
const SETTING_STEM = ["SHAPER", "SELLER", ""].join("_");
/** The two words the old line began with, as it wrote them. */
const OLD_LINE_START = ["Sold", "by"].join(" ");
/** The name the old line's sentence went by in the code. */
const OLD_LINE_NAME = ["sold", "By"].join("");
/** The word every one of the old names was built on. */
const WHO = ["sel", "ler"].join("");

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|[^:"'`])\/\/.*$/, "$1"))
    .join("\n");
}

const SKIP_DIRS = new Set(["node_modules", ".next", "test-results", "playwright-report"]);
const CODE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/;

/** Every code file under these folders as repository-relative paths: unit tests, browser tests and fixtures included. */
function sourceFiles(folders: readonly string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name) && !name.startsWith(".")) walk(path);
      } else if (CODE_FILE.test(name) && !name.endsWith(".d.ts")) {
        out.push(relative(REPO_ROOT, path).split(sep).join("/"));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

const FOLDERS = ["app", "components", "lib", "e2e", "scripts"];
/** The browser suite's two configs and Next's own: where a setting for the suite's server, or the site's, would be typed. */
const ROOT_CONFIGS = ["playwright.config.ts", "playwright.prod.config.ts", "next.config.ts"];
const EVERYTHING = [...sourceFiles(FOLDERS), ...ROOT_CONFIGS];

const read = (relativePath: string) => readFileSync(join(REPO_ROOT, relativePath), "utf8");

// ---------------------------------------------------------------------------------------------------------------------
// The detectors. Each is a small pure function over a file's path and text, so a case can hand it an invented offender.

const NAMES_A_SETTING = new RegExp(`\\b${SETTING_STEM}[A-Z0-9_]*`);
const HOLDS_THE_OLD_LINE = new RegExp(`\\b${OLD_LINE_START.replace(" ", "\\s+")}\\b|\\b${OLD_LINE_NAME}\\b`);
/** The action and its types, the two files, and the window's marks, however each is cased or joined. */
const NAMES_THE_OLD_PARTS = new RegExp(`${WHO}[-_ ]?line|${WHO}-server|${WHO}[-_ ]?answer|agreement-(?:no-)?${WHO}`, "i");

/** Rule 1, for one file's whole text, comments included. A sentence, or null. */
function settingViolation(path: string, text: string): string | null {
  const found = text.match(NAMES_A_SETTING);
  return found ? `${path} names ${found[0]}: the two settings that held who is selling are gone, and nothing reads or sets them (D-25)` : null;
}

/** Rule 2, for one file's code (comments stripped). A sentence, or null. */
function oldLineViolation(path: string, stripped: string): string | null {
  const found = stripped.match(HOLDS_THE_OLD_LINE);
  return found ? `${path} holds "${found[0]}": neither payment window says who is selling (D-25)` : null;
}

/** Rule 3, for one file's code (comments stripped). A sentence, or null. */
function oldPartsViolation(path: string, stripped: string): string | null {
  const found = stripped.match(NAMES_THE_OLD_PARTS);
  return found ? `${path} names ${found[0]}: the action that answered a window who is selling, its files and its marks are gone (D-25)` : null;
}

describe("no file names the two old settings, holds the old line or names what answered it (D-25)", () => {
  it("walks the app, its components, its library, its browser tests, its scripts and the three root configs", () => {
    expect(EVERYTHING.length).toBeGreaterThan(500);
    for (const path of ["app/actions/billing.ts", "components/billing/agreement-window.tsx", "lib/billing/billing-copy.ts", "e2e/billing.spec.ts", "scripts/stripe-test-checkout.ts"]) {
      expect(EVERYTHING, path).toContain(path);
    }
    // Fixtures and tests are walked too, this file among them.
    expect(EVERYTHING).toContain("lib/billing/no-seller-source.test.ts");
    expect(EVERYTHING.some((path) => path.includes("/__fixtures__/"))).toBe(true);
    for (const config of ROOT_CONFIGS) expect(existsSync(join(REPO_ROOT, config)), config).toBe(true);
  });

  it("the files that held it are gone", () => {
    const gone = [
      `lib/${WHO}-server.ts`,
      `lib/${WHO}-server.test.ts`,
      `lib/billing/${WHO}-line.ts`,
      `lib/billing/${WHO}-line.test.ts`,
      `lib/billing/${WHO}-source.test.ts`,
      `e2e/${WHO}-line.spec.ts`,
      `e2e/prod/${WHO}-line.spec.ts`,
    ];
    for (const path of gone) expect(existsSync(join(REPO_ROOT, path)), path).toBe(false);
  });

  it("no file names either setting, in its code or in a comment", () => {
    const found = EVERYTHING.map((path) => settingViolation(path, read(path))).filter((said) => said !== null);
    expect(found).toEqual([]);
  });

  it("no file's code holds the two words the old line began with", () => {
    const found = EVERYTHING.map((path) => oldLineViolation(path, stripComments(read(path)))).filter((said) => said !== null);
    expect(found).toEqual([]);
  });

  it("no file's code names the action that answered a window, the two files, or the window's marks for it", () => {
    const found = EVERYTHING.map((path) => oldPartsViolation(path, stripComments(read(path)))).filter((said) => said !== null);
    expect(found).toEqual([]);
  });

  it("each detector finds an invented offender, and passes what is allowed", () => {
    // Rule 1: a setting read, a setting typed for the suite's server, a setting named in a comment.
    expect(settingViolation("lib/x.ts", `const name = process.env.${SETTING_STEM}NAME;`)).toMatch(/names/);
    expect(settingViolation("playwright.config.ts", `env: { ${SETTING_STEM}ADDRESS: "a made-up value" }`)).toMatch(/names/);
    expect(settingViolation("lib/x.ts", `// set ${SETTING_STEM}NAME in Vercel`)).toMatch(/names/);
    expect(settingViolation("lib/x.ts", "const flag = process.env.SHAPER_SOME_OTHER_SETTING;")).toBeNull();

    // Rule 2: the sentence, the sentence across a line break, and its old name. A comment and other words are let be.
    expect(oldLineViolation("lib/x.ts", `const line = \`${OLD_LINE_START} \${name}.\`;`)).toMatch(/holds/);
    expect(oldLineViolation("lib/x.ts", `"${OLD_LINE_START.replace(" ", "\n")} someone"`)).toMatch(/holds/);
    expect(oldLineViolation("lib/x.ts", `COPY.${OLD_LINE_NAME}(name, address)`)).toMatch(/holds/);
    expect(oldLineViolation("lib/x.ts", stripComments(`// Half price is ${OLD_LINE_START.toLowerCase()} the server alone.\nconst a = 1;`))).toBeNull();
    expect(oldLineViolation("lib/x.ts", `const said = "a plan ${OLD_LINE_START.toLowerCase()} the month";`)).toBeNull();

    // Rule 3: the action, its result type, its stand-in, an import of either file, and the window's two marks.
    expect(oldPartsViolation("components/x.tsx", `import { ${WHO}Line } from "@/app/actions/billing";`)).toMatch(/names/);
    expect(oldPartsViolation("components/x.tsx", `type Drawn = ${WHO[0].toUpperCase()}${WHO.slice(1)}LineResult;`)).toMatch(/names/);
    expect(oldPartsViolation("app/x.ts", `async function standIn${WHO[0].toUpperCase()}${WHO.slice(1)}Line() {}`)).toMatch(/names/);
    expect(oldPartsViolation("app/x.ts", `import { x } from "@/lib/${WHO}-server";`)).toMatch(/names/);
    expect(oldPartsViolation("app/x.ts", `import { x } from "@/lib/billing/${WHO}-line";`)).toMatch(/names/);
    expect(oldPartsViolation("app/x.ts", `if (${WHO}Answer().kind === "missing") return;`)).toMatch(/names/);
    expect(oldPartsViolation("e2e/x.spec.ts", `page.locator("[data-agreement-${WHO}]")`)).toMatch(/names/);
    expect(oldPartsViolation("components/x.tsx", `data-agreement-no-${WHO}=""`)).toMatch(/names/);
    // Stripe selling under Managed Payments is still said, and is none of it.
    expect(oldPartsViolation("lib/x.ts", `it("is a subscription with Stripe as the ${WHO}", () => {});`)).toBeNull();
    expect(oldPartsViolation("lib/x.ts", `const note = "a ${WHO} in California";`)).toBeNull();
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The words of every window.

/** The day the Terms of Service are dated, read from the real Terms page. Never typed here. */
const TERMS_DAY = termsEffectiveDay(readFileSync(join(REPO_ROOT, LEGAL_DOCUMENTS.terms.file), "utf8"))!;
/** Three made-up days, each written the way a window writes a day. */
const FIRST_PAYMENT_DAY = "Feb 5, 2027";
const RENEWS_ON = "Jan 20, 2027";
const HALF_PRICE_LAST_DAY = "Mar 5, 2027";
const INTERVALS: readonly PlanInterval[] = ["month", "year"];

interface Window {
  place: string;
  words: AgreementWords | null;
  /** The version the app's own code gives these words. */
  version: string | null;
}

/** An early user's words for one plan, with the half price worked out from the tier table. */
function earlyWindow(place: string, lookupKey: string, usualCents: number, more: Partial<EarlyAgreementInput>): Window {
  const input: EarlyAgreementInput = { lookupKey, earlyCents: usualCents / 2, usualCents, freeMonth: false, termsDay: TERMS_DAY, ...more };
  return { place, words: earlyAgreementWords(input), version: earlyAgreementVersion(input) };
}

/** An early user's move up, inside the 60 days or after them. */
function earlyMove(place: string, interval: PlanInterval, late: boolean): Window {
  const usualCents = TIER_PRICE_CENTS.high[interval];
  const input: EarlyMoveUpInput = {
    interval,
    renewsOn: RENEWS_ON,
    cents: late ? usualCents : usualCents / 2,
    usualCents,
    halfPriceLastDay: late ? HALF_PRICE_LAST_DAY : null,
    termsDay: TERMS_DAY,
  };
  return { place, words: earlyMoveUpWords(input), version: earlyMoveUpVersion(input) };
}

/** Every window a buyer can be shown: each plan, by the month and by the year, for every kind of buyer, and each move up. */
const WINDOWS: readonly Window[] = [
  ...OFFERED_PLANS.flatMap((plan): Window[] => [
    { place: `${plan.lookupKey}, not an early user`, words: agreementWords(plan.lookupKey, TERMS_DAY), version: wordsMark(agreementTextOf(agreementWords(plan.lookupKey, TERMS_DAY)!)) },
    // In the free month the lower plan's first payment waits and its words name the day; the top plan is paid for
    // that day and its words say so (plan 32-10, 32-CONTEXT D-14).
    earlyWindow(`${plan.lookupKey}, an early user in the free month`, plan.lookupKey, plan.cents, plan.tier === "high" ? { freeMonth: true, paysToday: true } : { freeMonth: true, firstPaymentDay: FIRST_PAYMENT_DAY }),
    earlyWindow(`${plan.lookupKey}, an early user in the free month's last two hours`, plan.lookupKey, plan.cents, { freeMonth: true }),
    earlyWindow(`${plan.lookupKey}, an early user after the free month`, plan.lookupKey, plan.cents, {}),
    ...(plan.tier === "high"
      ? [
          earlyWindow(`${plan.lookupKey}, in place of the lower plan not yet charged`, plan.lookupKey, plan.cents, {
            freeMonth: true,
            paysToday: true,
            replacesLowerPlan: true,
          }),
        ]
      : []),
  ]),
  ...INTERVALS.flatMap((interval): Window[] => [
    { place: `move up by the ${interval}`, words: moveUpWords(interval, RENEWS_ON, TERMS_DAY), version: moveUpWordsVersion(interval, RENEWS_ON, TERMS_DAY) },
    earlyMove(`an early user's move up by the ${interval}, inside the 60 days`, interval, false),
    earlyMove(`an early user's move up by the ${interval}, after the 60 days`, interval, true),
  ]),
];

/** The same words as one text, with the copy-by-email line left out: what was stored before this ruling. */
function textWithoutCopyLine(words: AgreementWords): string {
  return [words.title, ...words.lines, termsLineText(words.terms), words.tick].join("\n");
}

describe("the words of every window: no seller, and how to get a copy by email, once (D-25)", () => {
  it("covers every plan by the month and by the year for every kind of buyer, and both kinds of move up", () => {
    // Four plans, four kinds of buyer each, the top plan twice more in the lower plan's place, and six move-up windows.
    expect(WINDOWS).toHaveLength(4 * 4 + 2 + 6);
    for (const { place, words, version } of WINDOWS) {
      expect(words, place).not.toBeNull();
      expect(version, place).not.toBeNull();
    }
    expect(new Set(WINDOWS.map(({ version }) => version)).size).toBe(WINDOWS.length);
  });

  it("the line is the founder's sentence, with the support address the rest of the app uses", () => {
    expect(COPY_BY_EMAIL_WORDS).toBe(`Email ${CONTACT_ADDRESS} for a copy of this and our refund policy.`);
    expect(COPY_BY_EMAIL_WORDS).toBe("Email support@shaperassistant.com for a copy of this and our refund policy.");
  });

  it("no window's words say who is selling, name a setting or hold the old line", () => {
    for (const { place, words } of WINDOWS) {
      const everything = [agreementTextOf(words!), words!.go, words!.cancel].join("\n");
      expect(everything, place).not.toMatch(new RegExp(OLD_LINE_START.replace(" ", "\\s+"), "i"));
      expect(everything, place).not.toMatch(new RegExp(WHO, "i"));
      expect(everything, place).not.toContain(SETTING_STEM);
    }
  });

  it("every window holds the copy-by-email line exactly once, after the Terms line and before the words beside the box", () => {
    for (const { place, words } of WINDOWS) {
      expect(words!.copyByEmail, place).toBe(COPY_BY_EMAIL_WORDS);
      const stored = agreementTextOf(words!).split("\n");
      expect(stored.filter((line) => line === COPY_BY_EMAIL_WORDS), place).toHaveLength(1);
      expect(stored.filter((line) => line.includes("for a copy of this")), place).toHaveLength(1);
      // The stored text ends: the Terms line, the copy-by-email line, the words beside the box.
      expect(stored.slice(-3), place).toEqual([termsLineText(words!.terms), COPY_BY_EMAIL_WORDS, words!.tick]);
      // It is its own field: no line above the Terms line repeats it.
      expect(words!.lines, place).not.toContain(COPY_BY_EMAIL_WORDS);
    }
  });

  it("the line is in every window's version: each differs from the version of the same words without it", () => {
    for (const { place, words, version } of WINDOWS) {
      expect(version, place).toBe(wordsMark(agreementTextOf(words!)));
      expect(version, place).not.toBe(wordsMark(textWithoutCopyLine(words!)));
    }
    // A first plan's version is worked out from all four plans' words, and it moved too.
    const withoutLine = agreementVersionOf(OFFERED_PLANS.map((plan) => textWithoutCopyLine(agreementWords(plan.lookupKey, TERMS_DAY)!)));
    expect(agreementWordsVersion(TERMS_DAY)).not.toBeNull();
    expect(agreementWordsVersion(TERMS_DAY)).not.toBe(withoutLine);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The two presses that sell.

describe("a built site sells with neither old setting there, and no answer of either press speaks of who is selling (D-25)", () => {
  let logs: ReturnType<typeof vi.spyOn>[];

  beforeEach(() => {
    session.userId = "user_buying_with_no_settings";
    request.origin = LIVE_ORIGIN;
    readAccountEntitlement.mockResolvedValue(null);
    stripe.startCheckoutFor.mockClear();
    stripe.startMoveUpFor.mockClear();
    // The live site: a production build, the new rules on, and neither of the two old settings in the server's own.
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SHAPER_TIERS_LIVE", "1");
    vi.stubEnv("VERCEL_ENV", undefined);
    for (const end of ["NAME", "ADDRESS"]) vi.stubEnv(`${SETTING_STEM}${end}`, undefined);
    logs = (["error", "log", "warn", "info", "debug"] as const).map((method) => vi.spyOn(console, method).mockImplementation(() => {}));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    for (const spy of logs) spy.mockRestore();
  });

  const logged = () => JSON.stringify(logs.flatMap((spy) => spy.mock.calls));

  it("neither old setting is in this server's own settings", () => {
    expect(Object.keys(process.env).filter((name) => name.startsWith(SETTING_STEM))).toEqual([]);
  });

  it("a first plan's press goes on to the checkout, and nothing is logged", async () => {
    expect(await actions.startCheckout(OFFERED_PLANS[0].lookupKey, true, "any-version", "/", "America/Los_Angeles")).toEqual({ kind: "go", url: "https://stripe.example.test/pay" });
    expect(stripe.startCheckoutFor).toHaveBeenCalledTimes(1);
    expect(logged()).toBe("[]");
  });

  it("a move up's press goes on to Stripe's page, and nothing is logged", async () => {
    expect(await actions.startMoveUp(true, "any-version", "/", "America/Los_Angeles")).toEqual({ kind: "go", url: "https://stripe.example.test/move-up" });
    expect(stripe.startMoveUpFor).toHaveBeenCalledTimes(1);
    expect(logged()).toBe("[]");
  });

  it("nothing either press hands the code that sells says who is selling", async () => {
    await actions.startCheckout(OFFERED_PLANS[0].lookupKey, true, "any-version", "/", "America/Los_Angeles");
    await actions.startMoveUp(true, "any-version", "/", "America/Los_Angeles");
    expect(JSON.stringify([stripe.startCheckoutFor.mock.calls, stripe.startMoveUpFor.mock.calls])).not.toMatch(new RegExp(WHO, "i"));
  });

  it("the actions file exports no action that answers who is selling", () => {
    expect(Object.keys(actions).filter((name) => new RegExp(WHO, "i").test(name))).toEqual([]);
  });
});
