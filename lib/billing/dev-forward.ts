/**
 * The rules behind the start line for a sitting with test money (Phase 29, plan 29-09, threat T-29-52). The line the
 * founder types is `scripts/stripe-dev.ts`; it starts the app with Stripe's test messages reaching it. This file is
 * every decision that script makes, written so each one is tested with made-up programs and no network
 * (`dev-forward.test.ts`). The script itself only hands over the real things: the real programs, the real port, the
 * real Ctrl-C.
 *
 * What it is for. Stripe tells the app about a renewal, a failed card, a cancelled plan or a refund by posting a
 * message to the app's own address. On the founder's Mac nothing on the internet can reach that address, so Stripe's
 * own command-line tool listens for those messages and passes them on. Every message is signed, and the app turns
 * away any whose signature it cannot check, so the app must hold the value the tool signs with.
 *
 * The one promise: that signing value is never typed, shown, written to a file or put on a command line. It is read
 * from Stripe's tool into memory, checked for its shape, and handed to the app in the app's own settings. Everything
 * either program prints is put together into whole lines and passed through `hideSigningValues` before it is shown.
 *
 * Test money only. The tool is never passed its live flag, and the script refuses to run with that flag in its own
 * arguments or with a live key anywhere in its settings.
 *
 * No SDK, no framework and nothing of the machine's is imported here: only the price list's own check of a key and the
 * app's own list of the messages it takes.
 */

import { STRIPE_KEY_ENV, classifyStripeKey } from "./stripe-catalog";
import { STRIPE_EVENTS } from "./webhook";

/** The address the app answers Stripe at (`app/api/webhooks/stripe/route.ts`). */
export const STRIPE_WEBHOOK_PATH = "/api/webhooks/stripe";

/** The port `npm run dev` uses when nothing says otherwise. */
export const DEFAULT_DEV_PORT = 3000;

/** What `npm run dev` runs. A test holds this to package.json, so the script is looked at the day that changes. */
export const NPM_DEV_SCRIPT = "next dev";

/** What `npm run start` runs: the build already in the folder, served the way the live site is. Held to package.json too. */
export const NPM_START_SCRIPT = "next start";

/**
 * The setting that lets a built app on this Mac send a shaper to Stripe's page and back (`localSittingOpen` in
 * `return-path.ts`). Handed to the built app alone, in memory, as `1`. It does nothing on Vercel.
 */
export const LOCAL_SITTING_ENV = "SHAPER_LOCAL_SITTING";

/** The two programs the app can be started with. There is no third. */
export type AppScript = typeof NPM_DEV_SCRIPT | typeof NPM_START_SCRIPT;

/**
 * The line the founder types, from the Vercel command on. The whole line starts with the plans' own switch set to 1 in
 * front of this. That switch is named in code by two files only (`lib/entitlements/switch-source.test.ts`), so it is
 * not spelled here: the script's header and the walk sheet show the line whole.
 */
export const START_LINE_FROM_VERCEL = "npx vercel env run -- npx tsx scripts/stripe-dev.ts";

/** What is shown in place of a signing value or a key. */
export const HIDDEN_SIGNING_VALUE = "<signing value>";

/** What is shown in place of a line too long to be a real one. */
export const LONG_LINE_LEFT_OUT = "(one very long line was left out)";

/** The name Stripe's tool is installed under. */
export const TOOL_NAME = "stripe";

/** Where Stripe's own install script puts the tool, inside the home folder. The founder's is here. */
export const TOOL_HOME_PLACE = ".stripe/bin/stripe";

/** How Stripe's tool is asked for its signing value: its own option, which prints the value and stops. */
export const PRINT_SECRET_ARGS: readonly string[] = ["listen", "--print-secret"];

/** How long the ready line waits for the tool's own word that it is listening, once the app is up. */
export const TOOL_READY_WAIT_MS = 15_000;

/** How long is waited, after a program ends, to hear whether that was a Ctrl-C. */
export const SETTLE_MS = 300;

/** The longest line of a program's output that is shown. Nothing either program prints comes near it. */
const LONGEST_LINE = 4000;

/** How many of the tool's last lines are kept to tell a lost sign-in from a plain stop. */
const LINES_KEPT = 20;

const LOWEST_PORT = 1024;
const HIGHEST_PORT = 65535;
const PORT_RULE = `a whole number from ${LOWEST_PORT} to ${HIGHEST_PORT}`;

