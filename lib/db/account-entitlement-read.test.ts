import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isEarlyPrice } from "@/lib/billing/plan-state";
import { PRICES } from "@/lib/billing/stripe-catalog";
import { foundingDates } from "@/lib/entitlements/founding";
import { earlyStanding, entitlementsFor } from "@/lib/entitlements/reader";
import { accountEntitlements } from "./schema";

/**
 * The account's own record as the one reader is handed it (`readAccountEntitlement`), run against a pretend
 * database. Added for 30-REVIEW WR-01: a plan paid for before the launch moment renews inside the free month, and its
 * record has the shape of a plan bought in the free month. The price tells them apart, so the read now also brings
 * back what the stored plan really charges, and the reader holds that figure against half the tier table's price.
 *
 * The reader may not import the price list (a browser loads the reader), and neither may this read (the files that
 * call it are reached from pages). So the last block here is what ties the two together: every price in the price
 * list is put through the read and the reader, and an early price is a first payment ahead and a usual one is not.
 *
 * No price is typed here: each is the price list's own.
 */

/** A pretend database: it records what the one statement was built from and answers the rows a case set. */
const fake = vi.hoisted(() => {
  const built = { selects: [] as Record<string, unknown>[], from: [] as unknown[], limits: [] as number[] };
  const answer = { rows: [] as unknown[] };
  const chain = {
    from(table: unknown) {
      built.from.push(table);
      return chain;
    },
    where() {
      return chain;
    },
    async limit(count: number) {
      built.limits.push(count);
      return answer.rows;
    },
  };
  const db = {
    select(shape: Record<string, unknown>) {
      built.selects.push(shape);
      return chain;
    },
  };
  return { built, answer, db };
});
vi.mock("@/lib/db/client", () => ({ db: fake.db }));

const { readAccountEntitlement } = await import("./queries");

const USER = "user_test_shaper";
const DAY_MS = 24 * 60 * 60 * 1000;
/** Launch day: Jan 5, 2027 at 9:00 AM Pacific. */
const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
const ENDS = foundingDates(LAUNCH)!.freeUntil;
const TEN_DAYS_IN = new Date(LAUNCH.getTime() + 10 * DAY_MS);

/** A row as the database holds it for an early user whose plan is in force and paid up to a day inside the free month. */
function rowOf(over: Record<string, unknown> = {}) {
  return {
    grantTier: null,
    grantEndsAt: null,
    paidTier: "low",
    paidInterval: "month",
    paidStatus: "active",
    paidPeriodEnd: ENDS,
    paidCancelAt: null,
    pastDueSince: null,
    paidAmountCents: null,
    foundingLaunchAt: LAUNCH,
    ...over,
  };
}

beforeEach(() => {
  fake.built.selects.length = 0;
  fake.built.from.length = 0;
  fake.built.limits.length = 0;
  fake.answer.rows = [];
});

