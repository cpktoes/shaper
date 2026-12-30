import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_DEV_PORT,
  HIDDEN_SIGNING_VALUE,
  LOCAL_SITTING_ENV,
  LONG_LINE_LEFT_OUT,
  NPM_DEV_SCRIPT,
  NPM_START_SCRIPT,
  PRINT_SECRET_ARGS,
  START_LINE_FROM_VERCEL,
  STRIPE_WEBHOOK_PATH,
  TOOL_HOME_PLACE,
  type DevChild,
  type DevEnv,
  type DevForwardDeps,
  devPortFrom,
  devServerEnv,
  forwardAddress,
  hideSigningValues,
  lineHider,
  listenArgs,
  liveKeySettingIn,
  readDevOptions,
  runDevForward,
  shownPath,
  signingValueFrom,
  toolEnv,
  toolPlaces,
  whyToolEnded,
} from "./dev-forward";
import { TIERS_LIVE_ENV } from "@/lib/entitlements/reader";

/** The eight messages the app takes, written out: Stripe's tool will not listen without being told which to pass on. */
const EVENTS =
  "checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted," +
  "invoice.paid,invoice.payment_failed,charge.refunded,charge.dispute.created";

/**
 * The start line for a sitting with test money (Phase 29, plan 29-09, threat T-29-52): one line the founder types that
 * starts the app with Stripe's test messages reaching it. The value Stripe signs those messages with is taken from
 * Stripe's own tool, kept in memory, and handed to the app. It is never typed, shown, written down or put on a command
 * line. These tests hold each part of that, with a made-up value and made-up programs: nothing here starts a real
 * program or reaches the network.
 */

/** A made-up signing value, put together when the test runs so no file holds anything shaped like a real one. */
const VALUE = ["whsec", "made-up-for-a-unit-test-of-the-start-script".replaceAll("-", "")].join("_");
const OTHER_VALUE = ["whsec", "another-made-up-value-for-the-same-test".replaceAll("-", "")].join("_");
/** Made-up keys, of the test kind and the live kind. */
const TEST_KEY = ["sk", "test", "made-up-for-a-unit-test"].join("_");
const LIVE_KEY = ["sk", "live", "made-up-for-a-unit-test"].join("_");

const SECRET_NAME = "A_MADE_UP_SETTING_NAME";
const HOME = "/Users/someone";
const TOOL = `${HOME}/${TOOL_HOME_PLACE}`;
const LOGIN_LINE = "~/.stripe/bin/stripe login --new-session";

describe("signingValueFrom: the one signing value in what Stripe's tool printed", () => {
  it("answers the value, with or without the line break after it", () => {
    expect(signingValueFrom(`${VALUE}\n`)).toBe(VALUE);
    expect(signingValueFrom(VALUE)).toBe(VALUE);
    expect(signingValueFrom(`a notice from the tool\n${VALUE}\n`)).toBe(VALUE);
  });

  it.each([
    ["nothing at all", ""],
    ["only a line break", "\n"],
    ["a sentence with no value in it", "You are not signed in. Run the sign-in command first."],
  ])("%s is an error", (_what, printed) => {
    expect(() => signingValueFrom(printed)).toThrow(/no signing value/);
  });

  it("several values are an error, even the same one twice", () => {
    expect(() => signingValueFrom(`${VALUE}\n${OTHER_VALUE}\n`)).toThrow(/more than one/);
    expect(() => signingValueFrom(`${VALUE} ${VALUE}`)).toThrow(/more than one/);
  });

  it.each([
    ["the beginning with nothing after it", "whsec_"],
    ["one too short to be real", "whsec_short"],
    ["one with a character no value holds", `${VALUE}!`],
    ["one with a dash in it", ["whsec", "made-up-for-a-unit-test"].join("_")],
    ["one stuck to the end of another word", `x${VALUE}`],
  ])("%s is not shaped like a value and is an error", (_what, printed) => {
    expect(() => signingValueFrom(printed)).toThrow(/not shaped like/);
  });

  it("no error ever repeats what was printed", () => {
    for (const printed of ["", `${VALUE}\n${OTHER_VALUE}`, `${VALUE}!`, `x${VALUE}`, `${VALUE} ${VALUE}`, "whsec_short"]) {
      let said = "";
      try {
        signingValueFrom(printed);
      } catch (error) {
        said = error instanceof Error ? error.message : String(error);
      }
      expect(said).not.toBe("");
      expect(said).not.toContain("whsec");
      expect(said).not.toContain("short");
    }
  });
});

describe("hideSigningValues: nothing shaped like a secret is ever shown", () => {
  it("a signing value in a line becomes a fixed word, and the rest of the line stays", () => {
    const line = `> Ready! Your webhook signing secret is ${VALUE} (^C to quit)`;
    expect(hideSigningValues(line)).toBe(`> Ready! Your webhook signing secret is ${HIDDEN_SIGNING_VALUE} (^C to quit)`);
  });

  it("every value in a text is hidden, whatever characters follow the beginning", () => {
    const odd = `${VALUE}-with.other+characters/after=it`;
    const said = hideSigningValues(`first ${VALUE}, then ${OTHER_VALUE}\nand ${odd} too`);
    expect(said).not.toContain("whsec_");
    expect(said).not.toContain("other+characters");
    expect(said.split(HIDDEN_SIGNING_VALUE)).toHaveLength(4);
  });

  it("a Stripe key is hidden too, test or live", () => {
    const said = hideSigningValues(`key ${TEST_KEY} and key ${LIVE_KEY}`);
    expect(said).not.toContain("made-up");
    expect(said).not.toContain("sk_test_");
    expect(said).not.toContain("sk_live_");
  });

  it("a value it has been told about is hidden even if it is not shaped like one", () => {
    expect(hideSigningValues("the value is plain-words-here now", ["plain-words-here"])).toBe(`the value is ${HIDDEN_SIGNING_VALUE} now`);
  });

  it("colour codes are taken out first, so one in the middle of a value cannot keep half of it in view", () => {
    const half = Math.floor(VALUE.length / 2);
    const coloured = `secret ${VALUE.slice(0, half)}\u001b[0m${VALUE.slice(half)} end`;
    expect(hideSigningValues(coloured)).toBe(`secret ${HIDDEN_SIGNING_VALUE} end`);
  });

  it("a line with nothing secret in it is left as it is", () => {
    expect(hideSigningValues("2026-12-28 10:00:00 --> invoice.paid")).toBe("2026-12-28 10:00:00 --> invoice.paid");
  });
});

