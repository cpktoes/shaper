---
created: 2026-12-26
title: Count private boards inside the write, and tell the open board where it stands after a save
area: billing
severity: minor
files:
  - app/design/actions.ts
  - lib/db/queries.ts
  - app/api/private-boards/route.ts
  - lib/models/rack-models.ts
source: Phase 27 follow-up security audit, UF-6 and UF-7 (27-SECURITY.md).
resolves_phase: 28
---

# Count private boards inside the write, and tell the open board where it stands after a save

1. **The limit is the server's own count, inside the write.** `/api/private-boards` and the number on the rack are for
   words only. Nothing the page sends may decide whether a sixth private board is allowed.
2. **Count every board that is not public.** The count shown today follows the rack's mark, so a private board that also
   carries the founder's hidden mark reads "hidden" and is not counted. A shaper can't bring that about, but the limit
   should not depend on it.
3. **Each save's answer could carry the board's Shop state.** The PRIVATE mark on a design screen is what that browser
   last knew. If the board is made public on another device, this one says PRIVATE until it is opened again from the
   rack. Phase 28 changes the save's answer anyway.
