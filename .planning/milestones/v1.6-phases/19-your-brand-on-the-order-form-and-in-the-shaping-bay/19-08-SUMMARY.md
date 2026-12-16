---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
plan: 19-08
status: complete
started: 2026-12-08
completed: 2026-12-08
summary: "Go-live: the gate green on the merged branch, Clerk marked on both instances, production migrated to 18 of 18 columns in the founder's Terminal panel, premium-branding pushed to main as 927851ea, the marker live after 80 seconds, and the founder's six live checks all passed (the optional lapse check skipped)."
requirements: [R1, R2, R3, R4, R5]
---

# Plan 19-08 — Go live: the gate, the founder's three steps, the push, his live checks

## Task 1 — the gate on the merged branch (2026-12-08, run by the orchestrator on the main checkout)

`origin/main` (9e5b2a5b, the order form as a PDF) is an ancestor of `premium-branding`; the branch carries 97 commits
over it. Every plan with pictures records the founder's approval in its SUMMARY: 19-01, 19-02, 19-03, 19-05 (2026-12-07),
19-06, 19-09 (2026-12-08) and 19-07 ("Approved as built", 2026-12-08); 19-04 was autonomous with no pictures.

The gate ran twice on the final code — once after 19-09's merge (1af12129) and once after the code-review fixes
(d71a91f6, the state the test-only and docs commits since sit on):

| Step | After 19-09 (1af12129) | After the review fixes (d71a91f6) |
|---|---|---|
| `npx next typegen` + `npx tsc --noEmit` | exit 0 | exit 0 |
| `npm run lint` | exit 0 | exit 0 |
| `npm run build` | exit 0 | exit 0 |
| `npm test` | 15,367 passed; 2 load timeouts in `blank-fit.test.ts`, 86/86 alone | 15,386 passed; 2 load timeouts in `bottom-draw` / `finished-rail`, 357/357 alone |
| `npm run test:e2e:prod` | 30 passed, 3 skipped | 30 passed, 3 skipped |
| touched specs (brand-wall-logo, brand-upload, brand-settings, app-settings, brand-bay, brand-summary, three-d-screen, three-d-bay) | 260 passed | 372 passed |

The one full browser suite on d71a91f6 (`npm run test:e2e`, 2.8 h): **2,293 passed, 1,508 skipped, 3 failed**. The two
`brd-fit-preview` iPhone failures passed alone (`--last-failed --workers=1`: load). The third, `three-d-show.spec.ts`
"while the drawing's code is on its way, the first view's own outline stands in", failed alone too and was real but
test-only: the test held back the file *named* `board-scene`, and since the code-review fix added `bay-logo-fallback.ts`
beside the scene the bundler folds the scene into a hash-named `components/3d` file and leaves a 1 KB stub under the
old name. Probes showed three.js still loads late and only on the 3D page (none of it on the home, TEMPLATE or SUMMARY
pages). Fixed as fast 225 (60387f3b): the test holds back every file the drawing arrives in; it passes alone.

No desktop baseline changed.

**Deploy marker:** `npx next start -p 3107` on the built checkout — `curl -s http://localhost:3107/privacy` carries
`Your brand.` (2 occurrences); `curl -s https://www.shaperassistant.com/privacy | grep -c "Your brand."` prints 0.

## Task 2 — the founder's three hand steps

Answered at the checkpoint card (2026-12-08):

1. **Clerk session-token claim** (`{"metadata": "{{user.public_metadata}}"}` on both the Development and the
   Production instance) — the founder: **"Done on both"**.
2. **Production database migration** — the founder chose "Run them in my Terminal panel", so the orchestrator
   typed the three commands into his Terminal panel (tabs c15, c16, c17), with him present, and read each back:
   - Before: `user_preferences: … brand_logo missing, … brand_wall_logo_height missing (6 of 18 columns)`;
     `drizzle migrations recorded: 14`.
   - `npm run db:migrate:prod` — pulled the production settings, `applying migrations...`, returned clean.
   - After: `user_preferences: … brand_logo text, brand_logo_width integer, brand_logo_height integer, brand_layout
     text, brand_name text, brand_phone text, brand_address_1 text, brand_address_2 text, brand_contact text,
     brand_wall_logo text, brand_wall_logo_width integer, brand_wall_logo_height integer (18 of 18 columns)`;
     `models: locked boolean (1 of 1 columns)`; `drizzle migrations recorded: 16` (0014 and 0015 applied).
   The temporary production settings file was removed by each command's own tail.
3. **The word** — the founder typed **"go"**.

## Task 3 — the push and the deploy marker

2026-12-08, after the 18-of-18 line and the founder's "go":

- `git fetch origin main` — `origin/main` 9e5b2a5b still an ancestor of the branch; 98 commits to publish.
- `git push origin premium-branding:main` — `9e5b2a5b..927851ea  premium-branding -> main`; `premium-branding`
  pushed as its own remote branch too.
- **Live `origin/main`: `927851ea72f311c6182976063431f98cb823f8fc`** (`git log origin/main -1 --format=%H`).
- Deploy marker: `curl -s https://www.shaperassistant.com/privacy | grep -c "Your brand."` read 0 at 14:37:09 and
  **2 at 14:38:28** — Vercel built and switched in about 80 seconds.
- Live pages answer 200: `/`, `/design/outline`, `/design/3d`, `/design/summary`, `/privacy`; the old
  `shaper-coral.vercel.app` address still redirects (307) to `www.shaperassistant.com`.

The go-live records written after this (this file's Tasks 3 and 4, the tracking) follow on `main` as docs commits.

## Task 4 — the founder's live checks

2026-12-08, on the live site, his premium account, a free account, his iPhone and his printer — the founder's words:
**"all passed not sure what the lapse is"**.

| # | Check | His word |
|---|-------|----------|
| 1 | Premium account: YOUR BRAND unlocked, logo + lines + layout saved and still there after a reload; the order form's box and strip carry them | passed |
| 2 | Free account / signed out: YOUR BRAND locked with one line; SUMMARY and 3D unchanged | passed |
| 3 | iPhone, Safari and the Home Screen app: Upload Logo… opens the picker; a Photo Library picture arrives the right way up | passed |
| 4 | Home Screen app opens the order form PDF | passed |
| 5 | A logo at least 1024 pixels across prints crisp on his printer | passed |
| 6 | D-26: a wall logo hangs on all four walls (and alone on the back wall with the room hidden); the order form still prints the paper logo | passed |
| 7 | Optional, D-03: clear the premium mark, the brand hides and YOUR BRAND locks; put it back, everything returns | skipped — he asked what the lapse is; explained in the closing message, left for any day he likes. The e2e suite covers the same rule with the stand-in (`brand-locked`), so nothing in the code is unproven. |

No follow-up asked for. The privacy page's effective date still reads "October 10, 2026"; he did not ask for it to change.
No temporary checkout was made for this plan (his dev server was not holding the lock), so nothing to remove.

