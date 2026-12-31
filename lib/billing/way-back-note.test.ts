import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { foundingDates } from "@/lib/entitlements/founding";
import type { AccountRecord } from "@/lib/entitlements/reader";
import { fakeBilling, type FakeBilling } from "./__fixtures__/fake-billing";
import { BILLING_COPY } from "./billing-copy";
import { planStartsNote } from "./early-user-copy";
import { syncFromStripe } from "./sync";

/**
 * The note on the way back from paying never says "You pay nothing until then" to somebody who has just paid (Phase 32,
 * plan 32-02; 32-REVIEW WR-01).
 *
 * An early user with a GOOD plan waiting for its first payment can buy the EPIC plan and pays for it that day. If the
 * first read on the way back finds the EPIC plan listed but not yet paid, the plan in force is still the GOOD one, and
 * the note used to name the day it starts. Here `refreshMyPlan` itself is called for a signed-in shaper: Clerk's session
 * is a fake, and Stripe and the record are the stand-ins in `__fixtures__/fake-billing.ts`.
 */

const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
const ENDS = foundingDates(LAUNCH)!.freeUntil;
const NOW = new Date("2027-01-15T17:00:00.000Z");
const ZONE = "America/Los_Angeles";

const session = vi.hoisted(() => ({ userId: "" }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId: session.userId, sessionClaims: null })) }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ get: () => undefined })), headers: vi.fn(async () => ({ get: () => null })) }));
const server = vi.hoisted(() => ({ deps: null as unknown, record: (() => null) as (id: string) => unknown }));
vi.mock("@/lib/db/queries", () => ({ readAccountEntitlement: vi.fn(async (id: string) => server.record(id)), readPaidPlanFacts: vi.fn(async () => null) }));
vi.mock("@/lib/billing/server-deps", () => ({ billingDepsForServer: () => server.deps }));
vi.mock("@/lib/billing/stripe-client", () => ({ describeStripeError: () => "an error", moveUpStripeForServer: () => null, portalStripeForServer: () => null }));

const { refreshMyPlan } = await import("@/app/actions/billing");

let people = 0;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("SHAPER_TIERS_LIVE", "1");
  vi.stubEnv("VERCEL_ENV", undefined);
  // Its own account each time: the limit on reading Stripe is counted by account, in the action's own memory.
  people += 1;
  session.userId = `user_test_way_back_${people}`;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** An early user on the free month whose GOOD plan is bought, stored and not yet charged. */
async function waitingGood() {
  const fake: FakeBilling = fakeBilling();
  fake.clock.set(NOW);
  const customerId = fake.stripe.addCustomer(session.userId);
  fake.store.addRow(session.userId, { stripeCustomerId: customerId, foundingLaunchAt: LAUNCH });
  const good = fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month", billing_cycle_anchor: ENDS.getTime() / 1000, latest_invoice: null });
  server.deps = fake.deps;
  server.record = (id) => fake.store.recordOf(id) as AccountRecord | null;
  await syncFromStripe(fake.deps, customerId);
  return { fake, customerId, good };
}

/** The note the page would show for an answer that ends its asking (`components/billing/plan-return.tsx`), or null to ask again. */
function noteOf(answer: Awaited<ReturnType<typeof refreshMyPlan>>): string | null {
  return answer.kind === "plan" ? (planStartsNote(answer.tier, answer.firstPaymentAt, ZONE) ?? BILLING_COPY.onPlan(answer.tier === "high" ? "EPIC" : "GOOD")) : null;
}

const GOOD_WAITS = { kind: "plan", tier: "low", firstPaymentAt: ENDS.toISOString() };
const PAYS_NOTHING = "Your GOOD plan starts Feb 5, 2027. You pay nothing until then.";

describe("back from paying for the EPIC plan over a waiting GOOD plan", () => {
  it.each([
    ["incomplete", { status: "open", created: 1 }],
    ["incomplete", null],
    ["incomplete", { status: "paid", created: 1 }],
    ["past_due", { status: "open", created: 1 }],
    ["unpaid", { status: "open", created: 1 }],
  ] as const)("Stripe lists the EPIC plan as %s with the bill %o: the page is told to ask again, never that they pay nothing", async (status, latest_invoice) => {
    const { fake, customerId } = await waitingGood();
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_high_month", status, latest_invoice });
    const answer = await refreshMyPlan();
    expect(answer).toEqual({ kind: "try-again" });
    expect(noteOf(answer)).toBeNull();
    // The GOOD plan is still what they hold: only what is said to them changed.
    expect(fake.store.rows.get(session.userId)).toMatchObject({ paidTier: "low", paidStatus: "active" });
  });

  it("asked again once the EPIC plan's bill is paid: they are on the EPIC plan, and nothing is said of a day", async () => {
    const { fake, customerId, good } = await waitingGood();
    const epic = fake.stripe.addSubscription(customerId, { lookupKey: "founders_high_month", status: "incomplete", latest_invoice: { status: "open", created: 1 } });
    expect(await refreshMyPlan()).toEqual({ kind: "try-again" });
    Object.assign(epic, { status: "active", latest_invoice: { status: "paid", created: 2 } });
    const answer = await refreshMyPlan();
    expect(answer).toEqual({ kind: "plan", tier: "high", firstPaymentAt: null });
    expect(noteOf(answer)).toBe("You're on the EPIC plan.");
    expect(good.status).toBe("canceled");
  });
});

