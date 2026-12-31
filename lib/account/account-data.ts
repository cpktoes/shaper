import { BRAND_PREFERENCE_KEYS } from "@/lib/brand-preference";
import type { EmailAnswerRow, ModelRow, PlanChoiceRow, UserPreferenceRow } from "@/lib/db/schema";

/**
 * Quick 261006-g4u (2026-10-06): the pure half of the Your data page — what Export my designs puts
 * in its file (D-02) and the shapes the two account actions answer with. No React, no database
 * client and no Clerk here, so the file's shape is proven from fake rows in
 * lib/account/account-data.test.ts; app/actions/account.ts does the reading and calls in.
 *
 * The file is the shaper's stored data exactly as stored. Every stored length is already metric
 * (CLAUDE.md Rule 2), so nothing is converted, and a board's design is the saved envelope itself,
 * never decoded. The Clerk account id is never written into the file.
 */

/** One saved board in the export: its id (the settings' rack order lists boards by id), name,
 * when it was made and last changed, and the design exactly as the app stores it. */
export type ExportedBoard = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  design: unknown;
};

/** The shaper's App Default Settings row as stored, every column except the account id and the nine
 * brand columns (Phase 19: the brand stays on the account), with its two dates as ISO strings. A
 * future settings column is carried without being listed here. */
export type ExportedSettings = {
  [Key in Exclude<
    keyof UserPreferenceRow,
    "clerkUserId" | (typeof BRAND_PREFERENCE_KEYS)[number]
  >]: UserPreferenceRow[Key] extends Date
    ? string
    : UserPreferenceRow[Key];
};

/** What the shaper told us (Phase 32, plan 32-07): the plan they chose, and every answer about news and offers by email,
 * oldest first, with the words they were shown. */
export type ExportedAnswers = {
  plan: { choice: string; chosenAt: string } | null;
  emailAnswers: { saidYes: boolean; answeredAt: string; place: string; words: string }[];
};

export type DesignsExport = {
  about: string;
  fileVersion: 1;
  exportedAt: string;
  boards: ExportedBoard[];
  settings: ExportedSettings | null;
  whatYouToldUs: ExportedAnswers;
};

/** What exportMyDesigns answers: the file, or `exported: false` when no one is signed in. */
export type ExportMyDesignsResult = { exported: true; file: DesignsExport } | { exported: false };

export const DESIGNS_EXPORT_ABOUT =
  "Your saved surfboard designs from Shaper Assistant (www.shaperassistant.com). " +
  "Each board's design is exactly as the app stores it: lengths in millimetres, angles in degrees " +
  "and volume in litres, whichever units you view it in. settings holds your App Default Settings " +
  "as stored; a blank (null) setting means you never changed it from the app's own default. " +
  "whatYouToldUs holds the plan you chose when we asked, and each answer you gave about news and offers by email.";

function settingsForExport(preferences: UserPreferenceRow): ExportedSettings {
  // Copy the row whole and drop only the account id, so a column added later travels too, except the
  // brand, which stays on the account (Phase 19).
  const { clerkUserId: _dropped, ...rest } = preferences;
  void _dropped;
  const brandKeys: ReadonlySet<string> = new Set(BRAND_PREFERENCE_KEYS);
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (brandKeys.has(key)) continue;
    copy[key] = value instanceof Date ? value.toISOString() : value;
  }
  return copy as ExportedSettings;
}

/** Builds the Export my designs file (D-02) from the shaper's own rows. Boards come out oldest
 * first; the caller's list is never reordered. */
export function buildDesignsExport(
  rows: readonly ModelRow[],
  preferences: UserPreferenceRow | null,
  now: Date,
  told: { plan: PlanChoiceRow | null; emailAnswers: readonly EmailAnswerRow[] } = { plan: null, emailAnswers: [] },
): DesignsExport {
  const boards = [...rows]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((row) => ({
      id: row.id,
      name: row.name,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      design: row.snapshot,
    }));
  return {
    about: DESIGNS_EXPORT_ABOUT,
    fileVersion: 1,
    exportedAt: now.toISOString(),
    boards,
    settings: preferences === null ? null : settingsForExport(preferences),
    whatYouToldUs: {
      plan: told.plan === null ? null : { choice: told.plan.choice, chosenAt: told.plan.chosenAt.toISOString() },
      emailAnswers: told.emailAnswers.map((answer) => ({
        saidYes: answer.saidYes,
        answeredAt: answer.answeredAt.toISOString(),
        place: answer.place,
        words: answer.words,
      })),
    },
  };
}

