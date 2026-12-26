"use client";

/**
 * YOUR BRAND, the last section of App Default Settings (Phase 19, D-03, D-04, D-05, D-16; UI-SPEC § 1).
 *
 * Whether the section is open is the server's word alone (D-05): `useBrand().handoff`. A free, signed-out or lapsed shaper
 * sees the heading and one line saying branding is a premium feature, and nothing else — no upload, no fields, no tiles,
 * no preview, no disabled control — the same line for all three, so a lapsed shaper's kept brand is never shown or hinted
 * at (D-04, D-03). A premium shaper whose brand could not be read sees one line saying so and no controls. A premium
 * shaper sees the heading, its hint and the section itself (`YourBrandSection`).
 *
 * Once charging has started (Phase 27, D-06), anyone whose plan lacks a logo reads which plan it comes with, and one
 * padlocked button, Add Your Logo, opens the small lock window inside these settings. Still no upload, no field and no
 * hint of a kept brand. A shaper whose record could not be read may be paying, so they are told only that their brand
 * couldn't be loaded, with no plan named and no button (D-16). With the go-live switch off or at interim nothing here
 * changes: the one line is today's, by today's rule.
 *
 * The dialog is mounted on every page, so this part stays light: it imports nothing that draws a sheet. The premium
 * section — which draws the order form's own logo box, with the sheet's fonts — is loaded on demand through `next/dynamic`,
 * and fetched as soon as the server says premium, so it is ready before the dialog opens. While it loads the heading and
 * hint already show, so the loading state is them alone.
 */

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { GROUP_LABEL_CLASS } from "@/components/app-settings-styles";
import { useBrand } from "@/components/brand-provider";
import { useEntitlements } from "@/components/entitlements-provider";
import { lockedName, lockedNote } from "@/components/locks/lock-copy";
import { LockedNote, PadlockInline } from "@/components/locks/padlock";
import { PlanLockDialog } from "@/components/locks/plan-lock-dialog";
import { useLock } from "@/components/locks/use-lock";
import { Button } from "@/components/ui/button";
import { lockTierOf } from "@/lib/entitlements/lock";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { YOUR_BRAND_COPY } from "./your-brand-copy";

const YourBrandSection = dynamic(() => import("./your-brand-section").then((mod) => mod.YourBrandSection), {
  loading: () => null,
});

export function YourBrand({
  onConfirmingChange,
  onSeePlans,
}: {
  /** Passed to the premium section: told when Remove Logo…'s in-place question opens and closes (UI-SPEC Amended 8). */
  onConfirmingChange?: (close: (() => void) | null) => void;
  /** Told when the lock window's See Plans is pressed, so the settings close even on the pricing page itself, where the
   * address does not change. */
  onSeePlans?: () => void;
} = {}) {
  const { handoff } = useBrand();
  const premium = handoff.kind === "premium";
  const { live, unreadable } = useEntitlements();
  const brandLock = useLock("branding");
  // What the server handed down decides first: an open brand is never drawn with a padlock beside it.
  const padlocked = !premium && brandLock === "padlock";
  const [lockWindowOpen, setLockWindowOpen] = useState(false);
  // The shaper's plan now has a logo: the window is closed for good, so it can never come back on its own later.
  if (lockWindowOpen && !padlocked) setLockWindowOpen(false);

  // Fetch the premium section's code once the server has said premium, before the dialog is opened.
  useEffect(() => {
    if (premium) void import("./your-brand-section");
  }, [premium]);

  const copy = YOUR_BRAND_COPY;
  // With charging on, a record that could not be read arrives here as a locked brand (`lib/brand-server.ts`): that shaper
  // may be paying, so they read the couldn't-be-loaded line and no plan's name.
  const couldNotRead = handoff.kind === "unreadable" || (live && unreadable);
  const line = premium
    ? copy.section.hint
    : padlocked
      ? copy.locked.comesWith(TIER_NAMES[lockTierOf("branding")])
      : couldNotRead
        ? copy.locked.unreadable
        : copy.locked.notPremium;

  return (
    <section className="flex flex-col gap-4" aria-label={copy.section.heading} data-app-settings-brand>
      <div>
        <h3 className={GROUP_LABEL_CLASS}>{copy.section.heading}</h3>
        <p className="mt-1 text-xs text-surf-ink-muted" data-brand-locked={premium ? undefined : ""}>
          {line}
        </p>
        {padlocked && (
          // Locked (D-06): readable and pressable, never dimmed. A press opens the lock window and nothing else.
          <LockedNote note={lockedNote(copy.locked.addLogo, "branding")} align="start">
            <Button
              type="button"
              variant="outline"
              data-brand-add-logo
              aria-label={lockedName(copy.locked.addLogo, "branding")}
              title=""
              onClick={() => setLockWindowOpen(true)}
              className="mt-3"
            >
              <PadlockInline />
              {copy.locked.addLogo}
            </Button>
          </LockedNote>
        )}
      </div>
      {premium && <YourBrandSection onConfirmingChange={onConfirmingChange} />}
      {/* The lock window lives inside App Default Settings, so Escape closes it alone and the settings stay open. */}
      {padlocked && (
        <PlanLockDialog subject="branding" open={lockWindowOpen} onOpenChange={setLockWindowOpen} onSeePlans={onSeePlans} />
      )}
    </section>
  );
}
