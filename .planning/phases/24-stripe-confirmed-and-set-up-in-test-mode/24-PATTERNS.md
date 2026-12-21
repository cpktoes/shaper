# Phase 24: Stripe Test Mode - Pattern Map

**Mapped:** 2026-12-21
**Files:** 8 new (lib/billing x5, scripts x2, one isolation test); analogs 8/8

| New file | Role | Data flow | Analog | Match |
|---|---|---|---|---|
| lib/billing/stripe-catalog.ts | pure utility (catalogue, key guard, diff planner) | transform | lib/premium.ts | role-match |
| lib/billing/stripe-catalog.test.ts | test | transform | lib/premium.test.ts | exact |
| lib/billing/portal-configs.ts (+ .test.ts) | pure data | transform | lib/premium.ts / .test.ts | role-match |
| lib/billing/founders-guard.ts (+ .test.ts) | pure utility | transform | lib/premium.ts (pure, takes unknown, imports nothing) | role-match |
| scripts/stripe-catalog.ts | script, re-runnable + `--check` | batch / external API | scripts/seed-blanks.ts | exact |
| scripts/stripe-test-checkout.ts | script | request-response | scripts/seed-blanks.ts | role-match |
| lib/billing/stripe-isolation.test.ts (no app code imports stripe) | source-contract test | file-I/O | lib/photo-isolation.test.ts (also lib/units-isolation.test.ts) | exact |

## Pattern assignments

### scripts/stripe-catalog.ts and scripts/stripe-test-checkout.ts (analog: scripts/seed-blanks.ts)
- Header comment (lines 40-59): "nothing in package.json, no npm script; `--no-install` means npx can only run the tsx already in node_modules". Phase 24 differs: D-13 allows the `stripe` dependency, so drop the "no dependency" part but keep no npm script. Commands are written as `npx --no-install tsx scripts/<name>.ts [--check]`.
- Option parsing is pure and returns `{ ok:false, reason }`. The script does `console.error(options.reason); process.exitCode = 1; return;` (lines 80-84). Put the parser in lib/billing so it is tested.
- Env loading (lines 86-98). Use `STRIPE_ENV_FILE` in place of `SEED_ENV_FILE`. Never print the key.
```ts
const envFile = path.resolve(process.cwd(), process.env.SEED_ENV_FILE ?? ".env.local");
if (existsSync(envFile)) {
  delete process.env.DATABASE_URL;
  process.loadEnvFile(envFile);
} else if (process.env.SEED_ENV_FILE) {
  throw new Error(`SEED_ENV_FILE names ${process.env.SEED_ENV_FILE}, which does not exist`);
}
if (!process.env.DATABASE_URL) { throw new Error("no DATABASE_URL — ... or set SEED_ENV_FILE"); }
```
- Heavy imports are dynamic, after env load, and relative: `const { db } = await import("../lib/db/client");`. Do the same for `stripe` and `../lib/billing/stripe-catalog`.
- `--check` is read-only, exits 1 on any mismatch (including a missing price), and prints names and counts only. Mutating mode refuses a non-test key unless `--live` is given.

### lib/billing/*.ts (analog: lib/premium.ts)
- Pure module: a doc comment saying "Pure on purpose: it imports nothing, so it is tested in isolation". It exports constants plus functions that take `unknown` or enums. Example: `export function isPremiumClaims(claims: unknown): boolean { if (typeof claims !== "object" || claims === null) return false; ... }`.
- founders-guard: take a tier/interval enum only, never a browser-supplied price id. Never return a `founder_*` key for a non-founder.

### Tests (analog: lib/premium.test.ts)
```ts
import { describe, expect, it } from "vitest";
import { isPremiumClaims, PREMIUM_PLAN } from "./premium";
describe("isPremiumClaims — the one premium reader (D-01, D-20)", () => {
  it.each([["no claims", undefined], ...])(...)
```
Vitest runs in the node environment, with `include: lib/**/*.test.ts` and `components/**/*.test.ts`. Use `it.each` tables, with no network and no Stripe account.

### Isolation test (analog: lib/photo-isolation.test.ts lines 1-50)
- Imports: `readdirSync, readFileSync, statSync` from `node:fs`, `join, relative, sep` from `node:path`, and `fileURLToPath` from `node:url`.
- `const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));` (lib/ is the test's folder, so lib/billing/ needs `"../.."`).
- `WALKED_FOLDERS = ["app","components","lib","db","scripts"]`, walked fresh on each run. Comments are stripped before matching. Each rule is a small pure function over (path, source), so a final case can feed it an invented offender and watch it fail.
- Write the rule as a boundary: only `lib/billing/**` and `scripts/stripe-*.ts` may import `stripe`. Do not list today's files.

## Shared patterns
- Secrets: the key is read from the env only, never logged, never committed. Files named `.env*` are never read.
- Server-only env keys follow the `RESEND_API_KEY` handling in lib/contact-server.ts and lib/clerk-webhook.ts (skip when unset). These were not opened here, so the planner should read them if the script needs that shape.
- The signed-webhook pattern is app/api/webhooks/clerk/route.ts + lib/clerk-webhook.ts + lib/clerk-webhook-test-signing.ts. It is the analog for later phases (29/30), not for Phase 24.

## No analog
- 24-STRIPE-ANSWERS.md is a documentation page. Use the RESEARCH.md structure.

## Metadata
Scope: scripts/, lib/. Analogs read: seed-blanks.ts (header and env block), premium.ts, premium.test.ts, photo-isolation.test.ts (head). Not read: check-preference-columns.ts, clerk-webhook files.
