"use client";

/**
 * D-02's nav-level sign-in nudge: a quiet "Sign in" text button, or, once signed in, Clerk's
 * own avatar — never a gate. Nothing in the design tool needs an account, so every state this
 * control can be in (loading, signed out, signed in, or Clerk failing to load at all) falls
 * back to something a shaper can ignore and keep shaping through.
 *
 * D-06 (Phase 10): the signed-out "Sign in" button is sized with "enlarge the row, not the
 * glyph" — the same idiom `components/setup/rack-card-menu.tsx`'s `ROW_CLASS` and
 * `components/design/phone-menu.tsx`'s fixed-square trigger already use for a hand-rolled
 * interactive control. The word keeps its 14px `text-sm` size; only the tappable row around it
 * grows to 44px under a touch pointer (`coarse:`), on both the phone menu's slot and the
 * desktop nav — the rule is pointer-gated, not route- or width-gated.
 */

import { useState } from "react";
import { UserButton, useUser } from "@clerk/nextjs";
import { CreditCard, FolderOpen } from "lucide-react";
import { YOUR_DATA_COPY } from "@/components/account/your-data-copy";
import { YourDataPage } from "@/components/account/your-data-page";
import { YourPlanPage } from "@/components/account/your-plan-page";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { useEntitlements } from "@/components/entitlements-provider";
import { BILLING_COPY } from "@/lib/billing/billing-copy";

/**
 * `onSignIn` (quick fix, 2026-10-18): when given, the signed-out "Sign in" button calls it and this control
 * renders no dialog of its own — the caller opens the sign-in dialog OUTSIDE its own tree. The phone ☰ menu
 * needs this: a dialog rendered inside the menu sits inside the menu in React's tree, so every key typed in
 * Clerk's email box bubbled up to the menu's own keyboard handling (its type-to-find), which swallowed it —
 * a phone could open the sign-in box from ☰ but not type in it. The computer's top bar is not in a menu
 * and passes nothing.
 */
