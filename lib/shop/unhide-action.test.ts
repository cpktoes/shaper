import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `unhideModel` (quick 261213-363, the founder's ruling of 2026-12-13): the founder, and only the founder, puts a hidden
 * board back in the Shop. Clerk's session, the Shop's writes, the page refresh and every stand-in are fakes, so nothing here
 * reaches a database, a cookie or the network. The source pins (founder check before the write, the exact refusal) live
 * in `lib/db/shop-writes.test.ts`; this file proves the behaviour.
 */

const mocks = vi.hoisted(() => {
  const calls: string[] = [];
  const auth = vi.fn(async (): Promise<{ userId: string | null; sessionClaims: unknown }> => {
    calls.push("auth");
    return { userId: null, sessionClaims: null };
  });
  const unhideModelById = vi.fn(async (id: string) => {
    calls.push(`unhide:${id}`);
  });
  const revalidatePath = vi.fn((path: string) => {
    calls.push(`refresh:${path}`);
  });
  const standInRackUnhideForRequest = vi.fn(async (): Promise<{ ok: true } | { ok: false; reason: string } | null> => null);
  const standInUnhideForRequest = vi.fn(async (): Promise<{ ok: true } | { ok: false; reason: string } | null> => null);
  return { calls, auth, unhideModelById, revalidatePath, standInRackUnhideForRequest, standInUnhideForRequest };
});

vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/db/shop-writes", () => ({
  deleteRating: vi.fn(),
  hideModelById: vi.fn(),
  ratingSummaryOf: vi.fn(),
  reportTargetOf: vi.fn(),
  shopWriteTargetOf: vi.fn(),
  unhideModelById: mocks.unhideModelById,
  upsertRating: vi.fn(),
}));
vi.mock("@/lib/shop-stand-in-server", () => ({
  standInHideForRequest: vi.fn(async () => null),
  standInRateForRequest: vi.fn(async () => null),
  standInRemoveRatingForRequest: vi.fn(async () => null),
  standInReportForRequest: vi.fn(async () => null),
  standInUnhideForRequest: mocks.standInUnhideForRequest,
}));
vi.mock("@/lib/rack-stand-in-server", () => ({ standInRackUnhideForRequest: mocks.standInRackUnhideForRequest }));
vi.mock("@/lib/contact-server", () => ({ resolveContactDeliveryForRequest: vi.fn() }));
vi.mock("@/lib/contact/delivery", () => ({ sendWithResend: vi.fn() }));
vi.mock("@/lib/shop-logo-server", () => ({ readShopLogo: vi.fn() }));
vi.mock("@/lib/shop-report-server", () => ({ takeShopReportSlotForRequest: vi.fn() }));

const { unhideModel } = await import("@/app/actions/shop");

const SESSION_ID = "user_fake_session";
const BOARD_ID = "0b6f2c1e-5f1a-4c7e-9a43-2d8e6f0a1b2c";
const FOUNDER = { metadata: { plan: "pro", role: "founder" } };

function signedInAs(userId: string | null, sessionClaims: unknown = null) {
  mocks.auth.mockImplementation(async () => {
    mocks.calls.push("auth");
    return { userId, sessionClaims };
  });
}

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.unhideModelById.mockClear();
  mocks.revalidatePath.mockClear();
  mocks.standInRackUnhideForRequest.mockReset();
  mocks.standInRackUnhideForRequest.mockResolvedValue(null);
  mocks.standInUnhideForRequest.mockReset();
  mocks.standInUnhideForRequest.mockResolvedValue(null);
  signedInAs(null);
});

describe("unhideModel (quick 261213-363)", () => {
  it("signed out with no stand-in: signed-out, nothing written, nothing refreshed", async () => {
    await expect(unhideModel(BOARD_ID)).resolves.toEqual({ ok: false, reason: "signed-out" });
    expect(mocks.unhideModelById).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("signed in as anyone but the founder: not-founder, and nothing written", async () => {
    for (const claims of [null, undefined, {}, { metadata: { plan: "pro" } }, { metadata: { role: "admin" } }]) {
      signedInAs(SESSION_ID, claims);
      await expect(unhideModel(BOARD_ID)).resolves.toEqual({ ok: false, reason: "not-founder" });
    }
    expect(mocks.unhideModelById).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    // Signed in, the stand-ins are never asked.
    expect(mocks.standInRackUnhideForRequest).not.toHaveBeenCalled();
    expect(mocks.standInUnhideForRequest).not.toHaveBeenCalled();
  });

  it("the founder with an id that is not a board's: not-public, and nothing written", async () => {
    signedInAs(SESSION_ID, FOUNDER);
    for (const id of ["stand-in-shop-01", "x' or 1=1", 42, null]) {
      await expect(unhideModel(id)).resolves.toEqual({ ok: false, reason: "not-public" });
    }
    expect(mocks.unhideModelById).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("the founder with a board's id: one write of that id, after auth, then / and /shop are read again", async () => {
    signedInAs(SESSION_ID, FOUNDER);
    await expect(unhideModel(BOARD_ID)).resolves.toEqual({ ok: true });
    expect(mocks.unhideModelById).toHaveBeenCalledTimes(1);
    expect(mocks.unhideModelById).toHaveBeenCalledWith(BOARD_ID);
    expect(mocks.calls).toEqual(["auth", `unhide:${BOARD_ID}`, "refresh:/", "refresh:/shop"]);
  });

  it("signed out on the practice rack: the rack's stand-in answers, and the database is never reached", async () => {
    mocks.standInRackUnhideForRequest.mockResolvedValue({ ok: true });
    await expect(unhideModel("stand-in-15")).resolves.toEqual({ ok: true });
    expect(mocks.standInRackUnhideForRequest).toHaveBeenCalledWith("stand-in-15");
    expect(mocks.unhideModelById).not.toHaveBeenCalled();
    mocks.standInRackUnhideForRequest.mockResolvedValue({ ok: false, reason: "not-founder" });
    await expect(unhideModel("stand-in-15")).resolves.toEqual({ ok: false, reason: "not-founder" });
    expect(mocks.unhideModelById).not.toHaveBeenCalled();
    expect(mocks.standInUnhideForRequest).not.toHaveBeenCalled();
  });

  it("signed out under the Shop's stand-in: it answers next, and / and /shop are read again only when it lands", async () => {
    mocks.standInUnhideForRequest.mockResolvedValue({ ok: true });
    await expect(unhideModel("stand-in-shop-02")).resolves.toEqual({ ok: true });
    expect(mocks.standInRackUnhideForRequest).toHaveBeenCalledWith("stand-in-shop-02");
    expect(mocks.standInUnhideForRequest).toHaveBeenCalledWith("stand-in-shop-02");
    expect(mocks.calls).toEqual(["auth", "refresh:/", "refresh:/shop"]);
    mocks.calls.length = 0;
    mocks.standInUnhideForRequest.mockResolvedValue({ ok: false, reason: "not-founder" });
    await expect(unhideModel("stand-in-shop-02")).resolves.toEqual({ ok: false, reason: "not-founder" });
    expect(mocks.calls).toEqual(["auth"]);
    expect(mocks.unhideModelById).not.toHaveBeenCalled();
  });
});
