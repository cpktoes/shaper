import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { entitlementsFor, type AccountRecord, type Entitlements } from "@/lib/entitlements/reader";
import { FEATURE_IDS, LIMITS } from "@/lib/entitlements/tier-table";
import { fakeBilling } from "./__fixtures__/fake-billing";
import { AGREEMENT_WORDS_VERSION } from "./billing-copy";
import { startCheckoutFor } from "./checkout";
import { syncForOwner, syncFromStripe } from "./sync";

/**
 * One purchase, end to end, with no Stripe account and no database (Phase 29, plan 29-01): the press on the agreement
 * window's button, the buyer paying on Stripe's page, the read of Stripe on the way back, and the reader's answer. The
 * rest of the phase is built on this one path.
 *
 * The last block reads the code: everything that reads or changes a plan is handed the one set of dependencies built
 * in `lib/billing/server-deps.ts`, and nothing else.
 */

const USER = "user_test_shaper";
const NOW_ISH = (fake: ReturnType<typeof fakeBilling>) => fake.clock.peek();

function press(fake: ReturnType<typeof fakeBilling>, lookupKey = "low_month") {
  return startCheckoutFor(fake.deps, { clerkUserId: USER, lookupKey, agreed: true, wordsVersion: AGREEMENT_WORDS_VERSION, origin: "http://localhost:3000", returnPath: "/" });
}

/** What an answer comes to, as plain values that can be compared. */
function summary(answer: Entitlements) {
  return { tier: answer.tier, live: answer.live, features: FEATURE_IDS.filter((feature) => answer.has(feature)), limits: answer.limits };
}

function ask(record: AccountRecord | null, mode: "off" | "interim" | "on", signedIn: boolean, now: Date) {
  return summary(entitlementsFor({ record, mode, signedIn, view: null, now }));
}

describe("one purchase, from the press to the reader", () => {
  it("a free shaper chooses the low tier by the month, pays, lands back, and is on the low tier", async () => {
    const fake = fakeBilling();

    // Before anything: no record, free.
    expect(ask(fake.store.recordOf(USER), "on", true, NOW_ISH(fake)).tier).toBe("free");

    // The press: a consent row, then Stripe's page.
    const outcome = await press(fake);
    expect(outcome.kind).toBe("go");
    const [session] = fake.stripe.sessions;
    expect(outcome).toEqual({ kind: "go", url: session.url });
    expect(fake.store.consents).toHaveLength(1);

    // Having a checkout open unlocks nothing.
    expect(ask(fake.store.recordOf(USER), "on", true, NOW_ISH(fake)).tier).toBe("free");
    expect(await syncForOwner(fake.deps, USER)).toMatchObject({ kind: "synced", standing: null });

    // The buyer pays on Stripe's page.
    const plan = fake.stripe.pay(session.id);
    expect(plan.status).toBe("active");
    // Paying alone changes nothing in the app: nothing has read Stripe yet.
    expect(ask(fake.store.recordOf(USER), "on", true, NOW_ISH(fake)).tier).toBe("free");

    // The way back: the app reads Stripe.
    const synced = await syncFromStripe(fake.deps, session.customer);
    expect(synced).toMatchObject({ kind: "synced", written: true, liveCount: 1 });

    // The reader, with the new rules on: the low tier and its counts.
    const on = ask(fake.store.recordOf(USER), "on", true, NOW_ISH(fake));
    expect(on.tier).toBe("low");
    expect(on.live).toBe(true);
    expect(on.limits).toEqual({ ...LIMITS.low });
  });

  it("the same paid row with the switch off or at interim answers exactly as an account with no record", async () => {
    const fake = fakeBilling();
    await press(fake);
    fake.stripe.pay(fake.stripe.sessions[0].id);
    await syncFromStripe(fake.deps, fake.stripe.sessions[0].customer);
    const record = fake.store.recordOf(USER);
    expect(record).toMatchObject({ paidTier: "low", paidStatus: "active" });

    const now = NOW_ISH(fake);
    for (const mode of ["off", "interim"] as const) {
      for (const signedIn of [true, false]) {
        expect(ask(record, mode, signedIn, now), `${mode}, signed ${signedIn ? "in" : "out"}`).toEqual(ask(null, mode, signedIn, now));
      }
    }
    // And the comparison is not empty: with the switch on the same row does differ from no record.
    expect(ask(record, "on", true, now)).not.toEqual(ask(null, "on", true, now));
  });

  it("the higher tier by the year, the same way", async () => {
    const fake = fakeBilling();
    await press(fake, "high_year");
    fake.stripe.pay(fake.stripe.sessions[0].id);
    await syncForOwner(fake.deps, USER);
    expect(ask(fake.store.recordOf(USER), "on", true, NOW_ISH(fake))).toMatchObject({ tier: "high", limits: { ...LIMITS.high } });
    expect(fake.store.rows.get(USER)).toMatchObject({ paidInterval: "year" });
  });

  it("a paid plan the row has never heard of: the press on Choose writes it, answers that they have a plan, and the row reads as the low tier", async () => {
    const fake = fakeBilling();
    await press(fake);
    fake.stripe.pay(fake.stripe.sessions[0].id);
    // The way back never happened: the tab was closed, and no message arrived.
    expect(fake.store.rows.get(USER)!.paidTier).toBeNull();

    expect(await press(fake)).toEqual({ kind: "have-plan", unlocked: true });
    expect(fake.stripe.sessions).toHaveLength(1);
    expect(fake.store.consents).toHaveLength(1);
    expect(ask(fake.store.recordOf(USER), "on", true, NOW_ISH(fake)).tier).toBe("low");
  });

  it("a month and four days on with no renewal heard of, the plan has run out; the renewal, once read, brings it back", async () => {
    const fake = fakeBilling();
    await press(fake);
    const plan = fake.stripe.pay(fake.stripe.sessions[0].id);
    await syncForOwner(fake.deps, USER);

    const DAY = 24 * 60 * 60 * 1000;
    fake.clock.advance(34 * DAY);
    expect(ask(fake.store.recordOf(USER), "on", true, NOW_ISH(fake)).tier).toBe("free");

    plan.items.data[0].current_period_end += 30 * 24 * 60 * 60;
    await syncForOwner(fake.deps, USER);
    expect(ask(fake.store.recordOf(USER), "on", true, NOW_ISH(fake)).tier).toBe("low");
  });
});

