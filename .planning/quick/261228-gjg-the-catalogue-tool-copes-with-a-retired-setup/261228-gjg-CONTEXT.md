# Quick 261228-gjg: the Stripe setup tool copes with an old setup Stripe won't switch off

## What happened (2026-12-28, the founder's run in the sandbox)

`scripts/stripe-catalog.ts` made the three new portal setups (`manage`, `move-up-month`, `move-up-year`), then stopped on the last step: `You cannot set active: false on your default PortalConfiguration.` The old setup marked `normal` was the first one made in the sandbox, so Stripe made it the account's default. `--check` now says 4 of 4 setups as expected, one line `to switch off: portal setup normal`, and exits 1. Plan 29-09 needs `--check` to exit 0.

The old setup still lets a plan be moved to any price. The app and the test tool always name a setup, so nothing opens it today, but a portal link made without a name would.

## Decisions (locked)

- **D-01** A retired setup that is NOT Stripe's default is switched off, exactly as today.
- **D-02** A retired setup that IS Stripe's default (`is_default` on Stripe's object) is left switched on, and its plan changes are turned off (`subscription_update: { enabled: false }`). Its other features, its mark and everything else stay as they are. Nothing is ever deleted, and no other setup is made the default (Stripe offers no way to choose it in the API).
- **D-03** `--check` passes (exit 0) when the only retired setup still on is the default one and it no longer lets a plan be changed. It says so in one plain line that is not a problem line. While that default setup still lets a plan be changed, `--check` prints one line saying plan changes are still to be turned off, and exits 1.
- **D-04** The plan is idempotent: a second run after D-02 makes no request that changes anything.
- **D-05** Nobody but the founder runs the tool without `--check`, `--describe`. The executor calls Stripe not at all: stand-ins only.

## Files

`lib/billing/portal-configs.ts` (the plan; `observedPortalSetup`, `PortalAction`, `retiredAndSwitchedOn`, the header words that say "a check cannot pass while one is still switched on"), its test, `scripts/stripe-catalog.ts` (`carryOutPortalAction`, the read-back lines, the header and `--describe` words), and whichever test covers the script's lines. No other file. `lib/billing/billing-stand-in*.ts`, `app/`, `components/` and `e2e/` belong to another executor just now.
