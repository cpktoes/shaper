import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { accountFromClerk, type ClerkAccount } from "./hand-mark";
import {
  type CheckSummary,
  type RecordRow,
  checkFails,
  checkLines,
  classifyClerkKey,
  failureLine,
  keyUse,
  launchHeld,
  listingRefusal,
  moveLines,
  moveRows,
  pairingRefusal,
  planMove,
  readMoveOptions,
  removalRefusal,
  scrubForPrint,
  siteOwnerRefusal,
  summariseCheck,
} from "./move-plan";
import { GRANT_SOURCES } from "./tier-table";

/**
 * The move's rules (Phase 25, D-08 to D-15): which accounts the founder's script copies into the app's own account
 * record, which it leaves exactly as they are, which it may remove when he asks, what its check counts, and what it is
 * allowed to print. All of it is decided here, in plain functions, so every branch is proven without Clerk or a
 * database. The script itself only fetches, calls these, and writes what they say.
 *
 * Account ids, keys and addresses here are short and made up.
 *
 * Phase 29 (plan 29-07): the account record now holds billing's facts beside the grant, so a row is no longer the
 * move's alone. A row that has a Stripe customer is never deleted, only has its hand-given grant cleared; and a row
 * billing made for a marked account, holding no grant yet, has the grant written onto it.
 *
 * Phase 30 (plan 30-05; that phase's D-21 and D-22): a row can also hold the launch moment, the mark that makes an
 * account an early user. From the first launch moment the record holds, the old Pro tag gives nothing: no grant is
 * written for a tag, nothing is taken back, and a row that holds a launch moment can never be removed. The site owner's
 * own row is written and checked exactly as before. Every test this file held before is unchanged but for the new
 * field on a row; the launch-day cases are the last block before the lines.
 */

const SOURCE = readFileSync(fileURLToPath(new URL("./move-plan.ts", import.meta.url)), "utf8");

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

/** An account marked Pro by hand. */
const marked = (id: string): ClerkAccount => accountFromClerk({ id, publicMetadata: { plan: "pro" } });
/** The site owner's own account, with the Pro mark beside its role. */
const owner = (id: string): ClerkAccount => accountFromClerk({ id, publicMetadata: { plan: "pro", role: "founder" } });
/** The site owner's own account carrying the role alone. */
const ownerNoMark = (id: string): ClerkAccount => accountFromClerk({ id, publicMetadata: { role: "founder" } });
/** An ordinary account with no mark. */
const plain = (id: string): ClerkAccount => accountFromClerk({ id, publicMetadata: {} });

/** A row as the move writes it: the grant, and no Stripe customer. */
const row = (id: string, grantSource: string | null, over: Partial<RecordRow> = {}): RecordRow => ({
  id,
  grantTier: "high",
  grantSource,
  grantEndsAt: null,
  stripeCustomerId: null,
  foundingLaunchAt: null,
  ...over,
});

/** A row billing made: the account has a Stripe customer, and nobody has given it a plan. */
const billingRow = (id: string, over: Partial<RecordRow> = {}): RecordRow => ({
  id,
  grantTier: null,
  grantSource: null,
  grantEndsAt: null,
  stripeCustomerId: `cus_made-up-${id}`,
  foundingLaunchAt: null,
  ...over,
});

const SOME_DAY = new Date("2027-06-01T00:00:00Z");

describe("planMove on an empty record: the first run", () => {
  it("every marked account is written, the site owner's as the site owner's and the rest as moved hand marks", () => {
    const plan = planMove([marked("user_a"), owner("user_owner"), marked("user_b")], []);
    expect(plan.insert).toEqual([
      { id: "user_a", source: "hand-mark" },
      { id: "user_owner", source: "site-owner" },
      { id: "user_b", source: "hand-mark" },
    ]);
    expect(plan.alreadyHeld).toBe(0);
    expect(plan.leftAlone).toBe(0);
    expect(plan.markGone).toBe(0);
    expect(plan.removable).toEqual([]);
  });

  it("the site owner's account is written whether or not it also carries the Pro mark (D-10)", () => {
    expect(planMove([ownerNoMark("user_owner")], []).insert).toEqual([{ id: "user_owner", source: "site-owner" }]);
    expect(planMove([owner("user_owner")], []).insert).toEqual([{ id: "user_owner", source: "site-owner" }]);
  });

  it("an unmarked account is never written", () => {
    const plan = planMove([plain("user_a"), plain("user_b"), marked("user_c")], []);
    expect(plan.insert).toEqual([{ id: "user_c", source: "hand-mark" }]);
  });

  it("no accounts and no rows plan nothing", () => {
    expect(planMove([], [])).toEqual({ insert: [], grantOnto: [], alreadyHeld: 0, leftAlone: 0, markGone: 0, removable: [], clearable: [] });
  });

  it("the two sources it writes are the two the tier table names", () => {
    const sources = planMove([marked("user_a"), owner("user_owner")], []).insert.map((entry) => entry.source);
    expect([...sources].sort()).toEqual([...GRANT_SOURCES].sort());
  });
});

describe("planMove run again (D-11)", () => {
  it("rows equal to what the marks ask for give nothing to write and are counted as already held", () => {
    const accounts = [marked("user_a"), owner("user_owner"), plain("user_c")];
    const rows = [row("user_a", "hand-mark"), row("user_owner", "site-owner")];
    const plan = planMove(accounts, rows);
    expect(plan.insert).toEqual([]);
    expect(plan.alreadyHeld).toBe(2);
    expect(plan.leftAlone).toBe(0);
    expect(plan.markGone).toBe(0);
    expect(plan.removable).toEqual([]);
  });

  it("a mark set after the first run is the only thing the next run writes", () => {
    const rows = [row("user_a", "hand-mark")];
    const plan = planMove([marked("user_a"), marked("user_new")], rows);
    expect(plan.insert).toEqual([{ id: "user_new", source: "hand-mark" }]);
    expect(plan.alreadyHeld).toBe(1);
  });

  it("the plan built from what the first run wrote is empty: the move is its own fixed point", () => {
    const accounts = [marked("user_a"), owner("user_owner"), ownerNoMark("user_other_owner"), plain("user_c")];
    const first = planMove(accounts, []);
    const written = moveRows(first).map((written): RecordRow => ({
      id: written.clerkUserId,
      grantTier: written.grantTier,
      grantSource: written.grantSource,
      grantEndsAt: written.grantEndsAt,
      stripeCustomerId: null,
      foundingLaunchAt: null,
    }));
    const second = planMove(accounts, written);
    expect(second.insert).toEqual([]);
    expect(second.alreadyHeld).toBe(3);
    expect(second.leftAlone + second.markGone).toBe(0);
  });
});

describe("planMove never touches a row something else wrote", () => {
  it("a marked account whose row came from founding-months: nothing to write, left alone", () => {
    const plan = planMove([marked("user_a")], [row("user_a", "founding-months")]);
    expect(plan.insert).toEqual([]);
    expect(plan.leftAlone).toBe(1);
    expect(plan.alreadyHeld).toBe(0);
    expect(plan.removable).toEqual([]);
  });

  it.each([
    ["a low tier", row("user_a", "hand-mark", { grantTier: "low" })],
    ["an end date", row("user_a", "hand-mark", { grantEndsAt: SOME_DAY })],
    ["no tier at all", row("user_a", "hand-mark", { grantTier: null })],
    ["no source at all", row("user_a", null)],
    ["the other of the move's two sources", row("user_a", "site-owner")],
    ["a paid subscription's row", row("user_a", "subscription", { grantTier: "low", grantEndsAt: SOME_DAY })],
  ])("a marked account whose row holds %s: nothing to write, left alone", (_name, existing) => {
    const plan = planMove([marked("user_a")], [existing]);
    expect(plan.insert).toEqual([]);
    expect(plan.leftAlone).toBe(1);
    expect(plan.alreadyHeld).toBe(0);
    expect(plan.markGone).toBe(0);
    expect(plan.removable).toEqual([]);
  });

  it("the site owner's account moved earlier as a hand mark is left alone, and never removable", () => {
    const plan = planMove([ownerNoMark("user_owner")], [row("user_owner", "hand-mark")]);
    expect(plan.insert).toEqual([]);
    expect(plan.leftAlone).toBe(1);
    expect(plan.markGone).toBe(0);
    expect(plan.removable).toEqual([]);
  });
});