/** Settings as a program holds them: names and values. */
export type DevEnv = Readonly<Record<string, string | undefined>>;

/** Every signing value begins like this. */
const SIGNING_VALUE_START = "whsec_";

/** A whole signing value: the beginning, then letters and digits only. */
const WHOLE_SIGNING_VALUE = /^whsec_[A-Za-z0-9]{24,256}$/;

/** Anything that begins like a signing value, up to the next space, whatever characters it holds. */
const ANY_SIGNING_VALUE = /whsec_\S*/g;

/** Anything that begins like a Stripe key, up to the next space. Wider than a real key on purpose. */
const ANY_STRIPE_KEY = /(?:rkcs|sk|rk|pk)_(?:org_)?(?:test|live)_\S*/g;

/** A secret or restricted key that moves real money, anywhere in a value. */
const LIVE_KEY = /(?:^|[^A-Za-z0-9])(?:rkcs|sk|rk)_(?:org_)?live_[A-Za-z0-9*_-]/;

/** A terminal's colour and cursor codes. */
const TERMINAL_CODES = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;

/**
 * The one signing value in what Stripe's tool printed. Nothing printed, several values, or anything that begins like a
 * value and is not shaped like one, is an error. The error never repeats any of the text.
 */
export function signingValueFrom(printed: string): string {
  const found = printed.split(/\s+/).filter((word) => word.includes(SIGNING_VALUE_START));
  if (found.length === 0) throw new Error("Stripe's tool printed no signing value.");
  if (found.some((word) => !WHOLE_SIGNING_VALUE.test(word))) {
    throw new Error("What Stripe's tool printed is not shaped like a signing value.");
  }
  if (found.length > 1) throw new Error("Stripe's tool printed more than one signing value.");
  return found[0];
}

/**
 * The text with every signing value and every Stripe key replaced by a fixed word. `known` is any value already held
 * in memory: it is replaced wherever it stands, whatever its shape. Colour codes are taken out first, so one in the
 * middle of a value cannot leave half of it in view.
 */
export function hideSigningValues(text: string, known: readonly string[] = []): string {
  let plain = text.replace(TERMINAL_CODES, "");
  for (const value of known) if (value !== "") plain = plain.split(value).join(HIDDEN_SIGNING_VALUE);
  return plain.replace(ANY_SIGNING_VALUE, HIDDEN_SIGNING_VALUE).replace(ANY_STRIPE_KEY, HIDDEN_SIGNING_VALUE);
}

/** Puts a program's output together into whole lines and hides what must be hidden in each. */
export interface LineHider {
  /** Takes the next piece of output and answers the whole lines it completed, ready to show. */
  take(chunk: string): string[];
  /** The last words with no line break after them, for when the program has ended. */
  rest(): string[];
}

/**
 * A program prints in pieces that can end anywhere, also in the middle of a signing value. So nothing is shown until
 * its line is whole: a value split across two pieces is one value again by the time it is looked at. A line longer
 * than any real one is left out whole and never shown in parts. Empty lines are dropped.
 */
export function lineHider(known: () => readonly string[] = () => []): LineHider {
  let held = "";
  let leavingOut = false;
  const shown = (line: string): string[] => {
    const hidden = hideSigningValues(line, known()).trimEnd();
    return hidden.trim() === "" ? [] : [hidden];
  };
  return {
    take(chunk) {
      const lines: string[] = [];
      const parts = (held + chunk).split(/\r\n|\n|\r/);
      held = parts.pop() ?? "";
      for (const part of parts) {
        // The first break after an overlong line ends it; what stood before the break belonged to that line.
        if (leavingOut) leavingOut = false;
        else lines.push(...shown(part));
      }
      if (held.length > LONGEST_LINE) {
        held = "";
        if (!leavingOut) lines.push(LONG_LINE_LEFT_OUT);
        leavingOut = true;
      }
      return lines;
    },
    rest() {
      const last = leavingOut ? [] : shown(held);
      held = "";
      leavingOut = false;
      return last;
    },
  };
}

function isPort(port: number): boolean {
  return Number.isInteger(port) && port >= LOWEST_PORT && port <= HIGHEST_PORT;
}

/** Where Stripe's tool sends each message: this Mac, the app's port and the app's own address. Nothing else. */
export function forwardAddress(port: number): string {
  if (!isPort(port)) throw new Error(`The port must be ${PORT_RULE}.`);
  return `localhost:${port}${STRIPE_WEBHOOK_PATH}`;
}

