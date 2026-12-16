/**
 * How the Community Board Shop preview's 3D board is edged: a drawing choice, not geometry, so it lives here rather than in
 * lib/geometry. Pure: no React, browser or database import.
 *
 * The founder's to-do of 2026-12-14: "can we get rid of the pronounced outline line on the community board shop preview?
 * Just the nice surface with mesh is cool." His ruling of 2026-12-15 (quick 261215-s5l): the heavy dark outline is gone, and
 * a faint hairline in the muted ink is drawn only if the fill's edge reads ragged without it — his pick, made from pictures
 * of both.
 */

/** No line round the board, or a faint 0.5-dot hairline in the muted ink. */
export type ShopWireEdge = "none" | "hairline";

/** The founder's pick: this one line decides the edge the Shop preview's 3D board is drawn with. */
export const SHOP_WIRE_EDGE: ShopWireEdge = "none";
