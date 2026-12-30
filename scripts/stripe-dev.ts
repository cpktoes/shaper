/**
 * THE START LINE FOR A SITTING WITH TEST MONEY (Phase 29, plan 29-09; Phase 32's walk uses the same line). It starts the
 * app on this Mac with the plans switched on and with Stripe's own test messages reaching it, so a renewal, a failed
 * card, a cancelled plan or a refund made in Stripe's sandbox shows in the app within seconds, as it will on the live
 * site.
 *
 * The founder types one line, in this folder, and leaves it running:
 *
 *   SHAPER_TIERS_LIVE=1 npx vercel env run -- npx tsx scripts/stripe-dev.ts
 *
 * He types no secret and none is shown. Stripe signs every message it sends, and the app turns away any message whose
 * signature it cannot check, so the app has to hold the value Stripe's command-line tool signs with. This script asks
 * the tool for that value, keeps it in memory, and hands it to the app in the app's own settings. The value is never
 * printed, never written to a file and never put on a command line, where a list of running programs could show it.
 * Next.js also loads its own local settings, but a value the app is started with wins over those.
 *
 * What it does, and it does nothing else:
 *
 *   1. asks Stripe's tool for its signing value, with the tool's own option for that;
 *   2. starts Stripe's tool listening and passing each message on to the app's address on this Mac. Everything the
 *      tool prints is shown a whole line at a time with any signing value or key struck out, because the tool prints
 *      the value when it starts;
 *   3. starts the app the way `npm run dev` does, or the built app with `--built`, with the value in its settings;
 *   4. stops both when either one ends, or on Ctrl-C;
 *   5. says one plain line when the app is up, and one plain line when something stopped.
 *
 * Test money only. Stripe's tool is never passed its live flag. The script refuses to run with that flag in its own
 * arguments, or with a live Stripe key anywhere in its settings.
 *
 * It stops before starting anything, with one plain line, when: Stripe's tool is not installed (it is looked for on
 * the PATH, then at ~/.stripe/bin/stripe); no test key reached it; the app's port is already in use (it never stops
 * another program: the founder stops his own); or the tool is not signed in. When the tool's sign-in has expired, the
 * one line that mends it is `~/.stripe/bin/stripe login --new-session`.
 *
 * The port is 3000 unless PORT says otherwise.
 *
 * THE SECOND WAY TO START (Phase 32, D-09). With `--built` at the end of the same line it starts the built app, the way
 * the live site runs it (`npm run start`), in place of the developer's app. It is handed one setting more, in memory:
 * SHAPER_LOCAL_SITTING as 1, because a built app otherwise lets Stripe send a shaper back only to the live site
 * (`allowedOrigin` in lib/billing/return-path.ts). That setting does nothing on Vercel. Everything else is the same.
 *
 *   SHAPER_TIERS_LIVE=1 npx vercel env run -- npx tsx scripts/stripe-dev.ts --built
 *
 * Use it to see what only a built app can show, such as a page that kept an old plan after a purchase. A finished build
 * must be in this folder first, made with the plans switched on as well; with none, one line says so and nothing is
 * started. A change in the code needs a new build, so the line without `--built` is the way to go on after a fix. A
 * built app has no See the App As picker and reads no stand-in cookie. Open it as http://localhost and its port: no
 * other name for this Mac can start a payment.
 *
 * To see what it would start, with nothing started, no key needed and Stripe's tool not run (`--built` may follow):
 *
 *   npx --no-install tsx scripts/stripe-dev.ts --dry-run
 *
 * Every rule is in `lib/billing/dev-forward.ts`, tested with made-up programs. This file only hands over the real
 * ones. Nothing in package.json runs it.
 */

import { type ChildProcess, spawn } from "node:child_process";
import { accessSync, constants, statSync } from "node:fs";
import { connect } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  type DevChild,
  type DevEnv,
  type PrintedSecret,
  NPM_DEV_SCRIPT,
  NPM_START_SCRIPT,
  hideSigningValues,
  runDevForward,
} from "../lib/billing/dev-forward";
import { STRIPE_WEBHOOK_SECRET_ENV } from "../lib/billing/stripe-client";

/** This project's folder, wherever the line was typed from. */
const PROJECT_FOLDER = fileURLToPath(new URL("..", import.meta.url));

/** The file Next writes once a build has gone through. The developer's app keeps its work in a folder of its own and never makes it. */
const FINISHED_BUILD = join(PROJECT_FOLDER, ".next", "BUILD_ID");

/** How long Stripe's tool is given to answer with its signing value. */
const ASK_WAIT_MS = 30_000;

/** How long a program is given to stop when asked, before it is ended outright. */
const STOP_WAIT_MS = 5_000;

/** How long one look at the port may take, how often the app's port is looked at, and for how long in all. */
const LOOK_WAIT_MS = 1_000;
const LOOK_EVERY_MS = 500;
const APP_UP_WAIT_MS = 5 * 60_000;

/** After a program has ended, how long its last printed words are waited for. */
const LAST_WORDS_WAIT_MS = 500;

/** The two ways this Mac answers to its own name. */
const THIS_MAC = ["127.0.0.1", "::1"];

/** Every program this script started, so each can be stopped by its own id and no other program ever is. */
const started: ChildProcess[] = [];

