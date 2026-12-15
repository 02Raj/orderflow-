import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLink } from "@/components/brand";
import { Icons } from "@/components/icons";
import { SiteFooter } from "@/components/legal";
import { MarketingShowcase } from "@/components/marketing-showcase";
import { RegionPicker } from "@/components/region-picker";
import { LocalPriceHint, SavingsCalculator } from "@/components/savings-calculator";
import { ServicePreview } from "@/components/service-preview";
import { BILLING_INTERVALS, BILLING_PRICES, YEARLY_SAVINGS } from "@/lib/billing-prices";
import { blogPath, blogPosts } from "@/lib/blog";
import { PAYMENTS_ENABLED } from "@/lib/payments";
import { restaurantLanguageAlternates, restaurantMarketPath, restaurantMarkets, servedCountries } from "@/lib/restaurant-markets";
import { MAIL, SITE_URL } from "@/lib/site";

const title = "QR Table Ordering & Kitchen Display | OrderNFlow";
const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
const loginHref = `${APP_ORIGIN}/login`;
const signupHref = `${APP_ORIGIN}/signup`;
const description =
  "Take QR table, waiter and pickup orders on one live kitchen display. Browser-based restaurant software, 0% order commission and a 45-day free trial.";
const canonical = `${SITE_URL}/`;
const socialImage = { url: "/ordernflow-logo.jpg", alt: "OrderNFlow" };

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical, languages: restaurantLanguageAlternates },
  openGraph: { title, description, url: canonical, type: "website", siteName: "OrderNFlow", images: [socialImage] },
  twitter: { card: "summary_large_image", title, description, images: [socialImage] },
};

const featureList = [
  "QR code table ordering",
  "Waiter ordering from a phone",
  "Online pickup ordering with pickup numbers",
  "Kitchen display system (KDS) with stations",
  "Split bills equally or by item",
  "Tips, discounts and table transfers",
  "VAT, GST and sales tax receipts with service charge and municipality fee",
  "14-allergen menus with kitchen alerts",
  "Staff PIN switching and table status grid",
  "Z-report with cash drawer count",
  "Multi-branch and 30+ country presets",
];

const trustPoints = ["No credit card", "0% order commission", "Works in any browser", "Ready in 5 mins"];

const venueExamples = [
  { kind: "Espresso bar", city: "Melbourne", tax: "AUD · GST" },
  { kind: "Gastro-pub", city: "London", tax: "GBP · VAT" },
  { kind: "Neighbourhood pub", city: "Dublin", tax: "EUR · VAT" },
  { kind: "Bakery café", city: "Berlin", tax: "EUR · MwSt" },
  { kind: "Terrace café", city: "Dubai", tax: "AED · VAT" },
  { kind: "Brunch café", city: "Toronto", tax: "CAD · HST" },
  { kind: "Slice shop", city: "New York", tax: "USD · Sales tax" },
  { kind: "Food truck", city: "Auckland", tax: "NZD · GST" },
];

const globalCapabilities: { icon: ReactNode; title: string; copy: string }[] = [
  {
    icon: <Icons.globe size={20} />,
    title: "Your currency",
    copy: "Menus, bills and reports in your local currency, with presets for 30+ countries at signup.",
  },
  {
    icon: <Icons.receipt size={20} />,
    title: "Your tax rules",
    copy: "VAT, GST or sales tax, plus service charge, Dubai municipality fee and per-dish rates. Receipts print your tax number and “TAX INVOICE”.",
  },
  {
    icon: <Icons.clock size={20} />,
    title: "Your timezone",
    copy: "Tickets, timers and business-day reports follow your venue's local clock and closing hours.",
  },
  {
    icon: <Icons.device size={20} />,
    title: "Your devices",
    copy: "Any tablet, laptop, Android phone or smart-TV browser. Screens reconnect on their own when Wi-Fi drops.",
  },
];

