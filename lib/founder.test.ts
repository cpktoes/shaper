import { describe, expect, it } from "vitest";
import { FOUNDER_ROLE, isFounderClaims } from "./founder";

describe("isFounderClaims — the founder mark, premium's twin (D-26)", () => {
  it("the role is called founder", () => {
    expect(FOUNDER_ROLE).toBe("founder");
  });

  it("is the founder for a session whose public metadata says role founder", () => {
    expect(isFounderClaims({ metadata: { role: "founder" } })).toBe(true);
    expect(isFounderClaims({ sub: "user_1", metadata: { plan: "pro", role: "founder" } })).toBe(true);
  });

  it.each([
    ["no claims", undefined],
    ["null", null],
    ["an empty claims object", {}],
    ["null metadata", { metadata: null }],
    ["a pro plan alone", { metadata: { plan: "pro" } }],
    ["a capitalised role", { metadata: { role: "Founder" } }],
    ["the role in a list", { metadata: { role: ["founder"] } }],
    ["a role of true", { metadata: { role: true } }],
    ["the role outside the metadata", { role: "founder" }],
    ["a string", "founder"],
  ])("is not the founder for %s", (_name, claims) => {
    expect(isFounderClaims(claims)).toBe(false);
  });
});