describe("everything that reads or changes a plan is handed the one set of dependencies", () => {
  const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
  const FACTORY = "lib/billing/server-deps.ts";
  /** The three functions, and the two files that define them and hand their own `deps` on to each other. */
  const GUARDED = ["syncFromStripe", "syncForOwner", "startCheckoutFor"] as const;
  const DEFINED_IN = ["lib/billing/sync.ts", "lib/billing/checkout.ts"];

  const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

  function codeFiles(): { path: string; code: string }[] {
    const found: { path: string; code: string }[] = [];
    const visit = (directory: string) => {
      for (const name of readdirSync(directory)) {
        if (name === "node_modules" || name === "__fixtures__" || name.startsWith(".")) continue;
        const full = join(directory, name);
        if (statSync(full).isDirectory()) visit(full);
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts")) {
          found.push({ path: relative(REPO_ROOT, full).split(sep).join("/"), code: strip(readFileSync(full, "utf8")) });
        }
      }
    };
    for (const folder of ["app", "lib"]) visit(join(REPO_ROOT, folder));
    return found;
  }

  /** Why a file's calls are wrong, one sentence each. Empty when every call is handed the factory's answer. */
  function wrongCalls(path: string, code: string): string[] {
    const said: string[] = [];
    for (const call of code.matchAll(/\b(syncFromStripe|syncForOwner|startCheckoutFor)\s*\(\s*([^,)\s]*)/g)) {
      const [, name, first] = call;
      // The definition itself, `export async function syncFromStripe(deps: ...`.
      if (/function\s+$/.test(code.slice(Math.max(0, call.index - 12), call.index))) continue;
      if (DEFINED_IN.includes(path) && first === "deps") continue;
      const handed = new RegExp(`\\bconst\\s+${first.replace(/[^\w$]/g, "")}\\s*=\\s*billingDepsForServer\\(\\)`).test(code);
      if (!/^[\w$]+$/.test(first) || !handed) {
        said.push(`${path} calls ${name}(${first}, ...). It must be handed what billingDepsForServer() answers: const ${first || "deps"} = billingDepsForServer().`);
      }
    }
    return said;
  }

  const files = codeFiles();

  it("the walk reads the real code, the action and the factory among it", () => {
    const paths = files.map((file) => file.path);
    expect(files.length).toBeGreaterThan(150);
    expect(paths).toContain("app/actions/billing.ts");
    expect(paths).toContain(FACTORY);
    for (const path of DEFINED_IN) expect(paths).toContain(path);
  });

  it("every call of the sync and the checkout under app/ and lib/ is handed billingDepsForServer()'s answer", () => {
    expect(files.flatMap((file) => wrongCalls(file.path, file.code))).toEqual([]);
  });

  it("the action is seen calling them, so the walk is known to see a call", () => {
    const action = files.find((file) => file.path === "app/actions/billing.ts")!;
    const called = [...action.code.matchAll(/\b(syncFromStripe|syncForOwner|startCheckoutFor)\s*\(/g)].map((found) => found[1]);
    expect(called.sort()).toEqual(["startCheckoutFor", "syncForOwner"]);
    expect(GUARDED).toContain("syncFromStripe");
  });

  it("the dependencies are built in one file: no other makes the key's client or binds the database for billing", () => {
    const builders = files.filter((file) => /\b(stripeForServer|billingStoreOn|billingStripeOn)\s*\(/.test(file.code)).map((file) => file.path);
    // The factory, and the two files that define what it calls.
    expect(builders.sort()).toEqual(["lib/billing/server-deps.ts", "lib/billing/stripe-client.ts", "lib/db/billing-writes.ts"].sort());
    const factory = files.find((file) => file.path === FACTORY)!;
    expect(factory.code).toMatch(/stripeForServer\(\)/);
    expect(factory.code).toMatch(/billingStoreOn\(db\)/);
    expect(files.filter((file) => /function\s+billingDepsForServer\b/.test(file.code)).map((file) => file.path)).toEqual([FACTORY]);
  });

  it.each([
    ["a route that builds its own", "app/api/webhooks/stripe/route.ts", "const mine = { stripe, store, now };\nawait syncFromStripe(mine, customerId);"],
    ["an action that hands in the factory's call directly, where a null would slip through", "app/actions/billing.ts", "await syncForOwner(billingDepsForServer()!, userId);"],
    ["a file that hands in something made elsewhere", "lib/billing/webhook.ts", "const deps = makeDeps();\nawait startCheckoutFor(deps, input);"],
    ["a file that spreads the factory's answer into its own", "lib/billing/webhook.ts", "const deps = billingDepsForServer();\nawait syncFromStripe({ ...deps, now }, id);"],
    ["a call with nothing handed in", "lib/billing/webhook.ts", "await syncFromStripe();"],
  ])("an invented offender, %s, is caught with a plain sentence", (_name, path, code) => {
    const said = wrongCalls(path, code);
    expect(said).toHaveLength(1);
    expect(said[0]).toContain(`${path} calls`);
    expect(said[0]).toContain("billingDepsForServer()");
  });

  it.each([
    ["the factory's answer, held in a const", "app/api/webhooks/stripe/route.ts", "const deps = billingDepsForServer();\nif (deps === null) return;\nawait syncFromStripe(deps, customerId);"],
    ["the same under another name", "app/actions/billing.ts", "const billing = billingDepsForServer();\nawait syncForOwner(billing, userId);"],
    ["the checkout handing its own deps to the sync", "lib/billing/checkout.ts", "export async function startCheckoutFor(deps: SyncDeps, input: CheckoutInput) {\n  await syncFromStripe(deps, customerId);\n}"],
    ["a file that only imports the names", "lib/billing/other.ts", 'import { syncFromStripe, syncForOwner } from "./sync";'],
  ])("%s is fine", (_name, path, code) => {
    expect(wrongCalls(path, code)).toEqual([]);
  });

  it("the deps name is only let through in the two files that define the functions", () => {
    expect(wrongCalls("lib/billing/webhook.ts", "await syncFromStripe(deps, customerId);")).toHaveLength(1);
  });
});
