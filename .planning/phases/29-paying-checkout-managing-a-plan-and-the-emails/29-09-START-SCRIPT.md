---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 09
part: "Task 1, part 1 only: the start script"
status: part-complete
subsystem: payments
tags: [stripe, webhook, start-script, signing-secret, dev-server, vitest]
key-files:
  created:
    - scripts/stripe-dev.ts
    - lib/billing/dev-forward.ts
    - lib/billing/dev-forward.test.ts
  modified: []
actuals:
  tokens: 17588   # chars/4 over the 70,354 characters of added and removed lines across the three files; this note is not counted
  tasks: 0        # no whole task of the plan is finished: this is the first half of Task 1
  commits: 5      # the script with its tests, two small fixes, this note twice
---

# Phase 29 Plan 09, part 1: the start script

**One line the founder types starts the app with Stripe's test messages reaching it. He types no secret, none is shown, and none is written down.**

This is not the plan's summary. Plan 29-09 is not finished: the second half of Task 1 (reading the sandbox and the development database, checking the walk sheet), the founder's sitting (Task 2) and the record of it (Task 3) are still to do. There is no `29-09-SUMMARY.md` on purpose.

## The line

In the worktree's folder, with any other dev server stopped first:

```
SHAPER_TIERS_LIVE=1 npx vercel env run -- npx tsx scripts/stripe-dev.ts
```

Leave it running. Ctrl-C stops both the app and Stripe's tool.

To see what it would start, with nothing started, no key needed and Stripe's tool not run:

```
npx --no-install tsx scripts/stripe-dev.ts --dry-run
```

## What it does

1. Asks Stripe's command-line tool for the value it signs its messages with, using the tool's own option for that, and keeps the answer in memory.
2. Starts Stripe's tool listening and passing each test message on to `localhost:3000/api/webhooks/stripe`.
3. Starts the app the way `npm run dev` does, on the same port, with the signing value in the app's own settings under the name the app already reads (`STRIPE_WEBHOOK_SECRET`).
4. When the app answers and the tool has said it is listening, says one line: `Ready: the app is up at http://localhost:3000 and Stripe's test messages reach it. Ctrl-C here stops both.`
5. Stops both when either one ends, or on Ctrl-C.

Each line either program prints is shown with `stripe:` or `app:` in front, so it is plain which one is talking.

## How the signing value is kept out of sight

- It is never printed. Stripe's tool prints it when it starts, so everything the tool and the app print is put together into whole lines first and anything shaped like a signing value or a Stripe key is replaced by `<signing value>` before the line is shown. A value that arrives in two pieces is whole again by the time it is looked at, and a test cuts the value at every possible place to prove it.
- It is never written to a file. The script and its helper write no file at all, and a test reads both to hold that.
- It is never on a command line, where a list of running programs could show it. It goes to the app only through the app's settings. A test checks every command the script builds.
- Stripe's tool is never passed its live flag. The script refuses to run with that flag in its own arguments, or with a live Stripe key anywhere in its settings, and says the name of the setting, never the key.
- Stripe's tool is started with a short list of settings (where programs and its own sign-in are found, the language, a proxy) and no key at all: not the app's Stripe key, not the database.

## When it stops before starting anything

Each of these is one plain line, and nothing is started:

| What is wrong | What it says |
|---|---|
| Stripe's tool is not installed | it was looked for on the PATH and at `~/.stripe/bin/stripe` |
| The line was typed without `npx vercel env run --` in front, so no test key reached it | what the line needs in it, and to type it whole as the walk sheet has it |
| Port 3000 is already in use | stop that dev server yourself, then type the same line again. The script never stops another program |
| Stripe's tool is not signed in, or its sign-in has expired | the one line that mends it: `~/.stripe/bin/stripe login --new-session` |
| `PORT` is not a whole number from 1024 to 65535 | so |

While it is running: if Stripe's tool stops or loses its sign-in, it says which, gives the same one line that mends it, and stops the app too. If the app stops, it stops Stripe's tool too and points at the app's last lines.