describe("lineHider: what a program prints, one whole line at a time", () => {
  it("a value that arrives split across two chunks is hidden", () => {
    const hider = lineHider();
    const half = Math.floor(VALUE.length / 2);
    const first = hider.take(`Your webhook signing secret is ${VALUE.slice(0, half)}`);
    const second = hider.take(`${VALUE.slice(half)} (^C to quit)\n`);
    expect(first).toEqual([]);
    expect(second).toEqual([`Your webhook signing secret is ${HIDDEN_SIGNING_VALUE} (^C to quit)`]);
  });

  it("a value split inside its first letters is hidden as well", () => {
    for (let cut = 1; cut < VALUE.length; cut += 1) {
      const hider = lineHider();
      const lines = [...hider.take(`secret ${VALUE.slice(0, cut)}`), ...hider.take(`${VALUE.slice(cut)}\n`), ...hider.rest()];
      expect(lines).toEqual([`secret ${HIDDEN_SIGNING_VALUE}`]);
    }
  });

  it("several lines in one chunk come out one by one, and empty lines are dropped", () => {
    const hider = lineHider();
    expect(hider.take("one\ntwo\r\n\nthree\rfour\n")).toEqual(["one", "two", "three", "four"]);
  });

  it("the last words with no line break after them come out when the program ends, hidden like the rest", () => {
    const hider = lineHider();
    expect(hider.take(`an error about ${VALUE}`)).toEqual([]);
    expect(hider.rest()).toEqual([`an error about ${HIDDEN_SIGNING_VALUE}`]);
    expect(hider.rest()).toEqual([]);
  });

  it("a line too long to be a real one is left out whole, never shown in pieces", () => {
    const hider = lineHider();
    const lines = [...hider.take("x".repeat(5000)), ...hider.take(`${"y".repeat(5000)}${VALUE}`), ...hider.take("tail\nnext line\n")];
    expect(lines).toEqual([LONG_LINE_LEFT_OUT, "next line"]);
  });

  it("hides a value it is told about after it was made", () => {
    let known: string[] = [];
    const hider = lineHider(() => known);
    known = ["plain-words-here"];
    expect(hider.take("it printed plain-words-here\n")).toEqual([`it printed ${HIDDEN_SIGNING_VALUE}`]);
  });
});

describe("forwardAddress: where Stripe's tool sends the messages", () => {
  it("is localhost, the port and the webhook's path, and nothing else", () => {
    expect(forwardAddress(3000)).toBe("localhost:3000/api/webhooks/stripe");
    expect(forwardAddress(3294)).toBe(`localhost:3294${STRIPE_WEBHOOK_PATH}`);
  });

  it("the path is the address the app really answers Stripe at", () => {
    expect(existsSync(resolve(process.cwd(), `app${STRIPE_WEBHOOK_PATH}/route.ts`))).toBe(true);
  });

  it.each([[0], [80], [1023], [65536], [3000.5], [-3000], [Number.NaN], [Number.POSITIVE_INFINITY]])("refuses the port %s", (port) => {
    expect(() => forwardAddress(port)).toThrow(/whole number from 1024 to 65535/);
  });

  it("takes the first and last port allowed", () => {
    expect(forwardAddress(1024)).toBe("localhost:1024/api/webhooks/stripe");
    expect(forwardAddress(65535)).toBe("localhost:65535/api/webhooks/stripe");
  });
});

describe("devPortFrom: 3000 unless PORT says otherwise", () => {
  it("is 3000 with no PORT, and the PORT given otherwise", () => {
    expect(DEFAULT_DEV_PORT).toBe(3000);
    expect(devPortFrom(undefined)).toBe(3000);
    expect(devPortFrom("")).toBe(3000);
    expect(devPortFrom("3294")).toBe(3294);
  });

  it.each([["abc"], ["3000abc"], ["80"], ["70000"], ["3000.5"], [" 3000"], ["0x1000"], ["1e4"]])("refuses PORT=%s", (setting) => {
    expect(() => devPortFrom(setting)).toThrow(/whole number from 1024 to 65535/);
  });
});

describe("devServerEnv: the app's settings with the one value added", () => {
  it("answers the given settings plus the one name set to the value", () => {
    expect(devServerEnv({ A: "1", B: undefined }, SECRET_NAME, VALUE)).toEqual({ A: "1", B: undefined, [SECRET_NAME]: VALUE });
  });

  it("replaces a value already under that name", () => {
    expect(devServerEnv({ [SECRET_NAME]: "an older one" }, SECRET_NAME, VALUE)[SECRET_NAME]).toBe(VALUE);
  });

  it("does not change the caller's own object", () => {
    const mine = { A: "1" };
    const made = devServerEnv(mine, SECRET_NAME, VALUE);
    expect(mine).toEqual({ A: "1" });
    expect(made).not.toBe(mine);
  });
});