describe("planMove and a mark taken away (D-15)", () => {
  it("a hand-mark row whose account no longer carries the mark is counted as mark gone and may be removed", () => {
    const plan = planMove([plain("user_a"), marked("user_b")], [row("user_a", "hand-mark"), row("user_b", "hand-mark")]);
    expect(plan.insert).toEqual([]);
    expect(plan.markGone).toBe(1);
    expect(plan.removable).toEqual(["user_a"]);
    expect(plan.alreadyHeld).toBe(1);
  });

  it("a hand-mark row whose account Clerk did not list at all is counted as mark gone but is NEVER removable (review WR-01)", () => {
    // Not listed is not the same as listed without the mark: a list that came back short, or a key beside the wrong
    // database, would otherwise take Pro from accounts that still carry the mark. An account that really left Clerk
    // already lost its row through the user.deleted webhook, so nothing is lost by leaving it.
    const plan = planMove([marked("user_b")], [row("user_gone", "hand-mark"), row("user_b", "hand-mark")]);
    expect(plan.markGone).toBe(1);
    expect(plan.removable).toEqual([]);
  });

  it("three marked accounts with one missing from the list: the missing one's row is not removable (review WR-01, probe 2)", () => {
    const rows = [row("user_a", "hand-mark"), row("user_b", "hand-mark"), row("user_c", "hand-mark")];
    const plan = planMove([marked("user_a"), marked("user_c")], rows);
    expect(plan.removable).toEqual([]);
    expect(plan.alreadyHeld).toBe(2);
  });

  it("a wrong Clerk key beside the real database removes nothing, even after a run has inserted that instance's own marked accounts (review WR-01, probe 1)", () => {
    const productionRows = [row("user_prod_a", "hand-mark"), row("user_prod_b", "hand-mark"), row("user_prod_c", "hand-mark")];
    const developmentAccounts = [marked("user_dev_1"), owner("user_dev_2")];
    const first = planMove(developmentAccounts, productionRows);
    const inserted = moveRows(first).map((written): RecordRow => ({
      id: written.clerkUserId,
      grantTier: written.grantTier,
      grantSource: written.grantSource,
      grantEndsAt: written.grantEndsAt,
      stripeCustomerId: null,
      foundingLaunchAt: null,
    }));
    const second = planMove(developmentAccounts, [...productionRows, ...inserted]);
    expect(second.removable).toEqual([]);
    expect(second.markGone).toBe(3);
  });

  it("only a hand-mark row whose account Clerk listed this run, without the mark, is removable", () => {
    const rows = [row("user_a", "hand-mark"), row("user_b", "hand-mark"), row("user_c", "hand-mark"), row("user_d", "hand-mark")];
    const plan = planMove([plain("user_a"), marked("user_b"), plain("user_x")], rows);
    expect(plan.removable).toEqual(["user_a"]);
    expect(plan.markGone).toBe(3);
  });

  it("a site-owner row whose role mark is gone is counted as mark gone and is NOT removable", () => {
    const plan = planMove([plain("user_owner")], [row("user_owner", "site-owner")]);
    expect(plan.markGone).toBe(1);
    expect(plan.removable).toEqual([]);
  });

  it("a site-owner row is never removable, whatever became of its account", () => {
    const rows = [row("user_owner", "site-owner"), row("user_past_owner", "site-owner"), row("user_a", "hand-mark")];
    for (const accounts of [[], [plain("user_owner")], [marked("user_owner")], [ownerNoMark("user_owner")], [plain("user_x")]]) {
      const plan = planMove(accounts, rows);
      expect(plan.removable).not.toContain("user_owner");
      expect(plan.removable).not.toContain("user_past_owner");
    }
  });

  it("a row with any other source is never removable and never counted as mark gone", () => {
    const rows = [
      row("user_a", "founding-months"),
      row("user_b", "subscription", { grantTier: "low" }),
      row("user_c", null),
      row("user_d", "Hand-Mark"),
      row("user_e", "hand-mark "),
    ];
    const plan = planMove([plain("user_a"), plain("user_b")], rows);
    expect(plan.removable).toEqual([]);
    expect(plan.markGone).toBe(0);
    expect(plan.insert).toEqual([]);
  });

  it("a hand-mark row is removable whatever tier or end date it now holds: its source is what says the move wrote it", () => {
    const plan = planMove([plain("user_a")], [row("user_a", "hand-mark", { grantTier: "low", grantEndsAt: SOME_DAY })]);
    expect(plan.removable).toEqual(["user_a"]);
  });
});

/**
 * Phase 29 (plan 29-07). Before billing, a row held nothing but the grant, so taking Pro back could delete it whole.
 * Now a row may also hold the account's Stripe customer and everything Stripe said about its plan, and deleting that
 * would cut a paying shaper off from the plan they pay for. So removal is split in two by one fact about the row.
 */
describe("planMove and a row that billing also writes to (plan 29-07)", () => {
  it("a hand-mark row with no Stripe customer and no mark left is removable, exactly as before", () => {
    const plan = planMove([plain("user_a")], [row("user_a", "hand-mark")]);
    expect(plan.removable).toEqual(["user_a"]);
    expect(plan.clearable).toEqual([]);
    expect(plan.markGone).toBe(1);
  });

  it("the same row with a Stripe customer is NOT removable: it is listed to have its grant cleared, and the row stays", () => {
    const plan = planMove([plain("user_a")], [row("user_a", "hand-mark", { stripeCustomerId: "cus_made-up-a" })]);
    expect(plan.removable).toEqual([]);
    expect(plan.clearable).toEqual(["user_a"]);
    expect(plan.markGone).toBe(1);
  });

  it("each row goes one way or the other, never both, and never either when the mark is still there", () => {
    const rows = [
      row("user_a", "hand-mark"),
      row("user_b", "hand-mark", { stripeCustomerId: "cus_made-up-b" }),
      row("user_c", "hand-mark", { stripeCustomerId: "cus_made-up-c" }),
      row("user_d", "hand-mark"),
    ];
    const plan = planMove([plain("user_a"), plain("user_b"), marked("user_c"), marked("user_d")], rows);
    expect(plan.removable).toEqual(["user_a"]);
    expect(plan.clearable).toEqual(["user_b"]);
    expect(plan.removable.filter((id) => plan.clearable.includes(id))).toEqual([]);
    expect(plan.alreadyHeld).toBe(2);
  });

  it("a row with a customer whose account Clerk did not list is neither removed nor cleared: not listed is not unmarked (review WR-01)", () => {
    const plan = planMove([marked("user_b")], [row("user_gone", "hand-mark", { stripeCustomerId: "cus_made-up-gone" }), row("user_b", "hand-mark")]);
    expect(plan.removable).toEqual([]);
    expect(plan.clearable).toEqual([]);
    expect(plan.markGone).toBe(1);
  });

  it("the site owner's row is never cleared either, with or without a customer", () => {
    const rows = [row("user_owner", "site-owner", { stripeCustomerId: "cus_made-up-owner" }), row("user_past_owner", "site-owner")];
    for (const accounts of [[], [plain("user_owner"), plain("user_past_owner")], [ownerNoMark("user_owner")]]) {
      const plan = planMove(accounts, rows);
      expect(plan.removable).toEqual([]);
      expect(plan.clearable).toEqual([]);
    }
  });

  it("a row something else wrote is never cleared, customer or not", () => {
    const rows = [
      row("user_a", "founding-months", { stripeCustomerId: "cus_made-up-a" }),
      row("user_b", "subscription", { grantTier: "low", stripeCustomerId: "cus_made-up-b" }),
      billingRow("user_c"),
      row("user_d", "Hand-Mark", { stripeCustomerId: "cus_made-up-d" }),
    ];
    const plan = planMove([plain("user_a"), plain("user_b"), plain("user_c"), plain("user_d")], rows);
    expect(plan.removable).toEqual([]);
    expect(plan.clearable).toEqual([]);
    expect(plan.markGone).toBe(0);
  });

  it("a customer written as an empty text is still a customer: when in doubt the row is kept", () => {
    const plan = planMove([plain("user_a")], [row("user_a", "hand-mark", { stripeCustomerId: "" })]);
    expect(plan.removable).toEqual([]);
    expect(plan.clearable).toEqual(["user_a"]);
  });
});

/**
 * Phase 29 (plan 29-07). Billing makes an account's row the first time the shaper presses Choose, with no grant on it.
 * A hand-marked shaper who did that before the move ran has a row already, and an insert that does nothing where a row
 * exists would pass them by: they would lose Pro at go-live. So the grant is written onto that row.
 */
