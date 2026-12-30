/**
 * The list of addresses and the founder's command that makes it (Phase 31, plan 31-04; T-31-31, T-31-32, T-31-33). Every
 * account here is made up, at example.com, and the Clerk client is a made-up one: nothing in this file reaches Clerk.
 */
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it, vi } from "vitest";
import { listAccountEmailsCommand } from "@/scripts/list-account-emails";
import {
  ACCOUNTS_A_PAGE,
  AccountListRefusal,
  accountEmails,
  countLines,
  emailCsv,
  listEveryAccount,
  listFailureLine,
  readListOptions,
  type AccountsClient,
  type ListedAccount,
} from "./account-list";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

const account = (id: string, emailAddress: string): ListedAccount => ({ id, primaryEmailAddressId: `${id}-main`, emailAddresses: [{ id: `${id}-main`, emailAddress }] });
const people = (count: number): ListedAccount[] => Array.from({ length: count }, (_, at) => account(`person-${at}`, `person-${at}@example.com`));

/** A made-up client that hands out these accounts a page at a time. */
function clientWith(accounts: readonly ListedAccount[], totalCount: number | undefined = accounts.length) {
  const getUserList = vi.fn<AccountsClient["users"]["getUserList"]>(async ({ limit, offset }) => ({ data: accounts.slice(offset, offset + limit), totalCount }));
  return { users: { getUserList } };
}

describe("one address for each account", () => {
  it("takes the primary address, in lower case", () => {
    const two: ListedAccount = {
      id: "two",
      primaryEmailAddressId: "second",
      emailAddresses: [
        { id: "first", emailAddress: "old@example.com" },
        { id: "second", emailAddress: "New.Shaper@Example.com" },
      ],
    };
    expect(accountEmails([two])).toEqual({ addresses: ["new.shaper@example.com"], accounts: 1, kept: 1, without: 0, repeats: 0 });
  });

  it("keeps each address once, and counts what it leaves out", () => {
    const list = accountEmails([
      account("a", "a@example.com"),
      account("b", "A@example.com"),
      account("c", "c@example.com"),
      { id: "d", primaryEmailAddressId: null, emailAddresses: [{ id: "x", emailAddress: "d@example.com" }] },
      { id: "e", primaryEmailAddressId: "gone", emailAddresses: [] },
      account("f", ""),
    ]);
    expect(list).toEqual({ addresses: ["a@example.com", "c@example.com"], accounts: 6, kept: 2, without: 3, repeats: 1 });
    expect(list.kept + list.without + list.repeats).toBe(list.accounts);
  });

  it.each([
    ["a comma", "a,b@example.com"],
    ["a quote mark", '"a"@example.com'],
    ["a line break", "a@example.com\nb@example.com"],
    ["a return", "a@example.com\r"],
    ["a space", "a b@example.com"],
  ])("leaves out an address with %s", (_name, address) => {
    expect(accountEmails([account("a", address)])).toMatchObject({ addresses: [], without: 1 });
  });
});

describe("the file", () => {
  it("is a first line reading email, then an address a line, each ended the same way", () => {
    expect(emailCsv(["a@example.com", "b@example.com"])).toBe("email\na@example.com\nb@example.com\n");
    expect(emailCsv([])).toBe("email\n");
  });
});

