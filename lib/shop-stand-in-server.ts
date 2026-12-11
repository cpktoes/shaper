/**
 * The Community Board Shop's stand-in, on the server (Phase 21, D-21): whether this request takes the stand-in path,
 * and which choice its cookie asks for. The rules are `lib/shop/shop-stand-in.ts`'s; this file only reads the request.
 *
 * It passes the literal `process.env.NODE_ENV` and `process.env.SHAPER_SHOP_STAND_IN` property accesses, never through
 * a variable, because that literal form is what Next inlines at build time — so a production build reads
 * `"production"` and the stand-in is dead there (T-21-03). Nothing under `components/` imports this file; its only
 * importer is `lib/shop-server.ts` (21-03 adds the Shop's actions).
 */

import { cookies } from "next/headers";
import { SHOP_STAND_IN_COOKIE, shopStandInChoice, shopStandInEnabled, type ShopStandInChoice } from "./shop/shop-stand-in";

/** Null when the stand-in is off; else the cookie's choice (null for no cookie — twenty boards, signed out). */
export async function shopStandInForRequest(): Promise<{ choice: ShopStandInChoice | null } | null> {
  if (!shopStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_SHOP_STAND_IN })) return null;
  return { choice: shopStandInChoice((await cookies()).get(SHOP_STAND_IN_COOKIE)?.value) };
}
