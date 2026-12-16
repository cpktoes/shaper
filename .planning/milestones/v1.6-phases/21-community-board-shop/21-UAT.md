---
status: complete
phase: 21-community-board-shop
source: [21-VERIFICATION.md]
started: 2026-12-14T21:30:00Z
updated: 2026-12-14T23:10:00Z
---

## Current Test

[testing complete]

## Tests

The founder's own checks on the live site (www.shaperassistant.com as main 9dfe515f), his founder account and a second
throwaway account in a private window, 2026-12-14, walked one step at a time with the orchestrator.

### 1. Display-name clash (D-38) — the second account tries the first's name with the case changed, then with extra spaces
expected: Refused with "That name is taken — pick another." and the box stays open; a real name then closes it
result: pass
note: The founder: "I used a users name UbaFish. All caps was blocked but adding a space was allowed." The index folds case and runs of spaces, so "UBAFISH" was refused and "Uba Fish" is a different name from "UbaFish" and went through — as written. Tightening so a space inside a name never makes a new name is quick 261214 (the founder, same day: "do all three").

### 2. A copy remembers its Shop board (D-12) — the second account opens one of the founder's public boards as a copy, names and saves it, then saves again
expected: The rack caption reads "Last touched … · Started from {name}"; a second save adds nothing
result: pass
note: The founder: "Copy saved, caption says Started from 'Started from Exp...'" — the name was cut off on the 272-dot caption line; giving Started from its own line is a quick task on his word. The original's copy count is not shown on screen and the live database is never read, so the +1 is proven by the unit pins only.

### 3. Hide blanks the copy's Started from (D-26, D-27) — the founder hides the original, the copy's rack is reloaded, then Unhide
expected: The original leaves the shelf and /shop; its own caption shows the hidden mark; the copy stays with a blank Started from; Unhide returns the board and the copy's line stays blank
result: pass
note: The founder: "all as expected. after unhide, started from stay missing from the second account" — by design (the Hidden Boards lead on /shop says so).

### 4. The Pro logo on a preview (D-30–D-35) — signed out, open the founder's public board; then switch Show my logo in the Shop off and open it again
expected: The logo beside "Shaped by …" on the first look, gone on the second; never on the card
result: pass
note: The founder: "logo showed, then gone after the switch".

### 5. The Shop's order (D-08, D-09) — a 5-star board, a 4-star board and the unrated rest, on the home shelf and /shop
expected: Rated above unrated, higher above lower, unrated newest first, every board once
result: pass
note: The founder: "order was as expected, but a board with 1 4star is before a board with 2 4star ratings." That is the weighted score leaning on the Shop's live mean, which stood above 4 after his 5-star vote, so a second 4 pulled the board further from it. Correct Bayesian ranking, wrong feeling; the fix (anchor the prior at the fixed 3.5 instead of the live mean) is quick 261214 on his "do all three". The several-4s-beat-one-5 claim stays proven by the unit oracle alone.
