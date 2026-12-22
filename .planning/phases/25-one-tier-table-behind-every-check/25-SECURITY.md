---
phase: 25
slug: one-tier-table-behind-every-check
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: 2026-12-22
---

# Phase 25 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Audited by gsd-security-auditor (Fable) at HEAD `7f23dd1d` against the phase start `fe7d608d`, after the code review's
> four warnings were fixed (`25-REVIEW.md`, `25-REVIEW-FIX.md`). Paths are relative to the repo root; "CL" is
> `25-GO-LIVE-CHECKLIST.md`.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Browser → Server Actions | Every save, copy, import, make-private and brand write decides the tier on the server from the signed-in `userId` and the account record; nothing the browser sends names a tier | board and brand data; never a tier |
| Browser cookie `shaper-tier-view` → reader | The picker's view counts only when `NODE_ENV` is not production AND `SHAPER_TIER_PICKER` is exactly `1` | a view name (free/low/high/live-today) |
| Vercel settings → switch | `SHAPER_TIERS_LIVE` is on only for exactly `1`; `VERCEL_ENV=preview` forces it off | one flag |
| Founder's terminal → move script → Clerk + Postgres | Counts-only output; pairing, listing and site-owner checks before any write; production only through the founder's own file named by `MOVE_ENV_FILE` | account ids (never printed), Clerk secret, connection string (never printed) |
| Clerk webhook → database | `user.deleted` removes the account record in the same batch as the account's boards | account id |

---

## Threat Register

