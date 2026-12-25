import { describe, expect, it } from "vitest";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { SHOP_COPY, saveBoxLead } from "./shop-copy";

/**
 * The save box's line about the Community Board Shop, picked by one rule (Phase 27, D-14, D-16). The browser suite has no
 * signed-in shaper and can never open the save box, so the rule is pure and every answer is held here word for word.
 */

const TODAY = "Saved boards join the Community Board Shop. Private boards are a premium feature. ";
const PLAIN = "Saved boards join the Community Board Shop. ";
const FROM_RACK = "Saved boards join the Community Board Shop. You can make one private from your rack. ";
const comesWith = (name: string) => `Saved boards join the Community Board Shop. Private boards come with ${name}. `;

describe("saveBoxLead: what the save box says about private boards", () => {
  it("before charging starts it is today's line, whatever else is true", () => {
    for (const unreadable of [false, true]) {
      for (const locked of [false, true]) {
        for (const tierName of ["PLAN", ""]) {
          expect(saveBoxLead({ live: false, unreadable, locked, tierName })).toBe(TODAY);
        }
      }
    }
    expect(SHOP_COPY.saveBox.lead).toBe(TODAY);
  });

  it("a record that could not be read: only that saved boards join the Shop, with no plan named", () => {
    for (const locked of [false, true]) {
      const lead = saveBoxLead({ live: true, unreadable: true, locked, tierName: "PLAN" });
      expect(lead).toBe(PLAIN);
      expect(lead).not.toMatch(/PLAN|premium|private/i);
    }
  });

  it("private boards locked: names the plan it was given", () => {
    expect(saveBoxLead({ live: true, unreadable: false, locked: true, tierName: "PLAN" })).toBe(comesWith("PLAN"));
  });

  it("private boards open: says a board can be made private from the rack", () => {
    expect(saveBoxLead({ live: true, unreadable: false, locked: false, tierName: "PLAN" })).toBe(FROM_RACK);
  });

  it("each new line ends with a space for the link that follows, holds no em dash and types no plan's name", () => {
    for (const lead of [SHOP_COPY.saveBox.leadComesWith(""), SHOP_COPY.saveBox.leadFromRack, SHOP_COPY.saveBox.leadPlain]) {
      expect(lead.endsWith(" "), lead).toBe(true);
      expect(lead, lead).not.toContain("\u2014");
      for (const name of Object.values(TIER_NAMES)) expect(lead, lead).not.toMatch(new RegExp(`\\b${name}\\b`, "i"));
    }
  });
});
