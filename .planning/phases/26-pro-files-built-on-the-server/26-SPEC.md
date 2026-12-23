# Phase 26: Pro Files Built on the Server — SPEC

**Written:** 2026-12-22 (planning, from ROADMAP § Phase 26, REQUIREMENTS.md, 26-CONTEXT.md D-01..D-18 and 26-RESEARCH.md)
**Requirements:** SRV-01

## Requirements

- **SRV-01:** The One Long Sheet, STEP, 3D `.dxf` and `.brd` export are built on the server and handed only to a shaper whose tier includes them, and the download still starts from the tap in Safari, on an iPhone and in the Home Screen app. (D-01..D-18.)

## Acceptance (the ROADMAP's four success criteria)

1. A shaper whose tier includes them (the low tier for `.brd`, the high tier for the rest; today, an account the founder marked Pro; from go-live until charging, every signed-in shaper — D-11) taps Export STEP File, Export 3D .dxf File, One Long Sheet or Export .brd File and the file saves — in Chrome and Safari on a computer, and on a real iPhone in Safari and from the Home Screen app — with "Preparing…" and the failed line working as they do today.
2. A shaper whose tier does not include a file cannot get it, even with the browser's developer tools: the server refuses, and the free app no longer carries the code that builds those files.
3. Each file matches the one the browser made before for the same board — a 12'0" board's STEP and `.dxf` arrive whole — and opens in the programs it opened in before.
4. Until go-live, Export .brd File and its Board file preview still work for every shaper, now made on the server, and the app's own board file stays free for everyone. (D-07: signed-out visitors keep `.brd` until charging starts, capped 25 an hour per connection — D-16.)

Plus: the 25-an-hour cap (D-08, D-09, D-17), the interim switch state and its picker view (D-11), the 17 iPhone tests settled (D-13), the go-live checklist extended with migration 0022, the interim setting and a Preview look (D-10, D-18), and the founder's real-device check (D-14).

## Out of scope

The belly + Symmetrical fix (D-15, its own quick task after go-live); quad and five-fin `.brd` (deferred); the full-size template and order-form PDFs (Phase 28 browser locks); tier names and the pricing page (27); checkout (29); a heads-up before charging (29).

## Edge Coverage

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Authorization | A free or signed-out caller cannot obtain any Pro file by calling the route directly | resolved | The reader's `has(feature)` per kind, section B; tests per kind x tier x mode |
| Authorization | An account whose tier could not be read is refused, never served as free or pro | resolved | 503 + scan-test extension (section J) |
| Authorization | Interim state: signed-in gets the four files, `private-by-default` only with a high grant, signed-out keeps .brd only | resolved | Section D, one `switchMode` |
| Authorization | A board owner's tier read for the Shop logo follows the interim rule | resolved | `ownerEntitlements` passes `signedIn: true` |
| Input | Body over 128 KB, unknown `kind`, bad `system`, malformed JSON, invalid snapshot, huge board name | resolved | Counting reader, allow-lists, `parseSnapshot`, `boardFileStem` |
| Input | A 12'0" board with every cut and 8 channels arrives whole | resolved | Measured 26.32 MB .dxf, streamed |
| Input | Board name with apostrophe, accents, emoji, over 80 characters | resolved | RFC 5987 + ASCII fallback |
| Volume | The 26th file in an hour is refused with the wait in minutes; refusals and failures do not count | resolved | Section E |
| Volume | Two builds at once for one account | resolved | one-in-flight guard, N-1 tolerance documented |
| Failure | The tier read, the cap read, the brand read or the builder fails | resolved | tier/brand: refuse (fail closed); cap read: fail open (D-17, the founder 2026-12-22); builder: 500 with `err:fail`, nothing counted |
| Failure | No connection | resolved | "Needs a connection..." line at the tap and at the timeout (D-04) |
| Failure | A very slow connection exceeds `maxDuration` mid-download | resolved (backstop) | `maxDuration` 120 s (research O5, planner's discretion); the founder's real-iPhone check on a 12'0" board (D-14) and the Preview look (D-18) confirm |
| Platform | One tap saves on iPhone Safari and the Home Screen app | resolved (backstop) | Both ways built behind `PRO_FILE_DELIVERY`; the founder's real-device check picks the one that ships (D-01 fallback, D-14) |
| Platform | Vercel streams past 4.5 MB | resolved (backstop) | Docs cited; e2e:prod serves a 12'0" STEP whole locally; proven on Vercel by the founder's Preview look before go-live (D-18) |
| Platform | jsPDF bundles under Turbopack and webpack | resolved (backstop) | Wave-1 spike (section G) gates every later plan; fallback `serverExternalPackages: ["jspdf"]` |
| Consistency | Server file equals what the browser used to build | resolved | 0 of 151 surfaces differ; add a bytes-identity test per kind |
| Privacy | The long sheet's logo comes only from the caller's own brand | resolved | `resolveBrandHandoff`, never the body |
| Compatibility | The app's own board file and every other print stay free and in the browser | resolved | out of scope by CONTEXT; the graph test must not forbid their modules |
| Teardown | Deleting an account removes its cap rows | resolved | `accountDeletionStatements` entry |

## Prohibitions

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| The route must NOT read the tier from the request (body, header or cookie other than the reader's) | SRV-01 | resolved | source-scan test: the route imports only `resolveEntitlements`/`entitlementsOrThrow` for the tier |
| The route must NOT serve any file when the tier was unreadable | SRV-01 | resolved | extended server-trust scan + unit test |
| The route must NOT use `auth().protect()` | SRV-01 | resolved | existing `lib/auth/open-access.test.ts` |
| No `"use client"` file or worker may import (directly, dynamically or by `new URL`) a server-only builder | SRV-01 | resolved | graph-walk test + built-chunk grep |
| No file may be built before the tap, nor on a board change | SRV-01 | resolved | e2e: network log shows no `/api/pro-files` request until the tap |
| The page must NOT send the logo | SRV-01 | resolved | route parses an allow-list of fields; test that extra fields are ignored |
| A refused request, a failure or a cap hit must NOT use up a cap slot | SRV-01 | resolved | cap unit test |
| The interim state must NOT make `private-by-default` true for a non-high account, and must NOT apply on Preview | SRV-01 | resolved | reader unit tests incl. `vercelEnv: "preview"` |
| The setting must NOT be a `NEXT_PUBLIC_` variable or reach the browser | SRV-01 | resolved | source-scan like the existing switch scan |
| The phase must NOT change `lib/geometry` rail or bottom maths (belly/Symmetrical) | SRV-01 | resolved | D-15 (the founder, 2026-12-22): the fix is its own quick task after go-live; no plan lists a `lib/geometry/` file |
| The phase must NOT add a package | SRV-01 | resolved | `package.json` diff empty |
| Agents must NOT run the production migration, name the founder's connection file or push | SRV-01 | resolved | CLAUDE.md Database section; checklist is the founder's |