describe("planMove and a marked account whose row holds no grant yet (plan 29-07)", () => {
  it("the grant is listed to be written onto the row, as a hand mark, and the account is not counted as left alone", () => {
    const plan = planMove([marked("user_a")], [billingRow("user_a")]);
    expect(plan.grantOnto).toEqual([{ id: "user_a", source: "hand-mark" }]);
    expect(plan.insert).toEqual([]);
    expect(plan.leftAlone).toBe(0);
    expect(plan.alreadyHeld).toBe(0);
    expect(plan.markGone).toBe(0);
    expect(plan.removable).toEqual([]);
    expect(plan.clearable).toEqual([]);
  });

  it("the site owner's account is written onto its row as the site owner's", () => {
    expect(planMove([ownerNoMark("user_owner")], [billingRow("user_owner")]).grantOnto).toEqual([{ id: "user_owner", source: "site-owner" }]);
    expect(planMove([owner("user_owner")], [billingRow("user_owner")]).grantOnto).toEqual([{ id: "user_owner", source: "site-owner" }]);
  });

  it("a row with no grant and no customer either is written onto the same way", () => {
    const plan = planMove([marked("user_a")], [billingRow("user_a", { stripeCustomerId: null })]);
    expect(plan.grantOnto).toEqual([{ id: "user_a", source: "hand-mark" }]);
  });

  it.each([
    ["a tier and no source", billingRow("user_a", { grantTier: "low" })],
    ["a source and no tier", billingRow("user_a", { grantSource: "founding-months" })],
    ["an end date alone", billingRow("user_a", { grantEndsAt: SOME_DAY })],
    ["the move's own source and no tier", billingRow("user_a", { grantSource: "hand-mark" })],
  ])("a row that holds any part of a grant (%s) is something else's: nothing is written onto it", (_name, existing) => {
    const plan = planMove([marked("user_a")], [existing]);
    expect(plan.grantOnto).toEqual([]);
    expect(plan.insert).toEqual([]);
    expect(plan.leftAlone).toBe(1);
  });

  it("an account with no mark and a billing row is not the move's business at all", () => {
    const plan = planMove([plain("user_a")], [billingRow("user_a")]);
    expect(plan).toEqual({ insert: [], grantOnto: [], alreadyHeld: 0, leftAlone: 0, markGone: 0, removable: [], clearable: [] });
  });

  it("new rows and grants onto rows are written as the same four values: an account id and the grant, and no billing column", () => {
    const plan = planMove([marked("user_new"), marked("user_paying"), owner("user_owner")], [billingRow("user_paying"), billingRow("user_owner")]);
    expect(plan.insert).toEqual([{ id: "user_new", source: "hand-mark" }]);
    expect(plan.grantOnto).toEqual([
      { id: "user_paying", source: "hand-mark" },
      { id: "user_owner", source: "site-owner" },
    ]);
    const rows = moveRows(plan);
    expect(rows).toEqual([
      { clerkUserId: "user_new", grantTier: "high", grantSource: "hand-mark", grantEndsAt: null },
      { clerkUserId: "user_paying", grantTier: "high", grantSource: "hand-mark", grantEndsAt: null },
      { clerkUserId: "user_owner", grantTier: "high", grantSource: "site-owner", grantEndsAt: null },
    ]);
    for (const written of rows) expect(Object.keys(written).sort()).toEqual(["clerkUserId", "grantEndsAt", "grantSource", "grantTier"]);
  });

  it("once the grant is on the row, with the customer still beside it, the next run finds it held: the move is still its own fixed point", () => {
    const accounts = [marked("user_paying"), owner("user_owner")];
    const before = [billingRow("user_paying"), billingRow("user_owner")];
    const after = before.map((existing): RecordRow => {
      const written = moveRows(planMove(accounts, before)).find((made) => made.clerkUserId === existing.id)!;
      return { ...existing, grantTier: written.grantTier, grantSource: written.grantSource, grantEndsAt: written.grantEndsAt };
    });
    expect(after.every((existing) => existing.stripeCustomerId !== null)).toBe(true);
    const second = planMove(accounts, after);
    expect(second.grantOnto).toEqual([]);
    expect(second.insert).toEqual([]);
    expect(second.alreadyHeld).toBe(2);
  });

  it("a cleared row is a billing row again: nothing more to take, and a mark set again is written back onto it", () => {
    const cleared = billingRow("user_a");
    expect(planMove([plain("user_a")], [cleared]).clearable).toEqual([]);
    expect(planMove([plain("user_a")], [cleared]).markGone).toBe(0);
    expect(planMove([marked("user_a")], [cleared]).grantOnto).toEqual([{ id: "user_a", source: "hand-mark" }]);
  });
});

describe("planMove and the same account listed twice", () => {
  it("duplicate account ids collapse to one", () => {
    const plan = planMove([marked("user_a"), marked("user_a"), owner("user_owner"), owner("user_owner")], []);
    expect(plan.insert).toEqual([
      { id: "user_a", source: "hand-mark" },
      { id: "user_owner", source: "site-owner" },
    ]);
  });

  it("an account read once marked and once not counts as marked, so a half-read never takes Pro away", () => {
    for (const accounts of [
      [marked("user_a"), plain("user_a")],
      [plain("user_a"), marked("user_a")],
    ]) {
      expect(planMove(accounts, []).insert).toEqual([{ id: "user_a", source: "hand-mark" }]);
      const again = planMove(accounts, [row("user_a", "hand-mark")]);
      expect(again.alreadyHeld).toBe(1);
      expect(again.markGone).toBe(0);
      expect(again.removable).toEqual([]);
    }
  });

  it("an account read once as the site owner and once as a hand mark is the site owner's", () => {
    expect(planMove([marked("user_o"), owner("user_o")], []).insert).toEqual([{ id: "user_o", source: "site-owner" }]);
  });
});

describe("moveRows: what is written for each account", () => {
  it("the high tier, no end date, and where the grant came from", () => {
    const rows = moveRows(planMove([marked("user_a"), ownerNoMark("user_owner")], []));
    expect(rows).toEqual([
      { clerkUserId: "user_a", grantTier: "high", grantSource: "hand-mark", grantEndsAt: null },
      { clerkUserId: "user_owner", grantTier: "high", grantSource: "site-owner", grantEndsAt: null },
    ]);
  });

  it("nothing to write gives no rows", () => {
    expect(moveRows(planMove([plain("user_a")], []))).toEqual([]);
  });
});

describe("summariseCheck: the read-back the founder is shown", () => {
  it("after a clean move: every marked account is held and nothing else is counted", () => {
    const accounts = [marked("user_a"), owner("user_owner"), plain("user_c")];
    const rows = [row("user_a", "hand-mark"), row("user_owner", "site-owner")];
    expect(summariseCheck(accounts, rows)).toEqual({ marked: 2, held: 2, missing: 0, differ: 0, other: 0, gone: 0 });
    expect(checkFails(summariseCheck(accounts, rows))).toBe(false);
  });

  it("missing counts marked accounts with no row, and fails", () => {
    const summary = summariseCheck([marked("user_a"), marked("user_b"), ownerNoMark("user_owner")], [row("user_a", "hand-mark")]);
    expect(summary).toEqual({ marked: 3, held: 1, missing: 2, differ: 0, other: 0, gone: 0 });
    expect(checkFails(summary)).toBe(true);
  });

  it.each([
    ["a low tier", row("user_a", "hand-mark", { grantTier: "low" })],
    ["an end date", row("user_a", "hand-mark", { grantEndsAt: SOME_DAY })],
    ["no tier", row("user_a", "hand-mark", { grantTier: null })],
    ["the tier in capitals", row("user_a", "hand-mark", { grantTier: "HIGH" })],
    ["another source and a low tier", row("user_a", "subscription", { grantTier: "low" })],
    ["another source and an end date", row("user_a", "founding-months", { grantEndsAt: SOME_DAY })],
  ])("differ counts a marked account whose row holds %s, because that shaper would lose Pro at the deploy, and fails", (_name, existing) => {
    const summary = summariseCheck([marked("user_a")], [existing]);
    expect(summary).toEqual({ marked: 1, held: 0, missing: 0, differ: 1, other: 0, gone: 0 });
    expect(checkFails(summary)).toBe(true);
  });

  it("a marked account kept Pro by a row something else wrote is counted under other and is not a failure", () => {
    const summary = summariseCheck([marked("user_a")], [row("user_a", "founding-months")]);
    expect(summary).toEqual({ marked: 1, held: 0, missing: 0, differ: 0, other: 1, gone: 0 });
    expect(checkFails(summary)).toBe(false);
  });

  it("other also counts rows something else wrote for accounts that carry no mark", () => {
    const rows = [row("user_x", "subscription", { grantTier: "low" }), row("user_y", "founding-months", { grantEndsAt: SOME_DAY })];
    const summary = summariseCheck([plain("user_x")], rows);
    expect(summary).toEqual({ marked: 0, held: 0, missing: 0, differ: 0, other: 2, gone: 0 });
    expect(checkFails(summary)).toBe(false);
  });

  it("gone counts moved rows whose mark is gone, of either source, and does not fail (D-15)", () => {
    const rows = [row("user_a", "hand-mark"), row("user_left", "hand-mark"), row("user_owner", "site-owner")];
    const summary = summariseCheck([plain("user_a"), plain("user_owner")], rows);
    expect(summary).toEqual({ marked: 0, held: 0, missing: 0, differ: 0, other: 0, gone: 3 });
    expect(checkFails(summary)).toBe(false);
  });

  it("every row is counted once: held, differ, other and gone add up to the rows", () => {
    const accounts = [marked("user_a"), marked("user_b"), marked("user_c"), marked("user_d"), owner("user_owner"), plain("user_e")];
    const rows = [
      row("user_a", "hand-mark"),
      row("user_b", "hand-mark", { grantTier: "low" }),
      row("user_c", "founding-months"),
      row("user_owner", "hand-mark"),
      row("user_e", "hand-mark"),
      row("user_f", "subscription"),
    ];
    const summary = summariseCheck(accounts, rows);
    expect(summary).toEqual({ marked: 5, held: 1, missing: 1, differ: 1, other: 3, gone: 1 });
    expect(summary.held + summary.differ + summary.other + summary.gone).toBe(rows.length);
  });

  it("duplicate accounts are counted once", () => {
    const summary = summariseCheck([marked("user_a"), marked("user_a")], [row("user_a", "hand-mark")]);
    expect(summary.marked).toBe(1);
    expect(summary.held).toBe(1);
  });

  it("checkFails is true exactly when missing or differ is above zero", () => {
    const base: CheckSummary = { marked: 4, held: 4, missing: 0, differ: 0, other: 9, gone: 9 };
    expect(checkFails(base)).toBe(false);
    expect(checkFails({ ...base, missing: 1 })).toBe(true);
    expect(checkFails({ ...base, differ: 1 })).toBe(true);
    expect(checkFails({ ...base, missing: 2, differ: 3 })).toBe(true);
  });

  it("the plan and the check agree: what one would write is what the other calls missing", () => {
    const accounts = [marked("user_a"), marked("user_b"), owner("user_owner"), plain("user_c")];
    const rows = [row("user_a", "hand-mark"), row("user_gone", "hand-mark")];
    const plan = planMove(accounts, rows);
    const summary = summariseCheck(accounts, rows);
    expect(plan.insert.length).toBe(summary.missing);
    expect(plan.alreadyHeld).toBe(summary.held);
    expect(plan.markGone).toBe(summary.gone);
  });

  it("a marked account whose row holds no grant yet would lose Pro at the deploy: the check fails until the move writes onto it (plan 29-07)", () => {
    const accounts = [marked("user_paying"), marked("user_a")];
    const before = [billingRow("user_paying"), row("user_a", "hand-mark")];
    const summary = summariseCheck(accounts, before);
    expect(summary).toEqual({ marked: 2, held: 1, missing: 0, differ: 1, other: 0, gone: 0 });
    expect(checkFails(summary)).toBe(true);
    // What the check calls a row that differs is exactly what the plan would write onto.
    expect(planMove(accounts, before).grantOnto.length).toBe(summary.differ);

    const after = [billingRow("user_paying", { grantTier: "high", grantSource: "hand-mark" }), row("user_a", "hand-mark")];
    expect(summariseCheck(accounts, after)).toEqual({ marked: 2, held: 2, missing: 0, differ: 0, other: 0, gone: 0 });
    expect(checkFails(summariseCheck(accounts, after))).toBe(false);
  });

  it("a billing row for an account with no mark is counted under other, and a row whose grant was cleared is no longer counted as gone (plan 29-07)", () => {
    const summary = summariseCheck([plain("user_a"), plain("user_b")], [billingRow("user_a"), row("user_b", "hand-mark", { stripeCustomerId: "cus_made-up-b" })]);
    expect(summary).toEqual({ marked: 0, held: 0, missing: 0, differ: 0, other: 1, gone: 1 });
    const cleared = summariseCheck([plain("user_a"), plain("user_b")], [billingRow("user_a"), billingRow("user_b")]);
    expect(cleared).toEqual({ marked: 0, held: 0, missing: 0, differ: 0, other: 2, gone: 0 });
  });
});

