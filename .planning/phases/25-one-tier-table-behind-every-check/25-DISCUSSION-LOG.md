# Phase 25: One Tier Table Behind Every Check - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-21
**Phase:** 25-one-tier-table-behind-every-check
**Areas discussed:** The go-live switch, Trying the tiers at home, The hand-marked accounts

Six billing to-dos matched the phase by keyword; the founder chose "None — leave them" (all belong to Phases 29–32).

---

## The go-live switch

| Option | Description | Selected |
|--------|-------------|----------|
| Vercel setting | Per-environment setting; one deliberate flip + redeploy (~2 min); no per-page cost; Instant Rollback undoes it | ✓ |
| Database setting | Flips at once with no deploy, but Preview reads the same production database and every page must read it | |

| Option | Description | Selected |
|--------|-------------|----------|
| Same as live | Preview keeps the switch off; tiers are tried on his own machine | ✓ |
| Switch on in Preview | Try locks on a Preview link, but against real accounts in production | |

| Option | Description | Selected |
|--------|-------------|----------|
| On at home | Development setting has the switch on; the dev server behaves as after go-live | ✓ |
| Off unless I turn it on | Dev server behaves like today's live site until flipped | |

**User's choice:** all recommended options.

---

## Trying the tiers at home

| Option | Description | Selected |
|--------|-------------|----------|
| Picker in the gear menu | "See the app as" row in App Default Settings, dev server only, proven dead on the live site | ✓ |
| Hidden setting only | Browser tools or a special address, like the test suite | |

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, a fourth choice | Free / Low tier / High tier / As the live site is today | ✓ |
| No, three tiers only | Today's site seen by turning the Development setting off | |

| Option | Description | Selected |
|--------|-------------|----------|
| Both | Signed in it overrides his development account's tier; signed out it shows a visitor's locks; works on his phone over Wi-Fi | ✓ |
| Signed in only | Picker only when signed in | |

**User's choice:** all recommended options.

---

## The hand-marked accounts

| Option | Description | Selected |
|--------|-------------|----------|
| High tier, no end date | Keep exactly today's Pro; Phase 30 settles what founders get after go-live | ✓ |
| High tier until a date | An end date now, e.g. go-live + 12 months | |

| Option | Description | Selected |
|--------|-------------|----------|
| Leave it until go-live | App stops reading it (a test proves it); kept as the record of who was marked so the move can re-run; cleared at go-live | ✓ |
| Clear it straight away | The move script removes it once the count reads back | |

| Option | Description | Selected |
|--------|-------------|----------|
| High tier for good | His own account high tier in the record, beside the separate `role: founder` mark | ✓ |
| Same as other hand-marked | Treated like every other hand-marked account | |

| Option | Description | Selected |
|--------|-------------|----------|
| Mark, then re-run the move | Set the Clerk mark, re-run the re-runnable move script; the mark alone does nothing | ✓ |
| No new Pro until go-live | Move happens once | |
| A grant script now | A separate grant/take-back script, head start on the free-accounts to-do | |

**User's choice:** all recommended options.

---

## Claude's Discretion

- How the reader learns the tier on each request (a record read vs an app-written Clerk mark), with the constraint that
  the database record is the source of truth.
- The table's name and columns, the switch variable's name, the picker's storage, how the e2e suite sets tiers, shim vs
  delete for `isPremiumClaims`, feature ids and the table's shape.

## Deferred Ideas

- Clearing the old marks (Phase 32); what hand-marked accounts get after go-live (Phase 30); a free-accounts tool and
  discount codes (Phases 29–31).
