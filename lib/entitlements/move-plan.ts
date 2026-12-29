/**
 * The rules of the move (Phase 25, D-08 to D-15): which accounts the founder's script copies into the app's own
 * account record, which rows it leaves exactly as they are, which it may remove when he asks, what its check counts,
 * and what it is allowed to print.
 *
 * `scripts/move-hand-marks.ts` only fetches (the accounts from Clerk, the rows from the database), calls these
 * functions, and writes what they say. Everything that decides who keeps Pro at go-live is here, where it is tested
 * without Clerk or a database.
 *
 * The rules, in plain words:
 *
 * - An account marked Pro by hand is written as the high tier with no end date, saying it came from a hand mark (D-08).
 *   The site owner's own account is written the same way, saying it is the site owner's (D-10), whether or not it also
 *   carries the Pro mark.
 * - An account whose row already holds a grant, or any part of one, is never written again, whatever the row holds
 *   (D-11). A row the move did not write, or one whose tier or end date something else changed, is counted as left alone.
 * - A row that holds NO grant at all is a row billing made (Phase 29): the account has pressed Choose, so it has a
 *   Stripe customer, and nobody has given it a plan. A marked account with such a row has the grant written ONTO that
 *   row, so a hand-marked shaper who looked at paying before the move ran still keeps Pro. Billing's columns are never
 *   part of what is written.
 * - A normal run never removes anything. Pro may be taken back only when the founder asks, and only from a row the move
 *   wrote from a hand mark whose account Clerk listed this run without any mark (D-15). An account Clerk did not list
 *   is never touched: not listed is not the same as unmarked. The site owner's row is never touched.
 * - Taking Pro back is done one of two ways, by one fact about the row (Phase 29, plan 29-07). A row with no Stripe
 *   customer holds nothing but the grant, and is removed. A row WITH a Stripe customer also holds what Stripe said of
 *   the shaper's plan, so it is kept and only its grant is cleared: removing it would cut a paying shaper off from the
 *   plan they pay for.
 * - Everything printed is a fixed sentence holding counts (D-13). No id, name, email, key or address is ever printed.
 * - From launch day the old Pro tag gives nothing (Phase 30, that phase's D-22: everyone signed up before launch gets
 *   the same deal). A row can also hold the launch moment, the mark that makes an account an early user, and as soon as
 *   any row holds one: an account that carries the tag is never written, whatever its row holds, so a tag left in
 *   Clerk can never hand the top plan back; nothing is listed to be removed or cleared, because removing a row would
 *   take an early user's mark with it; and the check speaks of the site owner's account alone, with the accounts still
 *   carrying the tag counted on a line of their own. The site owner's own account is planned, written and checked
 *   exactly as before (Phase 30, D-21). None of this waits for a tag to be cleared. While no row holds a launch moment,
 *   every answer here is exactly what it was.
 *
 * Pure on purpose: it imports the account's type from `./hand-mark` and two types from the tier table, and nothing
 * else. It never says what the old mark looked like; that is `./hand-mark`'s alone.
 */

import type { ClerkAccount } from "./hand-mark";
import type { GrantSource, TierId } from "./tier-table";

/** Where a row the move writes says it came from, for an account marked Pro by hand. */
export const HAND_MARK_SOURCE: GrantSource = "hand-mark";

/** Where a row the move writes says it came from, for the site owner's own account. */
export const SITE_OWNER_SOURCE: GrantSource = "site-owner";

/** The tier every moved account is written on: exactly what a hand-marked account has today. */
const MOVED_TIER: TierId = "high";

/** One row of the account record, as far as the move reads it. */
export interface RecordRow {
  id: string;
  grantTier: string | null;
  grantSource: string | null;
  grantEndsAt: Date | null;
  /** The account's customer at Stripe (Phase 29), or null. A row that has one holds billing's facts beside the grant. */
  stripeCustomerId: string | null;
  /** The launch moment (Phase 30), or null: the mark that makes an account an early user. Never written by the move. */
  foundingLaunchAt: Date | null;
}

