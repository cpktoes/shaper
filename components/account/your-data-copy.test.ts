import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { REFUND_DAYS } from "@/lib/billing/billing-copy";
import { billingStandInFacts, type BillingStandInChoice } from "@/lib/billing/billing-stand-in";
import { PLAN_VIEW_KINDS, fixedPlanView, planViewOf } from "@/lib/billing/plan-view";
import { CONTACT_ADDRESS } from "@/lib/contact/message";
import { TIER_IDS, TIER_NAMES } from "@/lib/entitlements/tier-table";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { YOUR_DATA_COPY, deletePlanLine } from "./your-data-copy";

/**
 * Import my designs' words on the Your data page (quick 261103-k8o, plan 02, PC23): sentence case, the
 * page's own voice, one and many each in their own words. The founder's ruling R3: the page says what
 * will happen before anything is written, and that boards already on the account are never changed.
 */
const IMPORT = YOUR_DATA_COPY.import;
const NAMES = Array.from({ length: 13 }, (_, i) => `Board ${String.fromCharCode(65 + i)}`);

describe("nameList", () => {
  it("names one, two, three and six boards in full, and more than six as the first six and a count", () => {
    expect(IMPORT.nameList(NAMES.slice(0, 1))).toBe("Board A");
    expect(IMPORT.nameList(NAMES.slice(0, 2))).toBe("Board A and Board B");
    expect(IMPORT.nameList(NAMES.slice(0, 3))).toBe("Board A, Board B and Board C");
    expect(IMPORT.nameList(NAMES.slice(0, 6))).toBe("Board A, Board B, Board C, Board D, Board E and Board F");
    expect(IMPORT.nameList(NAMES)).toBe("Board A, Board B, Board C, Board D, Board E, Board F and 7 more");
  });
});

describe("the preview's lines", () => {
  it("says the section's title, body, button and reading line", () => {
    expect(IMPORT.title).toBe("Import my designs");
    expect(IMPORT.body).toBe(
      "Add the boards from an Export my designs file to your account. Boards already on your account are " +
        "never changed, and your settings stay as they are.",
    );
    expect(IMPORT.button).toBe("Choose a file…");
    expect(IMPORT.busy).toBe("Reading your file…");
    expect(IMPORT.fromFile("shaper-assistant-designs-2026-11-03.json")).toBe("From shaper-assistant-designs-2026-11-03.json:");
  });

  it("says what will be added, for none, one and several", () => {
    expect(IMPORT.willAdd(0, [])).toBe("No new boards to add.");
    expect(IMPORT.willAdd(1, ["Fish"])).toBe("1 board will be added: Fish.");
    expect(IMPORT.willAdd(3, ["Fish", "Log", "Egg"])).toBe("3 boards will be added: Fish, Log and Egg.");
  });

  it("says what is already on the account and will be left exactly as it is", () => {
    expect(IMPORT.alreadyThere(1)).toBe("1 is already on your account and will be left exactly as it is.");
    expect(IMPORT.alreadyThere(9)).toBe("9 are already on your account and will be left exactly as they are.");
  });

  it("says which boards couldn't be read", () => {
    expect(IMPORT.unreadable(1, ["board 4"])).toBe("1 board in the file couldn't be read and will be skipped: board 4.");
    expect(IMPORT.unreadable(2, ["Fish", "board 7"])).toBe(
      "2 boards in the file couldn't be read and will be skipped: Fish and board 7.",
    );
  });

  it("labels the copies box for that one board or those several", () => {
    expect(IMPORT.copiesBox(1)).toBe('Also add the file\'s version of that board as a copy ("Copy of …")');
    expect(IMPORT.copiesBox(9)).toBe('Also add the file\'s versions of those 9 as copies ("Copy of …")');
    expect(IMPORT.nothingToAdd).toBe(
      "Every board in this file is already on your account. Tick the box to add the file's versions as copies.",
    );
  });

  it("names Import, Cancel and the progress", () => {
    expect(IMPORT.importButton).toBe("Import");
    expect(IMPORT.cancel).toBe("Cancel");
    expect(IMPORT.importing(25, 40)).toBe("Importing… 25 of 40");
  });
});

