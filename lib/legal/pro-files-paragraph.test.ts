import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { capRecordStatements } from "@/lib/pro-files/cap-store";
import { PRO_FILE_CAP_PER_HOUR, PRO_FILE_KINDS } from "@/lib/pro-files/protocol";
import { liveLegalState } from "./__fixtures__/legal-state";
import { LEGAL_DOCUMENTS } from "./documents";

/**
 * What the Privacy page says about the files the server makes (Phase 26, code review IN-05). It is a DRAFT for the
 * founder's own words: when he rewords it, this test's strings are the one other place to change.
 *
 * What it pins is where the paragraph stands (in What we collect, between Usage information and Payment information),
 * and that it says each thing the code really does:
 *
 * - the board on screen is sent to the server, and neither the board nor the file is kept (`lib/pro-files/serve.ts`
 *   writes one thing only, the count below);
 * - a record of which kind of file and when is kept for the account, cleared when it is more than a day old the next
 *   time a file is made for that account (`lib/pro-files/cap-store.ts`: the clearing rides on the next made file, it
 *   is not a daily sweep, so the page does not promise "gone after a day"), and deleted with the account;
 * - signed out, the count is by internet address, in the server's memory only, and stops counting after an hour
 *   (`lib/pro-files/visitor-cap.ts`: the address leaves memory the next time that server copy counts a file, or when
 *   the copy shuts down, so the page says "stops counting", not "is deleted");
 * - requests that end with no file are counted the same way (`lib/pro-files/failed-builds.ts`).
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const LEAD = "**Files we make for you.**";

const page = readFileSync(join(REPO_ROOT, LEGAL_DOCUMENTS.privacy.file), "utf8");
const lines = page.split(/\r?\n/);
const opening = (lead: string) => lines.filter((line) => line.startsWith(lead));
const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");

describe("the Privacy page's Files we make for you paragraph (Phase 26, IN-05)", () => {
  it("exactly one paragraph opens with Files we make for you, on one line", () => {
    expect(opening(LEAD)).toHaveLength(1);
  });

  it("stands in What we collect, between Usage information and Payment information, a blank line either side", () => {
    const at = lines.findIndex((line) => line.startsWith(LEAD));
    expect(lines[at - 1]).toBe("");
    expect(lines[at - 2].startsWith("**Usage information.**")).toBe(true);
    expect(lines[at + 1]).toBe("");
    expect(lines[at + 2].startsWith("**Payment information.**")).toBe(true);
    expect(at).toBeGreaterThan(lines.indexOf("## 2. What we collect"));
    expect(at).toBeLessThan(lines.indexOf("## 3. Why we use it"));
  });

  it("names the four files, and says the board is sent to the server and neither it nor the file is kept", () => {
    const [paragraph] = opening(LEAD);
    for (const file of ["STEP file", "3D .dxf", ".brd board file", "One Long Sheet"]) expect(paragraph).toContain(file);
    expect(PRO_FILE_KINDS).toHaveLength(4);
    expect(paragraph).toContain("the board on your screen, unsaved changes included, is sent to our server");
    expect(paragraph).toContain("we don't keep the board or the file");
  });

  it("says what is kept for an account, and when it goes, as the count's own statements do it", () => {
    const [paragraph] = opening(LEAD);
    expect(paragraph).toContain(`${PRO_FILE_CAP_PER_HOUR} files an hour`);
    expect(paragraph).toContain("which kind of file it was and when, and nothing about the board");
    expect(paragraph).toContain("Records more than a day old are cleared the next time we make a file for you");
    expect(paragraph).toContain("all of them are deleted when you close your account");
    // The code the sentence describes: the row holds the account, the kind and the time; the clearing is this
    // account's rows older than a day, in the same batch as the new row; and the rows go with the account.
    const schema = read("lib/db/schema.ts");
    const table = schema.slice(schema.indexOf('"pro_file_events"'), schema.indexOf("export type ProFileEventRow"));
    expect([...table.matchAll(/^\s{4}(\w+):/gm)].map((m) => m[1])).toEqual(["id", "clerkUserId", "kind", "madeAt"]);
    expect(capRecordStatements.toString()).toContain("interval '1 day'");
    expect(read("lib/db/account-deletion.ts")).toMatch(/delete\(proFileEvents\)/);
  });

  it("says a signed-out visitor is counted by internet address, in memory only, for an hour", () => {
    const [paragraph] = opening(LEAD);
    expect(paragraph).toContain("If you aren't signed in, we count by your internet address instead");
    expect(paragraph).toContain("held only in our server's short-term memory, never saved, and it stops counting after an hour");
    // The code: one hour, a map in memory, and no database or log anywhere in the two files that hold an address.
    for (const file of ["lib/pro-files/visitor-cap.ts", "lib/pro-files/failed-builds.ts"]) {
      const source = read(file);
      expect(source, file).toMatch(/const WINDOW_MS = 60 \* 60 \* 1000;/);
      expect(source, file).toMatch(/new Map\(\)/);
      expect(source, file).not.toMatch(/console\.|from "@\/lib\/db|writeFile|fetch\(/);
    }
  });

  it("says requests that end with no file are counted the same way", () => {
    const [paragraph] = opening(LEAD);
    expect(paragraph).toContain("Requests that end with no file made are counted the same short-lived way, by your account or your internet address.");
  });

  // Phase 31's new page names the payment provider and adds the plan to the database's row, on purpose. Its table is held in
  // `drafts.test.ts`, so this case runs only while today's page is live, and can be deleted after that.
  it.runIf(liveLegalState() === "frozen")("the table of services says the database holds the record, and still has its six rows", () => {
    const rows = lines.filter((line) => /^\| (Clerk|Neon|Vercel|\[PAYMENT PROVIDER\]|Zoho|Resend) \|/.test(line));
    expect(rows).toHaveLength(6);
    expect(rows.find((row) => row.startsWith("| Neon |"))).toBe(
      "| Neon | Database | Your designs, your brand, account ID, the record of files made for you |",
    );
  });
});
