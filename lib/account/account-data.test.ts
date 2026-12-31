import { getTableColumns } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBilling, type FakeBilling } from "@/lib/billing/__fixtures__/fake-billing";
import { BRAND_PREFERENCE_KEYS } from "@/lib/brand-preference";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { SALT_LINE_LINES } from "@/lib/brand/brand-stand-in";
import { userPreferences, type ModelRow, type UserPreferenceRow } from "@/lib/db/schema";
import {
  buildDesignsExport,
  DELETE_CONFIRMATION_WORD,
  designsExportFileName,
  endPlanOfAccount,
  isDeleteConfirmed,
  type PlanEndingSteps,
} from "./account-data";

/**
 * Phase 29 (plan 29-07): Delete my account itself is run further down, the real Server Action, against a session, a
 * record, a Stripe and a Clerk that are all pretend. Everything the action reaches outside itself is replaced here, so
 * nothing in this file dials a database, Stripe or Clerk. `world` is what each case sets: who is signed in, whether this
 * server holds a Stripe key, and what should fail. The data delete and Clerk write their names into the pretend Stripe's
 * own list of what it was asked (`world.billing.calls`), so one list holds every step in the order it really ran.
 */
const world = vi.hoisted(() => ({
  userId: null as string | null,
  /** The pretend Stripe and the pretend account record, made fresh for each case. */
  billing: null as unknown as import("@/lib/billing/__fixtures__/fake-billing").FakeBilling,
  /** False plays a server with no Stripe key it may use. */
  keyHeld: true,
  /** True plays a Preview deployment (29-REVIEW WR-01). */
  preview: false,
  /** The next read of the account's record fails, once. */
  recordReadFails: false,
  dataDeleteFails: false,
  clerkRefuses: false,
  /** The accounts whose data was deleted, and the accounts Clerk was asked to close. */
  dataDeleted: [] as string[],
  closed: [] as string[],
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: world.userId, sessionClaims: null })),
  clerkClient: vi.fn(async () => ({
    users: {
      deleteUser: async (id: string) => {
        world.billing.calls.push("clerk.deleteUser");
        if (world.clerkRefuses) throw new Error(`Clerk refused to delete ${id}`);
        world.closed.push(id);
      },
    },
  })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db/client", () => ({ db: { pretend: "database" } }));
vi.mock("@/lib/fit-defaults-server", () => ({ resolveCarryOverTipStyle: vi.fn() }));
vi.mock("@/lib/rack-stand-in-server", () => ({ standInLimitsForRequest: vi.fn(async () => null) }));
vi.mock("@/lib/entitlements-server", () => ({ requireEntitlements: vi.fn(), resolveEntitlements: vi.fn() }));
// The one batch that removes an account's data. Here it removes the pretend record too, as the real batch does.
vi.mock("@/lib/db/account-deletion", () => ({
  deleteAccountData: async (_database: unknown, id: string) => {
    world.billing.calls.push("data.delete");
    if (world.dataDeleteFails) throw new Error(`Failed query: delete from "models"\nparams: ["${id}"]`);
    world.dataDeleted.push(id);
    const had = world.billing.store.rows.delete(id);
    return { boards: 2, settings: 1, savedBlanks: 0, ratings: 0, entitlements: had ? 1 : 0, proFileEvents: 0, planChoices: 0, emailAnswers: 0 };
  },
}));
// The account's own record, read from the pretend one.
vi.mock("@/lib/db/billing-writes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db/billing-writes")>()),
  billingRowOf: async (_database: unknown, id: string) => {
    if (world.recordReadFails) {
      world.recordReadFails = false;
      throw new Error(`Failed query: select from "account_entitlements"\nparams: ["${id}"]`);
    }
    return world.billing.deps.store.rowOfOwner(id);
  },
}));
// What a real request is handed, built over the pretend Stripe; nothing at all on a server with no key.
vi.mock("@/lib/billing/server-deps", () => ({
  billingDepsForServer: () => (world.keyHeld ? { ...world.billing.deps, ending: world.billing.ending, mode: "test", previewDeployment: world.preview } : null),
}));

const { deleteMyAccount } = await import("@/app/actions/account");

/**
 * Quick 261006-g4u (2026-10-06): the file Export my designs downloads (D-02), built from fake rows —
 * no database is ever reached. The file must hold the shaper's own stored data exactly as stored,
 * oldest board first, and never their Clerk account id.
 */

const FAKE_ID = "user_fake_g4u";

