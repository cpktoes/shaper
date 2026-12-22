import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FOUNDER_ROLE } from "@/lib/founder";
import { accountFromClerk, handMarkOf, siteOwnerMarkOf } from "./hand-mark";

/**
 * The old Pro mark, read in one place (Phase 25, D-08 to D-10). Before the tiers, the founder made an account Pro by
 * setting a mark on it by hand in Clerk. These tests pin exactly which marks count, because the founder's move script
 * copies every account that carries one into the app's own account record, and a mark read wrongly here is a shaper
 * who loses Pro at go-live, or one who gains it.
 *
 * Account ids here are short and made up.
 */

const SOURCE = readFileSync(fileURLToPath(new URL("./hand-mark.ts", import.meta.url)), "utf8");

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

describe("handMarkOf: which accounts were marked Pro by hand", () => {
  it.each([
    ["the mark alone", { plan: "pro" }],
    ["the mark beside the site owner's role", { plan: "pro", role: "founder" }],
    ["the mark beside something unrelated", { plan: "pro", note: "friend of the shop" }],
  ])("%s is a Pro mark", (_name, publicMetadata) => {
    expect(handMarkOf(publicMetadata)).toBe("pro");
  });

  it.each([
    ["no metadata at all", {}],
    ["null", null],
    ["undefined", undefined],
    ["a text", "pro"],
    ["a number", 1],
    ["the mark in capitals", { plan: "PRO" }],
    ["the mark with a space", { plan: "pro " }],
    ["a free plan", { plan: "free" }],
    ["a number for the plan", { plan: 1 }],
    ["true for the plan", { plan: true }],
    ["the mark one level down", { metadata: { plan: "pro" } }],
    ["a list holding the word", ["pro"]],
    ["the site owner's role alone", { role: "founder" }],
  ])("%s is not a Pro mark", (_name, publicMetadata) => {
    expect(handMarkOf(publicMetadata)).toBeNull();
  });
});

describe("siteOwnerMarkOf: which account is the site owner's own", () => {
  it("is true only for the role the site already uses for its owner", () => {
    expect(FOUNDER_ROLE).toBe("founder");
    expect(siteOwnerMarkOf({ role: FOUNDER_ROLE })).toBe(true);
    expect(siteOwnerMarkOf({ role: "founder", plan: "pro" })).toBe(true);
  });

  it.each([
    ["no metadata at all", {}],
    ["null", null],
    ["undefined", undefined],
    ["a text", "founder"],
    ["the role in capitals", { role: "Founder" }],
    ["another role", { role: "admin" }],
    ["true for the role", { role: true }],
    ["the Pro mark alone", { plan: "pro" }],
    ["the role one level down", { metadata: { role: "founder" } }],
  ])("%s is not the site owner", (_name, publicMetadata) => {
    expect(siteOwnerMarkOf(publicMetadata)).toBe(false);
  });
});

describe("accountFromClerk: what the move keeps about an account", () => {
  it("a marked account keeps its id and its mark", () => {
    expect(accountFromClerk({ id: "user_a", publicMetadata: { plan: "pro" } })).toEqual({
      id: "user_a",
      handMark: "pro",
      siteOwner: false,
    });
  });

  it("the site owner's account is told apart, with or without the Pro mark", () => {
    expect(accountFromClerk({ id: "user_owner", publicMetadata: { plan: "pro", role: "founder" } })).toEqual({
      id: "user_owner",
      handMark: "pro",
      siteOwner: true,
    });
    expect(accountFromClerk({ id: "user_owner", publicMetadata: { role: "founder" } })).toEqual({
      id: "user_owner",
      handMark: null,
      siteOwner: true,
    });
  });

  it("an unmarked account carries neither", () => {
    expect(accountFromClerk({ id: "user_b", publicMetadata: {} })).toEqual({ id: "user_b", handMark: null, siteOwner: false });
    expect(accountFromClerk({ id: "user_c", publicMetadata: null })).toEqual({ id: "user_c", handMark: null, siteOwner: false });
  });

  it("nothing else about the account is kept: no name, no email, no metadata", () => {
    const whole = {
      id: "user_d",
      publicMetadata: { plan: "pro", note: "friend of the shop" },
      firstName: "Made",
      lastName: "Up",
      username: "made-up",
      emailAddresses: [{ emailAddress: "made-up at example" }],
    };
    expect(Object.keys(accountFromClerk(whole)).sort()).toEqual(["handMark", "id", "siteOwner"]);
  });
});

describe("the file that reads the old mark reaches nothing else", () => {
  it("its one import is the site owner's role name, and that alone", () => {
    const stripped = stripComments(SOURCE);
    const imports = [...stripped.matchAll(/(?:^|\n)\s*import\s+([^;]*?)\s+from\s+["']([^"']+)["']/g)];
    expect(imports.map((found) => found[2])).toEqual(["@/lib/founder"]);
    expect(imports[0][1].replace(/\s+/g, " ")).toBe("{ FOUNDER_ROLE }");
    expect(stripped).not.toMatch(/\bimport\s*\(/);
    expect(stripped).not.toMatch(/\brequire\s*\(/);
  });

  it("it never names the reader of a session's claims, a database or Clerk's own package", () => {
    const stripped = stripComments(SOURCE);
    expect(stripped).not.toMatch(/isFounderClaims|sessionClaims|drizzle|@clerk|db\/client|db\/schema/);
  });
});