/** `shaper-assistant-designs-YYYY-MM-DD.json`, from the date where the shaper is (their own clock). */
export function designsExportFileName(now: Date): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `shaper-assistant-designs-${year}-${month}-${day}.json`;
}

/** The word a shaper types to confirm Delete my account (D-04). */
export const DELETE_CONFIRMATION_WORD = "DELETE";

/** True when the typed text is the confirmation word, in any case and with surrounding spaces
 * ignored, because a phone keyboard capitalises the first letter (D-04). The page uses it to arm
 * the final button and the server checks it again before anything is removed. */
export function isDeleteConfirmed(typed: string): boolean {
  return typed.trim().toUpperCase() === DELETE_CONFIRMATION_WORD;
}

/** What deleteMyAccount answers (D-03). `account-not-closed` means the boards and settings are
 * already gone but Clerk refused to close the account; pressing again finishes the job.
 * `plan-not-ended` (Phase 29) means the account's paid plan could not be ended at Stripe, so
 * nothing at all was deleted and the account is still open; pressing again tries the plan again. */
export type DeleteMyAccountResult =
  | { deleted: true }
  | { deleted: false; reason: "signed-out" | "not-confirmed" | "plan-not-ended" | "account-not-closed" };

/**
 * What the plan step is handed (Phase 29, plan 29-07). Both are built on the server, by the Delete my
 * account action and by the address Clerk's own messages arrive at; nothing here knows Stripe or the
 * database, so this file stays safe for a browser to load.
 */
export type PlanEndingSteps = {
  /** The account's customer at Stripe, from its own record. Null for an account with no record, or
   * with a record that never reached Stripe (a plan given by hand). */
  customerOf: (accountId: string) => Promise<string | null>;
  /** The way to end everything an account holds at Stripe, or null on a server with no Stripe key
   * it may use. Asked for only once a customer is known, so an account that never paid needs no key. */
  ender: () => ((accountId: string) => Promise<unknown>) | null;
};

/** How the plan step came out. Only `not-ended` stops a delete. */
export type PlanEndingOutcome = "nothing-to-end" | "ended" | "not-ended";

/**
 * Ends an account's paid plan before the account is deleted (Phase 29, plan 29-07; T-29-35). A shaper
 * whose account is gone has no way left to cancel, so a plan that is still running must never
 * outlive the account: this runs first on both roads to a deleted account, and whoever calls it
 * deletes nothing when it answers `not-ended`.
 *
 * - No customer at Stripe: there is nothing to end, and Stripe is never asked.
 * - A customer, on a server with no usable key: `not-ended`.
 * - A customer, and Stripe fails or can't be reached: `not-ended`. The error is swallowed here and
 *   never logged, because it can carry the account's or the customer's id.
 * - A customer, on a Preview deployment: `not-ended`, always. A Preview reads the live site's
 *   database with at most a test key, which cannot see a live plan (29-REVIEW WR-01).
 * - A customer Stripe says it does not know, while the account's record still holds a live plan:
 *   `not-ended`. That answer is what a key of the wrong kind gets, so it is not taken for "gone".
 * - Otherwise every plan the account holds is ended and its open checkouts are closed: `ended`.
 *
 * A record that could not be READ rejects, as a failed delete always has: it is never taken for an
 * account with no plan.
 */
export async function endPlanOfAccount(steps: PlanEndingSteps, accountId: string): Promise<PlanEndingOutcome> {
  const customer = await steps.customerOf(accountId);
  if (customer === null) return "nothing-to-end";
  const end = steps.ender();
  if (end === null) return "not-ended";
  try {
    await end(accountId);
  } catch {
    return "not-ended";
  }
  return "ended";
}
