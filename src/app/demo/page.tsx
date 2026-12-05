import type { Metadata } from "next";
import { DemoPlayground } from "@/components/demo-playground";

export const metadata: Metadata = {
  title: "Live split-screen demo | OrderNFlow",
  description: "Order as a guest and cook it on a live kitchen screen — right in your browser, no signup needed.",
};

export default function DemoPage() {
  return <DemoPlayground />;
}
