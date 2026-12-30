import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { foundingDates } from "@/lib/entitlements/founding";
import { opensBeforeFirstCharge, paidFactsFrom, type StripeSubscriptionLike } from "./plan-state";
import { PORTAL_PAGES, type PortalPage } from "./plan-view";
import { forgetPortalSetup, payPageFor, portalAddressFor, portalSessionParams, type PortalBill, type PortalRow, type PortalSessionParams, type PortalStripe } from "./portal";
import { PORTAL_MARK_KEY, PORTAL_PRICE_LIST_EXPAND, observedPortalSetup, type ObservedPortalSetup, type PortalSetupFromStripe } from "./portal-configs";
import { PLAN_MARK, PLAN_MARK_CHANGED, RETURN_PATHS } from "./return-path";
import { PRICES, PRODUCTS } from "./stripe-catalog";
import { portalStripeOn } from "./stripe-client";

/**
 * Which of Stripe's pages a Your plan button opens (Phase 29, plan 29-05; D-03, D-05). Stripe is a stand-in kept in
 * this file: nothing here touches a network.
 *
 * Every id below is made up for these tests, with hyphens and words in it, and stands for no real customer, plan or
 * setup.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

const ORIGIN = "http://localhost:3295";
const CUSTOMER = "cus_made-up-for-portal-tests";
const PLAN = "sub_made-up-for-portal-tests";
const MANAGE = "bpc_made-up-manage-setup";

/** One portal setup as Stripe would answer it, carrying the mark it is found by. */
function setupFromStripe(mark: string | null, id: string): PortalSetupFromStripe {
  return {
    id,
    active: true,
    is_default: false,
    livemode: false,
    metadata: mark === null ? {} : { [PORTAL_MARK_KEY]: mark },
    name: mark,
    business_profile: { headline: null, privacy_policy_url: null, terms_of_service_url: null },
    default_return_url: null,
    login_page: { enabled: false },
    features: {
      customer_update: { enabled: false },
      subscription_update: { enabled: false, default_allowed_updates: [], products: null, proration_behavior: "none" },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
    },
  };
}

const setup = (mark: string | null, id: string): ObservedPortalSetup => observedPortalSetup(setupFromStripe(mark, id));

/**
 * Every setup a real account holds: the one for managing a plan, the six for moving up (two for a normal price, and
 * since plan 30-04 four for an early user's half price) and Stripe's own. The old free-choice `founders` setup is
 * retired and switched off, so it is not among them.
 */
const EVERY_SETUP = [
  setup(null, "bpc_made-up-stripes-own-default"),
  setup("move-up-month", "bpc_made-up-move-up-month"),
  setup("founders-move-up-month", "bpc_made-up-half-month"),
  setup("manage", MANAGE),
  setup("move-up-year", "bpc_made-up-move-up-year"),
  setup("founders-move-up-year", "bpc_made-up-half-year"),
  setup("founders-late-move-up-month", "bpc_made-up-late-month"),
  setup("founders-late-move-up-year", "bpc_made-up-late-year"),
];

/** A stand-in for Stripe's portal: it keeps what it was asked and answers what the test hands it. */
function fakePortal(options: { setups?: ObservedPortalSetup[]; bill?: PortalBill | null } = {}) {
  const state = {
    setups: options.setups ?? EVERY_SETUP,
    bill: options.bill === undefined ? null : options.bill,
    failCreate: [] as unknown[],
    failSetups: false,
    noAddress: false,
  };
  const calls: string[] = [];
  const sessions: PortalSessionParams[] = [];
  const portal: PortalStripe = {
    async portalSetups() {
      calls.push("portalSetups");
      if (state.failSetups) throw new Error("Stripe is down");
      return state.setups;
    },
    async createPortalSession(params) {
      calls.push("createPortalSession");
      sessions.push(params);
      const failure = state.failCreate.shift();
      if (failure !== undefined) throw failure;
      return state.noAddress ? null : `https://billing.stripe.example/session/${sessions.length}`;
    },
    async latestBill(customerId) {
      calls.push(`latestBill ${customerId}`);
      return state.bill;
    },
  };
  return { state, calls, sessions, deps: { portal } };
}

