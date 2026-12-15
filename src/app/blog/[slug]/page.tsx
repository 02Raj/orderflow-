import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { coverForPost, blogPath, blogPosts, findBlogPost } from "@/lib/blog";
import { restaurantMarketPath, restaurantMarkets } from "@/lib/restaurant-markets";
import { SITE_URL } from "@/lib/site";

type ArticleParams = { params: Promise<{ slug: string }> };

const author = { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "OrderNFlow", url: `${SITE_URL}/` };
const signupHref = `${(process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "")}/signup`;
const dateLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const dynamicParams = false;

export function generateStaticParams() {
  return blogPosts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: ArticleParams): Promise<Metadata> {
  const post = findBlogPost((await params).slug);
  if (!post) notFound();
  const { description } = post;
  const title = post.seoTitle ?? post.title;
  const canonical = `${SITE_URL}${blogPath(post.slug)}`;
  const cover = coverForPost(post);
  const socialImage = { url: cover.src, width: cover.width, height: cover.height, alt: cover.alt };
  return {
    title: `${title} | OrderNFlow`,
    description,
    keywords: post.keywords,
    alternates: { canonical },
    openGraph: {
      type: "article", siteName: "OrderNFlow", url: canonical, title, description, section: post.category, images: [socialImage],
      publishedTime: post.publishedAt, modifiedTime: post.updatedAt, tags: post.keywords,
    },
    twitter: { card: "summary_large_image", title, description, images: [socialImage] },
  };
}