const serviceTools: { icon: ReactNode; title: string; copy: string; tag?: string }[] = [
  {
    icon: <Icons.alert size={20} />,
    title: "Allergens guests can see",
    copy: "Declare the 14 regulated allergens per dish. Guests mark their allergy and see warnings before ordering, and the kitchen gets a loud alert on the ticket.",
    tag: "UK & Ireland",
  },
  {
    icon: <Icons.split size={20} />,
    title: "Split bills and tips",
    copy: "Split equally or by item, take part-payments until the balance hits zero, and offer 10/15/18/20% or custom tips.",
    tag: "US & Canada",
  },
  {
    icon: <Icons.receipt size={20} />,
    title: "Service charge and tax invoices",
    copy: "Service charge, Dubai's municipality fee and VAT on top, or UK 0% cold takeaway. Bills print your VAT or TRN number.",
    tag: "UAE & Europe",
  },
  {
    icon: <Icons.floor size={20} />,
    title: "Live table grid",
    copy: "See free, occupied, waiting-on-kitchen and bill-requested tables in colour. Guests tap “Call staff” instead of waving.",
  },
  {
    icon: <Icons.kitchen size={20} />,
    title: "Kitchen rush tools",
    copy: "An all-day count like “6× Flat white” across open tickets, plus optional auto-print of new tickets on a browser kiosk.",
  },
  {
    icon: <Icons.staff size={20} />,
    title: "Shared tablet, quick PIN",
    copy: "Each team member switches in with a 4-digit PIN, so every order, discount and payment is logged to the right person.",
  },
  {
    icon: <Icons.coins size={20} />,
    title: "End-of-day Z-report",
    copy: "Opening float, counted cash vs expected, tips, discounts and voids on one printable page.",
  },
  {
    icon: <Icons.camera size={20} />,
    title: "Dish photos and upsells",
    copy: "Upload a photo from your phone (compressed for you), and suggest a side or drink at checkout.",
  },
  {
    icon: <Icons.star size={20} />,
    title: "Ratings after the meal",
    copy: "Guests rate their visit once served. Everyone gets your Google review link, and low ratings come to you privately.",
  },
];

const setupSteps = [
  {
    step: "01",
    title: "Paste your menu",
    copy: "Paste categories, dishes and prices in any currency. Add options, the 14 allergens and dish photos in minutes.",
  },
  {
    step: "02",
    title: "Print your table QR codes",
    copy: "Generate a unique QR per table, terrace or bar seat. Rotate any token in one click if needed.",
  },
  {
    step: "03",
    title: "Watch tickets land live",
    copy: "Open the kitchen board on any laptop, tablet or TV. Orders appear instantly with prep timers.",
  },
];

const roleCards: { icon: ReactNode; role: string; headline: string; copy: string }[] = [
  {
    icon: <Icons.phone size={20} />,
    role: "For Guests",
    headline: "Scan, customise, order",
    copy: "No app install and no waiting for a busy server just to add a second round of drinks.",
  },
  {
    icon: <Icons.kitchen size={20} />,
    role: "For Kitchen",
    headline: "Zero lost paper slips",
    copy: "Clear modifiers, guest allergy alerts, an all-day item count and colour-coded prep timers on any screen.",
  },
  {
    icon: <Icons.tables size={20} />,
    role: "For Floor Staff",
    headline: "Every table at a glance",
    copy: "A live table grid, bill requests from guests, split bills, tips and a quick PIN switch on shared tablets.",
  },
  {
    icon: <Icons.reports size={20} />,
    role: "For Owners",
    headline: "Close the day in minutes",
    copy: "Z-report with cash drawer count, discounts and tips, plus scoped staff logins and multi-branch reports.",
  },
];