export function NavAuthControl({ onSignIn }: { onSignIn?: () => void } = {}) {
  const { isLoaded, isSignedIn } = useUser();
  const [dialogOpen, setDialogOpen] = useState(false);
  // True only once charging has started. With the go-live switch off or at interim there is no plan to show.
  const { live } = useEntitlements();

  // While Clerk resolves auth state (and, per UI-SPEC nav-auth-control/error, if it never
  // resolves at all — e.g. its script is blocked) this renders a fixed-size empty placeholder
  // matching the two settled states below, so a signed-in shaper never sees a "Sign in" flash.
  // `isLoaded` eventually settles false→true even when Clerk's network calls fail, landing on
  // the safe signed-out branch rather than hanging on this placeholder forever.
  //
  // D-06 (Phase 10): `coarse:size-11` sits beside the resting `size-7`, so this placeholder
  // claims the exact same footprint the "Sign in" row and Clerk's grown avatar claim under a
  // touch pointer — all three states of this control are 44px tall on touch, so nothing shifts
  // the instant Clerk settles.
  if (!isLoaded) {
    return <span aria-hidden className="block size-7 coarse:size-11" />;
  }

  if (isSignedIn) {
    // D-05 (Phase 10): Clerk's own `.cl-userButtonTrigger` measured 28x28 with zero padding in
    // the founder's signed-in session on 2026-09-10 — under 44px, so the hit area has to grow.
    // The lever is Clerk's `appearance.elements` prop, targeting the real button Clerk renders,
    // never a wrapping element around it (a wrapper only adds inert padding beside a still-28px
    // target — a box that looks 44px around a 28px button is a lie told to a finger). The
    // arithmetic: 28px trigger + 8px padding a side = 44px, applied only under a touch pointer.
    //
    // The plain class shipped first, as planned. The founder's own real-phone sweep
    // (10-SWEEP.md, 2026-09-11) came back "unsure, looks the same to me" — which this project's
    // own rule treats as a failure, not a shrug, because a tap target can't be judged by eye.
    // D-05 anticipated exactly this outcome and pre-authorised the answer in advance: Clerk
    // injects its own stylesheet at runtime, so a plain utility class handed to its appearance
    // prop can lose that cascade. The fix is the pre-authorised fallback — the same class, still
    // gated on a touch pointer, now carrying Tailwind's trailing `!` important marker
    // (`coarse:p-2!`) so it outranks whatever rule Clerk's own stylesheet declares — never a
    // wrapper, which stays forbidden for the reason above. The one thing this still cannot
    // settle is whether Clerk's own injected rule is itself flagged important, in which case
    // this loses too and no test in this repository could tell — so the real phone is asked
    // again, this time for a behaviour (tapping just outside the visible circle) rather than an
    // opinion about size. Playwright cannot render this signed-in on this suite's fake Clerk
    // keys (see nav-auth-control.test.ts's own header); the compiled-CSS case in that file
    // proves the class itself outranks an ordinary rule, which is the half a machine can settle.
    //
    // Quick 261006-g4u (2026-10-06, D-01): the account panel gains one page of the app's own, Your
    // data (Export my designs and Delete my account, the two things the Privacy Policy promises),
    // and the avatar menu gains a Your data row that opens the panel straight to it, between
    // Clerk's own Manage account and Sign out. Clerk only finds these when they are DIRECT
    // children of the avatar button — inside a fragment or a wrapper component they would vanish
    // silently. The `return <UserButton` opening below keeps its one line and its exact padding class.
    //
    // Phase 29 (plan 29-05, D-03): once charging has started the panel gains a second page of the app's own,
    // Your plan (the plan, its price, the day it renews or ends, and the buttons to Stripe's own page), and the
    // menu a Your plan row that opens the panel straight to it. Both come before Your data's. Each is written
    // straight into the children behind `live &&`, never in a fragment or a component of its own, so it is
    // either a direct child or nothing at all: with the go-live switch off or at interim the children are exactly
    // what they were.
    return <UserButton appearance={{ elements: { userButtonTrigger: "coarse:p-2!" } }}>
      <UserButton.MenuItems>
        <UserButton.Action label="manageAccount" />
        {live && <UserButton.Action label={BILLING_COPY.yourPlan.label} labelIcon={<CreditCard className="size-4" />} open="your-plan" />}
        <UserButton.Action label={YOUR_DATA_COPY.pageLabel} labelIcon={<FolderOpen className="size-4" />} open="your-data" />
        <UserButton.Action label="signOut" />
      </UserButton.MenuItems>
      {live && <UserButton.UserProfilePage label={BILLING_COPY.yourPlan.label} url="your-plan" labelIcon={<CreditCard className="size-4" />}>
        <YourPlanPage />
      </UserButton.UserProfilePage>}
      <UserButton.UserProfilePage label={YOUR_DATA_COPY.pageLabel} url="your-data" labelIcon={<FolderOpen className="size-4" />}>
        <YourDataPage />
      </UserButton.UserProfilePage>
    </UserButton>;
  }

  return (
    <>
      {/* D-06 / "enlarge the row, not the glyph": the same idiom rack-card-menu.tsx's ROW_CLASS
          and phone-menu.tsx's fixed-square trigger already use for a hand-rolled interactive
          control. The word "Sign in" keeps its 14px text-sm size everywhere; only the tappable
          row around it grows to 44px, and only under a touch pointer. */}
      <button
        type="button"
        onClick={() => (onSignIn ? onSignIn() : setDialogOpen(true))}
        className="text-sm text-surf-ink-muted transition-colors outline-none coarse:flex coarse:min-h-11 coarse:items-center hover:text-surf-ink focus-visible:text-surf-accent-ink"
      >
        Sign in
      </button>
      {!onSignIn && <SignInDialog open={dialogOpen} onOpenChange={setDialogOpen} />}
    </>
  );
}