describe("the account's own record, as the reader is handed it", () => {
  it("no row: no record", async () => {
    expect(await readAccountEntitlement(USER)).toBeNull();
  });

  it("one statement over the account's own table, for one row", async () => {
    fake.answer.rows = [rowOf()];
    await readAccountEntitlement(USER);
    expect(fake.built.selects).toHaveLength(1);
    expect(fake.built.from).toEqual([accountEntitlements]);
    expect(fake.built.limits).toEqual([1]);
  });

  it("it reads the nine columns the reader takes, the plan's price among them, and no Stripe id", async () => {
    fake.answer.rows = [rowOf()];
    await readAccountEntitlement(USER);
    expect(Object.keys(fake.built.selects[0]).sort()).toEqual(
      ["foundingLaunchAt", "grantEndsAt", "grantTier", "paidAmountCents", "paidCancelAt", "paidPeriodEnd", "paidStatus", "paidTier", "pastDueSince"].sort(),
    );
    expect(fake.built.selects[0].paidAmountCents).toBe(accountEntitlements.paidAmountCents);
  });

  it("what it answers is the reader's record, with what the plan really charges on it", async () => {
    const early = PRICES.find((price) => price.set === "founders" && price.tier === "low" && price.interval === "month")!;
    fake.answer.rows = [rowOf({ paidAmountCents: early.cents })];
    expect(await readAccountEntitlement(USER)).toEqual({
      grantTier: null,
      grantEndsAt: null,
      paidTier: "low",
      paidStatus: "active",
      paidPeriodEnd: ENDS,
      paidCancelAt: null,
      pastDueSince: null,
      foundingLaunchAt: LAUNCH,
      paidAmountCents: early.cents,
    });
  });

  it("the read reaches no billing file: the files that call it are reached from pages, and the price list is kept from every browser", () => {
    const source = readFileSync(fileURLToPath(new URL("./queries.ts", import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const imports = [...source.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((found) => found[1]);
    expect(imports.length).toBeGreaterThan(5);
    expect(imports.filter((specifier) => /billing|stripe/i.test(specifier))).toEqual([]);
  });
});

describe("the record as read, through the reader: every price in the price list (30-REVIEW WR-01)", () => {
  const read = async (over: Record<string, unknown>) => {
    fake.answer.rows = [rowOf(over)];
    return (await readAccountEntitlement(USER))!;
  };

  it("the price list holds four early prices and four usual ones, and only the GOOD plan's early prices wait for a first payment (32 D-14)", async () => {
    expect(PRICES.filter((price) => price.set === "founders")).toHaveLength(4);
    expect(PRICES.filter((price) => price.set === "normal")).toHaveLength(4);
    for (const price of PRICES) {
      const record = await read({ paidTier: price.tier, paidInterval: price.interval, paidAmountCents: price.cents });
      const ahead = (earlyStanding(record, TEN_DAYS_IN)?.firstPaymentAt ?? null) !== null;
      expect(isEarlyPrice(price.tier, price.interval, price.cents), price.lookupKey).toBe(price.set === "founders");
      // The EPIC plan is paid for the day it is bought, so it never waits.
      expect(ahead, price.lookupKey).toBe(price.set === "founders" && price.tier === "low");
    }
  });

  it.each(PRICES.filter((price) => price.set === "founders" && price.tier === "low").map((price) => [price.lookupKey, price] as const))("%s: the reader sees a first payment ahead", async (_key, price) => {
    const record = await read({ paidTier: price.tier, paidInterval: price.interval, paidAmountCents: price.cents });
    expect(earlyStanding(record, TEN_DAYS_IN)).toMatchObject({ firstPaymentAt: ENDS, firstPaymentTier: price.tier });
  });

  it.each(PRICES.filter((price) => price.set === "founders" && price.tier === "high").map((price) => [price.lookupKey, price] as const))("%s, paid for the day it was bought: the reader sees no first payment ahead", async (_key, price) => {
    const record = await read({ paidTier: price.tier, paidInterval: price.interval, paidAmountCents: price.cents });
    const standing = earlyStanding(record, TEN_DAYS_IN)!;
    expect(standing.firstPaymentAt).toBeNull();
    expect(Object.keys(standing)).not.toContain("firstPaymentTier");
  });

  it.each(PRICES.filter((price) => price.set === "normal").map((price) => [price.lookupKey, price] as const))(
    "%s, a plan paid for before the launch moment: the reader sees no first payment ahead",
    async (_key, price) => {
      const record = await read({ paidTier: price.tier, paidInterval: price.interval, paidAmountCents: price.cents });
      const standing = earlyStanding(record, TEN_DAYS_IN)!;
      expect(standing.firstPaymentAt).toBeNull();
      expect(Object.keys(standing)).not.toContain("firstPaymentTier");
      // What the account opens is the plan it pays for, as before.
      expect(entitlementsFor({ record, mode: "on", signedIn: true, view: null, now: TEN_DAYS_IN }).tier).toBe(price.tier);
    },
  );

  it.each([
    ["no price stored", { paidAmountCents: null }],
    ["no plan stored", { paidTier: null, paidAmountCents: PRICES.find((price) => price.lookupKey === "founders_low_month")!.cents }],
    ["the top plan's early price on the lower plan", { paidAmountCents: PRICES.find((price) => price.lookupKey === "founders_high_month")!.cents }],
    ["the lower plan's early price on the top plan", { paidTier: "high", paidAmountCents: PRICES.find((price) => price.lookupKey === "founders_low_year")!.cents }],
  ])("%s: no first payment ahead", async (_name, over) => {
    expect(earlyStanding(await read(over), TEN_DAYS_IN)?.firstPaymentAt ?? null).toBeNull();
  });

  it("the record holds no billing period, so either of a plan's two early prices is taken: no early price of a plan is a usual price of it", () => {
    for (const tier of ["low", "high"] as const) {
      const of = (set: "founders" | "normal") => PRICES.filter((price) => price.set === set && price.tier === tier).map((price) => price.cents);
      expect(of("founders").filter((cents) => of("normal").includes(cents))).toEqual([]);
    }
  });
});