/** A shaper's own row with a plan that renews. */
const row = (overrides: Partial<PortalRow> = {}): PortalRow => ({ stripeCustomerId: CUSTOMER, stripeSubscriptionId: PLAN, paidStatus: "active", paidCancelAt: null, ...overrides });

const RETURN_URL = `${ORIGIN}/pricing?${PLAN_MARK}=${PLAN_MARK_CHANGED}`;
const ask = (fake: ReturnType<typeof fakePortal>, page: PortalPage, theRow: PortalRow | null = row()) => portalAddressFor(fake.deps, { page, row: theRow, origin: ORIGIN, returnPath: "/pricing" });

beforeEach(() => {
  forgetPortalSetup();
});

describe("each page's session, as Stripe is asked for it", () => {
  it("the card: the manage setup's own front page, for the row's customer, with nothing opened straight away", async () => {
    const fake = fakePortal();
    expect(await ask(fake, "card")).toEqual({ kind: "go", url: "https://billing.stripe.example/session/1" });
    expect(fake.sessions).toEqual([{ customer: CUSTOMER, configuration: MANAGE, return_url: RETURN_URL }]);
  });

  it("the bills: the same front page", async () => {
    const fake = fakePortal();
    expect(await ask(fake, "bills")).toMatchObject({ kind: "go" });
    expect(fake.sessions).toEqual([{ customer: CUSTOMER, configuration: MANAGE, return_url: RETURN_URL }]);
  });

  it("cancelling: straight on cancelling the row's one plan, and back to the app when it is done", async () => {
    const fake = fakePortal();
    expect(await ask(fake, "cancel")).toMatchObject({ kind: "go" });
    expect(fake.sessions).toEqual([
      {
        customer: CUSTOMER,
        configuration: MANAGE,
        return_url: RETURN_URL,
        flow_data: {
          type: "subscription_cancel",
          subscription_cancel: { subscription: PLAN },
          after_completion: { type: "redirect", redirect: { return_url: RETURN_URL } },
        },
      },
    ]);
  });

  it.each(["active", "trialing", "past_due"])("a plan that is %s can be cancelled straight away", async (paidStatus) => {
    const fake = fakePortal();
    expect(await ask(fake, "cancel", row({ paidStatus }))).toMatchObject({ kind: "go" });
    expect(fake.sessions[0].flow_data?.subscription_cancel.subscription).toBe(PLAN);
  });

  it("paying what is owed on a plan whose renewal failed: the bill's own pay page when the latest bill is open, and no session is made", async () => {
    const fake = fakePortal({ bill: { status: "open", payPage: "https://invoice.stripe.example/made-up-bill" } });
    expect(await ask(fake, "pay", row({ paidStatus: "past_due" }))).toEqual({ kind: "go", url: "https://invoice.stripe.example/made-up-bill" });
    expect(fake.calls).toEqual([`latestBill ${CUSTOMER}`]);
    expect(fake.sessions).toEqual([]);
  });

  it("paying with no open bill to open: the front page, where Stripe lists what is owed", async () => {
    for (const bill of [null, { status: "paid", payPage: "https://invoice.stripe.example/made-up-bill" }, { status: "open", payPage: null }]) {
      forgetPortalSetup();
      const fake = fakePortal({ bill });
      expect(await ask(fake, "pay", row({ paidStatus: "past_due" }))).toEqual({ kind: "go", url: "https://billing.stripe.example/session/1" });
      expect(fake.sessions).toEqual([{ customer: CUSTOMER, configuration: MANAGE, return_url: RETURN_URL }]);
    }
  });

  // After a move up whose payment was declined, Stripe leaves the plan `active` with its latest bill OPEN and the
  // change waiting (the founder's sandbox sitting, 29-SANDBOX.md). That is not a failed renewal.
  it.each(["active", "trialing", "canceled", "unpaid", "incomplete", null])(
    "a plan that is %s with an open latest bill is not a failed renewal: its bill is never opened, and Stripe is not asked for it",
    async (paidStatus) => {
      const fake = fakePortal({ bill: { status: "open", payPage: "https://invoice.stripe.example/made-up-bill" } });
      expect(await ask(fake, "pay", row({ paidStatus }))).toEqual({ kind: "go", url: "https://billing.stripe.example/session/1" });
      expect(fake.calls).toEqual(["portalSetups", "createPortalSession"]);
      expect(fake.sessions).toEqual([{ customer: CUSTOMER, configuration: MANAGE, return_url: RETURN_URL }]);
    },
  );

  it("every one comes back to the page handed in, on the site handed in, with the mark set to changed", async () => {
    for (const returnPath of RETURN_PATHS) {
      for (const page of PORTAL_PAGES) {
        const fake = fakePortal();
        await portalAddressFor(fake.deps, { page, row: row(), origin: "https://www.shaperassistant.com", returnPath });
        const params = fake.sessions[0];
        expect(params.return_url, `${page} from ${returnPath}`).toBe(`https://www.shaperassistant.com${returnPath}?${PLAN_MARK}=${PLAN_MARK_CHANGED}`);
        if (params.flow_data) expect(params.flow_data.after_completion.redirect.return_url).toBe(params.return_url);
      }
    }
  });
});

