---
created: 2026-12-14
title: The account dialog's Your data page is unreadable when Clerk's panel is dark — its headings and words are Daylight ink on a dark panel
area: account
severity: major
files:
  - components/account/your-data-classes.ts
  - components/account/your-data-page.tsx
  - components/account/import-designs-view.tsx
  - components/auth/nav-auth-control.tsx
source: the founder, 2026-12-14, a screenshot of the live site (dark theme, Chrome on a Mac) — "For a later fix, This pages isn't really readable."
resolves_phase:
---

## What he saw

The Account dialog (Clerk's panel, opened from the avatar menu → Your data) drawn DARK: the Profile /
Security / Your data list on the left reads fine (Clerk's own words), but on the right the section
headings `Your data`, `Export my designs`, `Import my designs`, `Delete my account` and the
`Choose a file…` button's words are near-invisible — dark navy on dark. The body sentences read
(muted grey), the filled `Export my designs` button reads, the outlined `Delete my account…` reads
because it is orange.

## Why

`components/account/your-data-classes.ts` draws the page in **Daylight colours only** — its header
says "Clerk's panel is white in every app theme" (Phase 10 D-05) — so the titles are
`--ramp-daylight-ink` and the outlined button `--ramp-daylight-ink`. Clerk's panel is no longer
white here: it follows the browser's dark scheme (or the Clerk dashboard's theme), so Daylight ink
lands on a dark surface.

## The fix, when it is taken

- Decide the panel's colour on purpose: either pin Clerk's panel to light through its `appearance`
  (`baseTheme` / `variables.colorBackground`, set once on `<ClerkProvider>` or the `UserProfile`
  in `nav-auth-control.tsx`) so D-05 holds again, or let it follow the app's theme and draw the Your
  data page in Clerk's own colour variables (`var(--clerk-color-text)` and friends) or the app's
  live `--surf-*` tokens instead of the Daylight ramp.
- Pinning light is the smaller change and keeps every existing picture; following the theme is the
  better product. Ask the founder which.
- Prove it with a picture in each app theme and in a browser set to dark, both Clerk pages (Profile
  as Clerk draws it, Your data as we draw it), desktop and iPhone; `e2e/account-your-data*.spec.ts`
  (or the spec that covers the page) gets a contrast assertion on the heading's computed colour
  against the panel's background.
