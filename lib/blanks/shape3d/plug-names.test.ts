import { describe, expect, it } from "vitest";
import { PLUG_NAME_RULE } from "./gate";
import { NATURAL_REMAINDERS, PLUG_NAMES, normaliseRemainder, plugNameFor } from "./plug-names";

describe("the plug-name allow-list (Phase 22, D-09, D-17)", () => {
  it("holds every name to plain ASCII, at most 20 characters", () => {
    expect(Object.values(PLUG_NAMES).length).toBeGreaterThan(20);
    for (const name of Object.values(PLUG_NAMES)) {
      expect(PLUG_NAME_RULE.test(name), name).toBe(true);
      expect(name.length, name).toBeLessThanOrEqual(20);
      expect(/^[\x20-\x7e]+$/.test(name), name).toBe(true);
    }
  });

  it("keys every name by an already normalised remainder", () => {
    for (const key of Object.keys(PLUG_NAMES)) expect(normaliseRemainder(key), key).toBe(key);
    for (const key of NATURAL_REMAINDERS) expect(normaliseRemainder(key), key).toBe(key);
  });

  it("reads every Natural spelling as the Natural rocker", () => {
    for (const rest of ["", "NAT", "Nat", "NAT Plug", "NAT PLUG", "Plug NAT", "NAT_Plug", "NAT plug", "Plug", "Natural"]) {
      expect(plugNameFor(rest), JSON.stringify(rest)).toBeNull();
    }
  });

  it("brings both spellings of a plug to one name", () => {
    expect(plugNameFor("M06")).toBe("MO6");
    expect(plugNameFor("MO6")).toBe("MO6");
    expect(plugNameFor("M06_Plug")).toBe("MO6");
    expect(plugNameFor("M06 plug-1")).toBe("MO6");
    expect(plugNameFor("M07")).toBe("MO7");
    expect(plugNameFor("MO7_1")).toBe("MO7");
    expect(plugNameFor("H09")).toBe("HG9");
    expect(plugNameFor("Plug HG9")).toBe("HG9");
  });

  it("spells the long names the way 22-UI-SPEC lists them", () => {
    expect(plugNameFor("Reverse Rocker")).toBe("Reverse Rocker");
    expect(plugNameFor("Plug Planner Rocker")).toBe("Planner Rocker");
    expect(plugNameFor("PLUG PLANNER")).toBe("Planner Rocker");
    expect(plugNameFor("Plug_Noserider 2021")).toBe("Noserider 2021");
    expect(plugNameFor("Plug NOSERIDER 2021")).toBe("Noserider 2021");
    expect(plugNameFor("Plug_Retro 2021")).toBe("Retro 2021");
    expect(plugNameFor("Plug R-64 Rocker")).toBe("R-64 Rocker");
    expect(plugNameFor("R-FISH")).toBe("R-Fish");
    expect(plugNameFor("LOST Driver ")).toBe("Lost Driver");
  });

  it("throws on a remainder the table does not know, so no name is ever invented", () => {
    expect(() => plugNameFor("Somebody Special")).toThrow(/unknown plug name remainder "Somebody Special" — add it to PLUG_NAMES/);
  });
});
