import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";
import { CardFailedStrip } from "@/components/design/card-failed-strip";
import { EarlyUserStrip } from "@/components/design/early-user-strip";
import { ChoosePlanWindow } from "@/components/launch/choose-plan-window";
import { LaunchStrip } from "@/components/launch/launch-strip";
import { TermsNoticeStrip } from "@/components/launch/terms-notice-strip";
import { rackSavedElsewhere } from "@/components/setup/rack-config";
import { SetupScreen } from "@/components/setup/setup-screen";
import { ShopShelf } from "@/components/shop/shop-shelf";
import { resolveCardFailedNotice } from "@/lib/billing/card-failed-server";
import { listModels, readRackOrder } from "@/lib/db/queries";
import { resolveEarlyStripNotice } from "@/lib/early-user-server";
import { isFounderClaims } from "@/lib/founder";
import { resolveCarryOverTipStyle } from "@/lib/fit-defaults-server";
import { resolveLaunchNotice, resolveNewPrivacyDay, resolveNewTermsDay, resolveTermsNotice } from "@/lib/launch-day-server";
import { rackModelsFromRows, rackNeedsTipStyle, type RackModel } from "@/lib/models/rack-models";
import { resolvePlanChoiceAsk } from "@/lib/plan-choice-server";

export const metadata: Metadata = {
  title: "Shaper Assistant — Start a New Board",
  description: "Pick a board type and start shaping.",
};

/**
 * Server Component: reads the signed-in shaper's saved boards (MODL-03) and hands them to
 * `SetupScreen` as plain, already-validated props. Three failure/latency paths all degrade to
 * "no saved boards" rather than a broken or spinner-bearing page — a board-list failure, one
 * corrupt row, or a slow query must never stop a shaper starting a new board (UI-SPEC board-rack
 * "error"/"loading").
 *
 * A signed-out visitor skips the query entirely and renders the plain preset screen immediately.
 * A signed-in shaper's board list is fetched inside `BoardRackData`, a nested async Server
 * Component wrapped in `<Suspense>` — per this Next.js version's own streaming-data guidance
 * (node_modules/next/dist/docs/01-app/01-getting-started/06-fetching-data.md "With <Suspense>"):
 * an uncached database read blocks the whole route unless it's isolated behind its own boundary.
 * The fallback renders `SetupScreen` with an empty model list — the exact same plain-preset-grid
 * view the empty and signed-out cases already produce (UI-SPEC: "the Suspense fallback is the
 * plain page shell with no rack section... never a spinner") — so a slow query is visually
 * indistinguishable from "no boards yet" for the moment it takes to resolve.
 */
export default async function Home() {
  const { userId, sessionClaims } = await auth();

  // Phase 21 (D-16, D-18): the Community Board Shop's shelf, for everyone — signed in or not. It reads in its own
  // Suspense boundary with no fallback, so the page above it never waits on it and nothing moves while it loads; the
  // same node goes to the rack's fallback and to the rack itself, so the shelf never waits on the saved boards either
  // (its read is cached per request, so the two never read twice).
  const shop = (
    <Suspense fallback={null}>
      <ShopShelf />
    </Suspense>
  );

  // Phase 29 (D-06): the strip for a shaper whose card failed, above the rack and outside its scroller, as it stands above
  // the drawing on the design pages. In its own Suspense boundary with no fallback, so the rack never waits on it.
  const cardFailed = (
    <Suspense fallback={null}>
      <CardFailedAboveTheRack />
    </Suspense>
  );

  // Phase 31 (D-12): the note that says when paid plans start, in the same place, for a shaper and for a visitor. It shows
  // only while plans are not on, and the strips above need them on, so they are never drawn together. In a boundary of its
  // own, so nothing waits on it. The notice of the new terms (Phase 32, D-10) comes with it, straight after it, and stands
  // beside any of the others until those terms apply.
  const launchNote = (
    <Suspense fallback={null}>
      <LaunchNoteAboveTheRack />
    </Suspense>
  );

  // Phase 32 (plan 32-06, D-11): the choose-a-plan window, asked once of everyone signed in from launch day. It stands over
  // the page and not in it, and nothing waits to know whether to ask.
  const choosePlan = (
    <Suspense fallback={null}>
      <ChooseAPlan />
    </Suspense>
  );

  // No bottom bar here since quick 261003-q2f removed the old bottom tab bar: on a phone the six
  // screens are reached from the top bar's menu, so the page is just the setup screen.
  if (!userId) {
    return (
      <>
        {launchNote}
        {cardFailed}
        <SetupScreen models={[]} shop={shop} />
        {choosePlan}
      </>
    );
  }
  return (
    <>
      {launchNote}
      {cardFailed}
      <Suspense fallback={<SetupScreen models={[]} shop={shop} />}>
        <BoardRackData userId={userId} shop={shop} canUnhide={isFounderClaims(sessionClaims)} />
      </Suspense>
      {choosePlan}
    </>
  );
}