/** What one run of the move would do. */
export interface MovePlan {
  /** Marked accounts with no row yet: these are written. */
  insert: { id: string; source: GrantSource }[];
  /** Marked accounts whose row exists and holds no grant at all (a row billing made): the grant is written onto that row. */
  grantOnto: { id: string; source: GrantSource }[];
  /** Marked accounts whose row is exactly what their mark asks for. */
  alreadyHeld: number;
  /** Marked accounts whose row differs (another source, tier or end date). Never touched. */
  leftAlone: number;
  /** Rows the move wrote whose account carries no mark any more, or was not listed. Never removed by a normal run. */
  markGone: number;
  /**
   * The ids of the rows `--remove-unmarked` may delete: written from a hand mark, on an account Clerk listed this run
   * without the mark, and with no Stripe customer.
   */
  removable: string[];
  /**
   * The ids of the rows `--remove-unmarked` clears the grant on and keeps: the same rows, but with a Stripe customer.
   * Never in `removable` as well.
   */
  clearable: string[];
  /**
   * Only when the record holds a launch moment (Phase 30, D-22): how many listed accounts still carry the old Pro tag
   * in Clerk. None of them is written. Absent while no row holds a launch moment.
   */
  oldTags?: number;
}

/** What the check found. Every row is counted once, under `held`, `differ`, `other` or `gone`. */
export interface CheckSummary {
  /** Accounts carrying a mark in Clerk (the Pro mark, or the site owner's role). */
  marked: number;
  /** Marked accounts whose row keeps them Pro and says the source their mark asks for. */
  held: number;
  /** Marked accounts with no row at all. A failure: they would lose Pro at the deploy. */
  missing: number;
  /** Marked accounts whose row would not keep them Pro (not the high tier, or an end date). A failure. */
  differ: number;
  /** Rows left alone that are no failure: written by something else, or keeping a marked account Pro under another source. */
  other: number;
  /** Rows the move wrote whose account carries no mark any more. Counted, never a failure (D-15). */
  gone: number;
  /**
   * Only when the record holds a launch moment (Phase 30, D-22): how many listed accounts still carry the old Pro tag
   * in Clerk. Counted, never a failure: clearing them is the founder's own hand, and nothing waits for it. The five
   * counts above are then of the site owner's account alone, with every other row under `other`. Absent while no row
   * holds a launch moment.
   */
  oldTags?: number;
}

/** The source the move would write for an account, or null for an account that carries no mark. */
function wantedSource(account: ClerkAccount): GrantSource | null {
  if (account.siteOwner) return SITE_OWNER_SOURCE;
  return account.handMark !== null ? HAND_MARK_SOURCE : null;
}

/** True when a row keeps its account Pro today and for good: the high tier, with no end date. */
export function keepsPro(row: RecordRow): boolean {
  return row.grantTier === MOVED_TIER && row.grantEndsAt === null;
}

/** True for a row that holds no grant at all: no tier, no source and no end date. Any one of the three makes it somebody's. */
function holdsNoGrant(row: RecordRow): boolean {
  return row.grantTier === null && row.grantSource === null && row.grantEndsAt === null;
}

/** True for a row the move itself wrote, by what the row says of its source. */
function isMovedRow(row: RecordRow): boolean {
  return row.grantSource === HAND_MARK_SOURCE || row.grantSource === SITE_OWNER_SOURCE;
}

/**
 * True as soon as any row of the record holds a launch moment (Phase 30, D-22), whether that moment has come or is
 * still ahead. From then on the old Pro tag gives nothing: the early users' script sets the launch moment and ends the
 * plans the tag gave in one write, and this script must never hand one back. Anything but a plain null counts as a
 * moment: when in doubt, nothing is given for a tag.
 */
export function launchHeld(rows: readonly RecordRow[]): boolean {
  return rows.some((row) => row.foundingLaunchAt !== null);
}

/** How many of these accounts still carry the old Pro tag in Clerk, the site owner's own included when it carries one. */
function tagsCarried(accounts: readonly ClerkAccount[]): number {
  return accounts.filter((account) => account.handMark !== null).length;
}

/**
 * Each account once, in the order first seen. Listing a page at a time while somebody signs up can hand the same
 * account back twice; when the two reads disagree, the account keeps every mark either read showed, so a half-read can
 * only ever keep Pro, never take it away.
 */