/** The app's port: 3000, unless the PORT setting names another. */
export function devPortFrom(setting: string | undefined): number {
  if (setting === undefined || setting === "") return DEFAULT_DEV_PORT;
  const port = /^[0-9]{1,5}$/.test(setting) ? Number(setting) : Number.NaN;
  if (!isPort(port)) throw new Error(`PORT must be ${PORT_RULE}.`);
  return port;
}

/** The given settings plus the one name set to the value. The caller's own object is not changed. */
export function devServerEnv(env: DevEnv, name: string, value: string): Record<string, string | undefined> {
  return { ...env, [name]: value };
}

/** The settings Stripe's tool is handed: where programs and its own sign-in are found, the language, and a proxy. */
const TOOL_SETTINGS = [
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "TERM",
  "TMPDIR",
  "LANG",
  "XDG_CONFIG_HOME",
  "XDG_CACHE_HOME",
  "XDG_DATA_HOME",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "no_proxy",
  "SSL_CERT_FILE",
  "SSL_CERT_DIR",
  "__CF_USER_TEXT_ENCODING",
];

/**
 * The settings Stripe's tool is started with: a short list, and nothing else. The tool keeps its own sign-in in the
 * home folder and needs no key from here, so it is handed none: not the app's Stripe key, not the database, not the
 * signing value it printed itself. A key left out is a key the tool cannot be made to use.
 */
export function toolEnv(env: DevEnv): Record<string, string> {
  const made: Record<string, string> = {};
  for (const [name, value] of Object.entries(env)) {
    if (value === undefined) continue;
    if (TOOL_SETTINGS.includes(name) || name.startsWith("LC_")) made[name] = value;
  }
  return made;
}

/**
 * Every place Stripe's tool is looked for, in order: each folder on the PATH, then the place Stripe's own install
 * script uses in the home folder. A folder of installed packages is never looked in, so a package that happened to
 * carry a program of the same name could not be started in the tool's place.
 */
export function toolPlaces(env: DevEnv): string[] {
  const places: string[] = [];
  for (const folder of (env.PATH ?? "").split(":")) {
    if (!folder.startsWith("/") || folder.split("/").includes("node_modules")) continue;
    places.push(`${folder.replace(/\/+$/, "")}/${TOOL_NAME}`);
  }
  if (env.HOME !== undefined && env.HOME.startsWith("/")) places.push(`${env.HOME.replace(/\/+$/, "")}/${TOOL_HOME_PLACE}`);
  return [...new Set(places)];
}

/** A place as the founder would type it: the home folder written as `~`. */
export function shownPath(path: string, home: string | undefined): string {
  if (home === undefined || home === "") return path;
  const folder = `${home.replace(/\/+$/, "")}/`;
  return path.startsWith(folder) ? `~/${path.slice(folder.length)}` : path;
}

/** Where Stripe's tool is installed when it is not on the PATH, as the founder would type it. */
const TOOL_HOME_SHOWN = `~/${TOOL_HOME_PLACE}`;

/**
 * What Stripe's tool is started with to listen and pass messages on to the app. Never its live flag. The tool refuses
 * to listen unless it is told which messages to pass on (the founder's first start, 2026-12-28), so it is given the
 * app's own list: the same ones the live site's address will be sent.
 */
export function listenArgs(port: number): string[] {
  return ["listen", "--events", STRIPE_EVENTS.join(","), "--forward-to", forwardAddress(port)];
}

/** What the script was asked to do, or why it refuses before doing anything. */
export type DevOptions =
  /** `built` is there only when the built app was asked for (Phase 32, D-09). */
  { status: "ok"; dryRun: boolean; built?: true } | { status: "refused"; reason: string };

const DRY_RUN_OPTION = "--dry-run";
const BUILT_OPTION = "--built";
const KNOWN_OPTIONS: readonly string[] = [DRY_RUN_OPTION, BUILT_OPTION];
const NOTHING_STARTED = "Nothing was started.";

/** An argument as it may be repeated back: anything shaped like a secret taken out, on one line, cut short. */
function repeatedBackSafely(argument: string): string {
  return hideSigningValues(argument).replace(/\s+/g, " ").slice(0, 40);
}

