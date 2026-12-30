---
phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
plan: 04
subsystem: launch
tags: [email, resend, clerk, launch-day, legal]

requires:
  - phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
    provides: "the words page and its reader (31-01), the day reader and the two notice counts (31-02), the launch-day rule (31-03)"
provides:
  - "the thank-you email as plain text and plain HTML, held to the words page"
  - "a command that writes the email for real days, or refuses in one sentence"
  - "the founder's command for the list of addresses, which prints counts only"
  - "the founder's step sheet for sending it from Resend"
affects: [31-06, 31-07, 32]

actuals:
  tokens: 18600
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "a founder-run command is an exported function with its settings and its client handed in, so its test needs no service"

key-files:
  created:
    - lib/launch/launch-email.ts
    - lib/launch/launch-email.test.ts
    - scripts/build-launch-email.ts
    - lib/launch/account-list.ts
    - lib/launch/account-list.test.ts
    - scripts/list-account-emails.ts
    - .planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/31-EMAIL-SAMPLE.txt
    - .planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/31-EMAIL-SAMPLE.html
    - .planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/31-SEND-SHEET.md
  modified: []

key-decisions:
  - "The text and the HTML are written from one list of blocks, so they can't say different things"
  - "Both commands refuse a place inside any git checkout, not only this one"
  - "The list is refused when Clerk's total differs from the accounts read, so nobody is left off unseen"

requirements-completed: [LAUNCH-03]

coverage:
  - id: D1
    description: "The email says the words page's words, in text and HTML, with the app's own names, numbers and addresses"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/launch-email.test.ts"
        status: pass
    human_judgment: true
    rationale: "The founder looks at 31-EMAIL-SAMPLE.html in a browser and on his phone"
  - id: D2
    description: "The email can't be made for a day the site won't keep"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/launch-email.test.ts#when the email may be made"
        status: pass
    human_judgment: false
  - id: D3
    description: "The list command writes one column of addresses and prints counts only"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/account-list.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The founder's step sheet for sending"
    requirement: "LAUNCH-03"
    verification: []
    human_judgment: true
    rationale: "He reads it once before his sitting and says if a step is unclear"

duration: 25min
completed: 2026-12-30
status: complete
---

# Phase 31 Plan 04: The Thank-You Email, Its List and the Send Sheet Summary

**The thank-you email is finished as plain text and plain HTML held to the words page, one command makes it only for days the site will keep, another lists the addresses and prints only counts, and one sheet takes the founder from an empty Resend page to a sent email**

## Accomplishments

- A line the founder changes in part 6 of the words page fails a test until the email follows.
- The email command refuses while the new terms are not live, with under 14 days' notice, with pages live less than a day, or once launch day has come. It agrees with the terms' fill-in command on every pair of days tried.
- The list command reads every account or none, writes one column for its owner alone, and never prints an address or the key.
- Nothing was sent, no list was made, and neither command was run for real.

## Task Commits

1. **Task 1: the email, its rule, its command and the samples** - `39c23a81` (feat)
2. **Task 2: the list and its command** - `4d3c801e` (feat)
3. **Task 3: Resend's pages and the send sheet** - `33ee7331` (docs)

In tasks 1 and 2 the test was run first and failed for want of the file, then committed with the code, as the plan asks for one commit a task.

## Checks

| Check | Result |
|---|---|
| `lib/launch/launch-email.test.ts` | 38 passed |
| `lib/launch/account-list.test.ts` | 29 passed |
| `lib/launch`, `lib/entitlements` and `lib/legal` | 33 files, 2,083 passed |
| The whole unit suite | exit 0: 464 files, 24,464 passed, 2 skipped |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0, three old warnings in other files |

What the commands said in this checkout, each with exit 1 and nothing written:

- The email, with today's terms: "The terms page has no new-terms day yet: the new terms are not live, so the email can't be made."
- The email, to a folder in the repository: "The folder is inside the project. Pick one outside it, so an email with real days in it is never committed."
- The list, with `--check` and no settings file: "CLERK_SECRET_KEY did not reach this command. Nothing was read."

