"use client";

/**
 * How to install Shaper Assistant as an app, on the shaper's own device (quick 261212-w3q; the founder, 2026-12-12: "On
 * the new display name screen, and in settings, can we add the install instructions like we did on EQinizer?").
 *
 * - `place="settings"` — App Default Settings' INSTALL AS AN APP group: the heading, the device's one install sentence,
 *   the bigger-screen sentence after it, the Install key where the browser has offered its own install, and Got it.
 *   Got it folds the group down to its heading and Show how to install (remembered in this browser), so the words can
 *   always be found again here.
 * - `place="name-box"` — the Pick a display name box every signed-in shaper meets once: the same two sentences, quieter
 *   than the box's own lead and set apart from the name question by a hairline, and the Install key only where a browser
 *   offer is held. No Got it here (the box closes the moment a name is saved, and its grammar is one action plus the quiet
 *   Sign out); it leaves the note out once Got it was tapped in App Default Settings on this browser.
 *
 * Which words show is decided by `useInstallAdvice` (the browser's own facts) and the pure picker behind it; every word
 * lives in `lib/install/install-copy.ts`. Nothing shows on a computer browser that cannot install, nor inside the
 * installed app. When the Install key is used the offer is let go, so the key goes and the words fall back to that
 * browser's own menu sentence.
 *
 * The keys take the house's touch sizing: the shared Button already grows to 44 dots on a coarse pointer, and the text
 * keys use the dialog footer's Restore Fit & Tip Defaults grammar, which does the same.
 */

import { BLOCK_LABEL_CLASS, GROUP_LABEL_CLASS } from "@/components/app-settings-styles";
import { Button } from "@/components/ui/button";
import { INSTALL_COPY } from "@/lib/install/install-copy";
import { useInstallAdvice } from "./use-install-advice";

export type InstallNotePlace = "settings" | "name-box";

/** App Default Settings' footer text-button (Restore Fit & Tip Defaults): quiet, bold, 44 dots tall under a finger. */
const TEXT_KEY_CLASS =
  "focus-ring-accent cursor-pointer text-left text-[11px] font-bold text-surf-accent-ink coarse:flex coarse:min-h-11 coarse:items-center";

export function InstallNote({ place }: { place: InstallNotePlace }) {
  const { way, biggerScreen, dismissed, install, dismiss, showAgain } = useInstallAdvice();
  if (way === "none") return null;

  if (place === "name-box") {
    if (dismissed) return null;
    return (
      <div
        data-install-note="name-box"
        data-install-way={way}
        className="flex flex-col gap-2 border-t border-surf-line-faint pt-3"
      >
        <p data-install-how className="text-xs text-surf-ink-muted">
          {INSTALL_COPY.how[way]}
        </p>
        {biggerScreen && (
          <p data-install-bigger-screen className="text-xs text-surf-ink-muted">
            {INSTALL_COPY.biggerScreen}
          </p>
        )}
        {way === "prompt" && (
          <div>
            {/* type="button": the box is a form, and this key must never send the name. */}
            <Button type="button" variant="outline" data-install-key onClick={install}>
              {INSTALL_COPY.install}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      className="flex flex-col gap-2"
      aria-label={INSTALL_COPY.group}
      data-install-note="settings"
      data-install-way={way}
    >
      <h3 className={GROUP_LABEL_CLASS}>{INSTALL_COPY.group}</h3>
      {dismissed ? (
        <div>
          <button type="button" data-install-show-how onClick={showAgain} className={TEXT_KEY_CLASS}>
            {INSTALL_COPY.showHow}
          </button>
        </div>
      ) : (
        <>
          <p data-install-how className={BLOCK_LABEL_CLASS}>
            {INSTALL_COPY.how[way]}
          </p>
          {biggerScreen && (
            <p data-install-bigger-screen className="text-xs text-surf-ink-muted">
              {INSTALL_COPY.biggerScreen}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {way === "prompt" && (
              <Button type="button" variant="outline" data-install-key onClick={install}>
                {INSTALL_COPY.install}
              </Button>
            )}
            <button type="button" data-install-got-it onClick={dismiss} className={TEXT_KEY_CLASS}>
              {INSTALL_COPY.gotIt}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
