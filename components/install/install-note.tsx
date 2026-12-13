"use client";

/**
 * How to install Shaper Assistant as an app, on the shaper's own device (quick 261212-w3q; the founder, 2026-12-12: "On
 * the new display name screen, and in settings, can we add the install instructions like we did on EQinizer?").
 *
 * - `place="settings"` — App Default Settings' INSTALL AS AN APP group: the heading, the device's one install sentence and
 *   the bigger-screen sentence after it.
 *
 * Which words show is decided by `useInstallAdvice` (the browser's own facts) and the pure picker behind it; every word
 * lives in `lib/install/install-copy.ts`. Nothing shows on a computer browser that cannot install, nor inside the
 * installed app.
 */

import { BLOCK_LABEL_CLASS, GROUP_LABEL_CLASS } from "@/components/app-settings-styles";
import { INSTALL_COPY } from "@/lib/install/install-copy";
import { useInstallAdvice } from "./use-install-advice";

export type InstallNotePlace = "settings" | "name-box";

export function InstallNote({ place }: { place: InstallNotePlace }) {
  const { way, biggerScreen } = useInstallAdvice();
  if (way === "none") return null;
  if (place === "name-box") return null;

  return (
    <section
      className="flex flex-col gap-2"
      aria-label={INSTALL_COPY.group}
      data-install-note="settings"
      data-install-way={way}
    >
      <h3 className={GROUP_LABEL_CLASS}>{INSTALL_COPY.group}</h3>
      <p data-install-how className={BLOCK_LABEL_CLASS}>
        {INSTALL_COPY.how[way]}
      </p>
      {biggerScreen && (
        <p data-install-bigger-screen className="text-xs text-surf-ink-muted">
          {INSTALL_COPY.biggerScreen}
        </p>
      )}
    </section>
  );
}
