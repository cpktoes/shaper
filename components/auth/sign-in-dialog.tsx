"use client";

/**
 * D-03's sign-up/sign-in surface: a dialog over the design screen, not a dedicated route.
 * Wraps Clerk's own `<SignIn>` in the app's shadcn `Dialog` rather than Clerk's
 * `mode="modal"` chrome — CONTEXT.md leaves dialog styling to our discretion, and the app
 * already has one dialog language (see replace-board-dialog.tsx).
 *
 * `routing="hash"` tells Clerk's component it is not mounted on a dedicated catch-all route
 * (e.g. `/sign-in/[[...sign-in]]`) — every sub-step (password reset, email verification)
 * renders in place inside this same popup via a URL hash fragment instead of pushing a real
 * path that doesn't exist.
 *
 * `withSignUp` makes this one component the whole account surface: its own footer link swaps
 * the card to sign-up IN PLACE. This replaced an earlier design that rendered separate
 * `<SignIn>`/`<SignUp>` components behind an app-owned toggle — that version left Clerk's
 * internal footer link pointing at the hosted Account Portal (`accounts.<domain>`), which can
 * never exist for a *.vercel.app domain (no DNS control), so on production the link died with
 * "site can't be reached" and the dialog carried two competing sign-up affordances. Do not
 * reintroduce a separate `<SignUp>` here without giving its footer somewhere real to go.
 *
 * `sm:max-w-md` is load-bearing, not styling taste: Clerk's card renders 400px wide, and
 * max-w-md (448px) is exactly that card plus this dialog's 24px padding per side. The app's
 * other dialogs use max-w-sm (384px), which was measured cropping Clerk's card by ~48px on
 * the right. max-h + overflow-y-auto lets the dialog scroll inside the overlay on short
 * viewports rather than clipping Clerk's stack (UI-SPEC sign-in-dialog/overflow).
 *
 * Clerk owns the form fields, their in-flight states, their inline errors, and the
 * sign-in/sign-up switching end to end — this file supplies only the surrounding chrome and
 * the fixed title from the UI-SPEC Copywriting Contract.
 *
 * Quick 261006-fom (D-04, P-3) adds the founder's consent line, "By creating an account you agree
 * to our Terms of Service and Privacy Policy.", directly under Clerk's card (`SignUpConsent`). It
 * is the app's own frame around the card, like the title above it, and never inside Clerk's form:
 * in the installed Clerk 7.8.2 the appearance options (`termsPageUrl` / `privacyPageUrl`, set in
 * `app/layout.tsx`) only put small "Terms" and "Privacy" links in the card's own footer, and the
 * one consent wording Clerk has (`signUp.legalConsent.checkbox.*`) labels a must-tick checkbox
 * that only appears when "require express consent" is switched on in the Clerk Dashboard — one
 * Dashboard switch away if the founder ever wants a recorded tick, and not built here. The line
 * shows on every step of the combined sign-in / sign-up card, because the sentence is conditional
 * ("By creating an account …") and reads true on a sign-in step too.
 *
 * Phase 27 (D-19) adds `start`: an opener may say it wants the card's create-account side (`"sign-up"`,
 * the Sign Up button of the window that asks a visitor for a free account before printing). In the
 * installed Clerk 7.8.2 there is no supported way to open the combined card there. Its props
 * (`SignInProps` in `@clerk/shared`) have no starting-step option, and the card's inner steps under
 * hash routing are addresses that belong to Clerk's own script, which is loaded from Clerk and is not
 * part of this app, so writing one into the address bar would lean on a name Clerk may change. So
 * `start="sign-up"` opens the same one card, under the opener's own heading ("Create a free account").
 * That reads true: the combined card's first step takes an email either way, and an email with no
 * account carries straight on into creating one. `start` is recorded on the popup
 * (`data-sign-in-start`) so a test can see which way it was opened, and so the day Clerk offers a
 * supported starting step there is one place to use it. It is still one card: the paragraph above on
 * a separate `<SignUp>` stands, and a caller that passes no `start` gets exactly what it got before.
 *
 * Phase 27, plan 27-12 adds two props that only the two small lock windows pass, because the card opens over them.
 * `overWindow` is the ground drawn behind the card and the edge it wears, so it stands clear of the window under it.
 * `refreshOnSignIn` reads the page again as the card closes itself for a session: those windows go by the server's answer
 * on the page and this card by Clerk's, and if the page's answer is behind (the redraw after a sign-in failed), Sign In
 * would flash shut on every press until a reload. Left out, as every other opener leaves them, the card is unchanged.
 *
 * Phase 27, plan 27-15 (D-30) adds "See plans and pricing" under the consent line, once charging has started. It is a link
 * the app follows without reloading, so the board on the screen, its undo history and its unsaved changes are all still
 * there. A press closes the card first, because the top bar and the phone's menu stay up from page to page (and because a
 * shaper may already be on the pricing page, where nothing would move), and `onSeePricing` tells a window under the card to
 * close with it. Like the consent line it is this app's frame, never part of Clerk's form.
 *
 * Quick 261229-1a8: the card leaves the shaper on the page it is open over. Left to itself Clerk goes to the home page
 * once somebody is signed in, which lost the plan a visitor had just chosen and the save they were in the middle of. So
 * `ClerkCard` hands it this page's own address (`lib/auth/stay-on-page.ts`), twice: `forceRedirectUrl` is for signing in
 * and `signUpForceRedirectUrl` for the sign-up half of the same card. They are the "force" pair, not the "fallback" one,
 * because a fallback gives way to an address written in the address bar. Going to the page already open loads nothing:
 * the app's own router takes Clerk's step (`#/factor-one`) off the address and keeps the board and its undo history. A
 * sign-in through Google, and at times one in Safari, does load the page again; the open board is kept in the browser, and
 * the page is still this one. No opener passes an address, and the root layout's `ClerkProvider` has none.
 */

