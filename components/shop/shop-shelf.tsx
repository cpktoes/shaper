import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { readShopShelf } from "@/lib/shop-server";
import { SHOP_SHELF_SIZE } from "@/lib/shop/paging";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { ShopBoards } from "./shop-boards";

/** The empty and error lines' one style, shared with `/shop` (UI-SPEC § E18). */
export const SHOP_LINE_CLASS = "text-xs leading-[1.4] text-surf-ink-muted";

/**
 * The home page's Community Board Shop section (Phase 21, D-16, D-18; UI-SPEC § A): the heading and its kicker, `VIEW ALL`
 * when the Shop holds more than the twenty drawn, then the cards — a grid on a computer, one swiped row on an upright phone.
 * Shown to everyone, signed in or not. An empty Shop shows its one line; a failed read shows another, never a broken page.
 *
 * Whenever `VIEW ALL` is drawn, the kicker gains the shelf's line as its second sentence — the twenty boards shapers rate
 * highest, View All for the rest (quick 261215-s5j) — in the kicker's own paragraph, so it never takes a line of its own.
 * One condition draws both, so the sentence never names a button that isn't there.
 *
 * A Server Component: it reads the shelf on the server (`readShopShelf`), inside the home page's own `Suspense`, so the page
 * above it never waits for it.
 */
export async function ShopShelf() {
  const read = await readShopShelf();
  const holdsMore = read.ok && read.total > SHOP_SHELF_SIZE;
  const headingId = "shop-shelf-heading";
  return (
    <section data-shop-section aria-labelledby={headingId} className="mt-12 max-shell:mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2
          id={headingId}
          className="text-xl max-shell:text-base leading-[1.2] font-display text-surf-ink uppercase tracking-architectural font-bold"
        >
          {SHOP_COPY.heading}
        </h2>
        {holdsMore && (
          <Link
            href="/shop"
            data-shop-view-all
            aria-label={SHOP_COPY.viewAllLabel}
            className="focus-ring-accent inline-flex items-center gap-1 rounded-sm text-xs leading-[1.4] font-semibold tracking-architectural text-surf-accent-ink uppercase coarse:min-h-11"
          >
            {SHOP_COPY.viewAll}
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      <p data-shop-kicker className="mt-1 text-xs leading-[1.4] text-surf-ink-muted">
        {SHOP_COPY.kicker}
        {holdsMore && (
          <>
            {" "}
            <span data-shop-shelf-line>{SHOP_COPY.shelfLine}</span>
          </>
        )}
      </p>
      {!read.ok ? (
        <p data-shop-error className={`mt-6 max-shell:mt-4 ${SHOP_LINE_CLASS}`}>
          {SHOP_COPY.error}
        </p>
      ) : read.cards.length === 0 ? (
        <p data-shop-empty className={`mt-6 max-shell:mt-4 ${SHOP_LINE_CLASS}`}>
          {SHOP_COPY.empty}
        </p>
      ) : (
        <ShopBoards cards={read.cards} viewer={read.viewer} layout="shelf" />
      )}
    </section>
  );
}
