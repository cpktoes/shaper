import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fillLegalDays } from "@/lib/legal/fill-days";
import { addDays } from "./calendar-day";
import { TERMS_NOTICE_COOKIE, termsNoticeAt, termsNoticeChoice } from "./terms-notice";

/**
 * The notice of the new terms: which two days it names, until when it stands, and who is handed it (Phase 32, plan 32-03;
 * D-10, T-32-20 to T-32-23). The terms promise 14 days' notice of new terms, and this line is that notice.
 */

const NOTICE_DAY = "2027-01-01";
const NEW_TERMS_DAY = "2027-01-17";
const DAYS = { noticeDay: NOTICE_DAY, newTermsDay: NEW_TERMS_DAY };
const SAID = { until: NEW_TERMS_DAY, noticeDay: "Jan 1, 2027", newTermsDay: "Jan 17, 2027" };

describe("tn1. the rule", () => {
  it("answers both days, written out, on every day before the new-terms day, and nothing on that day and after", () => {
    for (let day = addDays(NOTICE_DAY, -1); day < NEW_TERMS_DAY; day = addDays(day, 1)) expect(termsNoticeAt(DAYS, day), day).toEqual(SAID);
    for (const day of [NEW_TERMS_DAY, "2027-01-18", "2028-01-01"]) expect(termsNoticeAt(DAYS, day), day).toBeNull();
  });

  it.each([
    ["today's page, which has no new-terms day", { noticeDay: "2026-10-06", newTermsDay: null }],
    ["a page with no notice day", { noticeDay: null, newTermsDay: NEW_TERMS_DAY }],
    ["a new-terms day that is not real", { noticeDay: NOTICE_DAY, newTermsDay: "2027-02-30" }],
    ["a notice day that is not real", { noticeDay: "2027-1-1", newTermsDay: NEW_TERMS_DAY }],
    ["a new-terms day on the notice day", { noticeDay: NOTICE_DAY, newTermsDay: NOTICE_DAY }],
    ["a new-terms day before the notice day", { noticeDay: NEW_TERMS_DAY, newTermsDay: NOTICE_DAY }],
    ["no page at all", null],
  ])("%s: nothing", (_name, days) => {
    expect(termsNoticeAt(days, "2026-12-31")).toBeNull();
  });
});

describe("tn3. the stand-in's cookie", () => {
  it("holds two real days, the notice day first", () => {
    expect(termsNoticeChoice(`${NOTICE_DAY}_${NEW_TERMS_DAY}`)).toEqual(DAYS);
  });

  it.each([undefined, "", NOTICE_DAY, `${NOTICE_DAY}_`, `${NOTICE_DAY}_2027-02-30`, `${NOTICE_DAY} ${NEW_TERMS_DAY}`, `${NOTICE_DAY}_${NEW_TERMS_DAY}_${NEW_TERMS_DAY}`, "on"])(
    "%j is no cookie",
    (raw) => {
      expect(termsNoticeChoice(raw)).toBeNull();
    },
  );
});

const session = vi.hoisted(() => ({ userId: null as string | null, signedIn: false }));
vi.mock("@/lib/entitlements-server", () => ({ resolveEntitlements: vi.fn(async () => ({ ...session, entitlements: { live: false } })) }));

const jar = vi.hoisted(() => ({ values: {} as Record<string, string>, opened: 0 }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => {
    jar.opened += 1;
    return { get: (name: string) => (Object.hasOwn(jar.values, name) ? { name, value: jar.values[name] } : undefined) };
  }),
}));

const served = vi.hoisted(() => ({ page: "" as string | Error }));
vi.mock("@/lib/legal/read-document", () => ({
  readLegalDocument: async () => {
    if (served.page instanceof Error) throw served.page;
    return served.page;
  },
}));

const { resolveTermsNotice } = await import("@/lib/launch-day-server");

const CONTENT = fileURLToPath(new URL("../../content/legal/", import.meta.url));
const DRAFT = readFileSync(join(CONTENT, "drafts/terms.md"), "utf8");
const FILLED = fillLegalDays(DRAFT, DAYS);

describe("tn2, tn3. the server's answer", () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});

  function server({ nodeEnv = "production", picker }: { nodeEnv?: string; picker?: string } = {}) {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("SHAPER_TIER_PICKER", picker);
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2027-01-05T18:00:00Z"), toFake: ["Date"] });
    Object.assign(session, { userId: "user_made_up", signedIn: true });
    jar.values = {};
    jar.opened = 0;
    served.page = FILLED;
    logged.mockClear();
    server();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("a real signed-in session is handed the live terms page's own two days", async () => {
    expect(await resolveTermsNotice()).toEqual(SAID);
    expect(logged).not.toHaveBeenCalled();
  });

  it("it goes at midnight in California, not in London", async () => {
    vi.setSystemTime(new Date("2027-01-17T07:59:59Z"));
    expect(await resolveTermsNotice()).toEqual(SAID);
    vi.setSystemTime(new Date("2027-01-17T08:00:00Z"));
    expect(await resolveTermsNotice()).toBeNull();
  });

  it("a visitor gets nothing, and nor does the suite's stand-in shaper, who has no real session", async () => {
    session.userId = null;
    for (const signedIn of [false, true]) {
      session.signedIn = signedIn;
      expect(await resolveTermsNotice(), String(signedIn)).toBeNull();
    }
  });

  it("a page with no such day, and a draft nobody filled in, give nothing and leave the log alone", async () => {
    for (const page of ["# Terms\n\nEffective date: October 6, 2026\n", DRAFT, ""]) {
      served.page = page;
      expect(await resolveTermsNotice()).toBeNull();
    }
    expect(logged).not.toHaveBeenCalled();
  });

  it("a page that can't be read gives nothing and one fixed sentence in the log, with no path and none of the error's words", async () => {
    served.page = new Error("ENOENT: no such file, open '/var/task/content/legal/terms.md'");
    expect(await resolveTermsNotice()).toBeNull();
    expect(logged).toHaveBeenCalledTimes(1);
    expect(logged.mock.calls[0]).toHaveLength(1);
    expect(logged.mock.calls[0][0]).toMatch(/^launch: [^/]+$/);
    expect(String(logged.mock.calls[0][0])).not.toMatch(/ENOENT|open|\.md/);
  });

  it("with the picker on, a cookie with two real days stands in for the page and for the session", async () => {
    server({ nodeEnv: "development", picker: "1" });
    Object.assign(session, { userId: null, signedIn: false });
    served.page = "";
    jar.values = { [TERMS_NOTICE_COOKIE]: "2098-05-30_2098-06-15" };
    expect(await resolveTermsNotice()).toEqual({ until: "2098-06-15", noticeDay: "May 30, 2098", newTermsDay: "Jun 15, 2098" });
    jar.values = { [TERMS_NOTICE_COOKIE]: "2098-05-30" };
    expect(await resolveTermsNotice()).toBeNull();
    // Two real days that are over are the cookie's answer: the line has gone.
    session.userId = "user_made_up";
    served.page = FILLED;
    jar.values = { [TERMS_NOTICE_COOKIE]: "2026-01-01_2026-01-16" };
    expect(await resolveTermsNotice()).toBeNull();
  });

  it("a real build never opens that cookie, nor does a development server without the picker", async () => {
    session.userId = null;
    jar.values = { [TERMS_NOTICE_COOKIE]: "2098-05-30_2098-06-15" };
    for (const how of [{ picker: "1" }, { nodeEnv: "development" }]) {
      server(how);
      expect(await resolveTermsNotice()).toBeNull();
    }
    expect(jar.opened).toBe(0);
  });
});