## How it was checked

| Check | Result |
|---|---|
| `npx vitest run lib/billing/dev-forward.test.ts lib/billing/stripe-isolation.test.ts lib/entitlements/names-source.test.ts --maxWorkers=2` | 3 files, 290 tests, all passed; 111 of them are the new file's |
| `lib/billing/stripe-isolation.test.ts` | passes unedited |
| `npx tsc --noEmit` | exit 0 |
| `npx eslint` on the three files | exit 0 |
| `npx --no-install tsx scripts/stripe-dev.ts --dry-run` | exit 0, prints `localhost:3000/api/webhooks/stripe`, and `grep -c 'whsec_'` on its output is 0 |
| The same dry run with the live flag, with `PORT=80`, with a mistyped option | each refused in one line, exit 1 |
| Every unit test that walks the source folders (43 files) plus the new file, on one worker | 43 of 44 files passed, 2,020 of 2,021 tests. The one failure is not this work's: see "A finding" below |
| The whole unit suite, `npx vitest run --maxWorkers=2` | started, then stopped by me after 26 minutes without an answer: see below |

The dry run's own words, as run in this worktree:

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

The 111 tests hand the script's rules made-up programs and a made-up signing value. None starts a real program or reaches the network.

## The whole unit suite was not finished, and what was run in its place

The plan names three checks: the two unit files, the type check and the dry run. All three were run and passed. Beside them I started the whole unit suite, because several tests read every source file and could notice new ones. With other work running on the Mac it had given no answer after 26 minutes and the Mac's load had climbed past 30, so I stopped my own run, by its process id, and ran in its place every unit test that reads the source folders: 43 files, on one worker, 97 seconds. Those are the only unit tests that can change their answer when three new files appear that nothing else imports.

That narrower run earned its keep. It found that the helper had spelled the plans' go-live switch in code, which a standing rule allows in two files only (`lib/entitlements/switch-source.test.ts` and `lib/pro-files/route-source.test.ts`). Fixed in the third commit: the refusal for a line typed without the Vercel command now quotes the line from that command on, and the script's header still shows the whole line as a comment, held to the switch's real name by a test.

The 365 unit files that do not read the source folders were not run here. The orchestrator's own full run after the merge covers them.

## A finding, not this work's

`components/locks/locks-source.test.ts` fails in this worktree: "only the two lock windows and the full-rack window ask for a ground of their own". It finds a fifth window asking for one, `components/billing/your-plan-dialog.tsx`. That file and the test are both as they were in the commit this worktree started from (93de14fa); nothing under `components/` was touched here. So the brief's "every unit test is green in your base" does not hold for this one test. I did not edit the test or the window: either Your plan's window should be added to that test's list on purpose, or the window should stop asking for its own dimmed ground. That is a ruling for the orchestrator.

## What was not checked, said plainly

**The script has never been started for real, and Stripe's tool has never been run by an agent, not even for its version or its help.** That was the ruling. So three things are known only from reading, and the founder's first real start is their first run:

1. **The part that touches the Mac.** Every decision is in `lib/billing/dev-forward.ts` and is tested. The thin file that hands over the real things (`scripts/stripe-dev.ts`: starting the two programs, looking at the port, hearing Ctrl-C) passes the type check and the dry run, but its starting and stopping of real programs has not been exercised.
2. **The words Stripe's tool uses.** The script tells a lost sign-in from a plain stop by looking for clue words in the tool's last lines (expired, login, authorization, API key). If Stripe words it differently, the script still stops the app and still shows the line that mends a sign-in, only under the "stopped" sentence instead of the "no longer signed in" one. It takes the tool's "Ready" line as the sign it is listening, and after 15 seconds says ready anyway once the app is up.
3. **The shape of the signing value.** It is taken to be `whsec_` followed by 24 to 256 letters and digits, which is what Stripe's tool has printed for years. If the tool printed anything else, the script would refuse with "Stripe's tool did not hand over its signing value" and start nothing. It would not start the app with a wrong value.

If the first real start goes wrong, the line it prints says which of the cases above it is.

