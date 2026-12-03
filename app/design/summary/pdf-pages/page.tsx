import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderFormPages } from "@/components/summary/order-form-pages";

/**
 * A temporary, development-only preview of the order form's printed pages (quick 261202-v6c, P-07): the open board's pages
 * drawn from the description the PDF is made from, with a Print PDF button, beside today's SUMMARY. It answers "not found"
 * in a production build, and is deleted when SUMMARY itself shows these pages (plan 07).
 */
export const metadata: Metadata = {
  title: "Order form pages (preview) — Shaper Assistant",
  robots: { index: false, follow: false },
};

export default function OrderFormPagesPreview() {
  // The literal property access, so Next replaces it with "production" on a real deploy.
  if (process.env.NODE_ENV === "production") notFound();
  return <OrderFormPages />;
}
