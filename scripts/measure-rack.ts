/**
 * How long a rack of a hundred boards takes to open on a phone (Phase 28, D-19).
 *
 * WHAT IT MEASURES
 * The largest plan saves a hundred boards. This opens the Board Rack with 3 boards and with 100, three times each, on a
 * pretend phone (a Pixel 7's screen, a processor four times slower than this Mac's, a slow mobile connection) and says
 * pass or fail on two numbers: a hundred boards must be drawn no more than 2.0 s after three are, and the page must never
 * stand still for a whole second. The judgment is in `lib/models/rack-measure.ts` and is tested there; this only measures.
 *
 * HOW TO RUN IT, from the repository's root, with no other heavy job running:
 *
 *   npx --no-install tsx scripts/measure-rack.ts          measures: allow about five minutes, most of it one build
 *   npx --no-install tsx scripts/measure-rack.ts --plan   prints the steps and does none of them
 *
 * It ends with exit code 0 for a pass, 1 for a fail, and 2 when it could not measure at all.
 *
 * WHAT IT TOUCHES
 * Nothing in the repository. A signed-out visitor has no saved boards, and the practice rack that stands in for them is
 * switched off in every real build, on purpose. So the script copies the app's source into a folder of its own under the
 * system's temporary folder, changes one line of that copy (the practice rack's switch), and builds and serves the copy.
 * The keys it hands the copy are made up, no env file is read or written, and no database or account is reached. The one
 * thing that comes from outside is what every build of this app fetches for itself: its two typefaces, from Google. The
 * server listens to this Mac only. When it ends, passed, failed or stopped with Ctrl-C, the server it started is stopped
 * and its folder is removed.
 *
 * WHAT IT DOES NOT SHOW
 * The time to read a hundred boards from the real database, the live site's own servers, Clerk's sign-in script, or a real
 * phone. The practice boards also share four blanks between them, so they pack smaller on the way down than a hundred
 * boards of a shaper's own would.
 */

import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices, type Browser } from "@playwright/test";
import {
  MEASURE_PROFILE,
  RACK_SPEED_MAX_FREEZE_MS,
  RACK_SPEED_MAX_LATER_MS,
  flipStandInGuard,
  median,
  rackSpeedVerdict,
} from "../lib/models/rack-measure";
import { RACK_STAND_IN_ENV, RACK_STAND_IN_ROUTE } from "../lib/models/rack-stand-in";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

/** The one file the scratch copy changes. */
const STAND_IN_FILE = "lib/models/rack-stand-in.ts";

/** What a build of the app needs. Tests, the browser suite, the planning folder and every env file are left behind. */
const COPIED = [
  "app",
  "components",
  "content",
  "db",
  "lib",
  "public",
  "components.json",
  "next.config.ts",
  "package.json",
  "package-lock.json",
  "postcss.config.mjs",
  "proxy.ts",
  "tsconfig.json",
] as const;

/**
 * The server answers this Mac only: the practice rack is switched on in it, and nobody else should see that. It must be the
 * name and not 127.0.0.1: Next.js calls itself localhost inside, takes any other name for a different site and tries to
 * forward every page there, so no page ever opens.
 */
const HOST = "localhost";

const { device, cpuSlowdown, downloadMbps, latencyMs, runs, port, fewBoards, manyBoards } = MEASURE_PROFILE;

/** How long after the last board is drawn the page is still watched for a freeze: a long one is only reported once over. */
const SETTLE_MS = 3000;

const BUILD_LIMIT_MS = 15 * 60_000;
const SERVER_LIMIT_MS = 60_000;
const VISIT_LIMIT_MS = 120_000;

const seconds = (ms: number, decimals = 2): string => `${(ms / 1000).toFixed(decimals)} s`;

/** The steps, as `--plan` prints them. */
function planLines(): string[] {
  return [
    "Steps (nothing has been done; this only prints them):",
    `1. Copy the app's source (${COPIED.filter((name) => !name.includes(".")).join(", ")} and its settings files; no tests, no env file) ` +
      "into a new folder under the system's temporary folder, with a copy-on-write clone of the installed packages.",
    `2. In that copy only, change one line of ${STAND_IN_FILE}, so the practice rack opens in a production build.`,
    "3. Build the copy once, with made-up keys.",
    `4. Serve it on ${HOST}:${port}, to this Mac only.`,
    `5. Open the practice rack as a ${device} (processor ${cpuSlowdown} times slower, ${downloadMbps} Mbps down, ` +
      `${latencyMs} ms delay, nothing kept between visits, every other address blocked): ${fewBoards} boards and ` +
      `${manyBoards} boards in turn, ${runs} times each, every board in a maker's blank. One visit to each comes first and is not counted.`,
    `6. Say pass or fail: ${manyBoards} boards drawn no more than ${seconds(RACK_SPEED_MAX_LATER_MS, 1)} after ${fewBoards}, ` +
      `and the longest freeze under ${seconds(RACK_SPEED_MAX_FREEZE_MS, 1)}.`,
    "7. Stop the server it started and remove its folder, whatever happened.",
  ];
}