const olderSnapshot = { v: 3, board: { lengthMm: 1880 } };
const newerSnapshot = { v: 3, board: { lengthMm: 1828.8 } };

const olderRow: ModelRow = {
  id: "11111111-1111-4111-8111-111111111111",
  clerkUserId: FAKE_ID,
  name: "Fish 5'10",
  snapshot: olderSnapshot,
  createdAt: new Date("2026-09-01T10:00:00.000Z"),
  updatedAt: new Date("2026-09-20T12:30:00.000Z"),
  locked: null,
  isPublic: false,
  hiddenAt: null,
  startedFromId: null,
  startedFromName: null,
  copyCount: 0,
};

const newerRow: ModelRow = {
  id: "22222222-2222-4222-8222-222222222222",
  clerkUserId: FAKE_ID,
  name: "Step-up 6'0",
  snapshot: newerSnapshot,
  createdAt: new Date("2026-10-01T08:00:00.000Z"),
  updatedAt: new Date("2026-10-02T09:15:00.000Z"),
  locked: null,
  isPublic: false,
  hiddenAt: null,
  startedFromId: null,
  startedFromName: null,
  copyCount: 0,
};

// Phase 19: a stored brand on the row, every column filled, so a test can prove none of it reaches the file.
const BRAND_LOGO = brandFixtureLogo("square");
const WALL_LOGO = brandFixtureLogo("wallWhite");

const preferencesRow: UserPreferenceRow = {
  clerkUserId: FAKE_ID,
  units: "metric",
  printRailInstructions: null,
  extraLengthMm: 30,
  widthMarginMm: null,
  noseTipThicknessMm: null,
  tailTipThicknessMm: 12,
  planerMaxDepthMm: null,
  deckSkinMm: null,
  tipStyle: null,
  hiddenBlankMakers: '["Arctic Foam"]',
  rackOrder: '["22222222-2222-4222-8222-222222222222","11111111-1111-4111-8111-111111111111"]',
  // Quick 261016-usz: the shaper's starred blanks, made-up [maker, name] pairs.
  starredBlanks: '[["Maker A","One"],["Maker B","Two"]]',
  brandLogo: BRAND_LOGO.src,
  brandLogoWidth: BRAND_LOGO.width,
  brandLogoHeight: BRAND_LOGO.height,
  brandLayout: "left",
  brandName: SALT_LINE_LINES.name,
  brandPhone: SALT_LINE_LINES.phone,
  brandAddress1: SALT_LINE_LINES.address1,
  brandAddress2: SALT_LINE_LINES.address2,
  brandContact: SALT_LINE_LINES.contact,
  // Plan 19-09 (D-26): the wall logo too, filled so the no-brand test proves it never reaches the file either.
  brandWallLogo: WALL_LOGO.src,
  brandWallLogoWidth: WALL_LOGO.width,
  brandWallLogoHeight: WALL_LOGO.height,
  displayName: null,
  // Plan 21-10 (D-31): the Show my logo in the Shop switch, never set (reads as on).
  brandInShop: null,
  createdAt: new Date("2026-09-01T10:05:00.000Z"),
  updatedAt: new Date("2026-10-03T07:00:00.000Z"),
};

const NOW = new Date("2026-10-06T18:45:00.000Z");