function uniqueAccounts(accounts: readonly ClerkAccount[]): ClerkAccount[] {
  const byId = new Map<string, ClerkAccount>();
  for (const account of accounts) {
    const seen = byId.get(account.id);
    byId.set(
      account.id,
      seen === undefined
        ? { id: account.id, handMark: account.handMark, siteOwner: account.siteOwner }
        : { id: account.id, handMark: seen.handMark ?? account.handMark, siteOwner: seen.siteOwner || account.siteOwner },
    );
  }
  return [...byId.values()];
}

/** The rows by account id. The record's primary key already makes each id appear once. */
function rowsById(rows: readonly RecordRow[]): Map<string, RecordRow> {
  return new Map(rows.map((row) => [row.id, row]));
}

/**
 * Decides what one run does, from the accounts Clerk listed and the rows the record holds. It changes nothing itself.
 * The script's one insert writes onto a row that exists only where that row holds no grant at all, and its delete and
 * its update each test the row's Stripe customer again, so these lists say what a run is asked to do: the database's
 * own rules, not this plan, are what make overwriting a grant or deleting a paying shaper's row impossible.
 *
 * With a launch moment on the record (Phase 30, D-22) it plans the site owner's own account and nothing else: no
 * account is written for a tag, and `removable` and `clearable` are always empty.
 */
export function planMove(accounts: readonly ClerkAccount[], rows: readonly RecordRow[]): MovePlan {
  const byId = rowsById(rows);
  const plan: MovePlan = { insert: [], grantOnto: [], alreadyHeld: 0, leftAlone: 0, markGone: 0, removable: [], clearable: [] };
  const markedIds = new Set<string>();
  const listedIds = new Set<string>();
  const unique = uniqueAccounts(accounts);
  // Phase 30 (D-22): launch day is on the record, so the old Pro tag gives nothing and nothing is taken back.
  const afterLaunch = launchHeld(rows);
  if (afterLaunch) plan.oldTags = tagsCarried(unique);

  for (const account of unique) {
    listedIds.add(account.id);
    const wanted = wantedSource(account);
    if (wanted === null) continue;
    // A tagged account is never written from launch day on, whatever its row holds: no row, a row with no grant on
    // it, or a grant that ended. Only the site owner's own account is still planned.
    if (afterLaunch && wanted === HAND_MARK_SOURCE) continue;
    markedIds.add(account.id);
    const row = byId.get(account.id);
    if (row === undefined) plan.insert.push({ id: account.id, source: wanted });
    else if (holdsNoGrant(row)) plan.grantOnto.push({ id: account.id, source: wanted });
    else if (row.grantSource === wanted && keepsPro(row)) plan.alreadyHeld += 1;
    else plan.leftAlone += 1;
  }

  for (const row of byId.values()) {
    if (markedIds.has(row.id) || !isMovedRow(row)) continue;
    // From launch day a row from the old tag is history: its grant ended with everyone's, and the row holds an early
    // user's mark. It is never counted as a mark gone and never listed to be removed or cleared.
    if (afterLaunch && row.grantSource === HAND_MARK_SOURCE) continue;
    plan.markGone += 1;
    // Pro may only ever be taken back from a row written from a hand mark, the site owner's row never, and only when
    // Clerk listed that account THIS run and listed it without the mark. "Not in the list" is not "the mark is gone": a
    // list that came back short, or a key beside the wrong database, would otherwise take Pro from accounts that still
    // carry the mark (review WR-01). An account that really left Clerk already lost its row through the user.deleted webhook.
    if (row.grantSource !== HAND_MARK_SOURCE || !listedIds.has(row.id)) continue;
    // A row with a Stripe customer also holds the shaper's paid plan, so it is kept and only its grant is cleared.
    // Anything but a plain null counts as a customer: when in doubt the row is kept.
    if (row.stripeCustomerId === null) plan.removable.push(row.id);
    else plan.clearable.push(row.id);
  }

  return plan;
}

