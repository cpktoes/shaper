---
phase: quick-261208-ktp
plan: 01
subsystem: home page (Board Rack)
tags: [board-rack, layout, wide-window, e2e]
status: complete
requires: []
provides:
  - "On a wide window the Board Rack alone takes up to 1,600 dots, centred; the heading, preset cards, Open a board file and footer keep their 960-dot column"
affects: [components/setup/setup-screen.tsx, e2e/board-rack.spec.ts]
tech-stack:
  added: []
  patterns:
    - "Outer box keeps the data-setup-content hook and every gutter; an inner data-setup-column re-creates the old column's content width under each gutter rule"
key-files:
  created:
    - .planning/quick/261208-ktp-board-rack-wide-window/pictures/before/ (6 PNGs)
    - .planning/quick/261208-ktp-board-rack-wide-window/pictures/after/ (6 PNGs)
  modified:
    - components/setup/setup-screen.tsx
    - e2e/board-rack.spec.ts
decisions:
  - "The rack's cap is 1,600 dots (max-w-[100rem]), not 1,400: room for about 28 of the founder's boards in one row"
  - "The data-setup-content hook stays on the outer, now-wide box so the phone specs that read its gutters and scroller pass untouched; the heading and cards sit in a new inner data-setup-column capped at 60rem (62rem under the phone and short-screen gutters)"
  - "The 1,280-dot window now stands 19 boards in one row, a deliberate change that goes to the founder at the checkpoint, with the one-line 2xl alternative ready"
metrics:
  completed: 2026-12-08
actuals:
  tokens: 3700
  tasks: 2
  commits: 3
---

# Quick 261208-ktp Plan 01: The Board Rack on a wide window — Summary

On a big monitor the Board Rack now spreads across the screen, up to 1,600 dots wide and centred, so all 19 boards
stand in one row at the taller height. The heading, the four preset cards, Open a board file and the footer stay
exactly where they were, in their 960-dot centre column.

## What changes for the founder

On a big screen your Board Rack now uses the screen's width. It can grow to 1,600 dots wide, centred, so on your
1920 monitor all 19 boards stand in one row at the taller height, the way your phone stands them in one long row
(picture 1, 1920 x 1080; picture 2, 1600 x 900). Shape a New Board, the four preset cards, Open a board file and the
footer stay exactly where they were, in their narrower centre column, so on a wide screen the rack now starts further
left than the cards beneath it. The rule for rows has not changed: when the boards don't all fit in one row they
split into even rows (30 boards make 15 + 15). There is room for about 28 of your boards in one row before that
happens. On any window narrower than about 1,024 dots, and on every phone, nothing changed (picture 4, the iPhone).
One thing to look at: a smaller computer screen 1,280 dots wide now also stands your 19 boards in one row (picture
3). Before, it showed 10 + 9. If you would rather keep smaller computer screens exactly as they were, say so and the
wider rack will only start from 1,536 dots. A big iPad held sideways also gets the extra room for its swipe rack.
The pictures use the practice rack's 19 stand-in boards, not your saved ones. Your widest board, the 12'0", needs a
little more room, so your own 19 stand in one row on any window wider than about 1,135 dots.

### The 1,280-dot window, and the one-line alternative

No wider cap can keep the 1,280 window at 10 + 9. Before, the old 1,024-dot column held the rack to 960 dots on every
window 1,100 dots or wider. With the new cap a 1,280 window gives it 1,216 dots, and the practice rack's 19 fit in one
row from 991. The plan records this as deliberate. If the founder prefers smaller computer screens kept as they were,
the alternative is one class change on `[data-setup-content]`, from `max-w-[100rem]` to
`max-w-5xl 2xl:max-w-[100rem]`, so the wider rack starts only at Tailwind's 1,536-dot step. Test w3 would then expect
10 + 9 at 1280 again.

### Short wide windows (1200 x 450)

The short wide window's rack also gets the extra room. On that window the 19 boards already stood in one row before
the change, just inside the 992-dot column. Now that row starts at the page's 16-dot gutter and the faint height lines
run the full width. The heading and cards keep their 992-dot short-screen column (pinned by w5). A phone held
sideways, at about 844 to 863 dots wide, is narrower than the old column, so nothing moves on it.

## Founder's look: Pending

Task 3's checkpoint is open: the founder looks at the before and after pictures and says "approved", "keep smaller
computer screens as they were", or describes a change.

## What each browser project saw