| Threat ID | Plan | Category | Severity | Disposition | Mitigation / evidence | Status |
|-----------|------|----------|----------|-------------|------------|--------|
| T-25-01 | 01 | Elevation of privilege | high | mitigate | `lib/entitlements/reader.ts:104-109` (four inputs, no claims); `lib/entitlements-server.ts:95`; tests `lib/entitlements/purity.test.ts:140`, `:200`, `lib/entitlements-server.test.ts:80-97` | closed |
| T-25-02 | 01 | Elevation of privilege | high | mitigate | `lib/entitlements/reader.ts:126-128`; `lib/brand/brand-stand-in.ts:28-30`; `lib/entitlements-server.ts:69-83`; tests `reader.test.ts:197-199`, `entitlements-server.test.ts:295-316` | closed |
| T-25-03 | 01 | Tampering | high | mitigate | `reader.ts:121-123`; `entitlements-server.ts:64-66`; tests `reader.test.ts:172-179`, `entitlements-server.test.ts:232-235` | closed |
| T-25-04 | 01 | Information disclosure | high | mitigate | `entitlements-server.ts:103-109` (unreadable; log carries no id), `:131-144`; tests `entitlements-server.test.ts:118-153` | closed |
| T-25-09 | 01 | Elevation of privilege | high | mitigate | `reader.ts:121-123`; tests `reader.test.ts:181-183`, `entitlements-server.test.ts:224-230` | closed |
| T-25-13 | 01 | Tampering | medium | mitigate | `reader.ts:62-68`; `tier-table.ts:86`; tests `reader.test.ts:78-91`, `tier-table.test.ts:118` | closed |
| T-25-07 | 01 | Information disclosure | medium | mitigate | `lib/db/account-deletion.ts:49-53`; `lib/clerk-webhook.ts:128`; tests `account-deletion.test.ts:20-62`, `:110` | closed |
| T-25-14 | 01 | Elevation of privilege | low | accept | see Accepted Risks Log | closed |
| T-25-SC | 01–08 | Tampering (supply chain) | high | mitigate | `package.json` and `package-lock.json` identical to `fe7d608d`; no other lockfile | closed |
| T-25-06 | 02 | Information disclosure | high | mitigate | `lib/entitlements/move-plan.ts:360-436` (scrub, fixed sentences); `scripts/move-hand-marks.ts:235-238`; tests `move-plan.test.ts:727-895`, `move-script-source.test.ts:238-283` | closed |
| T-25-10 | 02 | Tampering / Elevation | high | mitigate | `scripts/move-hand-marks.ts:205-223` (insert on-conflict-nothing; one flagged delete of hand-mark rows); `move-plan.ts:138-146`; tests `move-script-source.test.ts:109-127`, `move-plan.test.ts:177-248` | closed |
| T-25-11 | 02 | Repudiation | medium | mitigate | `move-plan.ts:194-196`; script read-back `:184-188`, `:230-232`; tests `move-plan.test.ts:299`, `:359` | closed |
| T-25-12 | 02, 08 | Information disclosure | high | mitigate | `scripts/move-hand-marks.ts:94-106` (four settings, no file of its own); test `move-script-source.test.ts:322-331`; every CL settings-file assignment is the `<file>` placeholder; history scan found no real key or connection string | closed |
| T-25-15 | 02 | Tampering | high | mitigate | `move-plan.ts:312-354`; script `:117-122` ahead of the first database import; tests `move-plan.test.ts:604-670`, `move-script-source.test.ts:298-312` | closed |
| T-25-16 | 02 | Denial of service | low | accept | see Accepted Risks Log | closed |
| T-25-01 | 03 | Elevation of privilege | high | mitigate | `app/design/actions.ts:181-182`, `:376-377`; `app/actions/account.ts:161-162`; `app/actions/brand.ts:75-130`; none reads session claims; tests in `public-board-needs-name`, `import-designs-action`, `brand-write`, `ownership` | closed |
| T-25-04 | 03 | Information disclosure | high | mitigate | `requireEntitlements` throws before the first insert on all seven writers (review fix WR-04); tests `ownership.test.ts:307-323`, `:613-624`, `brand-write.test.ts:191` | closed |
| T-25-08 | 03, 05, 07 | Elevation of privilege | high | mitigate | No exported action signature changed; `components/entitlements-provider.tsx:52-65` draws only; scan `lib/entitlements/server-trust.test.ts:600-645` | closed |
| T-25-17 | 03 | Denial of service | low | accept | see Accepted Risks Log | closed |
| T-25-01 | 04 | Elevation of privilege | high | mitigate | `lib/brand-server.ts:73-74`; `lib/community-server.ts:149-152`; tests `handoffs.test.ts:121-133`, `:329` | closed |
| T-25-02 | 04 | Elevation of privilege | high | mitigate | literal production guards in every stand-in server file; tests `handoffs.test.ts:289-326`; `e2e/prod/brand-stand-in.spec.ts` (re-run after the review fixes — see audit trail) | closed |
| T-25-18 | 04 | Elevation of privilege | medium | mitigate | `entitlements-server.ts:151-153` (owner read: no view, no cookie); tests `entitlements-server.test.ts:340-348`, `shop-logo-server.test.ts:237-263` | closed |
| T-25-19 | 04 | Information disclosure | medium | mitigate | `lib/shop-logo-server.ts:99-111`; `lib/db/shop-logo-queries.ts`; tests `shop-logo-server.test.ts:131-202`, `shop-logo-queries.test.ts:131`, `:162` | closed |
| T-25-20 | 04 | Spoofing | medium | mitigate | test `lib/entitlements/stand-in-source.test.ts:234-399` | closed |
| T-25-05 | 05 | Tampering | medium | accept | see Accepted Risks Log | closed |
| T-25-21 | 05 | Elevation of privilege | medium | mitigate | `components/brand-provider.tsx:61` (both old flags gone); test `entitlements-provider-source.test.ts:122-148` | closed |
| T-25-22 | 05 | Information disclosure | low | mitigate | `reader.ts:150-172` (exactly six keys reach the page); tests `reader.test.ts:263-275`, `entitlements-server.test.ts:357-366` | closed |
| T-25-02 | 06 | Elevation of privilege | high | mitigate | `entitlements-server.ts:74-77`; tests `entitlements-server.test.ts:295-316`; `e2e/prod/tier-picker.spec.ts:57-98` | closed |
| T-25-23 | 06 | Information disclosure / Elevation | medium | mitigate | `components/app-settings-dialog.tsx:82`, `:400` (lazy import behind the literal check); `e2e/prod/tier-picker.spec.ts:100-118` (built files carry no picker) | closed |
| T-25-14 | 06 | Elevation of privilege | low | accept | see Accepted Risks Log | closed |
| T-25-24 | 06 | Tampering | low | mitigate | `components/tier-picker.tsx:23-54` (no action import; one cookie, then a refresh); tests `purity.test.ts:186-192`, `reader.test.ts:228-245` | closed |
| T-25-01 | 07 | Elevation of privilege | high | mitigate | `lib/premium.ts` deleted; scan `lib/entitlements/old-mark.test.ts:361-562` | closed |
| T-25-04 | 07 | Information disclosure | high | mitigate | scan `server-trust.test.ts:647-770` | closed |
| T-25-25 | 07 | Tampering | medium | mitigate | `components/brand/brand-source.test.ts:61`, `:99-105` (metadata-write ban) unchanged and green | closed |
| T-25-26 | 07 | Elevation of privilege | medium | mitigate | `lib/founder.ts` differs by one comment line; the founder's three test files identical and green | closed |
| T-25-27 | 08 | Tampering | high | mitigate | CL order: check `:59`, migrate `:69`, check `:78`, move `:89`, read back `:112`, repeat `:118-121`, push `:134` | closed |
| T-25-03 | 08 | Tampering | high | mitigate | CL:22-32 (switch unset in Production and Preview) plus plan 01's code and tests | closed |
| T-25-28 | 08 | Repudiation | medium | mitigate | `e2e/` against `fe7d608d`: three files added, none modified, no baseline picture changed | closed |
| T-25-29 | 08 | Denial of service | high | mitigate | CL:118-126 (move and check again right before the push), `:207-211` (rollback); script only lists Clerk accounts (`move-hand-marks.ts:133`) | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-25-01 | T-25-14 (plans 01, 06) | The picker is development-only by construction: dead in a production build, it changes only what the founder's development browser is shown and never writes the account record | planned at 25-01/25-06; recorded by the orchestrator | 2026-12-22 |
| AR-25-02 | T-25-16 | The move makes one or two Clerk calls at today's account count; a 429 prints one fixed sentence, exits 1, and the founder runs it again | planned at 25-02 | 2026-12-22 |
| AR-25-03 | T-25-17 | A save refused because the tier can't be read keeps the board open and the shaper saves again; guessing would risk publishing a private board, the worse outcome | planned at 25-03 | 2026-12-22 |
| AR-25-04 | T-25-05 | A stale page may show a button the server then refuses; the server decides every write again. Phase 27 may refresh the handoff | planned at 25-05 | 2026-12-22 |

