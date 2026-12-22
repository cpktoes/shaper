"use client";

/**
 * SEE THE APP AS (Phase 25, D-05, D-06, D-07, D-18): the founder's own way to look at the app as a Free, low-tier or
 * high-tier shaper, or exactly as the live site is today, before the new tiers go live — and My own account to go back.
 *
 * Only on his machine. App Default Settings draws this row only outside a production build and only when the server
 * has said the picker is on (`useEntitlements().picker`, which is null on every production build and wherever
 * `SHAPER_TIER_PICKER` is not exactly `1`). The dialog loads this file lazily behind the literal
 * `process.env.NODE_ENV` check, so a production build carries none of it (`e2e/prod/tier-picker.spec.ts` scans the
 * built files for `data-tier-picker`).
 *
 * A view, never a grant. A tier choice sets one session cookie (`tierViewCookieString`) and My own account removes it
 * (`tierViewClearCookieString`); either way the page is then refreshed, so the layout's handoffs run again and every
 * server check on this machine reads the same cookie. Nothing here calls a Server Action, reads storage or writes the
 * account's record.
 *
 * The chooser is built like the dialog's Imperial and Metric pair: the same button, the same pressed colours, the same
 * 44-dot touch height on a finger (`coarse`, a pointer question, never a width rule). My own account takes the whole
 * first line; the four views follow two to a line in D-06's order.
 */

import { useRouter } from "next/navigation";
import { GROUP_LABEL_CLASS } from "@/components/app-settings-styles";
import { tierViewClearCookieString, tierViewCookieString, type TierView } from "@/lib/entitlements/reader";

/** What the row can show as picked: one of the four views, or My own account (no cookie at all). */
type TierChoice = TierView | "own";

/** The five choices in the order the founder ruled (D-18 first, then D-06). Stand-in names until Phase 27. */
const CHOICES: { value: TierChoice; label: string }[] = [
  { value: "own", label: "My own account" },
  { value: "free", label: "Free" },
  { value: "low", label: "Low tier" },
  { value: "high", label: "High tier" },
  { value: "live-today", label: "As the live site is today" },
];

/** Sets the picker's session cookie for a view, or removes it for My own account (D-18). The only thing the row writes. */
function writeTierCookie(next: TierChoice) {
  document.cookie = next === "own" ? tierViewClearCookieString() : tierViewCookieString(next);
}

export default function TierPicker({ choice, switchOn }: { choice: TierView | null; switchOn: boolean }) {
  const router = useRouter();
  // No cookie is My own account, so the row never shows nothing picked (D-18).
  const picked: TierChoice = choice ?? "own";

  function pick(next: TierChoice) {
    // Only a real change counts, the units pair's rule: pressing the choice already shown does nothing.
    if (next === picked) return;
    writeTierCookie(next);
    router.refresh();
  }

  return (
    <>
      <div aria-hidden className="border-t border-surf-line-faint" />
      <section
        className="flex flex-col gap-2"
        aria-label="SEE THE APP AS"
        data-tier-picker=""
        data-tier-switch={switchOn ? "on" : "off"}
      >
        <h3 className={GROUP_LABEL_CLASS}>SEE THE APP AS</h3>
        <div role="group" aria-label="See the app as" className="grid grid-cols-2 gap-1.5">
          {CHOICES.map((option) => {
            const active = option.value === picked;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                data-tier-choice={option.value}
                onClick={() => pick(option.value)}
                className={`focus-ring-accent flex cursor-pointer items-center rounded-md border px-2 py-1.5 text-left text-xs leading-tight font-bold coarse:min-h-11 ${
                  option.value === "own" ? "col-span-2" : ""
                } ${
                  active
                    ? "border-surf-on-accent bg-surf-accent text-surf-on-accent"
                    : "border-surf-line bg-surf-sidebar text-surf-ink"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-surf-ink-muted">
          Only on this machine. It changes what this browser is shown, never the account.
        </p>
      </section>
    </>
  );
}
