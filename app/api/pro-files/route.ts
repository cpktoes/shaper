import { resolveBrandHandoff } from "@/lib/brand-server";
import { db } from "@/lib/db/client";
import { resolveEntitlements } from "@/lib/entitlements-server";
import { resolveCarryOverTipStyle } from "@/lib/fit-defaults-server";
import { brdProFile } from "@/lib/pro-files/brd-file";
import { dxfFile, stepFile, stepStamp } from "@/lib/pro-files/cad-files";
import { proFileCapStore } from "@/lib/pro-files/cap-store";
import { longSheetFile } from "@/lib/pro-files/long-sheet";
import { serveProFile } from "@/lib/pro-files/serve";
import { proFileVisitorCap } from "@/lib/pro-files/visitor-cap";

/**
 * https://www.shaperassistant.com/api/pro-files — where the page asks the server to make a Pro file (Phase 26, SRV-01):
 * the STEP file, the 3D .dxf, the One Long Sheet and the .brd export. The server makes the file and hands it only to a
 * shaper whose tier includes it, so none of the four can be taken from a free page with developer tools.
 *
 * Each kind has one builder under `lib/pro-files/`, named in the `builders` list below: the One Long Sheet, the STEP
 * file, the 3D .dxf and the .brd. A STEP's header carries the time of the request that asked for it. The .brd's
 * feature is the one the tier table gives every caller until charging starts, a signed-out visitor included (D-07),
 * whose files are counted per connection (D-16).
 *
 * This file only hands over the real things. Every decision, and its order, is in `lib/pro-files/serve.ts`, where it is
 * tested: who may ask, how much they may send, the tier, the 25-an-hour cap, the check on the board, the logo read on
 * the server, and the streamed answer.
 *
 * - The tier comes from `resolveEntitlements` in `lib/entitlements-server.ts`, the server's one reader over the
 *   account's own record, and from nowhere else. Nothing the request carries is read as a tier.
 * - No sign-in gate of Clerk's (D-01: no route is closed by a redirect). The route answers 401 and 403 itself, so a
 *   shaper's page gets a code it can turn into a plain line. `lib/auth/open-access.test.ts` fails if this file ever
 *   grows a route guard, a redirect or another HTTP method.
 * - POST only: a file is made on a tap, never by opening an address.
 *
 * `runtime` is the Node.js server, which the PDF library and the database driver need. `maxDuration` is 120 seconds:
 * the time counts until the last byte has left, so it covers making the largest file (about a second and a half) and a
 * slow phone's download of its 26 MB.
 */
export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request): Promise<Response> {
  return serveProFile(request, {
    resolveEntitlements,
    resolveBrand: resolveBrandHandoff,
    carryOverTipStyle: resolveCarryOverTipStyle,
    capStore: proFileCapStore(db),
    visitorCap: proFileVisitorCap,
    builders: {
      "long-sheet": ({ fields, system, brandLogo }) => longSheetFile(fields, system, brandLogo),
      step: ({ fields, nowMs }) => stepFile(fields, stepStamp(nowMs)),
      dxf: ({ fields }) => dxfFile(fields),
      brd: ({ fields }) => brdProFile(fields),
    },
    nowMs: () => Date.now(),
    log: (level, line) => console[level](line),
  });
}
