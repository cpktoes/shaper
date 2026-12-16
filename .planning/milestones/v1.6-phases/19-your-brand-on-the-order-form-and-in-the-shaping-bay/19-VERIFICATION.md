---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
verified: 2026-12-08T19:45:00Z
status: passed
score: 5/5 requirements verified in code (R1-R5); 0 gaps; 4 human items — 3 settled by the founder on the live site 2026-12-08 (19-UAT.md: 6 passes), 1 accepted open (the D-03 lapse by un-marking a real account; the Firefox SVG upload, IN-07, filed)
behavior_unverified: 1
overrides_applied: 1
overrides:
  - must_have: "D-03 On lapse the brand is kept, not shown: un-marking a real premium account hides the brand from the sheet and the bay within about a minute and locks YOUR BRAND; re-marking restores it with nothing re-entered"
    reason: "The founder ruled 2026-12-08, closing the phase: lapsed premium accounts degrade to free — what is built is the intended behaviour. NOT TESTED on a real Clerk account. The rule is proven in code and by the dev-only stand-in (resolveBrandHandoff's locked branch, brandWriteAllowed on every write, e2e/brand-settings locked case, e2e/prod/brand-stand-in). The founder's optional check 7 was skipped ('not sure what the lapse is'); he can run it any day from his Clerk dashboard. 19-UAT.md test 7."
    accepted_by: "the founder"
    accepted_at: "2026-12-08T22:45:00Z"
re_verification: none (initial verification)
scope_note: "Plan 19-08 (go-live) is NOT executed and is out of scope; its production steps (Clerk claim on both instances, npm run db:migrate:prod for 0014 and 0015, the push, live checks) are the founder's own and come after this report."
gaps: []
behavior_unverified_items:
  - truth: "A real premium Clerk account is read as premium on the server (session-token claim `metadata.plan === \"pro\"`), and a lapse (flag removed) reverts the sheet and bay within about a minute"
    test: "On the Development Clerk instance: add the session-token claim {\"metadata\": \"{{user.public_metadata}}\"}, set public metadata {\"plan\":\"pro\"} on one account, sign in, open App Default Settings, upload a logo, reload. Then remove the flag, wait about a minute, reload."
    expected: "YOUR BRAND opens with the logo and lines kept after reload; after the flag is removed the section is locked, the sheet and bay are today's, and re-marking brings the brand straight back with nothing re-entered"
    why_human: "The browser suite runs signed out under fake Clerk keys, so premium is only ever played by the dev-only stand-in. isPremiumClaims is a pure function proven against claim shapes, and the actions' gate order is proven by a source test, but no automated test exercises a real Clerk session token."
human_verification:
  - test: "Real premium round trip (see behavior_unverified_items) on the Development instance, then live (19-08 Task 4)"
    expected: "Upload, reload, still there; lapse reverts; re-mark restores"
    why_human: "Needs the founder's Clerk dashboard and a real session"
  - test: "A 1024-pixel logo printed from SUMMARY's PDF on the founder's printer"
    expected: "Logo crisp, five lines legible, nothing clipped in the box, 'Made with www.ShaperAssistant.com' at each foot"
    why_human: "Paper; legibility at 5-7 pt cannot be judged from code"
  - test: "iPhone Photo Library pick as a logo (Safari and the Home Screen app); a desktop Firefox SVG-with-viewBox upload (code review IN-07, filed)"
    expected: "A photo arrives upright as an accepted type and is resized or refused with a plain line; a Firefox SVG upload does not store a blank transparent PNG"
    why_human: "WebKit's HEIC transcoding is device behaviour; Firefox is not in the Playwright projects"
  - test: "Founder's final look on the live site (uploading a wall logo live and seeing it in the bay, per D-28)"
    expected: "Both logos round-trip through production's database after the production migrations"
    why_human: "Production steps are the founder's hand; they come after this report (19-08)"
---

# Phase 19: Your Brand on the Order Form and in the Shaping Bay - Verification Report

**Phase goal:** A premium shaper's order form and shaping bay carry their own brand. They upload a logo and type a company or shaper name (optional), a phone number and an address once, on their account; the printed order form shows the logo with those lines under it when the logo is wide, or the logo at the left of the box with the lines to its right when it is tall or square; and the logo hangs on all four walls of the 3D shaping bay. A free shaper sees exactly today's sheet and room.

