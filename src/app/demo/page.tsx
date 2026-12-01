import type { Metadata } from "next";
import { PublicDemo } from "@/components/public-demo";

export const metadata: Metadata = { title: "Live QR ordering demo | OrderNFlow" };

export default function DemoPage() {
  return <PublicDemo />;
}
