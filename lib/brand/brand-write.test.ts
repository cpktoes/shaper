import { describe, expect, it } from "vitest";
import { brandWriteAllowed } from "./brand-write";

const PRO = { metadata: { plan: "pro" } };
const FREE = { metadata: {} };

describe("brandWriteAllowed — the brand actions' gate: signed in AND premium (D-05, T-19-21)", () => {
  it("refuses a signed-out caller whatever the claims say", () => {
    expect(brandWriteAllowed({ userId: null, sessionClaims: PRO })).toBe(false);
    expect(brandWriteAllowed({ userId: null, sessionClaims: null })).toBe(false);
    expect(brandWriteAllowed({ userId: null, sessionClaims: undefined })).toBe(false);
  });

  it("refuses a signed-in free or lapsed session", () => {
    expect(brandWriteAllowed({ userId: "user_123", sessionClaims: FREE })).toBe(false);
    expect(brandWriteAllowed({ userId: "user_123", sessionClaims: { metadata: { plan: "free" } } })).toBe(false);
    expect(brandWriteAllowed({ userId: "user_123", sessionClaims: { metadata: { plan: "PRO" } } })).toBe(false);
    expect(brandWriteAllowed({ userId: "user_123", sessionClaims: { plan: "pro" } })).toBe(false);
    expect(brandWriteAllowed({ userId: "user_123", sessionClaims: null })).toBe(false);
    expect(brandWriteAllowed({ userId: "user_123", sessionClaims: undefined })).toBe(false);
  });

  it("allows only a signed-in session whose claims say pro", () => {
    expect(brandWriteAllowed({ userId: "user_123", sessionClaims: PRO })).toBe(true);
  });
});
