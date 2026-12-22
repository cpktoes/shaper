import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * The same three device profiles as playwright.config.ts, run against a PRODUCTION build
 * (`next start`) instead of the dev server.
 *
 * Why a second config exists: the dev server runs React in StrictMode, which mounts every
 * component's effects twice. That double run hid a real production bug for a whole phase — a
 * slider folded away at page load never got its dot positioned in production (Base UI's
 * ResizeObserver is attached in an effect that runs before the control's ref exists; StrictMode's
 * second pass papers over it), so a shaper on a phone saw sliders with no dot. No test on the dev
 * server can ever fail for that class of bug. The specs under `e2e/prod/` run here only.
 *
 * Run with `npm run test:e2e:prod` (builds first, then serves on port 3107 — override with
 * `PW_PROD_PORT=`). `reuseExistingServer` lets a run point at an already-running `next start`.
 */
const port = Number(process.env.PW_PROD_PORT ?? 3107);

/**
 * The dev-server config injects fake Clerk keys so the suite never needs real credentials. A
 * production server cannot use them: Clerk's middleware answers a browser's first visit with a
 * handshake redirect and then verifies the handshake token with the secret key — the fake secret
 * fails that check, and `next start` turns it into a 500 on every page (measured 2026-09-09:
 * "Handshake token verification failed: The provided Clerk Secret Key is invalid"). The dev server
 * tolerates the same failure. So this config drops the fake environment and lets `next start` load
 * the machine's own `.env.local` (the development Clerk instance and the development database
 * branch), exactly as `npm run dev` does for a person. These specs are local-only and run on
 * purpose, never in CI, so that is the honest arrangement.
 */
const { env: _fakeDevServerEnv, ...productionServer } = base.webServer as Exclude<
  typeof base.webServer,
  undefined | unknown[]
>;
void _fakeDevServerEnv;

export default defineConfig({
  ...base,
  testDir: "./e2e/prod",
  // Quick 260930-fjm: playwright.config.ts's own testIgnore ("**/prod/**", so the everyday
  // dev-server suite never runs these specs) is matched against each file's ABSOLUTE path, the
  // same path this config's own testDir points straight at — so inheriting it unchanged through
  // `...base` above would silently exclude every spec this config exists to run ("No tests
  // found"). Reset it here, back to none, for this config alone.
  testIgnore: [],
  webServer: {
    ...productionServer,
    // Phase 25 (D-03, D-04): the one setting pinned back after the dev block is dropped. `next start` loads this
    // machine's own Development settings, and the founder's Development setting turns the new tiers ON for his own
    // machine. These specs prove the live site as it is today, so the go-live switch is pinned off here: a setting
    // already in the server's process outranks any env file Next loads. Nothing else from the dev block comes back.
    env: { SHAPER_TIERS_LIVE: "0" },
    command: `npx next start -p ${port}`,
    url: `http://localhost:${port}/design/outline`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  use: {
    ...base.use,
    baseURL: `http://localhost:${port}`,
  },
});