describe("toolEnv: Stripe's tool is handed only what it needs", () => {
  const env: DevEnv = {
    PATH: "/usr/bin:/bin",
    HOME,
    USER: "someone",
    LANG: "en_US.UTF-8",
    LC_ALL: "en_US.UTF-8",
    TMPDIR: "/tmp/x",
    XDG_CONFIG_HOME: `${HOME}/.config`,
    HTTPS_PROXY: "http://proxy.example:8080",
    STRIPE_SECRET_KEY: TEST_KEY,
    STRIPE_API_KEY: TEST_KEY,
    [SECRET_NAME]: VALUE,
    DATABASE_URL: "postgres://made-up.example/db",
    CLERK_SECRET_KEY: "made-up-clerk-value",
    [TIERS_LIVE_ENV]: "1",
    EMPTY: undefined,
  };

  it("keeps where programs and its own sign-in are found", () => {
    const made = toolEnv(env);
    expect(made.PATH).toBe("/usr/bin:/bin");
    expect(made.HOME).toBe(HOME);
    expect(made.XDG_CONFIG_HOME).toBe(`${HOME}/.config`);
    expect(made.LC_ALL).toBe("en_US.UTF-8");
    expect(made.HTTPS_PROXY).toBe("http://proxy.example:8080");
  });

  it("leaves out every key, the database and the app's own settings", () => {
    const made = toolEnv(env);
    expect(Object.keys(made).sort()).toEqual(["HOME", "HTTPS_PROXY", "LANG", "LC_ALL", "PATH", "TMPDIR", "USER", "XDG_CONFIG_HOME"]);
    expect(JSON.stringify(made)).not.toContain("made-up");
    expect(JSON.stringify(made)).not.toContain("whsec");
  });
});

describe("toolPlaces: where Stripe's tool is looked for", () => {
  it("is every folder on the PATH in order, then the founder's own place in the home folder", () => {
    expect(toolPlaces({ PATH: "/opt/bin:/usr/local/bin", HOME })).toEqual(["/opt/bin/stripe", "/usr/local/bin/stripe", TOOL]);
  });

  it("never a folder of installed packages, an empty entry or a folder that is not a full path", () => {
    const places = toolPlaces({ PATH: `/repo/node_modules/.bin::bin:./here:/usr/bin/:${HOME}/a/node_modules/x/bin`, HOME });
    expect(places).toEqual(["/usr/bin/stripe", TOOL]);
  });

  it("with no home folder and no PATH there is nowhere to look", () => {
    expect(toolPlaces({})).toEqual([]);
  });
});

describe("shownPath: a place as the founder would type it", () => {
  it("writes the home folder as ~", () => {
    expect(shownPath(TOOL, HOME)).toBe("~/.stripe/bin/stripe");
    expect(shownPath("/usr/local/bin/stripe", HOME)).toBe("/usr/local/bin/stripe");
    expect(shownPath(TOOL, undefined)).toBe(TOOL);
    expect(shownPath(`${HOME}-other/stripe`, HOME)).toBe(`${HOME}-other/stripe`);
  });
});

describe("readDevOptions: the script knows --dry-run and nothing else", () => {
  it("no option is a real start, --dry-run is a dry run", () => {
    expect(readDevOptions([])).toEqual({ status: "ok", dryRun: false });
    expect(readDevOptions(["--dry-run"])).toEqual({ status: "ok", dryRun: true });
  });

  it.each([[["--live"]], [["--dry-run", "--live"]], [["--live=true"]], [["--LIVE"]], [["-live"]], [["live"]], [["--livemode"]]])(
    "refuses %j: it never goes live",
    (args) => {
      const options = readDevOptions(args);
      expect(options.status).toBe("refused");
      expect(options.status === "refused" && options.reason).toMatch(/never goes live/);
    },
  );

  it("refuses anything else by name, without repeating a key typed by mistake", () => {
    const options = readDevOptions(["--dryrun"]);
    expect(options).toEqual({ status: "refused", reason: expect.stringMatching(/Unknown option --dryrun\. .*only --dry-run/) });
    const typed = readDevOptions([TEST_KEY]);
    expect(typed.status === "refused" && typed.reason).not.toContain("made-up");
    const value = readDevOptions([VALUE]);
    expect(value.status === "refused" && value.reason).not.toContain("whsec_");
  });
});

describe("readDevOptions: --built, the second option", () => {
  it("--built asks for the built app, with or without --dry-run, in either order", () => {
    expect(readDevOptions(["--built"])).toEqual({ status: "ok", dryRun: false, built: true });
    expect(readDevOptions(["--dry-run", "--built"])).toEqual({ status: "ok", dryRun: true, built: true });
    expect(readDevOptions(["--built", "--dry-run"])).toEqual({ status: "ok", dryRun: true, built: true });
  });

  it.each([[["--built", "--live"]], [["--live", "--built"]], [["--built", "live"]]])("still never goes live (%j)", (args) => {
    const options = readDevOptions(args);
    expect(options.status === "refused" && options.reason).toMatch(/never goes live/);
  });

  it.each([["--build"], ["built"], ["--built=1"], ["--BUILT"]])("refuses %s, and names both options it knows", (word) => {
    const options = readDevOptions([word]);
    expect(options.status === "refused" && options.reason).toContain(`Unknown option ${word}.`);
    expect(options.status === "refused" && options.reason).toContain("--dry-run and --built");
  });
});

