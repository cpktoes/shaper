---
phase: quick-261228-gjg
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - lib/billing/portal-configs.ts
  - lib/billing/portal-configs.test.ts
  - scripts/stripe-catalog.ts
  - .planning/quick/261228-gjg-the-catalogue-tool-copes-with-a-retired-setup/261228-gjg-SUMMARY.md
autonomous: true
requirements:
  - GJG-01-an-old-default-setup-stays-on-with-its-plan-changes-turned-off
  - GJG-02-check-passes-once-that-is-so

estimate:
  tokens: 30000
  raw_tokens: 30000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "D-01: an old setup that is not Stripe's default is still switched off, exactly as today"
    - "D-02: an old setup that is Stripe's default is left on, and the one request sent about it turns off its plan changes and names nothing else"
    - "D-03: with the four setups right and only that default one still on, with no plan change in it, the read-back finds no problem (exit 0) and says so in one line that is not a problem line"
    - "D-03: while that default one still lets a plan be changed, the read-back prints one line saying plan changes are still to be turned off, and fails (exit 1)"
    - "D-04: once the plan has been carried out, planning again gives no steps at all"
    - "D-05: no test and no step of this work sends Stripe a request"
  artifacts:
    - path: lib/billing/portal-configs.ts
      provides: "the default mark read from Stripe, the new step `turn-off-plan-changes`, its check line, and `retiredSetupNotes`"
      contains: "turn-off-plan-changes"
    - path: lib/billing/portal-configs.test.ts
      provides: "the rule's cases on stand-ins, and the three source checks on the script"
      contains: "oldDefault"
    - path: scripts/stripe-catalog.ts
      provides: "the one narrow request, the line it prints, the information line in the read-back, and the header and --describe words"
      contains: "features: { subscription_update: { enabled: false } }"
  key_links:
    - from: scripts/stripe-catalog.ts
      to: lib/billing/portal-configs.ts
      via: "carryOutPortalAction has a case for the new step (the type check would not notice a missing one, so a test does)"
      pattern: "case \"turn-off-plan-changes\""
    - from: scripts/stripe-catalog.ts
      to: lib/billing/portal-configs.ts
      via: "readBack prints retiredSetupNotes with console.log and keeps it out of the list that decides the exit"
      pattern: "retiredSetupNotes\\(state\\.portalSetups\\)"
---

<objective>
The founder ran the Stripe setup tool in the sandbox. It made the three new customer pages, then stopped on its last step:
Stripe never lets an account's default page be switched off, and the old one is the default. So `--check` can never pass, and
plan 29-09 needs it to.

After this task the tool leaves that old page on and takes the plan moves out of it, and `--check` passes once that is done.

Purpose: a link made without naming a page would open the old one, so nobody may be able to move a plan from it.
Output: the rule and its tests, the script's one new request and its words, and a SUMMARY.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@.planning/quick/261228-gjg-the-catalogue-tool-copes-with-a-retired-setup/261228-gjg-CONTEXT.md
@lib/billing/portal-configs.ts
@lib/billing/portal-configs.test.ts
@scripts/stripe-catalog.ts

## Where and how