/**
 * The rows a plan writes: the high tier, no end date, and where the grant came from. One list for both kinds, a new
 * row and a grant written onto a row billing made, because the script's one statement decides which it is for each
 * account at the moment it writes. Nothing of billing's is ever in it.
 */
export function moveRows(plan: MovePlan): {
  clerkUserId: string;
  grantTier: TierId;
  grantSource: GrantSource;
  grantEndsAt: null;
}[] {
  return [...plan.insert, ...plan.grantOnto].map(({ id, source }) => ({
    clerkUserId: id,
    grantTier: MOVED_TIER,
    grantSource: source,
    grantEndsAt: null,
  }));
}

/**
 * Reads the move back: every marked account against its row, and every other row counted once. Changes nothing. With a
 * launch moment on the record (Phase 30, D-22) the marked accounts are the site owner's alone, a row from the old tag
 * is counted under `other` whatever its end date, and the accounts still carrying the tag are counted in `oldTags`.
 */
export function summariseCheck(accounts: readonly ClerkAccount[], rows: readonly RecordRow[]): CheckSummary {
  const byId = rowsById(rows);
  const summary: CheckSummary = { marked: 0, held: 0, missing: 0, differ: 0, other: 0, gone: 0 };
  const markedIds = new Set<string>();
  const unique = uniqueAccounts(accounts);
  // Phase 30 (D-22): with launch day on the record the tag asks for nothing, so only the site owner's account is checked.
  const afterLaunch = launchHeld(rows);
  if (afterLaunch) summary.oldTags = tagsCarried(unique);

  for (const account of unique) {
    const wanted = wantedSource(account);
    if (wanted === null) continue;
    if (afterLaunch && wanted === HAND_MARK_SOURCE) continue;
    markedIds.add(account.id);
    summary.marked += 1;
    const row = byId.get(account.id);
    if (row === undefined) summary.missing += 1;
    else if (!keepsPro(row)) summary.differ += 1;
    else if (row.grantSource === wanted) summary.held += 1;
    else summary.other += 1;
  }

  for (const row of byId.values()) {
    if (markedIds.has(row.id)) continue;
    // From launch day a row from the old tag is left alone like any other: its ended grant is no difference.
    if (isMovedRow(row) && !(afterLaunch && row.grantSource === HAND_MARK_SOURCE)) summary.gone += 1;
    else summary.other += 1;
  }

  return summary;
}

/**
 * True when the check must end in failure: a marked account is missing from the record, or its row would not keep it
 * Pro. With a launch moment on the record that is the site owner's account alone: a tag still in Clerk never fails it.
 */
export function checkFails(summary: CheckSummary): boolean {
  return summary.missing > 0 || summary.differ > 0;
}

/**
 * Why a `--remove-unmarked` run must not remove anything, or null when it may go ahead. Three signs that the accounts
 * and the record do not belong together, or that the marks have been cleared, any of which would make every moved
 * account look unmarked: Clerk listed no account at all; not one account in the record is an account Clerk listed (a
 * development key beside the real database, say); or hand-mark rows exist and not one listed account still carries the
 * hand mark, which is what the record looks like on the day the old marks are cleared from Clerk (Phase 32) and would
 * take Pro from everyone and lose the only list of who was marked (review WR-03). No reason names an account.
 *
 * Ahead of all three (Phase 30, D-22): with a launch moment on the record, taking back is over. Every plan the old tag
 * gave ended at the launch moment, and removing a row would take an early user's mark with it.
 */
export function removalRefusal(accounts: readonly ClerkAccount[], rows: readonly RecordRow[]): string | null {
  if (launchHeld(rows)) {
    return "Refusing to remove anything: launch day is on the record, so no account holds a plan from the old Pro tag any more and there is nothing to take back. Nothing was changed.";
  }
  if (accounts.length === 0) {
    return "Refusing to remove anything: Clerk listed no account at all, so every moved account would look unmarked. Nothing was changed.";
  }
  if (rows.length === 0) return null;
  const listed = new Set(accounts.map((account) => account.id));
  if (!rows.some((row) => listed.has(row.id))) {
    return "Refusing to remove anything: not one account in the record is an account this Clerk instance listed, so the Clerk key and the database do not belong together. Nothing was changed.";
  }
  const handMarkRows = rows.some((row) => row.grantSource === HAND_MARK_SOURCE);
  if (handMarkRows && !accounts.some((account) => account.handMark !== null)) {
    return "Refusing to remove anything: not one account Clerk listed still carries the hand mark, so the marks look cleared and this would take Pro from everyone. Nothing was changed.";
  }
  return null;
}

