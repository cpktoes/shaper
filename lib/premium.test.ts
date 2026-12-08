import { describe, expect, it } from "vitest";
import { isPremiumClaims, PREMIUM_PLAN } from "./premium";

describe("isPremiumClaims — the one premium reader (D-01, D-20)", () => {
  it("the plan is called pro", () => {
    expect(PREMIUM_PLAN).toBe("pro");
  });

  it("is premium for a session whose public metadata says plan pro", () => {
    expect(isPremiumClaims({ metadata: { plan: "pro" } })).toBe(true);
    expect(isPremiumClaims({ sub: "user_1", metadata: { plan: "pro", other: 1 } })).toBe(true);
  });

  it.each([
    ["no claims", undefined],
    ["null", null],
    ["an empty claims object", {}],
    ["null metadata", { metadata: null }],
    ["a capitalised plan", { metadata: { plan: "Pro" } }],
    ["the plan in a list", { metadata: { plan: ["pro"] } }],
    ["a plan of true", { metadata: { plan: true } }],
    ["the plan outside the metadata", { plan: "pro" }],
    ["a string", "pro"],
  ])("is free for %s", (_name, claims) => {
    expect(isPremiumClaims(claims)).toBe(false);
  });
});
