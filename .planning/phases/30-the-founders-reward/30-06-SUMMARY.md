---
phase: 30-the-founders-reward
plan: 06
subsystem: billing
status: complete
tags: [early-users, half-price, agreement-window, terms-of-service, seller-line, billing, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-02: the early user's first purchase and its words (early-copy.ts), the stand-in's early choices, asEarlyUser"
  - phase: 30-the-founders-reward
    provides: "plan 30-04: the move up at the right price (moveUpOfferOf, the words-changed answer with why and halfPriceEndedAt), every-door.test.ts"
  - phase: 30-the-founders-reward
    provides: "plan 30-05: what was in the base this plan started from"
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "the agreement window, the stored words and their version, 29-WORDS.md and the test that holds the code to it"
provides:
  - "lib/legal/documents.ts: termsEffectiveDay(markdown) and isTermsDay, the day on the Terms page's Effective date line"
  - "lib/legal/read-document.ts: readTermsDay(), the server's one read of that day (cached per request), null when it cannot be read"
  - "lib/billing/billing-copy.ts: the terms line in both windows' words (TermsLine, termsLineOf, termsLineText, TERMS_LINE_ROUTE); agreementWords(lookupKey, termsDay), agreementText, agreementWordsVersion(termsDay) in place of the constant; moveUpWords/moveUpText/moveUpWordsVersion take the day; agreementClosedWords for a window that sells nothing; the new words beside the box"
  - "lib/billing/early-copy.ts: termsDay required on EarlyAgreementInput and EarlyMoveUpInput"
  - "lib/billing/checkout.ts and move-up.ts: the day is handed in by the server, and the outcome no-terms-day stops a sale before any yes is stored"
  - "app/actions/billing.ts: every action that builds words reads the day on the server first; no action gained a parameter"
  - "app/layout.tsx and components/billing/agreement-window.tsx: the window is handed the day as a short text; the Terms link opens a new tab; a closed window (title, try again, Cancel) when there is no day"
  - "e2e/helpers/terms.ts: termsDay(), the browser suite's read of the real Terms file"
  - "e2e/early-window.spec.ts: every early user's window walked on a computer, an iPhone and an Android phone, with pictures"
  - "lib/seller-server.ts: sellerAnswer() and sellerAnswerOf(), the one read of the seller's two settings (SHAPER_SELLER_NAME, SHAPER_SELLER_ADDRESS); it logs nothing and throws nothing"
  - "lib/billing/seller-line.ts: SELLER_COPY (soldBy, byEmail, notSet) and SELLER_BY_EMAIL, the words around the seller, with no name and no address in them"
  - "app/actions/billing.ts: sellerLine(), the eighth billing action, which answers a signed-in caller with payment open and nobody else; startCheckout and startMoveUp refuse on a built site with no seller"
  - "components/billing/agreement-window.tsx: the seller's block above the box in both windows; the box and the button wait for it"
  - "playwright.config.ts: a made-up seller for the browser suite's own server"
  - "e2e/seller-line.spec.ts: the block, the wait, the one ask, the phones, and the address's absence from every page's own HTML"
affects: [30-07, 30-08, 30-09, 31, 32]

actuals:
  tokens: 110033   # chars/4 over the diffs: 78,877 for Tasks 1 and 2 (315,509 characters, 28 files) plus 31,156 for Task 3 (124,624 characters, 11 files)
  tasks: 3
  commits: 3       # the three task commits; the two summary commits and the orchestrator's one test commit are not counted

tech-stack:
  added: []
  patterns:
    - "A date that is evidence is typed once, in the page it belongs to, and read by the server wherever the words are built. The browser is handed the day as a short text and never the page."
    - "If a fact the words need cannot be read, nothing is sold: the press answers try again, no yes is stored and no page of Stripe's is opened."
    - "A link inside a window that must stay open is written after the box in the page and drawn above it, so a keyboard's first stop stays the box."
    - "A tap area on a phone is a fixed 44 dots centred on the words, never so many dots added above and below: two phones draw the same words at two heights."
    - "A browser test that opens a second page first makes sure the dev server has built that page, so the first page does not load itself again under the test."
    - "A private fact that must be shown to a buyer lives in server settings, is read in one file, and reaches a browser only as one action's answer to a caller who can buy. Never a prop, never the page."
    - "A setting's name never stands beside a value in any file but the browser suite's own config, where each value says it is made up. A source test walks the folders for it."
    - "A browser test finds the price by its place in the window (the first words that hold a dollar amount), never by its typed wording, so the words can be changed without it."

key-files:
  created:
    - e2e/early-window.spec.ts
    - e2e/helpers/terms.ts
    - lib/seller-server.ts
    - lib/seller-server.test.ts
    - lib/billing/seller-line.ts
    - lib/billing/seller-line.test.ts
    - lib/billing/seller-source.test.ts
    - e2e/seller-line.spec.ts
  modified:
    - lib/legal/documents.ts
    - lib/legal/documents.test.ts
    - lib/legal/read-document.ts
    - lib/legal/wiring.test.ts
    - next.config.ts
    - lib/billing/billing-copy.ts
    - lib/billing/billing-copy.test.ts
    - lib/billing/early-copy.ts
    - lib/billing/early-copy.test.ts
    - lib/billing/checkout.ts
    - lib/billing/checkout.test.ts
    - lib/billing/move-up.ts
    - lib/billing/move-up.test.ts
    - lib/billing/billing-stand-in.ts
    - lib/billing/billing-stand-in.test.ts
    - lib/billing/purchase-path.test.ts
    - lib/billing/every-door.test.ts
    - app/actions/billing.ts
    - app/layout.tsx
    - components/billing/agreement-window.tsx
    - components/billing/phase29-words.test.ts
    - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md
    - e2e/billing.spec.ts
    - e2e/move-up.spec.ts
    - e2e/pricing.spec.ts
    - e2e/early-user.spec.ts
    - lib/db/ownership.test.ts
    - playwright.config.ts
    - .planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md

key-decisions:
  - "The Terms' day is read from the Terms page's own Effective date line and is part of the stored words and their version, so a yes always names the Terms it was given under. Changing that line changes every version on purpose."
  - "With no readable day nothing is sold, at the first purchase and at the move up alike, under a new outcome of its own (no-terms-day) that the buyer sees as try again."
  - "The Terms link is drawn above the box and written after it in the page, so the pinned rule that a keyboard's first stop is the box stays true without touching the pinned test."
  - "The link's tap area on a phone is a fixed 44 dots. The first version added 12 dots above and below the words, which came to 42 on an Android phone, and the browser test caught it."
  - "The seller's name and address are in no file. They come from two server settings, are read in one file, and are sent only as the answer to a signed-in shaper's open payment window. They are outside the stored words, so a changed address changes no version."
  - "A built site with a setting missing sells nothing, in the window and on the server. A development copy with none draws one line that says so and goes on working."
  - "The email sentence under the seller is the short one the founder asked for on 2026-12-29. The five days are no longer on the screen; the go-live page tells him to answer within five days."
  - "Vercel now calls the write-only kind of setting Secret (it used to be Sensitive) and allows it in Development. The go-live step says Secret, Production only, and says that leaving Development out is a choice."

requirements-completed: [FOUND-02, FOUND-03]

coverage:
  - id: D1
    description: "Both windows, for every buyer, carry the line that names the Terms and their day, read from the Terms page; the line is in the stored words and their version"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/billing-copy.test.ts, lib/billing/early-copy.test.ts, lib/legal/documents.test.ts"
        status: pass
      - kind: unit
        ref: "components/billing/phase29-words.test.ts (the code against 29-WORDS.md, line for line)"
        status: pass
      - kind: e2e
        ref: "e2e/billing.spec.ts, e2e/move-up.spec.ts, e2e/pricing.spec.ts, e2e/early-user.spec.ts (desktop; billing and move-up on iphone and android too)"
        status: pass
    human_judgment: false
  - id: D2
    description: "If the day cannot be read nothing is sold: try again, no yes stored, no page of Stripe's opened"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/checkout.test.ts, lib/billing/move-up.test.ts, lib/billing/every-door.test.ts, lib/billing/purchase-path.test.ts"
        status: pass
      - kind: unit
        ref: "lib/legal/wiring.test.ts (the closed window has no box and no button to pay; the Terms file is packed with every server route)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The words Terms of Service are a link that opens the Terms in a new tab and leaves the window open, the box ticked and the page where it was"
    requirement: FOUND-02
    verification:
      - kind: e2e
        ref: "e2e/early-window.spec.ts#w7 (desktop, iphone, android)"
        status: pass
      - kind: unit
        ref: "components/billing/stripe-tab.test.ts (narrowed by the orchestrator in commit 81490933: one link, to the Terms, and nothing else)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The new words beside the box, in both windows (D-18)"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/billing-copy.test.ts, components/billing/phase29-words.test.ts"
        status: pass
    human_judgment: true
    rationale: "The second sentence of the words beside the box is proposed for the founder to mark up (29-WORDS.md, Words worth a second look)."
  - id: D5
    description: "An early user sees the right window in every state, and a window left open across the end of the 60 days cannot buy at the old price"
    requirement: FOUND-03
    verification:
      - kind: e2e
        ref: "e2e/early-window.spec.ts#w1 to w6 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D6
    description: "On a phone, upright and on its side, each window opens at its first line with the plan and its price in sight"
    requirement: FOUND-03
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts#b8 and e2e/move-up.spec.ts#m12 (unchanged, iphone and android); e2e/early-window.spec.ts#w8; e2e/seller-line.spec.ts#s5 with the seller's block in"
        status: pass
    human_judgment: true
    rationale: "The founder accepts the look from pictures. The full set is taken by the orchestrator once the shorter words are merged."
  - id: D7
    description: "The seller's name and address in both windows, above the box, no smaller than the price, with how to get it by email (D-19)"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/seller-server.test.ts (the rule, and the real actions answering each kind of caller)"
        status: pass
      - kind: unit
        ref: "lib/billing/seller-line.test.ts, lib/billing/seller-source.test.ts, lib/db/ownership.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/seller-line.spec.ts#s1 to s6 (desktop, iphone, android)"
        status: pass
    human_judgment: true
    rationale: "The founder reads the block in the pictures, and reads his own name and address in the first live window (go-live step 3a)."
  - id: D8
    description: "The address is in no page's own HTML and in nothing a browser is sent until a signed-in shaper opens a payment window"
    requirement: FOUND-02
    verification:
      - kind: e2e
        ref: "e2e/seller-line.spec.ts#a1 to a3 (desktop, iphone, android)"
        status: pass
      - kind: unit
        ref: "lib/billing/seller-source.test.ts (one reader, one importer, no page or layout names the seller, no name beside a value)"
        status: pass
    human_judgment: false
  - id: D9
    description: "A built site whose settings are missing sells nothing, in the window and on the server"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/seller-server.test.ts (startCheckout and startMoveUp answer try again and never reach the sale; the fixed log sentence carries no value)"
        status: pass
      - kind: unit
        ref: "lib/billing/seller-source.test.ts (the window draws no box and no button when the answer is missing)"
        status: pass
    human_judgment: false
    rationale: "A browser cannot show this state: the browser suite's server is a development copy, where a missing setting reads as not set. It is held by unit tests of the real actions and a source test of the window."

metrics:
  duration: about 1 hour 45 minutes for Tasks 1 and 2, and about 1 hour 25 minutes for Task 3, each by its own start mark
  completed: 2026-12-29
---

# Phase 30 Plan 06: Every Buyer Agrees to the Terms by Their Date and Sees Who Is Selling, and Every Early User's Window Is Walked Summary

**One line:** both windows a shaper sees before Stripe's payment page now carry "Our Terms of Service, dated [the Terms page's own day], apply to your plan", with the Terms a link that opens beside the window, new words beside the box about a plan that renews, and, above the box, who is selling and from where; the day is typed once, in the Terms page, the seller's name and address are in no file at all, and nothing is sold if either cannot be shown; and every window an early user can meet is opened, pressed and pictured on a computer, an iPhone and an Android phone.