/**
 * Reads the script's own arguments. It knows `--dry-run` and `--built`, in either order, and nothing else. Anything that asks for live in any
 * spelling is refused in its own words, wherever it stands; anything else unknown is refused by name.
 */
export function readDevOptions(args: readonly string[]): DevOptions {
  if (args.some((arg) => /^-*live/i.test(arg))) {
    return { status: "refused", reason: `This script never goes live: it only ever starts the app with test money. ${NOTHING_STARTED}` };
  }
  const unknown = args.find((arg) => !KNOWN_OPTIONS.includes(arg));
  if (unknown !== undefined) {
    return {
      status: "refused",
      reason: `Unknown option ${repeatedBackSafely(unknown)}. This script knows only ${KNOWN_OPTIONS.join(" and ")}. ${NOTHING_STARTED}`,
    };
  }
  return { status: "ok", dryRun: args.includes(DRY_RUN_OPTION), ...(args.includes(BUILT_OPTION) ? { built: true as const } : {}) };
}

/** The name of a setting that holds a live Stripe key, or null when none does. Never the key. */
export function liveKeySettingIn(env: DevEnv): string | null {
  for (const [name, value] of Object.entries(env)) {
    if (value !== undefined && LIVE_KEY.test(value)) return name;
  }
  return null;
}

/** Why Stripe's tool ended: its sign-in is gone, or it simply stopped. */
export type ToolEnding = "sign-in" | "stopped";

/** Reads the tool's own last words for a lost or missing sign-in. */
export function whyToolEnded(said: string): ToolEnding {
  return /expired|log ?in\b|authenticat|authoriz|unauthori[sz]ed|api keys?\b/i.test(said) ? "sign-in" : "stopped";
}

/** A program the script started. */
export interface DevChild {
  /** Called with every piece the program prints, on either of its two streams. */
  onOutput(listener: (chunk: string) => void): void;
  /** Settles when the program has ended, however it ended. */
  ended: Promise<void>;
  /** Asks the program to stop. Asking one that has already ended does nothing. */
  stop(): void;
}

/** What Stripe's tool answered when asked for its signing value. `printed` is never shown to anyone. */
export interface PrintedSecret {
  /** True when the tool ran and ended well. */
  ok: boolean;
  /** What it printed as its answer. Holds the signing value. */
  printed: string;
  /** What it printed as a complaint. */
  complained: string;
}

/** The real things the start line reaches for. The script hands in the machine's; a test hands in made-up ones. */
export interface DevForwardDeps {
  /** The script's own arguments. */
  args: readonly string[];
  /** The settings the script was started with. */
  env: DevEnv;
  /** The name the app reads the signing value under. */
  secretName: string;
  /** The first of these places that holds a program that can be run, or null. Looks only; runs nothing. */
  findTool(places: readonly string[]): string | null;
  /** True when something already answers on this port. */
  portTaken(port: number): Promise<boolean>;
  /** Runs Stripe's tool once to ask for its signing value. */
  printSecret(tool: string, args: readonly string[], env: DevEnv): Promise<PrintedSecret>;
  /** Starts Stripe's tool listening. */
  startTool(tool: string, args: readonly string[], env: DevEnv): DevChild;
  /** True when this project's folder holds a finished build. Looks only; asked only when the built app is wanted. */
  buildReady(): boolean;
  /** Starts the app with these settings and this program: the developer's app or the built one. */
  startApp(env: DevEnv, script: AppScript): DevChild;
  /** Settles true once the app answers on its port, or false when it gave up or `stillWanted` said no. */
  appUp(port: number, stillWanted: () => boolean): Promise<boolean>;
  /** Waits this long. */
  pause(ms: number): Promise<void>;
  /** Settles when the founder presses Ctrl-C or the terminal is closed. */
  interrupted: Promise<void>;
  /** Shows one line. */
  say(line: string): void;
}

function loginLine(tool: string | null, home: string | undefined): string {
  return `${tool === null ? TOOL_HOME_SHOWN : shownPath(tool, home)} login --new-session`;
}

/** What is said when the built app is asked for and there is none. */
const MAKE_A_BUILD = "Make one first (the walk sheet has the line)";

/**
 * What a dry run says: everything a real start would do, in order. `buildReady` is whether a finished build is in the
 * folder, or null when the developer's app is the one that would start.
 */