describe("buildDesignsExport (D-02)", () => {
  it("lists every board oldest first, each as exactly id, name, dates and the design as stored", () => {
    const rows = [newerRow, olderRow];
    const result = buildDesignsExport(rows, preferencesRow, NOW);

    expect(result.boards.map((board) => board.name)).toEqual(["Fish 5'10", "Step-up 6'0"]);
    expect(result.boards[0]).toEqual({
      id: olderRow.id,
      name: "Fish 5'10",
      createdAt: "2026-09-01T10:00:00.000Z",
      updatedAt: "2026-09-20T12:30:00.000Z",
      design: olderSnapshot,
    });
    expect(Object.keys(result.boards[1]).sort()).toEqual(["createdAt", "design", "id", "name", "updatedAt"]);
    // Never decoded or copied: the stored envelope itself.
    expect(result.boards[0].design).toBe(olderSnapshot);
    expect(result.boards[1].design).toBe(newerSnapshot);
    // The caller's list is left as it came.
    expect(rows.map((row) => row.name)).toEqual(["Step-up 6'0", "Fish 5'10"]);
  });

  it("carries every settings column except the account id, values exactly as stored", () => {
    const result = buildDesignsExport([olderRow], preferencesRow, NOW);
    const brandKeys: ReadonlySet<string> = new Set(BRAND_PREFERENCE_KEYS);
    const expectedKeys = Object.keys(getTableColumns(userPreferences))
      .filter((key) => key !== "clerkUserId" && !brandKeys.has(key))
      .sort();

    expect(result.settings).not.toBeNull();
    expect(Object.keys(result.settings!).sort()).toEqual(expectedKeys);
    expect(result.settings!.rackOrder).toBe(preferencesRow.rackOrder);
    expect(typeof result.settings!.rackOrder).toBe("string");
    expect(result.settings!.hiddenBlankMakers).toBe('["Arctic Foam"]');
    expect(result.settings!.starredBlanks).toBe('[["Maker A","One"],["Maker B","Two"]]');
    expect(result.settings!.printRailInstructions).toBeNull();
    expect(result.settings!.widthMarginMm).toBeNull();
    expect(result.settings!.extraLengthMm).toBe(30);
    expect(result.settings!.units).toBe("metric");
    expect(result.settings!.createdAt).toBe("2026-09-01T10:05:00.000Z");
    expect(result.settings!.updatedAt).toBe("2026-10-03T07:00:00.000Z");
  });

  it("never puts the shaper's brand in the file: no key starting brand at any depth, no data: address (Phase 19)", () => {
    const result = buildDesignsExport([newerRow, olderRow], preferencesRow, NOW);
    const keys: string[] = [];
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value !== null && typeof value === "object") {
        for (const [key, inner] of Object.entries(value)) {
          keys.push(key);
          walk(inner);
        }
      }
    };
    walk(result);
    expect(keys.length).toBeGreaterThan(0);
    // `brandInShop` (plan 21-10, D-31) is an App Default Setting — the Show my logo in the Shop tick box, a boolean — not
    // the brand itself, so it travels with the other settings; every brand column stays out.
    expect(keys.filter((key) => key.toLowerCase().startsWith("brand") && key !== "brandInShop")).toEqual([]);
    const text = JSON.stringify(result);
    expect(text).not.toContain("data:");
    expect(text).not.toContain(SALT_LINE_LINES.name);
    // Every brand column was filled on the row, so this is not passing on empty columns.
    for (const key of BRAND_PREFERENCE_KEYS) expect(preferencesRow[key]).not.toBeNull();
  });

  it("never puts the account id anywhere in the file", () => {
    const result = buildDesignsExport([newerRow, olderRow], preferencesRow, NOW);
    expect(JSON.stringify(result)).not.toContain(FAKE_ID);
  });

  it("gives settings null when the shaper never changed one, and an empty board list when none are saved", () => {
    const result = buildDesignsExport([], null, NOW);
    expect(result.settings).toBeNull();
    expect(result.boards).toEqual([]);
  });

  it("opens with a plain-English about line, file version 1 and the time it was made", () => {
    const result = buildDesignsExport([], null, NOW);
    expect(typeof result.about).toBe("string");
    expect(result.about.length).toBeGreaterThan(0);
    expect(result.about).toContain("millimetres");
    expect(result.fileVersion).toBe(1);
    expect(result.exportedAt).toBe("2026-10-06T18:45:00.000Z");
    expect(Object.keys(result)).toEqual(["about", "fileVersion", "exportedAt", "boards", "settings", "whatYouToldUs"]);
    // Every part of the file that needs saying is named in the line it opens with.
    for (const part of ["settings", "whatYouToldUs"]) expect(result.about).toContain(part);
  });
});

describe("designsExportFileName (D-02)", () => {
  it("uses the shaper's own local date, zero-padded", () => {
    expect(designsExportFileName(new Date(2026, 9, 6, 23, 30))).toBe("shaper-assistant-designs-2026-10-06.json");
    expect(designsExportFileName(new Date(2026, 0, 5, 9, 0))).toBe("shaper-assistant-designs-2026-01-05.json");
  });
});

describe("isDeleteConfirmed (D-04)", () => {
  it("the word is DELETE", () => {
    expect(DELETE_CONFIRMATION_WORD).toBe("DELETE");
  });

  it("accepts the word in any case, with spaces around it ignored (a phone capitalises the first letter)", () => {
    expect(isDeleteConfirmed("DELETE")).toBe(true);
    expect(isDeleteConfirmed(" delete ")).toBe(true);
    expect(isDeleteConfirmed("Delete")).toBe(true);
  });

  it("refuses anything else", () => {
    expect(isDeleteConfirmed("")).toBe(false);
    expect(isDeleteConfirmed("DELET")).toBe(false);
    expect(isDeleteConfirmed("DELETE ACCOUNT")).toBe(false);
    expect(isDeleteConfirmed("delete me")).toBe(false);
  });
});

