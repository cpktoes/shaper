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
  - "lib/billing/dev-forward.ts: NPM_START_SCRIPT, AppScript, the built option, buildReady"
affects: [32-06, 32-07, "Thursday's sittings"]

actuals:
  tokens: 5900   # chars/4 over the diff from the base commit to the last task commit
  tasks: 2
  commits: 2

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

key-decisions:
  - "The rule that stops a built app on this Mac from opening Stripe's page (allowedOrigin) was left alone: it is outside this plan, it is payment path, and a security review asked for it"

requirements-completed: []
completed: 2026-12-30
---

# Phase 32 Plan 05: The start line can start the built app Summary

**One word at the end of the start line, `--built`, starts the app the way the live site runs it. But a built app on this Mac can't open Stripe's page yet, so the sittings can't buy on it until one more rule is settled.**

## Settle this before Thursday's sittings

**A built app on this Mac turns away every purchase, move up and cancel.** The shaper reads "Payment isn't open yet."

- Why: before Stripe's page is opened, `allowedOrigin` in `lib/billing/return-path.ts` checks where the browser is, so Stripe knows where to send the shaper back to. In a production build it takes only `https://www.shaperassistant.com`. `http://localhost:3000` is refused. Phase 29's code review asked for that (IN-03, commit `ef3ddc7f`), and `lib/billing/return-path.test.ts` holds it.
- All the real roads ask it: Choose, Move Up, and Manage and Cancel (`app/actions/billing.ts`).
- This plan did not know it. Found by reading the code and its tests; no build was made here to see it on screen.
- It was not changed here. That file is outside this plan, it is payment path, and the rule is there on purpose.

Two ways forward, for the orchestrator:

1. **Hold the sittings on the developer's app**, with the line that already works. Use the built app for the looks that press no payment button. Nothing to build. LAUNCH-01's "on a production build" is then not proven by the sittings.
2. **Let a built app take `http://localhost:<port>` when it is not on Vercel's production or preview.** The same setting (`VERCEL_ENV`) already decides that a test key is never used on the live site. It is a small change to a payment rule with its own tests to change, so it wants the payment builder and the payment review.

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
- It can't open Stripe's page, as above.

## What was built

- `readDevOptions` knows `--dry-run` and `--built`, in either order, and refuses everything else, live first.
- `NPM_START_SCRIPT` is `next start`. A test holds it to package.json, as `next dev` is held.
- With `--built` the app gets the same port and the same settings, the signing value among them. How that value is asked for, kept, handed over and struck out was not touched.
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
3. Start the built app the way npm run start does (next start) on port 3000, with the signing value in its settings as STRIPE_WEBHOOK_SECRET.
```

## Checks

- `npx vitest run lib/billing --maxWorkers=2`: exit 0, 28 files, 3414 tests
- `npx tsc --noEmit`: exit 0
- `npm run lint`: exit 0 (3 warnings in files this plan does not touch)

Not run here: a build, and a real start of the built app. Both are the orchestrator's.

## Commits

- `78865718` feat(32-05): the start line can start the built app, with --built at its end
- `cf16c391` docs(32-05): the start line's own notes say when to use the built app and what it can't do on this Mac

## Deviations from Plan

- The script's header also says that a built app on this Mac can't open Stripe's page. If way 2 above is built, take that last sentence out of the header.
- No test that was there before was changed. The made-up programs were given the one new question, whether a build is there.

## Self-Check: PASSED