describe("removalRefusal: when taking Pro back is refused outright", () => {
  it("is refused when Clerk listed no account at all, because every moved account would look unmarked", () => {
    const said = removalRefusal([], [row("user_a", "hand-mark")]);
    expect(said).toContain("Clerk listed no account");
    expect(said).toContain("Nothing was changed");
  });

  it("is refused when not one account in the record is an account Clerk listed: the key and the database do not belong together", () => {
    const said = removalRefusal([marked("user_dev_1"), plain("user_dev_2")], [row("user_a", "hand-mark"), row("user_owner", "site-owner")]);
    expect(said).toContain("do not belong together");
    expect(said).toContain("Nothing was changed");
  });

  it("is allowed when at least one account in the record is one Clerk listed", () => {
    expect(removalRefusal([marked("user_a"), plain("user_owner")], [row("user_a", "hand-mark"), row("user_owner", "site-owner")])).toBeNull();
    expect(removalRefusal([owner("user_owner"), marked("user_x")], [row("user_left", "hand-mark"), row("user_owner", "site-owner")])).toBeNull();
  });

  it("is refused when hand-mark rows exist and not one listed account carries the hand mark: the marks look cleared (review WR-03)", () => {
    // The day Phase 32 clears the old marks from Clerk, every hand-mark row is "moved, but the mark is gone". Removing
    // would take Pro from everyone and destroy the only list of who was marked.
    const cleared = [plain("user_a"), plain("user_b"), plain("user_c"), ownerNoMark("user_owner")];
    const rows = [row("user_a", "hand-mark"), row("user_b", "hand-mark"), row("user_c", "hand-mark"), row("user_owner", "site-owner")];
    const said = removalRefusal(cleared, rows);
    expect(said).toContain("the marks look cleared");
    expect(said).toContain("Nothing was changed");
    expect(planMove(cleared, rows).removable.length).toBe(3);
  });

  it("the site owner's role alone is not the hand mark and does not stand in for it; an owner who also carries the mark does", () => {
    expect(removalRefusal([owner("user_owner"), plain("user_a")], [row("user_a", "hand-mark")])).toBeNull();
    expect(removalRefusal([ownerNoMark("user_owner"), plain("user_a")], [row("user_a", "hand-mark")])).toContain("the marks look cleared");
  });

  it("is allowed while at least one listed account still carries the hand mark", () => {
    expect(removalRefusal([marked("user_b"), plain("user_a")], [row("user_a", "hand-mark"), row("user_b", "hand-mark")])).toBeNull();
  });

  it("is allowed when no hand-mark row exists, since there is nothing it could remove", () => {
    expect(removalRefusal([plain("user_a"), ownerNoMark("user_owner")], [row("user_owner", "site-owner")])).toBeNull();
  });

  it("is allowed on an empty record, where there is nothing to remove", () => {
    expect(removalRefusal([plain("user_a")], [])).toBeNull();
  });

  it("no refusal names an account", () => {
    for (const said of [removalRefusal([], [row("user_secret_1", "hand-mark")]), removalRefusal([plain("user_secret_2")], [row("user_secret_1", "hand-mark")])]) {
      expect(said).not.toBeNull();
      expect(said).not.toContain("user_");
    }
  });
});

describe("listingRefusal: the list of accounts must be the whole list (review WR-02)", () => {
  it("is allowed when the distinct accounts read are exactly the total Clerk says it has", () => {
    expect(listingRefusal([marked("user_a"), plain("user_b"), owner("user_c")], 3)).toBeNull();
    expect(listingRefusal([], 0)).toBeNull();
  });

  it("is refused when fewer were read than Clerk has: an account deleted while the pages were read moves the later ones up and one is never read", () => {
    const said = listingRefusal([marked("user_a"), plain("user_b")], 3);
    expect(said).toContain("changed while it was being read");
    expect(said).toContain("Nothing was changed");
    expect(said).toContain("Run it again");
  });

  it("is refused when more were read than Clerk has", () => {
    expect(listingRefusal([marked("user_a"), plain("user_b")], 1)).toContain("changed while it was being read");
  });

  it("counts an account that two pages both handed back once", () => {
    expect(listingRefusal([marked("user_a"), marked("user_a"), plain("user_b")], 2)).toBeNull();
    expect(listingRefusal([marked("user_a"), marked("user_a"), plain("user_b")], 3)).not.toBeNull();
  });

  it("is refused when Clerk gave no total at all, rather than trusted", () => {
    expect(listingRefusal([marked("user_a")], undefined)).not.toBeNull();
    expect(listingRefusal([marked("user_a")], Number.NaN)).not.toBeNull();
  });

  it("names no account", () => {
    expect(listingRefusal([marked("user_secret_1")], 5)).not.toContain("user_");
  });
});

describe("siteOwnerRefusal: a production run must find the site owner's own account (review WR-02, D-10)", () => {
  it("is refused on --production when no listed account carries the site owner's role", () => {
    const said = siteOwnerRefusal([marked("user_a"), plain("user_b")], true);
    expect(said).toContain("site owner");
    expect(said).toContain("Nothing was changed");
    expect(siteOwnerRefusal([], true)).toContain("site owner");
  });

  it("is allowed on --production when one listed account is the site owner's, with or without the Pro mark", () => {
    expect(siteOwnerRefusal([plain("user_a"), ownerNoMark("user_owner")], true)).toBeNull();
    expect(siteOwnerRefusal([owner("user_owner")], true)).toBeNull();
  });

  it("never refuses a development run: the development instance may hold any accounts", () => {
    expect(siteOwnerRefusal([plain("user_a")], false)).toBeNull();
    expect(siteOwnerRefusal([], false)).toBeNull();
  });

  it("names no account", () => {
    expect(siteOwnerRefusal([marked("user_secret_1")], true)).not.toContain("user_");
  });
});

describe("pairingRefusal: the Clerk key and the database must belong together before any run (review WR-01)", () => {
  it("is refused when the database has boards or record rows and not one listed account is theirs: a key beside the wrong database", () => {
    const wrong = [marked("user_dev_1"), owner("user_dev_2")];
    const said = pairingRefusal({ accounts: wrong, rows: [], ownersInDatabase: 40, ownersListed: 0 });
    expect(said).toContain("do not belong together");
    expect(said).toContain("Nothing was changed");
    const sameWithRows = pairingRefusal({ accounts: wrong, rows: [row("user_prod_a", "hand-mark")], ownersInDatabase: 0, ownersListed: 0 });
    expect(sameWithRows).toContain("do not belong together");
  });

  it("is refused when Clerk listed no account at all and the database holds any", () => {
    expect(pairingRefusal({ accounts: [], rows: [], ownersInDatabase: 3, ownersListed: 0 })).toContain("do not belong together");
  });

  it("is allowed when a listed account owns a board", () => {
    expect(pairingRefusal({ accounts: [plain("user_a")], rows: [], ownersInDatabase: 40, ownersListed: 1 })).toBeNull();
  });

  it("is allowed when a listed account has a record row, which needs no database read", () => {
    expect(pairingRefusal({ accounts: [plain("user_a")], rows: [row("user_a", "hand-mark")], ownersInDatabase: 40, ownersListed: 0 })).toBeNull();
  });

  it("is allowed on a fresh database: nothing to compare against", () => {
    expect(pairingRefusal({ accounts: [marked("user_a")], rows: [], ownersInDatabase: 0, ownersListed: 0 })).toBeNull();
    expect(pairingRefusal({ accounts: [], rows: [], ownersInDatabase: 0, ownersListed: 0 })).toBeNull();
  });

  it("names no account", () => {
    const said = pairingRefusal({ accounts: [marked("user_secret_1")], rows: [row("user_secret_2", "hand-mark")], ownersInDatabase: 5, ownersListed: 0 });
    expect(said).not.toBeNull();
    expect(said).not.toContain("user_");
    expect(said).not.toContain("secret");
  });
});