describe("reading every account", () => {
  it("reads three pages, the last one short, asks for no fourth, and then reads them all once more", async () => {
    const accounts = people(ACCOUNTS_A_PAGE * 2 + 7);
    const client = clientWith(accounts);
    expect(await listEveryAccount(client)).toEqual(accounts);
    expect(client.users.getUserList.mock.calls.map(([page]) => page.offset)).toEqual([0, ACCOUNTS_A_PAGE, ACCOUNTS_A_PAGE * 2, 0, ACCOUNTS_A_PAGE, ACCOUNTS_A_PAGE * 2]);
  });

  it("asks for a fourth page when the third was full", async () => {
    const client = clientWith(people(ACCOUNTS_A_PAGE * 3));
    expect(await listEveryAccount(client)).toHaveLength(ACCOUNTS_A_PAGE * 3);
    expect(client.users.getUserList).toHaveBeenCalledTimes(4 * 2);
  });

  it("keeps nothing of a person but the address", async () => {
    const more = { ...account("a", "a@example.com"), firstName: "Made", passwordEnabled: true, privateMetadata: { note: "made up" } };
    expect(await listEveryAccount(clientWith([more]))).toEqual([account("a", "a@example.com")]);
  });

  it("refuses a list that is not whole, or whose total did not come", async () => {
    await expect(listEveryAccount(clientWith(people(5), 6))).rejects.toThrow(AccountListRefusal);
    const silent: AccountsClient = { users: { getUserList: async () => ({ data: people(2) }) } };
    await expect(listEveryAccount(silent)).rejects.toThrow(AccountListRefusal);
  });

  describe("when accounts come and go while the pages are read", () => {
    /** 600 accounts, two pages. `change` runs on the made-up account store straight after the call of that number. */
    function changing(afterCall: number, change: (store: ListedAccount[]) => void) {
      const store = people(600);
      let calls = 0;
      const client: AccountsClient = {
        users: {
          getUserList: async ({ limit, offset }) => {
            const answer = { data: store.slice(offset, offset + limit), totalCount: store.length };
            calls += 1;
            if (calls === afterCall) change(store);
            return answer;
          },
        },
      };
      return client;
    }
    const leaves = (store: ListedAccount[]) => void store.splice(3, 1);
    const joins = (store: ListedAccount[]) => void store.push(account("new", "new@example.com"));

    it.each([
      ["one leaves after the first page, which pushes another off the second", 1, leaves],
      ["one leaves and one joins after the first page, so the total never moves", 1, (store: ListedAccount[]) => (leaves(store), joins(store))],
      ["one joins after the first page", 1, joins],
      ["one leaves between the two readings", 2, leaves],
      ["one leaves and one joins between the two readings", 2, (store: ListedAccount[]) => (leaves(store), joins(store))],
      ["one leaves while the second reading is under way", 3, leaves],
    ])("refuses: %s", async (_name, afterCall, change) => {
      await expect(listEveryAccount(changing(afterCall, change))).rejects.toThrow("The accounts changed while they were being read");
    });

    it("nobody leaves or joins: all 600 are on the list", async () => {
      expect(await listEveryAccount(changing(1, () => {}))).toHaveLength(600);
    });
  });

  it("stops when every page comes back full for ever", async () => {
    const endless: AccountsClient = { users: { getUserList: async () => ({ data: people(ACCOUNTS_A_PAGE), totalCount: 1 }) } };
    await expect(listEveryAccount(endless)).rejects.toThrow("full pages");
  });
});

describe("the options", () => {
  it("reads the three it takes", () => {
    expect(readListOptions(["--check"])).toEqual({ status: "ok", check: true, production: false, out: null });
    expect(readListOptions(["--production", "--out", "list.csv"])).toEqual({ status: "ok", check: false, production: true, out: "list.csv" });
  });

  it.each([
    ["no place to write to", []],
    ["--production alone", ["--production"]],
    ["--out with nothing after it", ["--out"]],
    ["--out with an option after it", ["--out", "--check"]],
    ["--out twice", ["--out", "a.csv", "--out", "b.csv"]],
    ["a mistyped --check", ["--chekc", "--out", "a.csv"]],
  ])("refuses %s", (_name, args) => {
    expect(readListOptions(args)).toMatchObject({ status: "refused", reason: expect.stringMatching(/Nothing was read\.$/) });
  });

  it("does not say back what was typed", () => {
    expect(JSON.stringify(readListOptions(["somebody@example.com"]))).not.toContain("example.com");
  });
});

/* -- the command, with a made-up client ------------------------------------------------------------ */

const FOLDERS: string[] = [];
function newFolder(): string {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), "account-list-")));
  FOLDERS.push(folder);
  return folder;
}
afterAll(() => {
  for (const folder of FOLDERS) rmSync(folder, { recursive: true, force: true });
});

/** Made-up keys that only begin the way a real one does, put together here so no whole one is written anywhere. */
const madeUpKey = (kind: "test" | "live") => ["sk", kind, "a-made-up-key-for-this-test"].join("_");
const PRODUCTION = { CLERK_SECRET_KEY: madeUpKey("live") };
const DEVELOPMENT = { CLERK_SECRET_KEY: madeUpKey("test") };
const ACCOUNTS = [account("a", "a@example.com"), account("b", "A@example.com"), account("c", "c@example.com"), account("d", "")];

/** Runs the command, and says whether it ever asked for a client. */
async function run(args: readonly string[], env: Record<string, string | undefined>, client: AccountsClient = clientWith(ACCOUNTS)) {
  const clientFor = vi.fn<(key: string) => Promise<AccountsClient>>(async () => client);
  const answer = await listAccountEmailsCommand(args, env, clientFor);
  // Whatever happened, no address and no part of a key is ever printed.
  expect(answer.lines.join("\n")).not.toMatch(/@|made-up-key/);
  return { ...answer, asked: clientFor.mock.calls.map(([key]) => key) };
}

