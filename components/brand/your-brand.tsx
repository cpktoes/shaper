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
 * The dialog is mounted on every page, so this part stays light: it imports nothing that draws a sheet. The premium
 * section — which draws the order form's own logo box, with the sheet's fonts — is loaded on demand through `next/dynamic`,
 * and fetched as soon as the server says premium, so it is ready before the dialog opens. While it loads the heading and
 * hint already show, so the loading state is them alone.
 */

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { GROUP_LABEL_CLASS } from "@/components/app-settings-dialog";
import { useBrand } from "@/components/brand-provider";
import { YOUR_BRAND_COPY } from "./your-brand-copy";

const YourBrandSection = dynamic(() => import("./your-brand-section").then((mod) => mod.YourBrandSection), {
  loading: () => null,
});

export function YourBrand({
  onConfirmingChange,
}: {
  /** Passed to the premium section: told when Remove Logo…'s in-place question opens and closes (UI-SPEC Amended 8). */
  onConfirmingChange?: (close: (() => void) | null) => void;
} = {}) {
  const { handoff } = useBrand();
  const premium = handoff.kind === "premium";

  // Fetch the premium section's code once the server has said premium, before the dialog is opened.
  useEffect(() => {
    if (premium) void import("./your-brand-section");
  }, [premium]);

  const copy = YOUR_BRAND_COPY;
  const line =
    handoff.kind === "premium" ? copy.section.hint : handoff.kind === "unreadable" ? copy.locked.unreadable : copy.locked.notPremium;

  return (
    <section className="flex flex-col gap-4" aria-label={copy.section.heading} data-app-settings-brand>
      <div>
        <h3 className={GROUP_LABEL_CLASS}>{copy.section.heading}</h3>
        <p className="mt-1 text-xs text-surf-ink-muted" data-brand-locked={premium ? undefined : ""}>
          {line}
        </p>
      </div>
      {premium && <YourBrandSection onConfirmingChange={onConfirmingChange} />}
    </section>
  );
}