**Verified:** 2026-12-08 against `premium-branding` at HEAD d71a91f6 (82 commits since a369396f)
**Status:** human_needed (no gaps; the open items need a real Clerk session, a printer and a phone)
**Re-verification:** No, initial verification

I did not trust the SUMMARYs. Everything below was read in the code, and the targeted suites were run here.

## Evidence run in this verification

| Check | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Targeted unit suites | `npx vitest run` over lib/premium, lib/brand-preference, lib/brand/, components/brand/, order-form-brand, order-form-branded-sheet, phase19-free-sheet-golden, lib/geometry/shaping-bay, lib/account/, lib/db/ownership, lib/preference-handoff, lib/units-isolation | 19 files, 641 tests, all passed, exit 0 |
| Debt markers | grep TBD/FIXME/XXX/TODO/HACK over the 83 non-fixture source/test files changed in the phase | none |
| Stray 25.4 / 2.54 | grep across print-sheets, brand, lib/brand-preference (outside layout/tests) | none (units-isolation also green) |
| Playwright, build, e2e:prod, dev server | not run (told not to; the full suite is running on main on port 3150) | the phase's browser specs exist (e2e/brand-summary, brand-bay, brand-settings, brand-upload, brand-wall-logo, e2e/prod/brand-stand-in) and the SUMMARYs and STATE record them green; I did not re-observe them |

## Requirements

| Req | Status | Evidence |
| --- | --- | --- |
| R1 A shaper's brand, entered once, kept on the account | VERIFIED | `lib/db/schema.ts:124-151` twelve nullable columns (nine in `drizzle/0014_brand_preferences.sql`, three wall-logo columns in `0015_brand_wall_logo.sql`), both in `drizzle/meta/_journal.json` (idx 14, 15) with `0014_snapshot.json` and `0015_snapshot.json`. `scripts/check-preference-columns.ts` lists all of them; its "18 of 18" is that script's total for the tracked `user_preferences` columns (six earlier plus the twelve brand columns), not 18 brand columns. Read back through the allow-list `brandFromRow` / `parseStoredLogo` (`lib/brand-preference.ts:124-179`: exact `data:image/png;base64,` prefix, pure base64, <=500,000 chars, PNG signature, IHDR equals the stored size, each side 1..1024, layout only top/left, each line trimmed and capped). Read only through `readBrandPreference` (`lib/db/queries.ts:203`) and only for a premium session (`lib/brand-server.ts`). Left out of Export my designs: `lib/account/account-data.ts` drops every `BRAND_PREFERENCE_KEYS` key and the type excludes them; `account-data.test.ts` fills all twelve columns and proves no `brand*` key and no `data:` string in the file. Deleted with the account (whole `user_preferences` row, `lib/db/account-deletion.ts:38`). Named on `/privacy` (`content/legal/privacy.md:18, 44`) and in the delete confirmation. Not in browser storage or Clerk metadata (source-contract test `brand-source.test.ts:59-64`; provider keeps no mirror). |
| R2 Logo and lines on the order form, screen and PDF, loose pages headed, credit at each foot | VERIFIED | `order-form-page-1.ts:304` swaps `wordmarkItem` for `brandBlockItems(input.brand, logoBox)` inside the same logo box; `fitBrandBlock` (`order-form-brand.ts`) draws the logo plus up to five lines, empty lines take no room. The one sheet description is drawn twice: SVG `<image>` (`sheet-page-svg.tsx:136`) and jsPDF `addImage` (`sheet-pdf.ts:136-148`, data URLs read inline by `sheet-images.ts`). The strip's wordmark slot takes the logo on page 2 and the bottom-contour pages (`order-form-page-2.ts:107-113`, `stripBrandSlot`; the board name moves left). Every page builder passes `input.brand !== null` to `pageMarkItems` (page 1, page 2, bottom pages, rail instructions) which prints `Made with` before `www.ShaperAssistant.com` (`PAGE_MARK_CREDIT`). The brand reaches the sheet only through `useBrand().activeBrand` in `use-order-form-sheet-input.ts`. Long lines: one shrink factor to the 5 pt floor, `...` only below it (`fitLines`). No number or table moves (golden below). |
| R3 Two layouts, by the logo's shape | VERIFIED | Logo on Top (logo across, lines under, centred) and Logo at Left (logo at most 22 mm wide, lines beside, left-aligned) in `fitBrandBlock`; the shaper picks with two tiles in YOUR BRAND (D-10) and the layout is pre-selected from the logo's proportions (`preselectedLayout`), as the founder ruled; a logo with no lines fills the room centred. Covered by `order-form-brand.test.ts` and e2e/brand-summary ("wide logo across the top", "square logo at the left"). |
| R4 Logo on all four walls of the 3D bay; wall logo else paper logo else founder's | VERIFIED | `lib/geometry/shaping-bay.ts:495-521` pure fits `bayBrandSideLogo` / `bayBrandEndLogo` (no `three`, Rule 1). `components/3d/board-scene.ts` `hangLogos`: with a brand, one logo in all four places (two side walls, the -X back wall's end place in the `logos` group so it stays with no room, the +X end wall); without one, the founder's two. Takes down and disposes the previous hanging, drops a stale load by generation, and falls back to the founder's two if the picture will not decode (IN-06 fix). Choice rule `bayLogoOf` (`lib/brand-preference.ts:242`): premium only; wall logo, else paper logo, else null; `three-d-screen.tsx:436-669` feeds it and re-hangs live on change. |
| R5 Premium only; a free shaper unchanged | VERIFIED | Premium = `isPremiumClaims` (`lib/premium.ts`, pure, `metadata.plan === "pro"`, fails closed). Server decides: `resolveBrandHandoff` returns `locked` for a signed-out, free or lapsed account without reading its columns, `unreadable` on a failed read, never an empty brand. Writes: all three actions in `app/actions/brand.ts` run `await auth()`, then `brandWriteAllowed`, then the parse, then the DB, take no owner id, and answer `{saved}` or a refusal (`ownership.test.ts` pins the order, the no-owner parameter and the typed result). Free sheet: `phase19-free-sheet-golden.test.ts` hashes every page of eight boards with `brand: null` against a golden recorded in 2f82a6b1 before the first print-sheets edit (fc63aebe); it passed. Free bay: `bayLogoOf` returns null so the founder's two hang. Dev stand-in: `brandStandInEnabled` needs `nodeEnv !== "production"` and flag exactly `"1"`, read as literal `process.env.NODE_ENV` / `process.env.SHAPER_BRAND_STAND_IN`; the flag appears only in `playwright.config.ts` (stripped by `playwright.prod.config.ts`); `e2e/prod/brand-stand-in.spec.ts` asserts, against `next start`, that the cookie leaves the wordmark, shows no `brand-*` part and renders YOUR BRAND locked. (I confirmed the spec and the gating; I did not run it.) |