function hasEnded(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

/**
 * The settings a program is started with, as a copy of exactly the ones the rules chose for it. Node's own type asks
 * for a few names every program is assumed to carry; Stripe's tool is handed a short list on purpose and carries none.
 */
function settingsFor(env: DevEnv): NodeJS.ProcessEnv {
  return { ...env } as NodeJS.ProcessEnv;
}

function pause(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

/** The first of the places that holds a program that can be run. Only looks: nothing is run. */
function findTool(places: readonly string[]): string | null {
  for (const place of places) {
    try {
      if (!statSync(place).isFile()) continue;
      accessSync(place, constants.X_OK);
      return place;
    } catch {
      // Not there, or not a program: try the next place.
    }
  }
  return null;
}

/** True when something answers at this port under one of this Mac's own names. */
function answersAt(host: string, port: number): Promise<boolean> {
  return new Promise((done) => {
    const socket = connect({ host, port });
    const finish = (answered: boolean) => {
      socket.destroy();
      done(answered);
    };
    socket.setTimeout(LOOK_WAIT_MS, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

async function portTaken(port: number): Promise<boolean> {
  const answers = await Promise.all(THIS_MAC.map((host) => answersAt(host, port)));
  return answers.includes(true);
}

/** Looks at the app's port until it answers. Gives up when no longer wanted, or after five minutes. */
async function appUp(port: number, stillWanted: () => boolean): Promise<boolean> {
  const giveUpAt = Date.now() + APP_UP_WAIT_MS;
  while (stillWanted() && Date.now() < giveUpAt) {
    if (await portTaken(port)) return true;
    await pause(LOOK_EVERY_MS);
  }
  return false;
}

/** A started program as the rules see it: what it prints, when it has ended, and a way to ask it to stop. */
function watched(child: ChildProcess): DevChild {
  started.push(child);
  const listeners: ((chunk: string) => void)[] = [];
  const tell = (chunk: string) => listeners.forEach((listener) => listener(chunk));
  child.stdout?.setEncoding("utf8").on("data", tell);
  child.stderr?.setEncoding("utf8").on("data", tell);
  const ended = new Promise<void>((done) => {
    child.once("error", () => {
      tell("it could not be started\n");
      done();
    });
    // Its last words can arrive a moment after it has ended: wait for them, but not for long.
    child.once("exit", () => void Promise.race([new Promise((closed) => child.once("close", closed)), pause(LAST_WORDS_WAIT_MS)]).then(() => done()));
  });
  return {
    onOutput: (listener) => listeners.push(listener),
    ended,
    stop() {
      if (child.pid === undefined || hasEnded(child)) return;
      child.kill("SIGTERM");
      setTimeout(() => {
        if (!hasEnded(child)) child.kill("SIGKILL");
      }, STOP_WAIT_MS).unref();
    },
  };
}

/**
 * Runs Stripe's tool once to ask for its signing value. The answer is gathered in memory and handed to the rules,
 * which check its shape; it is not shown here or anywhere. The tool is given nothing to read from, so a tool that is
 * not signed in cannot sit waiting for a key press.
 */
function printSecret(tool: string, args: readonly string[], env: DevEnv): Promise<PrintedSecret> {
  return new Promise((done) => {
    const child = spawn(tool, [...args], { env: settingsFor(env), stdio: ["ignore", "pipe", "pipe"] });
    started.push(child);
    let printed = "";
    let complained = "";
    let answered = false;
    const answer = (ok: boolean) => {
      if (answered) return;
      answered = true;
      clearTimeout(tooLong);
      done({ ok, printed, complained });
    };
    const tooLong = setTimeout(() => {
      if (!hasEnded(child)) child.kill("SIGTERM");
      complained += "\nit did not answer in time\n";
      answer(false);
    }, ASK_WAIT_MS);
    child.stdout?.setEncoding("utf8").on("data", (chunk: string) => (printed += chunk));
    child.stderr?.setEncoding("utf8").on("data", (chunk: string) => (complained += chunk));
    child.once("error", () => answer(false));
    child.once("close", (code) => answer(code === 0));
  });
}

/** Starts Stripe's tool listening. Its arguments are the rules' own list and never hold the signing value. */
function startTool(tool: string, args: readonly string[], env: DevEnv): DevChild {
  return watched(spawn(tool, [...args], { env: settingsFor(env), stdio: ["ignore", "pipe", "pipe"] }));
}

/** True when a finished build is in this project's folder. Only looks: `next start` refuses without the same file. */
function buildReady(): boolean {
  try {
    return statSync(FINISHED_BUILD).isFile();
  } catch {
    return false;
  }
}

/**
 * Starts the app from this project's folder, the way `npm run dev` does or, for the built app, the way `npm run start`
 * does: the same program, the same words. The rules say which. Both read their port from their settings.
 */
function startApp(env: DevEnv, script: typeof NPM_DEV_SCRIPT | typeof NPM_START_SCRIPT): DevChild {
  const [program, ...words] = script.split(" ");
  const place = join(PROJECT_FOLDER, "node_modules", ".bin", program);
  return watched(spawn(place, words, { cwd: PROJECT_FOLDER, env: settingsFor(env), stdio: ["ignore", "pipe", "pipe"] }));
}

/** Ctrl-C, a closed terminal window, or being asked to stop: all three stop both programs. */
const interrupted = new Promise<void>((done) => {
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => done());
});

// Whatever way this script ends, nothing it started is left running.
process.on("exit", () => {
  for (const child of started) if (child.pid !== undefined && !hasEnded(child)) child.kill("SIGTERM");
});

runDevForward({
  args: process.argv.slice(2),
  env: process.env,
  secretName: STRIPE_WEBHOOK_SECRET_ENV,
  findTool,
  portTaken,
  printSecret,
  startTool,
  buildReady,
  startApp,
  appUp,
  pause,
  interrupted,
  say: (line) => console.log(line),
}).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`Could not finish: ${hideSigningValues(error instanceof Error ? error.message : String(error))}`);
    process.exit(1);
  },
);
