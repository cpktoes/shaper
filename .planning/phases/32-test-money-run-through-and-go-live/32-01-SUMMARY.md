---
phase: 32-test-money-run-through-and-go-live
plan: 01
subsystem: billing
tags: [stripe, live-key, catalogue, go-live]
status: complete

requires:
  - phase: 24-stripe-confirmed-and-set-up-in-test-mode
    provides: "scripts/stripe-catalog.ts and its price list"
provides:
  - "scripts/stripe-catalog.ts: --account, the account line, no replacement of a live price, and the live key from CATALOG_ENV_FILE only"
  - "lib/billing/catalog-key-file.ts: where the key file may be, what it may hold, when it is deleted"
  - "catalogueCommand in scripts/stripe-catalog.ts: the whole command, testable with a made-up Stripe"
affects: [32-07, "32-GO-LIVE.md"]

actuals:
  tokens: 16600   # chars/4 over the diff from the plan's base commit to the last task commit
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "The whole command is run in a test with a made-up Stripe that writes down every request, so the order is proven: a refusal before any write"

key-files:
  created:
    - lib/billing/catalog-key-file.ts
    - lib/billing/catalog-key-file.test.ts
  modified:
    - lib/billing/stripe-catalog.ts
    - lib/billing/stripe-catalog.test.ts
    - scripts/stripe-catalog.ts

key-decisions:
  - "Any difference in a live price stops the run, not only its amount: tax, currency and product are fixed in the same way"
  - "A live look that finds everything as expected deletes the key file too, since nothing is left to run"

requirements-completed: [LAUNCH-02]
completed: 2026-12-30
---

# Phase 32 Plan 01: The live catalogue run made safe to type Summary

**The live run stops unless it is in the Stripe account whose id was typed, it can never replace a live price, and its key comes from one small file that is deleted when the run ends well.**

## The founder's lines for the go-live page, as built

**Before you start.** Open the live Stripe dashboard for Shaper Assistant (not the sandbox) and find the account's id. It starts `acct_`. Copy it into the two lines below in place of `acct_THE_ID`.

**1. In Terminal, go to the project folder.**

```bash
cd ~/Code/shaper/.claude/worktrees/photo-trace-int
```

**2. Copy the live secret key in Stripe's dashboard, then paste this line.** It writes the key into a small file in your Downloads folder. You never type the key and it is not shown.

```bash
(umask 077; printf 'STRIPE_SECRET_KEY=%s\n' "$(pbpaste)" > ~/Downloads/stripe-live-key.txt)
```

You should see: nothing at all.

**3. Look first. This changes nothing.**

```bash
CATALOG_ENV_FILE=~/Downloads/stripe-live-key.txt npx --no-install tsx scripts/stripe-catalog.ts --live --check --account acct_THE_ID
```

You should see these six lines first, with your own account's id and name in the second:

```
key: sk_live (live mode)
account: acct_... (Shaper Assistant)
LIVE MODE: reading the real catalogue; nothing is changed
products: 0 of 2 as expected
prices: 0 of 8 as expected
portal setups: 0 of 7 as expected
```

Then a list of what is missing: lines that start `missing:`, and six that say a portal setup `can't be planned: no price was found`. That is right for a new account: nothing has been made yet. The last line is `The key file is still there for the next run. To delete it: rm ~/Downloads/stripe-live-key.txt`.

**4. The run. It makes the real products and prices.**

```bash
CATALOG_ENV_FILE=~/Downloads/stripe-live-key.txt npx --no-install tsx scripts/stripe-catalog.ts --live --account acct_THE_ID
```

You should see the key and account lines, `LIVE MODE: this makes real products and prices`, then 17 lines that start `made`, and at the end:

```
products: 2 of 2 as expected
prices: 8 of 8 as expected
portal setups: 7 of 7 as expected
catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode true on every object
The key file ~/Downloads/stripe-live-key.txt is deleted.
```

**5. When you need the key for nothing else, empty the clipboard.**

```bash
pbcopy < /dev/null
```

**If you see anything else, stop and send the lines to the agent. No line ever holds the key, so they are safe to copy.**