| Run | Project | Result |
|---|---|---|
| Red, on the old code (`-g 261208-ktp`, with LOOK_SHOTS = before) | desktop + iphone | 3 failed (w1, w2, w3: rows `[10, 9]` where `[19]` expected), 3 passed (w4, w5, p1), 6 skipped |
| Green (`-g 261208-ktp`) | desktop + iphone | 6 passed, 6 skipped |
| Whole `e2e/board-rack.spec.ts` | desktop | 34 passed, 1 skipped (p1, phone-only) |
| p1 (`-g 261208-ktp`) | iphone + android | 2 passed, 10 skipped. The first two attempts timed out at `page.goto` on a cold dev server (the page took 22 s to compile); passed once the server was warm |
| board-rack, board-rack-turn, test-rack, phone-home, error-pages | desktop | 51 passed, 16 skipped, exit 0 |
| phone-home, board-rack-phone, phone-setup-landscape, board-rack | iphone + android | 62 passed, 102 skipped, exit 0 |
| After pictures (`-g 261208-ktp`, LOOK_SHOTS = after) | desktop + iphone | 6 passed, 6 skipped |

No screenshot comparison failed and no baseline was touched.

## Gate

- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0. One warning already on the base commit (`lib/db/import-designs-action.test.ts` `_calls`), not
  touched.
- `npm test`: 269 of 274 files and 15,380 tests passed in the full run (773 s on a loaded machine). The 8 failures in 5
  files were seven 5-second timeouts and one speed comparison (brd-fit "says so in far less time": 639 ms against
  529 ms). The five files are `lib/geometry/brd-fit.test.ts`, `bottom.test.ts`, `blank-fit.test.ts`,
  `finished-rail.test.ts` and `lib/models/surface-report.test.ts`. Re-run alone with `--testTimeout=120000`: 5 files,
  1,691 tests, all passed, exit 0. This change touches no geometry or model file.

## Pictures

Each picture was opened and looked at, and each before/after pair was compared byte for byte:

| Picture | Before | After | Byte-identical |
|---|---|---|---|
| `home-19-boards-1920x1080.png` | 10 + 9 in the 960 column | one row of 19 across a centred 1,536-dot rack, cards centred beneath | no (intended) |
| `home-19-boards-1600x900.png` | 10 + 9 | one row of 19, rack 32 to 1,568, cards 320 to 1,280 | no (intended) |
| `home-19-boards-1280x800.png` | 10 + 9 | one row of 19 across 1,216 dots | no (the deliberate 1,280 change) |
| `home-19-boards-1000x800.png` | 10 + 9 | 10 + 9 | yes |
| `home-19-boards-1200x450.png` | one row of 19 in the 992 column | one row of 19 from the 16-dot gutter | no (see above) |
| `home-19-boards-iphone-upright.png` | swipe rack | swipe rack | yes |

Absolute paths (this worktree):
`/Users/kontoes/Code/shaper/.claude/worktrees/agent-a546ec674433de04f/.planning/quick/261208-ktp-board-rack-wide-window/pictures/{before,after}/`

## Commits

- `eb54a0ed`: feat(261208-ktp): on a wide screen the Board Rack uses the screen's width, so 19 boards stand in one row
- `d2c43ced`: docs(261208-ktp): pictures of the home page with 19 boards, before and after
- this SUMMARY's own commit

## Deviations from Plan

1. **[Rule 3 - Blocking] Own warm dev server for the phone runs.** Twice, the iPhone run of p1 timed out at
   `page.goto` on Playwright's freshly started dev server, because the practice rack took 22 s to compile. As
   ruling B allows, I started this worktree's webpack dev server on 3111 with the config's non-secret test
   environment, warmed it, let Playwright reuse it, and stopped it (my own process ids only) after the pictures.
   No code changed.
2. **Picture commit and SUMMARY.** The plan names one picture commit in Task 2 and a SUMMARY commit after the
   founder answers. Ruling G asks for the SUMMARY before the checkpoint, so it is written and committed now, with
   "Founder's look: Pending". It is updated after his answer.

Outside `.planning`, `git diff --name-only 206380cf` names exactly `components/setup/setup-screen.tsx` and
`e2e/board-rack.spec.ts`. `lib/geometry/`, `hover-rack.tsx`, `board-rack.tsx`, the swipe rack, STATE.md, ROADMAP.md
and `marketing/` are untouched.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: components/setup/setup-screen.tsx (`data-setup-column`, `max-w-[100rem]`)
- FOUND: e2e/board-rack.spec.ts (six tests tagged 261208-ktp)
- FOUND: 6 before and 6 after PNGs
- FOUND: commits eb54a0ed, d2c43ced