describe("the notes that were right stay as they were", () => {
  it("back from buying the GOOD plan in the free month: the day it starts, and that nothing is paid until then", async () => {
    await waitingGood();
    const answer = await refreshMyPlan();
    expect(answer).toEqual(GOOD_WAITS);
    expect(noteOf(answer)).toBe(PAYS_NOTHING);
  });

  it("a refused EPIC payment that Stripe has closed stands in nobody's way: the GOOD plan and its day are answered again", async () => {
    const { fake, customerId } = await waitingGood();
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_high_month", status: "incomplete_expired", latest_invoice: { status: "void", created: 1 } });
    expect(await refreshMyPlan()).toEqual(GOOD_WAITS);
  });

  it("an unfinished try at the same plan, or at a lower one, is nothing above the plan in force", async () => {
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer(session.userId);
    fake.clock.set(NOW);
    fake.store.addRow(session.userId, { stripeCustomerId: customerId });
    server.deps = fake.deps;
    server.record = (id) => fake.store.recordOf(id);
    fake.stripe.addSubscription(customerId, { lookupKey: "high_month" });
    for (const lookupKey of ["high_month", "low_month"]) fake.stripe.addSubscription(customerId, { lookupKey, status: "incomplete", latest_invoice: { status: "open", created: 1 } });
    expect(await refreshMyPlan()).toEqual({ kind: "plan", tier: "high", firstPaymentAt: null });
  });
});

describe("past the limit on reading Stripe, where the account's own record answers", () => {
  /** Uses up the account's reads of Stripe, and answers how many Stripe was asked for. */
  async function useUpTheReads(fake: FakeBilling) {
    for (let read = 0; read < 30; read += 1) await refreshMyPlan();
    fake.calls.length = 0;
  }

  it("a waiting GOOD plan on the record: it cannot tell who has just paid for EPIC, so it never says they pay nothing", async () => {
    const { fake, customerId } = await waitingGood();
    await useUpTheReads(fake);
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_high_month" });
    const answer = await refreshMyPlan();
    expect(answer).toEqual({ kind: "try-again" });
    expect(noteOf(answer)).toBeNull();
    // The record answered: Stripe was not asked.
    expect(fake.calls.filter((call) => call.startsWith("stripe."))).toEqual([]);
  });

  it.each([
    ["high_month", "high"],
    ["low_month", "low"],
  ] as const)("a plan on the record that has been paid for (%s) is named as before", async (lookupKey, tier) => {
    const { fake, customerId, good } = await waitingGood();
    good.status = "canceled";
    fake.stripe.addSubscription(customerId, { lookupKey });
    await useUpTheReads(fake);
    expect(await refreshMyPlan()).toEqual({ kind: "plan", tier, firstPaymentAt: null });
  });
});

describe("what the read of Stripe answers of it", () => {
  it("higherPlanUnpaid is there only while a live plan above the one in force is unfinished or not known to be paid", async () => {
    const { fake, customerId } = await waitingGood();
    expect(await syncFromStripe(fake.deps, customerId)).not.toHaveProperty("higherPlanUnpaid");
    const epic = fake.stripe.addSubscription(customerId, { lookupKey: "founders_high_year", status: "incomplete", latest_invoice: "in_named_only" });
    expect(await syncFromStripe(fake.deps, customerId)).toMatchObject({ kind: "synced", higherPlanUnpaid: true, standing: { tier: "low" } });
    Object.assign(epic, { status: "active", latest_invoice: { status: "paid", created: 2 } });
    const paid = await syncFromStripe(fake.deps, customerId);
    expect(paid).toMatchObject({ kind: "synced", standing: { tier: "high" } });
    expect(paid).not.toHaveProperty("higherPlanUnpaid");
  });
});
