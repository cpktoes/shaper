---
phase: 32-test-money-run-through-and-go-live
plan: 05
subsystem: billing
tags: [stripe, test-money, start-line, built-app]
status: complete

requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "scripts/stripe-dev.ts and lib/billing/dev-forward.ts, the start line and its rules"
provides:
  - "scripts/stripe-dev.ts --built: the same start line, with the built app in place of the developer's"
  - "lib/billing/dev-forward.ts: NPM_START_SCRIPT, AppScript, the built option, buildReady, LOCAL_SITTING_ENV"
  - "lib/billing/return-path.ts: localSittingOpen, and allowedOrigin taking this Mac's address in a sitting on the built app"
affects: [32-06, 32-07, "Thursday's sittings"]

actuals:
  tokens: 9832   # chars/4 over this plan's own diffs, up to its last code commit
  tasks: 3    # the plan's two, and the one added after the first hand-back
  commits: 3

tech-stack:
  added: []
  patterns:
    - "The script looks at the disk; the rules are handed the answer and decide"

key-files:
  created: []
  modified:
    - lib/billing/dev-forward.ts
    - lib/billing/dev-forward.test.ts
    - scripts/stripe-dev.ts
    - lib/billing/return-path.ts
    - lib/billing/return-path.test.ts

key-decisions:
  - "A built app takes http://localhost as the place to come back to only in a sitting the start line opened, and never on Vercel (the orchestrator, 2026-12-30)"
  - "Vercel's word for the place must be missing, empty or development. Any other word is closed, so a new kind of deployment starts closed too"

requirements-completed: []
completed: 2026-12-30
---

# Phase 32 Plan 05: The start line can start the built app Summary

**One word at the end of the start line, `--built`, starts the app the way the live site runs it, and lets it take test payments on this Mac.**

## For the payment review: one payment rule was changed

A built app used to turn away every purchase, move up and cancel on this Mac, with "Payment isn't open yet." `allowedOrigin` in `lib/billing/return-path.ts` took only the live site's address in a production build (Phase 29's IN-03). The plan did not know this. The orchestrator asked for a narrow way through, closed by default.

A production build now takes `http://localhost:<port>` only when both of these are true:

1. `SHAPER_LOCAL_SITTING` is exactly `1`. Only `scripts/stripe-dev.ts --built` sets it, in memory, for the app it starts.
2. `VERCEL_ENV` is missing, empty or `development`. Any other word is closed, `production` and `preview` among them.

Anything else means the live site only, as before. On Vercel nothing changes, even if somebody sets the name there by mistake.

**The third condition, a test key, already holds and needed no new code.** `keyPlace` (`lib/billing/stripe-client.ts:51`) uses a live key only where `VERCEL_ENV` is `production`, and there the sitting is always closed. The three real roads ask for Stripe before they ask for the address (`app/actions/billing.ts:601`, `:771`, `:863`), so with a live key they have already stopped. A test holds the two rules together. No key is read or passed.

**The settings are read while the server runs, not written in by the build.** Three things say so:

- Next's guide, `environment-variables.md`: only names that start `NEXT_PUBLIC_` are written in at build time.
- Next's own list of what a build writes in (`node_modules/next/dist/build/define-env.js`) has `NODE_ENV` and neither of these two.
- A finished build already in the photo-trace-int folder. Its server file still reads `process.env.SHAPER_TIERS_LIVE,process.env.VERCEL_ENV`, while `allowedOrigin` there has `NODE_ENV` written in as `!0`. `allowedOrigin` is in none of its browser files.

So one build serves both, and the start line decides.

`app/actions/billing.ts`, `checkout.ts`, `sync.ts` and `move-up.ts` were not touched.

**Any build made before this change must be made again.** The one now in photo-trace-int is older.

## The sweep: what else a built app on this Mac might refuse

By reading the code and the installed packages. Nothing was built or started here.

| Where | What it asks | Stops a sitting? |
| --- | --- | --- |
| `lib/billing/return-path.ts:101` (Choose, Move Up, Manage, Cancel) | Where to come back to from Stripe | It did. Fixed above |
| `lib/billing/stripe-client.ts:51`, `:362` | A test key is refused where `VERCEL_ENV` is `production` | No |
| `lib/entitlements-server.ts:113`, `lib/entitlements/reader.ts:446` | Plans are off on a Preview, and on when the switch is 1 | No |
| `lib/entitlements-server.ts:118`, `:129` | The picker and the stand-in plans are off in a built app | No for real accounts. The See the App As picker is gone |
| `lib/billing-stand-in-server.ts:29`, `app/test-stripe/page.tsx:35`, `app/test-your-plan/page.tsx:32` | The pretend shapers and pages are off | No. Sittings use real test accounts |
| `lib/launch-day-server.ts:48` | The stand-in launch day is off | No for the sittings. **It does stop Thursday's look at the notice of the new terms.** Make that on the developer's app |
| The way back (`components/billing/plan-return.tsx`) | Nothing about the build | No |
| `app/api/webhooks/stripe/route.ts:41`, `lib/billing/webhook.ts:208` | The signing value, and test messages with a test key | No. The value is looked up by name on every message |
| The refund (`route.ts`, `noteRefund` and `endPlanOfCharge`) | Only the key, as above | No |
| `lib/contact/delivery.ts:50`, `lib/contact/plan-notice.ts:277` | Whether a real note may go to support@ | No. With no Resend key on this Mac no note is sent, as on the developer's app. A built app ignores the stand-in that holds notes back, so with a key there a real note would go out |
| `app/actions/account.ts:460`, `lib/billing/server-deps.ts:75` | Ends the plan first; refuses only on a Preview | No |
| Clerk's development keys: `@clerk/nextjs` `server/utils.js:145` and `:155`, `utils/feature-flags.js:4`, `@clerk/shared` `proxy.mjs:58-61` | A built app needs both Clerk keys set; it has no keyless mode; the proxy is for live keys only | No, as `vercel env run` hands both keys over |
| Cookies | The app sets none marked Secure. Clerk's sign-in cookies are set by Clerk's own browser script, the same script on both apps | Not expected |
| Next's own check on a press (`action-handler.js`) | The page's address and the server's must match | No, on `http://localhost:3000`. No rule of its own for a built app |