## Observable truths (ROADMAP goal, SPEC, decisions)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Premium shaper's logo and five lines print in page 1's top-left box on screen and in the PDF | VERIFIED | R2 evidence; e2e/brand-summary also reads the PDF |
| 2 | Logo heads the loose pages; credit at each page's foot | VERIFIED | R2 evidence (page 2, bottom pages, rail instructions all pass `credit`) |
| 3 | Brand in nullable columns (0014 + 0015), allow-list read, out of Export | VERIFIED | R1 evidence |
| 4 | Saves re-check premium on the server on every write; per-field patches; paper and wall logos on separate queues | VERIFIED | R5 evidence; `lib/brand/brand-write.ts`, `logo-saves.ts`, `lines-saves.ts`; WR-01 and WR-02 fixes (f8cce320, 61cd9d06) present: refused saves and failed line saves each show their own line |
| 5 | YOUR BRAND locked for free / full for premium; upload, replace, remove paper logo; optional wall logo; hint and note | VERIFIED | `your-brand.tsx` shows heading plus one line only for non-premium and no controls; `brand-logo-row.tsx` gives each row Upload / Replace / Remove with in-place confirmation and Esc handling; copy in `your-brand-copy.ts` carries the wall hint (D-28), the optional-lines note (D-27) and all status lines, held to the UI contract by `your-brand-copy.test.ts` (passed); the dialog imports `YourBrand` lazily so no page builder loads in the always-mounted dialog |
| 6 | 3D bay hangs wall logo, else paper logo, else founder's | VERIFIED | R4 evidence |
| 7 | Free shaper's sheet and room unchanged | VERIFIED | Golden test (8 boards, every page hashed) green; free bay path unchanged |
| 8 | Dev-only stand-in dead in a production build | VERIFIED (static + spec read) | Literal-property gate; flag only in dev Playwright config; prod spec exists. The prod spec run itself belongs to the main-checkout gate. |
| 9 | Server only ever receives or stores a bounded PNG | VERIFIED | `parseBrandLogoUpload` / `parseBrandWallLogoUpload` share `parseStoredLogo`; browser emits only canvas PNG (`logo-picture.ts`), SVG drawn via `<img>` never stored as text |
| 10 | Brand never in Clerk metadata or browser storage | VERIFIED | Source-contract tests green |
| 11 | A real Clerk session reads as premium and a lapse reverts | PRESENT_BEHAVIOR_UNVERIFIED | Code and pure tests prove the rule; no test touches a real session token (see behavior_unverified_items) |

