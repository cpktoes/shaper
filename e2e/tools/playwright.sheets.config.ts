import { defineConfig, devices } from "@playwright/test";
import base from "../../playwright.config";

/**
 * The measuring and comparison tool for the order form's printed pages (quick 261202-v6c, plans 01-06; deleted in plan 07).
 *
 * It runs only the files ending `.sheets.ts` in this folder — the main suite's own `testMatch` takes `*.spec.ts`, so it never
 * runs these — on one desktop Chromium, one worker, against its own dev server. The server's environment is the main
 * config's (deliberate non-secrets, no real keys, no database).
 *
 *     PW_PORT=3141 npx playwright test -c e2e/tools/playwright.sheets.config.ts measure.sheets.ts
 *
 * Next 16 allows one `next dev` per checkout: if one is already running for this checkout on PW_PORT it is reused, otherwise
 * this starts its own on PW_PORT (3130 when unset — never 3000, which on this Mac has been another project).
 */
const port = Number(process.env.PW_PORT ?? 3130);
const server = Array.isArray(base.webServer) ? base.webServer[0] : base.webServer;

export default defineConfig({
  testDir: ".",
  testMatch: "*.sheets.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  outputDir: "../../test-results/sheets-tool",
  webServer: server
    ? { ...server, command: `npm run dev -- --port ${port}`, url: `http://localhost:${port}/design/outline` }
    : undefined,
  use: { baseURL: `http://localhost:${port}` },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } }],
});
