import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { offeredLookupKey } from "@/lib/billing/billing-copy";
import { BILLING_STAND_IN_COOKIE } from "@/lib/billing/billing-stand-in";
import { LIVE_ORIGIN } from "@/lib/billing/return-path";
import { BRAND_STAND_IN_COOKIE } from "@/lib/brand/brand-stand-in";
import { TIER_VIEW_COOKIE, type AccountRecord } from "@/lib/entitlements/reader";
import { sellerAnswer, sellerAnswerOf } from "./seller-server";

/**
 * The seller's name and address (Phase 30, D-19): the rule for a copy of the site that has both settings, one or
 * none, and the three billing actions that read them. The session, the request's cookies and headers, the account
 * record's one read and Stripe are fakes; the reader's rules, the suite's stand-in and the actions are the real ones.
 *
 * **Every name and address in this file is made up, and says so.** The seller's own are the founder's: they are in no
 * file of this repository, and no test may hold one.
 */

const MADE_UP_NAME = "Example Seller (a made-up name)";
const MADE_UP_ADDRESS = "1 Example Street, Example Town, CA 00000";

const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId: session.userId, sessionClaims: null })) }));

const request = vi.hoisted(() => ({ origin: null as string | null, cookies: {} as Record<string, string> }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => (Object.hasOwn(request.cookies, name) ? { name, value: request.cookies[name] } : undefined),
  })),
  headers: vi.fn(async () => ({ get: (name: string) => (name === "origin" ? request.origin : null) })),
}));

const readAccountEntitlement = vi.hoisted(() => vi.fn<(clerkId: string) => Promise<AccountRecord | null>>(async () => null));
vi.mock("@/lib/db/queries", () => ({ readAccountEntitlement }));

// Stripe and the database behind it: a server with a key hands back something, and one without hands back nothing.
const stripe = vi.hoisted(() => ({
  hasKey: true,
  syncForOwner: vi.fn(async () => ({ kind: "synced", standing: null })),
  startCheckoutFor: vi.fn(async () => ({ kind: "go", url: "https://stripe.example.test/pay" })),
  startMoveUpFor: vi.fn(async () => ({ kind: "go", url: "https://stripe.example.test/move-up" })),
}));
vi.mock("@/lib/billing/server-deps", () => ({ billingDepsForServer: () => (stripe.hasKey ? { now: () => new Date() } : null) }));
vi.mock("@/lib/billing/stripe-client", () => ({
  describeStripeError: () => "an error",
  moveUpStripeForServer: () => (stripe.hasKey ? {} : null),
  portalStripeForServer: () => null,
}));
vi.mock("@/lib/billing/sync", async (original) => ({ ...(await original<typeof import("@/lib/billing/sync")>()), syncForOwner: stripe.syncForOwner }));
vi.mock("@/lib/billing/checkout", async (original) => ({ ...(await original<typeof import("@/lib/billing/checkout")>()), startCheckoutFor: stripe.startCheckoutFor }));
vi.mock("@/lib/billing/move-up", async (original) => ({ ...(await original<typeof import("@/lib/billing/move-up")>()), startMoveUpFor: stripe.startMoveUpFor }));
// The day the Terms are dated is another test's business: a made-up day stands in for the file's.
vi.mock("@/lib/legal/read-document", () => ({ readTermsDay: vi.fn(async () => "January 1, 2001") }));

const { refreshMyPlan, sellerLine, startCheckout, startMoveUp } = await import("@/app/actions/billing");

const DEV_ORIGIN = "http://localhost:3000";

/** This server's settings for one test. The two seller settings are left out unless they are named. */
function settings(values: { nodeEnv?: string; live?: string; vercelEnv?: string; suite?: boolean; name?: string; address?: string }) {
  vi.stubEnv("NODE_ENV", values.nodeEnv ?? "development");
  vi.stubEnv("SHAPER_TIERS_LIVE", values.live ?? "1");
  vi.stubEnv("VERCEL_ENV", values.vercelEnv);
  const flag = values.suite ? "1" : undefined;
  vi.stubEnv("SHAPER_TIER_PICKER", flag);
  vi.stubEnv("SHAPER_BRAND_STAND_IN", flag);
  vi.stubEnv("SHAPER_BILLING_STAND_IN", flag);
  vi.stubEnv("SHAPER_SELLER_NAME", values.name);
  vi.stubEnv("SHAPER_SELLER_ADDRESS", values.address);
}