describe("the founder's command", () => {
  const counts = countLines(accountEmails(ACCOUNTS));

  it("the four counts read as plain lines", () => {
    expect(counts).toEqual(["Accounts read: 4", "Addresses on the list: 2", "Accounts left out, with no address to use: 1", "Accounts left out, with an address already on the list: 1"]);
  });

  it("with --check it prints the counts and writes nothing, even beside --out", async () => {
    const out = join(newFolder(), "list.csv");
    for (const args of [["--check", "--production"], ["--check", "--production", "--out", out]]) {
      const { exitCode, lines } = await run(args, PRODUCTION);
      expect(exitCode).toBe(0);
      expect(lines).toEqual(["Clerk instance: production", ...counts, "This was a look: nothing was written."]);
    }
    expect(existsSync(out)).toBe(false);
  });

  it("without it, it writes the file for its owner alone, and prints the same counts and the file's place", async () => {
    const out = join(newFolder(), "list.csv");
    const { exitCode, lines } = await run(["--production", "--out", out], PRODUCTION);
    expect(exitCode).toBe(0);
    expect(lines).toEqual(["Clerk instance: production", ...counts, `Written: ${out}`, "Delete that file once Resend has the list."]);
    expect(readFileSync(out, "utf8")).toBe("email\na@example.com\nc@example.com\n");
    expect(statSync(out).mode & 0o777).toBe(0o600);
  });

  it("takes the key from the founder's file, and never from the shell when a file is named", async () => {
    const file = join(newFolder(), "settings");
    writeFileSync(file, `CLERK_SECRET_KEY=${madeUpKey("live")}\nANOTHER_SETTING=left alone\n`);
    const answer = await run(["--check", "--production"], { LIST_ENV_FILE: file, ...DEVELOPMENT });
    expect(answer.exitCode).toBe(0);
    expect(answer.asked).toEqual([madeUpKey("live")]);
    expect(process.env.ANOTHER_SETTING).toBeUndefined();

    writeFileSync(file, "ANOTHER_SETTING=left alone\n");
    for (const LIST_ENV_FILE of [file, `${file}-not-there`]) {
      const refused = await run(["--check"], { LIST_ENV_FILE, ...DEVELOPMENT });
      expect(refused).toMatchObject({ exitCode: 1, lines: ["CLERK_SECRET_KEY did not reach this command. Nothing was read."], asked: [] });
    }
  });

  it("refuses, asking Clerk nothing: no key, a key that is not one, and a key for the other instance", async () => {
    for (const [args, env] of [
      [["--check"], {}],
      [["--check"], { CLERK_SECRET_KEY: "not-a-key" }],
      [["--check"], PRODUCTION],
      [["--check", "--production"], DEVELOPMENT],
    ] as const) {
      const { exitCode, lines, asked } = await run(args, env);
      expect(exitCode).toBe(1);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain("Nothing was read");
      expect(asked).toEqual([]);
    }
  });

  it("refuses, asking Clerk nothing: no --out, a place in the project, a file already there, a folder that is not", async () => {
    const there = join(newFolder(), "list.csv");
    writeFileSync(there, "already here\n");
    const inside = join(REPO_ROOT, "list.csv");
    for (const [args, said] of [
      [[], "--out <file>"],
      [["--out", inside], "inside the project"],
      [["--out", `${newFolder()}/a-link/../list.csv`], "without .. in it"],
      [["--out", there], "already a file"],
      [["--out", join(newFolder(), "no-folder", "list.csv")], "is not there"],
    ] as const) {
      const { exitCode, lines, asked } = await run(["--production", ...args], PRODUCTION);
      expect(exitCode).toBe(1);
      expect(lines[0]).toContain(said);
      expect(asked).toEqual([]);
    }
    expect(existsSync(inside)).toBe(false);
    expect(readFileSync(there, "utf8")).toBe("already here\n");
  });

  it("on a failure it writes nothing and says the kind, never the words", async () => {
    const out = join(newFolder(), "list.csv");
    const failing: AccountsClient = {
      users: {
        getUserList: async () => {
          throw Object.assign(new Error("somebody@example.com was not found"), { status: 500 });
        },
      },
    };
    const { exitCode, lines } = await run(["--production", "--out", out], PRODUCTION, failing);
    expect(exitCode).toBe(1);
    expect(lines).toEqual(["Could not finish (Error, code 500). No list was written."]);
    expect(existsSync(out)).toBe(false);
  });

  it("says a slow-down, a refused key and a list that is not whole in plain words", () => {
    expect(listFailureLine({ status: 429 })).toContain("slow down");
    expect(listFailureLine({ status: 401 })).toContain("did not accept the key");
    expect(listFailureLine(new AccountListRefusal("Not whole."))).toBe("Not whole. No list was written.");
    expect(listFailureLine("somebody@example.com")).toBe("Could not finish (an error). No list was written.");
  });
});