describe("readMoveOptions: what the script was asked to do", () => {
  it("no option at all is a plain move on the development instance", () => {
    expect(readMoveOptions([])).toEqual({ status: "ok", check: false, production: false, verbose: false, removeUnmarked: false });
  });

  it.each([
    ["--check", { check: true }],
    ["--production", { production: true }],
    ["--verbose", { verbose: true }],
    ["--remove-unmarked", { removeUnmarked: true }],
  ])("%s alone turns on that one thing", (flag, expected) => {
    expect(readMoveOptions([flag])).toEqual({
      status: "ok",
      check: false,
      production: false,
      verbose: false,
      removeUnmarked: false,
      ...expected,
    });
  });

  it("the options combine", () => {
    expect(readMoveOptions(["--check", "--production", "--verbose"])).toEqual({
      status: "ok",
      check: true,
      production: true,
      verbose: true,
      removeUnmarked: false,
    });
    expect(readMoveOptions(["--verbose", "--remove-unmarked", "--production"])).toEqual({
      status: "ok",
      check: false,
      production: true,
      verbose: true,
      removeUnmarked: true,
    });
  });

  it.each(["--chekc", "--Check", "check", "--remove", "--remove-unmarked=1", "-c", "", "--live", "--prune"])(
    "the unknown option %j is refused by name, so a mistyped --check can never become a run that writes",
    (unknown) => {
      const options = readMoveOptions(["--check", unknown]);
      expect(options.status).toBe("refused");
      if (options.status !== "refused") return;
      expect(options.reason).toContain(`Unknown option ${unknown}`);
      expect(options.reason).toContain("--check, --production, --verbose, --remove-unmarked");
      expect(options.reason).toContain("Nothing was read or changed.");
    },
  );

  it("--check with --remove-unmarked is refused: a check never removes anything", () => {
    for (const args of [["--check", "--remove-unmarked"], ["--remove-unmarked", "--verbose", "--check"]]) {
      const options = readMoveOptions(args);
      expect(options.status).toBe("refused");
      if (options.status !== "refused") return;
      expect(options.reason).toContain("--check");
      expect(options.reason).toContain("--remove-unmarked");
      expect(options.reason).toContain("Nothing was read or changed.");
    }
  });

  it("a key or an account id typed where an option goes is never repeated back", () => {
    for (const typed of ["sk_live_made-up-not-a-key", "user_secret_1", "someone@example.com"]) {
      const options = readMoveOptions([typed]);
      expect(options.status).toBe("refused");
      if (options.status !== "refused") return;
      expect(options.reason).not.toContain(typed);
      expect(options.reason).not.toContain("made-up");
      expect(options.reason).not.toContain("user_");
      expect(options.reason).not.toContain("@");
    }
  });

  it("a very long unknown option is cut short and kept on one line", () => {
    const options = readMoveOptions([`--${"x".repeat(200)}\nsecond line`]);
    expect(options.status).toBe("refused");
    if (options.status !== "refused") return;
    expect(options.reason).not.toContain("\n");
    expect(options.reason.length).toBeLessThan(220);
  });
});

describe("classifyClerkKey and keyUse: the wrong Clerk instance is refused before any request", () => {
  it("a development key and a production key are told apart by how they begin", () => {
    expect(classifyClerkKey("sk_test_x")).toBe("development");
    expect(classifyClerkKey("sk_live_x")).toBe("production");
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["an empty text", ""],
    ["a publishable key", "pk_test_x"],
    ["a live publishable key", "pk_live_x"],
    ["the beginning alone", "sk_test_"],
    ["the beginning alone, live", "sk_live_"],
    ["a key with a space in it", "sk_test_x y"],
    ["a key with a space before it", " sk_test_x"],
    ["the blank Vercel hands back for a hidden setting", "[SENSITIVE]"],
    ["capitals", "SK_TEST_x"],
    ["a number", 7],
    ["something else's key", "rk_test_x"],
  ])("%s is no Clerk secret key", (_name, value) => {
    expect(classifyClerkKey(value)).toBeNull();
  });

  it("a development key runs without --production", () => {
    expect(keyUse("development", false)).toEqual({ status: "ok", instance: "development" });
  });

  it("a production key runs only with --production", () => {
    expect(keyUse("production", true)).toEqual({ status: "ok", instance: "production" });
    const refused = keyUse("production", false);
    expect(refused.status).toBe("refused");
    if (refused.status !== "refused") return;
    expect(refused.reason).toContain("--production");
    expect(refused.reason).toContain("Nothing was read or changed.");
  });

  it("--production with a development key is refused", () => {
    const refused = keyUse("development", true);
    expect(refused.status).toBe("refused");
    if (refused.status !== "refused") return;
    expect(refused.reason).toContain("development");
    expect(refused.reason).toContain("Nothing was read or changed.");
  });

  it("no key, or something that is not a Clerk secret key, is refused with or without --production", () => {
    for (const production of [false, true]) {
      const refused = keyUse(null, production);
      expect(refused.status).toBe("refused");
      if (refused.status !== "refused") return;
      expect(refused.reason).toContain("CLERK_SECRET_KEY");
      expect(refused.reason).toContain("Nothing was read or changed.");
    }
  });

  it("no refusal ever holds any part of a key: the guard is handed the key's kind, never the key", () => {
    for (const key of ["sk_live_made-up-not-a-key", "sk_test_made-up-not-a-key", "pk_test_made-up-not-a-key"]) {
      for (const production of [false, true]) {
        const verdict = keyUse(classifyClerkKey(key), production);
        const text = JSON.stringify(verdict);
        expect(text).not.toContain("made-up");
        expect(text).not.toContain("sk_");
        expect(text).not.toContain("pk_");
      }
    }
  });
});