/**
 * Why the list of accounts cannot be trusted, or null when it is whole. Clerk's list is read a page at a time by offset,
 * so an account deleted while the pages are read moves every later account up one place and the one at the next page's
 * edge is never read; a marked account skipped that way would not be moved, and the read-back, which reuses the same
 * list, would still print `missing: 0`. Clerk answers its total with every page, so the number of distinct accounts read
 * must equal it. Running again is always safe. No reason names an account (review WR-02).
 */
export function listingRefusal(accounts: readonly ClerkAccount[], totalCount: number | undefined): string | null {
  if (typeof totalCount === "number" && Number.isFinite(totalCount) && uniqueAccounts(accounts).length === totalCount) return null;
  return "Refusing to go on: Clerk's list of accounts changed while it was being read, or its total did not arrive, so the accounts were not read whole. Nothing was changed. Run it again: running it again is always safe.";
}

/**
 * Why a production run must stop, or null. The site owner's own account must be among the accounts Clerk lists (D-10);
 * a production run that finds no account with the site owner's role has read the wrong instance, or a list that came
 * back wrong, and would print a green `held 0 of 0`. A development run is never refused for it.
 */
export function siteOwnerRefusal(accounts: readonly ClerkAccount[], production: boolean): string | null {
  if (!production || accounts.some((account) => account.siteOwner)) return null;
  return "Refusing to go on: not one account Clerk listed carries the site owner's role, and on production the site owner's own account must be there. Nothing was changed.";
}

/**
 * Why a run must not go on at all, or null when the Clerk key and the database look like they belong together. A key
 * for one Clerk instance beside the database of another would make every account in the record look unmarked, and a
 * normal run would then write that instance's own accounts into the wrong record. The proof is any one listed account
 * the database knows: it owns a board (a count the script reads, `ownersListed`) or already has a row in the record.
 * A database that holds nothing yet (no boards, no rows) has nothing to compare and is allowed. Counts only: the
 * script reads how many distinct owners the boards have and how many of those are listed accounts, never who. No
 * reason names an account.
 */
export function pairingRefusal(input: {
  accounts: readonly ClerkAccount[];
  rows: readonly RecordRow[];
  /** How many distinct accounts own a saved board in the database. */
  ownersInDatabase: number;
  /** How many of those are accounts Clerk listed this run. */
  ownersListed: number;
}): string | null {
  if (input.ownersInDatabase === 0 && input.rows.length === 0) return null;
  if (input.ownersListed > 0) return null;
  const listed = new Set(input.accounts.map((account) => account.id));
  if (input.rows.some((row) => listed.has(row.id))) return null;
  return "Refusing to go on: not one account this Clerk instance listed has a board or a record in this database, so the Clerk key and the database do not belong together. Nothing was changed.";
}

/** What the script was asked to do, or why it refuses before doing anything. */
export type MoveOptions =
  | { status: "ok"; check: boolean; production: boolean; verbose: boolean; removeUnmarked: boolean }
  | { status: "refused"; reason: string };

const KNOWN_OPTIONS = ["--check", "--production", "--verbose", "--remove-unmarked"];

/**
 * Reads the script's command-line options. It knows exactly `--check` (read only), `--production` (allow the production
 * Clerk instance's key), `--verbose` (show a failure's own words, scrubbed) and `--remove-unmarked` (D-15: take Pro
 * back from accounts whose hand mark is gone). Anything else is refused by name, so a mistyped `--check` can never
 * become a run that writes. `--check` never removes anything, so it is refused beside `--remove-unmarked`.
 */
