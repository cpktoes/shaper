"use client";

/**
 * How a screen asks whether one of its controls is locked (Phase 27, D-06). One line in the screen:
 * `const lock = useLock("brd-open");`, and the answer is `open`, `today` or `padlock`. The rule itself is
 * `lockOf` in `lib/entitlements/lock.ts`, pure and tested on its own; this only hands it what the server handed the
 * page.
 *
 * Drawing only, like everything read from `useEntitlements()`: a padlock shows or hides a window, and the server
 * decides again on every file and every write.
 */

import { useEntitlements } from "@/components/entitlements-provider";
import { lockOf, type Lock } from "@/lib/entitlements/lock";
import type { FeatureId } from "@/lib/entitlements/tier-table";

/** Is `feature` open, locked the way the site locks it today, or locked with a padlock? */
export function useLock(feature: FeatureId): Lock {
  return lockOf(useEntitlements(), feature);
}