describe("from launch day the old Pro tag gives nothing (Phase 30, D-21, D-22)", () => {
  const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
  const STILL_AHEAD = new Date("2099-01-01T00:00:00.000Z");

  /** A row the early users' script made: the launch moment and nothing else. */
  const earlyRow = (id: string, over: Partial<RecordRow> = {}): RecordRow => ({
    id,
    grantTier: null,
    grantSource: null,
    grantEndsAt: null,
    stripeCustomerId: null,
    foundingLaunchAt: LAUNCH,
    ...over,
  });
  /** The row of an account that carried the old tag, as the early users' script leaves it: the grant ended at the launch moment. */
  const endedRow = (id: string, over: Partial<RecordRow> = {}): RecordRow => row(id, "hand-mark", { grantEndsAt: LAUNCH, foundingLaunchAt: LAUNCH, ...over });
  /** The site owner's own row after the early users' script ran: his grant untouched, and the launch moment beside it. */
  const ownerRowAfter = (id: string, over: Partial<RecordRow> = {}): RecordRow => row(id, "site-owner", { foundingLaunchAt: LAUNCH, ...over });

  describe("launchHeld", () => {
    it("is false for an empty record and for rows that hold no launch moment", () => {
      expect(launchHeld([])).toBe(false);
      expect(launchHeld([row("user_a", "hand-mark"), row("user_owner", "site-owner"), billingRow("user_b")])).toBe(false);
    });

    it("is true as soon as any one row holds a launch moment, whether that moment has come or is still ahead", () => {
      expect(launchHeld([row("user_a", "hand-mark"), earlyRow("user_b")])).toBe(true);
      expect(launchHeld([earlyRow("user_b", { foundingLaunchAt: STILL_AHEAD })])).toBe(true);
      expect(launchHeld([billingRow("user_c", { foundingLaunchAt: LAUNCH })])).toBe(true);
    });
  });

  describe("while no row holds a launch moment, every answer is exactly what it was", () => {
    const accounts = [marked("user_a"), marked("user_new"), owner("user_owner"), plain("user_c"), plain("user_gone")];
    const rows = [row("user_a", "hand-mark"), row("user_owner", "site-owner"), row("user_gone", "hand-mark"), billingRow("user_c")];

    it("the plan, the rows to write and the check hold no count of old tags, and the lines are the ones they always were", () => {
      const plan = planMove(accounts, rows);
      expect(plan).toEqual({ insert: [{ id: "user_new", source: "hand-mark" }], grantOnto: [], alreadyHeld: 2, leftAlone: 0, markGone: 1, removable: ["user_gone"], clearable: [] });
      expect("oldTags" in plan).toBe(false);
      expect(moveRows(plan)).toEqual([{ clerkUserId: "user_new", grantTier: "high", grantSource: "hand-mark", grantEndsAt: null }]);
      const summary = summariseCheck(accounts, rows);
      expect(summary).toEqual({ marked: 3, held: 2, missing: 1, differ: 0, other: 1, gone: 1 });
      expect("oldTags" in summary).toBe(false);
      expect(checkLines(summary)).toHaveLength(5);
      expect(moveLines({ instance: "development", accounts, plan, moved: 1, removed: null, cleared: null })).toHaveLength(3);
      expect(removalRefusal(accounts, rows)).toBeNull();
    });
  });

  describe("planMove with a launch moment held: an account that carries the old tag is never written", () => {
    it.each([
      ["has no row at all (a tag set after launch, or an account never moved)", []],
      ["has a row billing made, with no grant on it", [billingRow("user_tagged")]],
      ["has a row the early users' script made, with no grant on it", [earlyRow("user_tagged")]],
      ["has a row billing made that also holds the launch moment", [billingRow("user_tagged", { foundingLaunchAt: LAUNCH })]],
      ["has its hand-mark grant ended at the launch moment", [endedRow("user_tagged")]],
      ["has its hand-mark grant ended, and a Stripe customer", [endedRow("user_tagged", { stripeCustomerId: "cus_made-up-tagged" })]],
    ] as [string, RecordRow[]][])("a tagged account that %s is not written, and is counted as still carrying the old tag", (_name, own) => {
      // Somebody else's row holds the launch moment: launch day is on the record whatever this account's own row holds.
      const rows = [...own, earlyRow("user_somebody")];
      const plan = planMove([marked("user_tagged"), plain("user_somebody")], rows);
      expect(plan.insert).toEqual([]);
      expect(plan.grantOnto).toEqual([]);
      expect(moveRows(plan)).toEqual([]);
      expect(plan.oldTags).toBe(1);
      expect(plan.alreadyHeld).toBe(0);
      expect(plan.leftAlone).toBe(0);
      expect(plan.removable).toEqual([]);
      expect(plan.clearable).toEqual([]);
    });

    it("moveRows hands back no row whose source is the hand mark's, however many tagged accounts Clerk lists", () => {
      const accounts = [marked("user_a"), marked("user_b"), marked("user_c"), ownerNoMark("user_owner"), plain("user_d")];
      const rows = [endedRow("user_a"), billingRow("user_b"), earlyRow("user_d")];
      const plan = planMove(accounts, rows);
      expect(moveRows(plan)).toEqual([{ clerkUserId: "user_owner", grantTier: "high", grantSource: "site-owner", grantEndsAt: null }]);
      expect(moveRows(plan).some((written) => written.grantSource === "hand-mark")).toBe(false);
      expect(plan.oldTags).toBe(3);
    });

    it("a launch moment that is still ahead stops it just the same: nothing waits for the day to come", () => {
      const plan = planMove([marked("user_tagged")], [earlyRow("user_somebody", { foundingLaunchAt: STILL_AHEAD })]);
      expect(moveRows(plan)).toEqual([]);
      expect(plan.oldTags).toBe(1);
    });

    it("running it again and again writes nothing for a tag: the plan from what a run left is the same plan", () => {
      const accounts = [marked("user_a"), marked("user_b"), owner("user_owner")];
      const rows = [endedRow("user_a"), ownerRowAfter("user_owner")];
      for (let run = 0; run < 3; run += 1) {
        const plan = planMove(accounts, rows);
        expect(moveRows(plan)).toEqual([]);
        expect(plan.alreadyHeld).toBe(1);
        expect(plan.oldTags).toBe(3);
      }
    });

    it("nothing is listed to be removed or cleared, whatever became of a tag: no early user's mark can be taken", () => {
      const accounts = [plain("user_cleared"), plain("user_cleared-paying"), plain("user_early"), ownerNoMark("user_owner")];
      const rows = [
        endedRow("user_cleared"),
        endedRow("user_cleared-paying", { stripeCustomerId: "cus_made-up-paying" }),
        row("user_never-ended", "hand-mark"),
        earlyRow("user_early"),
        ownerRowAfter("user_owner"),
      ];
      const plan = planMove([...accounts, plain("user_never-ended")], rows);
      expect(plan.removable).toEqual([]);
      expect(plan.clearable).toEqual([]);
      expect(plan.markGone).toBe(0);
      expect(plan.oldTags).toBe(0);
    });
  });

  describe("planMove with a launch moment held: the site owner's own account is planned exactly as before (D-21)", () => {
    it("with no row, a row is made with the site owner's source", () => {
      const plan = planMove([owner("user_owner"), plain("user_a")], [earlyRow("user_a")]);
      expect(plan.insert).toEqual([{ id: "user_owner", source: "site-owner" }]);
      expect(moveRows(plan)).toEqual([{ clerkUserId: "user_owner", grantTier: "high", grantSource: "site-owner", grantEndsAt: null }]);
    });

    it("with a row that holds a launch moment and no grant, the grant is written onto it", () => {
      const plan = planMove([ownerNoMark("user_owner")], [earlyRow("user_owner")]);
      expect(plan.grantOnto).toEqual([{ id: "user_owner", source: "site-owner" }]);
      expect(plan.insert).toEqual([]);
      expect(moveRows(plan)).toEqual([{ clerkUserId: "user_owner", grantTier: "high", grantSource: "site-owner", grantEndsAt: null }]);
    });

    it("with a row billing made, holding no launch moment and no grant, the grant is written onto it", () => {
      const plan = planMove([owner("user_owner"), plain("user_a")], [billingRow("user_owner"), earlyRow("user_a")]);
      expect(plan.grantOnto).toEqual([{ id: "user_owner", source: "site-owner" }]);
    });

    it("with his row as it should be, with or without the launch moment on it, it is already held and nothing is written", () => {
      for (const own of [ownerRowAfter("user_owner"), row("user_owner", "site-owner")]) {
        const plan = planMove([owner("user_owner"), plain("user_a")], [own, earlyRow("user_a")]);
        expect(plan.alreadyHeld).toBe(1);
        expect(moveRows(plan)).toEqual([]);
        expect(plan.removable).toEqual([]);
        expect(plan.clearable).toEqual([]);
      }
    });
  });

  describe("the site owner's row is never removable and never clearable (D-21)", () => {
    const listings: [string, (id: string) => ClerkAccount[]][] = [
      ["listed with his role", (id) => [ownerNoMark(id)]],
      ["listed without it", (id) => [plain(id)]],
      ["not listed at all", () => []],
    ];
    const cases = listings.flatMap(([listing, list]) =>
      [true, false].flatMap((moment) =>
        [true, false].map((customer) => ({
          name: `${listing}, ${moment ? "with" : "without"} a launch moment, ${customer ? "with" : "without"} a Stripe customer`,
          list,
          moment,
          customer,
        })),
      ),
    );

    it("there are twelve cases: three listings, with and without a launch moment, with and without a Stripe customer", () => {
      expect(cases).toHaveLength(12);
    });

    it.each(cases)("$name", ({ list, moment, customer }) => {
      const own = row("user_owner", "site-owner", {
        foundingLaunchAt: moment ? LAUNCH : null,
        stripeCustomerId: customer ? "cus_made-up-owner" : null,
      });
      // A hand-mark row of a listed, untagged account beside it: before launch that one may be taken back, his never.
      const rows = [own, row("user_other", "hand-mark")];
      const accounts = [...list("user_owner"), plain("user_other"), marked("user_still-tagged")];
      const plan = planMove(accounts, rows);
      expect(plan.removable).not.toContain("user_owner");
      expect(plan.clearable).not.toContain("user_owner");
      expect(moveRows(plan).filter((written) => written.clerkUserId === "user_owner")).toEqual([]);
      // With a launch moment on the record nothing at all is listed; without one, only the other account's row.
      expect(plan.removable).toEqual(moment ? [] : ["user_other"]);
      expect(plan.clearable).toEqual([]);
    });
  });

  describe("summariseCheck with a launch moment held", () => {
    const accounts = [owner("user_owner"), marked("user_a"), marked("user_b"), marked("user_new-tag"), plain("user_c"), plain("user_d")];
    const rows = [ownerRowAfter("user_owner"), endedRow("user_a"), endedRow("user_b"), earlyRow("user_c"), earlyRow("user_d"), endedRow("user_tag-cleared")];

    it("speaks of the site owner's account alone in its marked, held, missing and differ counts, and counts the tags on their own", () => {
      const summary = summariseCheck(accounts, rows);
      expect(summary).toEqual({ marked: 1, held: 1, missing: 0, differ: 0, other: 5, gone: 0, oldTags: 4 });
      expect(checkFails(summary)).toBe(false);
    });

    it("every row is still counted once", () => {
      const summary = summariseCheck(accounts, rows);
      expect(summary.held + summary.differ + summary.other + summary.gone).toBe(rows.length);
    });

    it("a hand-mark row with an end date is no difference, and a tagged account with no row is not missing", () => {
      const summary = summariseCheck([marked("user_a"), marked("user_no-row"), ownerNoMark("user_owner")], [endedRow("user_a"), ownerRowAfter("user_owner")]);
      expect(summary).toEqual({ marked: 1, held: 1, missing: 0, differ: 0, other: 1, gone: 0, oldTags: 2 });
      expect(checkFails(summary)).toBe(false);
    });

    it("fails when the site owner's row is missing", () => {
      const summary = summariseCheck([ownerNoMark("user_owner"), marked("user_a")], [endedRow("user_a")]);
      expect(summary).toMatchObject({ marked: 1, held: 0, missing: 1, differ: 0 });
      expect(checkFails(summary)).toBe(true);
    });

    it.each([
      ["has an end date", ownerRowAfter("user_owner", { grantEndsAt: SOME_DAY })],
      ["is on the lower tier", ownerRowAfter("user_owner", { grantTier: "low" })],
      ["holds a launch moment and no grant", earlyRow("user_owner")],
      ["was moved as a hand mark and ended with the others", endedRow("user_owner")],
    ])("fails when the site owner's row %s: it would not keep him on the top plan", (_name, own) => {
      const summary = summariseCheck([owner("user_owner"), marked("user_a")], [own, endedRow("user_a")]);
      expect(summary).toMatchObject({ marked: 1, held: 0, missing: 0, differ: 1 });
      expect(checkFails(summary)).toBe(true);
    });

    it("the site owner's row whose role is gone is still counted as gone, and never as a failure", () => {
      const summary = summariseCheck([plain("user_was-owner"), marked("user_a")], [ownerRowAfter("user_was-owner"), endedRow("user_a")]);
      expect(summary).toEqual({ marked: 0, held: 0, missing: 0, differ: 0, other: 1, gone: 1, oldTags: 1 });
      expect(checkFails(summary)).toBe(false);
    });

    it("the site owner's own account is counted among the tags when it carries one too: the count is of every account with the tag", () => {
      expect(summariseCheck([owner("user_owner")], [ownerRowAfter("user_owner")]).oldTags).toBe(1);
      expect(summariseCheck([ownerNoMark("user_owner")], [ownerRowAfter("user_owner")]).oldTags).toBe(0);
    });

    it("the plan and the check agree after launch too: what one would write is what the other calls missing", () => {
      const listed = [ownerNoMark("user_owner"), marked("user_a"), marked("user_b")];
      const record = [endedRow("user_a"), earlyRow("user_c")];
      const plan = planMove(listed, record);
      expect(plan.insert.length).toBe(summariseCheck(listed, record).missing);
      expect(plan.oldTags).toBe(summariseCheck(listed, record).oldTags);
    });
  });

  describe("removalRefusal with a launch moment held: taking back is over", () => {
    const SENTENCE =
      "Refusing to remove anything: launch day is on the record, so no account holds a plan from the old Pro tag any more and there is nothing to take back. Nothing was changed.";

    it("refuses in one fixed sentence when everything else would have let it go ahead", () => {
      const accounts = [marked("user_a"), plain("user_b"), owner("user_owner")];
      const rows = [endedRow("user_a"), endedRow("user_b"), ownerRowAfter("user_owner")];
      expect(removalRefusal(accounts, rows)).toBe(SENTENCE);
      expect(planMove(accounts, rows).removable).toEqual([]);
      expect(planMove(accounts, rows).clearable).toEqual([]);
    });

    it("comes ahead of its other three reasons", () => {
      // Clerk listed nobody; the key and the database do not belong together; the marks look cleared.
      expect(removalRefusal([], [endedRow("user_a")])).toBe(SENTENCE);
      expect(removalRefusal([marked("user_dev_1")], [endedRow("user_a"), ownerRowAfter("user_owner")])).toBe(SENTENCE);
      expect(removalRefusal([plain("user_a"), ownerNoMark("user_owner")], [endedRow("user_a"), ownerRowAfter("user_owner")])).toBe(SENTENCE);
    });

    it("one row holding a launch moment is enough, even one still ahead", () => {
      expect(removalRefusal([marked("user_a"), plain("user_b")], [row("user_b", "hand-mark"), earlyRow("user_c", { foundingLaunchAt: STILL_AHEAD })])).toBe(SENTENCE);
    });

    it("names no account", () => {
      expect(removalRefusal([marked("user_secret_1")], [endedRow("user_secret_1")])).not.toContain("user_");
    });
  });

  describe("moveLines and checkLines with a launch moment held", () => {
    const accounts = [owner("user_secret_1"), marked("user_secret_2"), marked("user_secret_3"), plain("user_secret_4")];
    const rows = [ownerRowAfter("user_secret_1"), endedRow("user_secret_2"), earlyRow("user_secret_4")];

    it("a check's lines, word for word: the launch-day sentences, the count of tags, then the five lines as they are", () => {
      expect(checkLines(summariseCheck(accounts, rows))).toEqual([
        "Launch day is on the record: the old Pro tag in Clerk gives no plan now.",
        "Accounts still carrying the old Pro tag in Clerk: 3. Clearing them is yours to do by hand, and nothing waits for it.",
        "The counts of marked, missing and differing accounts below are of the site owner's own account alone.",
        "marked in Clerk and held in the record: 1 of 1",
        "marked in Clerk but missing from the record: 0",
        "in the record as moved, but the mark is gone from Clerk: 0",
        "record rows that differ from what their mark asks for (tier, end date): 0",
        "rows written by something else, left alone: 2",
      ]);
    });

    it("a run's lines, word for word: the site owner's lines as they are, and one sentence that no plan was given for a tag", () => {
      const plan = planMove(accounts, rows);
      expect(moveLines({ instance: "production", accounts, plan, moved: 0, removed: null, cleared: null })).toEqual([
        "accounts read from Clerk's production instance: 4",
        "marked Pro by hand: 2; the site owner's own: 1",
        "moved this run: 0; already held: 1; left alone (written by something else): 0",
        "Launch day is on the record, so this run gave no plan for the old Pro tag.",
      ]);
    });

    it("when every tag is cleared the count reads none", () => {
      const cleared = [ownerNoMark("user_secret_1"), plain("user_secret_2"), plain("user_secret_3")];
      expect(checkLines(summariseCheck(cleared, rows))[1]).toBe(
        "Accounts still carrying the old Pro tag in Clerk: 0. Clearing them is yours to do by hand, and nothing waits for it.",
      );
    });

    it("no line names an account", () => {
      const lines = [...checkLines(summariseCheck(accounts, rows)), ...moveLines({ instance: "production", accounts, plan: planMove(accounts, rows), moved: 0, removed: null, cleared: null })];
      for (const line of lines) {
        expect(line).not.toContain("user_");
        expect(line).not.toContain("secret");
      }
    });
  });
});