/**
 * The plan step both roads to a deleted account run first (Phase 29, plan 29-07; T-29-35): Delete my account, and
 * Clerk's own deletion through the signed message. An account's data must never be deleted while its plan could still
 * charge, so this step answers `not-ended` whenever that could not be made sure.
 */
describe("endPlanOfAccount: the plan is ended before anything is deleted", () => {
  const ACCOUNT = "user_made-up-shaper";

  function steps(options: { customer?: string | null; ender?: "none" | "works" | "throws"; readFails?: boolean } = {}) {
    const asked: string[] = [];
    const made: PlanEndingSteps = {
      customerOf: async (id) => {
        asked.push(`customerOf ${id}`);
        if (options.readFails) throw new Error("the record could not be read");
        return options.customer === undefined ? "cus_made-up" : options.customer;
      },
      ender: () => {
        asked.push("ender");
        if (options.ender === "none") return null;
        return async (id) => {
          asked.push(`end ${id}`);
          if (options.ender === "throws") throw new Error("Stripe could not be reached");
          return { kind: "done" };
        };
      },
    };
    return { made, asked };
  }

  it("an account with no Stripe customer has nothing to end: Stripe is not asked for, and no key is looked for", async () => {
    const { made, asked } = steps({ customer: null });
    expect(await endPlanOfAccount(made, ACCOUNT)).toBe("nothing-to-end");
    expect(asked).toEqual([`customerOf ${ACCOUNT}`]);
  });

  it("an account with a customer has everything it holds at Stripe ended, for that account alone", async () => {
    const { made, asked } = steps();
    expect(await endPlanOfAccount(made, ACCOUNT)).toBe("ended");
    expect(asked).toEqual([`customerOf ${ACCOUNT}`, "ender", `end ${ACCOUNT}`]);
  });

  it("a customer on a server that holds no key: not ended", async () => {
    const { made, asked } = steps({ ender: "none" });
    expect(await endPlanOfAccount(made, ACCOUNT)).toBe("not-ended");
    expect(asked).toEqual([`customerOf ${ACCOUNT}`, "ender"]);
  });

  it("Stripe can't be reached: not ended, and the error goes no further", async () => {
    const { made } = steps({ ender: "throws" });
    await expect(endPlanOfAccount(made, ACCOUNT)).resolves.toBe("not-ended");
  });

  it("a record that could not be read is never taken for an account with no plan: it rejects", async () => {
    const { made, asked } = steps({ readFails: true });
    await expect(endPlanOfAccount(made, ACCOUNT)).rejects.toThrow();
    expect(asked).toEqual([`customerOf ${ACCOUNT}`]);
  });
});

/**
 * Delete my account, the real action (Phase 29, plan 29-07; T-29-35, T-29-36, T-29-38). A shaper who deletes their
 * account must not go on being charged with no way left to cancel, so the plan is ended at Stripe before anything is
 * deleted, and a plan that could not be ended stops the delete.
 */
