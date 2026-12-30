import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fillLegalDays, newTermsDayOf } from "@/lib/legal/fill-days";
import { shortDayText } from "./calendar-day";

/**
 * The day the new terms reach an account that already exists, as the note on the site says it (Phase 31, plan 31-07;
 * T-31-62): read from the terms page's own dated line and from nowhere else, so the window can never name a day the page
 * does not carry. Made-up days throughout.
 */

const CONTENT = fileURLToPath(new URL("../../content/legal/", import.meta.url));
const page = (name: string) => readFileSync(join(CONTENT, name), "utf8");

const served = vi.hoisted(() => ({ read: (async () => "") as (slug: string) => Promise<string>, asked: [] as string[] }));
vi.mock("@/lib/legal/read-document", () => ({
  readLegalDocument: (slug: string) => {
    served.asked.push(slug);
    return served.read(slug);
  },
}));
vi.mock("@/lib/entitlements-server", () => ({ resolveEntitlements: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

const { resolveNewTermsDay } = await import("@/lib/launch-day-server");

describe("the day the new terms apply, for the note on the site", () => {
  const said = vi.spyOn(console, "error").mockImplementation(() => {});
  beforeEach(() => {
    served.asked = [];
    said.mockClear();
  });
  afterEach(() => {
    served.read = async () => "";
  });

  it("is the terms page's own day, written as the screens write one", async () => {
    served.read = async () => fillLegalDays(page("drafts/terms.md"), { noticeDay: "2027-01-05", newTermsDay: "2027-01-20" });
    expect(await resolveNewTermsDay()).toBe("Jan 20, 2027");
    // The terms and no other page.
    expect(new Set(served.asked)).toEqual(new Set(["terms"]));
    expect(said).not.toHaveBeenCalled();
  });

  it("follows the live terms page as it stands today, in either state", async () => {
    const live = page("terms.md");
    served.read = async () => live;
    const day = newTermsDayOf(live);
    expect(await resolveNewTermsDay()).toBe(day === null ? null : shortDayText(day));
  });

  it.each([
    ["a page with no such day", "# Terms\n\nEffective date: October 6, 2026\n"],
    ["a draft nobody has filled in", page("drafts/terms.md")],
    ["a day that is not real", "Effective date: January 5, 2027. These Terms apply to you from January 32, 2027, or sooner.\n"],
    ["an empty page", ""],
  ])("%s: nothing, and nothing in the log", async (_name, text) => {
    served.read = async () => text;
    expect(await resolveNewTermsDay()).toBeNull();
    expect(said).not.toHaveBeenCalled();
  });

  it("a page that can't be read: nothing, and one fixed sentence in the log with no path and none of the error's words", async () => {
    served.read = async () => {
      throw new Error("ENOENT: no such file, open '/var/task/content/legal/terms.md'");
    };
    expect(await resolveNewTermsDay()).toBeNull();
    expect(said).toHaveBeenCalledTimes(1);
    expect(said.mock.calls[0]).toHaveLength(1);
    expect(said.mock.calls[0][0]).toMatch(/^launch: [^/]+$/);
    expect(String(said.mock.calls[0][0])).not.toMatch(/ENOENT|open|\.md/);
  });
});