/** The only settings the copy's build and server are given: the shell's own basics, and made-up values. */
function madeUpEnvironment(): NodeJS.ProcessEnv {
  const basics = ["PATH", "HOME", "TMPDIR", "LANG", "USER", "SHELL"].flatMap((name) =>
    process.env[name] === undefined ? [] : [[name, process.env[name]]],
  );
  return {
    ...Object.fromEntries(basics),
    NEXT_TELEMETRY_DISABLED: "1",
    // Not keys. The sign-in library only starts when the first one spells a host name, so it is spelled here from the
    // same made-up host the browser suite uses. "live", because a "test" one sends every visitor off to that host first.
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: `pk_live_${Buffer.from("example.clerk.accounts.dev$").toString("base64")}`,
    CLERK_SECRET_KEY: "sk_live_made-up-not-a-secret-for-measuring-only",
    DATABASE_URL: "postgresql://made-up-user:made-up-password@localhost:5432/no-such-database",
    [RACK_STAND_IN_ENV]: "1",
  } as unknown as NodeJS.ProcessEnv;
}

/** Copies the app's source into `scratch`, clones the installed packages beside it, and flips the copy's one line. */
export function fillScratchCopy(scratch: string): void {
  const listed = execFileSync(
    "git",
    ["-C", REPO_ROOT, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...COPIED],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  for (const file of new Set(listed.split("\0").filter((name) => name !== ""))) {
    if (basename(file).startsWith(".env") || /\.(test|spec)\.tsx?$/.test(file)) continue;
    const from = join(REPO_ROOT, file);
    if (!existsSync(from)) continue;
    const to = join(scratch, file);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
  const switchFile = join(scratch, STAND_IN_FILE);
  writeFileSync(switchFile, flipStandInGuard(readFileSync(switchFile, "utf8")));
  // A clone, not a link: the live site's bundler refuses packages that lie outside the folder it builds. On a Mac's own
  // disk a clone takes no room and only a few seconds, and nothing written to it can reach the repository's own.
  execFileSync("cp", [
    process.platform === "darwin" ? "-Rc" : "-R",
    realpathSync(join(REPO_ROOT, "node_modules")),
    join(scratch, "node_modules"),
  ]);
}

/** Every process this script started and has not yet seen end. */
const started = new Set<ChildProcess>();

/** Starts Next.js in the scratch copy, everything it says going to `log`. */
export function startNext(scratch: string, args: readonly string[], log: string): ChildProcess {
  const out = openSync(log, "a");
  // Next's own file run by Node directly, so the id we hold is the server's and not a wrapper's around it.
  const child = spawn(process.execPath, [join(scratch, "node_modules/next/dist/bin/next"), ...args], {
    cwd: scratch,
    env: madeUpEnvironment(),
    stdio: ["ignore", out, out],
  });
  closeSync(out);
  started.add(child);
  child.once("exit", () => started.delete(child));
  child.once("error", () => started.delete(child));
  return child;
}

/** Whether a process has ended, by itself or by a signal. */
const hasEnded = (child: ChildProcess): boolean => child.exitCode !== null || child.signalCode !== null;

/** Resolves true when the process ends within `limitMs`, false when it is still going. */
function endsWithin(child: ChildProcess, limitMs: number): Promise<boolean> {
  if (hasEnded(child)) return Promise.resolve(true);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(false), limitMs);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve(true);
    });
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

/** Stops one process this script started, by its own id: asked first, then made to. */
export async function stop(child: ChildProcess): Promise<void> {
  if (child.pid === undefined || hasEnded(child)) return;
  child.kill("SIGTERM");
  if (await endsWithin(child, 10_000)) return;
  child.kill("SIGKILL");
  await endsWithin(child, 5_000);
}

/** The last lines of a log, for a build or a server that failed. */
const tailOf = (log: string): string => (existsSync(log) ? readFileSync(log, "utf8").split("\n").slice(-40).join("\n") : "");

/** Whether anything answers on the measurement's port at one of this Mac's own two addresses. */
const answersAt = (address: string): Promise<boolean> =>
  new Promise((resolve) => {
    const caller = connect({ host: address, port });
    const settle = (answer: boolean) => {
      caller.destroy();
      resolve(answer);
    };
    caller.setTimeout(1000, () => settle(false));
    caller.once("connect", () => settle(true));
    caller.once("error", () => settle(false));
  });