describe("moveLines and checkLines: fixed sentences that hold only counts (D-13)", () => {
  const accounts = [marked("user_secret_1"), owner("user_secret_2"), plain("user_secret_3"), marked("user_secret_1")];
  const rows = [row("user_secret_2", "site-owner"), row("user_secret_9", "hand-mark")];

  it("a move's lines, word for word", () => {
    const plan = planMove(accounts, rows);
    expect(moveLines({ instance: "development", accounts, plan, moved: 1, removed: null, cleared: null })).toEqual([
      "accounts read from Clerk's development instance: 3",
      "marked Pro by hand: 1; the site owner's own: 1",
      "moved this run: 1; already held: 1; left alone (written by something else): 0",
    ]);
  });

  it("a run that was asked to remove says how many it removed, even when that is none", () => {
    const plan = planMove(accounts, rows);
    const lines = moveLines({ instance: "production", accounts, plan, moved: 0, removed: 0, cleared: 0 });
    expect(lines[0]).toBe("accounts read from Clerk's production instance: 3");
    expect(lines[lines.length - 2]).toBe("removed because the mark is gone: 0");
    expect(moveLines({ instance: "production", accounts, plan, moved: 0, removed: 4, cleared: 0 })).toContain("removed because the mark is gone: 4");
  });

  it("a run that was asked to remove also says how many rows it kept with Pro cleared, because the account has a Stripe customer (plan 29-07)", () => {
    const plan = planMove(accounts, rows);
    const lines = moveLines({ instance: "production", accounts, plan, moved: 0, removed: 1, cleared: 2 });
    expect(lines.slice(-2)).toEqual([
      "removed because the mark is gone: 1",
      "Pro cleared and the row kept, because the account has a Stripe customer: 2",
    ]);
    // A run that was not asked to remove says neither.
    const normal = moveLines({ instance: "production", accounts, plan, moved: 0, removed: null, cleared: null });
    expect(normal).toHaveLength(3);
    expect(normal.join("\n")).not.toMatch(/removed|cleared/);
  });

  it("moved counts a grant written onto a row billing made just as it counts a new row (plan 29-07)", () => {
    const paying = [marked("user_paying"), marked("user_new")];
    const plan = planMove(paying, [billingRow("user_paying")]);
    expect(plan.insert.length + plan.grantOnto.length).toBe(2);
    expect(moveLines({ instance: "development", accounts: paying, plan, moved: 2, removed: null, cleared: null })[2]).toBe(
      "moved this run: 2; already held: 0; left alone (written by something else): 0",
    );
  });

  it("moved is the number the database really wrote, not the number planned", () => {
    const plan = planMove(accounts, rows);
    expect(plan.insert.length).toBe(1);
    expect(moveLines({ instance: "development", accounts, plan, moved: 0, removed: null, cleared: null })[2]).toBe(
      "moved this run: 0; already held: 1; left alone (written by something else): 0",
    );
  });

  it("the site owner's account is counted as the site owner's, not as marked by hand", () => {
    const plan = planMove([owner("user_o"), ownerNoMark("user_p"), marked("user_q")], []);
    const lines = moveLines({ instance: "development", accounts: [owner("user_o"), ownerNoMark("user_p"), marked("user_q")], plan, moved: 3, removed: null, cleared: null });
    expect(lines[1]).toBe("marked Pro by hand: 1; the site owner's own: 2");
  });

  it("a check's lines, word for word", () => {
    expect(checkLines(summariseCheck(accounts, rows))).toEqual([
      "marked in Clerk and held in the record: 1 of 2",
      "marked in Clerk but missing from the record: 1",
      "in the record as moved, but the mark is gone from Clerk: 1",
      "record rows that differ from what their mark asks for (tier, end date): 0",
      "rows written by something else, left alone: 0",
    ]);
  });

  it("an empty instance reads as noughts, not as an error", () => {
    expect(checkLines(summariseCheck([], []))).toEqual([
      "marked in Clerk and held in the record: 0 of 0",
      "marked in Clerk but missing from the record: 0",
      "in the record as moved, but the mark is gone from Clerk: 0",
      "record rows that differ from what their mark asks for (tier, end date): 0",
      "rows written by something else, left alone: 0",
    ]);
  });

  it("no line names an account: with ids user_secret_1 and user_secret_2 nothing printed contains user_", () => {
    const plan = planMove(accounts, rows);
    const lines = [
      ...moveLines({ instance: "development", accounts, plan, moved: 1, removed: null, cleared: null }),
      ...moveLines({ instance: "production", accounts, plan, moved: 1, removed: 1, cleared: 1 }),
      ...checkLines(summariseCheck(accounts, rows)),
    ];
    for (const line of lines) {
      expect(line).not.toContain("user_");
      expect(line).not.toContain("secret");
      expect(line).not.toContain("@");
    }
  });

  it("every line is its fixed words with only numbers changing", () => {
    const plan = planMove(accounts, rows);
    const lines = [
      ...moveLines({ instance: "development", accounts, plan, moved: 1, removed: 2, cleared: 3 }),
      ...checkLines(summariseCheck(accounts, rows)),
    ];
    const shapes = lines.map((line) => line.replace(/\d+/g, "#"));
    expect(shapes).toEqual([
      "accounts read from Clerk's development instance: #",
      "marked Pro by hand: #; the site owner's own: #",
      "moved this run: #; already held: #; left alone (written by something else): #",
      "removed because the mark is gone: #",
      "Pro cleared and the row kept, because the account has a Stripe customer: #",
      "marked in Clerk and held in the record: # of #",
      "marked in Clerk but missing from the record: #",
      "in the record as moved, but the mark is gone from Clerk: #",
      "record rows that differ from what their mark asks for (tier, end date): #",
      "rows written by something else, left alone: #",
    ]);
  });
});