## Left for the orchestrator, because they need a key or the database

- The plan's precondition (`scripts/stripe-catalog.ts --check` through the Vercel command) and the same check inside the task's verify line: skipped here, not run.
- All of part 2 of Task 1: the column check, reading the founder's test plan back, checking the walk sheet's lines against the sandbox, and adding `## The second sitting` to `29-SANDBOX.md`. The task's last verify step (the count of that heading) belongs to that part.
- The walk sheet (`29-WALK.md`, plan 29-08's) should quote the start line exactly as above. The helper holds the line from the Vercel command on as `START_LINE_FROM_VERCEL`, and a test holds the script's own header to the whole line, switch included.

## Where this differs from the plan

**1. The helper holds more than the four functions the plan lists.** The plan names `signingValueFrom`, `hideSigningValues`, `forwardAddress` and `devServerEnv`; all four are there and behave as written. Beside them the helper holds every other decision the script makes, so each could be tested with made-up programs as the ruling asked: putting output together into whole lines (`lineHider`), the port from `PORT` (`devPortFrom`), the settings Stripe's tool is handed (`toolEnv`), where the tool is looked for (`toolPlaces`), the script's own arguments (`readDevOptions`), a live key in the settings (`liveKeySettingIn`), a lost sign-in or a plain stop (`whyToolEnded`), and the whole run from first line to last (`runDevForward`). The script file is left with only the real programs, the real port and the real Ctrl-C.

**2. Stripe's tool is handed a short list of settings and no key** (added; not in the plan). The line is typed through the Vercel command, which puts the app's Stripe key and the database's address into the script's settings. Stripe's tool needs neither: it keeps its own sign-in in the home folder. Handing it everything would have meant the database's address sat in a second program for no reason. If the tool ever turns out to need a setting that is not on the list, the list is `TOOL_SETTINGS` in the helper.

**3. It refuses to start with no test key** (added). Without one the app would start and every checkout would say payment is not open, which reads like a fault in the app. The usual cause is typing the line without `npx vercel env run --` in front, so the refusal quotes the whole line.

**4. It never looks for Stripe's tool inside a folder of installed packages** (added). Running through `npx` puts the project's own package folder on the PATH. A package that happened to carry a program named `stripe` could otherwise have been started in the tool's place.

**5. A Ctrl-C in the first second or two** (added, second commit). Pressed while the tool is still being asked for its value, it says "Stopped. Nothing was started." and starts neither program.

**6. More checks were run than the plan names:** the linter on the three files, and every unit test that reads the source folders, as told above.

**6a. The refusal for a missing test key does not quote the whole start line** (changed, third commit). It quotes it from `npx vercel env run --` on, because the first word of the whole line is the plans' switch and only two files may name that in code. The plan's artifact list is unaffected: the founder's line is unchanged.

**7. The checkout is the agent worktree**, not the phase worktree the plan names, and the commits were made there, as the orchestrator ruled.

No other file was touched. No package was installed. Nothing here is a stand-in or a to-do left in the code.

## Commits

- `0703e8d6` feat(29-09): one line starts the app with Stripe's test messages reaching it, and no secret is typed or shown
- `0a27463a` fix(29-09): Ctrl-C just as Stripe's tool answers stops before either program starts
- `18d8dc44` docs(29-09): the start script, how it was checked and what is left
- `4683964b` fix(29-09): the start script's helper no longer spells the plans' switch in code

## The first real start (2026-12-28)

The founder's first start stopped at once: Stripe's tool 1.57.0 will not listen unless it is told which messages to pass
on (`must specify events to forward using --events, --all-snapshot, or --all-thin`). The script now gives it the app's own
list, `STRIPE_EVENTS` in `lib/billing/webhook.ts`: the same eight the live address will be sent. Started again for real on
port 3105: the app came up, the tool said it was ready with its signing value struck out, the pricing page answered 200, an
unsigned message was refused with 400, and no signing value showed anywhere in the output. No message from Stripe itself
had arrived yet; the founder's sitting shows that.
