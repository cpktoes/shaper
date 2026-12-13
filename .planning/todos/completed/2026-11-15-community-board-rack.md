---
created: 2026-11-15
title: A community Board Rack of boards other shapers have made public
area: community
severity: minor
files:
  - components/setup/board-rack.tsx
  - components/setup/hover-rack.tsx
  - components/setup/swipe-rack.tsx
  - components/setup/use-rack-boards.ts
  - lib/db/schema.ts
source: the founder, 2026-11-15 — "Rather than uploading board photos, let make a community board rack from either people who choose to make a shape public or all boards created by free users (when we gate that)."
supersedes: 2026-08-19-add-finished-board-photo-uploads-with-ratings.md
resolves_phase: 21
resolved: 2026-12-13 — Phase 21, the Community Board Shop
---

# A community Board Rack of boards other shapers have made public

## The idea

Instead of photo uploads, a second Board Rack — the same sideways boards at one true scale that turn their real turn as
the cursor or thumb passes, as on the home page — holding boards other shapers have designed. A shaper browsing it can
open a board as their own copy to look at or start from. It serves the photo idea's two purposes without photos: it shows
newcomers what the app makes, and it is a stream of real designs to draw social posts from.

## Which boards are on it — two ways, the founder's call

1. **Boards a shaper chooses to make public.** A "Make public" switch on a saved board, off by default, and off again at
   any time.
2. **Every board a free-tier shaper saves**, once Pro is gated (v1.6, guide M5) — public as the price of the free tier,
   with Pro keeping boards private.

Option 2 needs care before it is built. Boards saved today were saved as private, so they could only join the rack with a
shaper's say-so, never by a switch flipped on the server. The rule would have to be stated before sign-up, in the terms and
on the Privacy page, and at the moment of saving. A shaper's name or account must never show beside a board unless they
choose a display name for it.

## What it needs (rough shape, for the planner)

- A visibility column on `models` (nullable, additive — migrate production before the deploy, CLAUDE.md's rule) and the
  switch on the board's own menu.
- A public read path that returns only public boards and only their design fields — never an owner id, email or name.
- The community rack: the home page's rack components reading that list, with a way to open a board as a copy (the board-file
  "open as a copy" path already makes a new id).
- Moderation: a board's name is free text, so a report button and a way for the founder to take one down.
- Ordering: newest, most opened, or the founder's picks.

## Open questions for the founder

- Option 1, option 2 or both; and if 2, whether existing free boards stay private unless their shaper opts in.
- Whether a board on the rack shows a maker's chosen display name, nothing, or a shop name for Pro.
- Whether a copy keeps a link back to the board it came from ("started from …").
- Where the rack lives: its own page, or a second shelf on the home page.

## Replaces

The 2026-08-19 to-do, finished-board photo uploads with ratings, closed 2026-11-15 at the founder's word.

## Resolved (2026-12-13)

Shipped as Phase 21, the Community Board Shop, live on www.shaperassistant.com since 2026-12-12 at 22:47 PST (main d962fa62).
It became a Shop, not a second Board Rack. Under the Board Rack on the home page there is a shelf of the twenty best-rated
public boards. A VIEW ALL page, `/shop`, lists them fifty at a time with a page turner. Each small card shows the board's
name, size, litres and stars. A card opens a preview with three drawings of the board, and from there anyone can
open the board as their own copy.

The open questions were answered by the founder:
- **Which boards:** both of the ways above. A free shaper's boards are public, and the save box says so with a link to the
  Privacy page. A Pro shaper's boards are private until made public from the board's menu.
- **Boards saved before the Shop:** they stayed private unless their shaper makes them public.
- **The maker's name:** every signed-in shaper picks a display name once, and no two share one. A Pro shaper's logo can sit
  beside "Shaped by".
- **"Started from":** a copy keeps a link back to the board it came from.
- **Where it lives:** a home-page shelf plus its own page.

Moderation is in too: a Report Board button that emails support@ without naming the reporter, and the founder's Hide from
the Shop. Ratings are one to five stars, one per shaper, never on your own board.

Left for later, from his live look: a remove-rating button, and a founder-only Unhide (pending his ruling).