describe("liveKeySettingIn: a live key anywhere in the settings", () => {
  it("answers the name of the setting that holds one, and never the key", () => {
    expect(liveKeySettingIn({ A: "1", SOME_SETTING: LIVE_KEY })).toBe("SOME_SETTING");
    expect(liveKeySettingIn({ STRIPE_API_KEY: ["rk", "live", "made-up-too"].join("_") })).toBe("STRIPE_API_KEY");
    expect(liveKeySettingIn({ JOINED: `key=${LIVE_KEY}` })).toBe("JOINED");
  });

  it("answers nothing for test keys and ordinary settings", () => {
    expect(liveKeySettingIn({ A: "1", SOME_SETTING: TEST_KEY, EMPTY: undefined, WORDS: "deliver_live_music" })).toBeNull();
  });
});

describe("what Stripe's tool is asked to do", () => {
  it("is asked for its signing value with its own option, and to listen and forward, and nothing more", () => {
    expect(PRINT_SECRET_ARGS).toEqual(["listen", "--print-secret"]);
    expect(listenArgs(3000)).toEqual(["listen", "--events", EVENTS, "--forward-to", "localhost:3000/api/webhooks/stripe"]);
  });

  it("is never passed its live flag", () => {
    for (const arg of [...PRINT_SECRET_ARGS, ...listenArgs(3000)]) expect(arg).not.toMatch(/live/i);
  });
});

describe("whyToolEnded: sign-in gone, or simply stopped", () => {
  it.each([
    ["Your API key has expired. Please run `stripe login` again."],
    ["Error: Authorization failed, status=401"],
    ["You have not configured API keys yet. Running `stripe login`..."],
    ["authentication required"],
  ])("%s reads as the sign-in", (said) => {
    expect(whyToolEnded(said)).toBe("sign-in");
  });

  it.each([[""], ["connection reset by peer"], ["2026-12-28 10:00:00 --> invoice.paid"]])("%j reads as stopped", (said) => {
    expect(whyToolEnded(said)).toBe("stopped");
  });
});

/** A made-up program: the test prints for it, ends it, and counts how often it was told to stop. */
function fakeChild() {
  const listeners: ((chunk: string) => void)[] = [];
  let finish!: () => void;
  const ended = new Promise<void>((done) => (finish = done));
  let stops = 0;
  const child: DevChild = {
    onOutput: (listener) => listeners.push(listener),
    ended,
    stop: () => {
      stops += 1;
      finish();
    },
  };
  return { child, print: (chunk: string) => listeners.forEach((listener) => listener(chunk)), end: finish, stops: () => stops };
}

/** Lets everything already waiting run. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
}

/** Everything the start line reaches for, made up, with a record of what it did. */
function rig(overrides: Partial<DevForwardDeps> = {}, more: { env?: DevEnv; printed?: string } = {}) {
  const said: string[] = [];
  const did: string[] = [];
  const tool = fakeChild();
  const app = fakeChild();
  const toolCalls: { tool: string; args: readonly string[]; env: DevEnv }[] = [];
  let appEnv: DevEnv | null = null;
  let appScript: string | null = null;
  let interrupt!: () => void;
  const interrupted = new Promise<void>((done) => (interrupt = done));
  let appIsUp!: (up: boolean) => void;
  const appUp = new Promise<boolean>((done) => (appIsUp = done));
  let readyWaitOver!: () => void;
  const readyWait = new Promise<void>((done) => (readyWaitOver = done));
  const env: DevEnv = more.env ?? {
    PATH: "/usr/bin",
    HOME,
    STRIPE_SECRET_KEY: TEST_KEY,
    DATABASE_URL: "postgres://made-up.example/db",
    [TIERS_LIVE_ENV]: "1",
  };
  const deps: DevForwardDeps = {
    args: [],
    env,
    secretName: SECRET_NAME,
    findTool: (places) => {
      did.push("look for the tool");
      return places.includes(TOOL) ? TOOL : null;
    },
    portTaken: async () => {
      did.push("ask about the port");
      return false;
    },
    printSecret: async (path, args, toolSettings) => {
      did.push("ask for the value");
      toolCalls.push({ tool: path, args, env: toolSettings });
      return { ok: true, printed: more.printed ?? `${VALUE}\n`, complained: "" };
    },
    startTool: (path, args, toolSettings) => {
      did.push("start the tool");
      toolCalls.push({ tool: path, args, env: toolSettings });
      return tool.child;
    },
    buildReady: () => {
      did.push("look for the build");
      return true;
    },
    startApp: (appSettings, script) => {
      did.push("start the app");
      appEnv = appSettings;
      appScript = script;
      return app.child;
    },
    appUp: () => appUp,
    // The short wait after something ends is over at once; the long wait for the tool's own ready line is the test's to end.
    pause: (ms) => (ms < 1000 ? Promise.resolve() : readyWait),
    interrupted,
    say: (line) => said.push(line),
    ...overrides,
  };
  return { deps, said, did, tool, app, toolCalls, appEnv: () => appEnv, appScript: () => appScript, interrupt, appIsUp, readyWaitOver, env };
}

/** No line the founder is shown may hold the value, whole or in part. */
function expectNothingSecret(said: readonly string[]): void {
  const all = said.join("\n");
  expect(all).not.toContain("whsec_");
  expect(all).not.toContain(VALUE.slice(6, 26));
  expect(all).not.toContain("made-up-for-a-unit-test");
}

