import { resolveBrandHandoff } from "@/lib/brand-server";
import { db } from "@/lib/db/client";
import { resolveEntitlements } from "@/lib/entitlements-server";
import { resolveCarryOverTipStyle } from "@/lib/fit-defaults-server";
import { proFileBuildersInWorker } from "@/lib/pro-files/build-in-worker";
import { proFileCapStore } from "@/lib/pro-files/cap-store";
import { proFileFailedBuilds } from "@/lib/pro-files/failed-builds";
import { serveProFile } from "@/lib/pro-files/serve";
import { proFileVisitorCap } from "@/lib/pro-files/visitor-cap";

/**
 * https://www.shaperassistant.com/api/pro-files — where the page asks the server to make a Pro file (Phase 26, SRV-01):
 * the STEP file, the 3D .dxf, the One Long Sheet and the .brd export. The server makes the file and hands it only to a
 * shaper whose tier includes it, so none of the four can be taken from a free page with developer tools.
 *
 * Each kind has one builder under `lib/pro-files/`, listed in `lib/pro-files/builders.ts`: the One Long Sheet, the STEP
 * file, the 3D .dxf and the .brd. A STEP's header carries the time of the request that asked for it. The .brd's
 * feature is the one the tier table gives every caller until charging starts, a signed-out visitor included (D-07),
 * whose files are counted per connection (D-16).
 *
 * Every file is made in a worker of its own (`lib/pro-files/build-in-worker.ts`), away from the server's main program,
 * and stopped if it has not finished in 15 seconds (`PRO_FILE_BUILD_LIMIT_MS`): the answer is then "could not be made"
 * and nothing is counted. So a board that makes a writer run on and on can never hold up another shaper's request.
 *
 * This file only hands over the real things. Every decision, and its order, is in `lib/pro-files/serve.ts`, where it is
 * tested: who may ask, how much they may send, the tier, the 25-an-hour cap, the limit on builds that keep failing, the
 * check on the board, the logo read on the server, and the streamed answer.
 *
 * - The tier comes from `resolveEntitlements` in `lib/entitlements-server.ts`, the server's one reader over the
 *   account's own record, and from nowhere else. Nothing the request carries is read as a tier.
 * - No sign-in gate of Clerk's (D-01: no route is closed by a redirect). The route answers 401 and 403 itself, so a
 *   shaper's page gets a code it can turn into a plain line. `lib/auth/open-access.test.ts` fails if this file ever
 *   grows a route guard, a redirect or another HTTP method.
 * - POST only: a file is made on a tap, never by opening an address.
 *
 * `runtime` is the Node.js server, which the PDF library, the database driver and the worker need. `maxDuration` is
 * 120 seconds: the time counts until the last byte has left, so it covers making the largest file (about a second and a
 * half, and never more than the 15-second limit) and a slow phone's download of its 26 MB. It is not lowered for the
 * build limit: the download is what needs the time, and 26 MB in the 105 seconds left is already a connection of 2
 * megabits a second.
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
    failedBuilds: proFileFailedBuilds,
    builders: proFileBuildersInWorker,
    nowMs: () => Date.now(),
    log: (level, line) => console[level](line),
  });
}