describe("scrubForPrint: what --verbose may show of an error's own words", () => {
  it("an account id is taken out", () => {
    expect(scrubForPrint("no such user user_2abcDEF123 here")).toBe("no such user <account> here");
    expect(scrubForPrint("user_secret_1 and user_secret_2")).toBe("<account> and <account>");
  });

  it("a Clerk key and its tail are taken out, development or production", () => {
    expect(scrubForPrint("bad key sk_test_made-up-not-a-key.")).not.toContain("made-up");
    expect(scrubForPrint("bad key sk_test_made-up-not-a-key")).toBe("bad key <key>");
    expect(scrubForPrint("Authorization: Bearer sk_live_made-up-not-a-key")).toBe("Authorization: Bearer <key>");
    expect(scrubForPrint("pk_test_made-up-not-a-key")).toBe("<key>");
  });

  it("a Postgres connection string is taken out whole, name, password and host", () => {
    const text = 'connect failed: postgresql://owner:made-up-password@ep-made-up-123.us-east-2.aws.neon.tech/neondb?sslmode=require now';
    expect(scrubForPrint(text)).toBe("connect failed: <connection string> now");
    expect(scrubForPrint("postgres://a:b@localhost:5432/x")).toBe("<connection string>");
  });

  it("an email address is taken out", () => {
    expect(scrubForPrint("user someone@example.com was not found")).toBe("user <email> was not found");
    expect(scrubForPrint("first.last+tag@mail.example.co.uk")).toBe("<email>");
  });

  it("a database host on its own is taken out", () => {
    expect(scrubForPrint("getaddrinfo ENOTFOUND ep-made-up-123.us-east-2.aws.neon.tech")).toBe("getaddrinfo ENOTFOUND <host>");
  });

  it("several in one message are all taken out, and nothing of them is left", () => {
    const scrubbed = scrubForPrint(
      "user_secret_1 (someone@example.com) with sk_live_made-up-not-a-key on postgres://owner:made-up-password@ep-made-up-123.neon.tech/db",
    );
    for (const left of ["user_", "secret", "someone", "example", "sk_", "made-up", "postgres", "neon", "owner", "@"]) {
      expect(scrubbed).not.toContain(left);
    }
  });

  it("a bare database endpoint id, with no host after it, is taken out (review IN-02)", () => {
    expect(scrubForPrint("could not reach ep-made-up-123 just now")).toBe("could not reach <host> just now");
    expect(scrubForPrint("endpoint ep-cool-darkness-a1b2c3d4-pooler is down")).toBe("endpoint <host> is down");
  });

  it("anything shaped like name:password@host is taken out whole, even with no postgres:// in front (review IN-02)", () => {
    expect(scrubForPrint("neon says: owner:made-up-password@somewhere.example.org/db failed")).toBe("neon says: <connection string> failed");
    expect(scrubForPrint("owner:made-up-password@10.0.0.1:5432")).toBe("<connection string>");
  });

  it("the driver's own 'Connection string:' error never shows what came after it, whatever it looked like (review IN-02)", () => {
    expect(scrubForPrint("Invalid URL. Connection string: made-up-pasted-string-with-no-scheme")).toBe("Invalid URL. Connection string: <connection string>");
    expect(scrubForPrint("Connection string:\nmade-up-second-line")).toBe("Connection string: <connection string>");
  });

  it("a database role named in an authentication error is taken out (review IN-02)", () => {
    expect(scrubForPrint('password authentication failed for user "made_up_owner"')).toBe("password authentication failed for user <role>");
    expect(scrubForPrint('role "made_up_owner" does not exist')).toBe("role <role> does not exist");
  });

  it("an ordinary message is left as it was", () => {
    expect(scrubForPrint('relation "account_entitlements" does not exist')).toBe('relation "account_entitlements" does not exist');
    expect(scrubForPrint("")).toBe("");
  });
});

describe("failureLine: what the script says when it could not finish", () => {
  class MadeUpError extends Error {
    constructor(
      message: string,
      readonly code?: string,
      readonly status?: number,
    ) {
      super(message);
      this.name = "MadeUpError";
    }
  }

  it("says the error's kind and code, and not its own words", () => {
    const line = failureLine(new MadeUpError("user_secret_1 someone@example.com", "42P01"), false);
    expect(line).toBe("Could not finish (MadeUpError, code 42P01). Run again with --verbose to see the message.");
  });

  it("says the kind alone when the error carries no code", () => {
    expect(failureLine(new MadeUpError("anything"), false)).toBe(
      "Could not finish (MadeUpError). Run again with --verbose to see the message.",
    );
    expect(failureLine(new Error("anything"), false)).toBe("Could not finish (Error). Run again with --verbose to see the message.");
  });

  it("falls back on a web answer's number when there is no code", () => {
    expect(failureLine(new MadeUpError("anything", undefined, 401), false)).toBe(
      "Could not finish (MadeUpError, code 401). Run again with --verbose to see the message.",
    );
  });

  it("something thrown that is no error at all still gets one fixed line", () => {
    expect(failureLine("user_secret_1", false)).toBe("Could not finish (string). Run again with --verbose to see the message.");
    expect(failureLine(null, false)).toBe("Could not finish (object). Run again with --verbose to see the message.");
  });

  it("a code that is not a short plain code is never printed", () => {
    const line = failureLine(new MadeUpError("anything", "user_secret_1 someone@example.com"), false);
    expect(line).toBe("Could not finish (MadeUpError). Run again with --verbose to see the message.");
  });

  it("Clerk asking the script to slow down gets its own fixed sentence", () => {
    const line = failureLine(new MadeUpError("Too Many Requests", undefined, 429), false);
    expect(line).toBe("Clerk asked this script to slow down (too many requests at once). Run it again in a minute: running it again is always safe.");
    expect(failureLine(new MadeUpError("Too Many Requests", undefined, 429), true)).toBe(line);
  });

  it("--verbose adds the error's own words, scrubbed", () => {
    const error = new MadeUpError("no user user_secret_1 (someone@example.com) for sk_test_made-up-not-a-key", "resource_missing");
    const line = failureLine(error, true);
    expect(line).toBe("Could not finish (MadeUpError, code resource_missing): no user <account> (<email>) for <key>");
    expect(line).not.toContain("secret");
    expect(line).not.toContain("made-up");
  });

  it("--verbose hides every part of a database address an error carries, on every shape of it (review IN-02)", () => {
    const shapes = [
      "bad url. Connection string: made-up-pasted-with-no-scheme",
      "getaddrinfo ENOTFOUND ep-made-up-123",
      "password authentication failed for user \"made_up_owner\"",
      "connect failed owner:made-up-password@ep-made-up-123-pooler.us-east-2.aws.neon.tech:5432/neondb",
    ];
    for (const shape of shapes) {
      const line = failureLine(new Error(shape), true);
      for (const left of ["made-up", "made_up", "ep-", "neon"]) expect(line, `${shape} -> ${line}`).not.toContain(left);
    }
  });

  it("--verbose on something that is no error prints it scrubbed too", () => {
    expect(failureLine("user_secret_1 failed", true)).toBe("Could not finish (string): <account> failed");
  });
});

describe("the move's rules reach nothing but the mark reader's type and the tier table", () => {
  it("its only imports are ./hand-mark (a type) and ./tier-table", () => {
    const stripped = stripComments(SOURCE);
    const imports = [...stripped.matchAll(/(?:^|\n)\s*import\s+([^;]*?)\s+from\s+["']([^"']+)["']/g)];
    expect(imports.map((found) => found[2]).sort()).toEqual(["./hand-mark", "./tier-table"]);
    const fromHandMark = imports.find((found) => found[2] === "./hand-mark");
    expect(fromHandMark?.[1].replace(/\s+/g, " ")).toBe("type { ClerkAccount }");
    expect(stripped).not.toMatch(/\bimport\s*\(/);
    expect(stripped).not.toMatch(/\brequire\s*\(/);
  });

  it("it names no database, no Clerk package and no file access", () => {
    expect(stripComments(SOURCE)).not.toMatch(/drizzle|@clerk|node:|db\/client|db\/schema|process\.env|readFile/);
  });

  it("it never says what the old mark looked like: that is the mark reader's file alone", () => {
    const stripped = stripComments(SOURCE);
    expect(stripped).not.toMatch(/\bpublicMetadata\b|\bpublic_metadata\b/);
    expect(stripped).not.toMatch(/\bplan\s*:\s*["']pro["']/);
    expect(stripped).not.toMatch(/\bmetadata\s*\??\.\s*plan\b/);
    expect(stripped).not.toMatch(/["']pro["']/);
  });
});
