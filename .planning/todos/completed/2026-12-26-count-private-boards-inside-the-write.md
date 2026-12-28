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
3. ~~Each save's answer could carry the board's Shop state.~~ Done in Phase 27 (`a8f1ee49`): every save of a saved board
   now answers with where it stands, and the open board takes it.
**Closed 2026-12-28:** built in Phase 28 (its SUMMARY files) and walked by the founder.