export function readMoveOptions(args: readonly string[]): MoveOptions {
  const unknown = args.find((arg) => !KNOWN_OPTIONS.includes(arg));
  if (unknown !== undefined) {
    const repeated = scrubForPrint(unknown).replace(/\s+/g, " ").slice(0, 40);
    return {
      status: "refused",
      reason: `Unknown option ${repeated}. This script knows only ${KNOWN_OPTIONS.join(", ")}. Nothing was read or changed.`,
    };
  }
  const check = args.includes("--check");
  const production = args.includes("--production");
  const verbose = args.includes("--verbose");
  const removeUnmarked = args.includes("--remove-unmarked");
  if (check && removeUnmarked) {
    return {
      status: "refused",
      reason:
        "--check only reads and never removes anything, so it can't be combined with --remove-unmarked: run --remove-unmarked on its own, then --check. Nothing was read or changed.",
    };
  }
  return { status: "ok", check, production, verbose, removeUnmarked };
}

/** Which of Clerk's two instances a secret key belongs to. */
export type ClerkInstance = "development" | "production";

/**
 * Says which Clerk instance a secret key belongs to, by how it begins: `sk_test_` is the development instance,
 * `sk_live_` is production. Anything else is null: nothing, an empty text, a publishable key, the blank Vercel hands
 * back for a hidden setting, a key with a space in or around it. The key itself is never part of the answer.
 */
export function classifyClerkKey(key: unknown): ClerkInstance | null {
  if (typeof key !== "string") return null;
  const kinds: readonly { prefix: string; instance: ClerkInstance }[] = [
    { prefix: "sk_test_", instance: "development" },
    { prefix: "sk_live_", instance: "production" },
  ];
  for (const { prefix, instance } of kinds) {
    if (key.startsWith(prefix) && /^\S+$/.test(key.slice(prefix.length))) return instance;
  }
  return null;
}

/** Whether a key of this kind may be used on this run, or why not. */
export type KeyUseVerdict = { status: "ok"; instance: ClerkInstance } | { status: "refused"; reason: string };

/**
 * The production instance's key is refused unless `--production` was given, and `--production` is refused with a
 * development key, so neither a production key in the wrong place nor a stray `--production` can do anything by
 * accident. Nothing in Phase 25 passes `--production`. It is handed the key's kind and never the key, so no reason can
 * hold any part of one.
 */
export function keyUse(keyClass: ClerkInstance | null, production: boolean): KeyUseVerdict {
  if (keyClass === null) {
    return {
      status: "refused",
      reason: "CLERK_SECRET_KEY did not reach this script, or is not a Clerk secret key. Nothing was read or changed.",
    };
  }
  if (keyClass === "production" && !production) {
    return {
      status: "refused",
      reason:
        "This is the production Clerk instance's key. Nothing was read or changed. A production run needs --production, and only the founder runs it.",
    };
  }
  if (keyClass === "development" && production) {
    return {
      status: "refused",
      reason: "--production was given but the key is the development instance's. Nothing was read or changed.",
    };
  }
  return { status: "ok", instance: keyClass };
}

/**
 * What a run that may write prints once it is done: fixed sentences with counts. `moved`, `removed` and `cleared` are
 * what the database really wrote, removed and cleared, not what was planned; `removed` and `cleared` are null on a run
 * that was not asked to take Pro back. `moved` counts a grant written onto a row billing made as it counts a new row.
 */
export function moveLines(input: {
  instance: ClerkInstance;
  accounts: readonly ClerkAccount[];
  plan: MovePlan;
  moved: number;
  removed: number | null;
  cleared: number | null;
}): string[] {
  const unique = uniqueAccounts(input.accounts);
  const siteOwners = unique.filter((account) => wantedSource(account) === SITE_OWNER_SOURCE).length;
  const handMarked = unique.filter((account) => wantedSource(account) === HAND_MARK_SOURCE).length;
  const lines = [
    `accounts read from Clerk's ${input.instance} instance: ${unique.length}`,
    `marked Pro by hand: ${handMarked}; the site owner's own: ${siteOwners}`,
    `moved this run: ${input.moved}; already held: ${input.plan.alreadyHeld}; left alone (written by something else): ${input.plan.leftAlone}`,
  ];
  if (input.removed !== null) lines.push(`removed because the mark is gone: ${input.removed}`);
  if (input.cleared !== null) lines.push(`Pro cleared and the row kept, because the account has a Stripe customer: ${input.cleared}`);
  if (input.plan.oldTags !== undefined) lines.push("Launch day is on the record, so this run gave no plan for the old Pro tag.");
  return lines;
}

