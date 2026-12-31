import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FREE_MONTHS, HALF_PRICE_DAYS } from "@/lib/entitlements/founding";
import { FEATURES, LIMITS, TIER_NAMES, type FeatureId } from "@/lib/entitlements/tier-table";
import { SLOTS, forbiddenPhrasesIn, planNameRuleBreaks, wordsOf } from "./__fixtures__/words-page";
import { EARLY_USER_SENTENCE, LAUNCH_COPY } from "./launch-copy";
import { NO_LAUNCH_NOTICE, type LaunchNotice } from "./launch-day";

/**
 * Every line of the words page's parts 4 and 5, as the code writes it (Phase 31, plan 31-03). The days are written as
 * the page's own slots, so a line is compared with the page's entry of the same key, letter for letter: a line the
 * founder changes on the page fails here until the code follows.
 */

const DATED: LaunchNotice = {
  kind: "dated",
  day: "2027-01-12",
  dates: { launchDay: SLOTS.launchDay, lastFreeDay: SLOTS.lastFreeDay, halfPriceDay: SLOTS.halfPriceDay },
};
const SOON: LaunchNotice = { kind: "soon", day: "2027-01-12" };
const { pricing, strip, window: panel } = LAUNCH_COPY;

/** The lines that have two forms, by their key on the page. */
const TWO_FORMS: Record<string, (notice: LaunchNotice) => string | null> = {
  PR1: pricing.starts,
  PR2: (notice) => pricing.offer(notice, TIER_NAMES),
  PR3: pricing.cardStarts,
  S1: strip.shaper,
  S4: panel.title,
  S5: (notice) => panel.freeMonth(notice, TIER_NAMES),
  S6: (notice) => panel.needsHigh(notice, TIER_NAMES),
  S7: (notice) => panel.needsLow(notice, TIER_NAMES),
  S8: panel.halfPrice,
  S12: strip.visitor,
};

/** The lines that read the same in both. */
const ONE_FORM: Record<string, string> = {
  S2: strip.button,
  S3: strip.close,
  S10: panel.email,
  S11: [panel.links.pricing, panel.links.terms, panel.links.privacy, panel.close].join("\n"),
  S13: strip.visitorLink,
};

describe("every line is the words page's own", () => {
  it.each(Object.entries(TWO_FORMS))("%s, with the launch day ahead", (key, line) => {
    expect(line(DATED)).toBe(wordsOf(key));
  });

  it.each(Object.entries(TWO_FORMS))("%s-LATE, once it has passed", (key, line) => {
    expect(line(SOON)).toBe(wordsOf(`${key}-LATE`));
  });

  it.each(Object.entries(ONE_FORM))("%s", (key, line) => {
    expect(line).toBe(wordsOf(key));
  });

  it("S9 with the new terms' day, and no such line without one", () => {
    expect(panel.newTerms(SLOTS.newTermsDay)).toBe(wordsOf("S9"));
    expect(panel.newTerms(null)).toBeNull();
  });

  it("S9A with the new privacy policy's day, and no such line without one", () => {
    expect(panel.newPrivacy(SLOTS.newPrivacyDay)).toBe(wordsOf("S9A"));
    expect(panel.newPrivacy(null)).toBeNull();
  });

  it("with no notice, no dated line says anything", () => {
    for (const [key, line] of Object.entries(TWO_FORMS)) expect(line(NO_LAUNCH_NOTICE), key).toBeNull();
  });

  it("names every plan with the word plan after it, and never the old rule for a plan bought in the free month", () => {
    const all = [
      EARLY_USER_SENTENCE,
      ...Object.values(ONE_FORM),
      ...Object.values(TWO_FORMS).flatMap((line) => [line(DATED), line(SOON)]),
      panel.newTerms(SLOTS.newTermsDay),
      panel.newPrivacy(SLOTS.newPrivacyDay),
    ];
    for (const line of all) {
      expect(line).not.toBeNull();
      expect(planNameRuleBreaks(line!), line!).toEqual([]);
      expect(forbiddenPhrasesIn(line!), line!).toEqual([]);
    }
  });
});

describe("who is an early user is said in one sentence (D-13)", () => {
  it("both forms of the offer open with it", () => {
    for (const notice of [DATED, SOON]) expect(pricing.offer(notice, TIER_NAMES)!.startsWith(`${EARLY_USER_SENTENCE} `)).toBe(true);
  });
});

describe("the numbers in the lines are the app's own", () => {
  it("the undated lines' days are the half-price days, and a month is one month", () => {
    expect(pricing.offer(SOON, TIER_NAMES)).toContain(`the first ${HALF_PRICE_DAYS} days`);
    expect(panel.halfPrice(SOON)).toContain(`the first ${HALF_PRICE_DAYS} days`);
    // "for a month" and "your free month" are true only while this is 1. If it changes, the words page needs new lines.
    expect(FREE_MONTHS).toBe(1);
  });

  it("the boards a shaper can save before the lower paid plan is needed are the free plan's", () => {
    for (const notice of [DATED, SOON]) expect(panel.needsLow(notice, TIER_NAMES)).toContain(`more than ${LIMITS.free.savedBoards} boards`);
  });

  it("the file types no day, no number and no plan's name in a sentence", () => {
    const source = readFileSync(fileURLToPath(new URL("./launch-copy.ts", import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    // The one digit is in a file type's own name, 3D .dxf.
    expect(source.replaceAll("3D .dxf", "")).not.toMatch(/\d/);
    for (const name of Object.values(TIER_NAMES)) expect(source).not.toMatch(new RegExp(`\\b${name}\\b`));
  });
});

describe("what the window says needs a plan is what the tier table says", () => {
  /** What each line names, and the feature behind it. */
  const HIGH: Record<string, FeatureId[]> = {
    STEP: ["step-export"],
    "3D .dxf": ["dxf-export"],
    "One Long Sheet": ["long-sheet"],
    "your logo": ["branding", "shop-logo"],
  };
  const LOW: Record<string, FeatureId[]> = {
    "full-size printing": ["full-size-printing"],
    "photo tracing": ["photo-trace"],
    ".brd files": ["brd-export", "brd-open"],
    "private boards": ["private-boards"],
  };

  it.each([
    ["higher", HIGH, "high", panel.needsHigh] as const,
    ["lower", LOW, "low", panel.needsLow] as const,
  ])("everything named beside the %s paid plan is on it", (_name, named, tier, line) => {
    for (const notice of [DATED, SOON]) {
      const said = line(notice, TIER_NAMES)!;
      for (const [words, features] of Object.entries(named)) {
        expect(said).toContain(words);
        for (const feature of features) expect(FEATURES[feature], feature).toBe(tier);
      }
      expect(said).toContain(`need the ${TIER_NAMES[tier]} plan.`);
    }
  });

  it("private boards and more saved boards come with the lower paid plan and not with the free one", () => {
    expect(LIMITS.free.privateBoards).toBe(0);
    expect(LIMITS.low.privateBoards).toBeGreaterThan(0);
    expect(LIMITS.low.savedBoards).toBeGreaterThan(LIMITS.free.savedBoards);
    for (const notice of [DATED, SOON]) expect(panel.needsLow(notice, TIER_NAMES)).toMatch(/, private boards and saving more than \d+ boards need the /);
  });
});
