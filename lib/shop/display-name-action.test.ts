import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DISPLAY_NAME_KEY_INDEX } from "./display-name-choice";

/**
 * `saveDisplayName` (Phase 21, plan 21-11; D-36, D-38, D-40; T-21-13, T-21-35, T-21-36, T-21-39, T-21-40) against a fake
 * Clerk, a fake database and a fake cache, so nothing here reaches a database or Clerk. The session's own id is the only
 * identity; an empty name, a blocked word, a taken name and the reserved name are refused with a reason and nothing
 * written; the account's email is read only for a name that hits the reserved pattern and never leaves the action.
 *
 * `lib/community-server.ts` is loaded for real, not mocked (21-08's importer pin): with the stand-in flag unset here its
 * stand-in answers `"off"`. `@/lib/db/queries`, which it imports, is mocked so a later change there cannot break this.
 */

const SESSION_ID = "user_fake_session_42";

/** Made-up addresses; never a real one. */
const FOUNDER_ADDRESS = "x@shaperassistant.com";

type FakeEmail = { id: string; emailAddress: string; verification: { status: string } | null };
type FakeUser = { primaryEmailAddressId: string | null; emailAddresses: FakeEmail[] };

const mocks = vi.hoisted(() => {
  const calls: string[] = [];
  const recorded: { values: unknown[]; conflict: unknown[] } = { values: [], conflict: [] };
  const upsertOutcome: { error: unknown } = { error: null };
  const auth = vi.fn(async (): Promise<{ userId: string | null }> => {
    calls.push("auth");
    return { userId: null };
  });
  const insert = vi.fn(() => {
    calls.push("insert");
    return {
      values: (values: unknown) => {
        recorded.values.push(values);
        return {
          onConflictDoUpdate: async (conflict: unknown) => {
            recorded.conflict.push(conflict);
            if (upsertOutcome.error !== null) throw upsertOutcome.error;
          },
        };
      },
    };
  });
  const getUser = vi.fn(async (id: string): Promise<unknown> => {
    calls.push(`getUser:${id}`);
    return { primaryEmailAddressId: null, emailAddresses: [] };
  });
  const clerkClient = vi.fn(async () => ({ users: { getUser } }));
  const revalidatePath = vi.fn();
  return { calls, recorded, upsertOutcome, auth, insert, getUser, clerkClient, revalidatePath };
});

vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth, clerkClient: mocks.clerkClient }));
vi.mock("@/lib/db/client", () => ({ db: { insert: mocks.insert } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/db/queries", () => ({
  readDisplayNamePreference: vi.fn(async () => null),
  readBrandInShopPreference: vi.fn(async () => null),
}));

import { saveDisplayName } from "@/app/actions/display-name";

function signedInAs(userId: string | null) {
  mocks.auth.mockImplementation(async () => {
    mocks.calls.push("auth");
    return { userId };
  });
}

function accountIs(user: FakeUser) {
  mocks.getUser.mockImplementation(async (id: string) => {
    mocks.calls.push(`getUser:${id}`);
    return user;
  });
}

/** One address, primary, with this verification status. */
function primaryAccount(emailAddress: string, status = "verified"): FakeUser {
  return { primaryEmailAddressId: "email_1", emailAddresses: [{ id: "email_1", emailAddress, verification: { status } }] };
}

let consoleSpies: ReturnType<typeof vi.spyOn>[] = [];
const savedFlag = process.env.SHAPER_SHOP_STAND_IN;

beforeAll(() => {
  delete process.env.SHAPER_SHOP_STAND_IN;
});

afterAll(() => {
  if (savedFlag !== undefined) process.env.SHAPER_SHOP_STAND_IN = savedFlag;
});

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.recorded.values.length = 0;
  mocks.recorded.conflict.length = 0;
  mocks.upsertOutcome.error = null;
  mocks.insert.mockClear();
  mocks.getUser.mockClear();
  mocks.revalidatePath.mockClear();
  accountIs({ primaryEmailAddressId: null, emailAddresses: [] });
  signedInAs(SESSION_ID);
  consoleSpies = (["error", "warn", "log", "info"] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => undefined),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Every argument any console method was called with, as text. */
function consoleText(): string {
  return consoleSpies.flatMap((spy) => spy.mock.calls.flat()).map((arg) => String(arg)).join("\n");
}

function expectOnlyKeys(answer: object) {
  const keys = Object.keys(answer).sort();
  expect(keys.every((key) => key === "saved" || key === "reason"), keys.join(",")).toBe(true);
}