describe("the done line", () => {
  it("counts boards and copies added, and says where they stand", () => {
    expect(IMPORT.done({ added: 3, alreadyThere: 0, copies: 0, failed: [] })).toBe(
      "Added 3 boards to your account. They stand at the front of your Board Rack.",
    );
    expect(IMPORT.done({ added: 1, alreadyThere: 0, copies: 0, failed: [] })).toBe(
      "Added 1 board to your account. It stands at the front of your Board Rack.",
    );
    expect(IMPORT.done({ added: 3, alreadyThere: 9, copies: 9, failed: [] })).toBe(
      "Added 3 boards and 9 copies to your account. They stand at the front of your Board Rack. " +
        "9 already on your account were left as they were.",
    );
    expect(IMPORT.done({ added: 0, alreadyThere: 1, copies: 1, failed: [] })).toBe(
      "Added 1 copy to your account. It stands at the front of your Board Rack. " +
        "1 already on your account was left as it was.",
    );
  });

  it("says when nothing was added, and names what couldn't be read", () => {
    expect(IMPORT.done({ added: 0, alreadyThere: 12, copies: 0, failed: [] })).toBe(
      "Nothing was added. 12 already on your account were left as they were.",
    );
    expect(IMPORT.done({ added: 2, alreadyThere: 0, copies: 0, failed: ["board 3"] })).toBe(
      "Added 2 boards to your account. They stand at the front of your Board Rack. " +
        "1 couldn't be read and was skipped: board 3.",
    );
    expect(IMPORT.done({ added: 0, alreadyThere: 0, copies: 0, failed: ["Fish", "Log"] })).toBe(
      "Nothing was added. 2 couldn't be read and were skipped: Fish and Log.",
    );
  });
});

describe("the refusals and failures", () => {
  it("says each in plain words, with the support address where it helps", () => {
    expect(IMPORT.partial(1)).toBe(
      "Something went wrong part-way: 1 board was added before it stopped. Choose the same file again to add " +
        "the rest. Boards already on your account are never changed.",
    );
    expect(IMPORT.partial(30)).toBe(
      "Something went wrong part-way: 30 boards were added before it stopped. Choose the same file again to add " +
        "the rest. Boards already on your account are never changed.",
    );
    expect(IMPORT.tooBig).toBe("That file is too big (over 20 MB).");
    expect(IMPORT.notOurs).toBe("That file isn't an Export my designs file from Shaper Assistant.");
    expect(IMPORT.noBoards).toBe("That file holds no boards.");
    expect(IMPORT.tooMany).toBe("That file holds more than 500 boards, more than one import can take.");
    expect(IMPORT.readFailed).toBe("Couldn't read that file. Try again.");
    expect(IMPORT.checkFailed).toBe(`Couldn't check the boards on your account. Try again, or email ${CONTACT_ADDRESS}.`);
    expect(IMPORT.failed).toBe(`Couldn't import your designs. Try again, or email ${CONTACT_ADDRESS}.`);
    expect(IMPORT.signedOut).toBe("You've been signed out. Sign in again to import your designs.");
  });
});

