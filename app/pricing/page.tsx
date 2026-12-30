import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PricingView, type PricingFaqLink, type PricingToRead } from "@/components/pricing/pricing-view";
import { SiteFooter } from "@/components/site-footer";
import { resolveEarlyUser, resolvePaidPrice } from "@/lib/early-user-server";
import { resolveEntitlements } from "@/lib/entitlements-server";
import { TIER_NAMES, type TierId } from "@/lib/entitlements/tier-table";
import { NOT_FOUND_COPY } from "@/lib/error-pages/copy";
import { FAQ_LINKS, FAQ_ROUTE } from "@/lib/faq/faq-links";
import { resolveLaunchNotice } from "@/lib/launch-day-server";
import { LAUNCH_COPY } from "@/lib/launch/launch-copy";
import type { LaunchNotice } from "@/lib/launch/launch-day";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { buildPricingModel, type PricingModel } from "@/lib/pricing/pricing-model";

/**
 * The page's own column, wider than the Contact page's because three cards stand side by side in it. The footer's frame
 * is the same width, so its faint rule lines up with the cards.
 */
const COLUMN = "mx-auto max-w-[1080px] px-8 max-shell:px-4 [@media(max-height:500px)]:px-4";

/**
 * The `/pricing` page (Phase 27, BILL-01): the three plans side by side, what each costs by the month and by the year, and
 * a full table of what each one has. Open to anyone, signed in or not; `proxy.ts` protects nothing.
 *
 * It exists only once charging starts. With the go-live switch off or at interim (and always on a Preview deployment)
 * the page answers exactly as an address that does not exist: the app's own not-found page under the not-found page's own
 * title, so the live site shows no sign of it. The server decides that on every visit, from the same answer every other
 * check reads; the browser is never asked.
 *
 * Nothing here types a plan's name, a price or what a plan has. All of it is worked out from the tier table
 * (`buildPricingModel`), so the page, the lock windows and Stripe can never disagree. The words are in
 * `lib/pricing/pricing-copy.ts`.
 *
 * A signed-in shaper sees Your plan on their own plan's card. A visitor sees none, and nor does a shaper whose plan could
 * not be read just now: a wrong mark would be worse than no mark.
 *
 * An early user (Phase 30: a shaper who had an account before launch day) is also handed their own view: the free
 * month's end while they are on it, and, while half price can still be started, what the paid plans cost them. A
 * shaper who pays for a plan sees on its card what it really charges them. The server works both out from the account's
 * own record (`lib/early-user-server.ts`), and the pricing model turns them into one rule: every price here is what the
 * server would charge this shaper today. For everyone else both are null and the page is exactly what it was. When what
 * a shaper pays can't be told just now, the page shows the usual prices and promises no half price.
 *
 * **Before plans start (Phase 31, D-07, D-13).** While plans are off or at interim and a launch day is set, the page opens
 * to be read, so the thank-you email can link to it. It is the same page from the same tier table, with three things
 * changed: a line above the plans says when they start and that nothing can be bought, a line under it says who is an
 * early user and what they get, and each paid card says its start day where its button will be. It is drawn for nobody:
 * the server asks nothing about the reader's plan, price or early user's reward, so a signed-in shaper is sent the
 * visitor's page. Once the day has passed with plans still off, the same lines name no day. With no launch day, or a
 * mistyped one, the page is "not found" as before.
 *
 * So there are three roads, and the server picks one on every visit: plans on, the ordinary page; plans not on with a
 * launch day, the page to be read; otherwise not found. Plans on is asked first and wins, so on launch day the page
 * becomes the ordinary one by itself. The launch day decides words only. Whether a plan can be bought is the go-live
 * switch's alone (`lib/launch/closed-until-launch.test.ts`).
 */

/** The link under the plans to the questions and answers, on both forms of the page. That page is open whenever this one is (D-10). */
const FAQ_LINK: PricingFaqLink = { href: FAQ_ROUTE, words: FAQ_LINKS.link };

/** The three lines of the page to be read, as plain words, or null when there is no launch day to say. */
function wordsToRead(notice: LaunchNotice): PricingToRead | null {
  const starts = LAUNCH_COPY.pricing.starts(notice);
  const offer = LAUNCH_COPY.pricing.offer(notice, TIER_NAMES);
  const cardStarts = LAUNCH_COPY.pricing.cardStarts(notice);
  return starts === null || offer === null || cardStarts === null ? null : { starts, offer, cardStarts };
}

export async function generateMetadata(): Promise<Metadata> {
  const { entitlements } = await resolveEntitlements();
  const open = entitlements.live || wordsToRead(await resolveLaunchNotice()) !== null;
  return { title: open ? PRICING_COPY.pageTitle : NOT_FOUND_COPY.pageTitle };
}

/** The page's frame: the headline, the lead, everything under them, and the footer. The same for both forms of the page. */
function PricingFrame({ model, currentTier, toRead }: { model: PricingModel; currentTier: TierId | null; toRead?: PricingToRead }) {
  return (
    <main data-pricing-page className="min-h-0 flex-1 overflow-y-auto bg-surf-ground">
      <div className={`${COLUMN} pt-16 pb-16 max-shell:pt-6 max-shell:pb-8 [@media(max-height:500px)]:pt-4 [@media(max-height:500px)]:pb-8`}>
        <h1 className="font-display text-3xl leading-[1.2] font-extrabold tracking-architectural text-surf-ink uppercase max-shell:text-xl">
          {PRICING_COPY.headline}
        </h1>
        <p className="mt-2 max-w-[56ch] text-base text-surf-ink-muted">{PRICING_COPY.lead}</p>
        <PricingView model={model} currentTier={currentTier} faq={FAQ_LINK} toRead={toRead} />
      </div>
      <div className={`${COLUMN} pb-8 max-shell:pb-6`}>
        <SiteFooter className="mt-0" />
      </div>
    </main>
  );
}

export default async function PricingPage() {
  const { entitlements, signedIn, unreadable } = await resolveEntitlements();
  // Plans not on, and a launch day set: the page can be read and nothing more. Plans on is asked first, and wins.
  const toRead = entitlements.live ? null : wordsToRead(await resolveLaunchNotice());
  // Built for nobody, and nobody's plan is marked: what the reader holds, pays or is owed is never asked on this road.
  if (toRead !== null) return <PricingFrame model={buildPricingModel()} currentTier={null} toRead={toRead} />;
  // Plans not on and no launch day to say: the page does not exist, for anyone.
  if (!entitlements.live) notFound();
  const [early, paid] = await Promise.all([resolveEarlyUser(), resolvePaidPrice()]);
  const model = buildPricingModel(undefined, undefined, paid === "unknown" ? undefined : { early, paid });
  return <PricingFrame model={model} currentTier={signedIn && !unreadable ? entitlements.tier : null} />;
}
