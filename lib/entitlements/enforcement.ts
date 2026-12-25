/**
 * Where each feature's lock lives (Phase 27, SRV-03): the one place that says, for every feature in the tier table,
 * whether the server refuses it or only the page locks it.
 *
 * Four features are locked in the page alone: printing at true size, the order form without our line, tracing over a
 * photo, and opening a `.brd` file as a board. Each of them is made in the browser, from what the browser already
 * holds, so there is nothing for a server to refuse: no file is asked for and nothing is saved. The founder accepted
 * that a determined person could take those four locks off by hand. They are listed here by name so the gap stays
 * exactly that size.
 *
 * The other eight are refused by the server whatever the page shows: a private board, a new board starting private,
 * the four Pro files, a shaper's own branding and their logo in the Shop. Taking a padlock off the page gets nobody
 * any of those.
 *
 * This file is a description, held to the code by `lib/entitlements/enforcement.test.ts`. That test fails when a
 * feature is added to the tier table and placed in neither list, when a file named here no longer holds its lock, and
 * when a file behind a shaper's own data reaches for a lock. Nothing on a screen reads this file to decide anything:
 * the page asks `lockOf` (`lib/entitlements/lock.ts`) and the server asks its own reader, as before.
 *
 * To add a feature: give it a line in `FEATURES` (`tier-table.ts`), then a line in one of the two lists below with
 * the file that holds its lock. The test says which line is missing.
 *
 * Pure: it imports only the tier table's types.
 */

import type { FeatureId } from "./tier-table";

/**
 * The features only the page locks, each with the screen files that must ask the one lock rule about it by name (a
 * `useLock("…")` or `lockOf(…, "…")` call).
 *
 * - `full-size-printing`: Print Template's Print button with the Full Sized Template or the Paper Saver picked, and
 *   RAILS' View Full Sized print.
 * - `order-form-clean`: nothing is pressed; the order form's pages print our line at the foot or do not.
 * - `photo-trace`: TEMPLATE's Camera. The words on the photo's chip open whatever the Camera opens, so the Camera's
 *   file is the one gate.
 * - `brd-open`: Open as a Board, on a `.brd` file's preview. The preview itself is free.
 */
export const PAGE_ONLY_FEATURES = Object.freeze({
  "full-size-printing": Object.freeze(["components/template/export-preview-dialog.tsx", "components/rails/view-full-sized-dialog.tsx"]),
  "order-form-clean": Object.freeze(["components/summary/use-order-form-sheet-input.ts"]),
  "photo-trace": Object.freeze(["components/outline/photo-guide-button.tsx"]),
  "brd-open": Object.freeze(["components/setup/brd-fit-dialog.tsx"]),
} as const satisfies Partial<Record<FeatureId, readonly string[]>>);

/**
 * The features the server refuses, each with the server files that name it when they decide.
 *
 * - `private-boards`: the action that makes a saved board private.
 * - `private-by-default`: the actions that save a new board or a copy of one, and the one that imports a shaper's
 *   designs.
 * - `brd-export`, `long-sheet`, `step-export`, `dxf-export`: `lib/pro-files/protocol.ts` ties each kind of Pro file
 *   to its feature, and `lib/pro-files/serve.ts` asks the reader for that feature before it makes the file.
 * - `branding`: saving a logo or the order form's lines, and reading them back for the page.
 * - `shop-logo`: the Shop shows a logo only while its owner's plan has it.
 */
export const SERVER_ENFORCED_FEATURES = Object.freeze({
  "private-boards": Object.freeze(["app/design/actions.ts"]),
  "private-by-default": Object.freeze(["app/design/actions.ts", "app/actions/account.ts"]),
  "brd-export": Object.freeze(["lib/pro-files/protocol.ts"]),
  "long-sheet": Object.freeze(["lib/pro-files/protocol.ts"]),
  "step-export": Object.freeze(["lib/pro-files/protocol.ts"]),
  "dxf-export": Object.freeze(["lib/pro-files/protocol.ts"]),
  branding: Object.freeze(["lib/brand/brand-write.ts", "lib/brand-server.ts"]),
  "shop-logo": Object.freeze(["lib/shop-logo-server.ts"]),
} as const satisfies Partial<Record<FeatureId, readonly string[]>>);

/** A feature only the page locks. */
export type PageOnlyFeatureId = keyof typeof PAGE_ONLY_FEATURES;

/** A feature the server refuses. */
export type ServerEnforcedFeatureId = keyof typeof SERVER_ENFORCED_FEATURES;

/** True when only the page locks `feature`: one of the four SRV-03 accepts. False for a feature the server refuses. */
export function isPageOnly(feature: FeatureId): feature is PageOnlyFeatureId {
  return Object.hasOwn(PAGE_ONLY_FEATURES, feature);
}

/**
 * The files behind a shaper's own data (TIER-06), each with the control it stands behind. On every plan a shaper
 * saves and opens the app's own board file, takes all their designs out, brings them back in and deletes the account.
 * None of these files may import a lock part or ask the lock rule.
 *
 * Two files are left off on purpose. The Board Rack's menu draws the padlocked Make Private row, and its Save board
 * as file row only calls the download file listed here. A `.brd` file's preview is the gate file for `brd-open`
 * above: looking at the preview is free, and only its Open as a Board carries a lock.
 */
export const NEVER_LOCKED_FILES = Object.freeze({
  "components/setup/board-file-download.ts": "Save board as file",
  "components/setup/open-board-file.tsx": "Open a board file",
  "components/account/your-data-page.tsx": "Export my designs and deleting an account",
  "components/account/import-designs-section.tsx": "Import my designs",
  "components/account/import-designs-view.tsx": "Import my designs",
} as const satisfies Record<string, string>);
