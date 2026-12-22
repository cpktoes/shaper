# Phase 26: Pro Files Built on the Server - Discussion Log

**Date:** 2026-12-22
**Phase:** 26-pro-files-built-on-the-server
**Areas discussed:** One tap or two, Unsaved edits & signed out, A cap against abuse, When 25 + 26 go live
**To-dos:** offered four. All four were picked. The quad / five-fin one was then set aside: no file to learn from.

---

## One tap or two

| Option | Description | Selected |
|--------|-------------|----------|
| One tap, then wait | 'Preparing…' for a few seconds, then the file saves; needs proving on a real iPhone; fall back to two taps if it fails | ✓ |
| Two taps, like .brd | Make, then Save from memory | |
| Make them ahead, as today | ~44 MB of phone data per board change | |

Long sheet: "Same as the CAD files" ✓ (over "Always one tap").
No signal: "Fine, say so plainly" ✓ (over "Not acceptable").

## Unsaved edits & signed out

| Option | Description | Selected |
|--------|-------------|----------|
| The board on screen | Unsaved changes included, validated like a save | ✓ |
| Only the saved board | Save before every export | |

Signed-out Export .brd until go-live: "Yes, until go-live" ✓ (over "Sign in needed from now on"). This was later widened to "until charging starts" by the interim ruling.

## A cap against abuse

| Option | Description | Selected |
|--------|-------------|----------|
| A generous hourly cap | 60 files an hour per shaper | ✓ (number changed) |
| No cap for now | Watch Vercel's usage page | |
| A daily cap | 200 a day | |

**User's choice:** "A, but lets cap it at 25 per hour".
Message: "Plain, with the wait" ✓ (over adding a support link).

## When 25 + 26 go live

| Option | Description | Selected |
|--------|-------------|----------|
| As soon as 26 is done | Switch off; problems surface before money | ✓ (with a change) |
| Hold until Phase 27 | | |
| Hold until billing (29) | | |

**User's choice:** "A, but between 26 and when charging people starts, allow everyone to use the high tier, rather than the 'pro' people missing features for a little while."

**Follow-up, asked in plain text.** Four questions:
1. Who: signed-in shapers, with signed-out visitors keeping .brd.
2. New boards starting private: high tier would make every new board start private.
3. Charging starts: non-payers drop to free under Phase 27's rule.
4. The hand-marked accounts stay high as the founders' reward.

**Answer:** "yes to all four, keep all new boards start public".

iPhone tests: "Fixed or explained first" ✓ (over "Your real iPhone is enough").
Quad / five-fin .brd: "Not now, leave quads out" ✓.

## Claude's Discretion

- How the 25-an-hour cap is held (in memory, as the Contact form's limit is, or counted in the database).
- The route's shape, streaming, `maxDuration`, the cookie-poll timeout, and the jsPDF bundling.
- The extracted `lib/export/design-surface.ts` pipeline.

## Deferred Ideas

- Quad and five-fin `.brd` setups: waits for real files.
- A heads-up before charging starts: Phase 29.
- Server-built full-size template and order form: out of scope; Phase 28 locks them in the browser.
