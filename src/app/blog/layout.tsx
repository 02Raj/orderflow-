import type { ReactNode } from "react";
import Link from "next/link";
import { BrandLink } from "@/components/brand";
import { SiteFooter } from "@/components/legal";

export default function BlogLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b border-[var(--rule)] bg-[var(--ticket)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-8">
          <BrandLink />
          <nav aria-label="Site" className="flex flex-wrap items-center gap-4 text-sm font-semibold sm:gap-6">
            <Link href="/#toolkit" className="hover:underline">Features</Link>
            <Link href="/#pricing" className="hover:underline">Pricing</Link>
            <Link href="/blog" className="text-[var(--chili-dark)] hover:underline">Blog</Link>
            <Link href="/demo" className="btn btn-ink">Try the demo</Link>
          </nav>
        </div>
      </header>
      {children}
      <SiteFooter />
    </>
  );
}