describe("runDevForward: a dry run", () => {
  it("says what it would start, prints the forward address and no value, and starts nothing", async () => {
    const { deps, said, did } = rig({ args: ["--dry-run"] });
    expect(await runDevForward(deps)).toBe(0);
    expect(did).toEqual(["look for the tool"]);
    const all = said.join("\n");
    expect(all).toContain("localhost:3000/api/webhooks/stripe");
    expect(all).toContain(SECRET_NAME);
    expect(all).toContain("~/.stripe/bin/stripe");
    expect(all).toMatch(/nothing was started/i);
    expectNothingSecret(said);
  });

  it("needs neither the tool nor a key", async () => {
    const { deps, said, did } = rig({ args: ["--dry-run"], findTool: () => null }, { env: {} });
    expect(await runDevForward(deps)).toBe(0);
    expect(did).toEqual([]);
    expect(said.join("\n")).toContain("localhost:3000/api/webhooks/stripe");
    expect(said.join("\n")).toMatch(/not found/);
  });

  it("follows PORT", async () => {
    const { deps, said } = rig({ args: ["--dry-run"] }, { env: { PORT: "3294", HOME } });
    expect(await runDevForward(deps)).toBe(0);
    expect(said.join("\n")).toContain("localhost:3294/api/webhooks/stripe");
  });
});

describe("runDevForward: what stops it before anything is started", () => {
  it.each([[["--live"]], [["--dry-run", "--live"]]])("its own arguments hold the live flag (%j)", async (args) => {
    const { deps, said, did } = rig({ args });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual([]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/never goes live/);
  });

  it.each([[[] as string[]], [["--dry-run"]]])("a live key is in its settings (arguments %j)", async (args) => {
    const { deps, said, did } = rig({ args }, { env: { HOME, PATH: "/usr/bin", STRIPE_SECRET_KEY: LIVE_KEY } });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual([]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/live Stripe key/);
    expect(said[0]).toContain("STRIPE_SECRET_KEY");
    expect(said[0]).not.toContain("made-up");
  });

  it("PORT is not a port", async () => {
    const { deps, said, did } = rig({}, { env: { HOME, PATH: "/usr/bin", STRIPE_SECRET_KEY: TEST_KEY, PORT: "80" } });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual([]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/whole number from 1024 to 65535/);
  });

  it("no test key reached it: it says what the line needs in it", async () => {
    const { deps, said, did } = rig({}, { env: { HOME, PATH: "/usr/bin" } });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual(["look for the tool"]);
    expect(said).toHaveLength(1);
    expect(said[0]).toContain(START_LINE_FROM_VERCEL);
    expect(said[0]).toMatch(/Nothing was started/);
  });

  it("Stripe's tool is not installed: one plain line", async () => {
    const { deps, said, did } = rig({ findTool: () => null });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual([]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/not installed/);
    expect(said[0]).toContain("~/.stripe/bin/stripe");
    expect(said[0]).toMatch(/Nothing was started/);
  });

  it("the port is already taken: one plain line, and Stripe's tool is not even asked", async () => {
    const { deps, said, did } = rig({ portTaken: async () => true });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual(["look for the tool"]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/Port 3000 is already in use/);
    expect(said[0]).toMatch(/Nothing was started/);
  });

  it("Stripe's tool is not signed in: it says so with the one line that mends it", async () => {
    const { deps, said, did } = rig({
      printSecret: async () => ({ ok: false, printed: "", complained: "Your API key has expired. Please run `stripe login` again.\n" }),
    });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual(["look for the tool", "ask about the port"]);
    expect(said.at(-1)).toMatch(/sign-in/);
    expect(said.at(-1)).toContain(LOGIN_LINE);
    expect(said.at(-1)).toMatch(/Nothing was started/);
  });

  it.each([
    ["nothing", ""],
    ["two values", `${VALUE}\n${OTHER_VALUE}\n`],
    ["something misshaped", `${VALUE}!\n`],
  ])("Stripe's tool printed %s: nothing is started and nothing it printed is shown", async (_what, printed) => {
    const { deps, said, did } = rig({}, { printed });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual(["look for the tool", "ask about the port", "ask for the value"]);
    expect(said.at(-1)).toMatch(/Nothing was started/);
    expect(said.at(-1)).toContain(LOGIN_LINE);
    expectNothingSecret(said);
  });

  it("Ctrl-C while Stripe's tool is being asked: it stops there and blames nothing", async () => {
    let interrupt!: () => void;
    const interrupted = new Promise<void>((done) => (interrupt = done));
    const { deps, said, did } = rig({
      interrupted,
      printSecret: async () => {
        // Ctrl-C reaches the tool as well, so it ends without an answer.
        interrupt();
        await settle();
        return { ok: false, printed: "", complained: "" };
      },
    });
    expect(await runDevForward(deps)).toBe(0);
    expect(did).toEqual(["look for the tool", "ask about the port"]);
    expect(said).toEqual(["Stopped. Nothing was started."]);
  });

  it("Ctrl-C just as Stripe's tool answers: neither program is started", async () => {
    let interrupt!: () => void;
    const interrupted = new Promise<void>((done) => (interrupt = done));
    const { deps, said, did } = rig({
      interrupted,
      printSecret: async () => {
        interrupt();
        await settle();
        return { ok: true, printed: `${VALUE}\n`, complained: "" };
      },
    });
    expect(await runDevForward(deps)).toBe(0);
    expect(did).toEqual(["look for the tool", "ask about the port"]);
    expect(said).toEqual(["Stopped. Nothing was started."]);
  });

  it("what the tool printed is not shown even when it failed after printing a value", async () => {
    const { deps, said } = rig({
      printSecret: async () => ({ ok: false, printed: `${VALUE}\n`, complained: `it broke while printing ${VALUE}\n` }),
    });
    expect(await runDevForward(deps)).toBe(1);
    expectNothingSecret(said);
    expect(said.join("\n")).toContain(`it broke while printing ${HIDDEN_SIGNING_VALUE}`);
  });
});

