/**
 * The list of addresses the thank-you email goes to (Phase 31, plan 31-04; D-04, D-14): one address for each account,
 * and nothing else about anybody. `scripts/list-account-emails.ts` is the founder's command. It hands its Clerk client in
 * here and writes what comes back.
 *
 * - The address is the account's primary one, in lower case, and each address stands once.
 * - What is said aloud is four counts. No function here puts an address in a sentence.
 * - The file is one column. An address that could break it is left out and counted.
 * - The accounts are read whole or not at all: somebody who deletes their account while the pages are read could push
 *   another off the list unseen. So they are read twice, and there is a list only when both readings hold the same ones.
 *
 * Pure: the client is handed in, so nothing here reaches Clerk, a file or a setting by itself.
 */

/** The most accounts Clerk hands back in one page. */
export const ACCOUNTS_A_PAGE = 500;

/** A stop for the paging: far more accounts than the site has, so reaching it means the list was mis-read. */
const MOST_PAGES = 400;

/** An account, as far as the list needs one. */
export interface ListedAccount {
  id: string;
  primaryEmailAddressId: string | null;
  emailAddresses: readonly { id: string; emailAddress: string }[];
}

/** The one thing asked of Clerk's client. */
export interface AccountsClient {
  users: {
    getUserList(page: { limit: number; offset: number; orderBy: "+created_at" }): Promise<{ data: readonly ListedAccount[]; totalCount?: number }>;
  };
}

/** Why there is no list, as one plain sentence with no address in it. */
export class AccountListRefusal extends Error {
  override name = "AccountListRefusal";
}

/** Every account, read twice from the first page to the last. Both readings must hold the same accounts. */
export async function listEveryAccount(client: AccountsClient): Promise<ListedAccount[]> {
  const first = await readOnce(client);
  const second = await readOnce(client);
  if (first.size !== second.size || [...second.keys()].some((id) => !first.has(id))) throw notWhole();
  return [...second.values()];
}

const notWhole = () => new AccountListRefusal("The accounts changed while they were being read, so the list is not whole. Run it again.");

/** One reading, a page at a time, oldest first, until a page comes back short. Every page must give the same total. */
async function readOnce(client: AccountsClient): Promise<Map<string, ListedAccount>> {
  const accounts = new Map<string, ListedAccount>();
  let total: number | undefined;
  for (let page = 0; page < MOST_PAGES; page += 1) {
    const { data, totalCount } = await client.users.getUserList({ limit: ACCOUNTS_A_PAGE, offset: page * ACCOUNTS_A_PAGE, orderBy: "+created_at" });
    if (page === 0) total = totalCount;
    if (total === undefined || totalCount !== total) throw notWhole();
    for (const { id, primaryEmailAddressId, emailAddresses } of data) {
      accounts.set(id, { id, primaryEmailAddressId, emailAddresses: emailAddresses.map((one) => ({ id: one.id, emailAddress: one.emailAddress })) });
    }
    if (data.length >= ACCOUNTS_A_PAGE) continue;
    if (accounts.size !== total) throw notWhole();
    return accounts;
  }
  throw new AccountListRefusal("Clerk kept handing back full pages, so the accounts could not be read whole.");
}

export interface AccountEmails {
  addresses: string[];
  /** How many accounts were read. The other three add up to it. */
  accounts: number;
  kept: number;
  /** Accounts with no primary address, or with one that would break the file. */
  without: number;
  /** Accounts whose address another account already gave. */
  repeats: number;
}

/** A comma, a quote mark, a line break or any other space: none belongs in an address, and each could break the file. */
const BREAKS_THE_FILE = /[",\s]/;

function primaryAddress({ primaryEmailAddressId, emailAddresses }: ListedAccount): string | null {
  const address = emailAddresses.find((one) => one.id === primaryEmailAddressId)?.emailAddress.toLowerCase();
  return address === undefined || address === "" || BREAKS_THE_FILE.test(address) ? null : address;
}

/** One address for each account, each once, and the four counts. */
export function accountEmails(accounts: readonly ListedAccount[]): AccountEmails {
  const found = accounts.map(primaryAddress).filter((address) => address !== null);
  const addresses = [...new Set(found)];
  return { addresses, accounts: accounts.length, kept: addresses.length, without: accounts.length - found.length, repeats: found.length - addresses.length };
}

/** The file: a first line reading `email`, then an address a line. */
export function emailCsv(addresses: readonly string[]): string {
  return ["email", ...addresses].map((line) => `${line}\n`).join("");
}

/** The four counts, a line each. */
export function countLines({ accounts, kept, without, repeats }: AccountEmails): string[] {
  return [
    `Accounts read: ${accounts}`,
    `Addresses on the list: ${kept}`,
    `Accounts left out, with no address to use: ${without}`,
    `Accounts left out, with an address already on the list: ${repeats}`,
  ];
}

export type ListOptions = { status: "ok"; check: boolean; production: boolean; out: string | null } | { status: "refused"; reason: string };

/**
 * The command's options: `--check` (counts only, nothing written), `--out <file>` (needed to write) and `--production`.
 * Anything else is refused, so a mistyped `--check` can never become a run that writes.
 */
export function readListOptions(args: readonly string[]): ListOptions {
  const refused = (reason: string): ListOptions => ({ status: "refused", reason: `${reason} Nothing was read.` });
  const flags = new Set<string>();
  let out: string | null = null;
  for (let at = 0; at < args.length; at += 1) {
    const arg = args[at];
    if (arg === "--check" || arg === "--production") {
      flags.add(arg);
    } else if (arg === "--out" && out === null) {
      const place = args[(at += 1)];
      if (place === undefined || place === "" || place.startsWith("--")) return refused("--out needs a file after it.");
      out = place;
    } else {
      // What was typed is not said back: it could be an address or a key put in the wrong place.
      return refused("This command takes --check, --out <file> and --production, and nothing else.");
    }
  }
  const check = flags.has("--check");
  if (!check && out === null) return refused("Say where the list goes with --out <file>, or look first with --check.");
  return { status: "ok", check, production: flags.has("--production"), out };
}

/** What is said when the list could not be made: the kind of failure and never its own words, which could hold an address. */
export function listFailureLine(error: unknown): string {
  if (error instanceof AccountListRefusal) return `${error.message} No list was written.`;
  const status = typeof error === "object" && error !== null ? (error as { status?: unknown }).status : undefined;
  if (status === 429) return "Clerk asked this command to slow down. Run it again in a minute. No list was written.";
  if (status === 401 || status === 403) return "Clerk did not accept the key. No list was written.";
  const kind = error instanceof Error && /^[A-Za-z]{1,60}$/.test(error.name) ? error.name : "an error";
  return `Could not finish (${kind}${typeof status === "number" ? `, code ${status}` : ""}). No list was written.`;
}
