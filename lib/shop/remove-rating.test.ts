import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `removeRating`'s real path (quick 261213-34o, the founder's ask of 2026-12-13: "Needs a remove rating button though"): a
 * signed-in shaper takes back their own rating of a board. Every module `app/actions/shop.ts` imports is a fake — the
 * session, the stand-in, the Shop's writes, the page refresh, and the report path's delivery, send, logo and slot — so
 * nothing here reaches a database, Clerk or the network. The fakes push to `order`, so the reads and the delete are seen
 * happening in turn.
 */

const BOARD_ID = "3f9a1c2e-5b7d-4e8f-9a0b-1c2d3e4f5a6b";
const READER = "user_reader_99";

const mocks = vi.hoisted(() => {
  const order: string[] = [];
  return {
    order,
    auth: vi.fn<() => Promise<{ userId: string | null; sessionClaims: null }>>(async () => ({
      userId: "user_reader_99",
      sessionClaims: null,
    })),
    standInRemoveRatingForRequest: vi.fn<(id: unknown) => Promise<unknown>>(async () => null),
    shopWriteTargetOf: vi.fn<(id: string, viewerId: string) => Promise<{ id: string; own: boolean } | null>>(async (id) => {
      order.push("shopWriteTargetOf");
      return { id, own: false };
    }),
    deleteRating: vi.fn<(args: { modelId: string; userId: string }) => Promise<void>>(async () => {
      order.push("deleteRating");
    }),
    ratingSummaryOf: vi.fn<(id: string) => Promise<{ average: number | null; count: number }>>(async () => {
      order.push("ratingSummaryOf");
      return { average: 4.6, count: 12 };
    }),
    revalidatePath: vi.fn(),
  };
});

vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/shop-stand-in-server", () => ({
  standInRemoveRatingForRequest: mocks.standInRemoveRatingForRequest,
  standInRateForRequest: vi.fn(async () => null),
  standInReportForRequest: vi.fn(async () => null),
  standInHideForRequest: vi.fn(async () => null),
}));
vi.mock("@/lib/db/shop-writes", () => ({
  shopWriteTargetOf: mocks.shopWriteTargetOf,
  deleteRating: mocks.deleteRating,
  ratingSummaryOf: mocks.ratingSummaryOf,
  upsertRating: vi.fn(),
  hideModelById: vi.fn(),
  reportTargetOf: vi.fn(),
}));
vi.mock("@/lib/contact-server", () => ({ resolveContactDeliveryForRequest: vi.fn() }));
vi.mock("@/lib/contact/delivery", () => ({ sendWithResend: vi.fn() }));
vi.mock("@/lib/shop-logo-server", () => ({ readShopLogo: vi.fn() }));
vi.mock("@/lib/shop-report-server", () => ({ takeShopReportSlotForRequest: vi.fn(() => true) }));

const { removeRating } = await import("@/app/actions/shop");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.order.length = 0;
});

describe("removeRating takes back the reader's own rating, and nothing else (quick 261213-34o)", () => {
  it("signed out with no stand-in answer: signed-out, and nothing is deleted", async () => {
    mocks.auth.mockResolvedValueOnce({ userId: null, sessionClaims: null });
    await expect(removeRating(BOARD_ID)).resolves.toEqual({ ok: false, reason: "signed-out" });
    expect(mocks.standInRemoveRatingForRequest).toHaveBeenCalledWith(BOARD_ID);
    expect(mocks.deleteRating).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("signed out with a stand-in answer: that answer, and the Shop is read again only when it is ok", async () => {
    mocks.auth.mockResolvedValueOnce({ userId: null, sessionClaims: null });
    mocks.standInRemoveRatingForRequest.mockResolvedValueOnce({ ok: true, average: 4.6, count: 12 });
    await expect(removeRating(BOARD_ID)).resolves.toEqual({ ok: true, average: 4.6, count: 12 });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/shop");

    mocks.revalidatePath.mockClear();
    mocks.auth.mockResolvedValueOnce({ userId: null, sessionClaims: null });
    mocks.standInRemoveRatingForRequest.mockResolvedValueOnce({ ok: false, reason: "own-board" });
    await expect(removeRating(BOARD_ID)).resolves.toEqual({ ok: false, reason: "own-board" });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.deleteRating).not.toHaveBeenCalled();
  });

  it("an id that is not a board's: not-public, and the database is never asked", async () => {
    await expect(removeRating("not-a-uuid")).resolves.toEqual({ ok: false, reason: "not-public" });
    expect(mocks.shopWriteTargetOf).not.toHaveBeenCalled();
    expect(mocks.deleteRating).not.toHaveBeenCalled();
  });

  it("a board that is not in the Shop: not-public, and nothing is deleted", async () => {
    mocks.shopWriteTargetOf.mockResolvedValueOnce(null);
    await expect(removeRating(BOARD_ID)).resolves.toEqual({ ok: false, reason: "not-public" });
    expect(mocks.deleteRating).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("the reader's own board: own-board (D-07), and nothing is deleted", async () => {
    mocks.shopWriteTargetOf.mockResolvedValueOnce({ id: BOARD_ID, own: true });
    await expect(removeRating(BOARD_ID)).resolves.toEqual({ ok: false, reason: "own-board" });
    expect(mocks.deleteRating).not.toHaveBeenCalled();
  });

  it("a board in the Shop: one delete of the session's own row, then the fresh figures, then the Shop read again", async () => {
    await expect(removeRating(BOARD_ID)).resolves.toEqual({ ok: true, average: 4.6, count: 12 });
    expect(mocks.shopWriteTargetOf).toHaveBeenCalledWith(BOARD_ID, READER);
    expect(mocks.deleteRating).toHaveBeenCalledTimes(1);
    expect(mocks.deleteRating).toHaveBeenCalledWith({ modelId: BOARD_ID, userId: READER });
    expect(mocks.ratingSummaryOf).toHaveBeenCalledWith(BOARD_ID);
    expect(mocks.order).toEqual(["shopWriteTargetOf", "deleteRating", "ratingSummaryOf"]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/shop");
  });

  it("the reader's id is the session's, whoever is signed in", async () => {
    mocks.auth.mockResolvedValueOnce({ userId: "user_someone_else", sessionClaims: null });
    await removeRating(BOARD_ID);
    expect(mocks.deleteRating).toHaveBeenCalledWith({ modelId: BOARD_ID, userId: "user_someone_else" });
  });

  it("a board the reader never rated: the delete finds nothing, and the answer is a quiet ok", async () => {
    mocks.ratingSummaryOf.mockResolvedValueOnce({ average: null, count: 0 });
    await expect(removeRating(BOARD_ID)).resolves.toEqual({ ok: true, average: null, count: 0 });
    expect(mocks.deleteRating).toHaveBeenCalledTimes(1);
  });
});