describe("whose customer and whose plan (T-29-24)", () => {
  it("the customer and the plan's id come from the row handed in and from nowhere else", async () => {
    const fake = fakePortal();
    const theirs = row({ stripeCustomerId: "cus_made-up-another-shaper", stripeSubscriptionId: "sub_made-up-another-plan" });
    await ask(fake, "cancel", theirs);
    expect(fake.sessions[0].customer).toBe("cus_made-up-another-shaper");
    expect(fake.sessions[0].flow_data?.subscription_cancel.subscription).toBe("sub_made-up-another-plan");
    expect(JSON.stringify(fake.sessions)).not.toContain(CUSTOMER);
    expect(JSON.stringify(fake.sessions)).not.toContain(PLAN);
  });

  it("portalAddressFor takes a page, a row, a site and a path: there is no way to hand it a customer or a plan beside the row", () => {
    const source = readFileSync(join(REPO_ROOT, "lib/billing/portal.ts"), "utf8");
    const signature = /export async function portalAddressFor\(\s*deps: PortalDeps,\s*input: \{([^}]*)\}/.exec(source)?.[1] ?? "";
    const names = [...signature.matchAll(/(\w+)\??:/g)].map((found) => found[1]);
    expect(names).toEqual(["page", "row", "origin", "returnPath"]);
  });

  it("no row, or a row with no customer: no plan, and Stripe is asked nothing", async () => {
    for (const page of PORTAL_PAGES) {
      for (const theRow of [null, row({ stripeCustomerId: null }), row({ stripeCustomerId: "" })]) {
        const fake = fakePortal({ bill: { status: "open", payPage: "https://invoice.stripe.example/made-up-bill" } });
        expect(await ask(fake, page, theRow), page).toEqual({ kind: "no-plan" });
        expect(fake.calls).toEqual([]);
      }
    }
  });

  it.each([
    ["a plan that has ended", { paidStatus: "canceled" }],
    ["a plan that was never paid for", { paidStatus: "unpaid" }],
    ["a plan that never started", { paidStatus: "incomplete" }],
    ["no plan at all", { paidStatus: null }],
    ["a plan with no id stored", { stripeSubscriptionId: null }],
    ["a status nobody knows", { paidStatus: "something-new" }],
  ])("cancelling %s answers no plan, and no session is made", async (_name, overrides) => {
    const fake = fakePortal();
    expect(await ask(fake, "cancel", row(overrides))).toEqual({ kind: "no-plan" });
    expect(fake.sessions).toEqual([]);
  });

  it("a customer whose plan has ended can still open the front page, for the bills", async () => {
    const fake = fakePortal();
    expect(await ask(fake, "bills", row({ paidStatus: "canceled", stripeSubscriptionId: null }))).toMatchObject({ kind: "go" });
    expect(fake.sessions).toEqual([{ customer: CUSTOMER, configuration: MANAGE, return_url: RETURN_URL }]);
  });

  // Plan 30-12 (D-24): proved, not changed. The row a button's press reads holds a customer, a plan's id, Stripe's word
  // for its state and a cancel time, and nothing about a bill or a first payment: a plan not yet charged can't be
  // told apart here, so its Cancel Plan button opens Stripe's cancel page as any plan's does.
  // Only the plan the free month gives is ever bought and not yet charged (32-CONTEXT D-14).
  it.each(["low"] as const)("the %s plan bought in the free month and not yet charged is cancelled on Stripe's own cancel page, as any plan is", async (tier) => {
    const launchAt = new Date("2027-01-05T17:00:00.000Z");
    const now = new Date("2027-01-15T17:00:00.000Z");
    const freeMonthEnds = foundingDates(launchAt)!.freeUntil;
    const price = PRICES.find((one) => one.set === "founders" && one.tier === tier && one.interval === "month")!;
    const firstPayment = freeMonthEnds.getTime() / 1000;
    const waiting: StripeSubscriptionLike = {
      id: PLAN,
      status: "active",
      created: now.getTime() / 1000,
      cancel_at: null,
      cancel_at_period_end: false,
      canceled_at: null,
      ended_at: null,
      billing_cycle_anchor: firstPayment,
      items: {
        data: [
          {
            current_period_start: now.getTime() / 1000,
            current_period_end: firstPayment,
            price: { unit_amount: price.cents, product: PRODUCTS.find((product) => product.tier === tier)!.id, recurring: { interval: "month" } },
          },
        ],
      },
      latest_invoice: null,
    };
    const context = { launchAt, freeMonthEnds, now };
    expect(opensBeforeFirstCharge(waiting, context)).toBe(true);
    const facts = paidFactsFrom(waiting, null, context);
    const stored: PortalRow = { stripeCustomerId: CUSTOMER, stripeSubscriptionId: facts.subscriptionId, paidStatus: facts.status, paidCancelAt: facts.cancelAt };
    // What is stored for it is what is stored for a plan that renews.
    expect(stored).toEqual(row());

    const fake = fakePortal();
    expect(await ask(fake, "cancel", stored)).toMatchObject({ kind: "go" });
    expect(fake.sessions[0].flow_data).toEqual({
      type: "subscription_cancel",
      subscription_cancel: { subscription: PLAN },
      after_completion: { type: "redirect", redirect: { return_url: RETURN_URL } },
    });

    // Cancelled there, Stripe sets it to end with its period: the stored end is the first payment's moment, and the
    // button then opens the front page, where Stripe's own button takes the plan back.
    const cancelled = paidFactsFrom({ ...waiting, cancel_at_period_end: true }, null, context);
    expect(cancelled.cancelAt).toEqual(freeMonthEnds);
    const after = fakePortal();
    expect(await ask(after, "cancel", { ...stored, paidCancelAt: cancelled.cancelAt })).toMatchObject({ kind: "go" });
    expect(after.sessions).toEqual([{ customer: CUSTOMER, configuration: MANAGE, return_url: RETURN_URL }]);
  });

  it("cancelling a plan that is already cancelled opens the front page, where Stripe's own button keeps the plan", async () => {
    const fake = fakePortal();
    expect(await ask(fake, "cancel", row({ paidCancelAt: new Date("2027-02-01T00:00:00.000Z") }))).toMatchObject({ kind: "go" });
    expect(fake.sessions).toEqual([{ customer: CUSTOMER, configuration: MANAGE, return_url: RETURN_URL }]);
  });
});

