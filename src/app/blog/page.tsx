import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BLOG_UPDATED_AT, coverForPost, blogPath, blogPosts } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";

const title = "Restaurant Ordering & Kitchen Guides | OrderNFlow Blog";
const description =
  "Practical guides for restaurants and cafés in the US, UK, UAE, Europe, Canada and Australia on QR ordering, kitchen displays, VAT, allergens and choosing a POS.";
const canonical = `${SITE_URL}/blog`;
const indexCover = coverForPost(blogPosts[0]);
const image = { url: indexCover.src, width: indexCover.width, height: indexCover.height, alt: indexCover.alt };

export const metadata: Metadata = {
  title,
  description,
  keywords: ["restaurant blog", "QR ordering guide", "kitchen display system", "restaurant POS comparison", "restaurant VAT", "menu allergens"],
  alternates: { canonical },
  openGraph: { type: "website", siteName: "OrderNFlow", url: canonical, title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "Blog",
  "@id": `${canonical}#blog`,
  url: canonical,
  name: "OrderNFlow restaurant ordering guides",
  description,
  inLanguage: "en",
  dateModified: BLOG_UPDATED_AT,
  publisher: { "@id": `${SITE_URL}/#organization` },
  blogPost: blogPosts.map((post) => ({
    "@type": "BlogPosting",
    "@id": `${SITE_URL}${blogPath(post.slug)}#article`,
    url: `${SITE_URL}${blogPath(post.slug)}`,
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
  })),
};

export default function BlogPage() {
  const [featured, ...guides] = blogPosts;
  const featuredCover = coverForPost(featured);
  return (
    <main className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 sm:pb-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <div className="pb-7 pt-9 sm:pb-9 sm:pt-13">
        <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-sm text-[var(--ink-soft)]">
          <Link href="/" className="hover:underline">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Blog</span>
        </nav>
        <h1 className="display max-w-3xl text-4xl leading-tight tracking-tight sm:text-6xl">Restaurant ordering guides</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--ink-soft)] sm:text-lg">
          Practical advice for café and restaurant teams setting up table ordering, running the kitchen and choosing the right software.
        </p>
      </div>

      <article className="grid overflow-hidden rounded-2xl bg-[var(--board)] text-[var(--ticket)] md:grid-cols-[1.1fr_0.9fr]">
        <div className="relative aspect-[16/10] md:aspect-auto md:min-h-[22rem]">
          <Image fill src={featuredCover.src} alt={featuredCover.alt} loading="eager" fetchPriority="high" unoptimized
            sizes="(min-width: 1152px) 600px, (min-width: 768px) 53vw, 100vw" className="object-cover object-center" />
        </div>
        <div className="flex flex-col items-start justify-center p-6 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.13em] text-[#f0af9d]">{featured.category}</p>
          <h2 className="display mt-3 text-3xl leading-tight sm:text-4xl">
            <Link href={blogPath(featured.slug)} className="underline-offset-4 hover:underline">{featured.title}</Link>
          </h2>
          <p className="mt-3 max-w-lg text-base leading-relaxed text-[#e1d3c6]">{featured.description}</p>
          <Link href={blogPath(featured.slug)} className="btn mt-6 bg-[var(--ticket)] text-[var(--ink)]" aria-label={`Read: ${featured.title}`}>
            Read the guide <span aria-hidden="true">→</span>
          </Link>
        </div>
      </article>

      <section className="mt-12 sm:mt-15" aria-labelledby="guides-heading">
        <h2 id="guides-heading" className="display text-3xl tracking-tight">More guides</h2>
        <ul className="mt-5 grid gap-x-10 border-t border-[var(--rule)] sm:grid-cols-2">
          {guides.map((post) => (
            <li key={post.slug} className="border-b border-[var(--rule)]">
              <Link href={blogPath(post.slug)} className="group flex h-full items-start justify-between gap-4 rounded-sm py-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--chili)]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.11em] text-[var(--chili-dark)]">{post.category}</p>
                  <h3 className="display mt-2 text-xl leading-snug sm:text-2xl">
                    <span className="underline-offset-4 group-hover:underline">{post.title}</span>
                  </h3>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--ink-soft)]">{post.description}</p>
                </div>
                <span aria-hidden="true" className="mt-6 shrink-0 text-lg text-[var(--chili-dark)]">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
