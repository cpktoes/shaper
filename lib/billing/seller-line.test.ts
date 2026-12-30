import { describe, expect, it } from "vitest";
import { CONTACT_ADDRESS } from "@/lib/contact/message";
import { SELLER_BY_EMAIL, SELLER_COPY } from "./seller-line";

/**
 * The words around the seller's name and address (Phase 30, D-19). Every name and address here is made up and says so:
 * the seller's own are the founder's, and are in no file of this repository.
 */

const MADE_UP_NAME = "Example Seller (a made-up name)";
const MADE_UP_ADDRESS = "1 Example Street, Example Town, CA 00000";

describe("who is selling", () => {
  it("is one sentence made of the name and the address it is handed, and of nothing else", () => {
    expect(SELLER_COPY.soldBy("Example Seller", MADE_UP_ADDRESS)).toBe("Sold by Example Seller, 1 Example Street, Example Town, CA 00000.");
    expect(SELLER_COPY.soldBy(MADE_UP_NAME, MADE_UP_ADDRESS)).toBe(`Sold by ${MADE_UP_NAME}, ${MADE_UP_ADDRESS}.`);
  });

  it("follows what it is handed: another name and another address give another sentence", () => {
    const first = SELLER_COPY.soldBy(MADE_UP_NAME, MADE_UP_ADDRESS);
    const moved = SELLER_COPY.soldBy(MADE_UP_NAME, "2 Example Mailbox Road #3, Example Town, CA 00000");
    expect(moved).not.toBe(first);
    expect(moved).toContain("2 Example Mailbox Road #3");
    expect(moved).not.toContain("1 Example Street");
    expect(SELLER_COPY.soldBy("Another Example Seller", MADE_UP_ADDRESS)).toContain("Another Example Seller");
  });
});

describe("how to get it by email", () => {
  it("names the address it is handed, in one short sentence", () => {
    expect(SELLER_COPY.byEmail("someone@example.com")).toBe("Email someone@example.com for a copy of this and our refund policy.");
  });

  it("is drawn with the support address the rest of the app uses, typed once elsewhere", () => {
    expect(SELLER_BY_EMAIL).toBe(SELLER_COPY.byEmail(CONTACT_ADDRESS));
    expect(SELLER_BY_EMAIL).toBe("Email support@shaperassistant.com for a copy of this and our refund policy.");
  });
});

describe("a development copy with no settings", () => {
  it("draws one plain line that says so", () => {
    expect(SELLER_COPY.notSet).toBe("The seller's name and address are not set on this copy of the site.");
  });
});

describe("the words themselves", () => {
  const all = [SELLER_COPY.soldBy(MADE_UP_NAME, MADE_UP_ADDRESS), SELLER_BY_EMAIL, SELLER_COPY.notSet];

  it("are plain English with no long dash", () => {
    for (const line of all) expect(line).not.toMatch(/[\u2013\u2014]/);
  });

  it("can't be changed by the code that draws them", () => {
    expect(Object.isFrozen(SELLER_COPY)).toBe(true);
  });
});
