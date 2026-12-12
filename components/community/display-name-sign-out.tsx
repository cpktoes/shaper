"use client";

/**
 * The quiet `Sign out` line at the foot of the display-name dialog (21-11; the founder's ruling of 2026-12-12): the dialog
 * cannot be dismissed (D-36), so a shaper who signed in by mistake on a shared computer needs one way out that is not a
 * name. It signs out through Clerk the way the Your data page does (`components/account/your-data-page.tsx`) and does
 * nothing else — it saves nothing and asks nothing.
 *
 * In its own file so the dialog itself never imports Clerk: whether the dialog opens is the server's hand-off alone, never
 * the browser's own idea of being signed in.
 */

import { useClerk } from "@clerk/nextjs";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

export function DisplayNameSignOut() {
  const { signOut } = useClerk();
  return (
    <button
      type="button"
      data-display-name-dialog-sign-out
      onClick={() => {
        void signOut({ redirectUrl: "/" });
      }}
      className="focus-ring-accent cursor-pointer self-center text-xs text-surf-ink-muted underline-offset-2 hover:underline sm:self-end coarse:flex coarse:min-h-11 coarse:items-center"
    >
      {SHOP_COPY.displayNameChoice.signOut}
    </button>
  );
}