**One thing only a real start can show:** a person signed in with a development Clerk key on a built app. The repo's built-site tests load pages with those keys, but only signed out (`playwright.prod.config.ts`). So the orchestrator should sign in once on the built app before the founder sits down.

Nothing bigger was found.

## For the walk sheet and the orchestrator

**1. The start line for a sitting on the built app**, the sheet's own line with `--built` at its end:

```bash
SHAPER_TIERS_LIVE=1 npx vercel env run -- npx tsx scripts/stripe-dev.ts --built
```

It is up when it says these two lines. The second is the one the sheet already quotes, unchanged:

```
This is the built app, the way the live site runs it.
Ready: the app is up at http://localhost:3000 and Stripe's test messages reach it. Ctrl-C here stops both.
```

**2. Before it, a build made in the same folder, with the plans switched on for the build as well as for the start:**

```bash
SHAPER_TIERS_LIVE=1 npx vercel env run -- npm run build
```

This line was not run here. Nobody on this Mac may have a file of production settings in the folder while a build is made: Next.js would read it, and the build would point at the real boards (CLAUDE.md, Database). The founder's file is written only on the day it is used, after the sittings. The start line's own message for "no build" points at the walk sheet, so the sheet must carry this build line.

**3. Read the build's own list of pages once**, for the home page, the pricing page and a design page. The gate's SUMMARY should say whether each is made fresh on every visit.

**4. What is different in a built app:**

- There is no See the App As picker and no stand-in cookie works. The looks that need them, Thursday's look at the notice of the new terms among them, are made on the developer's app first.
- A fix in the middle of a sitting needs a new build. The line without `--built` stays the fallback.
- A phone can't reach this Mac's own address, so what needs a real phone is seen on the live site on launch day.
- Open it as `http://localhost:3000`. `127.0.0.1` or this Mac's network name can't start a payment.

## What was built

- `readDevOptions` knows `--dry-run` and `--built`, in either order, and refuses everything else, live first.
- `NPM_START_SCRIPT` is `next start`. A test holds it to package.json, as `next dev` is held.
- With `--built` the app gets the same port and the same settings, the signing value among them, and `SHAPER_LOCAL_SITTING`. How that value is asked for, kept, handed over and struck out was not touched.
- With no finished build, one line and nothing started: "There is no finished build in this folder. Make one first (the walk sheet has the line), then type the same line again. Nothing was started." Stripe's tool is not even asked.
- A finished build is known by `.next/BUILD_ID`, the file `next start` itself refuses to start without. The developer's app keeps its work in `.next/dev` and never makes it.

## The two dry runs, as they printed

`npx --no-install tsx scripts/stripe-dev.ts --dry-run`, exit 0:

```
Dry run: nothing was started, Stripe's tool was not run and the port was not touched.
Stripe's tool: found at ~/.stripe/bin/stripe.
A real start would do these four things, in this order:
1. Ask Stripe's tool for its signing value (stripe listen --print-secret) and keep the answer in memory only.
2. Start Stripe's tool listening and passing each test message on to localhost:3000/api/webhooks/stripe.
3. Start the app the way npm run dev does (next dev) on port 3000, with the signing value in its settings as STRIPE_WEBHOOK_SECRET.
4. Stop both when either one ends, or on Ctrl-C.
The signing value is never shown, never written to a file and never put on a command line.
```

The same with `--built`, exit 0. Two lines differ:

```
The build: there is none in this folder yet, so a real start would stop here. Make one first (the walk sheet has the line).
3. Start the built app the way npm run start does (next start) on port 3000, with the signing value in its settings as STRIPE_WEBHOOK_SECRET, and SHAPER_LOCAL_SITTING set to 1, so payments can come back to this Mac.
```

## Checks

- `npx vitest run lib/billing --maxWorkers=2`: exit 0, 30 files, 3548 tests, with `lib/entitlements/switch-source.test.ts`
- `npx tsc --noEmit`: exit 0
- `npm run lint`: exit 0 (3 warnings in files this plan does not touch)

Not run here: a build, and a real start of the built app. Both are the orchestrator's.

## Commits

- `78865718` feat(32-05): the start line can start the built app, with --built at its end
- `cf16c391` docs(32-05): the start line's own notes say when to use the built app and what it can't do on this Mac
- `1a0492fb` feat(32-05): a built app on this Mac can take test payments, only when the start line opens it

## Deviations from Plan

- A third task was added on the orchestrator's word: the payment rule above, in two files the plan did not list.
- One older test was changed: the one that holds how `return-path.ts` reads its settings. It allowed one read, `NODE_ENV`, in its literal form. That read is still held as it was, and the two new ones are held by name beside it. The older cases that refuse `localhost` in a production build pass unchanged.

## Self-Check: PASSED
