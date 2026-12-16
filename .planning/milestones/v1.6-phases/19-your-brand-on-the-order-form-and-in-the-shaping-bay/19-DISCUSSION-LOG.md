# Phase 19: Your Brand on the Order Form and in the Shaping Bay - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-07
**Phase:** 19-your-brand-on-the-order-form-and-in-the-shaping-bay
**Areas discussed:** The brief (lock), The premium mark, The logo file, The form's brand block, The bay walls + panel

---

## The brief

| Option | Description | Selected |
|--------|-------------|----------|
| Lock it | The discussion is about how to build it; the researcher and planner read the SPEC verbatim | ✓ |
| Lock it, but one phase | Fold Phase 20's file outputs back into this phase | |
| Amend first | Change the brief before going on | |

**User's choice:** Lock it. All four areas selected for discussion.

---

## The premium mark

| Option | Description | Selected |
|--------|-------------|----------|
| Clerk metadata flag | A plan set on the user in the Clerk dashboard; no database change; one reader function; only the reader changes at M5 | ✓ |
| A column in the database | Nullable plan column on user_preferences, set by a script; production migration first | |
| You decide | Whichever keeps M5 simplest | |

| Option | Description | Selected |
|--------|-------------|----------|
| Only accounts you mark by hand | Founding shapers flipped one at a time | ✓ |
| Every signed-in shaper until billing switches on | All beta users get it now; taken away at M5 | |
| You alone, for testing | Nobody else until billing exists | |

| Option | Description | Selected |
|--------|-------------|----------|
| Kept, not shown | Brand stays on the account; sheet and bay revert; panel says premium; resubscribing restores | ✓ |
| Kept and still shown | Brand stays on sheet and walls after lapsing; only editing is premium | |
| Deleted on lapse | Stored logo and lines removed | |

| Option | Description | Selected |
|--------|-------------|----------|
| The panel, locked | Your Brand appears in settings with a premium line, nothing editable | ✓ |
| Nothing at all | No trace for a free shaper | |

**User's choice:** all four recommended options. **Notes:** none; "No, move on" at the more/next check.

---

## The logo file

| Option | Description | Selected |
|--------|-------------|----------|
| In the database, resized | Browser shrinks to about 1024 dots; stored as text in the preferences table; no new service | ✓ |
| Vercel Blob | A real file store, new product and bill | |
| You decide | Keep the phase small and safe | |

| Option | Description | Selected |
|--------|-------------|----------|
| PNG, JPG and SVG | SVG drawn to PNG in the browser on upload | ✓ |
| PNG and JPG only | No vector files | |
| PNG only | One kind | |

| Option | Description | Selected |
|--------|-------------|----------|
| As uploaded | Transparent PNG paints on the wall; opaque logo hangs as a sign | ✓ |
| Turned white, like today's | Every logo a white stencil | |
| Shaper chooses | A switch: own colours or white | |

**User's choice:** all three recommended options.

---

## The form's brand block

| Option | Description | Selected |
|--------|-------------|----------|
| Inside today's logo box | Both layouts fit the wordmark's box; nothing below the band moves | ✓ |
| A taller header band | More room for the brand; the body shrinks a little | |
| You decide | The planner measures both | |

| Option | Description | Selected |
|--------|-------------|----------|
| Small footer line | Wordmark leaves the header; a small "Made with shaperassistant.com" line at the foot | ✓ |
| Gone entirely | Nothing of Shaper Assistant on a premium sheet | |
| Kept small beside the brand | Wordmark stays in the header, smaller | |

| Option | Description | Selected |
|--------|-------------|----------|
| Read from the picture | Wider than about 2:1 → wide layout; squarer → tall; preview shown | |
| The shaper picks | Two tiles in Your Brand, wide or tall, each with a preview | ✓ |
| Read from the picture, with an override | Automatic with a switch | |

| Option | Description | Selected |
|--------|-------------|----------|
| The logo in the wordmark's slot | Scaled into the strip's height; a tall logo frees width for the name | ✓ |
| Logo plus the shaper's name | Less room for the board's name | |
| Today's wordmark stays on back pages | Only page 1 branded | |

| Option | Description | Selected |
|--------|-------------|----------|
| Name, phone, two address lines | Four lines at most; empty name closes up | |
| Add an email or website line | Five lines at most; smaller type | ✓ |
| Name, phone, one address line | Three lines; long address ellipsised | |

**User's choice:** the shaper picks the layout (against the recommendation) and an email/website line is added (against the recommendation); the rest as recommended. **Notes:** the page mark already prints the site address at the foot of every sheet, so the footer line may be that address reworded — left to the planner (D-12).

---

## The bay walls + panel

| Option | Description | Selected |
|--------|-------------|----------|
| Same places, fit by its shape | The four places as they are, scaled by the picture's proportions | ✓ |
| Bigger and centred | One rule, centred on each wall at a larger share | |
| You decide | The planner renders both | |

| Option | Description | Selected |
|--------|-------------|----------|
| Their logo stays there | The shaper's logo on the back wall in the no-room view | ✓ |
| Nothing stays | Plain background for premium shapers | |
| Your logo stays | Shaper Assistant's mark kept in the no-room view | |

| Option | Description | Selected |
|--------|-------------|----------|
| Your Brand in App Default Settings | New section in the gear menu / ☰ settings, with a preview | ✓ |
| Its own page | A /brand page from the account menu | |
| On SUMMARY, by Print Order Form | Set it where it is used | |

**User's choice:** all three recommended options. At the Done check: "I'm ready for context".

---

## Claude's Discretion

- The Clerk metadata key and value; the reader's name and file.
- The resize bound, byte cap and storage encoding; upload error wording.
- Type sizes and the logo's room in both layouts (measured, pictured).
- The footer credit's exact wording (the page mark's site address as is, or reworded).
- The strip's name column when a tall logo frees width; the pre-selected layout tile.

## Deferred Ideas

- Phase 20 (one long sheet; 3D .dxf / STEP) — its own SPEC and discussion.
- Billing (M5) inside the one premium reader.
- Vercel Blob / photo uploads — not needed for a resized logo in the database.