const SET = { name: MADE_UP_NAME, address: MADE_UP_ADDRESS };
/** The live site: a production build, asked from the live site's own address. */
const LIVE_SITE = { nodeEnv: "production" };

let errorLog: ReturnType<typeof vi.spyOn>;
let otherLogs: ReturnType<typeof vi.spyOn>[];
let shaperNumber = 0;
/** A signed-in shaper nobody has been before, so one test's counted asks are never another's. */
function signedIn(): string {
  shaperNumber += 1;
  session.userId = `user_seller_line_${shaperNumber}`;
  return session.userId;
}

beforeEach(() => {
  session.userId = null;
  request.origin = DEV_ORIGIN;
  request.cookies = {};
  stripe.hasKey = true;
  readAccountEntitlement.mockReset();
  readAccountEntitlement.mockResolvedValue(null);
  stripe.syncForOwner.mockClear();
  stripe.startCheckoutFor.mockClear();
  stripe.startMoveUpFor.mockClear();
  settings({});
  errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
  otherLogs = (["log", "warn", "info", "debug"] as const).map((method) => vi.spyOn(console, method).mockImplementation(() => {}));
});

afterEach(() => {
  vi.unstubAllEnvs();
  errorLog.mockRestore();
  for (const spy of otherLogs) spy.mockRestore();
});

/** Everything this test's console was handed, as one text. */
const logged = () => JSON.stringify([errorLog, ...otherLogs].flatMap((spy) => spy.mock.calls));

describe("the rule for a copy of the site that has both settings, one or none", () => {
  it("both there, each with something other than spaces in it: the seller, with the spaces around each taken off", () => {
    for (const nodeEnv of ["production", "development", "test", undefined]) {
      expect(sellerAnswerOf({ nodeEnv, name: MADE_UP_NAME, address: MADE_UP_ADDRESS }), String(nodeEnv)).toEqual({ kind: "seller", name: MADE_UP_NAME, address: MADE_UP_ADDRESS });
      expect(sellerAnswerOf({ nodeEnv, name: `  ${MADE_UP_NAME}\n`, address: `\t${MADE_UP_ADDRESS}  ` }), String(nodeEnv)).toEqual({ kind: "seller", name: MADE_UP_NAME, address: MADE_UP_ADDRESS });
    }
  });

  const WITHOUT: [string, { name: string | undefined; address: string | undefined }][] = [
    ["neither", { name: undefined, address: undefined }],
    ["no name", { name: undefined, address: MADE_UP_ADDRESS }],
    ["no address", { name: MADE_UP_NAME, address: undefined }],
    ["an empty name", { name: "", address: MADE_UP_ADDRESS }],
    ["an empty address", { name: MADE_UP_NAME, address: "" }],
    ["a name of spaces alone", { name: "   ", address: MADE_UP_ADDRESS }],
    ["an address of spaces alone", { name: MADE_UP_NAME, address: " \t\n" }],
    ["both blank", { name: " ", address: " " }],
  ];

  it.each(WITHOUT)("outside a production build, %s is not set", (_what, without) => {
    for (const nodeEnv of ["development", "test", undefined, "", "Production"]) {
      expect(sellerAnswerOf({ nodeEnv, ...without }), String(nodeEnv)).toEqual({ kind: "not-set" });
    }
  });

  it.each(WITHOUT)("in a production build, %s is missing", (_what, without) => {
    expect(sellerAnswerOf({ nodeEnv: "production", ...without })).toEqual({ kind: "missing" });
  });

  it("only the answer that is the seller carries a name or an address", () => {
    expect(Object.keys(sellerAnswerOf({ nodeEnv: "production", name: MADE_UP_NAME, address: undefined }))).toEqual(["kind"]);
    expect(Object.keys(sellerAnswerOf({ nodeEnv: "development", name: undefined, address: MADE_UP_ADDRESS }))).toEqual(["kind"]);
  });
});

