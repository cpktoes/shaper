---
phase: 32-test-money-run-through-and-go-live
reviewed: 2026-12-31T02:35:37Z
depth: deep
files_reviewed: 28
files_reviewed_list:
  - lib/launch/plan-choice-rule.ts
  - lib/launch/plan-choice-visit.ts
  - lib/launch/choose-plan-copy.ts
  - lib/plan-choice-server.ts
  - lib/plan-choice-asked-server.ts
  - app/actions/plan-choice.ts
  - components/launch/choose-plan-window.tsx
  - app/design/layout.tsx
  - app/page.tsx
  - app/actions/email-answer.ts
  - lib/email-answer-server.ts
  - lib/email-answer-stand-in.ts
  - lib/db/plan-choice-writes.ts
  - lib/db/account-deletion.ts
  - lib/db/schema.ts
  - app/actions/account.ts
  - lib/account/account-data.ts
  - components/account/your-data-page.tsx
  - components/app-settings-dialog.tsx
  - lib/launch/terms-notice.ts
  - lib/launch-day-server.ts
  - components/launch/terms-notice-strip.tsx
  - lib/billing/checkout.ts
  - lib/billing/sync.ts
  - lib/billing/webhook.ts
  - app/actions/billing.ts
  - app/api/webhooks/stripe/route.ts
  - lib/contact/plan-notice.ts
findings:
  critical: 0
  warning: 2
  info: 6
  total: 8
status: issues_found
---

# Phase 32: Review of the screens, and of plan 32-02

**Reviewed:** the branch at 39ec78f7: plans 32-03, 32-04, 32-06 and 32-07, and the payment changes since 839fd8e6.
**Read beside it:** the plan reader, the pricing button, the payment window, the way back from Stripe, the name box, the undo keys, and Base UI 1.7.0's own dialog code.
**Run:** six unit test files, one worker: 136 of 136 passed. No server, build, browser test, database, Stripe or Clerk. So everything about how windows look together is read from the code, not seen.

## Summary

Nothing critical. Nobody is trapped, no board is lost, and no account can read or change another's answer. **Nothing here has to be mended before Friday's push.** Two warnings should be mended before Monday.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: The choose-a-plan window opens on top of the "Pick a display name" box

**Classification:** WARNING. **Mend before Monday.**
**File:** `components/launch/choose-plan-window.tsx:134`, `components/community/display-name-dialog.tsx:70-90`
**The road:** A signed-in shaper with no display name meets the name box on whichever page they load first. It can't be closed without a name. The choose-a-plan window knows nothing of it and opens a moment later, from its own later part of the page. Both are open at once, and the choose window lands on top and takes the keyboard, even from somebody already typing a name. After the answer, the name box is still there underneath.

**Who:** every early user who hasn't been back since the name box went up in mid-December, and every new account from Monday on. A visitor who signs up by pressing Save has three at once: the board's name, the display name and the plan. There, Escape in the top window also closes the board's name box underneath, so that board isn't saved until Save is pressed again. It stays on the screen.

**Not a trap:** one press answers the top window, and the next one can then be used. But it's many people's first sight of launch day, and no test or look sheet covers it: the suite's pretend shaper always has a name.

**Fix:** hold this window back while the name box stands. Both sit under `CommunityProvider`, so the same rule can be asked:

```tsx
const { handoff, displayName, askedByServer } = useCommunity();
const naming = shouldAskDisplayName(
  handoff.kind === "signed-in" ? { kind: "signed-in", nameRead: handoff.nameRead, displayName, askedByServer } : { kind: "signed-out" },
);
// ...
<Dialog open={!naming && !shut && !paying && page !== ORDER_FORM_PAGE} disablePointerDismissal>
```

Add one browser test with the no-name cookie and the window's cookie together.

**Mended** (5370df1f, 2026-12-30): the window waits while the name box is up, by that box's own rule, and opens by itself once the name is given, in the same visit with no reload. It waits for a board's first save too: while the board is being named, while that save is on its way, and while the save waits for a display name. So somebody who signs up by pressing Save names the board and themselves, sees it saved, and is then asked for a plan. Browser tests cw19 and cw20 walk both, on a computer and an iPhone.

### WR-02: After five "try again" answers, the page is never read again, so a paid plan can stay locked on the screen

**Classification:** WARNING. **Mend before Monday.**
**File:** `components/billing/plan-return.tsx:87`, reached by `app/actions/billing.ts:689` and by the stored-plan answer in `storedPlan`
**The road:** A shaper pays for EPIC over a waiting GOOD plan and comes back. If Stripe still lists EPIC as unpaid for about five seconds, or the shaper is past the limit on reading Stripe, all five answers are "try again". The note then says "Your plan will show as soon as it's through." Nothing on that page asks again. Stripe's message opens EPIC on the account moments later, but the padlocks stay until the shaper reloads, or leaves the tab and comes back. Walking between pages doesn't help, because the part that holds the plan is kept.

**How bad:** the money and the account are right. Only the screen is behind. It is unlikely, but it is somebody who has just paid. The same gap was already there for a first purchase; the new "try again" gives it one more way in.

**Fix:** read the page again when the tries run out, and ask a little longer. At the least:

```ts
onPlan(); // the account may have been opened by Stripe's own message meanwhile
return BILLING_COPY.stillChecking;
```

Better, ask two or three more times at 10, 20 and 40 seconds behind the note, and read the page again on the first plan.

**Mended** (610dd7db, 2026-12-30): after the first five tries the page asks three times more, 10, 30 and 70 seconds after the note shows, and stops at the first plan. Whatever the last one says, the page is read again once. That is eight reads at most for a return, under the limit of thirty in ten minutes. It goes on while the shaper walks between the app's pages, and nothing is left running once the app is left. A closed note stays closed. When the first answer names the plan, nothing is different. Nothing under `lib/billing` changed. Browser tests r6b and r6c.