describe("saveDisplayName, signed in (D-36, D-38)", () => {
  it("asks who the session is before anything else", async () => {
    await saveDisplayName("Swell Rider");
    expect(mocks.calls[0]).toBe("auth");
  });

  it("saves a name under the session's own id, without asking Clerk", async () => {
    const answer = await saveDisplayName("Swell Rider");
    expect(answer).toEqual({ saved: true });
    expectOnlyKeys(answer);
    expect(mocks.insert).toHaveBeenCalledTimes(1);
    expect(mocks.recorded.values).toEqual([{ clerkUserId: SESSION_ID, displayName: "Swell Rider" }]);
    const conflict = mocks.recorded.conflict[0] as { set: Record<string, unknown> };
    expect(Object.keys(conflict.set).sort()).toEqual(["displayName", "updatedAt"]);
    expect(conflict.set.displayName).toBe("Swell Rider");
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("refuses an empty name with no database call", async () => {
    for (const empty of ["", "   "]) {
      const answer = await saveDisplayName(empty);
      expect(answer).toEqual({ saved: false, reason: "empty" });
      expectOnlyKeys(answer);
    }
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("refuses a blocked word with no database and no Clerk call", async () => {
    const answer = await saveDisplayName("Sh1t");
    expect(answer).toEqual({ saved: false, reason: "blocked-name" });
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("declines anything that is not text, with no reason", async () => {
    expect(await saveDisplayName(42)).toEqual({ saved: false });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("reads the index's unique violation, one cause deep, as taken", async () => {
    mocks.upsertOutcome.error = Object.assign(new Error("Failed query: insert into user_preferences"), {
      cause: { code: "23505", constraint: DISPLAY_NAME_KEY_INDEX },
    });
    const answer = await saveDisplayName("Salt Line");
    expect(answer).toEqual({ saved: false, reason: "taken" });
    expectOnlyKeys(answer);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("throws any other failure, so the browser's queue retries it", async () => {
    mocks.upsertOutcome.error = Object.assign(new Error("Failed query"), {
      cause: { code: "23505", constraint: "user_preferences_pkey" },
    });
    await expect(saveDisplayName("Salt Line")).rejects.toThrow("Failed query");
    mocks.upsertOutcome.error = new Error("connection reset");
    await expect(saveDisplayName("Salt Line")).rejects.toThrow("connection reset");
  });
});

describe("saveDisplayName and the reserved name (D-40)", () => {
  it("lets an account whose primary, verified email is at shaperassistant.com take it", async () => {
    accountIs(primaryAccount(FOUNDER_ADDRESS));
    const answer = await saveDisplayName("Shaper Assistant");
    expect(answer).toEqual({ saved: true });
    expect(mocks.getUser).toHaveBeenCalledTimes(1);
    expect(mocks.getUser).toHaveBeenCalledWith(SESSION_ID);
    expect(mocks.insert).toHaveBeenCalledTimes(1);
    expect(mocks.calls.indexOf(`getUser:${SESSION_ID}`)).toBeLessThan(mocks.calls.indexOf("insert"));
  });

  const refusedAccounts: Array<[string, () => void]> = [
    ["a look-alike domain", () => accountIs(primaryAccount("x@shapersassistant.com"))],
    ["a subdomain", () => accountIs(primaryAccount("x@mail.shaperassistant.com"))],
    [
      "a verified shaperassistant.com address that is not the primary one",
      () =>
        accountIs({
          primaryEmailAddressId: "email_2",
          emailAddresses: [
            { id: "email_1", emailAddress: FOUNDER_ADDRESS, verification: { status: "verified" } },
            { id: "email_2", emailAddress: "x@example.com", verification: { status: "verified" } },
          ],
        }),
    ],
    ["an unverified primary address", () => accountIs(primaryAccount(FOUNDER_ADDRESS, "unverified"))],
    [
      "a Clerk read that throws",
      () =>
        mocks.getUser.mockImplementation(async () => {
          throw Object.assign(new Error(`could not load ${FOUNDER_ADDRESS} for ${SESSION_ID}`), { name: "ClerkAPIResponseError" });
        }),
    ],
  ];

  for (const [what, arrange] of refusedAccounts) {
    it(`refuses it for ${what}, with nothing written and no address anywhere`, async () => {
      arrange();
      const answer = await saveDisplayName("Shaper Assistant");
      expect(answer).toEqual({ saved: false, reason: "reserved" });
      expectOnlyKeys(answer);
      expect(mocks.insert).not.toHaveBeenCalled();
      expect(JSON.stringify(answer)).not.toContain("@");
      expect(consoleText()).not.toContain("@");
      expect(consoleText()).not.toContain(SESSION_ID);
    });
  }
});

describe("saveDisplayName, signed out with the stand-in off", () => {
  it("declines with nothing written", async () => {
    signedInAs(null);
    expect(await saveDisplayName("Swell Rider")).toEqual({ saved: false });
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
