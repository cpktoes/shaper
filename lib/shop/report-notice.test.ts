import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { formatSignUpTime } from "@/lib/contact/sign-up-notice";
import { CONTACT_RECIPIENT, CONTACT_SENDER } from "@/lib/contact/message";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { SHOP_REPORT_COPY, SHOP_REPORT_LINK, SHOP_REPORT_LOGO_LINE, buildReportNotice } from "./report-notice";

/**
 * Phase 21, 21-03 (D-17, D-28; T-21-10): the Report email names the board and never the shaper who sent it. The time is
 * read through the sign-up note's own formatter (whose Pacific strings its own test pins), never re-derived here.
 */

const BOARD_ID = "3f9a1c2e-5b7d-4e8f-9a0b-1c2d3e4f5a6b";
const NOW = new Date(Date.UTC(2026, 11, 11, 20, 30));

function notice(overrides: Partial<Parameters<typeof buildReportNotice>[0]> = {}) {
  return buildReportNotice({
    boardId: BOARD_ID,
    boardName: `Shortboard 6'0"`,
    displayName: "Salt Line",
    link: SHOP_REPORT_LINK,
    now: NOW,
    showedLogo: false,
    ...overrides,
  });
}

describe("the Shop's report email", () => {
  it("goes from and to support@, with the board's name in the subject", () => {
    const body = notice();
    expect(body.from).toBe(CONTACT_SENDER);
    expect(body.to).toEqual([CONTACT_RECIPIENT]);
    expect(body.subject).toBe(`Shop report: Shortboard 6'0"`);
  });

  it("says which board, who shaped it, where the Shop is and when — six lines", () => {
    const lines = notice().text.split("\n");
    expect(lines.slice(0, 7)).toEqual([
      SHOP_REPORT_COPY.intro,
      "",
      `Board: Shortboard 6'0"`,
      `Board id: ${BOARD_ID}`,
      "Shaped by: Salt Line",
      "Link: https://www.shaperassistant.com/shop",
      `Reported: ${formatSignUpTime(NOW.getTime())}`,
    ]);
    expect(SHOP_REPORT_LINK).toBe("https://www.shaperassistant.com/shop");
    expect(lines.at(-1)).toBe(SHOP_REPORT_COPY.signOff);
  });

  it("a board with no display name says so", () => {
    expect(notice({ displayName: null }).text).toContain("Shaped by: (no display name)");
    expect(notice({ displayName: "   " }).text).toContain("Shaped by: (no display name)");
  });

  it("a name with a line break is flattened to one line, in the subject and the text", () => {
    const body = notice({ boardName: "Fish\nBcc: someone@example.com" });
    expect(body.subject).not.toMatch(/[\r\n]/);
    expect(body.text).toContain("Board: Fish Bcc: someone@example.com");
    expect(body.text.split("\n").filter((line) => line.startsWith("Bcc"))).toEqual([]);
  });

  it("never names the reporter: no user id, no reply-to, no address but support@'s", () => {
    const body = notice();
    expect(Object.keys(body).sort()).toEqual(["from", "subject", "text", "to"]);
    expect("reply_to" in body).toBe(false);
    expect(`${body.subject}\n${body.text}`).not.toMatch(/user_/);
    const addresses = `${body.subject}\n${body.text}`.match(/\S+@\S+/g) ?? [];
    expect(addresses).toEqual([]);
    expect(JSON.stringify(body).match(/[^\s"<]+@[^\s">]+/g)).toEqual(["support@shaperassistant.com", "support@shaperassistant.com"]);
  });

  it("a board that showed its maker's logo says so, right after Shaped by; one that didn't has no such line (21-10, D-34)", () => {
    expect(SHOP_REPORT_LOGO_LINE).toBe("This board showed its maker's logo.");
    const lines = notice({ showedLogo: true }).text.split("\n");
    const at = lines.indexOf("Shaped by: Salt Line");
    expect(lines[at + 1]).toBe(SHOP_REPORT_LOGO_LINE);
    expect(lines[at + 2]).toBe("Link: https://www.shaperassistant.com/shop");
    const without = notice({ showedLogo: false }).text;
    expect(without).not.toContain(SHOP_REPORT_LOGO_LINE);
    // The other lines are exactly as before: the logo line is the only difference.
    expect(lines.filter((line) => line !== SHOP_REPORT_LOGO_LINE)).toEqual(without.split("\n"));
  });

  it("either way, never a reporter, a picture or a reply-to", () => {
    for (const showedLogo of [true, false]) {
      const body = notice({ showedLogo });
      const all = `${body.subject}\n${body.text}`;
      expect(all).not.toMatch(/user_/);
      expect(all).not.toContain("data:image");
      expect(all).not.toContain(brandFixtureLogo("wide").src.slice(22, 86));
      expect(all.match(/\S+@\S+/g) ?? []).toEqual([]);
      expect("reply_to" in body).toBe(false);
    }
  });

  it("takes no reporter at all", () => {
    const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
    const source = readFileSync(join(REPO_ROOT, "lib/shop/report-notice.ts"), "utf8");
    expect(source).not.toMatch(/reply_to/);
    // The code, without its comments: no reporter's id or address is ever a field or a parameter.
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/userId|clerkUserId|reporter|email\s*:/i);
  });
});