describe("deleteMyAccount (D-03; Phase 29: the plan is ended first)", () => {
  const SHAPER = "user_test_shaper";
  const OTHER = "user_someone_else";

  let fake: FakeBilling;
  beforeEach(() => {
    fake = fakeBilling();
    Object.assign(world, { userId: SHAPER, billing: fake, keyHeld: true, preview: false, recordReadFails: false, dataDeleteFails: false, clerkRefuses: false });
    world.dataDeleted = [];
    world.closed = [];
  });

  /** Gives an account a customer at the pretend Stripe, stored on its record, and one live plan. */
  function paying(account: string) {
    const customerId = fake.stripe.addCustomer(account);
    fake.store.addRow(account, { stripeCustomerId: customerId });
    return { customerId, plan: fake.stripe.addSubscription(customerId) };
  }

  /** The steps that change something, in the order they really ran: a plan ended at Stripe, the data delete, and Clerk. */
  const ran = () => fake.calls.filter((call) => /^(stripe\.(cancelSubscriptionNow|expireCheckoutSession)|data\.delete|clerk\.deleteUser)$/.test(call));
  const askedOfStripe = () => fake.calls.filter((call) => call.startsWith("stripe."));

  it("signed out: nothing happens, and neither the record nor Stripe is asked anything", async () => {
    paying(SHAPER);
    world.userId = null;
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: false, reason: "signed-out" });
    expect(fake.calls).toEqual([]);
  });

  it.each<[unknown]>([["DELET"], [""], ["delete me"], [undefined], [{ toString: (): string => "DELETE" }]])(
    "the typed word wrong (%j): nothing is removed, and neither the record nor Stripe is asked anything",
    async (typed) => {
      const { plan } = paying(SHAPER);
      expect(await deleteMyAccount(typed as string)).toEqual({ deleted: false, reason: "not-confirmed" });
      expect(fake.calls).toEqual([]);
      expect(plan.status).toBe("active");
    },
  );

  it("a paying shaper: the plan is ended at Stripe, then the data is deleted, then the account is closed, in that order", async () => {
    const { plan } = paying(SHAPER);
    expect(await deleteMyAccount(" delete ")).toEqual({ deleted: true });
    expect(ran()).toEqual(["stripe.cancelSubscriptionNow", "data.delete", "clerk.deleteUser"]);
    expect(plan.status).toBe("canceled");
    expect(world.dataDeleted).toEqual([SHAPER]);
    expect(world.closed).toEqual([SHAPER]);
  });

  it("every plan the account holds is ended and its open checkouts closed; another account's plan is left alone (T-29-36)", async () => {
    const { customerId, plan } = paying(SHAPER);
    const second = fake.stripe.addSubscription(customerId, { lookupKey: "high_month", status: "past_due" });
    const others = paying(OTHER);
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: true });
    expect([plan.status, second.status]).toEqual(["canceled", "canceled"]);
    expect(others.plan.status).toBe("active");
    expect(world.dataDeleted).toEqual([SHAPER]);
    expect(world.closed).toEqual([SHAPER]);
    expect(fake.store.rows.has(OTHER)).toBe(true);
  });

  it("the Stripe customer is kept: nothing is asked of Stripe but closing checkouts and ending plans", async () => {
    const { customerId } = paying(SHAPER);
    await deleteMyAccount("DELETE");
    expect(fake.stripe.customers.find((customer) => customer.id === customerId)?.gone).toBe(false);
    expect([...new Set(askedOfStripe())].sort()).toEqual(["stripe.cancelSubscriptionNow", "stripe.customerExists", "stripe.listSubscriptions", "stripe.openCheckoutSessions"]);
  });

  it("no record at all: the plan step is skipped and the rest runs as it always has", async () => {
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: true });
    expect(askedOfStripe()).toEqual([]);
    expect(ran()).toEqual(["data.delete", "clerk.deleteUser"]);
  });

  it("a record with no Stripe customer (a plan given by hand): the plan step is skipped, on a server with no key too", async () => {
    fake.store.addRow(SHAPER, { grantTier: "high" });
    world.keyHeld = false;
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: true });
    expect(askedOfStripe()).toEqual([]);
    expect(ran()).toEqual(["data.delete", "clerk.deleteUser"]);
  });

  it("a customer on a server with no usable key: plan-not-ended, nothing is deleted and the account is not closed", async () => {
    const { plan } = paying(SHAPER);
    world.keyHeld = false;
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await deleteMyAccount("DELETE")).toEqual({ deleted: false, reason: "plan-not-ended" });
      expect(ran()).toEqual([]);
      expect(askedOfStripe()).toEqual([]);
      expect(plan.status).toBe("active");
      expect(fake.store.rows.has(SHAPER)).toBe(true);
    } finally {
      logged.mockRestore();
    }
  });

  it.each([["listSubscriptions"], ["cancelSubscriptionNow"], ["customerExists"], ["openCheckoutSessions"]] as const)(
    "Stripe fails at %s: plan-not-ended, nothing is deleted, the account is not closed, and nothing about the account is logged",
    async (call) => {
      const { customerId } = paying(SHAPER);
      fake.stripe.failNext(call, new Error(`Stripe is down for ${customerId} of ${SHAPER}`));
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        expect(await deleteMyAccount("DELETE")).toEqual({ deleted: false, reason: "plan-not-ended" });
        expect(fake.calls).not.toContain("data.delete");
        expect(fake.calls).not.toContain("clerk.deleteUser");
        expect(world.dataDeleted).toEqual([]);
        expect(world.closed).toEqual([]);
        const said = JSON.stringify(logged.mock.calls);
        expect(said).not.toContain(SHAPER);
        expect(said).not.toContain(customerId);
        expect(said).not.toContain("Stripe is down");
      } finally {
        logged.mockRestore();
      }
    },
  );

  it("pressing again after Stripe came back finishes the job", async () => {
    const { plan } = paying(SHAPER);
    fake.stripe.failNext("cancelSubscriptionNow", new Error("Stripe is down"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await deleteMyAccount("DELETE")).toEqual({ deleted: false, reason: "plan-not-ended" });
    } finally {
      logged.mockRestore();
    }
    expect(plan.status).toBe("active");
    expect(ran()).toEqual(["stripe.cancelSubscriptionNow"]);
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: true });
    expect(plan.status).toBe("canceled");
    expect(ran()).toEqual(["stripe.cancelSubscriptionNow", "stripe.cancelSubscriptionNow", "data.delete", "clerk.deleteUser"]);
  });

  it("the record can't be read: it rejects as a failed delete always has, with nothing deleted and Stripe not asked", async () => {
    const { plan } = paying(SHAPER);
    world.recordReadFails = true;
    await expect(deleteMyAccount("DELETE")).rejects.toThrow();
    expect(fake.calls).toEqual([]);
    expect(plan.status).toBe("active");
  });

  it("the data delete fails after the plan was ended: it rejects, and the account is not closed", async () => {
    const { plan } = paying(SHAPER);
    world.dataDeleteFails = true;
    await expect(deleteMyAccount("DELETE")).rejects.toThrow();
    expect(plan.status).toBe("canceled");
    expect(ran()).toEqual(["stripe.cancelSubscriptionNow", "data.delete"]);
    expect(world.closed).toEqual([]);
  });

  it("Clerk refuses: account-not-closed, and pressing again finds no record, skips the plan step and closes the account", async () => {
    paying(SHAPER);
    world.clerkRefuses = true;
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: false, reason: "account-not-closed" });
    expect(world.dataDeleted).toEqual([SHAPER]);
    expect(fake.store.rows.has(SHAPER)).toBe(false);

    world.clerkRefuses = false;
    fake.calls.length = 0;
    // No key now either: with no record there is no customer to end a plan for, so none is needed.
    world.keyHeld = false;
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: true });
    expect(askedOfStripe()).toEqual([]);
    expect(ran()).toEqual(["data.delete", "clerk.deleteUser"]);
    expect(world.closed).toEqual([SHAPER]);
  });

  // 29-REVIEW WR-01: never close an account while its plan may be charging.
  it("Stripe does not know the customer while the record says the plan is live: plan-not-ended, nothing is deleted and the account is not closed", async () => {
    const { customerId, plan } = paying(SHAPER);
    fake.store.rows.get(SHAPER)!.paidStatus = "active";
    fake.stripe.loseCustomer(customerId);
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await deleteMyAccount("DELETE")).toEqual({ deleted: false, reason: "plan-not-ended" });
      expect(ran()).toEqual([]);
      expect(plan.status).toBe("active");
      expect(fake.store.rows.has(SHAPER)).toBe(true);
      expect(world.closed).toEqual([]);
    } finally {
      logged.mockRestore();
    }
  });

  it("on a Preview deployment a shaper with a customer at Stripe is refused: nothing is deleted, and Stripe is not asked", async () => {
    const { plan } = paying(SHAPER);
    world.preview = true;
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await deleteMyAccount("DELETE")).toEqual({ deleted: false, reason: "plan-not-ended" });
      expect(ran()).toEqual([]);
      expect(askedOfStripe()).toEqual([]);
      expect(plan.status).toBe("active");
      expect(fake.store.rows.has(SHAPER)).toBe(true);
    } finally {
      logged.mockRestore();
    }
  });

  it("on a Preview deployment a shaper with no customer at Stripe is deleted as anywhere", async () => {
    world.preview = true;
    fake.store.addRow(SHAPER, { grantTier: "high" });
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: true });
    expect(askedOfStripe()).toEqual([]);
    expect(ran()).toEqual(["data.delete", "clerk.deleteUser"]);
  });

  it("a plan that had already ended, and a customer Stripe no longer has, are nothing left to end: the delete goes on", async () => {
    const { customerId, plan } = paying(SHAPER);
    plan.status = "canceled";
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: true });
    expect(fake.calls).not.toContain("stripe.cancelSubscriptionNow");

    world.userId = OTHER;
    const others = paying(OTHER);
    fake.stripe.loseCustomer(others.customerId);
    expect(await deleteMyAccount("DELETE")).toEqual({ deleted: true });
    expect(world.dataDeleted).toEqual([SHAPER, OTHER]);
    expect(customerId).not.toBe(others.customerId);
  });
});
