import { auth } from "@clerk/nextjs/server";
import { boardCounts } from "@/lib/db/board-writes";
import { db } from "@/lib/db/client";
import { standInBoardCountsForRequest, standInPrivateCountForRequest } from "@/lib/rack-stand-in-server";

/**
 * https://www.shaperassistant.com/api/private-boards: how many boards the signed-in shaper has, for the page's words
 * (Phase 27, D-31; Phase 28). The answer is `{ "used": 2, "saved": 7 }`: `saved` is every board they own and `used` is
 * every one of those that is not public. Both are null for anyone else and whenever they can't be counted, and a line
 * that would have quoted one then says only what the plan has.
 *
 * The numbers are counted by `boardCounts`, the one counting rule the server's own writes use
 * (`lib/db/board-writes.ts`), so what a page is told and what a save is held to can never be two different counts. A
 * board the founder hid from the Shop is still a saved board, and a private board he hid is still a private one. These
 * numbers are for words only: nothing a page sends back ever decides whether a board may be saved or made private.
 *
 * Why it is an address and not a Server Action beside `saveModel`: Next.js sends a page's Server Actions one at a time
 * (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md`, "Sequential dispatch on the client"), so a slow count
 * asked for as the box opens would hold back the Save pressed in it. A plain read runs beside the save and never delays it.
 *
 * Who is asking is the session's own id and nothing else: the function takes nothing from the request, so there is no way
 * to ask about another shaper. Whether the plan has a count worth showing is the page's question; a shaper who asks
 * without one is told only their own numbers. Signed out, the database is never asked, and in the browser suite the
 * practice rack answers instead (never in a production build): its own private figure and no saved number, or both
 * practice counts when a test has set them. A failure is logged without the id and without the database's own message,
 * which can carry it.
 */
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  let answer: { used: number | null; saved: number | null } = { used: null, saved: null };
  try {
    const { userId } = await auth();
    if (userId) {
      const counts = await boardCounts(db, userId);
      answer = { used: counts.private, saved: counts.saved };
    } else {
      answer = {
        used: await standInPrivateCountForRequest(),
        saved: (await standInBoardCountsForRequest())?.saved ?? null,
      };
    }
  } catch {
    console.error("Shaper: a shaper's boards could not be counted");
  }
  return Response.json(answer, { headers: { "Cache-Control": "private, no-store" } });
}