/** The tick list's words (Phase 28, D-09, D-10, D-22). A plan is "the … plan" inside a sentence (D-23), read from the table. */
describe("the tick list's words", () => {
  const CHOOSE = IMPORT.choose;

  it("the count line says what the file has and how much room the plan has, naming each plan from the tier table", () => {
    for (const tier of TIER_IDS) {
      expect(CHOOSE.countLine({ newBoards: 40, copies: 0, tier, roomFor: 3 })).toBe(
        `This file has 40 new boards. The ${TIER_NAMES[tier]} plan has room for 3.`,
      );
      expect(CHOOSE.countLine({ newBoards: 1, copies: 0, tier, roomFor: 0 })).toBe(
        `This file has 1 new board. The ${TIER_NAMES[tier]} plan has no room left.`,
      );
    }
  });

  it("the count line counts copies as copies", () => {
    const line = (newBoards: number, copies: number) => CHOOSE.countLine({ newBoards, copies, tier: "free", roomFor: 2 });
    expect(line(3, 2)).toContain("This file has 3 new boards and 2 copies.");
    expect(line(1, 1)).toContain("This file has 1 new board and 1 copy.");
    expect(line(0, 2)).toContain("This file has 2 boards to add as copies.");
    expect(line(0, 1)).toContain("This file has 1 board to add as a copy.");
  });

  it("the chosen line, the two buttons and the words on a row", () => {
    expect(CHOOSE.chosenLine(3, 40)).toBe("3 of 40 chosen");
    expect(CHOOSE.tickAll).toBe("Tick all that fit");
    expect(CHOOSE.untickAll).toBe("Untick all");
    expect(CHOOSE.seePlans).toBe("See Plans");
    expect(CHOOSE.comesPrivate).toBe("Comes in private.");
    expect(CHOOSE.makeRoom({ boards: 1, saved: 2, savedLimit: 3 })).toBeNull();
    expect(CHOOSE.makeRoom({ boards: 25, saved: 0, savedLimit: 25 })).toBeNull();
    expect(CHOOSE.makeRoom({ boards: 1, saved: 3, savedLimit: 3 })).toBe("To make room, delete a board from your rack.");
    expect(CHOOSE.makeRoom({ boards: 5, saved: 2, savedLimit: 3 })).toBe("To make room for more, delete boards from your rack.");
    // Over the number, one deleted board would not be enough.
    expect(CHOOSE.makeRoom({ boards: 1, saved: 12, savedLimit: 3 })).toBe("To make room, get under 3 saved boards.");
    expect(CHOOSE.inShop(1)).toBe("This board will be in the Shop.");
    expect(CHOOSE.inShop(2)).toBe("Boards you add will be in the Shop.");
    expect(CHOOSE.takesNoRoom(1)).toBe("It takes no room.");
    expect(CHOOSE.takesNoRoom(9)).toBe("They take no room.");
  });

  it("a row's reason, with a missing display name said as the thing that cures it", () => {
    expect(CHOOSE.rowReason("room", false)).toBe("No room left.");
    expect(CHOOSE.rowReason("name", false)).toBe("The Shop can't show this name.");
    expect(CHOOSE.rowReason("private-room", false)).toBe("No private board left.");
    expect(CHOOSE.rowReason("private-room", true)).toBe("Needs a display name.");
  });

  it("no word of it holds an em dash", () => {
    const said = [
      CHOOSE.countLine({ newBoards: 4, copies: 2, tier: "low", roomFor: 3 }),
      CHOOSE.chosenLine(1, 2),
      CHOOSE.rowReason("name", false),
      CHOOSE.comesPrivate,
      CHOOSE.listLabel,
      CHOOSE.renameHint,
      IMPORT.displayName.lead,
      IMPORT.leftOut.title(2),
      IMPORT.leftOut.reason("private-room", 2),
    ];
    for (const words of said) expect(words).not.toContain("\u2014");
  });

  it("the name box on a row, and Import while the server is asked again", () => {
    expect(CHOOSE.renameHint).toBe("Give it another name to add it.");
    expect(CHOOSE.renameLabel("Log")).toBe("Another name for Log");
    expect(CHOOSE.checking).toBe("Checking…");
  });

  it("the display name's label, Save and refusals are the app's own words for them", () => {
    const words = IMPORT.displayName;
    expect(words.label).toBe(SHOP_COPY.settings.label);
    expect(words.save).toBe(SHOP_COPY.displayNameChoice.save);
    expect(words.refusal("blocked-name")).toBe(SHOP_COPY.blockedName);
    expect(words.refusal("taken")).toBe(SHOP_COPY.displayNameChoice.taken);
    expect(words.refusal("empty")).toBe(SHOP_COPY.displayNameChoice.empty);
    expect(words.refusal("reserved")).toBe(SHOP_COPY.displayNameChoice.reserved);
    expect(words.refusal("failed")).toBe(SHOP_COPY.rack.toggleFailed);
  });

  it("the left-out list's title and its three reasons, for one board and for several", () => {
    const words = IMPORT.leftOut;
    expect(words.title(1)).toBe("1 board was left out.");
    expect(words.title(3)).toBe("3 boards were left out.");
    expect(words.reason("room", 1)).toBe("No room left on your plan:");
    expect(words.reason("name", 1)).toBe("The Shop can't show this name:");
    expect(words.reason("name", 2)).toBe("The Shop can't show these names:");
    expect(words.reason("private-room", 1)).toBe("No room for a private board:");
    expect(words.reason("private-room", 2)).toBe("No room for private boards:");
  });
});

/**
 * Delete my account and a paid plan (Phase 29, plan 29-07; Claude's Discretion in 29-CONTEXT.md). Deleting an account
 * ends its plan at once, so the box that asks "for good?" says so to a shaper who has one, and to nobody else. A plan's
 * name is read from the tier table and is always followed by the word plan (D-23).
 */
