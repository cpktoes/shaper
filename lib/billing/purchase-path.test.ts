import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { earlyStanding, entitlementsFor, type AccountRecord, type Entitlements } from "@/lib/entitlements/reader";
import { FEATURE_IDS, LIMITS, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { fakeBilling } from "./__fixtures__/fake-billing";
import { agreementText, agreementWords, agreementWordsVersion, offeredPlanOf } from "./billing-copy";
import { checkoutOfferFor, startCheckoutFor } from "./checkout";
import { EARLY_COPY, earlyAgreementText } from "./early-copy";
import { foundersCents } from "./founders-guard";
import { planDayText } from "./plan-view";
import { isFoundersLookupKey, lookupKeyFor } from "./stripe-catalog";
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
/** Where the shaper is, as the browser names it with a press: the zone a first payment's day is written for (D-24). */
const ZONE = "America/Los_Angeles";

/**
 * The day the Terms of Service are dated, read from the real Terms page as the server reads it, and the version of the
 * normal words built with it (Phase 30, D-17). The day is never typed here.
 */
const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;
const NORMAL_VERSION = agreementWordsVersion(TERMS_DAY)!;
const NOW_ISH = (fake: ReturnType<typeof fakeBilling>) => fake.clock.peek();

function press(fake: ReturnType<typeof fakeBilling>, lookupKey = "low_month") {
  return startCheckoutFor(fake.deps, { clerkUserId: USER, lookupKey, agreed: true, wordsVersion: NORMAL_VERSION, origin: "http://localhost:3000", returnPath: "/", termsDay: TERMS_DAY });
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

describe("one purchase by an early user, from the press to the reader (Phase 30, plan 30-02; D-02, D-03, D-11)", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const LOW_MONTH = offeredPlanOf("low_month")!;
  /** The fake's price for a lookup key, as its checkout names it. */
  const fakePrice = (lookupKey: string) => `price_fake_${lookupKey}`;

  /**
   * The account's own record as the server would read it: what the fake's store holds, plus a launch moment `daysAgo`
   * days before the fake's clock. The store here keeps no launch moment of its own, so it is laid over the row.
   */
  function recordOf(fake: ReturnType<typeof fakeBilling>, launchedAt: Date | null): AccountRecord {
    return { ...(fake.store.recordOf(USER) ?? { grantTier: null, grantEndsAt: null }), foundingLaunchAt: launchedAt };
  }

  /** A press as the action makes it: the plan's normal name, a yes, a version, and the standing the server read. */
  function earlyPress(fake: ReturnType<typeof fakeBilling>, launchedAt: Date | null, wordsVersion: string, lookupKey = "low_month") {
    const early = earlyStanding(recordOf(fake, launchedAt), NOW_ISH(fake));
    return startCheckoutFor(fake.deps, { clerkUserId: USER, lookupKey, agreed: true, wordsVersion, origin: "http://localhost:3000", returnPath: "/", early, termsDay: TERMS_DAY, timeZone: ZONE });
  }

  it("ten days into the free month an early user starts paying for the lower plan by the month: the early price, their own words on record, and the lower plan once paid", async () => {
    const fake = fakeBilling();
    const launchedAt = new Date(NOW_ISH(fake).getTime() - 10 * DAY);
    // The account's own row holds its launch moment: the read of Stripe needs it to know a plan bought in the free
    // month, which is stored before any bill is paid (plan 30-11, D-24).
    fake.store.addRow(USER, { foundingLaunchAt: launchedAt });

    // Before anything: on the free month, which gives the lower plan for nothing.
    const before = earlyStanding(recordOf(fake, launchedAt), NOW_ISH(fake))!;
    expect(before.freeUntil).not.toBeNull();
    expect(ask(recordOf(fake, launchedAt), "on", true, NOW_ISH(fake)).tier).toBe("low");

    // The window they were shown: the early user's words for this plan. Nothing is paid today, and the first payment
    // is the day the free month ends (D-24).
    const firstPaymentDay = planDayText(before.freeMonthEnds!, ZONE)!;
    const offer = checkoutOfferFor(LOW_MONTH, before, TERMS_DAY, { now: NOW_ISH(fake), timeZone: ZONE })!;
    expect(offer.words.lines).toContain(EARLY_COPY.payNothingToday(firstPaymentDay));
    expect(offer.words.lines).not.toContain(EARLY_COPY.chargedToday);
    expect(offer.version).not.toBe(NORMAL_VERSION);

    // The press: the browser names the plan by its normal name. The server picks the founders' price.
    const outcome = await earlyPress(fake, launchedAt, offer.version);
    expect(outcome.kind).toBe("go");
    const [session] = fake.stripe.sessions;
    const foundersKey = lookupKeyFor("founders", "low", "month");
    expect(isFoundersLookupKey(foundersKey)).toBe(true);
    expect(session.params.line_items).toEqual([{ price: fakePrice(foundersKey), quantity: 1 }]);

    // The yes on record: the founders' cents, half the tier table's, with the very words shown and their version.
    expect(fake.store.consents).toHaveLength(1);
    expect(fake.store.consents[0]).toMatchObject({
      clerkUserId: USER,
      tier: "low",
      interval: "month",
      amountCents: foundersCents("low", "month"),
      wordsVersion: offer.version,
      words: earlyAgreementText({ lookupKey: "low_month", earlyCents: foundersCents("low", "month")!, usualCents: TIER_PRICE_CENTS.low.month, freeMonth: true, termsDay: TERMS_DAY, firstPaymentDay }),
    });
    expect(fake.store.consents[0].amountCents * 2).toBe(TIER_PRICE_CENTS.low.month);

    // The buyer finishes on Stripe's page, where nothing is charged yet, and the way back reads Stripe.
    const plan = fake.stripe.pay(session.id);
    expect(plan.status).toBe("active");
    expect(await syncFromStripe(fake.deps, session.customer)).toMatchObject({ kind: "synced", written: true, liveCount: 1 });

    // The reader, with the new rules on: the lower plan, now a paid one, and no longer the free month.
    const paid = recordOf(fake, launchedAt);
    expect(paid).toMatchObject({ paidTier: "low", paidStatus: "active" });
    const on = ask(paid, "on", true, NOW_ISH(fake));
    expect(on).toMatchObject({ tier: "low", live: true, limits: { ...LIMITS.low } });
    const after = earlyStanding(paid, NOW_ISH(fake))!;
    expect(after.freeUntil).toBeNull();
    expect(after.halfPriceUntil).toEqual(before.halfPriceUntil);

    // The free month over, the first payment taken at its end and read: still the lower plan, by the paid plan alone.
    fake.clock.advance(25 * DAY);
    fake.stripe.billFirstPayment(plan.id, { paid: true });
    await syncFromStripe(fake.deps, session.customer);
    expect(earlyStanding(recordOf(fake, launchedAt), NOW_ISH(fake))!.freeUntil).toBeNull();
    expect(ask(recordOf(fake, launchedAt), "on", true, NOW_ISH(fake)).tier).toBe("low");
  });

  it.each([
    ["a record with no launch moment", null],
    ["a record past the 60 days", -70],
    ["a record whose launch moment is still to come", 5],
  ] as const)("the same press from %s never ends on a founders' price: the early version is sent back, and the normal words are sold at the normal price", async (_what, launchDays) => {
    // The early version an early user inside the 60 days would send, in the free month and after it.
    const reference = fakeBilling();
    const inside = (daysAgo: number) => checkoutOfferFor(LOW_MONTH, earlyStanding({ grantTier: null, grantEndsAt: null, foundingLaunchAt: new Date(NOW_ISH(reference).getTime() - daysAgo * DAY) }, NOW_ISH(reference)), TERMS_DAY)!;
    const earlyVersions = [inside(10).version, inside(40).version];
    expect(earlyVersions).not.toContain(NORMAL_VERSION);

    for (const wordsVersion of earlyVersions) {
      const fake = fakeBilling();
      const launchedAt = launchDays === null ? null : new Date(NOW_ISH(fake).getTime() + launchDays * DAY);
      // Only the record whose 60 days have ended is told the price changed, with the day they ended.
      const ended = earlyStanding(recordOf(fake, launchedAt), NOW_ISH(fake))?.halfPriceEndedAt ?? null;
      expect(ended === null).toBe(launchDays !== -70);
      expect(await earlyPress(fake, launchedAt, wordsVersion)).toEqual({
        kind: "words-changed",
        words: agreementWords("low_month", TERMS_DAY),
        version: NORMAL_VERSION,
        why: ended === null ? "words" : "price",
        halfPriceEndedAt: ended === null ? null : ended.toISOString(),
      });
      expect(fake.store.consents).toEqual([]);
      expect(fake.stripe.sessions).toEqual([]);
    }

    const fake = fakeBilling();
    const launchedAt = launchDays === null ? null : new Date(NOW_ISH(fake).getTime() + launchDays * DAY);
    expect((await earlyPress(fake, launchedAt, NORMAL_VERSION)).kind).toBe("go");
    expect(fake.stripe.sessions[0].params.line_items).toEqual([{ price: fakePrice("low_month"), quantity: 1 }]);
    expect(fake.store.consents[0]).toMatchObject({ amountCents: TIER_PRICE_CENTS.low.month, wordsVersion: NORMAL_VERSION, words: agreementText("low_month", TERMS_DAY) });
    // No checkout this fake has ever made for them names a founders' price.
    for (const session of fake.stripe.sessions) {
      const price = fake.stripe.prices.find((one) => one.id === session.params.line_items[0].price)!;
      expect(isFoundersLookupKey(price.lookupKey)).toBe(false);
    }
  });

  it("an early user inside the 60 days is never sold the normal price by an old page: the normal version is sent back with the early words", async () => {
    const fake = fakeBilling();
    const launchedAt = new Date(NOW_ISH(fake).getTime() - 40 * DAY);
    const offer = checkoutOfferFor(LOW_MONTH, earlyStanding(recordOf(fake, launchedAt), NOW_ISH(fake)), TERMS_DAY)!;
    expect(await earlyPress(fake, launchedAt, NORMAL_VERSION)).toEqual({ kind: "words-changed", words: offer.words, version: offer.version, why: "words", halfPriceEndedAt: null });
    expect(offer.words.lines).not.toContain(EARLY_COPY.chargedToday);
    expect(fake.store.consents).toEqual([]);
    expect(fake.stripe.sessions).toEqual([]);
  });
});

describe("everything that reads or changes a plan is handed the one set of dependencies", () => {
  const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
  const FACTORY = "lib/billing/server-deps.ts";
  /** The three functions, and the two files that define them and hand their own `deps` on to each other. */
  const GUARDED = ["syncFromStripe", "syncForOwner", "startCheckoutFor"] as const;
  const DEFINED_IN = ["lib/billing/sync.ts", "lib/billing/checkout.ts"];
  /** Plan 29-04: the address Stripe's own messages arrive at, the third caller of the sync. */
  const WEBHOOK_ROUTE = "app/api/webhooks/stripe/route.ts";
  const NOTE_FILE = "lib/contact/plan-notice.ts";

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

  it("the walk reads the real code, the action, the webhook route and the factory among it", () => {
    const paths = files.map((file) => file.path);
    expect(files.length).toBeGreaterThan(150);
    expect(paths).toContain("app/actions/billing.ts");
    expect(paths).toContain(WEBHOOK_ROUTE);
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

  it("the webhook route is seen calling the sync, handed the factory's answer like every other caller (plan 29-04)", () => {
    const route = files.find((file) => file.path === WEBHOOK_ROUTE)!;
    const called = [...route.code.matchAll(/\b(syncFromStripe|syncForOwner|startCheckoutFor)\s*\(/g)].map((found) => found[1]);
    expect(called).toEqual(["syncFromStripe"]);
    expect(route.code).toMatch(/\bconst\s+deps\s*=\s*billingDepsForServer\(\)/);
    expect(wrongCalls(route.path, route.code)).toEqual([]);
    // Taken away, the factory's line is what the rule misses.
    expect(wrongCalls(route.path, route.code.replace("billingDepsForServer()", "somethingElse()"))).toHaveLength(1);
  });

  it("the founder's note is built in the factory and nowhere else, so it never depends on which caller ran the sync (plan 29-04, D-09)", () => {
    const factory = files.find((file) => file.path === FACTORY)!;
    // The factory hands every caller a notify, and it is the plan note.
    expect(factory.code).toMatch(/\bnotify\s*:/);
    expect(factory.code).toMatch(/\bplanNotifier\(/);
    expect(factory.code).toMatch(/\bplanNoticeDeliveryForServer\b/);
    // The send is handed to Next's `after`, so neither the shaper's return nor Stripe's answer waits on it.
    expect(factory.code).toMatch(/import\s*\{[^}]*\bafter\b[^}]*\}\s*from\s*"next\/server"/);
    expect(factory.code).toMatch(/\blater\s*:\s*after\b/);

    // No other file under app/ or lib/ builds a notifier or sends the plan note: the note file defines them, the factory uses them.
    const noters = files.filter((file) => /\b(planNotifier|notifyFounderOfPlanChange|planNoticeDeliveryForServer)\b/.test(file.code)).map((file) => file.path);
    expect(noters.sort()).toEqual([FACTORY, NOTE_FILE].sort());

    // And no caller of the sync writes a notify of its own: each hands on the factory's answer whole (the rule above),
    // and none names one beside it.
    // The rule catches a caller that writes its own, and lets the factory's through.
    expect("notify: () => {},").toMatch(/\bnotify\s*:(?!\s*deps\.notify\b)/);
    expect("notify: deps.notify,").not.toMatch(/\bnotify\s*:(?!\s*deps\.notify\b)/);
    for (const path of ["app/actions/billing.ts", WEBHOOK_ROUTE]) {
      const code = files.find((file) => file.path === path)!.code;
      expect(code, path).not.toMatch(/\bnotify\s*:(?!\s*deps\.notify\b)/);
    }
  });

  it("the sync itself decides the notes from its own write, and calls the notify it was handed", () => {
    const sync = files.find((file) => file.path === "lib/billing/sync.ts")!;
    expect(sync.code).toMatch(/\bplanChangesOf\(/);
    expect(sync.code).toMatch(/\bdeps\.notify\(/);
    expect(sync.code).toMatch(/notify\s*:\s*\(change: PlanChange, stripeCustomerId: string\)/);
    // Required: no `?` after its name.
    expect(sync.code).not.toMatch(/\bnotify\?\s*:/);
  });

  it("the dependencies are built in one file: no other makes the key's client or binds the database for billing", () => {
    const builders = files.filter((file) => /\b(stripeForServer|billingStoreOn|billingStripeOn|planEndingStripeForServer|planEndingStripeOn)\s*\(/.test(file.code)).map((file) => file.path);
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