function dryRunLines(port: number, tool: string | null, home: string | undefined, secretName: string, buildReady: boolean | null): string[] {
  const found =
    tool === null
      ? `Stripe's tool: not found on this Mac yet. It is looked for on the PATH, then at ${TOOL_HOME_SHOWN}.`
      : `Stripe's tool: found at ${shownPath(tool, home)}.`;
  const build =
    buildReady === null
      ? []
      : [
          buildReady
            ? "The build: there is a finished one in this folder."
            : `The build: there is none in this folder yet, so a real start would stop here. ${MAKE_A_BUILD}.`,
        ];
  const sitting = buildReady === null ? "" : `, and ${LOCAL_SITTING_ENV} set to 1, so payments can come back to this Mac`;
  const app =
    buildReady === null ? `Start the app the way npm run dev does (${NPM_DEV_SCRIPT})` : `Start the built app the way npm run start does (${NPM_START_SCRIPT})`;
  return [
    "Dry run: nothing was started, Stripe's tool was not run and the port was not touched.",
    found,
    ...build,
    "A real start would do these four things, in this order:",
    `1. Ask Stripe's tool for its signing value (${TOOL_NAME} ${PRINT_SECRET_ARGS.join(" ")}) and keep the answer in memory only.`,
    `2. Start Stripe's tool listening and passing each test message on to ${forwardAddress(port)}.`,
    `3. ${app} on port ${port}, with the signing value in its settings as ${secretName}${sitting}.`,
    "4. Stop both when either one ends, or on Ctrl-C.",
    "The signing value is never shown, never written to a file and never put on a command line.",
  ];
}

/**
 * The whole start line, from its arguments to its last word. Answers how the script should end: 0 for a dry run or a
 * stop the founder asked for with Ctrl-C, 1 for anything else.
 *
 * In order: read the arguments; refuse a live flag, a live key or a port that is not one; a dry run says what would
 * happen and stops there. Then, before anything is started: the tool must be installed, a test key must have reached
 * the script, the build must be there when the built app is asked for, and the port must be free. Then the tool is asked for its signing value, the tool is started listening,
 * and the app is started with the value in its settings. When either ends, the other is stopped.
 */