// Competitor prices are as listed on each vendor's own pricing page (checked December 2026). Re-check before changing copy.
const comparisonRows = [
  {
    label: "OrderNFlow",
    pricing: `US$${BILLING_PRICES.monthly.amount}/month per location`,
    workflow: "Table QR, waiter orders, pickup and a kitchen screen in any browser. Keep your current card terminal and payment provider.",
    tags: ["0% commission", "Any browser", "No per-screen fees", "No contract"],
    highlight: true,
  },
  {
    label: "Toast (US)",
    pricing: "Point of Sale plan US$69/month, or US$0 with higher pay-as-you-go card rates",
    workflow: "Full restaurant POS with Toast hardware and Toast payment processing.",
    tags: ["POS + payments", "Toast hardware"],
    source: "https://pos.toasttab.com/pricing",
  },
  {
    label: "Square for Restaurants (US/UK/AU)",
    pricing: "Free plan available. Kitchen display priced separately on paid plans.",
    workflow: "Restaurant POS and payment processing, with kitchen displays on supported plans and devices.",
    tags: ["POS + payments", "KDS on paid plans"],
    source: "https://squareup.com/us/en/point-of-sale/restaurants/pricing",
  },
  {
    label: "SumUp POS Pro (UK/EU)",
    pricing: "From £49/month excl. VAT",
    workflow: "Point of sale tied to SumUp card readers and SumUp payments.",
    tags: ["POS + payments", "SumUp readers"],
    source: "https://sumup.com/en-gb/point-of-sale-overview/pos-pro/pricing",
  },
  {
    label: "Lightspeed Restaurant (UK/EU)",
    pricing: "Paid plans. See Lightspeed for current UK pricing and contract terms.",
    workflow: "Full restaurant POS with table management, typically set up with Lightspeed Payments.",
    tags: ["Full POS", "Sales-led setup"],
    source: "https://www.lightspeedhq.com/uk/pos/restaurant/pricing/",
  },
  {
    label: "Foodics (UAE/GCC)",
    pricing: "Starter from AED 199/month, billed annually. Hardware quoted separately.",
    workflow: "Cloud POS for GCC restaurants with an iPad-based setup and add-on modules.",
    tags: ["Annual billing", "Hardware quote"],
    source: "https://www.foodics.com/foodics-pricing-uae/",
  },
  {
    label: "GloriaFood",
    pricing: "Free ordering plan, optional paid features",
    workflow: "Online ordering widget. Switching to OrderNFlow? Paste your menu text and go live the same day, with no lock-in.",
    tags: ["Free plan", "Easy switch to OrderNFlow"],
    source: "https://www.gloriafood.com/pricing",
  },
];

const includedFeatures = [
  ["Table QR ordering", "Print a QR for each table. Guests order from their phone without downloading an app."],
  ["Waiter orders and pickup", "Staff can enter orders, and guests can order pickup from a shareable menu link."],
  ["Live kitchen display", "See new tickets, track prep with timers, and spot orders that need attention."],
  ["Menu, allergens and photos", "Import your menu, add options, declare the 14 allergens, upload dish photos and mark dishes sold out."],
  ["Tips, split bills and discounts", "Tip presets, split equally or by item, move a table, and audited discounts and comps."],
  ["Tax-ready receipts", "Service charge, municipality fee, mixed tax rates, your tax number and a printable bill."],
  ["Branch-specific staff access", "Give managers, floor staff, and kitchen staff their own logins."],
  ["Reports and end-of-day Z-report", "Sales, top dishes, CSV export, cash drawer reconciliation and private guest feedback."],
] as const;

const linkClass = "font-semibold text-[var(--ink)] underline";

