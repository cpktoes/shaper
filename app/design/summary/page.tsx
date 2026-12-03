import type { Metadata } from "next";
import { OrderFormPages } from "@/components/summary/order-form-pages";

export const metadata: Metadata = {
  title: "Board Order Form — Shaper Assistant",
  description: "The whole board design on one printable order form.",
};

export default function BoardSummaryPage() {
  return <OrderFormPages />;
}
