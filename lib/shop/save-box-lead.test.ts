import { describe, expect, it } from "vitest";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { SHOP_COPY, saveBoxLead } from "./shop-copy";

/**
 * The save box's line about the Community Board Shop, picked by one rule (Phase 27, D-14, D-16, D-31, D-32). The rule is
 * pure and every answer is held here word for word; `e2e/save-box-lines.spec.ts` reads them in the box itself.
 */

const TODAY = "Saved boards join the Community Board Shop. Private boards are a premium feature. ";
const PLAIN = "Saved boards join the Community Board Shop. ";
const FROM_RACK = "Saved boards join the Community Board Shop. You can make one private from your rack. ";
const comesWith = (name: string) => `Saved boards join the Community Board Shop. Private boards come with the ${name} plan. `;

/** A shaper whose plan has some private boards, with their count not in yet. */
const COUNTED = {
  live: true,
  unreadable: false,
  startsPrivate: false,
  locked: false,
  privateTierName: "PLAN",
  ownTierName: "MINE",
  allowance: 5 as number | null,
  used: null as number | null,
};
const lead = (over: Partial<typeof COUNTED> = {}) => saveBoxLead({ ...COUNTED, ...over });

describe("saveBoxLead: what the save box says about private boards", () => {
  it("before charging starts it is today's line, whatever else is true, and no line for a shaper whose boards start private", () => {
    for (const unreadable of [false, true]) {
      for (const locked of [false, true]) {
        for (const allowance of [null, 5]) {
          for (const used of [null, 2]) {
            expect(lead({ live: false, unreadable, locked, allowance, used })).toBe(TODAY);
            expect(lead({ live: false, unreadable, locked, allowance, used, startsPrivate: true })).toBeNull();
          }
        }
      }
    }
    expect(SHOP_COPY.saveBox.lead).toBe(TODAY);
  });

  it("a record that could not be read: only that saved boards join the Shop, with no plan named", () => {
    for (const locked of [false, true]) {
      const said = lead({ unreadable: true, locked });
      expect(said).toBe(PLAIN);
      expect(said).not.toMatch(/PLAN|MINE|premium|private/i);
    }
  });

  it("private boards locked: names the plan it was given", () => {
    expect(lead({ locked: true, allowance: null })).toBe(comesWith("PLAN"));
  });

  it("a counted allowance: how many may be private, and how many are (D-31)", () => {
    expect(lead({ used: 2 })).toBe(
      "Saved boards join the Community Board Shop. You can make 5 private from your rack, and you've used 2. ",
    );
    expect(lead({ used: 1, allowance: 3 })).toContain("You can make 3 private from your rack, and you've used 1. ");
  });

  it("none used reads none yet; all of them, or more, reads the number as it is", () => {
    expect(lead({ used: 0 })).toContain("You can make 5 private from your rack, and you've used none yet. ");
    expect(lead({ used: 5 })).toContain(", and you've used 5. ");
    expect(lead({ used: 7 })).toContain(", and you've used 7. ");
  });

  it("while the count is on its way, or never came, the line stops after the rack", () => {
    expect(lead({ used: null })).toBe("Saved boards join the Community Board Shop. You can make 5 private from your rack. ");
  });

  it("new boards start private: names the shaper's own plan, and says they can be made public (D-32)", () => {
    expect(lead({ startsPrivate: true, allowance: null })).toBe(
      "On the MINE plan, all boards are saved private, but you can choose to make them public. ",
    );
  });

  it("private boards open with no count of their own: a board can be made private from the rack", () => {
    expect(lead({ allowance: null })).toBe(FROM_RACK);
  });

  it("each new line ends with a space for the link that follows, holds no em dash and types no plan's name", () => {
    const { leadComesWith, leadFromRack, leadPlain, leadAllowance, leadStartsPrivate } = SHOP_COPY.saveBox;
    for (const words of [leadComesWith(""), leadFromRack, leadPlain, leadAllowance(5, null), leadAllowance(5, 0), leadAllowance(5, 2), leadStartsPrivate("")]) {
      expect(words.endsWith(" "), words).toBe(true);
      expect(words, words).not.toContain("\u2014");
      for (const name of Object.values(TIER_NAMES)) expect(words, words).not.toMatch(new RegExp(`\\b${name}\\b`, "i"));
    }
  });
});