All three tasks are built. Tasks 1 and 2 were built by one executor and Task 3 (the seller's name and address) by a second, from the merged tree. The unit test that was red when Tasks 1 and 2 were handed back (`components/billing/stripe-tab.test.ts`) was settled by the orchestrator in commit `81490933` and is green.

## What a shaper gets

- **The Terms are named in the window, by their date.** Before paying for a first plan and before moving up, every buyer (early user or not) reads one more line: Our Terms of Service, dated October 6, 2026, apply to your plan. The date is the one on the Terms page.
- **The Terms open beside the window.** The words Terms of Service are a link. It opens the Terms in a new tab, and the window is still there, with its box still ticked, when the shaper comes back.
- **The box says what is agreed.** Beside the box: "I agree that my plan renews until I cancel, and I ask for it to start now." In the move-up window the plan is named.
- **Who is selling is on the screen before the box.** Under the Terms line and above the box, in the same type as the price: "Sold by [the seller's legal name], [the full street address]." and "Email support@shaperassistant.com for a copy of this and our refund policy." The box can't be ticked until that block is on the screen.
- **An early user sees the right window every time.** Either plan, by the month or the year; in the free month, with the line that says they are charged today and the free month ends today, and after it, without that line; moving up at half price inside the 60 days, and at the usual price after them with the sentence that says why.
- **A window left open across the end of the 60 days cannot buy at the old price.** The press is answered with the usual price's words, unticked, and a sentence that names the last day half price could be started. No payment page opens until the shaper has read the new price and ticked again.

## What the founder gets

- **A yes always names the Terms it was given under.** The line is part of the words stored with each yes, and of their version. When the Terms' date changes, the version changes, on purpose.
- **One place to change the date.** It is the Effective date line of `content/legal/terms.md` and nowhere else. No code, test or picture script types it.
- **Nothing is sold without it.** If that line cannot be read as a date, both windows say try again in place of the box and the server refuses before any yes is stored.
- **His name and address are his alone.** They are two settings he fills in on Vercel. No file, test, picture, log or error of this app holds them, and no agent asked for or looked for either. Every test uses a made-up seller that says it is made up.
- **They are sent to nobody who cannot buy.** A visitor, a search engine and a signed-out caller are sent nothing. A signed-in shaper is sent them only when a payment window is opened, as the answer to that window's own question. No page's HTML carries them.
- **A site that cannot show them sells nothing.** If a setting is missing on the live site, the window says try again where the box would be and has no button to pay, and the server refuses a first plan and a move up before anything is stored or sent to Stripe.
- **Changing the address later is one setting.** The block is outside the words a yes is stored with, so a new address (the private mailbox, when it comes) changes no version and nobody is asked to agree again.
- **One new step on the go-live page**, 3a, in `.planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md`: save the two settings, then deploy, then read the first live window. It also says he must answer a request for the copy within five days.
- **Phase 29's words page is up to date.** `29-WORDS.md` was written again from the code and still holds it line for line. The seller's block is not on that page, because it is not part of the stored words.

## What was built

### Task 1: every buyer agrees to the Terms by their date, and to a plan that renews (commit e6d3e937)

The day is read from the Terms page's text by `termsEffectiveDay` and by the server through `readTermsDay`, once per request. Every billing action that builds words reads it first, after it knows who is asking, and hands it to the code that makes the words; no action takes anything new from a browser. The root layout hands the window the day as a short text, so no file a browser loads takes in the Terms page. The Terms file is packed with every server route (`next.config.ts`), because the words are built wherever a shaper presses Choose.

The words of both windows gained the terms line and the new sentence beside the box. Their version is now worked out with the day in it, so the old constant became a function of the day. Checkout and the move up refuse with a new outcome, `no-terms-day`, when there is no day, and the window draws a closed form of itself (its title, the try-again line and Cancel).

### Task 2: the Terms link in a new tab, and every early user's window on three screens (commit 87815aa5)

The middle of the terms line is a link to the Terms page: new tab, cut loose from this page, underlined in the app's link colour. It is drawn above the box and written after it in the page, so a keyboard reaches the box first, as it always has, and the link next; the box is described by the line the link is in. On a phone its tap area is 44 dots tall without moving a line or taking any of the box's row.

`e2e/early-window.spec.ts` is new: eight walks (w1 to w8) and nine picture tests (p1 to p9). The billing and move-up browser tests also check where the link goes. The two pinned tests about a phone's first line, b8 and m12, are unchanged in what they expect.

### Task 3: who is selling, in both windows (commit b1d742da)

**Where the two come from.** `lib/seller-server.ts` is the only file that reads the two settings. It answers one of three things: the seller (both settings filled in, spaces trimmed), `not-set` (a development copy with one or both empty), or `missing` (a built site with one or both empty). It logs nothing and throws nothing, so neither value can reach a log or an error.

**How they reach a window.** `sellerLine()` is a new billing action, the eighth. It takes nothing from the browser. It checks who is asking first, like the other seven: a signed-out caller is answered `sign-in`. It then answers `not-open` unless payment is open for that caller, the site has its Stripe key and the request came from the app's own address, and only then answers what the reader says. It uses up none of the caller's plan reads. The root layout, every page and every other component are untouched: the window asks as it opens, and the answer is the only thing that ever carries the name and address to a browser.

**What the window does with the answer.** The block is drawn between the Terms line and the box, in the sentences' own type, and added to what a screen reader hears at the box. Until the answer has drawn, the box is switched off and so is the button. The answer is asked for once and kept while the page stays open, so opening a window again asks nothing. A development copy's `not-set` answer draws one line ("The seller's name and address are not set on this copy of the site.") and the window works. A `missing` answer takes the box and the button away and shows the try-again line. An answer of `sign-in` or `not-open` draws no block and leaves the window as it was, and the press is then answered the same way as before.

**The server refuses too.** `startCheckout` and `startMoveUp` ask the reader before they sell, and on `missing` answer try again, with one fixed sentence in the server's log that carries no value. In the move up the refusal comes before the press is counted, so a site with no seller uses up none of a shaper's tries.

**The words.** `lib/billing/seller-line.ts` holds the sentence the two are put into, the email sentence and the not-set line. It holds no name and no address, and none of the stored-words files imports it.

**The tests.** `lib/seller-server.test.ts` runs the real actions against every kind of caller. `lib/billing/seller-source.test.ts` reads the code: one reader, imported by the actions file alone; no page, layout or other component names the seller; no words file takes the seller in; the actions check in the right order; the action is not counted; and no file anywhere holds a setting's name beside a value, except the browser suite's config, whose two values must each say Example. It also proves each of its own rules on an invented offender. `e2e/seller-line.spec.ts` has ten tests and two picture tests, on all three screens.

## Checks run

All browser runs under `IS_WEBPACK_TEST=1`, port 3293, one run at a time, one worker.

**After Task 1, before its commit**

- Unit: `lib/legal lib/billing components/billing/phase29-words.test.ts components/entitlements-provider-source.test.ts lib/entitlements/server-trust.test.ts lib/entitlements/names-source.test.ts`: 33 files, 3,039 tests passed.
- `npx tsc --noEmit`: clean. `npm run lint`: no errors (three warnings in files this plan did not touch).
- Browser, computer: `billing`, `move-up`, `pricing`, `early-user`: 51 passed, 2 skipped (both skips are older: a phones-only test and a pictures test that runs only when asked).

**After Task 2's last change to the window, before its commit**

- Browser, `e2e/early-window.spec.ts`: computer 17 passed; iPhone 17 passed; Android 17 passed.
- Browser, computer, `early-user`, `billing`, `move-up`, `pricing`: 51 passed, 2 skipped (the same two).
- Browser, `billing` and `move-up`: iPhone 32 passed; Android 32 passed.
- Unit, the plan's three files and two more that read the window: 5 files, 248 tests passed.
- `npx tsc --noEmit`: clean. `npm run lint`: no errors (the same three warnings).

**After Task 3's last change, before its commit**

- Unit, the four files nearest the change (`lib/seller-server.test.ts`, `lib/billing/seller-line.test.ts`, `lib/billing/seller-source.test.ts`, `lib/db/ownership.test.ts`): 4 files, 168 tests passed.
- Unit, wider: `lib/seller-server.test.ts lib/billing lib/legal lib/db/ownership.test.ts lib/db/board-limits-source.test.ts lib/entitlements lib/early-user-server.test.ts lib/entitlements-server.test.ts lib/units-isolation.test.ts lib/pro-files components/billing components/entitlements-provider-source.test.ts components/locks`: 75 files, 5,369 tests passed. This holds every file the plan's own check names, and `components/billing/stripe-tab.test.ts`.
- `npx tsc --noEmit`: clean. `npm run lint`: no errors (the same three warnings, in files not touched).
- Browser, computer, `seller-line`, `billing`, `move-up`, `early-window`: 60 passed, 1 skipped (the new spec's phones-only test).
- Browser, `e2e/seller-line.spec.ts`: iPhone 12 passed; Android 12 passed.
- Browser, `billing`, `move-up`, `early-window`: iPhone 49 passed; Android 49 passed.
- Browser, computer, `early-user`, `pricing`, `sign-in-stays`: 25 passed, 2 skipped (the same two older skips).
- The plan's own search: the two settings' names appear, outside the suite's config and the planning folder, in the reader, in the reader's test (beside a variable) and in the new spec (read from the config), and beside a value nowhere.

**One timeout under load, run again and passed.** The first computer run of `billing`, `move-up` and `early-window` together had one failure: `billing.spec.ts` r4, a test about a tab coming to the front that counts thirty real seconds, missed its second count. It does not open a payment window. Run alone twice (`--repeat-each=2`) it passed twice, and it passed in the last full computer run above.

Not run, as the plan and the brief say: the whole unit suite, the whole browser suite, `npm run build`, `npm run test:e2e:prod`, and anything that needs the database, a key or Stripe.

## Task Commits

1. `e6d3e937` feat(30-06): every buyer agrees to the Terms by their date, and to a plan that renews
2. `87815aa5` feat(30-06): the Terms open in a new tab from the window, and every early user's window is walked on three screens
3. `b1d742da` feat(30-06): every buyer sees who is selling, and from where, before they pay

Between the second and the third, the orchestrator's `81490933` (test(30): the payment window may open one new tab, for the Terms page, and nothing else) settled the pinned test.

## Decisions Made

- The day is part of the stored words, so a change of the Terms' date is a change of version. The pinned version in `billing-copy.test.ts` is pinned for a made-up day, so no test types the real one.
- No day, no sale, under its own outcome. Reusing an existing outcome would have told a shaper something untrue (that the words changed, or that a plan was missing).
- Link after the box in the page, above it on the screen. The other order would have needed b8's keyboard line changed.
- The first-line check for an early user's window lives in the new spec (w8) and not in `billing.spec.ts`, where the early choices are not set up.
- Only an answer that draws a block is kept for the page's life. `sign-in`, `not-open` and `missing` are asked again at the next opening, so a shaper who signs in, or a site that is fixed, is not stuck with an old answer.
- The seller's block has no link in it. The support address is plain words, because the window is allowed exactly one link, to the Terms.
- The address's absence is tested three ways: the HTML of three pages for a visitor, the same pages for four kinds of signed-in shaper, and every answer the plans page sends a browser before and after a window is opened.

## Deviations from Plan

### Changed by the orchestrator while Task 3 was being built

**1. The email sentence is shorter than the plan's.** The founder saw the windows on 2026-12-29 and asked for them to be about half as long. The sentence is now "Email support@shaperassistant.com for a copy of this and our refund policy." The plan's version also said the copy is sent within five days. That promise is no longer on the screen. Go-live step 3a tells the founder to answer within five days of being asked, and a comment in `lib/billing/seller-line.ts` says why the sentence is short.

**2. The ninety pictures were not taken again.** Another executor is shortening the windows' stored words, so a full set now would be out of date at once. Two windows were pictured on three screens instead (see The pictures). The orchestrator takes the full set once both pieces are merged. The old ninety in `/private/tmp/claude-501/s/331965065238/scratchpad/look-30/` were not written over.

**3. Three browser specs in this plan's list were left alone.** `e2e/billing.spec.ts`, `e2e/move-up.spec.ts` and `e2e/early-window.spec.ts` quote the stored words and are the other executor's for now. They pass as they stand on all three screens. Two small waits they would be better for are written out, not applied, at `/private/tmp/claude-501/s/331965065238/scratchpad/proposed-seller-waits-in-shared-specs.txt` (see Seen on the way).

### Not fixed when Tasks 1 and 2 were handed back, settled since

**4. `components/billing/stripe-tab.test.ts` forbade any new tab from the window.** The Terms link opens one. The first executor left the pinned test red and said so. The orchestrator narrowed it in commit `81490933`: the window may hold exactly one link, to the Terms, and nothing else that opens a tab. Task 3 keeps to it: the seller's block has no link.

### Auto-fixed Issues

**5. [Rule 1 - Bug] The Terms link's tap area was 42 dots on an Android phone**

- **Found during:** Task 2, the first Android run of the new spec (w7).
- **Issue:** the tap area was the words plus 12 dots above and below, which is 44 on an iPhone and 42 on an Android phone, whose line of the same words is two dots shorter.
- **Fix:** a fixed 44-dot area centred on the words, the way the footer's links do it. Every browser run was then run again.
- **Files modified:** components/billing/agreement-window.tsx
- **Commit:** 87815aa5

**6. [Rule 1 - Bug, in the test] The page loaded itself again under the Terms link test**

- **Found during:** Task 2, the first computer run of the new spec (w7).
- **Issue:** the dev server built the Terms page for the first time when the new tab asked for it, and told the open plans page to load again, which closed the window. This is the dev server, not the app.
- **Fix:** the test first makes sure the Terms page is built and switches live reload off, the house way, and then proves with a mark on the page that it was never loaded again.
- **Files modified:** e2e/early-window.spec.ts
- **Commit:** 87815aa5

**7. [Rule 3 - Blocking] Four lint warnings in Task 1, and three type errors in Task 3's own test**

- Unused names in two tests (Task 1, commit e6d3e937). An untyped parameter in three places in `lib/seller-server.test.ts`, typed before anything was committed (Task 3, commit b1d742da).

**8. [Rule 1 - Bug, in the test] A picture test thought the seller's block was in sight when the window had cut it off**

- **Found during:** Task 3, looking at the upright iPhone's picture.
- **Issue:** the test compared the block with the screen, not with the window's own edge, so it skipped the second picture where the block was half hidden.
- **Fix:** it compares with the window's edge. The iPhone's pictures were taken again.
- **Files modified:** e2e/seller-line.spec.ts
- **Commit:** b1d742da

### Other differences from the plan, said plainly

- The browser port is 3293, as the orchestrator ruled, not the plan's 3306.
- **Vercel's word is Secret, not Sensitive.** The plan says to save the two settings as Sensitive. Vercel has renamed that kind of setting Secret, and its page says existing Sensitive ones carry on as Secrets. The go-live step says Secret. Vercel's page also says Secrets are now allowed in Development, where the old kind was for Production and Preview alone, so the step says that ticking Production only is the founder's choice and not Vercel's rule. The facts were read on 2026-12-29 from Vercel's own pages: `vercel.com/docs/environment-variables` (a changed setting reaches only deployments made after it), `vercel.com/docs/environment-variables/managing-environment-variables` (the same), `vercel.com/docs/environment-variables/sensitive-environment-variables` (Secret, write-only, allowed in Development) and `vercel.com/docs/cli/env` (a pull writes a placeholder for a Secret it cannot return). Nothing about this project was sent in reading them.
- **The plan pointed at step 5 of the go-live page for the first real payment. On the page it is step 7**, so the new step says 7. The new step is numbered 3a, so no other step's number moved.
- `no-terms-day` is a new outcome in checkout and in the move up. The plan named the behaviour, not the word.
- `moveUpOfferOf` takes the day as its third argument, before the time zone. `billingStandInCheckout` now requires the offer's version.
- Names beyond the plan's: `agreementClosedWords`, `agreementTextOf`, `termsLineOf`, `termsLineText`, `TERMS_LINE_ROUTE`, `isTermsDay`, the window's `ClosedContent`, and, in Task 3, `sellerAnswerOf` (the rule on its own, so it can be tested without settings) and `SELLER_BY_EMAIL`.
- **The window with no seller is not the closed window Task 1 made.** A test pins that closed window to one use (no Terms day). So with no seller the window keeps its words, takes the box and the button away and shows the try-again line. The effect is the same: nothing can be pressed but Cancel.
- **The pretend purchase used by the browser tests was not given the refusal.** A missing seller can only arise on a built site, where the stand-in is switched off, so the stand-in's two purchase paths are as they were. The stand-in's answer to the window's question was added.
- **A production build on a developer's machine sells nothing.** It has no settings, so its windows say try again. `npm run test:e2e:prod` was not run here; its specs do not open a payment window. The go-live page says this is the safe answer and not a fault.
- `lib/billing/early-copy.ts` now imports the legal pages' names, and the test that lists its imports was updated in the open.
- The test in `early-copy.test.ts` that said no sentence carries a date now allows the one date in the terms line, in the open, with the reason beside it.
- `lib/billing/stripe-isolation.test.ts` is in the plan's list and needed no change in any task.
- `lib/db/ownership.test.ts`: the pinned list of billing actions went from seven to eight, as the plan asks, and the new action is held to taking no parameter.
- The picture tests for the seller's block live in `e2e/seller-line.spec.ts` (two tests named `look.`). They always check that each window opens at its first line with the price in sight, and copy their pictures to a folder only when `LOOK_SHOTS` names one.
- Nothing was added to `.planning/WINDOWS.md`: it is shared with the plan running beside this one, and nothing here is a stub, a skipped test or a check that could not be run.

## TDD Gate Compliance

There is no separate failing-test commit in any task: each task is one commit, as the brief asks.

- **Task 1.** The code was written before its tests. To prove the tests bite, the finished code was broken five ways, one at a time, and restored each time: the every-route key removed from `next.config.ts` (1 test failed), the day dropped from the terms line (15), checkout's refusal without a day changed (41), the move up's check of the day removed (15), and the end-of-word rule taken out of the day reader (2).
- **Task 2.** The new spec failed twice before it passed, for the two reasons under Auto-fixed Issues.
- **Task 3.** The two small files (the reader and the words) were written before their tests. The tests of the actions were written next and run before the action existed: 18 failed and 30 passed. They passed once the action and the two refusals were written. The finished code was then broken fourteen ways, one at a time, and restored each time, and every one was caught: a built site answering not-set (12 tests failed), values not trimmed (5), the reader logging (4), each of the two refusals removed (3 and 3), the action counted against plan reads (2), the action answering where payment is not open (4), a signed-out caller answered (7), the action given a parameter (3), the box not waiting (1), the button drawn with no seller (1), the layout handing the window the seller (2), a words file importing the seller's words (2), and a config value that does not say it is made up (1).

## Issues Encountered

- The connection dropped once during Task 2 and once during Task 3. Each time the worktree was as it had been left, and every check counted above was run after the last change to the code.
- During Task 3 one of my own runs wrote 37 of the early-window pictures into the new pictures folder by mistake (the folder's name was set for a run that also held that spec). They were removed. The old folder of ninety was never touched.

## Known Stubs

None. The not-set line on a development copy is not a stub: it is what a copy without the founder's settings is meant to draw, and a built site never draws it.

## Seen on the way, not changed (not this plan's files, or not this plan's call)

- **Three places in the shared browser specs act right after a window opens**, and the box now waits a moment for the seller's answer: the picture tests and the keyboard walk in `e2e/early-window.spec.ts`, and the Tab key in b8 (`e2e/billing.spec.ts`). They pass on all three screens, because the stand-in answers in a few milliseconds. The picture tests matter most: without a wait, a picture can be taken before the block has drawn. The few lines that would close the race are in the scratch file named under Deviations, for whoever takes the full set of pictures.
- **On a computer window 800 dots tall, the early user's move-up window is now a little taller than the screen.** Its two buttons are half in sight and a short scroll away (it is in the computer's picture). The first plan's window still fits whole. The shorter words now being written will bring it back; if they do not, it wants a look.
- When the 60 days end under an open window, the window shows the usual price but the card on the plans page behind it still shows half price until the page is read again. It is in the picture `early-price-changed-under-the-open-window`. The pricing files are plan 30-07's.
- In that same case, on a phone held sideways, the sentence that says the price changed is in sight and the new price is above it, a scroll away. The sentence tells the shaper to read the new price, and the box is unticked.
- If a window was opened under yesterday's Terms date and the 60 days also ended, the answer says the words changed, not the price. The new words are still shown unticked, so nobody is charged more than was shown.
- Changing the Effective date line of the Terms changes every version, on purpose, and `29-WORDS.md` must then be written again (`WRITE_PHASE29_WORDS=1` with the words test). A line holding a placeholder, such as Phase 31's draft `[NOTICE DAY]`, gives no day: nothing is sold, and the tests that read the real file fail, until a real day is there.
- The closed window (no day) and the window with no seller cannot be shown in a browser test, since the suite's server reads the real Terms file and is a development copy. Both are held by source tests.
- An iPhone's pictures show the page behind the window sharp, and the other two show it blurred. That is how the test browser draws it and is the same before this plan.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: file read on every route | next.config.ts, lib/legal/read-document.ts | The Terms file is now packed with every server route and read wherever words are built. It is a public page's own text, read by a fixed path, with nothing from a browser in the path. |
| threat_flag: link out of a payment window | components/billing/agreement-window.tsx | One link opens a new tab. It goes to the app's own Terms page and carries `noopener noreferrer`, so the new tab cannot reach back into the window. |
| threat_flag: a server action that answers a home address | app/actions/billing.ts, lib/seller-server.ts | `sellerLine()` hands the seller's name and street address to any signed-in account once payment is open. That is by design (every buyer must be shown them before paying) and is in the plan's threat list (T-30-37, T-30-38, T-30-48). Anybody who makes an account can read it, as anybody about to pay must. It is not counted or slowed (T-30-47, accepted in the plan): it makes no Stripe request, no write and no log. |

## The pictures

**The seller's block, sixteen pictures, in `/private/tmp/claude-501/s/331965065238/scratchpad/look-30-seller/`.** The name and address on them are made up. Two windows: `seller-early-free-month-first-plan` (an early user in the free month starting the higher plan by the year, the longest window there is) and `seller-early-move-up` (an early user moving up inside the 60 days). Each as it opens, and again with `-at-the-seller` in the name where the block is a scroll away. Endings: `-computer-desktop.png`, `-upright-iphone.png`, `-sideways-iphone.png`, `-upright-android.png`, `-sideways-android.png`. To take them again: `LOOK_SHOTS=<a folder> IS_WEBPACK_TEST=1 PW_PORT=3293 npx playwright test e2e/seller-line.spec.ts -g "look\." --project=<desktop, iphone or android> --workers=1`.

What they show (the computer's, the upright iPhone's and the sideways iPhone's were looked at):

- **Computer, first plan in the free month:** the whole window on the screen. The seller's two sentences sit a little apart under the Terms line, in the sentences' own type, then the box, then both buttons.
- **Computer, moving up:** the block and the box are in sight; the two buttons are half in sight at the bottom edge and a short scroll away (see Seen on the way).
- **Upright iPhone, first plan in the free month:** opens at its title with the price in the first sentence. "Sold by" is in sight at the bottom and the email sentence is cut by the window's edge; one short scroll shows the whole block.
- **Upright iPhone, moving up:** opens at its title, down to the Terms line. One scroll shows the whole block; the box and the buttons are a second short scroll.
- **Sideways iPhone, first plan in the free month:** opens at its title with the price in sight. Scrolled to the block: the Terms line, the block, the box and the tops of both buttons.
- **Sideways iPhone, moving up:** opens at its title with the price in sight. Scrolled to the block: the same, with the box naming the plan.

**The ninety pictures from Task 2** are still in `/private/tmp/claude-501/s/331965065238/scratchpad/look-30/`, as the first executor left them, without the seller's block. (That folder also holds pictures that are another plan's.) They are out of date now and are the orchestrator's to take again, once the shorter words are in: `LOOK_SHOTS=<a folder> IS_WEBPACK_TEST=1 PW_PORT=3293 npx playwright test e2e/early-window.spec.ts --project=<desktop, iphone or android> --workers=1`. The nine windows, ten pictures each:

1. `early-free-month-start-paying-good-by-the-month`
2. `early-free-month-epic-by-the-year`
3. `early-after-free-month-good-by-the-month`
4. `early-after-free-month-epic-by-the-year`
5. `early-move-up-at-half-price`
6. `early-move-up-after-the-60-days`
7. `early-price-changed-under-the-open-window`
8. `not-early-good-by-the-month`
9. `not-early-move-up`

## User Setup Required

**Before the deploy that turns payment on**, the founder saves two settings in Vercel, for Production only, as type Secret: `SHAPER_SELLER_NAME` and `SHAPER_SELLER_ADDRESS`. Then he deploys, and reads his name and address in the first live payment window. The whole step, with what each copy of the site does without them, is 3a in `.planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md`. Nothing is needed for local work or for the tests.

## Next Phase Readiness

- The plan is whole. Nothing here touched Stripe, the database or any setting on Vercel, Clerk or Neon.
- Until the two settings are saved, the live site's payment windows would say try again and sell nothing. Payment is not open on the live site today, so nothing changes for a shaper until the go-live.
- Phase 31's Terms page must carry a real date on its Effective date line before it is merged, or nothing is sold and the tests that read the file fail.
- The full set of pictures waits for the shorter words, and wants the two small waits named above.

## Self-Check: PASSED

- Found: `lib/seller-server.ts`, `lib/seller-server.test.ts`, `lib/billing/seller-line.ts`, `lib/billing/seller-line.test.ts`, `lib/billing/seller-source.test.ts`, `e2e/seller-line.spec.ts`, `e2e/early-window.spec.ts`, `e2e/helpers/terms.ts`.
- Found: commits `e6d3e937`, `87815aa5` and `b1d742da`.
- Found: 16 pictures in the seller's folder named above.
- Found: step 3a on the go-live page, with no name and no address in it.
