# Phase 24: Stripe Confirmed and Set Up in Test Mode - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-20
**Phase:** 24-stripe-confirmed-and-set-up-in-test-mode
**Areas discussed:** Your Stripe account, Asking Stripe to sell, Founders' price in Stripe, How prices get into Stripe

---

## Your Stripe account

| Option | Description | Selected |
|--------|-------------|----------|
| New account, my login | A separate "Shaper Assistant" account under his existing (or a new) login, as a sole proprietor | ✓ |
| Brand-new login | A fresh login, e.g. under support@, with nothing tying it to other work | |
| Under my company | Sell through an existing company's Stripe account | |

| Option | Description | Selected |
|--------|-------------|----------|
| Shaper Assistant | Site's own name on checkout and receipts | ✓ |
| My name | His own name as the business name | |

| Option | Description | Selected |
|--------|-------------|----------|
| Vercel "Development" only | Test keys in Vercel's Development settings, pulled to the Mac; never Preview or Production | ✓ |
| Typed into my Mac only | A local file by hand; copied into every worktree | |

| Option | Description | Selected |
|--------|-------------|----------|
| You decide | Whatever Stripe recommends for a Managed Payments account | ✓ |
| One practice copy | Everything in one sandbox | |
| Two practice copies | One to experiment, one kept clean for Phase 32 | |

**User's choice:** New account under his login, as a sole proprietor; "Shaper Assistant"; Vercel Development only; sandboxes left to Claude.

---

## Asking Stripe to sell

| Option | Description | Selected |
|--------|-------------|----------|
| Right away | Apply as soon as the account exists | ✓ |
| After test mode works | Try the prices first, then apply | |

| Option | Description | Selected |
|--------|-------------|----------|
| I draft, you send | Claude writes the numbered questions; he sends them and pastes replies back | ✓ |
| I'll ask in my own words | He asks Stripe himself and reports back | |

| Option | Description | Selected |
|--------|-------------|----------|
| US only at first | Register only in California; abroad keeps the free tier | |
| Everywhere, and register | Worldwide, registering for EU/UK VAT and others | |
| Decide when we hear | Write both routes now, pick only if Stripe says no | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Everywhere it allows | Every country Managed Payments sells to | ✓ |
| Start with a short list | e.g. US, Canada, UK, EU, Australia | |

**User's choice:** Apply right away; Claude drafts, he sends; the no-route is decided when Stripe answers; if yes, everywhere.

---

## Founders' price in Stripe

| Option | Description | Selected |
|--------|-------------|----------|
| Separate founders' prices | Four founders-only prices; half price survives plan changes | ✓ |
| One "half off forever" discount | A 50% coupon that Stripe drops on a plan change | |

| Option | Description | Selected |
|--------|-------------|----------|
| The app grants them | 3 free months with no checkout or card; Stripe sees founders only when they pay | ✓ (with an addition) |
| A Stripe trial, no card | Each founder starts a no-card trial in Stripe's checkout | |

| Option | Description | Selected |
|--------|-------------|----------|
| Go-live day, for everyone | One shared end date | |
| Their first visit after go-live | Each founder's own end date | |
| Decide in Phase 30 | Leave it to the founders' phase | ✓ (leaning go-live day) |

**User's choice:** Separate founders' prices. The app grants the free months, "but when we contact them, lets have a way in place if they love the app so much they want to start paying right away (i.e. end trial and pay now) rather than use for 3 months for free." Start date decided in Phase 30, leaning go-live day.

---

## How prices get into Stripe

| Option | Description | Selected |
|--------|-------------|----------|
| A re-runnable script | Makes every tier and price; reused for live prices; lookup keys | ✓ |
| By hand in the dashboard | 16 entries by hand across test and live | |

| Option | Description | Selected |
|--------|-------------|----------|
| Plain stand-ins | "Low tier" / "High tier", renamed in Phase 27 | ✓ |
| Try a candidate pair | e.g. Good / Epic for a realistic test checkout | |

| Option | Description | Selected |
|--------|-------------|----------|
| In the phase folder | One plain-English page in this phase's folder | ✓ |
| Also as a page I can share | The same page also as a private Artifact | |

**User's choice:** Script, stand-in names, written up in the phase folder.

---

## Claude's Discretion

- Sandbox vs test mode, and how many (default one sandbox unless research says Managed Payments needs the account's own test mode).
- Lookup-key names, script name and flags, how the throwaway checkout is opened.

## Deferred Ideas

- Free-months start date: Phase 30.
- The "start paying now" button and the founders' emails: Phases 29–31.
- The no-route choice if Stripe declines: when the answer arrives.
- Real tier names: Phase 27.