/** Throws when something already answers on the port: it would be measured instead of the copy. */
async function refuseBusyPort(): Promise<void> {
  const answers = await Promise.all(["127.0.0.1", "::1"].map(answersAt));
  if (answers.includes(true)) throw new Error(`Port ${port} is already in use. Stop what is using it, then run this again.`);
}

/** Waits until the server answers the practice rack, or throws with what it said. */
export async function waitForServer(server: ChildProcess, baseUrl: string, log: string, limitMs = SERVER_LIMIT_MS): Promise<void> {
  const deadline = Date.now() + limitMs;
  while (Date.now() < deadline) {
    if (hasEnded(server)) throw new Error(`The server stopped before it answered.\n${tailOf(log)}`);
    const answer = await fetch(`${baseUrl}${RACK_STAND_IN_ROUTE}?boards=1`).catch(() => null);
    if (answer?.status === 200) return;
    if (answer) throw new Error(`The practice rack answered ${answer.status}, not 200.\n${tailOf(log)}`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The server did not answer within ${seconds(limitMs, 0)}.\n${tailOf(log)}`);
}

/**
 * Runs in the page before anything of the app's does. It is written as text on purpose: a function would be rewritten by
 * the tool that runs this script and then fail in the browser. It looks once a frame until every board on the rack has its
 * outline, notes when that was, and keeps the longest stretch the browser says the page could not answer a touch.
 */
const watcher = (boards: number): string => `(() => {
  const seen = { drawnAt: null, longestFreeze: 0 };
  const note = (entries) => { for (const entry of entries) seen.longestFreeze = Math.max(seen.longestFreeze, entry.duration); };
  const freezes = new PerformanceObserver((list) => note(list.getEntries()));
  freezes.observe({ type: "longtask", buffered: true });
  window.__rackMeasure = { seen, read: () => { note(freezes.takeRecords()); return seen; } };
  const look = () => {
    const rack = document.querySelectorAll("[data-rack-art]");
    const drawn = Array.from(rack).filter((board) => board.querySelector("path")?.getAttribute("d"));
    if (rack.length === ${boards} && drawn.length === ${boards}) seen.drawnAt = performance.now();
    else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
})();`;

/** One visit: when every board was drawn, the longest freeze, when the page first answered, and how big it was. */
export interface Visit {
  drawnMs: number;
  freezeMs: number;
  firstByteMs: number;
  pageKb: number;
}

/** A Chromium that can reach this Mac and no other address, so nothing outside is loaded or waited for. */
export const launchBrowser = (): Promise<Browser> =>
  chromium.launch({ args: [`--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE ${HOST}`] });

/** Opens the practice rack with `boards` boards as the pretend phone, in a browser that has never been there before. */
export async function visitRack(browser: Browser, baseUrl: string, boards: number): Promise<Visit> {
  const context = await browser.newContext({ ...devices[device] });
  try {
    const page = await context.newPage();
    const phone = await context.newCDPSession(page);
    await phone.send("Network.enable");
    await phone.send("Network.setCacheDisabled", { cacheDisabled: true });
    const bytesPerSecond = (downloadMbps * 1_000_000) / 8;
    await phone.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: latencyMs,
      downloadThroughput: bytesPerSecond,
      uploadThroughput: bytesPerSecond,
    });
    await phone.send("Emulation.setCPUThrottlingRate", { rate: cpuSlowdown });
    await page.addInitScript(watcher(boards));

    const response = await page.goto(`${baseUrl}${RACK_STAND_IN_ROUTE}?boards=${boards}&heavy=1`, {
      waitUntil: "commit",
      timeout: VISIT_LIMIT_MS,
    });
    if (response?.status() !== 200) throw new Error(`The practice rack answered ${response?.status() ?? "nothing"}, not 200.`);
    await page.waitForFunction("window.__rackMeasure.seen.drawnAt !== null", null, { polling: 250, timeout: VISIT_LIMIT_MS });
    await page.waitForTimeout(SETTLE_MS);
    const seen = (await page.evaluate("window.__rackMeasure.read()")) as { drawnAt: number; longestFreeze: number };
    const firstByteMs = (await page.evaluate('performance.getEntriesByType("navigation")[0].responseStart')) as number;
    return {
      drawnMs: seen.drawnAt,
      freezeMs: seen.longestFreeze,
      firstByteMs,
      pageKb: (await response.body()).length / 1024,
    };
  } finally {
    await context.close();
  }
}

/** The same sum every time, in milliseconds: how fast this Mac is right now, so a slow run can be told from a slow rack. */
function machineSpeedMs(): number {
  const start = performance.now();
  let total = 0;
  for (let i = 0; i < 200_000_000; i++) total = (total + i) % 1_000_003;
  // Read, so the loop can never be skipped as unused.
  if (total < 0) throw new Error("unreachable");
  return performance.now() - start;
}

/** Everything but the clearing up. Returns true for a pass. */
async function measure(scratch: string, holdBrowser: (browser: Browser) => void): Promise<boolean> {
  console.log(`Copying the app into ${scratch}`);
  fillScratchCopy(scratch);

  const buildLog = join(scratch, "measure-build.log");
  console.log("Building the copy (a few minutes)");
  const build = startNext(scratch, ["build"], buildLog);
  if (!(await endsWithin(build, BUILD_LIMIT_MS))) throw new Error(`The build did not finish in time.\n${tailOf(buildLog)}`);
  if (build.exitCode !== 0) throw new Error(`The build failed.\n${tailOf(buildLog)}`);

  await refuseBusyPort();
  const serverLog = join(scratch, "measure-server.log");
  const baseUrl = `http://${HOST}:${port}`;
  const server = startNext(scratch, ["start", "-H", HOST, "-p", String(port)], serverLog);
  await waitForServer(server, baseUrl, serverLog);

  const browser = await launchBrowser();
  holdBrowser(browser);
  // The server does some work once only, on its first visitor; a shaper is hardly ever that visitor.
  for (const boards of [fewBoards, manyBoards]) await visitRack(browser, baseUrl, boards);

  const speedBefore = machineSpeedMs();
  const visits: Record<number, Visit[]> = { [fewBoards]: [], [manyBoards]: [] };
  for (let run = 1; run <= runs; run++) {
    for (const boards of [fewBoards, manyBoards]) {
      const visit = await visitRack(browser, baseUrl, boards);
      visits[boards].push(visit);
      console.log(
        `${boards} boards, visit ${run} of ${runs}: drawn ${seconds(visit.drawnMs)}, longest freeze ${seconds(visit.freezeMs)}, ` +
          `first answer ${seconds(visit.firstByteMs)}, page ${Math.round(visit.pageKb)} KB`,
      );
    }
  }
  const speedAfter = machineSpeedMs();

  const middle = (boards: number, read: (visit: Visit) => number): number => median(visits[boards].map(read));
  for (const boards of [fewBoards, manyBoards]) {
    console.log(
      `${boards} boards, the middle of ${runs}: drawn ${seconds(middle(boards, (visit) => visit.drawnMs))}, ` +
        `longest freeze ${seconds(middle(boards, (visit) => visit.freezeMs))}`,
    );
  }
  console.log(`This Mac's own speed check: ${Math.round(speedBefore)} ms before, ${Math.round(speedAfter)} ms after.`);
  if (Math.max(speedBefore, speedAfter) > 1.25 * Math.min(speedBefore, speedAfter)) {
    console.log("The Mac changed speed during the visits, so something else was running: run this again before trusting it.");
  }

  const verdict = rackSpeedVerdict({
    fewDrawnMs: middle(fewBoards, (visit) => visit.drawnMs),
    manyDrawnMs: middle(manyBoards, (visit) => visit.drawnMs),
    longestFreezeMs: middle(manyBoards, (visit) => visit.freezeMs),
  });
  for (const line of verdict.lines) console.log(line);
  console.log(verdict.pass ? "PASS" : "FAIL");
  return verdict.pass;
}

async function main(args: readonly string[]): Promise<number> {
  if (args.length === 1 && args[0] === "--plan") {
    for (const line of planLines()) console.log(line);
    return 0;
  }
  if (args.length > 0) {
    console.error(`Not understood: ${args.join(" ")}. Run it with nothing after its name to measure, or with --plan to see the steps.`);
    return 2;
  }

  await refuseBusyPort();
  // The real path, not the shortcut the system hands out: the bundler compares the two and refuses a mismatch.
  const scratch = mkdtempSync(join(realpathSync(tmpdir()), "shaper-measure-rack-"));
  let browser: Browser | null = null;
  let cleared: Promise<void> | null = null;
  const clearUp = (): Promise<void> => {
    cleared ??= (async () => {
      await browser?.close().catch(() => undefined);
      await Promise.all([...started].map(stop));
      rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    })();
    return cleared;
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.once(signal, () => {
      console.error("Stopped: clearing up.");
      void clearUp().finally(() => process.exit(2));
    });
  }

  try {
    const pass = await measure(scratch, (opened) => {
      browser = opened;
    });
    return pass ? 0 : 1;
  } finally {
    await clearUp();
  }
}

// Only when it is run as a script: reading this file for one of its parts must never start a build.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      console.error("NOT MEASURED: this is neither a pass nor a fail.");
      process.exit(2);
    },
  );
}