## Key links

| From | To | Via | Status |
| --- | --- | --- | --- |
| `app/layout.tsx` | `BrandProvider` | `resolveBrandHandoff()` awaited with the other handoffs (lines 84, 155) | WIRED |
| `BrandProvider.activeBrand` | `use-order-form-sheet-input.ts` -> `OrderFormSheetInput.brand` -> page builders | `useBrand()` | WIRED |
| `BrandProvider.bayLogo` | `three-d-screen.tsx` -> `board-scene.setBrandLogo` -> `hangLogos` | `useBrand()`, `brandRef` | WIRED |
| Settings controls | server | `setBrandLine/Layout/Logo/WallLogo` -> queues -> `saveBrandPreference/saveBrandLogo/saveBrandWallLogo` | WIRED |
| Stored row | page | `readBrandPreference` -> `brandFromRow` -> `brandHandoffFor(isPremiumClaims(...))` | WIRED |

Data flow: the logo and lines trace from the account columns through the allow-list into the provider into `SheetItem` images and text, and into the bay's textures; none is a static literal (the fixture logos are reachable only through the gated stand-in, imported lazily, IN-02 fix).

## Anti-patterns and review follow-up

No blocker. The six filed notes (IN-03, IN-04, IN-05, IN-07, IN-08, IN-09 in `.planning/todos/pending/2026-12-08-phase-19-code-review-notes.md`) are real but only reachable by a crafted call against one's own account, a pasted tab character, a Firefox SVG, an untrimmed future caller, or a harmless double decode; none touches a free shaper or breaks a requirement. IN-05 (a corrupt-IDAT PNG passes the 24-byte header check and would fail that shaper's own prints) and IN-07 (Firefox SVG) are the two worth the founder's eye before wide release; both are warnings, not gaps. The review's two warnings and IN-01, IN-02, IN-06 are fixed (commits present, reflected in code I read).

## Plan 19-08 (go-live)

Out of scope and not executed. Its ordering matters and is the founder's: both migrations (0014 and 0015) must reach production before this code deploys, because Drizzle names every column on an insert; the Clerk session-token claim must be added on each instance; the deploy marker is "Your brand." on `/privacy`, which is present in `content/legal/privacy.md`.

## Human verification required

See the frontmatter list: the real-Clerk premium round trip and lapse, a printed 1024 px logo, an iPhone photo pick and a Firefox SVG, and the live checks after the production migrations.

## Gaps summary

None. All five requirements and all decisions D-01..D-28 that I checked are implemented and wired, the free path is pinned by a golden recorded before the change, and the premium gate is enforced on the server for every write. The verdict is human_needed only because the real-premium path, paper, phones and the live site cannot be proved from code.

---

_Verified: 2026-12-08T19:45:00Z_
_Verifier: Claude (gsd-verifier)_

## Close-out (the orchestrator, 2026-12-08)

The verifier returned human_needed with no gaps. Plan 19-08 then ran: the gate green on the merged branch, the Clerk
session-token claim added on both instances by the founder ("Done on both"), production migrated to 18 of 18 columns in
his Terminal panel (migrations 0014 and 0015, recorded 14 → 16), `premium-branding` pushed to `main` as 927851ea on his
"go", the deploy marker live after about 80 seconds. His live checks — his premium account's round trip, a free account
unchanged, the iPhone Photo Library pick in Safari and the Home Screen app, the Home Screen app's PDF, a 1024-pixel logo
on his printer, and a wall logo uploaded live and hanging in the bay — all passed ("all passed"). The status above moved
to passed on that. The one override is the optional D-03 lapse check on a real account, accepted open and not tested;
the Firefox SVG upload (IN-07) stays in the code-review to-do. 19-UAT.md holds 6 passes and 2 skipped with reasons.