## Info

### IN-01: Undo still works on the board behind the window

**File:** `components/design/design-store.tsx:2441-2448`
**The road:** The window stands over a design page. Command Z or Control Z changes the board behind it, and a saved board is then autosaved. Redo brings it back. Every other window in the app has the same gap; this one is just the first that opens by itself.
**Fix:** in `handleKeyDown`, do nothing while a modal is open (`document.querySelector('[role="dialog"][data-open]')`). It can wait.

### IN-02: A window left open in another tab can turn a no back into a yes

**File:** `app/actions/plan-choice.ts:71`, `components/launch/choose-plan-window.tsx:124`
**The road:** A shaper said yes earlier, so the window opens with the box ticked. In a second tab they turn emails off in App Default Settings. Back in the first tab they press the free choice, and a new yes is kept. They did press a button under a ticked box, but it was ticked for them from an answer they had taken back. The other way round, an open window can turn a new yes into a no, which harms nobody.
**This is the only road found where a yes is kept that the shaper didn't mean.**
**Fix:** send what the box started as with the press. If it wasn't touched and the newest stored answer now differs, keep the stored one.

**Mended** (ce4ee3e2, 2026-12-30): the box's answer is sent only when the shaper touched the box, or has never answered. A box left alone sends none, and the last answer stands. Browser test cw21.

### IN-03: The words kept are the server's, not the ones the browser showed

**File:** `app/actions/plan-choice.ts:47, 71`, `lib/email-answer-server.ts:62`
**The road:** At launch they are the same words. If the question is ever reworded, a page opened before that deploy shows the old words, and a press from it could be kept with the new ones.
**Fix:** before the first rewording, send the version the page showed and refuse one that doesn't match, as the payment window already does. Nothing to do now.

### IN-04: A shaper whose bought plan has ended is asked to choose, weeks later

**File:** `lib/launch/plan-choice-rule.ts:44`
**The road:** Buying a plan keeps no choice. So a buyer who cancels, is refunded, or whose card has failed for 14 days gets "Choose a plan" on their next visit after the plan ends. They are asked once and it harms nothing, but D-11 reads as if a buyer is never asked. The account used in go-live steps 35 to 39 will see it after the refund.
**Fix:** the founder's to decide. If he doesn't want it, write `good` or `epic` when a plan is first seen in force, or don't ask an account whose record holds any past plan.

### IN-05: Export my designs fails whole if the answers can't be read

**File:** `app/actions/account.ts:174`
**The road:** The boards are read, then the two new tables. If that second read fails, the shaper gets no file at all, though their boards were read. With the tables missing it would fail for everybody, and deleting an account would fail too (`lib/db/account-deletion.ts` deletes in one go). The go-live page adds the tables before any push, private copies included, so this is only a matter of keeping that order.
**Fix:** catch that read alone, and have the file say the answers couldn't be read.

### IN-06: The go-live page doesn't say "never delete a customer in Stripe"

**File:** `32-GO-LIVE.md`; the code is `lib/billing/sync.ts` (the refusal in `syncFromStripe`) and `lib/billing/checkout.ts:490`
**The road:** If the founder deletes a customer in Stripe while their plan is live, Stripe's message about it is answered 500 and sent again until Stripe gives up, which its own rules put at about three days. The stored plan runs out by itself at its paid-for time. But the record goes on saying "live", so that shaper can never buy again until somebody mends it by hand. Plan 32-02 did this on purpose and asked for a line on the go-live page. It isn't there.
**Fix:** add it, under The month after: "To end a plan, cancel it. Never delete the customer." Add the two log lines from 32-02's summary, and that many of them at once means the wrong key.

## What was walked and held

**The window**
- **It can't trap.** The free choice closes it before the server is asked. It scrolls inside itself, and Compare the Plans is a second way out.
- **It doesn't come back after an answer.** It is shut for the visit in the tab's storage and in memory, and the stored choice stops it after that. If nothing could be kept, it asks at the next visit, as ruled.
- **It asks the right people.** Never a visitor, the owner, an account given EPIC for good, a paid plan (one waiting for its first payment included), or anyone while plans are off, at interim or on a Preview. The form and the days come from the account's own record. Go-live turns it on after the early users are marked, which the early form needs.
- **It never touches the board.** It reads and writes nothing of it, and a locked board doesn't grey its buttons.
- **Slow or broken database or Clerk.** It has its own late part of the page, so nothing waits for it. With its switch off it reads nothing. A failed read, a missing table among them, means no window. While its read is slow the browser's loading mark can go on turning on a design page, but the page works.

**The email answer and the storage**
- The account is always the session's own. The browser sends only yes or no, and which button.
- A yes is kept only by a press. The box starts unticked for anyone who hasn't said yes before.
- At launch the words kept are the words shown, in both places.
- Deleting an account removes the choice and every answer, in the same single step as the boards.

**The notice of the new terms**
- Both days come from the Terms page's own line. Today is worked out in California. It is gone on the new terms' day, on the next page load.
- It isn't there while the older terms are up. The stand-in's cookie is never opened in a built site.

**Plan 32-02**
- **A first purchase** asks Stripe nothing more than before. The refusal needs a record that already holds a live plan.
- **500 forever:** no. It needs a wrong key or a deleted customer over a live plan (IN-06). For a customer nobody knows, a 500 is answered only when Stripe can't be asked.
- **A flood of notes:** no. Only a message signed by Stripe gets that far, and it is one note for each paid bill of a customer with a live plan. A message answered 500 sends no note.
- **"Try again" on the way back** never stops the plan opening on the account. The screen is WR-02.

---

_Reviewed: 2026-12-31T02:35:37Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
