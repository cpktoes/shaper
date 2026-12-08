import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND_FIXTURE_LOGOS } from "./__fixtures__/brand-fixture-logos";
import {
  BRAND_STAND_IN_CHOICES,
  BRAND_STAND_IN_COOKIE,
  BRAND_STAND_IN_ENV,
  BRAND_STAND_IN_SAVE_COOKIE,
  brandStandInChoice,
  brandStandInEnabled,
  brandStandInSaveFails,
  brandStandInSaveMode,
  KONTOES_LINES,
  SALT_LINE_LINES,
} from "./brand-stand-in";

const NAMES = [
  "wide",
  "wide-left",
  "square",
  "square-long",
  "too-long",
  "tall",
  "very-wide",
  "lines-only",
  "wide-white-wall",
  "wall-only",
  "unreadable",
];

describe("brandStandInEnabled — the test switch is dead in a production build", () => {
  it("is on only outside production with the flag exactly 1", () => {
    expect(brandStandInEnabled({ nodeEnv: "development", flag: "1" })).toBe(true);
    expect(brandStandInEnabled({ nodeEnv: "test", flag: "1" })).toBe(true);
  });

  it("is off in production whatever the flag", () => {
    expect(brandStandInEnabled({ nodeEnv: "production", flag: "1" })).toBe(false);
  });

  it("is off for any flag but exactly 1", () => {
    expect(brandStandInEnabled({ nodeEnv: "development", flag: "true" })).toBe(false);
    expect(brandStandInEnabled({ nodeEnv: "development", flag: " 1" })).toBe(false);
    expect(brandStandInEnabled({ nodeEnv: "development", flag: undefined })).toBe(false);
  });

  it("names its switch and its cookie", () => {
    // The switch is turned on in the browser suite's dev-server settings alone (never an env file or Vercel).
    expect(readFileSync(join(process.cwd(), "playwright.config.ts"), "utf8")).toContain(`${BRAND_STAND_IN_ENV}: "1"`);
    expect(BRAND_STAND_IN_COOKIE).toBe("shaper-brand-stand-in");
  });
});

describe("brandStandInChoice", () => {
  it("knows exactly the eleven choices, in order", () => {
    expect(Object.keys(BRAND_STAND_IN_CHOICES)).toEqual(NAMES);
    for (const name of NAMES) expect(brandStandInChoice(name)).toBe(name);
  });

  it("is a free visitor for no cookie or an unknown one", () => {
    expect(brandStandInChoice(undefined)).toBeNull();
    expect(brandStandInChoice("")).toBeNull();
    expect(brandStandInChoice("WIDE")).toBeNull();
    expect(brandStandInChoice("toString")).toBeNull();
    expect(brandStandInChoice("__proto__")).toBeNull();
  });

  it("names a fixture logo that exists for every choice with a logo, and for every wall logo (D-26)", () => {
    for (const choice of Object.values(BRAND_STAND_IN_CHOICES)) {
      if (choice === "unreadable") continue;
      if (choice.logo !== null) expect(BRAND_FIXTURE_LOGOS[choice.logo]).toBeDefined();
      if (choice.wallLogo !== null) expect(BRAND_FIXTURE_LOGOS[choice.wallLogo]).toBeDefined();
    }
  });

  it("has a white wall logo beside the wide paper logo, and a white wall logo alone (D-26)", () => {
    expect(BRAND_STAND_IN_CHOICES["wide-white-wall"]).toEqual({
      logo: "wide",
      wallLogo: "wallWhite",
      layout: null,
      lines: SALT_LINE_LINES,
    });
    expect(BRAND_STAND_IN_CHOICES["wall-only"]).toEqual({
      logo: null,
      wallLogo: "wallWhite",
      layout: null,
      lines: SALT_LINE_LINES,
    });
    expect(BRAND_STAND_IN_CHOICES.wide.wallLogo).toBeNull();
  });

  it("carries the measured example sets, and a name too long for the box", () => {
    expect(BRAND_STAND_IN_CHOICES.wide.lines).toEqual(SALT_LINE_LINES);
    expect(BRAND_STAND_IN_CHOICES["square-long"].lines).toEqual(KONTOES_LINES);
    expect(BRAND_STAND_IN_CHOICES["too-long"].lines.name).toHaveLength(59);
    expect(BRAND_STAND_IN_CHOICES["lines-only"].logo).toBeNull();
  });
});

describe("brandStandInSaveFails — the stand-in's save switch", () => {
  it("names its own cookie", () => {
    expect(BRAND_STAND_IN_SAVE_COOKIE).toBe("shaper-brand-stand-in-save");
    expect(BRAND_STAND_IN_SAVE_COOKIE).not.toBe(BRAND_STAND_IN_COOKIE);
  });

  it("fails a save for exactly fail, and for nothing else", () => {
    expect(brandStandInSaveFails("fail")).toBe(true);
    for (const raw of [undefined, "", "slow", "FAIL", " fail", "fail ", "wide"]) {
      expect(brandStandInSaveFails(raw), String(raw)).toBe(false);
    }
  });

  it("brandStandInSaveMode: fail throws, refuse is a declined save, anything else lands quietly", () => {
    expect(brandStandInSaveMode("fail")).toBe("fail");
    expect(brandStandInSaveMode("refuse")).toBe("refuse");
    for (const raw of [undefined, "", "slow", "FAIL", " refuse", "refuse ", "wide"]) {
      expect(brandStandInSaveMode(raw), String(raw)).toBe("land");
    }
  });
});