export default async function ArticlePage({ params }: ArticleParams) {
  const post = findBlogPost((await params).slug);
  if (!post) notFound();
  const canonical = `${SITE_URL}${blogPath(post.slug)}`;
  const cover = coverForPost(post);
  const restaurantMarket = restaurantMarkets.find(({ guideSlug }) => guideSlug === post.slug);
  const related = post.related.flatMap((slug) => {
    const guide = findBlogPost(slug);
    return guide ? [guide] : [];
  });
  const breadcrumbs = [
    { name: "Home", item: SITE_URL },
    { name: "Blog", item: `${SITE_URL}/blog` },
    { name: post.title, item: canonical },
  ];
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${canonical}#article`,
        url: canonical,
        mainEntityOfPage: canonical,
        headline: post.title,
        description: post.description,
        abstract: post.quickAnswer,
        articleSection: post.category,
        keywords: post.keywords.join(", "),
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
        image: cover.src,
        inLanguage: "en",
        author,
        publisher: author,
        isPartOf: { "@type": "Blog", "@id": `${SITE_URL}/blog#blog`, url: `${SITE_URL}/blog` },
      },
      ...(post.faqs?.length
        ? [{
            "@type": "FAQPage",
            "@id": `${canonical}#faq`,
            mainEntity: post.faqs.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
          }]
        : []),
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbs.map((crumb, i) => ({ "@type": "ListItem", position: i + 1, ...crumb })),
      },
    ],
  };

  return (
    <main className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 sm:pb-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 pt-8 text-sm text-[var(--ink-soft)]">
        <Link href="/" className="hover:underline">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/blog" className="hover:underline">Blog</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="truncate">{post.title}</span>
      </nav>

      <article className="mt-7">
        <header className="border-b border-[var(--rule)] pb-8 sm:pb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.13em] text-[var(--chili-dark)]">{post.category}</p>
          <h1 className="display mt-3 max-w-4xl text-4xl leading-tight tracking-tight sm:text-6xl">{post.title}</h1>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-[var(--ink-soft)] sm:text-xl">{post.intro}</p>
          <p className="mt-5 text-sm">
            <span className="font-semibold">By OrderNFlow</span>
            <span className="text-[var(--ink-soft)]">
              {" · "}Updated <time dateTime={post.updatedAt}>{dateLabel(post.updatedAt)}</time>
            </span>
          </p>
        </header>

        {post.cover && (
          <Image
            src={cover.src}
            alt={cover.alt}
            width={cover.width}
            height={cover.height}
            sizes="(min-width: 1152px) 1152px, 100vw"
            loading="eager"
            fetchPriority="high"
            unoptimized
            className="mt-8 aspect-[3/2] w-full rounded-2xl object-cover object-[center_25%] sm:aspect-[2/1] lg:aspect-[16/7]"
          />
        )}

        <section aria-labelledby="quick-answer" className="mt-8 max-w-3xl rounded-xl border border-[var(--rule)] border-l-4 border-l-[var(--chili)] bg-[var(--ticket)] p-5 sm:mt-10 sm:p-6">
          <h2 id="quick-answer" className="text-xs font-semibold uppercase tracking-[0.13em] text-[var(--chili-dark)]">Quick answer</h2>
          <p className="mt-2 text-base leading-7 sm:text-lg">{post.quickAnswer}</p>
        </section>

        <div className="mt-8 grid gap-8 sm:mt-11 lg:grid-cols-[14rem_minmax(0,44rem)] lg:gap-12">
          <nav aria-label="On this page" className="self-start rounded-xl border border-[var(--rule)] bg-[var(--ticket)] p-4 lg:sticky lg:top-6">
            <p className="text-sm font-semibold">On this page</p>
            <ul className="mt-3 space-y-2 text-sm leading-snug text-[var(--ink-soft)]">
              {post.sections.map((section, i) => (
                <li key={section.title}><a href={`#section-${i + 1}`} className="underline-offset-2 hover:underline">{section.title}</a></li>
              ))}
            </ul>
          </nav>
          <div className="space-y-8">
            {post.sections.map((section, i) => (
              <section key={section.title} aria-labelledby={`section-${i + 1}`}>
                <h2 id={`section-${i + 1}`} className="display scroll-mt-6 text-2xl leading-tight sm:text-3xl">{section.title}</h2>
                {section.paragraphs.map((paragraph) => <p key={paragraph} className="mt-3 leading-7">{paragraph}</p>)}
                {section.checklist && (
                  <ul className="mt-4 list-disc space-y-2 rounded-xl border border-[var(--rule)] bg-[var(--ticket)] py-4 pe-5 ps-9 leading-relaxed">
                    {section.checklist.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                )}
              </section>
            ))}
            {post.faqs && post.faqs.length > 0 && (
              <section aria-labelledby="faq-heading">
                <h2 id="faq-heading" className="display text-2xl leading-tight sm:text-3xl">Frequently asked questions</h2>
                <div className="mt-3 divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
                  {post.faqs.map(({ q, a }) => (
                    <details key={q} className="py-1">
                      <summary className="cursor-pointer py-3 font-semibold">{q}</summary>
                      <p className="pb-4 leading-7 text-[var(--ink-soft)]">{a}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
            {post.sources && (
              <section aria-labelledby="sources-heading">
                <h2 id="sources-heading" className="display text-2xl">Further reading</h2>
                <ul className="mt-3 space-y-2">
                  {post.sources.map((source) => (
                    <li key={source.url}><a href={source.url} className="text-[var(--chili-dark)] underline underline-offset-4">{source.label}</a></li>
                  ))}
                </ul>
              </section>
            )}
            <aside className="rounded-xl bg-[var(--board)] p-5 text-[var(--ticket)] sm:p-7">
              <h2 className="display text-2xl">See a guest order reach the kitchen</h2>
              <p className="mt-2 text-sm leading-6 text-[#e1d3c6]">
                QR ordering, a kitchen display and split bills in any browser. US$29 per location per month, 0% commission, 45-day free trial.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/demo" className="btn bg-[var(--ticket)] text-[var(--ink)]">Open the live demo</Link>
                <Link href={signupHref} className="btn border border-[var(--ticket)]">Start 45-day free trial</Link>
              </div>
              <p className="mt-4 text-sm">
                {restaurantMarket && (
                  <>
                    <Link href={restaurantMarketPath(restaurantMarket.slug)} className="underline underline-offset-4">
                      QR ordering for {restaurantMarket.label} restaurants
                    </Link>
                    {" · "}
                  </>
                )}
                <Link href="/#compare" className="underline underline-offset-4">Compare with Toast, Square, Foodics and GloriaFood</Link>
                {" · "}
                <Link href="/#pricing" className="underline underline-offset-4">View pricing</Link>
              </p>
            </aside>
          </div>
        </div>
      </article>

      <section className="mt-12 border-t border-[var(--rule)] pt-6 sm:mt-16" aria-labelledby="related-guides">
        <h2 id="related-guides" className="display text-2xl">Related guides</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {related.map((guide) => (
            <li key={guide.slug}>
              <Link href={blogPath(guide.slug)} className="flex h-full items-center justify-between gap-3 rounded-xl border border-[var(--rule)] bg-[var(--ticket)] p-4 font-semibold underline-offset-4 hover:underline">
                {guide.title}<span aria-hidden="true" className="text-[var(--chili-dark)]">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
