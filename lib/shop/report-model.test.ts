import { beforeEach, describe, expect, it, vi } from "vitest";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { SHOP_REPORT_LOGO_LINE } from "./report-notice";

/**
 * `reportModel`'s real path (Phase 21, plan 21-10, D-34; T-21-33): the report email says when the board showed its maker's
 * logo, worked out afresh on the server at report time. Every module `app/actions/shop.ts` reaches on the report path is a
 * fake — the session, the stand-in, the report slot, the board read, the delivery, the Resend send and the logo read — so
 * nothing here reaches a database, Clerk or the network.
 */

const BOARD_ID = "3f9a1c2e-5b7d-4e8f-9a0b-1c2d3e4f5a6b";
const READER = "user_reader_99";

const mocks = vi.hoisted(() => {
  const order: string[] = [];
  const sent: { text: string; to: string[]; subject: string }[] = [];
  return {
    order,
    sent,
    auth: vi.fn(async () => ({ userId: "user_reader_99", sessionClaims: null })),
    standInReportForRequest: vi.fn(async () => null),
    takeShopReportSlotForRequest: vi.fn(() => true),
    reportTargetOf: vi.fn(async (id: string) => {
      order.push("reportTargetOf");
      return { id, name: `Shortboard 6'0"`, displayName: "Salt Line" };
    }),
    resolveContactDeliveryForRequest: vi.fn(async () => ({ kind: "resend" as const, apiKey: "re_fake_not_a_key" })),
    sendWithResend: vi.fn(async (body: { text: string; to: string[]; subject: string }) => {
      sent.push(body);
      return { ok: true };
    }),
    readShopLogo: vi.fn<(id: string) => Promise<{ src: string; width: number; height: number } | null>>(async () => null),
  };
});

vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/shop-stand-in-server", () => ({
  standInReportForRequest: mocks.standInReportForRequest,
  standInRateForRequest: vi.fn(async () => null),
  standInHideForRequest: vi.fn(async () => null),
  standInRemoveRatingForRequest: vi.fn(async () => null),
}));
vi.mock("@/lib/shop-report-server", () => ({ takeShopReportSlotForRequest: mocks.takeShopReportSlotForRequest }));
vi.mock("@/lib/db/shop-writes", () => ({
  reportTargetOf: mocks.reportTargetOf,
  hideModelById: vi.fn(),
  ratingSummaryOf: vi.fn(),
  shopWriteTargetOf: vi.fn(),
  upsertRating: vi.fn(),
  deleteRating: vi.fn(),
}));
vi.mock("@/lib/contact-server", () => ({ resolveContactDeliveryForRequest: mocks.resolveContactDeliveryForRequest }));
vi.mock("@/lib/contact/delivery", () => ({ sendWithResend: mocks.sendWithResend }));
vi.mock("@/lib/shop-logo-server", () => ({
  readShopLogo: async (id: string) => {
    mocks.order.push("readShopLogo");
    return mocks.readShopLogo(id);
  },
}));

const { reportModel } = await import("@/app/actions/shop");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.order.length = 0;
  mocks.sent.length = 0;
});

describe("reportModel's email says when the board showed its maker's logo (D-34)", () => {
  it("a board whose preview shows a logo: one email, carrying the logo line", async () => {
    mocks.readShopLogo.mockResolvedValue(brandFixtureLogo("wide"));
    await expect(reportModel(BOARD_ID)).resolves.toEqual({ ok: true, delivered: true });
    expect(mocks.sent).toHaveLength(1);
    expect(mocks.sent[0].text).toContain(SHOP_REPORT_LOGO_LINE);
    expect(mocks.sent[0].text).not.toContain("data:image");
    expect(mocks.sent[0].text).not.toContain(READER);
  });

  it("a board with no logo: one email, with no logo line", async () => {
    mocks.readShopLogo.mockResolvedValue(null);
    await expect(reportModel(BOARD_ID)).resolves.toEqual({ ok: true, delivered: true });
    expect(mocks.sent).toHaveLength(1);
    expect(mocks.sent[0].text).not.toContain(SHOP_REPORT_LOGO_LINE);
  });

  it("the logo is read for the reported board, after the board read answered", async () => {
    await reportModel(BOARD_ID);
    expect(mocks.readShopLogo).toHaveBeenCalledTimes(1);
    expect(mocks.readShopLogo).toHaveBeenCalledWith(BOARD_ID);
    expect(mocks.order).toEqual(["reportTargetOf", "readShopLogo"]);
  });

  it("a board that is not in the Shop: no logo read and no email", async () => {
    mocks.reportTargetOf.mockResolvedValueOnce(null as never);
    await expect(reportModel(BOARD_ID)).resolves.toEqual({ ok: false, reason: "not-public" });
    expect(mocks.readShopLogo).not.toHaveBeenCalled();
    expect(mocks.sent).toHaveLength(0);
  });

  it("a board that is not in the Shop does not use up one of the reporter's reports (review WR-04)", async () => {
    mocks.reportTargetOf.mockResolvedValueOnce(null as never);
    await reportModel(BOARD_ID);
    expect(mocks.takeShopReportSlotForRequest).not.toHaveBeenCalled();
  });

  it("a real board takes one slot, and a refused slot sends nothing", async () => {
    await reportModel(BOARD_ID);
    expect(mocks.takeShopReportSlotForRequest).toHaveBeenCalledTimes(1);
    mocks.takeShopReportSlotForRequest.mockReturnValueOnce(false);
    await expect(reportModel(BOARD_ID)).resolves.toEqual({ ok: false, reason: "too-many-reports" });
    expect(mocks.sent).toHaveLength(1);
  });
});