| You see | What it means | What to do |
| --- | --- | --- |
| An `account:` line with a name or id that is not Shaper Assistant's | The key is from another account | Stop. Don't change the id to match. Copy the key again from the right account and do step 2 again |
| `This key belongs to the Stripe account ..., not ...` | The id you typed and the key don't match. Nothing was changed | Check both in the live dashboard |
| `A live run needs --account ...` | The id was left out. Nothing was changed | Type the line again with it |
| `acct_THE_ID is not a Stripe account's id ...` | The id was not put in | Put your own in |
| `What the key file holds is not a Stripe secret key ...` | Something else was on the clipboard | Copy the key again, then step 2 again |
| `The key file must hold one line and nothing else ...` or `The key file is not there ...` | It is the wrong file, or no file | Do step 2 again |
| `--live was given but the key is a test key ...` | The key is the sandbox's | Copy the live one, then step 2 again |
| `Stripe did not accept this key ...` | The key was copied short, or replaced in Stripe | Copy it again, then step 2 again |
| `differs: price ... A live price is never replaced by this command ...` | A price is there at another amount. Nothing was changed | Stop and send the lines |
| `Could not finish: ...`, or some `made` lines and no `catalogue as expected` | The run stopped part of the way | Send the lines. The same run line is safe to type again: it makes only what is still missing |
| `The key file could not be deleted ...` | Everything was made, but the key is still on your Mac | Paste the `rm` line it gives |

If you stop for the day, delete the file yourself: `rm ~/Downloads/stripe-live-key.txt`.

## For whoever writes the go-live page

- **Where the account's id is.** The command prints it on the `account:` line, but the founder must read it from the live dashboard and compare. Copying it from the command's own line would check nothing. Where the dashboard shows it was not looked up here.
- **The same key goes into Vercel.** This file is deleted after a clean run. If Stripe shows a live key only once, the key must reach Vercel's setting from the same copy, before anything else is copied. Put the two steps side by side.
- **Use the full secret key.** A restricted key may not be allowed to read its own account, and the run would then end with `Could not finish`.
- **The hand-made live product** ("Shaper Assistant subscription") is not on this command's list, so the run neither touches it nor speaks of it. Archiving it stays its own step.
- The folder in step 1 is the one the walk sheets use. If the go-live page names another checkout, change that line.

## What was built

- **Task 1.** `--account` takes an account's id and nothing else. The first request of every run that reaches Stripe is `stripe.accounts.retrieveCurrent()` (`GET /v1/account` in the installed 23.4.0, checked in its types and its source). It prints `account: <id> (<name>)`, plain characters only, 80 at most. A live run with no id typed, or any run with another account's, stops there with exit 1.
- **Task 2.** With a live key a price that differs is a stop, never a replacement. There is no option past it. An empty live account still plans two products and eight prices, and the sandbox works as before.
- **Task 3.** `--live` without `CATALOG_ENV_FILE` is refused before any key is read. The file must be a plain file outside every checkout, holding the one key line. Only a file read that way is ever deleted, and it is read once more just before.

## Checks

- `npx vitest run lib/billing --maxWorkers=2`: exit 0, 29 files, 3491 tests
- `npx tsc --noEmit`: exit 0
- `npm run lint`: exit 0 (3 warnings in files this plan does not touch)
- The search for a live key's shape in the script and the rules: none found
- With the made-up Stripe: a wrong or missing account sends one request, the read of the account, for the look and the run alike. A live price that differs sends no request that writes. The clean run sends 17 that write and the file is gone.
- Real files, no key: a file with two settings was refused, exit 1. A file inside the checkout was refused, exit 1. The line that writes the key file was tried in zsh and bash with a made-up clipboard: one line, readable by its owner only. All were deleted.

**Not run: any request to the real Stripe, test or live.** The plan asked for one read-only look at the practice account. The orchestrator's brief for this run ruled out running the script against Stripe, so that look has not been made. It is one line, it changes nothing, and it would show the real `account:` line before launch day:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check
```

## Commits

- `ff742601` feat(32-01): the catalogue command says whose Stripe account it is in, and a live run needs that account typed
- `b7769165` feat(32-01): with a live key the catalogue command never replaces a price
- `fd4d7681` feat(32-01): the live key comes from one small file outside the project, and the file goes away after a clean run

## Deviations from Plan

- **The practice look was not run**, as above.
- **The command's body moved into a function** (`catalogueCommand`), with its way to Stripe handed in, so the order of its requests is tested. It still runs only when started as a script. Nothing it sends to Stripe changed, apart from the new first read.
- **One older test sentence changed:** the refusal of an unknown option now lists `--account` too.
- **Any difference in a live price stops the run**, not only the amount. A replacement for its tax or currency would strand a paying shaper in the same way.
- **A value that is not a Stripe key gets its own sentence** when it came from the file, because the old one talks about Vercel.
- The rule for the key file imports the price list's own check of a key. That file imports no Stripe code.

## Self-Check: PASSED