/**
 * What the check prints: five fixed sentences with counts. It never says which account a count is about. With a launch
 * moment on the record (Phase 30, D-22) three sentences come first: that the old Pro tag gives no plan now, how many
 * accounts still carry it, and that the counts after them are of the site owner's own account.
 */
export function checkLines(summary: CheckSummary): string[] {
  const launchDay =
    summary.oldTags === undefined
      ? []
      : [
          "Launch day is on the record: the old Pro tag in Clerk gives no plan now.",
          `Accounts still carrying the old Pro tag in Clerk: ${summary.oldTags}. Clearing them is yours to do by hand, and nothing waits for it.`,
          "The counts of marked, missing and differing accounts below are of the site owner's own account alone.",
        ];
  return [
    ...launchDay,
    `marked in Clerk and held in the record: ${summary.held} of ${summary.marked}`,
    `marked in Clerk but missing from the record: ${summary.missing}`,
    `in the record as moved, but the mark is gone from Clerk: ${summary.gone}`,
    `record rows that differ from what their mark asks for (tier, end date): ${summary.differ}`,
    `rows written by something else, left alone: ${summary.other}`,
  ];
}

/**
 * Takes out of a text anything that could identify a shaper or open a door: everything the Neon driver prints after
 * `Connection string:` (whatever it looks like), a Postgres connection string (name, password and host together) with
 * or without its `postgres://` start, a Clerk key and its tail, a Clerk account id, an email address, a database host
 * or a bare endpoint id (`ep-…`), and a database role named in an error. Every word of an error that `--verbose` shows
 * goes through here first.
 */
export function scrubForPrint(text: string): string {
  return text
    .replace(/Connection string:[\s\S]*/i, "Connection string: <connection string>")
    .replace(/postgres(?:ql)?:\/\/\S+/gi, "<connection string>")
    .replace(/\S+:\S+@\S+/g, "<connection string>")
    .replace(/\b[sp]k_(?:test|live)_[^\s"'<>]*/g, "<key>")
    .replace(/\buser_[A-Za-z0-9_]+/g, "<account>")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<email>")
    .replace(/\b[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.neon\.tech\b/g, "<host>")
    .replace(/\bep-[a-z0-9-]+/gi, "<host>")
    .replace(/\b(user|role)\s+"[^"]*"/gi, "$1 <role>");
}

/** A short plain code off an error (`42P01`, `ENOTFOUND`, a web answer's number), or null when it carries none fit to print. */
function printableCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const carried = error as { code?: unknown; status?: unknown };
  for (const raw of [carried.code, carried.status]) {
    if (typeof raw !== "string" && typeof raw !== "number") continue;
    const code = String(raw);
    if (/^[A-Za-z0-9_.-]{1,40}$/.test(code) && scrubForPrint(code) === code) return code;
  }
  return null;
}

/**
 * The one line the script prints when it could not finish: the error's kind and its code, never its own words, which
 * can hold a host, an id or an address. Clerk asking the script to slow down (a web answer numbered 429) gets its own
 * sentence. With `--verbose` the error's words follow, scrubbed.
 */
export function failureLine(error: unknown, verbose: boolean): string {
  if (typeof error === "object" && error !== null && (error as { status?: unknown }).status === 429) {
    return "Clerk asked this script to slow down (too many requests at once). Run it again in a minute: running it again is always safe.";
  }
  const name = error instanceof Error && /^[A-Za-z0-9_]{1,60}$/.test(error.name) ? error.name : error instanceof Error ? "Error" : typeof error;
  const code = printableCode(error);
  const kind = code === null ? name : `${name}, code ${code}`;
  if (verbose) return `Could not finish (${kind}): ${scrubForPrint(error instanceof Error ? error.message : String(error))}`;
  return `Could not finish (${kind}). Run again with --verbose to see the message.`;
}