const questions: [question: string, answer: ReactNode, plainAnswer?: string][] = [
  [
    "Does every guest have to scan a QR?",
    "No. Waiters can ring up orders from their phone using Floor mode, and pickup guests can order from a shareable link. Every path feeds the same kitchen screen.",
  ],
  [
    "Do I need to buy iPads or proprietary hardware?",
    "Never. OrderNFlow runs in any modern browser — use an existing laptop, Android tablet, iPad, phone or kitchen TV.",
  ],
  [
    "Will it work with my card terminal, cash or UPI?",
    "Yes. OrderNFlow handles ordering and kitchen dispatch, so you keep taking payment the way you do today — card terminal, contactless, EFTPOS, cash or UPI.",
  ],
  [
    "Do you take a percentage cut of my orders?",
    "No. OrderNFlow charges a flat subscription per location and takes no commission on orders. Your payment provider's own fees still apply.",
  ],
  [
    "Which countries, currencies and taxes are supported?",
    "Signup includes presets for 30+ countries — including the US, UK, eurozone, India, Australia, UAE and Japan — that set currency, timezone and a VAT, GST or sales-tax rate, inclusive or exclusive. Check the preset against how you price and tax your own menu. In countries with certified-till laws, such as Germany, France, Italy and Saudi Arabia, use OrderNFlow for ordering, the kitchen and bills alongside your certified till.",
  ],
  [
    "Can guests split the bill and leave a tip?",
    "Yes. Staff can split a table equally or by item and take part-payments until the balance is zero. Tip presets (10, 15, 18 or 20%, or a custom amount) appear at checkout and when settling, and you can switch tips off in Settings.",
  ],
  [
    "Does it handle service charge, VAT and the Dubai municipality fee?",
    "Yes. Set a service charge (table orders only), a municipality fee and whether tax applies to those fees, plus per-dish rates for mixed menus such as UK cold takeaway or German food and drinks. Bills show each line and print your tax number. Confirm the setup with your accountant, because rules differ by country and by whether a service charge is optional.",
  ],
  [
    "How are allergens shown to guests?",
    "You declare the 14 regulated allergens for each dish. Guests see them before ordering, can mark their own allergy, and the kitchen ticket shows a clear alert. Dishes you haven't declared show “please ask staff”. You stay responsible for the accuracy of your allergen information.",
  ],
  [
    "Is OrderNFlow GDPR-friendly? Do you offer a DPA?",
    <>
      Yes. You stay the controller of your guests&apos; data and OrderNFlow acts as your processor. Read our{" "}
      <Link className={linkClass} href="/dpa">
        Data Processing Agreement
      </Link>
      ,{" "}
      <Link className={linkClass} href="/privacy">
        privacy policy
      </Link>{" "}
      and{" "}
      <Link className={linkClass} href="/security">
        security overview
      </Link>
      .
    </>,
    "Yes. You stay the controller of your guests' data and OrderNFlow acts as your processor. Our Data Processing Agreement, privacy policy and security overview are published on this site.",
  ],
  [
    "What happens if the Wi-Fi drops during service?",
    "Kitchen and floor screens reconnect automatically and fall back to polling, so tickets catch up as soon as the connection returns. New orders need a connection, so keep a phone hotspot handy as a backup.",
  ],
  [
    "Can I manage more than one branch?",
    "Yes. Add branches from your owner account and switch between them. Each location keeps its own menu, QR codes, staff, currency, tax and reports.",
  ],
  [
    "What happens during and after the 45-day free trial?",
    "You get full access to QR ordering, the kitchen display, staff logins and reports for 45 days with no card required. Subscribe only if it saves time during real service.",
  ],
  [
    "How fast can I go live?",
    "Most venues are ready in about 5 minutes: create a venue, paste your menu, print a table QR and send a test ticket before service.",
  ],
];

const siteSchema = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "OrderNFlow", url: `${SITE_URL}/`, publisher: { "@id": `${SITE_URL}/#organization` } },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "OrderNFlow",
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icon-512.png`,
      email: MAIL.hello,
      areaServed: servedCountries.map((name) => ({ "@type": "Country", name })),
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: "OrderNFlow",
      url: `${SITE_URL}/`,
      description,
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Restaurant POS",
      operatingSystem: "Web browser",
      inLanguage: "en",
      areaServed: servedCountries.map((name) => ({ "@type": "Country", name })),
      publisher: { "@id": `${SITE_URL}/#organization` },
      featureList,
      offers: BILLING_INTERVALS.map((interval) => ({
        "@type": "Offer",
        name: `${BILLING_PRICES[interval].name} plan`,
        price: String(BILLING_PRICES[interval].amount),
        priceCurrency: "USD",
        url: `${SITE_URL}/#pricing`,
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: BILLING_PRICES[interval].amount,
          priceCurrency: "USD",
          unitCode: interval === "monthly" ? "MON" : "ANN",
          referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: interval === "monthly" ? "MON" : "ANN" },
        },
      })),
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: questions.flatMap(([question, answer, plainAnswer]) => {
        const text = typeof answer === "string" ? answer : plainAnswer;
        return text ? [{ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text } }] : [];
      }),
    },
  ],
};

