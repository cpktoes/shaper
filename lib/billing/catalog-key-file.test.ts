import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STEPS_BACK_REASON } from "../../scripts/build-launch-email";
import { catalogueCommand } from "../../scripts/stripe-catalog";
import { KEY_FILE_SETTING, keyFileEnding, keyFromFile, placeRefusal, typedPath } from "./catalog-key-file";
import { STRIPE_KEY_ENV } from "./stripe-catalog";

/**
 * The founder's key file for the one live run of the Stripe catalogue command (Phase 32, D-03, D-04, T-32-03, T-32-04): where
 * it may be, what it may hold, and that it goes away after. The rules are tested on plain text and plain facts; the command
 * itself is then run on made-up files in a folder of its own, with a made-up key and no way to Stripe.
 */

// Made-up keys, put together when the test runs so no file holds anything shaped like a real one.
const LIVE = ["sk", "live", "madeup"].join("_");
const TEST = ["sk", "test", "madeup"].join("_");

const ONE_LINE = "The key file must hold one line and nothing else: STRIPE_SECRET_KEY= with the key after it. Nothing was read or changed.";

describe("placeRefusal: where the key file may be", () => {
  const fine = { stepsBack: false, insideCheckout: false, there: true, plainFile: true };

  it("a plain file outside every checkout is fine", () => {
    expect(placeRefusal(fine)).toBeNull();
  });

  it("a place with .. in it is refused first, in the house's own sentence", () => {
    expect(placeRefusal({ stepsBack: true, insideCheckout: true, there: false, plainFile: false })).toBe(`${STEPS_BACK_REASON} Nothing was read or changed.`);
  });

  it("a file inside a checkout is refused, and says where to keep it", () => {
    expect(placeRefusal({ ...fine, insideCheckout: true })).toMatch(/inside the project.*outside.*Downloads folder/);
  });

  it("a file that is not there, and a folder or a link, are refused", () => {
    expect(placeRefusal({ ...fine, there: false, plainFile: false })).toMatch(/not there/);
    expect(placeRefusal({ ...fine, plainFile: false })).toMatch(/plain file/);
  });
});

describe("keyFromFile: one line, the key, and nothing else", () => {
  it.each([
    ["plain", `${STRIPE_KEY_ENV}=${LIVE}`],
    ["with a line break after it", `${STRIPE_KEY_ENV}=${LIVE}\n`],
    ["with blank lines around it", `\n  \n${STRIPE_KEY_ENV}=${LIVE}\r\n\n`],
    ["in double quotes", `${STRIPE_KEY_ENV}="${LIVE}"\n`],
    ["in single quotes", `${STRIPE_KEY_ENV}='${LIVE}'\n`],
  ])("reads the key %s", (_name, text) => {
    expect(keyFromFile(text)).toEqual({ status: "ok", key: LIVE });
  });

  it.each([
    ["a second setting after it", `${STRIPE_KEY_ENV}=${LIVE}\nDATABASE_URL=postgres://madeup.example/db\n`],
    ["a second setting before it", `DATABASE_URL=postgres://madeup.example/db\n${STRIPE_KEY_ENV}=${LIVE}\n`],
    ["only another setting", "DATABASE_URL=postgres://madeup.example/db\n"],
    ["the key twice", `${STRIPE_KEY_ENV}=${LIVE}\n${STRIPE_KEY_ENV}=${LIVE}\n`],
    ["a note beside it", `# my key\n${STRIPE_KEY_ENV}=${LIVE}\n`],
    ["the key with no name", `${LIVE}\n`],
    ["a longer name", `X${STRIPE_KEY_ENV}=${LIVE}\n`],
    ["nothing", ""],
    ["blank lines only", "\n\n"],
  ])("%s is refused, and no line of the file is repeated", (_name, text) => {
    expect(keyFromFile(text)).toEqual({ status: "refused", reason: ONE_LINE });
  });

  it.each([
    ["nothing after the name", ""],
    ["a word that is no key", "madeup-word"],
    ["a publishable key", ["pk", "live", "madeup"].join("_")],
    ["a key with a space in it", `${LIVE} madeup`],
    ["a quote on one side only", `"${LIVE}`],
  ])("%s is refused as no Stripe secret key, and never repeated", (_name, value) => {
    const answer = keyFromFile(`${STRIPE_KEY_ENV}=${value}\n`);
    expect(answer.status === "refused" && answer.reason).toMatch(/is not a Stripe secret key.*Nothing was read or changed\.$/);
    expect(answer.status === "refused" && answer.reason).not.toContain("madeup");
  });
});

describe("keyFileEnding: when the file goes away", () => {
  it("only after a live run that ended as expected", () => {
    expect(keyFileEnding("live", true)).toBe("delete");
    expect(keyFileEnding("live", false)).toBe("leave and say how");
    expect(keyFileEnding("test", true)).toBe("leave");
    expect(keyFileEnding("test", false)).toBe("leave");
  });
});

describe("typedPath: a place as it can be typed after rm", () => {
  it("is short from the home folder, whole anywhere else, and in quotes where the terminal would split it", () => {
    expect(typedPath("/Users/someone/Downloads/key.txt", "/Users/someone")).toBe("~/Downloads/key.txt");
    expect(typedPath("/Users/someone-else/key.txt", "/Users/someone")).toBe("/Users/someone-else/key.txt");
    expect(typedPath("/tmp/key.txt", undefined)).toBe("/tmp/key.txt");
    expect(typedPath("/Users/someone/My Files/it's; rm -rf x", "/Users/someone")).toBe("'/Users/someone/My Files/it'\\''s; rm -rf x'");
  });
});