describe("runDevForward: a real start, with made-up programs", () => {
  it("asks for the value, starts the tool and then the app, in that order", async () => {
    const { deps, did, interrupt } = rig();
    const run = runDevForward(deps);
    await settle();
    expect(did).toEqual(["look for the tool", "ask about the port", "ask for the value", "start the tool", "start the app"]);
    interrupt();
    expect(await run).toBe(0);
  });

  it("the value reaches the app in its settings under the given name, with the port, and the caller's settings are not changed", async () => {
    const { deps, appEnv, interrupt, env } = rig();
    const before = { ...env };
    const run = runDevForward(deps);
    await settle();
    expect(appEnv()).toEqual({ ...before, [SECRET_NAME]: VALUE, PORT: "3000" });
    expect(env).toEqual(before);
    interrupt();
    await run;
  });

  it("the value is never on a command line and never in the tool's settings, and the tool is never passed its live flag", async () => {
    const { deps, toolCalls, interrupt } = rig();
    const run = runDevForward(deps);
    await settle();
    expect(toolCalls.map((call) => call.args)).toEqual([["listen", "--print-secret"], ["listen", "--events", EVENTS, "--forward-to", "localhost:3000/api/webhooks/stripe"]]);
    for (const call of toolCalls) {
      expect(call.tool).toBe(TOOL);
      expect(JSON.stringify(call.args)).not.toContain("whsec");
      expect(JSON.stringify(call.args)).not.toMatch(/live/i);
      expect(JSON.stringify(call.env)).not.toContain("whsec");
      expect(JSON.stringify(call.env)).not.toContain("made-up");
      expect(Object.keys(call.env).sort()).toEqual(["HOME", "PATH"]);
    }
    interrupt();
    await run;
  });

  it("nothing the founder is shown holds the value, though the tool prints it when it starts, in two chunks", async () => {
    const { deps, said, tool, app, interrupt } = rig();
    const run = runDevForward(deps);
    await settle();
    const half = Math.floor(VALUE.length / 2);
    tool.print(`> Ready! Your webhook signing secret is ${VALUE.slice(0, half)}`);
    tool.print(`${VALUE.slice(half)} (^C to quit)\n`);
    app.print(`the app printed ${VALUE} by mistake\n`);
    tool.print(`and again with no line break ${VALUE}`);
    interrupt();
    expect(await run).toBe(0);
    expectNothingSecret(said);
    expect(said).toContain(`stripe: > Ready! Your webhook signing secret is ${HIDDEN_SIGNING_VALUE} (^C to quit)`);
    expect(said).toContain(`app: the app printed ${HIDDEN_SIGNING_VALUE} by mistake`);
    expect(said).toContain(`stripe: and again with no line break ${HIDDEN_SIGNING_VALUE}`);
  });

  it("says one ready line once the app is up and the tool has said it is ready: the address, and that Ctrl-C stops both", async () => {
    const { deps, said, tool, appIsUp, interrupt } = rig();
    const run = runDevForward(deps);
    await settle();
    const ready = () => said.filter((line) => line.startsWith("Ready:"));
    appIsUp(true);
    await settle();
    expect(ready()).toEqual([]);
    tool.print("> Ready! You are using Stripe API Version [made-up]\n");
    await settle();
    expect(ready()).toHaveLength(1);
    expect(ready()[0]).toContain("http://localhost:3000");
    expect(ready()[0]).toMatch(/Ctrl-C/);
    expect(ready()[0]).toMatch(/both/);
    interrupt();
    await run;
    expect(ready()).toHaveLength(1);
  });

  it("says it is ready after the long wait too, when the tool never used the word", async () => {
    const { deps, said, appIsUp, readyWaitOver, interrupt } = rig();
    const run = runDevForward(deps);
    await settle();
    appIsUp(true);
    await settle();
    expect(said.filter((line) => line.startsWith("Ready:"))).toEqual([]);
    readyWaitOver();
    await settle();
    expect(said.filter((line) => line.startsWith("Ready:"))).toHaveLength(1);
    interrupt();
    await run;
  });

  it("never says ready when the app never came up", async () => {
    const { deps, said, tool, appIsUp, interrupt } = rig();
    const run = runDevForward(deps);
    await settle();
    tool.print("> Ready!\n");
    appIsUp(false);
    await settle();
    interrupt();
    await run;
    expect(said.filter((line) => line.startsWith("Ready:"))).toEqual([]);
  });

  it("Ctrl-C stops both and ends well", async () => {
    const { deps, said, tool, app, interrupt } = rig();
    const run = runDevForward(deps);
    await settle();
    interrupt();
    expect(await run).toBe(0);
    expect(tool.stops()).toBe(1);
    expect(app.stops()).toBe(1);
    expect(said.at(-1)).toMatch(/both/);
  });

  it("Ctrl-C that ends the programs a moment before the script hears of it still reads as asked for", async () => {
    let interrupt!: () => void;
    const interrupted = new Promise<void>((done) => (interrupt = done));
    const { deps, said, tool } = rig({
      interrupted,
      pause: (ms) => {
        if (ms >= 1000) return new Promise<void>(() => {});
        // The script hears of Ctrl-C during the short wait after the tool ended.
        interrupt();
        return new Promise<void>(() => {});
      },
    });
    const run = runDevForward(deps);
    await settle();
    tool.end();
    expect(await run).toBe(0);
    expect(said.at(-1)).not.toMatch(/sign-in|login/);
  });

  it("Stripe's tool stops: the app is stopped too, and it says which and the line that mends it", async () => {
    const { deps, said, tool, app } = rig();
    const run = runDevForward(deps);
    await settle();
    tool.print("connection lost\n");
    tool.end();
    expect(await run).toBe(1);
    expect(app.stops()).toBe(1);
    expect(said.at(-1)).toMatch(/Stripe's tool stopped/);
    expect(said.at(-1)).toMatch(/the app was stopped/);
    expect(said.at(-1)).toContain(LOGIN_LINE);
  });

  it("Stripe's tool loses its sign-in: the app is stopped too, and it says so with the one line that mends it", async () => {
    const { deps, said, tool, app } = rig();
    const run = runDevForward(deps);
    await settle();
    tool.print("Your API key has expired. Please run `stripe login` again.\n");
    tool.end();
    expect(await run).toBe(1);
    expect(app.stops()).toBe(1);
    expect(said.at(-1)).toMatch(/no longer signed in/);
    expect(said.at(-1)).toMatch(/the app was stopped/);
    expect(said.at(-1)).toContain(LOGIN_LINE);
  });

  it("the app stops: Stripe's tool is stopped too", async () => {
    const { deps, said, tool, app } = rig();
    const run = runDevForward(deps);
    await settle();
    app.end();
    expect(await run).toBe(1);
    expect(tool.stops()).toBe(1);
    expect(said.at(-1)).toMatch(/The app stopped/);
    expect(said.at(-1)).toMatch(/Stripe's tool was stopped/);
  });
});

describe("runDevForward with --built: the built app in place of the developer's", () => {
  /** The one line said when there is nothing to start. */
  const NO_BUILD = "There is no finished build in this folder. Make one first (the walk sheet has the line), then type the same line again. Nothing was started.";

  it("starts the built app's program with the same port and settings, the value among them, in the same order", async () => {
    const { deps, did, appScript, appEnv, env, interrupt } = rig({ args: ["--built"] });
    const run = runDevForward(deps);
    await settle();
    expect(did).toEqual(["look for the tool", "look for the build", "ask about the port", "ask for the value", "start the tool", "start the app"]);
    expect(appScript()).toBe(NPM_START_SCRIPT);
    // One setting more than the developer's app gets: the one that lets a built app come back from Stripe to this Mac.
    expect(appEnv()).toEqual({ ...env, [SECRET_NAME]: VALUE, PORT: "3000", [LOCAL_SITTING_ENV]: "1" });
    interrupt();
    expect(await run).toBe(0);
  });

  it("without --built the developer's program is started, no build is looked for and the sitting's setting is not handed over", async () => {
    const { deps, did, said, appScript, appEnv, interrupt } = rig();
    const run = runDevForward(deps);
    await settle();
    expect(appScript()).toBe(NPM_DEV_SCRIPT);
    expect(appEnv()).not.toHaveProperty(LOCAL_SITTING_ENV);
    expect(did).not.toContain("look for the build");
    interrupt();
    await run;
    expect(said.join("\n")).not.toMatch(/built app/);
  });

  it("the value is on no command line and in nothing the founder is shown", async () => {
    const { deps, said, toolCalls, appScript, tool, app, interrupt } = rig({ args: ["--built"] });
    const run = runDevForward(deps);
    await settle();
    tool.print(`> Ready! Your webhook signing secret is ${VALUE}\n`);
    app.print(`the app printed ${VALUE} by mistake\n`);
    interrupt();
    await run;
    expect(appScript()).not.toContain("whsec");
    for (const call of toolCalls) expect(JSON.stringify(call)).not.toContain("whsec");
    expectNothingSecret(said);
  });

  it("with no finished build it says one plain line, and neither program is run or started", async () => {
    const { deps, said, did } = rig({ args: ["--built"], buildReady: () => false });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual(["look for the tool"]);
    expect(said).toEqual([NO_BUILD]);
  });

  it("when the app is up it first says this is the built app, then the usual line, unchanged", async () => {
    const readyLines = async (args: string[]) => {
      const { deps, said, tool, appIsUp, interrupt } = rig({ args });
      const run = runDevForward(deps);
      await settle();
      tool.print("> Ready!\n");
      appIsUp(true);
      await settle();
      const lines = said.slice(said.indexOf("stripe: > Ready!") + 1);
      interrupt();
      await run;
      return lines;
    };
    const usual = "Ready: the app is up at http://localhost:3000 and Stripe's test messages reach it. Ctrl-C here stops both.";
    expect(await readyLines([])).toEqual([usual]);
    expect(await readyLines(["--built"])).toEqual(["This is the built app, the way the live site runs it.", usual]);
  });

  it.each([[["--built"]], [["--built", "--dry-run"]]])("a live key in its settings still stops it first (%j)", async (args) => {
    const { deps, said, did } = rig({ args }, { env: { HOME, PATH: "/usr/bin", STRIPE_SECRET_KEY: LIVE_KEY } });
    expect(await runDevForward(deps)).toBe(1);
    expect(did).toEqual([]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/live Stripe key/);
  });

  it("a dry run says which app it would start, and says whether there is a build", async () => {
    const lines = async (args: string[], ready = true) => {
      const { deps, said, did } = rig({ args, buildReady: () => ready });
      expect(await runDevForward(deps)).toBe(0);
      expect(did).toEqual(["look for the tool"]);
      return said.join("\n");
    };
    expect(await lines(["--dry-run"])).toContain("3. Start the app the way npm run dev does (next dev) on port 3000");
    expect(await lines(["--dry-run"])).not.toMatch(/build/);
    const built = await lines(["--dry-run", "--built"]);
    expect(built).toContain("3. Start the built app the way npm run start does (next start) on port 3000");
    expect(built).toContain("The build: there is a finished one in this folder.");
    expect(built).toContain(`${LOCAL_SITTING_ENV} set to 1, so payments can come back to this Mac.`);
    expect(await lines(["--dry-run"])).not.toContain(LOCAL_SITTING_ENV);
    expect(await lines(["--dry-run", "--built"], false)).toContain("The build: there is none in this folder yet, so a real start would stop here. Make one first (the walk sheet has the line).");
  });
});

describe("the start script itself (scripts/stripe-dev.ts), read as text", () => {
  const source = readFileSync(resolve(process.cwd(), "scripts/stripe-dev.ts"), "utf8");
  const helper = readFileSync(resolve(process.cwd(), "lib/billing/dev-forward.ts"), "utf8");
  const dot = ".";
  /** The name of a settings file, in any of its spellings: built here so this file names none either. */
  const settingsFile = new RegExp(`(?<![A-Za-z0-9_\\]).])\\${dot}env(?![A-Za-z0-9_(])`);
  /** Anything that writes, makes, moves or removes a file. */
  const writesAFile = /\b(?:writeFile|appendFile|createWriteStream|writeSync|openSync|mkdir|mkdtemp|copyFile|rename|rm|unlink|symlink|truncate)(?:Sync)?\b/;

  it("the detectors see an invented offender", () => {
    expect(settingsFile.test(`read("${dot}env${dot}local")`)).toBe(true);
    expect(settingsFile.test(`// see ${dot}env`)).toBe(true);
    expect(settingsFile.test("process.env.PORT")).toBe(false);
    expect(settingsFile.test("const env = deps.env;")).toBe(false);
    expect(settingsFile.test("return { ...env, [name]: value };")).toBe(false);
    expect(writesAFile.test("fs.writeFileSync(path, value)")).toBe(true);
    expect(writesAFile.test("await appendFile(path, value)")).toBe(true);
    expect(writesAFile.test("createWriteStream(path)")).toBe(true);
    expect(writesAFile.test("statSync(path).isFile()")).toBe(false);
  });

  it("writes no file", () => {
    expect(writesAFile.test(source)).toBe(false);
    expect(writesAFile.test(helper)).toBe(false);
  });

  it("names no settings file, in code or in a comment", () => {
    expect(settingsFile.test(source)).toBe(false);
    expect(settingsFile.test(helper)).toBe(false);
  });

  it("starts programs from a list of words, never through a shell, and never names the live flag", () => {
    expect(source).not.toMatch(/shell\s*:/);
    expect(source).not.toMatch(/\bexec(?:Sync)?\s*\(/);
    expect(source).not.toMatch(/--live/);
    expect(source).not.toMatch(/whsec/);
  });

  it("hands the helper the one name the app reads the signing value under", () => {
    expect(source).toMatch(/secretName: STRIPE_WEBHOOK_SECRET_ENV\b/);
    expect(source).toMatch(/import \{[^}]*\bSTRIPE_WEBHOOK_SECRET_ENV\b[^}]*\} from "\.\.\/lib\/billing\/stripe-client"/);
  });

  it("the helper imports no SDK, no framework and nothing of the machine's", () => {
    const imports = [...helper.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((match) => match[1]);
    expect(imports).toEqual(["./stripe-catalog", "./webhook"]);
    expect(helper).not.toMatch(/\bprocess\.(?:env|exit|argv|on|once|stdout|stderr|kill|cwd|execPath)\b/);
    expect(helper).not.toMatch(/\bconsole\.(?:log|error|warn|info)\b/);
  });

  it("starts the app the way npm run dev does", () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts.dev).toBe(NPM_DEV_SCRIPT);
    expect(NPM_DEV_SCRIPT).toBe("next dev");
    expect(source).toMatch(/NPM_DEV_SCRIPT/);
  });

  it("with --built, starts the app the way npm run start does", () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts.start).toBe(NPM_START_SCRIPT);
    expect(NPM_START_SCRIPT).toBe("next start");
    expect(source).toMatch(/NPM_START_SCRIPT/);
  });

  it("looks for the file Next writes when a build is finished, in the folder Next builds into", () => {
    // `next start` refuses to start without this same file. A change of Next's own name for it is caught here.
    const constants = readFileSync(resolve(process.cwd(), "node_modules/next/dist/shared/lib/constants.js"), "utf8");
    expect(constants).toContain("const BUILD_ID_FILE = 'BUILD_ID';");
    expect(readFileSync(resolve(process.cwd(), "next.config.ts"), "utf8")).not.toMatch(/distDir/);
    expect(source).toContain('join(PROJECT_FOLDER, ".next", "BUILD_ID")');
  });

  it("the script's header shows the whole line: the plans' switch set to 1, then the part the helper quotes", () => {
    expect(START_LINE_FROM_VERCEL).toBe("npx vercel env run -- npx tsx scripts/stripe-dev.ts");
    expect(source).toContain(` *   ${TIERS_LIVE_ENV}=1 ${START_LINE_FROM_VERCEL}\n`);
  });

  it("the plans' switch is named in a comment only: neither file reads it or holds its name in code", () => {
    const uncommented = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(uncommented(source)).not.toContain(TIERS_LIVE_ENV);
    expect(uncommented(helper)).not.toContain(TIERS_LIVE_ENV);
    expect(uncommented(`/* ${TIERS_LIVE_ENV} */ const line = "${TIERS_LIVE_ENV}=1";`)).toContain(TIERS_LIVE_ENV);
  });
});