export async function runDevForward(deps: DevForwardDeps): Promise<number> {
  const known: string[] = [];
  const say = (line: string) => deps.say(hideSigningValues(line, known));
  // Ctrl-C can come at any moment, also before anything is started: it is remembered from the first line on.
  const heard = { ctrlC: false };
  void deps.interrupted.then(() => {
    heard.ctrlC = true;
  });

  const options = readDevOptions(deps.args);
  if (options.status === "refused") {
    say(options.reason);
    return 1;
  }
  const liveSetting = liveKeySettingIn(deps.env);
  if (liveSetting !== null) {
    say(`A live Stripe key is in this terminal's settings, under ${liveSetting}. This script only ever works with test money. ${NOTHING_STARTED}`);
    return 1;
  }
  let port: number;
  try {
    port = devPortFrom(deps.env.PORT);
  } catch {
    say(`PORT must be ${PORT_RULE}. ${NOTHING_STARTED}`);
    return 1;
  }
  const home = deps.env.HOME;
  const tool = deps.findTool(toolPlaces(deps.env));

  if (options.dryRun) {
    for (const line of dryRunLines(port, tool, home, deps.secretName, options.built ? deps.buildReady() : null)) say(line);
    return 0;
  }

  if (tool === null) {
    say(`Stripe's tool is not installed on this Mac: it was looked for on the PATH and at ${TOOL_HOME_SHOWN}. ${NOTHING_STARTED}`);
    return 1;
  }
  const key = classifyStripeKey(deps.env[STRIPE_KEY_ENV]);
  if (key.status !== "ok" || key.mode !== "test") {
    say(
      `No Stripe test key reached this script, so the app could not take a test payment. ${NOTHING_STARTED} Type the line whole, as the walk sheet has it: it needs "${START_LINE_FROM_VERCEL}" in it.`,
    );
    return 1;
  }
  if (options.built && !deps.buildReady()) {
    say(`There is no finished build in this folder. ${MAKE_A_BUILD}, then type the same line again. ${NOTHING_STARTED}`);
    return 1;
  }
  if (await deps.portTaken(port)) {
    say(
      `Port ${port} is already in use, most likely by a dev server that is still running. Stop that one yourself, then type the same line again. ${NOTHING_STARTED}`,
    );
    return 1;
  }

  const login = loginLine(tool, home);
  const forTool = toolEnv(deps.env);
  const answer = await deps.printSecret(tool, PRINT_SECRET_ARGS, forTool);
  let value: string;
  try {
    if (!answer.ok) throw new Error("the tool did not end well");
    value = signingValueFrom(answer.printed);
  } catch {
    if (heard.ctrlC) {
      say(`Stopped. ${NOTHING_STARTED}`);
      return 0;
    }
    // Only the tool's complaint is shown, hidden like every other line. Its answer is never shown: it may hold the value.
    const complaint = lineHider();
    for (const line of [...complaint.take(answer.complained), ...complaint.rest()].slice(-5)) say(`stripe: ${line}`);
    say(
      whyToolEnded(answer.complained) === "sign-in"
        ? `Stripe's tool is not signed in, or its sign-in has expired. ${NOTHING_STARTED} Type this one line, follow what it says, then the start line again: ${login}`
        : `Stripe's tool did not hand over its signing value. ${NOTHING_STARTED} If it says its sign-in has expired, type this first: ${login}`,
    );
    return 1;
  }
  known.push(value);
  if (heard.ctrlC) {
    say(`Stopped. ${NOTHING_STARTED}`);
    return 0;
  }

  say("Starting Stripe's tool and the app. The first start takes a little while.");

  const toolSaid: string[] = [];
  let toolIsReady!: () => void;
  const toolSaidReady = new Promise<void>((done) => (toolIsReady = done));
  const toolLines = lineHider(() => known);
  const showToolLine = (line: string) => {
    toolSaid.push(line);
    if (toolSaid.length > LINES_KEPT) toolSaid.shift();
    if (/\bready\b/i.test(line)) toolIsReady();
    say(`stripe: ${line}`);
  };
  const toolChild = deps.startTool(tool, listenArgs(port), forTool);
  toolChild.onOutput((chunk) => toolLines.take(chunk).forEach(showToolLine));

  const appLines = lineHider(() => known);
  const showAppLine = (line: string) => say(`app: ${line}`);
  const forApp = devServerEnv(devServerEnv(deps.env, "PORT", String(port)), deps.secretName, value);
  const appChild = options.built ? deps.startApp(devServerEnv(forApp, LOCAL_SITTING_ENV, "1"), NPM_START_SCRIPT) : deps.startApp(forApp, NPM_DEV_SCRIPT);
  appChild.onOutput((chunk) => appLines.take(chunk).forEach(showAppLine));

  let over = false;
  void Promise.all([deps.appUp(port, () => !over), Promise.race([toolSaidReady, deps.pause(TOOL_READY_WAIT_MS)])])
    .then(([up]) => {
      if (up && !over) {
        if (options.built) say("This is the built app, the way the live site runs it.");
        say(`Ready: the app is up at http://localhost:${port} and Stripe's test messages reach it. Ctrl-C here stops both.`);
      }
    })
    // A failed look at the port only means the ready line is not said: the two programs carry on.
    .catch(() => undefined);

  const first = await Promise.race([
    toolChild.ended.then(() => "tool" as const),
    appChild.ended.then(() => "app" as const),
    deps.interrupted.then(() => "asked" as const),
  ]);
  // Ctrl-C reaches the two programs as well, and one of them can end a moment before this script hears of it.
  if (!heard.ctrlC) await Promise.race([deps.interrupted, deps.pause(SETTLE_MS)]);
  // One more turn, so a Ctrl-C heard during that wait has been written down before it is read.
  await Promise.resolve();
  over = true;

  toolChild.stop();
  appChild.stop();
  await Promise.all([toolChild.ended, appChild.ended]);
  toolLines.rest().forEach(showToolLine);
  appLines.rest().forEach(showAppLine);

  if (heard.ctrlC) {
    say("Stopped: the app and Stripe's tool are both off.");
    return 0;
  }
  if (first === "tool") {
    say(
      whyToolEnded(toolSaid.join("\n")) === "sign-in"
        ? `Stripe's tool is no longer signed in, so it stopped, and the app was stopped with it. Type this one line, follow what it says, then the start line again: ${login}`
        : `Stripe's tool stopped, so Stripe's test messages no longer reach the app, and the app was stopped with it. Type the start line again. If the tool says its sign-in has expired, type this first: ${login}`,
    );
    return 1;
  }
  say("The app stopped, so Stripe's tool was stopped too. Read the app's last lines above, then type the start line again.");
  return 1;
}
