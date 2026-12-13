import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { ShopBoards } from "@/components/shop/shop-boards";
import { SHOP_LINE_CLASS } from "@/components/shop/shop-shelf";
import { buttonVariants } from "@/components/ui/button";
import { readHiddenShopBoards, readShopPage } from "@/lib/shop-server";
import type { ShopHiddenRead } from "@/lib/shop/shop-board";
import { shopPageOf } from "@/lib/shop/paging";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: SHOP_COPY.page.title,
};

/** The Back link's and the page turner's one button string: StepNav's outline button, finger-sized on a touch screen. */
const OUTLINE_LINK = cn(buttonVariants({ variant: "outline" }), "inline-flex coarse:min-h-11");

/** The footer's frame, as wide as the page's own box (the contact page's frame, widened). */
const FOOTER_FRAME = "mx-auto max-w-[100rem] px-8 pb-8 max-shell:px-4 max-shell:pb-6 [@media(max-height:500px)]:px-4";

/**
 * The Community Board Shop's View all page, `/shop` (Phase 21, D-16, D-18; UI-SPEC § C): every board in the Shop, fifty
 * to a page in the Shop's own order, as a grid of the home shelf's cards — two a row on a phone (sketch 024),
 * up to ten on a big screen. Open to everyone, signed in or not: there is no sign-in gate here, and `proxy.ts` protects
 * nothing.
 *
 * A page number that is not a whole number of at least 1 reads as page 1; one past the end goes to the last page, so a
 * shaper never meets an error for a page number. The order is the database's, page by page — never re-sorted here.
 *
 * The founder's Hidden boards (quick 261213-363, the founder's ruling of 2026-12-13): at the foot of every /shop page, after
 * the page turner, and at `/shop#hidden`, the boards he hid stand on the Shop's own cards, each opening the normal preview
 * with Unhide in its footer. The section is the founder's alone: it is drawn only when the server says he is looking
 * (`readHiddenShopBoards` answers null for everyone else, so their page carries none of it), and it is never part of the
 * Shop's count or paging — the hidden boards come from their own read.
 */
export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const page = shopPageOf(params.page);
  const [read, hidden] = await Promise.all([readShopPage(page), readHiddenShopBoards()]);
  // Past the last page: to the last one (the read has already landed there). Outside any try/catch, because `redirect`
  // works by throwing.
  if (read.ok && page > read.page) redirect(`/shop?page=${read.page}`);

  return (
    <main data-shop-page className="min-h-0 flex-1 overflow-y-auto bg-surf-ground">
      <div className="mx-auto max-w-[100rem] px-8 pt-16 pb-16 max-shell:px-4 max-shell:pt-6 max-shell:pb-8 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:pt-2 [@media(max-height:500px)]:pb-8">
        <Link href="/" aria-label={SHOP_COPY.page.backLabel} data-shop-back className={cn(OUTLINE_LINK, "mb-6")}>
          <ArrowLeftIcon aria-hidden="true" />
          {SHOP_COPY.page.back}
        </Link>
        <h1 className="text-3xl max-shell:text-xl leading-[1.2] font-display text-surf-ink uppercase tracking-architectural font-extrabold">
          {SHOP_COPY.heading}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-surf-ink">{SHOP_COPY.page.line}</p>
        {!read.ok ? (
          <p data-shop-error className={cn("mt-6 max-shell:mt-4", SHOP_LINE_CLASS)}>
            {SHOP_COPY.error}
          </p>
        ) : read.cards.length === 0 ? (
          <p data-shop-empty className={cn("mt-6 max-shell:mt-4", SHOP_LINE_CLASS)}>
            {SHOP_COPY.empty}
          </p>
        ) : (
          <>
            <ShopBoards cards={read.cards} viewer={read.viewer} layout="page" />
            {read.pages > 1 && <PageTurner page={read.page} pages={read.pages} />}
          </>
        )}
        {hidden !== null && <HiddenBoards read={hidden} />}
      </div>
      <div className={FOOTER_FRAME}>
        <SiteFooter className="mt-0" />
      </div>
    </main>
  );
}

/**
 * The founder's Hidden boards section (quick 261213-363): a faint hairline sets it apart from the Shop, its heading one step
 * below the page's own in the same family, one lead line, then the hidden boards on the Shop's own cards — or the empty
 * line, so he always knows where it lives, or the Shop's own error line when the read fails.
 */
function HiddenBoards({ read }: { read: ShopHiddenRead }) {
  return (
    <section
      id="hidden"
      data-shop-hidden
      aria-labelledby="shop-hidden-heading"
      className="mt-12 border-t border-surf-line-faint pt-8 max-shell:mt-8 max-shell:pt-6"
    >
      <h2
        id="shop-hidden-heading"
        className="font-display text-xl leading-[1.2] font-extrabold tracking-architectural text-surf-ink uppercase max-shell:text-base"
      >
        {SHOP_COPY.hidden.heading}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-surf-ink">{SHOP_COPY.hidden.lead}</p>
      {!read.ok ? (
        <p data-shop-hidden-error className={cn("mt-6 max-shell:mt-4", SHOP_LINE_CLASS)}>
          {SHOP_COPY.error}
        </p>
      ) : read.cards.length === 0 ? (
        <p data-shop-hidden-empty className={cn("mt-6 max-shell:mt-4", SHOP_LINE_CLASS)}>
          {SHOP_COPY.hidden.empty}
        </p>
      ) : (
        <ShopBoards cards={read.cards} viewer={read.viewer} layout="hidden" />
      )}
    </section>
  );
}

/** `Previous · Page n of m · Next`, a dead end drawn dimmed and not pressable (UI-SPEC § C). */
function PageTurner({ page, pages }: { page: number; pages: number }) {
  const deadEnd = cn(OUTLINE_LINK, "pointer-events-none opacity-50");
  return (
    <nav data-shop-pager aria-label={SHOP_COPY.page.pagesLabel} className="mt-8 flex items-center justify-center gap-3">
      {page > 1 ? (
        <Link href={`/shop?page=${page - 1}`} aria-label={SHOP_COPY.page.previousLabel} data-shop-previous className={OUTLINE_LINK}>
          <ArrowLeftIcon aria-hidden="true" />
          {SHOP_COPY.page.previous}
        </Link>
      ) : (
        <span role="link" aria-disabled="true" aria-label={SHOP_COPY.page.previousLabel} data-shop-previous className={deadEnd}>
          <ArrowLeftIcon aria-hidden="true" />
          {SHOP_COPY.page.previous}
        </span>
      )}
      <span data-shop-page-of className="text-xs font-semibold whitespace-nowrap text-surf-ink-muted">
        {SHOP_COPY.page.pageOf(page, pages)}
      </span>
      {page < pages ? (
        <Link href={`/shop?page=${page + 1}`} aria-label={SHOP_COPY.page.nextLabel} data-shop-next className={OUTLINE_LINK}>
          {SHOP_COPY.page.next}
          <ArrowRightIcon aria-hidden="true" />
        </Link>
      ) : (
        <span role="link" aria-disabled="true" aria-label={SHOP_COPY.page.nextLabel} data-shop-next className={deadEnd}>
          {SHOP_COPY.page.next}
          <ArrowRightIcon aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
