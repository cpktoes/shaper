import { Suspense } from "react";
import { SignInBanner } from "@/components/auth/sign-in-banner";
import { BoardLockScope } from "@/components/design/board-lock-scope";
import { CardFailedStrip } from "@/components/design/card-failed-strip";
import { EarlyUserStrip } from "@/components/design/early-user-strip";
import { PhoneUndoBar } from "@/components/design/phone-undo-bar";
import { RackFullStrip } from "@/components/design/rack-full-strip";
import { ToolbarTip } from "@/components/design/toolbar-tip";
import { ChoosePlanWindow } from "@/components/launch/choose-plan-window";
import { LaunchStrip } from "@/components/launch/launch-strip";
import { TermsNoticeStrip } from "@/components/launch/terms-notice-strip";
import { RailLegendProvider } from "@/components/rails/rail-legend-provider";
import { resolveCardFailedNotice } from "@/lib/billing/card-failed-server";
import { resolveEarlyStripNotice } from "@/lib/early-user-server";
import { resolveLaunchNotice, resolveNewPrivacyDay, resolveNewTermsDay, resolveTermsNotice } from "@/lib/launch-day-server";
import { resolvePlanChoiceAsk } from "@/lib/plan-choice-server";

/**
 * Nested layout for every /design/* screen. Shared chrome now lives one level up, in the root
 * layout, so this file's jobs are the height-passthrough wrapper div below — it carries the
 * full-height flex sizing set up by the root layout's body down to the outline/rails/fins/volume
 * editors' own flex-1 panels; dropping this div collapses those panels to content height —
 * mounting `SignInBanner` (D-02) above `props.children` so the one-time sign-in offer appears on
 * every design screen and nowhere else, mounting `LaunchStrip` (Phase 31, D-12) right after it, the note that says when
 * paid plans start (for a signed-in shaper, and only while plans are not on, when none of the three strips after it can
 * show), mounting `TermsNoticeStrip` (Phase 32, D-10) straight after that, the notice of the new terms, which stands beside
 * any of the others for everyone signed in until those terms apply, mounting `RackFullStrip` (Phase 28, D-01) in the same place right
 * after those (that one is for a signed-in shaper whose rack is full, the banner for a visitor, so the two are never
 * drawn together), mounting `CardFailedStrip` (Phase 29, D-06) right after that, for a shaper whose card failed (rarely
 * the full-rack strip stands above it: a full rack and a failed card are both true, and each says its own thing),
 * mounting `EarlyUserStrip` (Phase 30, plan 30-07) in that same place, for an early user in the last week of their free
 * month (of those two at most one is ever drawn, and a failed card comes first),
 * mounting `ToolbarTip` below them for the same
 * reason — once, so it appears on every design screen and nowhere else — sitting BELOW the
 * sign-in banner so the standing strip the app already ships keeps the position it has held for
 * two phases while the newer, one-time, device-specific note sits closest to the drawing it is
 * about to make room for (the two are deliberately independent: suppressing the tip while the
 * sign-in offer is up would mean a shaper who never dismisses that offer never sees the tip at
 * all), mounting `PhoneUndoBar` (quick task 260913-k5k; since quick 260930-lo8 it paints at every
 * width once there is something to undo, not only below the phone breakpoint) as the last child —
 * it is fixed-positioned and therefore sits OUTSIDE the flex sizing chain the rest of this comment
 * is about, so its place in this JSX tree is about mount-once-per-route bookkeeping, not layout
 * order (the old bottom tab bar that used to follow it was removed in quick 261003-q2f) — and wrapping everything in
 * `RailLegendProvider` (quick task 260910-0b1, D-01/D-02) so the RAILS tab's nine legend ticks and
 * the Summary's own mirrored ticks read and write one shared, session-only set — this is the
 * narrowest mount that covers both screens, and it is what lets that shared set survive a
 * client-side walk from RAILS to SUMMARY. The provider paints no DOM of its own — it renders only
 * its context element — so it cannot disturb the flex sizing chain the rest of this comment is
 * about. `BoardLockScope` (quick 261008-lsy, Plan 02) wraps all of it so every control on a design
 * screen can grey itself while the open board is locked; it too paints no DOM of its own, and it
 * sits below the root layout's top bar, gear menu and ☰ sheet, which therefore stay usable. The banner, the strips and the tip are all `flex-none`; each editor already declares
 * `flex-1`/`min-h-0` on its own root, so adding any bar here does not disturb that sizing chain —
 * and `PhoneUndoBar` is fixed to the window at every width, so it never changes the layout.
 *
 * `ChooseAPlan` (Phase 32, plan 32-06) is the choose-a-plan window, asked once of everyone signed in from launch day. It
 * stands over the page and not in it, so it takes no room here, and in a Suspense boundary of its own, so the drawing
 * never waits to know whether to ask.
 *
 * `async` because it waits for answers from the server: what may be said about launch day, the day the new terms
 * apply and the day the new privacy policy does (`resolveLaunchNotice`, `resolveNewTermsDay`, `resolveNewPrivacyDay`,
 * `resolveTermsNotice`: a setting, and one line each of the terms page and the privacy page); whether an early user's free month is in its last week
 * (`resolveEarlyStripNotice`), which the root layout has already worked out, and whether this shaper's card failed
 * (`resolveCardFailedNotice`): remembered for the request, never asked of Stripe, and at most one read of the account's own record, made only for a
 * signed-in shaper on a paid plan once charging is on. Everyone else is answered from what the root layout has already
 * read. Next keeps this layout as a shaper walks from page to page, so the answer is asked for again on a fresh load and
 * whenever the page is read again, which is what coming back from Stripe's page does (`components/billing/plan-return.tsx`).
 */
export default async function DesignLayout(props: LayoutProps<"/design">) {
  const [cardFailed, early, launch, newTermsDay, newPrivacyDay, termsNotice] = await Promise.all([
    resolveCardFailedNotice(),
    resolveEarlyStripNotice(),
    resolveLaunchNotice(),
    resolveNewTermsDay(),
    resolveNewPrivacyDay(),
    resolveTermsNotice(),
  ]);
  return (
    <RailLegendProvider>
      <BoardLockScope>
        <div className="flex min-h-0 flex-1 flex-col">
          <SignInBanner />
          <LaunchStrip notice={launch} newTermsDay={newTermsDay} newPrivacyDay={newPrivacyDay} place="design" />
          <TermsNoticeStrip notice={termsNotice} />
          <RackFullStrip />
          <CardFailedStrip notice={cardFailed} />
          <EarlyUserStrip notice={cardFailed === null ? early : null} />
          <ToolbarTip />
          {props.children}
          <PhoneUndoBar />
          <Suspense fallback={null}>
            <ChooseAPlan />
          </Suspense>
        </div>
      </BoardLockScope>
    </RailLegendProvider>
  );
}

/** Asks the server whether this shaper has a plan to choose, and draws nothing at all when they don't. */
async function ChooseAPlan() {
  return <ChoosePlanWindow ask={await resolvePlanChoiceAsk()} />;
}