describe("the manage setup is the only one opened (T-29-27)", () => {
  it("whatever else Stripe holds, every page of every plan opens the setup marked manage", async () => {
    for (const page of PORTAL_PAGES) {
      for (const paidStatus of ["active", "past_due", "canceled"]) {
        forgetPortalSetup();
        const fake = fakePortal();
        await ask(fake, page, row({ paidStatus }));
        for (const session of fake.sessions) expect(session.configuration, `${page} ${paidStatus}`).toBe(MANAGE);
      }
    }
  });

  it("a plan on an early user's half price is looked after in the manage setup like any other: no price can pick a setup, because the row carries none (plan 30-04)", async () => {
    // The row a page is opened for holds a customer, a plan's id, its status and when it is set to end. No price.
    expect(Object.keys(row()).sort()).toEqual(["paidCancelAt", "paidStatus", "stripeCustomerId", "stripeSubscriptionId"]);
    // Even with the retired free-choice setup still switched on at Stripe, beside every early move-up setup.
    const setups = [...EVERY_SETUP, setup("founders", "bpc_made-up-retired-founders")];
    for (const page of PORTAL_PAGES) {
      for (const paidStatus of ["active", "past_due", "canceled"]) {
        forgetPortalSetup();
        const fake = fakePortal({ setups });
        await ask(fake, page, row({ paidStatus }));
        for (const session of fake.sessions) expect(session.configuration, `${page} ${paidStatus}`).toBe(MANAGE);
      }
    }
    // And the file that makes these sessions knows no price and no early user's setup at all.
    const code = readFileSync(join(REPO_ROOT, "lib/billing/portal.ts"), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(code).not.toMatch(/founders|lookup_?key|move-up/i);
  });

  it.each([
    ["no setup carries the mark", EVERY_SETUP.filter((one) => one.mark !== "manage")],
    ["only the two retired setups are there", [setup("normal", "bpc_made-up-retired"), setup("founders", "bpc_made-up-retired-founders")]],
    ["only the six move-up setups are there", EVERY_SETUP.filter((one) => one.mark !== null && one.mark !== "manage")],
    ["two setups carry the mark, so neither can be trusted", [...EVERY_SETUP, setup("manage", "bpc_made-up-second-manage")]],
    ["Stripe holds no setup at all", []],
    ["only the retired setup is there", [setup("normal", "bpc_made-up-retired")]],
  ])("%s: try again, and no session is made", async (_name, setups) => {
    const fake = fakePortal({ setups });
    for (const page of ["card", "cancel", "bills"] as const) expect(await ask(fake, page)).toEqual({ kind: "try-again" });
    expect(fake.sessions).toEqual([]);
  });

  it("a setup that could not be found is looked for again on the next press, and never remembered as missing", async () => {
    const fake = fakePortal({ setups: [] });
    expect(await ask(fake, "card")).toEqual({ kind: "try-again" });
    fake.state.setups = EVERY_SETUP;
    expect(await ask(fake, "card")).toMatchObject({ kind: "go" });
    expect(fake.calls.filter((call) => call === "portalSetups")).toHaveLength(2);
  });

  it("the setup is found once and kept for the life of the server: the second press asks Stripe for a session alone", async () => {
    const fake = fakePortal();
    await ask(fake, "card");
    await ask(fake, "bills");
    await ask(fake, "cancel");
    expect(fake.calls).toEqual(["portalSetups", "createPortalSession", "createPortalSession", "createPortalSession"]);
  });

  it("a kept setup that Stripe no longer takes is looked for again, and the new one is opened in the same press", async () => {
    const fake = fakePortal();
    await ask(fake, "card");
    // The founder's catalogue script has made the setup again under a new id.
    fake.state.setups = [setup("manage", "bpc_made-up-manage-made-again")];
    fake.state.failCreate = [Object.assign(new Error("No such configuration"), { code: "resource_missing" })];
    expect(await ask(fake, "card")).toMatchObject({ kind: "go" });
    expect(fake.sessions.map((session) => session.configuration)).toEqual([MANAGE, MANAGE, "bpc_made-up-manage-made-again"]);
    // And the new one is the one kept.
    await ask(fake, "bills");
    expect(fake.sessions.at(-1)?.configuration).toBe("bpc_made-up-manage-made-again");
  });

  it("a session Stripe refuses for the setup just found is the caller's failure, and the setup is looked for again next time", async () => {
    const fake = fakePortal();
    fake.state.failCreate = [new Error("Stripe is down")];
    await expect(ask(fake, "card")).rejects.toThrow("Stripe is down");
    expect(await ask(fake, "card")).toMatchObject({ kind: "go" });
    expect(fake.calls).toEqual(["portalSetups", "createPortalSession", "portalSetups", "createPortalSession"]);
  });

  it("a failure to read the setups is the caller's, and a session with no address is try again", async () => {
    const down = fakePortal();
    down.state.failSetups = true;
    await expect(ask(down, "card")).rejects.toThrow("Stripe is down");

    const blank = fakePortal();
    blank.state.noAddress = true;
    expect(await ask(blank, "card")).toEqual({ kind: "try-again" });
  });
});

describe("payPageFor: the latest bill's own pay page", () => {
  it("is the page when that bill is open", async () => {
    const fake = fakePortal({ bill: { status: "open", payPage: "https://invoice.stripe.example/made-up-bill" } });
    expect(await payPageFor(fake.deps, CUSTOMER)).toBe("https://invoice.stripe.example/made-up-bill");
    expect(fake.calls).toEqual([`latestBill ${CUSTOMER}`]);
  });

  it.each([
    ["a bill already paid", { status: "paid", payPage: "https://invoice.stripe.example/made-up-bill" }],
    ["a bill not yet sent", { status: "draft", payPage: null }],
    ["a bill written off", { status: "uncollectible", payPage: "https://invoice.stripe.example/made-up-bill" }],
    ["a bill voided", { status: "void", payPage: "https://invoice.stripe.example/made-up-bill" }],
    ["an open bill with no page", { status: "open", payPage: null }],
    ["an open bill with an empty page", { status: "open", payPage: "" }],
    ["no bill at all", null],
  ])("is nothing for %s", async (_name, bill) => {
    expect(await payPageFor(fakePortal({ bill }).deps, CUSTOMER)).toBeNull();
  });

  it("is nothing, with Stripe not asked, for an account with no customer", async () => {
    const fake = fakePortal({ bill: { status: "open", payPage: "https://invoice.stripe.example/made-up-bill" } });
    expect(await payPageFor(fake.deps, null)).toBeNull();
    expect(await payPageFor(fake.deps, "")).toBeNull();
    expect(fake.calls).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The card. Found in the founder's sandbox sitting, 2026-12-28 (29-SANDBOX.md, "A failed renewal and a new card"):
// Stripe's page that opens straight on a new card (`flow_data` of type `payment_method_update`) changes only the
// customer's default card. The plan keeps its own card, goes on charging the old one, and a failed payment stays
// failed, while the shaper believes they fixed it. What does work is Stripe's front page, then the plan, then Change
// payment method: one press there charged the missed bill, made the plan active and made the new card the plan's own.
// So the app opens the front page for the card and says where to press, and it must never open the other page.

describe("no session this app makes ever opens Stripe's new-card page", () => {
  const ROWS: PortalRow[] = [
    row(),
    row({ paidStatus: "past_due" }),
    row({ paidStatus: "trialing" }),
    row({ paidStatus: "canceled" }),
    row({ paidStatus: "unpaid" }),
    row({ paidCancelAt: new Date("2027-02-01T00:00:00.000Z") }),
    row({ stripeSubscriptionId: null }),
  ];

  it("for every page and every kind of plan, the only thing a session ever opens straight away is cancelling", async () => {
    let made = 0;
    for (const page of PORTAL_PAGES) {
      for (const theRow of ROWS) {
        forgetPortalSetup();
        const fake = fakePortal();
        await ask(fake, page, theRow);
        for (const session of fake.sessions) {
          made += 1;
          expect(JSON.stringify(session), `${page} ${theRow.paidStatus}`).not.toContain("payment_method_update");
          if (session.flow_data !== undefined) expect(session.flow_data.type).toBe("subscription_cancel");
          if (page !== "cancel") expect(session.flow_data, page).toBeUndefined();
        }
      }
    }
    expect(made).toBeGreaterThan(20);
  });

  it("the card's session and the bills' session are the same request", () => {
    const input = { row: row(), setupId: MANAGE, returnUrl: RETURN_URL };
    expect(portalSessionParams({ page: "card", ...input })).toEqual(portalSessionParams({ page: "bills", ...input }));
    expect(Object.keys(portalSessionParams({ page: "card", ...input })!).sort()).toEqual(["configuration", "customer", "return_url"]);
  });

  it("the three files that can make a session for a shaper never spell that page's name, and no other file asks Stripe for a session", () => {
    const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    for (const path of ["lib/billing/portal.ts", "lib/billing/stripe-client.ts", "app/actions/billing.ts"]) {
      expect(strip(readFileSync(join(REPO_ROOT, path), "utf8")), path).not.toContain("payment_method_update");
    }
    // Everything the site serves is under these three folders. The founder's sandbox scripts are not among them.
    const askers = codeFiles("app", "components", "lib").filter((path) => /billingPortal\s*\.\s*sessions/.test(strip(readFileSync(join(REPO_ROOT, path), "utf8"))));
    expect(askers).toEqual(["lib/billing/stripe-client.ts"]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The three requests, as Stripe's SDK is asked them.

/** Every code file under these folders that is not a test, as repository-relative paths. */
function codeFiles(...folders: string[]): string[] {
  const found: string[] = [];
  const visit = (directory: string) => {
    for (const name of readdirSync(directory)) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      const full = join(directory, name);
      if (statSync(full).isDirectory()) visit(full);
      else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts")) found.push(relative(REPO_ROOT, full).split(sep).join("/"));
    }
  };
  for (const folder of folders) visit(join(REPO_ROOT, folder));
  return found.sort();
}

/** A stand-in for the SDK's client: each request is recorded and answers what the test hands it. */
function sdk() {
  const calls = { configurationsList: vi.fn(), sessionsCreate: vi.fn(), invoicesList: vi.fn() };
  const client = {
    billingPortal: { configurations: { list: calls.configurationsList }, sessions: { create: calls.sessionsCreate } },
    invoices: { list: calls.invoicesList },
  };
  return { calls, portal: portalStripeOn(client as unknown as Stripe) };
}

describe("the three requests, as the SDK is asked them", () => {
  it("the setups: the switched-on ones, price lists sent along, each cut down to what the app reads", async () => {
    const { calls, portal } = sdk();
    calls.configurationsList.mockResolvedValue({ data: [setupFromStripe("manage", MANAGE), setupFromStripe(null, "bpc_made-up-stripes-own-default")] });
    const found = await portal.portalSetups();
    expect(calls.configurationsList).toHaveBeenCalledWith({ active: true, limit: 100, expand: [PORTAL_PRICE_LIST_EXPAND] });
    expect(found.map((one) => [one.id, one.mark])).toEqual([
      [MANAGE, "manage"],
      ["bpc_made-up-stripes-own-default", null],
    ]);
  });

  it("a session: asked for with the request exactly as built, and only its address comes back", async () => {
    const { calls, portal } = sdk();
    calls.sessionsCreate.mockResolvedValue({ id: "bps_made-up-session", url: "https://billing.stripe.example/made-up", customer: CUSTOMER });
    const params = portalSessionParams({ page: "cancel", row: row(), setupId: MANAGE, returnUrl: RETURN_URL })!;
    expect(await portal.createPortalSession(params)).toBe("https://billing.stripe.example/made-up");
    expect(calls.sessionsCreate).toHaveBeenCalledTimes(1);
    expect(calls.sessionsCreate.mock.calls[0]).toEqual([params]);
  });

  it("a session Stripe gives no address for is no address", async () => {
    const { calls, portal } = sdk();
    calls.sessionsCreate.mockResolvedValue({ id: "bps_made-up-session" });
    expect(await portal.createPortalSession(portalSessionParams({ page: "card", row: row(), setupId: MANAGE, returnUrl: RETURN_URL })!)).toBeNull();
  });

  it("the latest bill: one bill asked for, the newest, and only whether it is open and where to pay it come back", async () => {
    const { calls, portal } = sdk();
    calls.invoicesList.mockResolvedValue({
      data: [{ id: "in_made-up-bill", status: "open", hosted_invoice_url: "https://invoice.stripe.example/made-up-bill", amount_due: 600, customer_email: "never-read@example.com" }],
    });
    expect(await portal.latestBill(CUSTOMER)).toEqual({ status: "open", payPage: "https://invoice.stripe.example/made-up-bill" });
    expect(calls.invoicesList).toHaveBeenCalledWith({ customer: CUSTOMER, limit: 1 });
  });

  it("a customer with no bill, and a customer Stripe no longer has, have no latest bill; any other failure is the caller's", async () => {
    const { calls, portal } = sdk();
    calls.invoicesList.mockResolvedValueOnce({ data: [] });
    expect(await portal.latestBill(CUSTOMER)).toBeNull();
    calls.invoicesList.mockRejectedValueOnce(Object.assign(new Error("No such customer"), { type: "StripeInvalidRequestError", code: "resource_missing" }));
    expect(await portal.latestBill(CUSTOMER)).toBeNull();
    calls.invoicesList.mockRejectedValueOnce(Object.assign(new Error("Stripe is down"), { type: "StripeAPIError" }));
    await expect(portal.latestBill(CUSTOMER)).rejects.toThrow("Stripe is down");
  });

  it("a bill with no page to pay it on says so", async () => {
    const { calls, portal } = sdk();
    calls.invoicesList.mockResolvedValue({ data: [{ id: "in_made-up-bill", status: "draft" }] });
    expect(await portal.latestBill(CUSTOMER)).toEqual({ status: "draft", payPage: null });
  });
});