describe("the command and the key file, on made-up files", () => {
  const said: string[] = [];
  let folder = "";
  let file = "";
  /** The keys a client was asked for. Every client here fails at its first request, so nothing gets further. */
  const keys: string[] = [];
  const stripeFor = async (key: string) => {
    keys.push(key);
    return { accounts: { retrieveCurrent: async () => Promise.reject(new Error("stopped here by the test")) } } as unknown as Stripe;
  };

  beforeEach(() => {
    said.length = 0;
    keys.length = 0;
    folder = mkdtempSync(join(tmpdir(), "catalogue-key-"));
    file = join(folder, "key.txt");
    vi.spyOn(console, "log").mockImplementation((line: string) => void said.push(line));
    vi.spyOn(console, "error").mockImplementation((line: string) => void said.push(line));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(folder, { recursive: true, force: true });
  });

  /** Runs the command with only the file named, plus any other settings given. */
  const run = (args: string[], settings: Record<string, string> = {}) =>
    catalogueCommand(args, { HOME: folder, [KEY_FILE_SETTING]: file, ...settings }, stripeFor);

  it("a live run with no file named is refused before Stripe, whatever key is in the shell", async () => {
    for (const shell of [{}, { [STRIPE_KEY_ENV]: LIVE }, { [STRIPE_KEY_ENV]: TEST }]) {
      said.length = 0;
      expect(await catalogueCommand(["--live", "--account", "acct_1"], shell, stripeFor)).toBe(1);
      expect(said).toEqual(["A live run takes its key only from a small file you write yourself, named by CATALOG_ENV_FILE. Nothing was read or changed."]);
    }
    expect(keys).toEqual([]);
  });

  it("with the file named, its key is used and the one in the shell is not", async () => {
    writeFileSync(file, `${STRIPE_KEY_ENV}=${LIVE}\n`);
    await run(["--live", "--account", "acct_1"], { [STRIPE_KEY_ENV]: TEST });
    expect(keys).toEqual([LIVE]);
    expect(said[0]).toBe("key: sk_live (live mode)");
    expect(said.join("\n")).not.toContain("madeup");
  });

  it("the file's key is judged like any other: live without --live, and --live with a test key", async () => {
    writeFileSync(file, `${STRIPE_KEY_ENV}=${LIVE}\n`);
    expect(await run([])).toBe(1);
    expect(said[0]).toMatch(/^This is a live Stripe key\./);
    said.length = 0;
    writeFileSync(file, `${STRIPE_KEY_ENV}=${TEST}\n`);
    expect(await run(["--live", "--account", "acct_1"])).toBe(1);
    expect(said).toEqual(["--live was given but the key is a test key. Nothing was read or changed."]);
    expect(keys).toEqual([]);
    expect(existsSync(file)).toBe(true);
  });

  it("a file with another setting in it is refused, kept, never quoted, and no line offers to delete it", async () => {
    const text = `${STRIPE_KEY_ENV}=${LIVE}\nDATABASE_URL=postgres://madeup.example/db\n`;
    writeFileSync(file, text);
    expect(await run(["--live", "--account", "acct_1"])).toBe(1);
    expect(said).toEqual([ONE_LINE]);
    expect(keys).toEqual([]);
    expect(readFileSync(file, "utf8")).toBe(text);
  });

  it("a file inside a checkout, one that is not there, a link, a folder and a place with .. are refused before Stripe", async () => {
    writeFileSync(file, `${STRIPE_KEY_ENV}=${LIVE}\n`);
    const link = join(folder, "link.txt");
    symlinkSync(file, link);
    for (const [place, words] of [
      [link, /plain file/],
      [folder, /plain file/],
      [join(folder, "none.txt"), /not there/],
      [`${folder}/a/../key.txt`, /without \.\. in it/],
    ] as const) {
      said.length = 0;
      expect(await run(["--live", "--account", "acct_1"], { [KEY_FILE_SETTING]: place })).toBe(1);
      expect(said).toHaveLength(1);
      expect(said[0]).toMatch(words);
    }
    mkdirSync(join(folder, ".git"));
    said.length = 0;
    expect(await run(["--live", "--account", "acct_1"])).toBe(1);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/inside the project/);
    expect(keys).toEqual([]);
    expect(existsSync(file)).toBe(true);
  });

  it("a live run that could not finish leaves the file, and gives the one line that deletes it", async () => {
    writeFileSync(file, `${STRIPE_KEY_ENV}=${LIVE}\n`);
    expect(await run(["--live", "--account", "acct_1"])).toBe(1);
    expect(said.at(-1)).toBe("The key file is still there for the next run. To delete it: rm ~/key.txt");
    expect(existsSync(file)).toBe(true);
  });

  it("a practice key in the file is used the same way, and the file is neither deleted nor spoken of", async () => {
    writeFileSync(file, `${STRIPE_KEY_ENV}=${TEST}\n`);
    expect(await run(["--check"])).toBe(1);
    expect(keys).toEqual([TEST]);
    expect(said.join("\n")).not.toMatch(/key file/);
    expect(existsSync(file)).toBe(true);
  });

  it("with no file named and no key, the sentence is the one it has always been", async () => {
    expect(await catalogueCommand([], {}, stripeFor)).toBe(1);
    expect(said).toEqual([
      "No STRIPE_SECRET_KEY reached this script. Run it as: npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts",
    ]);
  });
});

describe("the rules' own file", () => {
  it("imports only the price list's rules for a key: nothing that reads a disk, and nothing of Stripe's", () => {
    const source = readFileSync(fileURLToPath(new URL("./catalog-key-file.ts", import.meta.url)), "utf8");
    expect([...source.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((match) => match[1])).toEqual(["./stripe-catalog"]);
    expect(source).not.toMatch(/\bprocess\./);
  });
});