---

## Carried notes (no threat id)

1. **Review IN-03, open on purpose.** A half-finished Delete my account leaves a live account with no record
   (`app/actions/account.ts:252-259`). Harmless for hand-marked accounts today; Phase 29 must not let it delete a
   paying customer's record while a subscription runs.
2. **Review WR-04 remainder.** The unreadable-tier scan reads Server Action files only. No route handler or `lib/`
   helper asks the reader on a write path today; Phases 26, 28 and 29 add callers and must extend the scan.
3. **Review IN-05.** The production suite's pinned switch does not reach a `next start` that is already running
   (`playwright.prod.config.ts:52-55`).
4. **Review fix WR-01 added a read after planning:** the move script counts board owners in `models`
   (`scripts/move-hand-marks.ts:166-175`), counts only, pinned by `move-script-source.test.ts:157-168`; under T-25-06.
5. **Later-phase traps in the checklist (CL:194-205):** `--remove-unmarked` deletes a whole row, which must change before
   Phase 29 or 30 adds columns; Phase 32 must clear the marks and delete the script in one step.
6. **Pre-existing, outside this phase's diff:** a header comment in `scripts/check-preference-columns.ts:95` names the
   development settings file by path. Not a secret; noted only.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-22 | 49 (44 mitigate, 5 accept) | 49 | 0 | gsd-security-auditor (Fable), HEAD `7f23dd1d`, 24 test files / 845 tests run |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
