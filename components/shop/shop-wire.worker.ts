/**
 * The background worker that builds a Community Board Shop board's 3D wire model (sketch 024, round sixteen): the page posts
 * `{ id, fields }` and gets `{ id, model }` back — `shopWireModel`'s own answer (`lib/shop/shop-wire.ts`), or null when the
 * board's surface cannot be built — so the preview stays live while the surface (55–180 ms) is worked out. It runs only the
 * app's own code on the board it is given: no React, no document, nothing leaves the browser.
 */
import type { WireModel } from "@/lib/geometry/wire-view";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { shopWireModel } from "@/lib/shop/shop-wire";

/** The worker's own side of the channel, typed by hand (the project's TypeScript is set for the page, not a worker). */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ id: number; fields: DesignSnapshotFields }>) => void) | null;
  postMessage: (message: { id: number; model: WireModel | null }) => void;
};

scope.onmessage = (event) => {
  const { id, fields } = event.data;
  let model: WireModel | null;
  try {
    model = shopWireModel(fields);
  } catch {
    model = null;
  }
  scope.postMessage({ id, model });
};
