import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SetupScreen } from "@/components/setup/setup-screen";
import { rackModelsFromRows } from "@/lib/models/rack-models";
import {
  rackStandInRouteEnabled,
  standInBoardCount,
  standInRackRows,
  standInRowsWithLocks,
  standInRowsWithNames,
  standInRowsWithPublic,
  standInRowsWithStartedFrom,
  standInRowsWithUnhidden,
} from "@/lib/models/rack-stand-in";
import {
  standInBoardCountsForRequest,
  standInLocksForRequest,
  standInNamesForRequest,
  standInPublicForRequest,
  standInRackFounderForRequest,
  standInRackOrderForRequest,
  standInUnhiddenForRequest,
} from "@/lib/rack-stand-in-server";

export const metadata: Metadata = {
  title: "Shaper Assistant — Practice Rack",
  robots: { index: false, follow: false },
};

/**
 * A test-only address (Phase 15, the Board Rack, RESEARCH Pattern 8): the real home screen holding
 * stand-in saved boards built from the app's own presets, so the browser suite — which runs signed
 * out with no database — can see a rack of one, fifteen or thirty boards (`?boards=N`, clamped to
 * 1-100). The stand-in boards pass through `rackModelsFromRows`, the same check a real saved board
 * passes on `/`. `?startedFrom=` renames the original of the copy fixture (board 16, a copy of Fish), so the suite can
 * test a copy's own Started from line with a short and a long name (quick 261214-kh4). `?heavy=1` puts a maker's blank on
 * every board, for `scripts/measure-rack.ts` (Phase 28, D-19); without it the boards are what they have always been.
 *
 * The flag this reads is set only in `playwright.config.ts`'s `webServer.env`, which
 * `playwright.prod.config.ts` strips — so this route is provably dead in a real build
 * (`e2e/prod/test-rack.spec.ts` proves it's an ordinary not-found page there).
 *
 * `nodeEnv: process.env.NODE_ENV` must be this literal property access, not read through a
 * variable — that literal form is what Next inlines as the string `"production"` at build time,
 * which is the whole reason this route can be proven dead in production rather than merely
 * believed dead.
 */
export default async function TestRackPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const enabled = rackStandInRouteEnabled({
    nodeEnv: process.env.NODE_ENV,
    flag: process.env.SHAPER_RACK_STAND_IN,
  });

  if (!enabled) {
    notFound();
  }

  const { boards, startedFrom, heavy } = await searchParams;
  // The order this browser's practice-rack session last saved (lib/rack-stand-in-server.ts), read
  // the way app/page.tsx reads a shaper's own: null until a board is moved.
  const rackOrder = await standInRackOrderForRequest();
  // The boards this session has locked from the rack's ⋯ menu (quick 261008-lsy), kept the same way.
  const locks = await standInLocksForRequest();
  // The boards this session has renamed from the tab band (quick 261008-raw), kept the same way.
  const names = await standInNamesForRequest();
  // The boards this session has made public or private from the ⋯ menu (Phase 21, 21-04), kept the same way.
  const shop = await standInPublicForRequest();
  // The boards the founder has unhid from the ⋯ menu (quick 261213-363), kept the same way; and whether this visitor plays
  // the founder at all — the Shop stand-in's founder cookie, read through its own guarded reader.
  const unhidden = await standInUnhiddenForRequest();
  const canUnhide = await standInRackFounderForRequest();
  // The heading counts against a plan only for a walk that plays a count (Phase 28): without the practice counts it is
  // null, as after a failed read, so no other walk of this rack gains a word.
  const savedElsewhere = (await standInBoardCountsForRequest()) === null ? null : 0;
  return (
    <SetupScreen
      models={rackModelsFromRows(
        standInRowsWithUnhidden(
          standInRowsWithPublic(
            standInRowsWithLocks(
              standInRowsWithNames(
                standInRowsWithStartedFrom(
                  standInRackRows(standInBoardCount(boards), { heavy: heavy === "1" }),
                  startedFrom,
                ),
                names,
              ),
              locks,
            ),
            shop,
          ),
          unhidden,
        ),
      )}
      rackOrder={rackOrder}
      savedElsewhere={savedElsewhere}
      canUnhide={canUnhide}
    />
  );
}
