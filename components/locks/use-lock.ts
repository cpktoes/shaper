"use client";

/**
 * How a screen asks whether one of its controls is locked (Phase 27, D-06, D-12). One line in the screen:
 * `const lock = useLock("brd-open");`, and the answer is `open`, `today` or `padlock`. The rule itself is
 * `lockOf` in `lib/entitlements/lock.ts`, pure and tested on its own; this only hands it what the server handed the
 * page.
 *
 * Drawing only, like everything read from `useEntitlements()`: a padlock shows or hides a window, and the server
 * decides again on every file and every write.
 */

import { useEntitlements } from "@/components/entitlements-provider";
import { lockOf, printNeedsAccount, type Lock } from "@/lib/entitlements/lock";
import type { FeatureId } from "@/lib/entitlements/tier-table";

/** Is `feature` open, locked the way the site locks it today, or locked with a padlock? */
export function useLock(feature: FeatureId): Lock {
  return lockOf(useEntitlements(), feature);
}

/**
 * Must this shaper have an account before a print is made (D-12)? True only for a visitor once the new tier rules are
 * in force; false on the live site today, for anyone signed in, and whenever the answer could not be read. A screen
 * asks this at the top of its print handler, before it opens a tab or makes a file.
 */
export function usePrintNeedsAccount(): boolean {
  return printNeedsAccount(useEntitlements());
}
