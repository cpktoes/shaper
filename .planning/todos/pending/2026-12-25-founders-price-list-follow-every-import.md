---
created: 2026-12-25
title: Hold the founders' price list off the browser by following every import
area: billing
severity: minor
files:
  - lib/entitlements/names-source.test.ts
  - lib/billing/stripe-catalog.ts
  - lib/export/pro-files-source.test.ts
source: Phase 27 security audit, UF-3 (27-SECURITY.md).
resolves_phase: 29
---

# Hold the founders' price list off the browser by following every import

Today a test fails if a page or component imports `lib/billing/stripe-catalog` directly. A road through another `lib/` file
would not be caught. None exists. When Phase 29 or 30 first reads that list on the server, give it the follow-every-import
walk the Pro files already have. The direct check also covers `app/`, so the first server route that needs the list will
fail it: change the check then, on purpose, rather than work around it.
