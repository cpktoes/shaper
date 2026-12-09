---
status: complete
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
source: [19-VERIFICATION.md, 19-08-PLAN.md Task 4]
started: 2026-12-08T22:40:00Z
updated: 2026-12-08T22:50:00Z
---

## Current Test

[testing complete]

## Tests

The founder's own checks on the live site (www.shaperassistant.com as main 927851ea), his premium account, a free
account, his iPhone and his printer, 2026-12-08. His words: "all passed not sure what the lapse is".

### 1. Real premium round trip on the live site — YOUR BRAND unlocked; logo, lines and layout saved and still there after a reload; the order form's box and strip carry them
expected: Upload, reload, still there; SUMMARY's box and strip and Print Order Form's PDF carry the brand
result: pass

### 2. A free account (and signed out): YOUR BRAND locked with one line; SUMMARY and 3D exactly as before
expected: The free sheet and room unchanged
result: pass

### 3. iPhone, Safari and the Home Screen app: Upload Logo… opens the picker from App Default Settings; a Photo Library picture arrives the right way up (kept, or refused with the too-much-detail line, D-19)
expected: Upright, accepted type, resized or refused with a plain line
result: pass

### 4. The Home Screen app opens the order form PDF with the brand on it
expected: The PDF opens and carries the brand
result: pass

### 5. A logo at least 1024 pixels across printed on paper from SUMMARY's PDF
expected: Logo crisp, five lines legible, nothing clipped, "Made with www.ShaperAssistant.com" at each foot
result: pass

### 6. D-26/D-28 — a wall logo uploaded live hangs on all four walls of the 3D bay (and alone on the back wall with the room hidden); the order form still prints the paper logo
expected: Both logos round-trip through production's database
result: pass

### 7. Optional, D-03 — clear {"plan":"pro"} from the account's public metadata, wait a minute, reload: the brand hides from the form and the bay and YOUR BRAND locks; put it back: everything returns with nothing re-entered
expected: Lapse reverts; re-mark restores
result: skipped
reason: The founder ruled 2026-12-08, closing the phase: "Lapsed premium accounts degrade to free" — what is built (the brand kept in the account but hidden from the sheet and the bay, YOUR BRAND locked, the free sheet and room) is the intended behaviour, and no test on a real account is wanted. Optional in the plan. The founder asked what the lapse is; the rule is explained in the closing message and left for any day he likes. The same rule is proven by code: the dev-only stand-in's locked case in e2e/brand-settings and e2e/prod/brand-stand-in, resolveBrandHandoff's `locked` branch and the actions' brandWriteAllowed gate (19-VERIFICATION R5). What is untested is only a real Clerk account's un-marking on the live site.

### 8. Code review IN-07 — a desktop Firefox SVG-with-viewBox upload does not store a blank transparent PNG
expected: The SVG is drawn with its size before it is stored
result: skipped
reason: Firefox is not in the Playwright projects and the founder did not test it; filed in .planning/todos/pending/2026-12-08-phase-19-code-review-notes.md.