- You are in your own worktree, made from `turn-on-pro`. Never `cd`; use absolute paths and `git -C`.
- **Fresh worktree, once, before anything else.** If `node_modules/stripe` is not there, copy the packages in with
  `cp -Rc /Users/kontoes/Code/shaper/.claude/worktrees/photo-trace-int/node_modules <your worktree>/node_modules` (the main
  checkout's packages have no Stripe in them). Then `npx next typegen`.
- **Stripe is never called (D-05).** Do not run `scripts/stripe-catalog.ts` with no option, or with `--check` or `--live`.
  `--describe` is the one form you may run: it needs no key and sends nothing. Stand-ins only.
- Never read, print, list or name any env file. No database, build, browser run or push. No `git add -A`, no `git stash`.
- **Only three code files change.** Everything that reads the changed types was looked up at plan time:
  - `scripts/stripe-test-checkout.ts` hands Stripe's own objects to `observedPortalSetup`, which already carry `is_default`.
  - `lib/billing/test-checkout.test.ts` reads the catalogue script's text, and every line it looks for stays.
  - Both keep passing untouched. `lib/billing/billing-stand-in*.ts`, `app/`, `components/` and `e2e/` belong to another
    executor and read none of these types.

## What Stripe's own types say (node_modules/stripe 23.4.0, read at plan time)

- `Configuration.is_default` is a boolean, always present: "portal sessions will use this configuration unless it is
  overriden when creating the session."
- In `ConfigurationUpdateParams` every feature is optional, and so is every field of `subscription_update`, so a request may
  name `subscription_update.enabled` alone. What a request does not name stays as it was.

## The rule

For each switched-on setup with a retired mark, judged one at a time, in the order Stripe handed them back, after the four
setups are made or repaired:

| Stripe's default? | Can a plan be changed in it (`updateEnabled`)? | Step planned | Line in the read-back | Exit |
|---|---|---|---|---|
| no | either | `switch-off-portal-setup`, as today | the "to switch off" line, as today | 1 |
| yes | yes | `turn-off-plan-changes` | "to turn off: plan changes in ..." | 1 |
| yes | no | none | "left switched on: ...", information only | 0 |

Nothing else about a retired setup is read. Being the default is never a difference on one of the four setups, and an
unmarked default setup is left alone, as today.

## The exact names

- `PortalSetupFromStripe` gets `is_default: boolean`, and `ObservedPortalSetup` gets `isDefault: boolean`. Both required,
  each placed between `active` and `livemode`.
- `PortalAction` gets a fourth member: `{ kind: "turn-off-plan-changes"; id: string; mark: string }`.
- `retiredAndSwitchedOn` (not exported) now returns the setups themselves. A new `retiredActions` (not exported) turns them
  into steps. A new exported `retiredSetupNotes(observed)` returns the information lines.
- `PortalPlan` does not change. The notes are not part of it, so every existing test of a whole plan stays as written.

## The exact lines

| Where | Line |
|---|---|
| `describePortalAction`, new step | `to turn off: plan changes in portal setup ${action.mark} (${action.id}), the old setup that stays on because it is Stripe's default` |
| `retiredSetupNotes` | `left switched on: portal setup ${found.mark} (${found.id}), Stripe's default setup, which can't be switched off; no plan can be changed in it` |
| the script, after the request | `turned off plan changes in portal setup ${action.mark} (${action.id}), which stays on because it is Stripe's default` |
| the script, `--describe` | `old portal setup ${mark}: switched off wherever it is still switched on, never deleted; where it is Stripe's default it can't be switched off, so its plan changes are turned off instead` |

## The code, tried at plan time in a throwaway copy (type check, lint and all the cases below pass)

In `lib/billing/portal-configs.ts`, in place of today's `retiredAndSwitchedOn`:

```ts
/** The switched-on setups carrying a retired mark, in the order Stripe handed them back. */
function retiredAndSwitchedOn(observed: readonly ObservedPortalSetup[]): (ObservedPortalSetup & { mark: string })[] {
  return observed.filter(
    (found): found is ObservedPortalSetup & { mark: string } =>
      found.active && found.mark !== null && RETIRED_PORTAL_MARKS.includes(found.mark),
  );
}

/**
 * What is left to do about the retired setups. One that is not Stripe's default is switched off, whatever it holds. The
 * default one can't be, so its plan changes are turned off, and once they are there is nothing left to do about it.
 */
function retiredActions(observed: readonly ObservedPortalSetup[]): PortalAction[] {
  return retiredAndSwitchedOn(observed).flatMap((found): PortalAction[] => {
    if (!found.isDefault) return [{ kind: "switch-off-portal-setup", id: found.id, mark: found.mark }];
    return found.updateEnabled ? [{ kind: "turn-off-plan-changes", id: found.id, mark: found.mark }] : [];
  });
}

/**
 * One plain line for each retired setup that is rightly still switched on: it is Stripe's default, and no plan can be
 * changed in it. The read-back prints these as information. They are not problems, and they never fail a check.
 */
export function retiredSetupNotes(observed: readonly ObservedPortalSetup[]): string[] {
  return retiredAndSwitchedOn(observed)
    .filter((found) => found.isDefault && !found.updateEnabled)
    .map(
      (found) =>
        `left switched on: portal setup ${found.mark} (${found.id}), Stripe's default setup, which can't be switched off; no plan can be changed in it`,
    );
}
```

In `scripts/stripe-catalog.ts`, the new case in `carryOutPortalAction`, after the switch-off one:

```ts
    case "turn-off-plan-changes":
      await stripe.billingPortal.configurations.update(action.id, { features: { subscription_update: { enabled: false } } });
      console.log(`turned off plan changes in portal setup ${action.mark} (${action.id}), which stays on because it is Stripe's default`);
      return;
```

and in `readBack`, right after the `portal setups:` count line and before `const differing`:

```ts
  for (const line of retiredSetupNotes(state.portalSetups)) console.log(line);
```

## The test helpers, for `lib/billing/portal-configs.test.ts`

`oldDefault` goes right after `oldNormal`; `afterRetiring` goes just above the new planning describe:

```ts
/** The old setup where Stripe made it the account's default, as the sandbox had it on 2026-12-28. */
function oldDefault(overrides: Partial<ObservedPortalSetup> = {}): ObservedPortalSetup {
  return oldNormal({ isDefault: true, ...overrides });
}

/** What Stripe would hold once a plan's steps for the retired setups were carried out. */
function afterRetiring(observed: readonly ObservedPortalSetup[], actions: readonly PortalAction[]): ObservedPortalSetup[] {
  return observed.map((found) => {
    const action = actions.find((entry) => "id" in entry && entry.id === found.id);
    if (action?.kind === "switch-off-portal-setup") return { ...found, active: false };
    if (action?.kind === "turn-off-plan-changes") return { ...found, updateEnabled: false };
    return found;
  });
}
```

## The comments that would now be untrue

| File | Comment | What it must now say |
|---|---|---|
| portal-configs.ts | file header, the paragraph on the old `normal` setup | retired and never deleted; switched off wherever it is on; where it is Stripe's default it can't be, so it stays on and only its plan changes are turned off |
| portal-configs.ts | `RETIRED_PORTAL_MARKS` | switched off or, where it is Stripe's default, left on with its plan changes turned off |
| portal-configs.ts | `PortalAction` | the fourth step, and why there is one |
| portal-configs.ts | `PortalPlan.actions` | "then retired ones dealt with" in place of "switched off" |
| portal-configs.ts | `portalSetupProblems` | "each one is judged alone, so there is nothing to guess" in place of "every one of them is switched off, ..." |
| portal-configs.ts | `planPortalSetups`, both paragraphs | the plan is empty when no retired setup is on, or the only one on is Stripe's default with no plan change in it; a check cannot pass while a retired setup is on, unless it is that one |
| portal-configs.ts | the two new fields | the account's default setup: opened when a link names none, never able to be switched off |
| stripe-catalog.ts | file header, the paragraph on the old setup | Stripe never lets the default be switched off, so there it is left on, its plan changes are turned off and nothing else about it is touched |
| stripe-catalog.ts | file header, the list of what a run prints | the "left switched on" line after the three count lines, and the "turned off plan changes" line among the changes, each with `normal (<its id>)` |
| stripe-catalog.ts | file header, "so `--check` cannot pass while one can still be opened" | unless it is Stripe's default and no plan can be changed in it, so `--check` cannot pass while an old setup can still move a plan |
| stripe-catalog.ts | `readBack` | the information line, and that it is true only when no plan can be changed in an old setup |
| stripe-catalog.ts | `carryOutPortalAction` | the default's plan changes alone are turned off; only that feature is named, and Stripe leaves the rest as it was |
| stripe-catalog.ts | in `main`, "an old setup is switched off last" | "is dealt with last" |
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: The rule: an old setup that is Stripe's default stays on, and only its plan changes are turned off</name>
  <files>lib/billing/portal-configs.test.ts, lib/billing/portal-configs.ts</files>
  <read_first>
    - lib/billing/portal-configs.ts: the header (lines 1 to 28), `RETIRED_PORTAL_MARKS`, `PortalSetupFromStripe`, `observedPortalSetup`, `ObservedPortalSetup`, `PortalAction`, `retiredAndSwitchedOn`, `portalSetupProblems`, `planPortalSetups`, `describePortalAction`
    - lib/billing/portal-configs.test.ts: the helpers (lines 53 to 197), the "old normal setup" describe (from line 751), `keptByStripe` (line 828), the `describePortalAction` describe (line 1042)
    - node_modules/stripe/esm/resources/BillingPortal/Configurations.d.ts lines 24 to 72
  </read_first>
  <behavior>
    Existing helpers: `ON_EVERY_SETUP` gains `isDefault: false`, and `keptByStripe` gains `is_default: false`. The existing cases for the old normal setup stay word for word (D-01), except "no step of any plan is a delete": its second plan also holds `oldDefault({ id: "bpc_normal_twin" })`, and the kinds expected are create-portal-setup, switch-off-portal-setup, turn-off-plan-changes, update-portal-setup.

    New describe, "planPortalSetups: an old setup that is Stripe's default stays on, and only its plan changes are turned off (D-02)":
    - The four plus `oldDefault()`: actions are exactly one `{ kind: "turn-off-plan-changes", id: "bpc_normal", mark: "normal" }`, no problems, asExpected 4.
    - `[oldDefault(), setup("founders")]`: three creates (manage, move-up-month, move-up-year), then that same step last.
    - The four plus `oldDefault({ updateEnabled: false })`: actions [], problems [], asExpected 4 (D-03).
    - Carried out with `afterRetiring` and planned again, for three starts: `[oldDefault()]`, `[oldNormal()]`, `[oldDefault(), oldNormal({ id: "bpc_normal_twin" })]`. The first plan has one step for each old setup; the second plan is actions [], problems [], asExpected 4 (D-04).
    - The four plus `oldDefault()` and `oldNormal({ id: "bpc_normal_twin" })`: turn-off-plan-changes for bpc_normal, then switch-off-portal-setup for bpc_normal_twin.
    - The four plus `oldNormal({ updateEnabled: false })`: still switched off, because it is not the default (D-01).
    - With headline "Something else", products null, prorationBehavior "always_invoice" and cancelEnabled false: the default one with updateEnabled false plans nothing, and with plan changes on it plans the one step. Nothing else is compared.
    - `fourWith(setup("manage", { isDefault: true }))` plans nothing and counts 4; so do the four plus `oldDefault({ id: "bpc_own", mark: null })`.
    - `[oldDefault({ livemode: true })]` under a test key: no actions.

    New describe, "retiredSetupNotes: one plain line for an old setup that is rightly still on (D-03)":
    - The four plus `oldDefault({ updateEnabled: false })`: exactly the one "left switched on" line from the table, with normal and bpc_normal.
    - An empty list for the four plus each of: nothing; `oldDefault()`; `oldNormal({ updateEnabled: false })`; `oldDefault({ active: false, updateEnabled: false })`; `oldDefault({ mark: null, updateEnabled: false })`.
    - An empty list for `fourWith(setup("manage", { isDefault: true }))`.

    In the existing describes:
    - Reading back: `observedPortalSetup(keptByStripe("manage")).isDefault` is false, and with `is_default: true` it is true.
    - `describePortalAction({ kind: "turn-off-plan-changes", id: "bpc_old", mark: "normal" })` is the exact "to turn off" line from the table.
  </behavior>
  <action>
    Write the tests above first, with the two helpers from the context section, importing the type PortalAction and the function retiredSetupNotes. Run `npx vitest run lib/billing/portal-configs.test.ts --maxWorkers=2`: 19 tests failed when this was tried at plan time (the new cases that need the rule, the delete one, and the four "everything about the ... setup is carried across" ones, which now expect isDefault). Commit the test file alone as `test(261228-gjg): what should happen to an old Stripe page that can't be switched off`.

    Then change portal-configs.ts, using the exact names, lines and code in the context section. Add is_default to PortalSetupFromStripe and isDefault to ObservedPortalSetup, both required, and carry it across in observedPortalSetup. Add the fourth member to PortalAction (D-02). Replace retiredAndSwitchedOn with the version given, add retiredActions and the exported retiredSetupNotes beside it, and have the last line of planPortalSetups spread retiredActions(observed) where it spread retiredAndSwitchedOn(observed). Add the new case to describePortalAction. Leave PortalPlan, portalSetupProblems, findPortalSetupId and setupDifferences doing exactly what they do today: being the default is never compared on one of the four.

    Correct the seven portal-configs.ts comments in the table, in plain English and in the file's own voice. The file stays free of any import but the price list beside it.

    Commit the source file as `feat(261228-gjg): an old Stripe page that can't be switched off keeps on, with no way to move a plan`.
  </action>
  <verify>
    <automated>npx vitest run lib/billing --maxWorkers=2 && npx tsc --noEmit && npm run lint</automated>
  </verify>
  <acceptance_criteria>
    - The new tests were seen to fail before the change (19 at plan time), and the SUMMARY says how many.
    - All vitest files under `lib/billing` pass; the type check is clean; lint has no errors and no warning in a file named here (three old warnings in other files are there today).
    - `grep -c 'kind: "turn-off-plan-changes"' lib/billing/portal-configs.ts` prints 2 (the type and the step).
    - The existing expectations about `switch-off-portal-setup` are unchanged in the diff, apart from the one kinds list.
  </acceptance_criteria>
  <done>The plan turns off plan changes in an old default setup and switches every other old one off; planning again after either gives no steps; the information line exists only for the default one with no plan change in it.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: The script sends the one narrow request, and its check passes once that is done</name>
  <files>lib/billing/portal-configs.test.ts, scripts/stripe-catalog.ts</files>
  <read_first>
    - scripts/stripe-catalog.ts: the header (lines 1 to 48), the import block (lines 76 to 89), `readBack` (197 to 221), `carryOutPortalAction` (332 to 351), the `--describe` branch (361 to 378), the comment at lines 424 and 425
    - lib/billing/portal-configs.test.ts lines 987 to 996 (how a test reads the script's text)
    - lib/billing/test-checkout.test.ts lines 1346 to 1363 (what it looks for in the script; do not edit it)
    - node_modules/stripe/esm/resources/BillingPortal/Configurations.d.ts lines 584 to 762
  </read_first>
  <behavior>
    New describe at the end of portal-configs.test.ts, "the catalogue script and an old setup that is Stripe's default". It reads `scripts/stripe-catalog.ts` as text once, the way the existing "reads the setups with that request and that reader" test does, and never runs it:
    - "turns off its plan changes and names nothing else in that request (D-02)": the text contains `stripe.billingPortal.configurations.update(action.id, { features: { subscription_update: { enabled: false } } })` and the "turned off plan changes" line from the table.
    - "prints the line for one that is rightly still on as information, never among the lines that fail a check (D-03)": the text contains `for (const line of retiredSetupNotes(state.portalSetups)) console.log(line);`, and `retiredSetupNotes(` appears in the script exactly once.
    - "says in its description what becomes of an old setup, both ways": the text contains the `--describe` line from the table.
  </behavior>
  <action>
    Write the three tests first, run the file and see exactly those three fail. Commit the test file alone as `test(261228-gjg): what the Stripe setup tool should send and say about the old page`.

    Then change stripe-catalog.ts, using the exact lines and code in the context section. Import retiredSetupNotes. Add the new case to carryOutPortalAction: it sends the one feature and no name, mark, address or other feature (D-02), and never uses portalParamsForStripe, which would rewrite the whole setup. Print the notes in readBack before the list that decides the result, and leave that list, the three count lines, the last line and the exit codes as they are: the new step already reaches the list through describePortalAction, so a check fails until it is done (D-03). Change the one line in the `--describe` branch, broken over lines the way the price line above it is.

    Correct the six stripe-catalog.ts comments in the table. In the header, never write retiredSetupNotes with an opening bracket after it, or the count in the second test is off.

    Run `npx --no-install tsx scripts/stripe-catalog.ts --describe` and read the old setup's line. That is the only form of the script you may run (D-05). Stripe's SDK may print a line there suggesting a plugin: ignore it and install nothing.

    Commit the script as `feat(261228-gjg): the Stripe setup tool finishes its run and its check can pass`.
  </action>
  <verify>
    <automated>npx vitest run lib/billing --maxWorkers=2 && npx tsc --noEmit && npm run lint</automated>
  </verify>
  <acceptance_criteria>
    - Three tests were seen to fail before the change; all vitest files under `lib/billing` pass after it, `test-checkout.test.ts` untouched among them; type check and lint as in Task 1.
    - `npx --no-install tsx scripts/stripe-catalog.ts --describe` exits 0 and prints the new "old portal setup normal" line.
    - `git diff --stat <the commit your worktree started at> -- lib scripts app components e2e` names only the three code files of this plan.
    - No commit holds a file that is not named in this plan.
  </acceptance_criteria>
  <done>A run turns off the old default page's plan changes and ends with the catalogue as expected; the read-back fails before that and passes after it, with one plain line saying why that page is still on.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| The founder's terminal to Stripe | The script holds a secret key and changes what a paying shaper's page offers |
| A Stripe page to a paying shaper | What the opened setup allows is what a shaper can do to a plan |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-gjg-01 | Elevation of privilege | the old default setup, opened by a link that names no setup | medium | mitigate | Its plan changes are turned off, and the check fails until they are |
| T-gjg-02 | Tampering | a check that passes too easily | medium | mitigate | It passes only for a setup that is Stripe's default AND has no plan change; tests cover each half alone |
| T-gjg-03 | Tampering | the request rewriting more of the setup than meant | low | mitigate | The request names one feature; a test pins its exact text |
| T-gjg-04 | Information disclosure | the secret key | low | mitigate | No new line prints anything but a mark and a setup's id; the script's key guard and redaction are untouched |
| T-gjg-05 | Denial of service | cancelling and card updates on the old page | low | accept | They stay as they are (D-02): a shaper who reached that page could still cancel or change a card, which is safe |
</threat_model>

<verification>
The verify line of each task, each command read to its exit. No test runs the script against Stripe or a pretend Stripe: the rule
is proved on stand-ins and the script's text is pinned. The first real proof is the founder's own run.

After the merge, for the founder and not the executor: one run without options in the sandbox, which should print the
"turned off plan changes" line, the three counts, the "left switched on" line and "catalogue as expected", and exit 0. A second
run should say "nothing to change".
</verification>

<success_criteria>
- `--check` can pass in the sandbox while the old default page is on, and only once no plan can be moved from it.
- An old setup that is not the default is treated exactly as before.
- Three code files changed; nothing under `app/`, `components/` or `e2e/`; Stripe never called.
</success_criteria>

<output>
Write `.planning/quick/261228-gjg-the-catalogue-tool-copes-with-a-retired-setup/261228-gjg-SUMMARY.md` in plain English and commit
it alone, by its explicit path, as `docs(261228-gjg): what the Stripe setup tool does now`, so it is not lost with your worktree.
It holds: what now happens to the old page, the four exact lines, the gates' results with the counts of tests seen to fail
first, anything that differs from this plan, and the founder's one run that is still to come.

Every commit message ends with the trailer `Co-Authored-By: <your own model's name> <noreply@anthropic.com>`. Do not touch
STATE.md, ROADMAP.md or REQUIREMENTS.md.
</output>