describe("the delete box's line about a paid plan", () => {
  const DELETE = YOUR_DATA_COPY.delete;
  const NOW = new Date("2027-01-10T12:00:00.000Z");
  /** The view Your plan would draw for one of the browser suite's choices of what Stripe holds. */
  const viewOf = (choice: BillingStandInChoice) => planViewOf(billingStandInFacts(choice, NOW), null, NOW);

  it("says the plan ends as soon as the account is deleted, that nothing more is charged, and the refund rule in the agreement's own number of days", () => {
    for (const tier of ["low", "high"] as const) {
      expect(DELETE.planEnds(TIER_NAMES[tier])).toBe(
        `Your ${TIER_NAMES[tier]} plan ends as soon as your account is deleted, and you aren't charged again. ` +
          `Ask within ${REFUND_DAYS} days of your first payment for a full refund.`,
      );
      // No sentence may read as if a refund could be more than was paid (the founder, 2026-12-29).
      expect(DELETE.planEnds(TIER_NAMES[tier])).not.toMatch(/\bmore\b/i);
    }
    expect(REFUND_DAYS).toBe(14);
    // It is read before the button that deletes is pressed, so nothing in it may sound as if the plan has ended already.
    expect(DELETE.planEnds(TIER_NAMES.low)).not.toMatch(/\bnow\b/);
    // A plan whose name is not known is still said to end.
    expect(DELETE.planEnds(null)).toMatch(/^Your plan ends as soon as your account is deleted, and you aren't charged again\. Ask within \d+ days of your first payment for a full refund\.$/);
  });

  it("says a plan that could not be ended left everything in place, with the way to try again", () => {
    expect(DELETE.planNotEnded).toBe(`We couldn't end your plan, so nothing was deleted. Try again, or email ${CONTACT_ADDRESS}.`);
  });

  it.each([
    ["a plan that renews", "good-month", "low"],
    ["a plan paid by the year", "good-year", "low"],
    ["the higher plan", "epic-month", "high"],
    ["a cancelled plan still running", "cancelling", "low"],
    ["a plan kept while its card is failing", "card-failed", "low"],
  ] as const)("%s gets the line, with its own name", (_name, choice, tier) => {
    const view = viewOf(choice);
    expect(["paid", "ending", "card-failed"]).toContain(view.kind);
    expect(deletePlanLine(view)).toBe(DELETE.planEnds(TIER_NAMES[tier]));
  });

  it("nobody else does: no plan, a plan that has stopped, one given by Shaper Assistant, one that can't be read, payment not open, signed out", () => {
    expect(deletePlanLine(viewOf("none"))).toBeNull();
    expect(viewOf("stopped").kind).toBe("stopped");
    expect(deletePlanLine(viewOf("stopped"))).toBeNull();
    const given = planViewOf(null, { grantTier: "high", grantEndsAt: null }, NOW);
    expect(given.kind).toBe("granted");
    expect(deletePlanLine(given)).toBeNull();
    expect(deletePlanLine(fixedPlanView("unreadable"))).toBeNull();
    expect(deletePlanLine(fixedPlanView("not-open"))).toBeNull();
    expect(deletePlanLine({ kind: "sign-in" })).toBeNull();
  });

  it("every view Your plan can draw has been decided, and exactly three of them get the line", () => {
    const named = PLAN_VIEW_KINDS.filter((kind) => deletePlanLine({ kind, name: TIER_NAMES.low }) !== null);
    expect([...named].sort()).toEqual(["card-failed", "ending", "paid"]);
  });

  it("no word of it holds an em dash, and the four lines the box has always had are unchanged", () => {
    for (const words of [DELETE.planEnds(TIER_NAMES.low), DELETE.planNotEnded]) expect(words).not.toContain("\u2014");
    expect(DELETE.consequences).toEqual([
      "Every saved board on your account is deleted. Use Export my designs above first if you want a copy.",
      "Your settings are deleted: units, fit and tip defaults, blank makers, starred blanks, your rack order and your brand.",
      "Your account is closed and you're signed out.",
      "There's no undo. We can't bring any of it back.",
    ]);
  });
});

/** The page's own text, comments stripped: how it asks about the plan and what it says for each answer to Delete. */
describe("the Your data page asks about a plan only once charging has started", () => {
  const source = readFileSync(fileURLToPath(new URL("./your-data-page.tsx", import.meta.url)), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");

  it("the plan is read from the server in one place, behind the go-live switch", () => {
    expect(source).toMatch(/const \{ live \} = useEntitlements\(\);/);
    expect([...source.matchAll(/\breadMyPlan\(/g)]).toHaveLength(1);
    // Nothing is asked with the switch off or at interim: the line that leaves stands right above the one read.
    expect(source).toMatch(/if \(!live\) return;\s*(?:const [^;]+;\s*)?readMyPlan\(\)/);
  });

  it("the line the box shows is the one the rule answers, and a plan that could not be ended says so", () => {
    expect(source).toMatch(/deletePlanLine\(/);
    expect(source).toMatch(/result\.reason === "plan-not-ended"[\s\S]{0,160}COPY\.delete\.planNotEnded/);
  });
});