## For the founder to decide

**Resend's acceptable-use page asks for more than an address.** It says: "All mail must be sent to recipients who have explicitly opted in to receive communications from you." Nobody was asked at sign-up. Its limits page says a paused account's emails "are rejected", and that account also carries the Contact page's messages. The sheet puts this to him in step 1: ask Resend's support first, or go on. The plan did not have it.

## What Resend's pages say (all read 2026-12-30)

| # | Question | The page's own words | Address |
|---|---|---|---|
| 1 | Finished HTML in a broadcast? | Not said for the dashboard. "If you copy and paste content from other rich or plain text applications, the editor maintains formatting consistency." For templates only: "paste or drag in your HTML or React Email content". The API takes `html` and `text`. | docs/dashboard/broadcasts/editor, docs/dashboard/templates/create-template, docs/api-reference/broadcasts/create-broadcast |
| 2 | Subject, preview, From, Reply-To | "Add a `from` name and address", "Create a subject for your email", and "optional fields such as a different Reply-to address, a topic, preview text for email clients, and a scheduled time to send" | docs/dashboard/broadcasts/editor |
| 3 | The test email | "Click `Test email` and add one or more email addresses". "Test emails do not include any custom Reply-To address." Whether the unsubscribe link works in a test: not said. | the same page |
| 4 | The import: header row, repeats, unsubscribed | Not said on the dashboard's page. The API's page says of contacts that already exist: "Defaults to `upsert`." | docs/dashboard/contacts/add-contacts, docs/api-reference/contacts/create-contact-import |
| 5 | The 100 a day | "broadcasts count against your contacts instead"; free plan: "unlimited emails to up to 1,000 contacts per month" | pricing, docs/knowledge-base/account-quotas-and-limits |
| 6 | A postal address added by itself? | Not said. Bulk email must "Include a valid address and company name in the email". | legal/acceptable-use (updated December 9th, 2026) |
| 7 | Taking someone off, and the mark | "More options", then "Delete contact"; many at once with "Delete" in the bulk actions bar. "unsubscribed Contacts won't be removed from your account". Whether the mark survives a new load, or removing and adding back: not said. | docs/dashboard/contacts/manage-contacts, docs/dashboard/contacts/managing-unsubscribe-list |

All addresses are under resend.com. The sheet hands every "not said" to his own eyes.

## Deviations from Plan

**1. Resend's pages were read with plain page downloads.** This agent had no web-fetch tool. Nothing about the project or its owner was in a request.

**2. [Rule 2 - Missing critical] The list is refused when it was not read whole.** Clerk's total must equal the accounts read. Without it, an account deleted during the read could push another off the list.

**3. The unsubscribe line is set by hand in Resend.** The HTML shows the same words as the text, so its last line shows Resend's marker. Resend's page only promises the marker works as a link's target, and a copy from a browser can break it. So the sheet has him make "Unsubscribe from news and offers" the link itself.

**4. Three things on the sheet beyond the plan:** the opt-in rule above, a look that open and click tracking is off, and adding only new people by hand later, because Resend does not say what a second load does to an unsubscribed mark.

**5. The list command imports one small check (is this place inside a checkout?) from the email command,** so no file was added outside the plan's list.

## Known Stubs

None. The samples' days are made up and say so in the text one.

## Threat Flags

None beyond the plan's own register. No route, action or webhook was added or changed, no package was added, and `scripts/mark-early-users.ts` is unchanged.

## User Setup Required

His sitting, on `31-SEND-SHEET.md`, at least a day after the new pages go live.

## Next Phase Readiness

- At his end-of-phase look: open `31-EMAIL-SAMPLE.html` in a browser and on a phone, and read the sheet once.
- If he changes a line in part 6 of the words page: change `lib/launch/launch-email.ts`, then write the samples again with `WRITE_PHASE31_EMAIL_SAMPLE=1 npx vitest run lib/launch/launch-email.test.ts`.

## Self-Check: PASSED