function SectionIntro({ eyebrow, title, copy, center = false }: { eyebrow: string; title: string; copy?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--chili-dark)]">{eyebrow}</p>
      <h2 className="display mt-2 text-3xl tracking-tight sm:text-4xl">{title}</h2>
      {copy && <p className="mt-3 text-base leading-7 text-[var(--ink-soft)]">{copy}</p>}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen text-[var(--ink)]">
      {/* Announcement bar */}
      <div className="bg-[var(--chili-dark)] px-4 py-2 text-center text-xs font-medium text-[var(--ticket)]">
        45-day free trial · No hardware lock-in · 0% per-order commission{" "}
        <Link href={signupHref} className="ml-1.5 font-semibold underline">
          Start free →
        </Link>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--rule)] bg-[var(--paper)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <BrandLink />
          <nav
            aria-label="Site"
            className="order-3 -mx-1 flex w-full gap-4 overflow-x-auto px-1 text-sm font-medium text-[var(--ink-soft)] sm:order-none sm:w-auto lg:gap-7"
          >
            <a className="shrink-0 py-1.5 hover:text-[var(--ink)]" href="#features">
              Product tour
            </a>
            <a className="shrink-0 py-1.5 hover:text-[var(--ink)]" href="#toolkit">
              Features
            </a>
            <a className="shrink-0 py-1.5 hover:text-[var(--ink)]" href="#savings">
              Savings
            </a>
            <a className="shrink-0 py-1.5 hover:text-[var(--ink)]" href="#compare">
              Compare
            </a>
            <a className="shrink-0 py-1.5 hover:text-[var(--ink)]" href="#pricing">
              Pricing
            </a>
            <a className="shrink-0 py-1.5 hover:text-[var(--ink)]" href="#faq">
              FAQ
            </a>
            <Link className="shrink-0 py-1.5 hover:text-[var(--ink)]" href="/blog">
              Blog
            </Link>
          </nav>
          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            <Link href={loginHref} className="py-2 text-sm font-semibold hover:underline">
              Sign in
            </Link>
            <Link href={signupHref} className="btn btn-chili min-h-10 px-4">
              Start 45-day trial
            </Link>
          </div>
        </div>
      </header>

      <main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteSchema).replace(/</g, "\\u003c") }} />
        {/* Hero */}
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12 lg:px-8 lg:py-18">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[var(--rule)] bg-[var(--ticket)] px-3 py-1 text-xs font-semibold text-[var(--chili-dark)]">
              <span className="h-2 w-2 rounded-full bg-[var(--sage)]" aria-hidden="true" />
              QR ordering &amp; kitchen display · 30+ countries
            </p>
            <h1 className="display mt-5 max-w-xl text-5xl leading-[1.02] tracking-tight sm:text-6xl xl:text-[68px]">
              Serve every order <span className="text-[var(--chili)]">on time.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-7 text-[var(--ink-soft)]">
              A browser restaurant POS with QR code table ordering: table, waiter and pickup orders land on one kitchen display system (KDS) — in your currency, with your local tax, on the devices you already own.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={signupHref} className="btn btn-chili min-h-12 px-6 text-base">
                Start 45-day free trial
              </Link>
              <Link href="/demo" className="btn btn-ghost min-h-12 px-5 text-base">
                Try live demo
              </Link>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-[var(--ink)]">
              {trustPoints.map((point) => (
                <li key={point} className="flex items-center gap-1.5">
                  <Icons.check size={16} className="text-[var(--sage)]" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-7 border-t border-[var(--rule)] pt-5">
              <p className="mb-2.5 text-xs text-[var(--ink-soft)]">See prices, tax and tickets the way your venue would:</p>
              <RegionPicker />
            </div>
          </div>
          <ServicePreview />
        </section>

        {/* Global venues */}
        <section aria-labelledby="global-heading" className="border-y border-[var(--rule)] bg-[var(--ticket)]/70 py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--chili-dark)]">Built for hospitality everywhere</p>
                <h2 id="global-heading" className="display mt-2 text-3xl tracking-tight sm:text-4xl">
                  Menus, orders and bills in your local currency
                </h2>
              </div>
              <ul className="flex flex-wrap gap-2" aria-label="Example venues">
                {venueExamples.map((v) => (
                  <li
                    key={v.city}
                    className="rounded-full border border-[var(--rule)] bg-[var(--paper)]/70 px-3.5 py-1.5 text-xs text-[var(--ink-soft)] sm:text-sm"
                  >
                    <span className="font-semibold text-[var(--ink)]">
                      {v.city} {v.kind.toLowerCase()}
                    </span>{" "}
                    · {v.tax}
                  </li>
                ))}
              </ul>
            </div>

            <nav aria-label="Restaurant ordering by region" className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-[var(--chili-dark)] underline underline-offset-4">
              {restaurantMarkets.map(({ slug, label }) => (
                <Link key={slug} href={restaurantMarketPath(slug)}>QR ordering for {label} restaurants</Link>
              ))}
            </nav>

            <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--rule)] sm:grid-cols-2 lg:grid-cols-4">
              {globalCapabilities.map((c) => (
                <div key={c.title} className="bg-[var(--ticket)] p-6">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--paper-2)] text-[var(--chili-dark)]">
                    {c.icon}
                  </span>
                  <h3 className="display mt-4 text-xl">{c.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-[var(--ink-soft)]">{c.copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3-step setup */}
        <section id="workflow" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <SectionIntro
            center
            eyebrow="From signup to your first ticket"
            title="Live before your next service."
            copy="Connect your tables, floor team and kitchen pass without hardware contracts or per-order fees."
          />
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {setupSteps.map((item) => (
              <li key={item.step} className="card p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ink)] text-xs font-bold text-[var(--ticket)]">
                  {item.step}
                </span>
                <h3 className="display mt-4 text-xl">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">{item.copy}</p>
              </li>
            ))}
          </ol>
          <figure className="mt-8 overflow-hidden rounded-[1.75rem] border border-[var(--rule)] bg-[var(--board)] text-[var(--ticket)] shadow-[var(--shadow)]">
            <div className="relative aspect-[4/3] sm:aspect-[2/1] lg:aspect-[21/9]">
              <Image
                fill
                src="https://ik.imagekit.io/jxydeskzlm/table-to-kitchen.webp"
                alt="Illustrative café scene: a server carries a dish while a chef checks a tablet at the kitchen pass"
                sizes="(min-width: 1280px) 1216px, 100vw"
                unoptimized
                className="object-cover object-[60%_center] sm:object-[center_30%]"
              />
            </div>
            <figcaption className="flex flex-col gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#edb39f]">Made for real service</p>
                <p className="display mt-1 text-2xl sm:text-3xl">From the table to the kitchen pass.</p>
              </div>
              <Link href="/demo" className="btn shrink-0 border border-[#6e5a4d] bg-[#211b16] text-[var(--ticket)] hover:border-[#edb39f]">
                Try the live demo <Icons.arrowRight size={17} />
              </Link>
            </figcaption>
          </figure>
        </section>

        {/* Interactive Product Tour */}
        <section id="features" className="scroll-mt-20 border-y border-[var(--rule)] bg-[var(--paper-2)]/70 py-14 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionIntro
                eyebrow="Browser restaurant POS · Interactive tour"
                title="Every screen your restaurant needs, in one browser tab"
                copy="Click around: 86 a dish, bump a ticket, send a waiter order, or flip between tax-inclusive and tax-exclusive pricing."
              />
              <RegionPicker />
            </div>
            <div className="mt-8">
              <MarketingShowcase />
            </div>
          </div>
        </section>

        {/* Service toolkit */}
        <section id="toolkit" aria-labelledby="toolkit-heading" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--chili-dark)]">Built for the busy shift</p>
            <h2 id="toolkit-heading" className="display mt-2 text-3xl tracking-tight sm:text-4xl">The tools a café, pub or restaurant actually uses</h2>
            <p className="mt-3 text-base leading-7 text-[var(--ink-soft)]">
              No inventory modules, no payroll and no app to install. Just what helps you serve, get paid and close the day.
            </p>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {serviceTools.map((tool) => (
              <li key={tool.title} className="card flex flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--paper-2)] text-[var(--chili-dark)]">{tool.icon}</span>
                  {tool.tag ? <span className="rounded-full border border-[var(--rule)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-soft)]">{tool.tag}</span> : null}
                </div>
                <h3 className="display mt-4 text-xl">{tool.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-[var(--ink-soft)]">{tool.copy}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Savings */}
        <section id="savings" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <SectionIntro
            eyebrow="Flat price vs. commission"
            title="See what commission-free ordering keeps in your till"
            copy="Compare a flat price per location with the percentage you pay commission-based ordering apps today."
          />
          <div className="mt-8">
            <SavingsCalculator signupHref={signupHref} />
          </div>
        </section>

        {/* Roles */}
        <section className="border-t border-[var(--rule)] bg-[var(--ticket)]/50 py-14 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionIntro eyebrow="One system, every shift role" title="Designed for the whole floor — not just the register" />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {roleCards.map((item) => (
                <div key={item.role} className="card p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow)]">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ink)] text-[var(--ticket)]">{item.icon}</span>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[var(--chili-dark)]">{item.role}</p>
                  <h3 className="display mt-1.5 text-xl">{item.headline}</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">{item.copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Competitor Comparison */}
        <section id="compare" className="scroll-mt-20 border-t border-[var(--rule)] bg-[var(--paper-2)]/50 py-14 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionIntro
              center
              eyebrow="Choose the right setup for your venue"
              title="A Toast, Square, Foodics or GloriaFood alternative?"
              copy="How a browser-based ordering and kitchen setup compares with the POS systems cafés use in the US, UK, Europe, Canada, Australia and the UAE."
            />

            <div className="mt-10 overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--ticket)] shadow-[var(--shadow-sm)]">
              <div className="hidden border-b border-[var(--rule)] bg-[var(--paper)] px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[var(--ink-soft)] sm:grid sm:grid-cols-[0.9fr_1fr_1.3fr]">
                <span>Product</span>
                <span>Listed pricing</span>
                <span>Main workflow</span>
              </div>
              <div className="divide-y divide-[var(--rule)]">
                {comparisonRows.map((row) => (
                  <div
                    key={row.label}
                    className={`grid grid-cols-1 gap-2 px-5 py-5 text-sm sm:grid-cols-[0.9fr_1fr_1.3fr] sm:items-start sm:gap-4 ${
                      row.highlight ? "bg-[#f6efe2] sm:border-l-4 sm:border-l-[var(--chili)] sm:pl-4" : ""
                    }`}
                  >
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-[var(--ink)]">
                      {row.source ? (
                        <a className="underline decoration-[var(--rule)] underline-offset-4 hover:decoration-[var(--ink)]" href={row.source} rel="noopener noreferrer">
                          {row.label}
                        </a>
                      ) : (
                        row.label
                      )}
                      {row.highlight && <span className="rounded-full bg-[var(--chili)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">You are here</span>}
                    </p>
                    <p className="font-medium text-[var(--ink)]">{row.pricing}</p>
                    <div>
                      <p className="text-[var(--ink-soft)]">{row.workflow}</p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {row.tags.map((tag) => (
                          <li
                            key={tag}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              row.highlight ? "border-[#b3d4bf] bg-[#e3efe7] text-[#1e3d2e]" : "border-[var(--rule)] bg-white text-[var(--ink-soft)]"
                            }`}
                          >
                            {row.highlight && <Icons.check size={11} />}
                            {tag}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-3 text-sm text-[var(--ink-soft)]">US vendor listings checked December 1, 2026. Plans and fees may vary by country.</p>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 bg-[var(--board)] py-16 text-[var(--ticket)] sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-2 rounded-full border border-[#514438] bg-[#211b16] px-3 py-1 text-xs font-semibold text-[#edb39f]">
                  45-day free trial included · No card required
                </p>
                <h2 className="display mt-4 text-3xl tracking-tight sm:text-5xl">Zero-commission QR ordering and KDS in one flat plan.</h2>
                <p className="mt-3 text-base text-[#e4d7c5]">
                  Same features with monthly or yearly billing. Use the devices you already have and pay zero OrderNFlow commission on orders.
                </p>
              </div>
              <RegionPicker tone="dark" label="Show approx. in" />
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {BILLING_INTERVALS.map((interval) => {
                const price = BILLING_PRICES[interval];
                return (
                  <div key={interval} className={`rounded-2xl border p-6 ${interval === "yearly" ? "border-[var(--chili)] bg-[#231b15]" : "border-[#3a3129] bg-[#1c1713]"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold">{price.name}</h3>
                      {interval === "yearly" && <span className="rounded-full bg-[var(--chili)] px-3 py-1 text-xs font-semibold text-white">Save US${YEARLY_SAVINGS}</span>}
                    </div>
                    <p className="display mt-3 text-4xl">
                      US${price.amount}
                      <LocalPriceHint usd={price.amount} />
                    </p>
                    <p className="mt-1 text-sm text-[#e4d7c5]">Per location, billed every {price.period}.</p>
                    <div className="mt-5 border-t border-[#514438] pt-5">
                      <p className="text-sm font-semibold">What&apos;s included</p>
                      <ul className="mt-3 space-y-3 text-sm">
                        {includedFeatures.map(([feature, detail]) => (
                          <li key={feature} className="flex items-start gap-2.5">
                            <Icons.check size={16} className="mt-0.5 shrink-0 text-[#edb39f]" />
                            <div>
                              <p className="font-semibold">{feature}</p>
                              <p className="mt-0.5 leading-relaxed text-[#e4d7c5]">{detail}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-6 rounded-2xl border border-[#3a3129] bg-[#1c1713] p-6">
              <h3 className="display text-2xl">Multiple locations, one owner login</h3>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#e4d7c5]">
                Add branches — even in different countries — and switch between them from one account. Each location keeps its own menu, currency, tax, table QR codes, kitchen queue, staff access, reports and subscription.
              </p>
              <p className="mt-3 text-sm font-semibold">
                Two locations cost US${BILLING_PRICES.monthly.amount * 2}/month or US${BILLING_PRICES.yearly.amount * 2}/year when both use the same billing cycle.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link href={signupHref} className="btn btn-chili px-8 py-3 text-base">
                Start 45-day free trial
              </Link>
              <span className="text-xs text-[#c9b89a]">Billed in US$ · Local amounts are indicative</span>
            </div>
            {!PAYMENTS_ENABLED && <p className="mt-3 text-sm text-[#c9b89a]">Paid subscriptions open after early access.</p>}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
            <div>
              <h2 className="display text-3xl tracking-tight sm:text-4xl">Questions from owners worldwide</h2>
              <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
                Still unsure?{" "}
                <a className="font-semibold text-[var(--ink)] underline" href={`mailto:${MAIL.hello}`}>
                  Email our team
                </a>{" "}
                or browse the{" "}
                <Link className="font-semibold text-[var(--ink)] underline" href="/help">
                  help centre
                </Link>
                .
              </p>
              <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
                {[
                  { href: "/dpa", label: "DPA" },
                  { href: "/privacy", label: "Privacy" },
                  { href: "/security", label: "Security" },
                  { href: "/terms", label: "Terms" },
                ].map((l) => (
                  <Link key={l.href} href={l.href} className="inline-flex items-center gap-1 rounded-full border border-[var(--rule)] bg-[var(--ticket)] px-3 py-1.5 hover:border-[var(--ink-soft)]">
                    <Icons.shield size={13} className="text-[var(--sage)]" />
                    {l.label}
                  </Link>
                ))}
              </div>
            </div>
            <div className="divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
              {questions.map(([question, answer]) => (
                <details key={question} className="group py-1">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 font-semibold [&::-webkit-details-marker]:hidden">
                    {question}
                    <Icons.chevronDown size={18} className="shrink-0 text-[var(--ink-soft)] transition group-open:rotate-180" />
                  </summary>
                  <p className="pb-4 text-sm leading-6 text-[var(--ink-soft)]">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="blog-guides" className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-t border-[var(--rule)] pt-7">
            <h2 id="blog-guides" className="display text-3xl tracking-tight">Restaurant ordering guides</h2>
            <Link href="/blog" className="font-semibold text-[var(--chili-dark)] underline underline-offset-4">Browse the blog</Link>
          </div>
          <ul className="mt-4 grid gap-x-6 sm:grid-cols-3">
            {blogPosts.slice(0, 3).map(({ slug, title, description }) => (
              <li key={slug} className="border-b border-[var(--rule)] py-4">
                <h3 className="display text-xl leading-tight">
                  <Link href={blogPath(slug)} className="underline-offset-4 hover:underline">{title}</Link>
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)]">{description}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[var(--chili)] p-7 text-[var(--ticket)] sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="display text-3xl sm:text-4xl">Send your first kitchen ticket today</h2>
              <p className="mt-2 max-w-xl text-sm text-[#f8dcd8]">
                Start your 45-day free trial, print a table QR and watch a live ticket land on your kitchen screen — wherever you serve.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href={signupHref} className="btn bg-[var(--ticket)] px-6 py-3 text-[var(--ink)]">
                Start 45-day free trial
              </Link>
              <Link href="/demo" className="btn border border-[var(--ticket)] px-5 py-3 text-[var(--ticket)]">
                Open the live demo
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
