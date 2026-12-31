import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fillLegalDays, newPolicyDayOf } from "@/lib/legal/fill-days";
import { shortDayText } from "./calendar-day";

/**
 * The day a new privacy policy takes effect, as the note on the site says it: read from the privacy page's own dated line
 * and from nowhere else, and only when that line says an older policy applies until then. Made-up days throughout.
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

const { resolveNewPrivacyDay } = await import("@/lib/launch-day-server");

describe("the day the new privacy policy takes effect, for the note on the site", () => {
  const said = vi.spyOn(console, "error").mockImplementation(() => {});
  beforeEach(() => {
    served.asked = [];
    said.mockClear();
  });
  afterEach(() => {
    served.read = async () => "";
  });

  it("is the privacy page's own day, the day after it went up, written as the screens write one", async () => {
    served.read = async () => fillLegalDays(page("drafts/privacy.md"), { noticeDay: "2027-01-05" });
    expect(await resolveNewPrivacyDay()).toBe("Jan 6, 2027");
    // The privacy page and no other.
    expect(new Set(served.asked)).toEqual(new Set(["privacy"]));
    expect(said).not.toHaveBeenCalled();
  });

  it("follows the live privacy page as it stands today, in either state", async () => {
    const live = page("privacy.md");
    served.read = async () => live;
    const day = newPolicyDayOf(live);
    expect(await resolveNewPrivacyDay()).toBe(day === null ? null : shortDayText(day));
  });

  it.each([
    ["a page with a day and no older policy", "# Privacy Policy\n\nEffective date: December 24, 2026\n"],
    ["a draft nobody has filled in", page("drafts/privacy.md")],
    ["a day that is not real", "Effective date: January 32, 2027. Until then, our policy dated December 24, 2026 applies.\n"],
    ["an empty page", ""],
  ])("%s: nothing, and nothing in the log", async (_name, text) => {
    served.read = async () => text;
    expect(await resolveNewPrivacyDay()).toBeNull();
    expect(said).not.toHaveBeenCalled();
  });

  it("a page that can't be read: nothing, and one fixed sentence in the log with no path and none of the error's words", async () => {
    served.read = async () => {
      throw new Error("ENOENT: no such file, open '/var/task/content/legal/privacy.md'");
    };
    expect(await resolveNewPrivacyDay()).toBeNull();
    expect(said).toHaveBeenCalledTimes(1);
    expect(said.mock.calls[0]).toHaveLength(1);
    expect(said.mock.calls[0][0]).toMatch(/^launch: [^/]+$/);
    expect(String(said.mock.calls[0][0])).not.toMatch(/ENOENT|open|\.md/);
  });
});
