import { auth } from "@clerk/nextjs/server";
import { countPrivateBoards } from "@/lib/db/queries";
import { standInPrivateCountForRequest } from "@/lib/rack-stand-in-server";

/**
 * https://www.shaperassistant.com/api/private-boards: how many private boards the signed-in shaper has, for the save box's
 * one line (Phase 27, D-31). The answer is `{ "used": 2 }`, or `{ "used": null }` for anyone else and whenever it can't
 * be counted, and the line then says only how many the plan has.
 *
 * Why it is an address and not a Server Action beside `saveModel`: Next.js sends a page's Server Actions one at a time
 * (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md`, "Sequential dispatch on the client"), so a slow count
 * asked for as the box opens would hold back the Save pressed in it. A plain read runs beside the save and never delays it.
 *
 * Who is asking is the session's own id and nothing else: the function takes nothing from the request, so there is no way
 * to ask about another shaper. Whether the plan has a count worth showing is the save box's question; a shaper who asks
 * without one is told only their own number. Signed out, the database is never asked, and in the browser suite the
 * practice rack answers instead (never in a production build). A failure is logged without the id and without the
 * database's own message, which can carry it.
 */
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  let used: number | null = null;
  try {
    const { userId } = await auth();
    used = userId ? await countPrivateBoards(userId) : await standInPrivateCountForRequest();
  } catch {
    console.error("Shaper: a shaper's private boards could not be counted");
  }
  return Response.json({ used }, { headers: { "Cache-Control": "private, no-store" } });
}
