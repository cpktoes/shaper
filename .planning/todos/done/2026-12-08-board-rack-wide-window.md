---
created: 2026-12-08
title: Board Rack — let a wide window stand every board in one row
area: setup
severity: minor
files:
  - components/setup/setup-screen.tsx
  - components/setup/hover-rack.tsx
  - lib/geometry/rack-layout.ts
source: the founder, 2026-12-08, looking at the live site on a 1920-dot window ("Why on a large screen do I have only 10 boards on my rack while on other screens it was filling up the whole width"); his ruling the same day — do it in the Phase 19 session itself, AFTER Phase 19 goes live, as a GSD quick task whose planner and executor run on Opus (not Fable)
resolves_phase:
---

# Board Rack — let a wide window stand every board in one row

## What the founder saw

On a 1920-dot window his 19 boards stand in two rows of 10 and 9 that stop halfway across the screen; on a narrower
window the same rows look full; his phone shows one long swipe row.

## Why (measured with `npx tsx` against `hoverRackLayout` in `lib/geometry/rack-layout.ts`)

The home page's content column in `components/setup/setup-screen.tsx` is `max-w-5xl` (1024 dots) with 32-dot
paddings, so the hover rack gets about 960 dots on any window 1100 dots or wider. One row at the 380-dot height needs
28 (the label gutter) + 19 × 48 (the slots) + about 131 (room for the widest board, a 12'0" × 22 1/2", to turn fully)
≈ 1071 dots, so the rack falls to balanced rows at the 288 height: 10 + 9, using about 625 dots and leaving the right
third empty. At 1100 dots or more of rack width all 19 stand in one row at 380.

| Rack width | Rows | Per row | Height |
|---|---|---|---|
| 960 (any window ≥ 1100 today) | 2 | 10 + 9 | 288 |
| 700 | 2 | 10 + 9, looking full | 288 |
| ≥ 1100 | 1 | 19 | 380 |

## The change

Let the Board Rack section alone (not the preset cards, not the rest of the page) grow past the 1024-dot cap on wide
windows — a 1400- or 1600-dot cap with the same paddings — so a big monitor stands all 19 in one row at the taller
height. Below today's width nothing changes, and the balanced-rows rule ("30 boards make 15 + 15", the founder's
UI-SPEC rule) is not touched. The maths stays pure in `lib/geometry/rack-layout.ts`; the cap is a CSS width on the
section. The swipe rack is untouched.

## Done when

A browser test shows a 1600-dot desktop viewport standing 19 boards in one row at 380 and a 1280-dot one unchanged; the
home page's desktop baselines still pass or are regenerated knowingly; unit, types and lint green; a plain-English
summary for the founder. Run as `/gsd-quick` with `model="opus"` for the planner and the executor (the founder's
word, 2026-12-08), after Phase 19 is live.