/**
 * Asks the server whether this shaper's card failed, and whether an early user's free month is in its last week (Phase 30),
 * and draws nothing at all for everyone else. At most one of the two is ever drawn, and a failed card comes first.
 */
async function CardFailedAboveTheRack() {
  const [cardFailed, early] = await Promise.all([resolveCardFailedNotice(), resolveEarlyStripNotice()]);
  return (
    <>
      <CardFailedStrip notice={cardFailed} />
      <EarlyUserStrip notice={cardFailed === null ? early : null} />
    </>
  );
}

/** Asks the server what may be said about launch day, the new terms and the new privacy policy, and draws the note and the notice. */
async function LaunchNoteAboveTheRack() {
  const [notice, newTermsDay, newPrivacyDay, termsNotice] = await Promise.all([
    resolveLaunchNotice(),
    resolveNewTermsDay(),
    resolveNewPrivacyDay(),
    resolveTermsNotice(),
  ]);
  return (
    <>
      <LaunchStrip notice={notice} newTermsDay={newTermsDay} newPrivacyDay={newPrivacyDay} place="home" />
      <TermsNoticeStrip notice={termsNotice} />
    </>
  );
}

/** Asks the server whether this shaper has a plan to choose, and draws nothing at all when they don't. */
async function ChooseAPlan() {
  return <ChoosePlanWindow ask={await resolvePlanChoiceAsk()} />;
}

/**
 * `canUnhide` is the founder's mark (quick 261213-363), read from the session's claims here on the server and handed down
 * as one boolean: a board he hid offers Unhide in its ⋯ menu. `unhideModel` checks the claim again on every call.
 */
async function BoardRackData({ userId, shop, canUnhide }: { userId: string; shop: ReactNode; canUnhide: boolean }) {
  let models: RackModel[] = [];

  // Phase 15 D-03: the shaper's own rack order, kept on their account so the rack stands the same
  // way on every device they sign in on. Read beside the board list rather than after it, with its
  // failure handled at once so it can never go unhandled while the list loads: a failed read (for
  // instance before production carries the `rack_order` column) shows today's automatic order —
  // newest first — never a broken page.
  const orderRead: Promise<string[] | null> = readRackOrder(userId).catch((error) => {
    console.error("Shaper: failed to read the rack order", error);
    return null;
  });

  let rows: Awaited<ReturnType<typeof listModels>> = [];
  let listed = true;
  try {
    rows = await listModels(userId);
  } catch (error) {
    // A failed board-list read must never stop a shaper starting a new board — degrade to the
    // same view a signed-out visitor gets, but log the failure server-side so it's discoverable
    // rather than invisible.
    console.error("Shaper: failed to list saved boards", error);
    rows = [];
    listed = false;
  }

  // One corrupt snapshot — one that doesn't parse, or whose card numbers can't be worked out —
  // omits a single card instead of breaking the page. Logged so a missing board is discoverable
  // by whoever can read the server log, even though the shaper themself has no way to see this
  // line (this plan's prohibition).
  //
  // A board saved under Phase 11 opens with the shaper's own Tip Style (Phase 12 D-14), looked up
  // once for the whole rack and only when some row actually holds a Phase 11 blank — decided by
  // the blank's shape, never the envelope's version number. The lookup fails soft to the cookie's
  // Tip Style or Pin deck (for instance before production carries the `tip_style` column), so it
  // can never take the rack down.
  const tipStyle = rackNeedsTipStyle(rows) ? await resolveCarryOverTipStyle() : undefined;
  models = rackModelsFromRows(rows, undefined, { tipStyle });
  const rackOrder = await orderRead;

  // The rack's heading counts against the plan (Phase 28, D-05). A board left off above still counts, and after a failed
  // read this is null, so the heading never says a shaper has none.
  const savedElsewhere = rackSavedElsewhere(listed, rows.length, models.length);

  return (
    <SetupScreen models={models} rackOrder={rackOrder} savedElsewhere={savedElsewhere} shop={shop} canUnhide={canUnhide} />
  );
}