import { SignIn, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, type ComponentProps } from "react";
import { CONSENT_LINK, SignUpConsent } from "@/components/auth/sign-up-consent";
import { useEntitlements } from "@/components/entitlements-provider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { stayOnPage } from "@/lib/auth/stay-on-page";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { cn } from "@/lib/utils";

/** Which side of the one card an opener asks for: signing in (the default) or creating an account. */
export type SignInStart = "sign-in" | "sign-up";

interface SignInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The popup's heading. Phase 21: the Community Board Shop's preview asks `Sign in to rate boards`; everywhere else
   * keeps `Sign in to save your boards`. */
  title?: string;
  /** The side of the card the opener asked for (Phase 27, D-19). See the header: today both open the same one card. */
  start?: SignInStart;
  /** For a card opened over a small lock window: the ground behind it and the class of its edge. See the header. */
  overWindow?: { ground: ComponentProps<typeof DialogContent>["overlay"]; edge: string };
  /** Also for those windows: read the page again when the card closes itself for a session. See the header. */
  refreshOnSignIn?: boolean;
  /** Told when the pricing link is pressed, for a window under the card that would otherwise cover the pricing page. */
  onSeePricing?: () => void;
}

/** The card's last line, "See plans and pricing" (D-30). Nothing until charging has started. */
export function SignInPricingLink({ onPress }: { onPress: () => void }) {
  const { live } = useEntitlements();
  if (!live) return null;
  return (
    // The finger's 44-dot box is taken from the air around the line, so a phone's card grows by the line alone.
    <p className="text-center text-xs coarse:-my-3">
      <Link
        href={PRICING_ROUTE}
        data-sign-in-pricing
        onClick={onPress}
        // Text in a line for a mouse, and 44 dots tall for a finger.
        className={cn(CONSENT_LINK, "coarse:inline-flex coarse:min-h-11 coarse:items-center")}
      >
        {PRICING_COPY.signInCardLink}
      </Link>
    </p>
  );
}

/**
 * Clerk's own card, which leaves the shaper on this page (see the header). Drawn only inside the open popup, so the page's
 * address is only ever read in the browser, and it follows the page if that changes while the card is open.
 */
function ClerkCard() {
  const here = stayOnPage(usePathname(), useSearchParams().toString());
  return <SignIn routing="hash" withSignUp forceRedirectUrl={here} signUpForceRedirectUrl={here} />;
}

export function SignInDialog({
  open,
  onOpenChange,
  title = "Sign in to save your boards",
  start = "sign-in",
  overWindow,
  refreshOnSignIn = false,
  onSeePricing,
}: SignInDialogProps) {
  const { isSignedIn } = useUser();
  const router = useRouter();

  // Closes itself the moment Clerk reports a session — the shaper just watched the account get
  // created/authenticated inside this same popup, so there is nothing left for it to show.
  useEffect(() => {
    if (open && isSignedIn) {
      onOpenChange(false);
      if (refreshOnSignIn) router.refresh();
    }
  }, [open, isSignedIn, onOpenChange, refreshOnSignIn, router]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-sign-in-start={start}
        overlay={overWindow?.ground}
        className={cn("max-h-[calc(100vh-4rem)] overflow-y-auto border-surf-line-faint bg-surf-panel text-surf-ink sm:max-w-md", overWindow?.edge)}
      >
        <DialogHeader>
          <DialogTitle className="text-surf-ink">{title}</DialogTitle>
        </DialogHeader>
        <ClerkCard />
        <SignUpConsent />
        <SignInPricingLink
          onPress={() => {
            onOpenChange(false);
            onSeePricing?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
