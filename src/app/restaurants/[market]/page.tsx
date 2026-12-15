import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandLink } from "@/components/brand";
import { SiteFooter } from "@/components/legal";
import { blogPath } from "@/lib/blog";
import { MONTHLY_RESTAURANT_PRICE, restaurantLanguageAlternates, restaurantMarketPath, restaurantMarkets } from "@/lib/restaurant-markets";
import { SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ market: string }> };

const appOrigin = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
const signupHref = `${appOrigin}/signup`;
const socialImage = { url: "/ordernflow-logo.jpg", alt: "OrderNFlow" };

export const dynamicParams = false;

export function generateStaticParams() {
  return restaurantMarkets.map(({ slug }) => ({ market: slug }));
}

async function getMarket(params: Props["params"]) {
  const { market } = await params;
  return restaurantMarkets.find(({ slug }) => slug === market) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, title, description, locale } = await getMarket(params);
  const canonical = `${SITE_URL}${restaurantMarketPath(slug)}`;
  return {
    title,
    description,
    alternates: { canonical, languages: restaurantLanguageAlternates },
    openGraph: { title, description, url: canonical, locale, type: "website", siteName: "OrderNFlow", images: [socialImage] },
    twitter: { card: "summary_large_image", title, description, images: [socialImage] },
  };
}

export default async function RestaurantMarketPage({ params }: Props) {
  const market = await getMarket(params);
  const canonical = `${SITE_URL}${restaurantMarketPath(market.slug)}`;
  const areaServed = market.countries.map((name) => ({ "@type": "Country", name }));
  const pageSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: market.heading,
        description: market.description,
        inLanguage: market.language,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#software` },
        spatialCoverage: areaServed,
        breadcrumb: { "@id": `${canonical}#breadcrumb` },
        mainEntity: { "@id": `${canonical}#faq` },
      },
      {
        "@type": "Service",
        "@id": `${canonical}#service`,
        name: `QR ordering and kitchen display for ${market.label} restaurants`,
        serviceType: "Restaurant QR ordering and kitchen display software",
        provider: { "@id": `${SITE_URL}/#organization` },
        areaServed,
        url: canonical,
      },
      {
        "@type": "FAQPage",
        "@id": `${canonical}#faq`,
        mainEntity: market.questions.map(({ question, answer }) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "OrderNFlow", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: `${market.label} restaurants`, item: canonical },
        ],
      },
    ],
  };

  return (
    <>
      <header className="border-b border-[var(--rule)] bg-[var(--ticket)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <BrandLink />
          <nav aria-label="Site" className="flex items-center gap-5 text-sm font-semibold">
            <Link href="/#pricing" className="hover:underline">Pricing</Link>
            <Link href="/help" className="hover:underline">Setup help</Link>
          </nav>
        </div>
      </header>

      <main lang={market.language}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageSchema).replace(/</g, "\\u003c") }} />
        <section className="border-b border-[var(--rule)] bg-[var(--ticket)]">
          <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-20">
            <h1 className="display max-w-3xl text-4xl leading-tight tracking-tight sm:text-6xl">{market.heading}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-[var(--ink-soft)]">{market.intro}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/demo" className="btn btn-ink">Try the live demo</Link>
              <Link href={signupHref} className="btn btn-chili">Start your free trial</Link>
            </div>
            <p className="mt-4 text-sm font-medium text-[var(--ink-soft)]">
              45-day trial with no credit card. {MONTHLY_RESTAURANT_PRICE} per location. 0% order commission.
            </p>
          </div>
        </section>

        <section aria-labelledby="workflow" className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <h2 id="workflow" className="display max-w-2xl text-3xl sm:text-4xl">{market.workflowHeading}</h2>
          <ol className="mt-6 grid list-decimal gap-4 pl-5 md:grid-cols-3 md:gap-8">
            {market.steps.map(({ title, copy }) => (
              <li key={title} className="card py-5 pl-3 pr-5 marker:font-semibold marker:text-[var(--chili-dark)]">
                <h3 className="display text-xl">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">{copy}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="questions" className="mx-auto max-w-6xl px-5 pb-12 sm:px-8 sm:pb-16">
          <h2 id="questions" className="display text-3xl">Common questions</h2>
          <dl className="mt-5 max-w-3xl divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
            {market.questions.map(({ question, answer }) => (
              <div key={question} className="py-4">
                <dt className="font-semibold">{question}</dt>
                <dd className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">{answer}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-[var(--chili-dark)] underline underline-offset-4">
            <Link href={blogPath(market.guideSlug)}>{market.guideLabel}</Link>
            <Link href="/#pricing">Compare monthly and yearly pricing</Link>
          </div>
        </section>

        <nav aria-label="Restaurant regions" className="border-t border-[var(--rule)]">
          <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-3 px-5 py-5 text-sm font-semibold sm:px-8">
            <Link href="/" className="hover:underline">Worldwide</Link>
            {restaurantMarkets.map(({ slug, label }) => (
              <Link key={slug} href={restaurantMarketPath(slug)} aria-current={slug === market.slug ? "page" : undefined} className="hover:underline aria-[current=page]:text-[var(--chili-dark)]">{label}</Link>
            ))}
          </div>
        </nav>
      </main>
      <SiteFooter />
    </>
  );
}
