"use client";

/**
 * SEE THE APP AS (Phase 25, D-05, D-06, D-07, D-18; Phase 26, D-11): the founder's own way to look at the app as a shaper
 * on any of the three tiers, exactly as the live site is today, or as the live site will be until charging starts,
 * before any of it is live — and My own account to go back. Six views in all. The fifth (Phase 26, D-11) is the go-live
 * switch's middle state: a signed-in shaper has the four Pro files, private boards and the brand with no limit while new
 * boards still start public, and a signed-out visitor is today's visitor, Export .brd File included. The sixth (Phase 28)
 * is a signed-in shaper whose plan can't be read for a moment: the server answers as it does when the account's record
 * could not be read, so no padlock is drawn, no plan is named and a save stops with "try again" (27-CONTEXT D-16). A
 * signed-out visitor has no record to fail to read, so for one it changes nothing but the rules being on.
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
 * first line; the next four views follow two to a line in D-06's order; the fifth and the sixth each take a whole line
 * at the foot, so the four above them keep their places and a long label is never squeezed into half a line (on a narrow
 * phone it wraps inside its own button).
 *
 * `data-tier-switch` says which state the real switch is in (off, interim or on). A view never changes it.
 */

import { useRouter } from "next/navigation";
import { GROUP_LABEL_CLASS } from "@/components/app-settings-styles";
import { tierViewClearCookieString, tierViewCookieString, type SwitchMode, type TierView } from "@/lib/entitlements/reader";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";

/** What the row can show as picked: one of the six views, or My own account (no cookie at all). */
type TierChoice = TierView | "own";

/**
 * The seven choices in the order the founder ruled (D-18 first, then D-06, then Phase 26's D-11), with Phase 28's plan
 * that can't be read last. The three tiers' labels are their real names, read from the tier table (Phase 27, D-01), so
 * a rename there renames these buttons too. The last label is a first draft for the founder to mark up. `wide` takes a
 * whole line of the row.
 */
const CHOICES: { value: TierChoice; label: string; wide?: true }[] = [
  { value: "own", label: "My own account", wide: true },
  { value: "free", label: TIER_NAMES.free },
  { value: "low", label: TIER_NAMES.low },
  { value: "high", label: TIER_NAMES.high },
  { value: "live-today", label: "As the live site is today" },
  { value: "live-interim", label: "As the live site will be until charging starts", wide: true },
  { value: "unreadable", label: "When my plan can't be read", wide: true },
];

/** Sets the picker's session cookie for a view, or removes it for My own account (D-18). The only thing the row writes. */
function writeTierCookie(next: TierChoice) {
  document.cookie = next === "own" ? tierViewClearCookieString() : tierViewCookieString(next);
}

export default function TierPicker({ choice, mode }: { choice: TierView | null; mode: SwitchMode }) {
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
        data-tier-switch={mode}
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
                  option.wide ? "col-span-2" : ""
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