describe("the settings are read when they are asked for", () => {
  it("the answer follows the settings as they stand now, with nothing remembered from before", () => {
    settings({});
    expect(sellerAnswer()).toEqual({ kind: "not-set" });
    settings(SET);
    expect(sellerAnswer()).toEqual({ kind: "seller", name: MADE_UP_NAME, address: MADE_UP_ADDRESS });
    // A private mailbox in place of the first address: one setting changed, and the next answer has it.
    settings({ ...SET, address: "2 Example Mailbox Road #3, Example Town, CA 00000" });
    expect(sellerAnswer()).toEqual({ kind: "seller", name: MADE_UP_NAME, address: "2 Example Mailbox Road #3, Example Town, CA 00000" });
    settings({ ...LIVE_SITE, name: MADE_UP_NAME });
    expect(sellerAnswer()).toEqual({ kind: "missing" });
  });
});

describe("sellerLine: the one action that answers a payment window's question", () => {
  it("takes nothing", () => {
    expect(sellerLine).toHaveLength(0);
  });

  it("signed out, the caller is told to sign in, whatever is set, and is handed no name and no address", async () => {
    for (const [values, origin] of [
      [SET, DEV_ORIGIN],
      [{}, DEV_ORIGIN],
      [{ ...LIVE_SITE, ...SET }, LIVE_ORIGIN],
      [LIVE_SITE, LIVE_ORIGIN],
    ] as const) {
      settings(values);
      request.origin = origin;
      const answer = await sellerLine();
      expect(answer).toEqual({ kind: "sign-in" });
      expect(JSON.stringify(answer)).not.toContain("Example");
    }
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("signed out on a live site, the suite's cookies change nothing: the stand-in is dead in a production build", async () => {
    settings({ ...LIVE_SITE, ...SET, suite: true });
    request.origin = LIVE_ORIGIN;
    request.cookies = { [TIER_VIEW_COOKIE]: "free", [BRAND_STAND_IN_COOKIE]: "wide", [BILLING_STAND_IN_COOKIE]: "none" };
    expect(await sellerLine()).toEqual({ kind: "sign-in" });
  });

  it("the browser suite's pretend shaper is the one exception, as for every billing action: with payment open it is answered the seller", async () => {
    settings({ ...SET, suite: true });
    request.cookies = { [TIER_VIEW_COOKIE]: "free", [BRAND_STAND_IN_COOKIE]: "wide", [BILLING_STAND_IN_COOKIE]: "none" };
    expect(await sellerLine()).toEqual({ kind: "seller", name: MADE_UP_NAME, address: MADE_UP_ADDRESS });
    // The same pretend shaper on a copy with no settings: not set, and the window goes on working.
    settings({ suite: true });
    expect(await sellerLine()).toEqual({ kind: "not-set" });
    // A pretend server with no Stripe key: payment is not open, whatever is set.
    settings({ ...SET, suite: true });
    request.cookies = { ...request.cookies, [BILLING_STAND_IN_COOKIE]: "no-key" };
    expect(await sellerLine()).toEqual({ kind: "not-open" });
    // A plain visitor, whom the server does not count as a shaper: sign in.
    request.cookies = { [TIER_VIEW_COOKIE]: "free", [BILLING_STAND_IN_COOKIE]: "none" };
    expect(await sellerLine()).toEqual({ kind: "sign-in" });
    // No stand-in ever reads an account's record or asks Stripe anything.
    expect(readAccountEntitlement).not.toHaveBeenCalled();
    expect(stripe.syncForOwner).not.toHaveBeenCalled();
  });

  it.each([
    ["the go-live switch off", { live: "0" }, DEV_ORIGIN, true],
    ["the go-live switch at interim", { live: "interim" }, DEV_ORIGIN, true],
    ["a Preview copy, which is off whatever the switch says", { ...LIVE_SITE, vercelEnv: "preview" }, LIVE_ORIGIN, true],
    ["a server with no Stripe key", {}, DEV_ORIGIN, false],
    ["a site that is not the app's own", {}, "https://example.test", true],
    ["a live site asked from a dev server's address", LIVE_SITE, DEV_ORIGIN, true],
  ])("signed in with payment not open (%s): not open, whatever is set, with no name and no address", async (_why, values, origin, hasKey) => {
    signedIn();
    request.origin = origin;
    stripe.hasKey = hasKey;
    for (const seller of [SET, {}]) {
      settings({ ...values, ...seller });
      const answer = await sellerLine();
      expect(answer).toEqual({ kind: "not-open" });
      expect(JSON.stringify(answer)).not.toContain("Example");
    }
  });

  it("signed in with payment open: the seller, with the spaces around each value taken off", async () => {
    signedIn();
    settings({ name: `  ${MADE_UP_NAME} `, address: ` ${MADE_UP_ADDRESS}\n` });
    expect(await sellerLine()).toEqual({ kind: "seller", name: MADE_UP_NAME, address: MADE_UP_ADDRESS });
    // And on the live site, asked from the live site's own address.
    settings({ ...LIVE_SITE, ...SET });
    request.origin = LIVE_ORIGIN;
    expect(await sellerLine()).toEqual({ kind: "seller", name: MADE_UP_NAME, address: MADE_UP_ADDRESS });
  });

  it("signed in with payment open on a development copy with a setting missing: not set", async () => {
    signedIn();
    for (const seller of [{}, { name: MADE_UP_NAME }, { address: MADE_UP_ADDRESS }, { name: " ", address: MADE_UP_ADDRESS }]) {
      settings(seller);
      const answer = await sellerLine();
      expect(answer).toEqual({ kind: "not-set" });
      expect(JSON.stringify(answer)).not.toContain("Example");
    }
  });

  it("signed in with payment open on a production build with a setting missing: missing", async () => {
    signedIn();
    request.origin = LIVE_ORIGIN;
    for (const seller of [{}, { name: MADE_UP_NAME }, { address: MADE_UP_ADDRESS }, { name: MADE_UP_NAME, address: "   " }]) {
      settings({ ...LIVE_SITE, ...seller });
      const answer = await sellerLine();
      expect(answer).toEqual({ kind: "missing" });
      expect(JSON.stringify(answer)).not.toContain("Example");
    }
  });

  it("an account record that could not be read is answered as missing, with one fixed sentence in the log that carries no value", async () => {
    const userId = signedIn();
    settings(SET);
    readAccountEntitlement.mockRejectedValue(new Error(`could not read ${userId} at ${MADE_UP_ADDRESS}`));
    expect(await sellerLine()).toEqual({ kind: "missing" });
    const lines = errorLog.mock.calls.map((call: unknown[]) => call.join(" "));
    expect(lines).toContain("billing: the seller's line could not be answered, so the window was told to try again");
    expect(logged()).not.toContain("Example");
    expect(logged()).not.toContain(userId);
  });

  it("reads the caller's own record once a call, asks nothing of Stripe, writes nothing and logs nothing", async () => {
    const userId = signedIn();
    settings(SET);
    await sellerLine();
    await sellerLine();
    expect(readAccountEntitlement.mock.calls).toEqual([[userId], [userId]]);
    expect(stripe.syncForOwner).not.toHaveBeenCalled();
    expect(stripe.startCheckoutFor).not.toHaveBeenCalled();
    expect(stripe.startMoveUpFor).not.toHaveBeenCalled();
    expect(logged()).toBe("[]");
  });

  it("asked forty times in a row by one account it answers every time, and that account's allowance of plan reads is what it was before", async () => {
    signedIn();
    settings(SET);
    for (let ask = 1; ask <= 40; ask += 1) {
      expect(await sellerLine(), `ask ${ask}`).toEqual({ kind: "seller", name: MADE_UP_NAME, address: MADE_UP_ADDRESS });
    }
    // The allowance is thirty reads of Stripe in ten minutes. All thirty are still there: each one reaches Stripe.
    for (let read = 1; read <= 30; read += 1) {
      expect(await refreshMyPlan(), `read ${read}`).toEqual({ kind: "no-plan" });
    }
    expect(stripe.syncForOwner).toHaveBeenCalledTimes(30);
    // The thirty-first is the first one held back, exactly as it would have been with no seller's line asked for.
    expect(await refreshMyPlan()).toEqual({ kind: "try-again" });
    expect(stripe.syncForOwner).toHaveBeenCalledTimes(30);
    // And the seller's line is still answered after the allowance is used up.
    expect(await sellerLine()).toEqual({ kind: "seller", name: MADE_UP_NAME, address: MADE_UP_ADDRESS });
  });
});

describe("a live site with no seller to show sells nothing", () => {
  const press = () => startCheckout(offeredLookupKey("low", "month"), true, "any-version", "/", "America/Los_Angeles");
  const move = () => startMoveUp(true, "any-version", "/", "America/Los_Angeles");

  it("startCheckout with the answer missing: try again, before any yes is stored or any page of Stripe's is made", async () => {
    signedIn();
    request.origin = LIVE_ORIGIN;
    settings(LIVE_SITE);
    expect(await press()).toEqual({ kind: "try-again" });
    expect(stripe.startCheckoutFor).not.toHaveBeenCalled();
    expect(errorLog.mock.calls.map((call: unknown[]) => call.join(" "))).toEqual(["billing: the seller's name and address are not set on this site, so nothing was sold"]);
  });

  it("startMoveUp with the answer missing: try again, before any yes is stored or any page of Stripe's is made", async () => {
    signedIn();
    request.origin = LIVE_ORIGIN;
    settings({ ...LIVE_SITE, name: MADE_UP_NAME });
    expect(await move()).toEqual({ kind: "try-again" });
    expect(stripe.startMoveUpFor).not.toHaveBeenCalled();
    expect(errorLog.mock.calls.map((call: unknown[]) => call.join(" "))).toEqual(["billing: the seller's name and address are not set on this site, so no move up was started"]);
    expect(logged()).not.toContain("Example");
  });

  it("with the seller set, on the live site and on a development copy, both go on exactly as before", async () => {
    for (const [values, origin] of [
      [{ ...LIVE_SITE, ...SET }, LIVE_ORIGIN],
      [SET, DEV_ORIGIN],
    ] as const) {
      signedIn();
      request.origin = origin;
      settings(values);
      expect(await press()).toEqual({ kind: "go", url: "https://stripe.example.test/pay" });
      expect(await move()).toEqual({ kind: "go", url: "https://stripe.example.test/move-up" });
    }
    expect(stripe.startCheckoutFor).toHaveBeenCalledTimes(2);
    expect(stripe.startMoveUpFor).toHaveBeenCalledTimes(2);
    expect(logged()).toBe("[]");
  });

  it("with the seller not set on a development copy, both go on exactly as before", async () => {
    signedIn();
    settings({});
    expect(await press()).toEqual({ kind: "go", url: "https://stripe.example.test/pay" });
    expect(await move()).toEqual({ kind: "go", url: "https://stripe.example.test/move-up" });
    expect(stripe.startCheckoutFor).toHaveBeenCalledTimes(1);
    expect(stripe.startMoveUpFor).toHaveBeenCalledTimes(1);
  });

  it("the seller is never handed to the code that stores a yes or builds the words", async () => {
    signedIn();
    settings(SET);
    await press();
    await move();
    expect(JSON.stringify([stripe.startCheckoutFor.mock.calls, stripe.startMoveUpFor.mock.calls])).not.toContain("Example");
  });

  it("where payment is not open the answer is still that it is not open, with the seller missing or not", async () => {
    signedIn();
    request.origin = LIVE_ORIGIN;
    settings({ ...LIVE_SITE, live: "interim" });
    expect(await press()).toEqual({ kind: "not-open" });
    expect(await move()).toEqual({ kind: "not-open" });
    settings({ ...LIVE_SITE, ...SET, live: "interim" });
    expect(await press()).toEqual({ kind: "not-open" });
    expect(await move()).toEqual({ kind: "not-open" });
    expect(logged()).toBe("[]");
  });
});
