import type { Metadata } from "next";
import Link from "next/link";
import { BrandLink } from "@/components/brand";
import { SiteFooter } from "@/components/legal";
import { MarketingShowcase } from "@/components/marketing-showcase";
import { ServicePreview } from "@/components/service-preview";
import { BILLING_INTERVALS, BILLING_PRICES, YEARLY_SAVINGS } from "@/lib/billing-prices";
import { PAYMENTS_ENABLED } from "@/lib/payments";
import { MAIL, SITE_URL } from "@/lib/site";

const title = "OrderNFlow | Serve every order on time — QR Ordering & Browser KDS";
const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
const loginHref = `${APP_ORIGIN}/login`;
const signupHref = `${APP_ORIGIN}/signup`;
const description =
  "Browser POS and live kitchen display for independent cafés and restaurants worldwide. Guests scan a table QR, kitchen sees the ticket immediately. No hardware contracts.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: SITE_URL },
  openGraph: { title, description, url: SITE_URL, type: "website", siteName: "OrderNFlow" },
};

const heroMetrics = [
  ["45 days", "Free trial, no card"],
  ["$0", "Proprietary hardware"],
  ["0%", "Per-order commission"],
] as const;

const venueTypes = [
  "Coffee Shops",
  "Craft Breweries",
  "Food Trucks",
  "Independent Bistros",
  "Rooftop Bars",
  "Cloud Kitchens",
  "Artisan Bakeries",
  "Pop-up Kitchens",
];

const setupSteps = [
  {
    step: "01",
    title: "Paste your menu",
    copy: "Paste categories, dish names, and prices. Add any choices or extras before sharing your menu.",
  },
  {
    step: "02",
    title: "Print your table QR codes",
    copy: "Generate unique QR codes per table or patio area. Rotate any token in one click if needed.",
  },
  {
    step: "03",
    title: "Watch tickets land live",
    copy: "Open the Kitchen Board on any laptop, tablet, or TV. Orders appear in real time with prep timers.",
  },
];

const visibilityCards = [
  {
    tone: "bg-[#cfe3d6]/55 border-[#b3d4bf]",
    eyebrow: "Kitchen Display",
    title: "Keep every ticket moving",
    copy: "Color-coded timers alert your cooks before an order runs late, from New to Firing to Pass.",
  },
  {
    tone: "bg-[#f3e3b6]/60 border-[#e2cb8b]",
    eyebrow: "Guest QR Menu",
    title: "Guests scan & order in seconds",
    copy: "Works in any smartphone browser with zero app downloads, modifiers, and allergy notes.",
  },
  {
    tone: "bg-[#f3d0c8]/55 border-[#e4b3a8]",
    eyebrow: "Live Analytics",
    title: "Know your rush hours",
    copy: "See ticket counts, average order value, top dishes, and recorded payments. Export sales and tax summaries to CSV.",
  },
];

const speedFeatures = [
  ["Table QR Ordering", "Print a unique code per table. Guests browse, customize modifiers, and send directly to the kitchen."],
  ["Live Kitchen Board", "See new tickets and running prep timers on the kitchen screen."],
  ["Waiter & Floor Mode", "Prefer table service? Staff can ring up orders from any phone into the exact same queue."],
  ["Menu Import & Sold-Out Controls", "Paste your menu and mark sold-out dishes during service."],
  ["Currency & Tax Settings", "Choose a locale and configure a venue-wide inclusive or exclusive tax rate."],
];

const roleCards = [
  {
    role: "For Guests",
    headline: "Scan, customize, order",
    copy: "No app install, no waiting for a busy server just to add a second round of drinks.",
  },
  {
    role: "For Kitchen",
    headline: "Zero lost paper slips",
    copy: "Clear dish modifiers, allergy callouts, and color-coded prep timers on any screen.",
  },
  {
    role: "For Floor Staff",
    headline: "Dine-in + takeaway synced",
    copy: "Take table orders on a phone, manage pickup numbers, and see ready dishes at a glance.",
  },
  {
    role: "For Owners",
    headline: "Flat price, multi-branch",
    copy: "Run one café or switch between multiple locations with scoped staff logins and CSV reports.",
  },
];

const comparisonRows = [
  {
    label: "OrderNFlow",
    pricing: `US$${BILLING_PRICES.monthly.amount}/month per location`,
    workflow: "Table QR, waiter orders, pickup and a kitchen screen in your browser. Keep your current payment setup.",
  },
  {
    label: "Fresh KDS",
    pricing: "Essentials from US$20/month per screen",
    workflow: "Kitchen display app for iOS and Android that connects to supported ordering systems.",
    source: "https://www.fresh.technology/",
  },
  {
    label: "GloriaFood",
    pricing: "Free ordering plan, optional paid features",
    workflow: "Dine-in QR, pickup and delivery ordering with a website widget.",
    source: "https://www.gloriafood.com/pricing",
  },
  {
    label: "Square for Restaurants",
    pricing: "US Free plan available. Square KDS is priced separately on paid plans.",
    workflow: "Restaurant POS and payment processing, with kitchen displays on supported plans and devices.",
    source: "https://squareup.com/us/en/point-of-sale/restaurants/pricing",
  },
];

const includedFeatures = [
  ["Table QR ordering", "Print a QR for each table. Guests order from their phone without downloading an app."],
  ["Waiter orders and pickup", "Staff can enter orders, and guests can order pickup from a shareable menu link."],
  ["Live kitchen display", "See new tickets, track prep with timers, and spot orders that need attention."],
  ["Menu and sold-out controls", "Import your menu, add modifiers, and mark dishes sold out during service."],
  ["Branch-specific staff access", "Give managers, floor staff, and kitchen staff their own logins."],
  ["Reports and local tax settings", "View sales and top dishes, export CSVs, and configure local currency and tax display."],
] as const;

const questions = [
  [
    "Does every guest have to scan a QR?",
    "No. Waiters can ring up orders from their phone using Floor mode. Both paths feed the exact same kitchen screen.",
  ],
  [
    "Do I need to buy iPads or proprietary hardware?",
    "Never. OrderNFlow runs inside any modern browser — use an existing laptop, Android tablet, iPad, or kitchen TV.",
  ],
  [
    "Do you take a percentage cut of my orders?",
    "OrderNFlow charges a flat subscription per location and takes no commission on orders. Your existing payment setup stays in place.",
  ],
  [
    "Do I have to replace my card terminal or till?",
    "Keep taking payment the way you do today (cash, card machine, or UPI). OrderNFlow powers ordering and kitchen dispatch.",
  ],
  [
    "What happens during and after the 45-day free trial?",
    "You get full access to QR ordering, Kitchen Display, staff logins, and reports for 45 days with no card required. Subscribe only if it saves time during real service.",
  ],
  [
    "Can I use it outside the US?",
    "Yes. Venue setup includes currency, timezone, and venue-wide tax presets. Check the preset against the way you price and tax your own menu.",
  ],
  [
    "Can I manage more than one restaurant branch?",
    "Yes. Use Manage locations from your owner account to add branches and switch between them while keeping menus, QRs, and staff separate.",
  ],
  [
    "How fast can I go live?",
    "Create a venue, paste your menu, and open a table QR to send a test ticket before service.",
  ],
];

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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <BrandLink />
          <nav
            aria-label="Site"
            className="order-3 flex w-full flex-wrap items-center gap-4 text-sm font-medium text-[var(--ink-soft)] sm:order-none sm:w-auto lg:gap-7"
          >
            <a className="py-1.5 hover:text-[var(--ink)]" href="#workflow">
              How it works
            </a>
            <a className="py-1.5 hover:text-[var(--ink)]" href="#features">
              Features
            </a>
            <a className="py-1.5 hover:text-[var(--ink)]" href="#compare">
              Compare
            </a>
            <a className="py-1.5 hover:text-[var(--ink)]" href="#pricing">
              Pricing
            </a>
            <a className="py-1.5 hover:text-[var(--ink)]" href="#faq">
              FAQ
            </a>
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
        {/* Hero */}
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12 lg:px-8 lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[var(--rule)] bg-[var(--ticket)] px-3 py-1 text-xs font-semibold text-[var(--chili-dark)]">
              <span className="h-2 w-2 rounded-full bg-[var(--sage)]" aria-hidden="true" />
              QR ordering &amp; kitchen display
            </p>
            <h1 className="display mt-5 max-w-xl text-5xl leading-[1.02] tracking-tight sm:text-6xl xl:text-[68px]">
              Serve every order <span className="text-[var(--chili)]">on time.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-7 text-[var(--ink-soft)]">
              Guests scan a table QR or order with a waiter. Tickets stream straight to your kitchen screen with timers, modifiers, and local tax — using devices you already own.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/signup" className="btn btn-chili min-h-12 px-6 text-base">
                Start 45-day free trial
              </Link>
              <Link href="/demo" className="btn btn-ghost min-h-12 px-5 text-base">
                Try live demo
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {heroMetrics.map(([value, label]) => (
                <div key={label} className="rounded-xl border border-[var(--rule)] bg-[var(--ticket)]/80 px-3 py-2.5">
                  <p className="display text-xl font-bold text-[var(--ink)]">{value}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-soft)]">{label}</p>
                </div>
              ))}
            </div>
          </div>
          <ServicePreview />
        </section>

        {/* Venue types strip */}
        <section className="border-y border-[var(--rule)] bg-[var(--ticket)]/70 py-7">
          <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--ink-soft)]">
              Built for independent hospitality venues of all kinds
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {venueTypes.map((v) => (
                <span
                  key={v}
                  className="rounded-full border border-[var(--rule)] bg-[var(--paper)]/70 px-3.5 py-1.5 text-xs font-semibold text-[var(--ink)]/85 sm:text-sm"
                >
                  {v}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* 3-step setup + 3-card visibility section */}
        <section id="workflow" className="mx-auto max-w-7xl scroll-mt-16 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--chili-dark)]">
              From signup to your first ticket
            </p>
            <h2 className="display mt-2 text-3xl tracking-tight sm:text-5xl">
              Clear visibility today. Smarter service tomorrow.
            </h2>
            <p className="mt-3 text-base text-[var(--ink-soft)]">
              Connect your tables, floor team, and kitchen pass without expensive iPad contracts or per-order fees.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {setupSteps.map((item) => (
              <div key={item.step} className="card p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ink)] text-xs font-bold text-[var(--ticket)]">
                  {item.step}
                </span>
                <h3 className="display mt-4 text-xl">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">{item.copy}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {visibilityCards.map((c) => (
              <div key={c.title} className={`rounded-2xl border p-6 ${c.tone}`}>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-soft)]">
                  {c.eyebrow}
                </p>
                <h3 className="display mt-2 text-2xl">{c.title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-[var(--ink-soft)]">{c.copy}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Product Tour */}
        <section id="features" className="scroll-mt-16 border-y border-[var(--rule)] bg-[var(--paper-2)]/70 py-14 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--chili-dark)]">
                Interactive product tour
              </p>
              <h2 className="display mt-2 text-3xl tracking-tight sm:text-4xl">
                Every screen your restaurant needs, in one browser tab
              </h2>
              <p className="mt-2 text-base text-[var(--ink-soft)]">
                Switch tabs below to inspect how guests order, how cooks clear tickets, and how owners track daily tax and sales.
              </p>
            </div>

            <div className="mt-8">
              <MarketingShowcase />
            </div>

            {/* Speed & Live Kitchen Board mockup */}
            <div className="mt-14 grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--chili-dark)]">
                  Built for rush hour
                </p>
                <h3 className="display mt-2 text-3xl tracking-tight sm:text-4xl">
                  Boosting speed for kitchens of all kinds
                </h3>
                <dl className="mt-6 divide-y divide-[var(--rule)]">
                  {speedFeatures.map(([featureTitle, copy]) => (
                    <div key={featureTitle} className="py-3.5">
                      <dt className="font-semibold text-[var(--ink)]">{featureTitle}</dt>
                      <dd className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">{copy}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Kitchen Display Visual Mockup */}
              <div className="ticket-shadow rounded-2xl border border-[#3a3129] bg-[var(--board)] p-5 text-[var(--ticket)]">
                <div className="flex items-center justify-between border-b border-[#3a3129] pb-3 text-xs text-[#c9b89a]">
                  <span className="font-semibold text-white">Kitchen Board · Live Service</span>
                  <span>3 Active Tickets</span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-[var(--ticket)] p-3 text-[var(--ink)]">
                    <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2 text-xs font-bold">
                      <span>Table 2</span>
                      <span className="rounded bg-[#cfe3d6] px-1.5 py-0.5 text-[var(--sage)]">1:12</span>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs">
                      <li>1× Flat White (Oat)</li>
                      <li>2× Sourdough Toast</li>
                    </ul>
                    <div className="mt-3 rounded bg-[var(--sage)] py-1 text-center text-[11px] font-semibold text-white">
                      On Time
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--ticket)] p-3 text-[var(--ink)]">
                    <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2 text-xs font-bold">
                      <span>Table 5</span>
                      <span className="rounded bg-[#f3e3b6] px-1.5 py-0.5 text-[var(--ink)]">5:40</span>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs">
                      <li>2× Smash Burger</li>
                      <li className="text-[var(--chili-dark)]">• No pickles</li>
                      <li>1× Truffle Fries</li>
                    </ul>
                    <div className="mt-3 rounded bg-[var(--amber)] py-1 text-center text-[11px] font-semibold text-white">
                      Firing
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--ticket)] p-3 text-[var(--ink)]">
                    <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2 text-xs font-bold">
                      <span>Table 8</span>
                      <span className="rounded bg-[#f3d0c8] px-1.5 py-0.5 text-[var(--chili-dark)]">9:18</span>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs">
                      <li>1× Fish Pie</li>
                      <li className="text-[var(--chili-dark)]">• Sesame allergy</li>
                    </ul>
                    <div className="mt-3 rounded bg-[var(--chili)] py-1 text-center text-[11px] font-semibold text-white">
                      Rush
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Built for every role on shift */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--chili-dark)]">
              One system, every shift role
            </p>
            <h2 className="display mt-2 text-3xl tracking-tight sm:text-4xl">
              Designed for the whole floor — not just the register
            </h2>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {roleCards.map((item) => (
              <div key={item.role} className="card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--chili-dark)]">{item.role}</p>
                <h3 className="display mt-2 text-xl">{item.headline}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">{item.copy}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Competitor Comparison */}
        <section id="compare" className="scroll-mt-16 border-t border-[var(--rule)] bg-[var(--paper-2)]/50 py-14 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--chili-dark)]">
                Choose the right setup for your venue
              </p>
              <h2 className="display mt-2 text-3xl tracking-tight sm:text-4xl">
                Compare restaurant ordering tools
              </h2>
              <p className="mt-3 text-base text-[var(--ink-soft)]">
                See how a browser-based ordering and kitchen setup compares with a standalone kitchen display, online ordering, and a full POS.
              </p>
            </div>

            <div className="mt-10 overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--ticket)] shadow-[var(--shadow-sm)]">
              <div className="grid grid-cols-1 border-b border-[var(--rule)] bg-[var(--paper)] px-5 py-3.5 text-xs font-bold uppercase tracking-wider sm:grid-cols-[0.9fr_1.05fr_1.05fr]">
                <span className="text-[var(--ink-soft)]">Product</span>
                <span className="mt-1 text-[var(--ink-soft)] sm:mt-0">Listed pricing</span>
                <span className="mt-1 text-[var(--ink-soft)] sm:mt-0">Main workflow</span>
              </div>
              <div className="divide-y divide-[var(--rule)]">
                {comparisonRows.map((row) => (
                  <div key={row.label} className="grid grid-cols-1 gap-2 px-5 py-4 text-sm sm:grid-cols-[0.9fr_1.05fr_1.05fr] sm:items-center sm:gap-4">
                    <p className="font-semibold text-[var(--ink)]">{row.source ? <a className="underline" href={row.source}>{row.label}</a> : row.label}</p>
                    <p className="font-medium text-[var(--ink)]">{row.pricing}</p>
                    <p className="text-[var(--ink-soft)]">{row.workflow}</p>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-3 text-sm text-[var(--ink-soft)]">US vendor listings checked December 1, 2026. Plans and fees may vary by country.</p>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-16 bg-[var(--board)] py-16 text-[var(--ticket)] sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#514438] bg-[#211b16] px-3 py-1 text-xs font-semibold text-[#edb39f]">
                45-day free trial included · No card required
              </p>
              <h2 className="display mt-4 text-3xl tracking-tight sm:text-5xl">
                QR ordering and kitchen tools in one flat plan.
              </h2>
              <p className="mt-3 text-base text-[#e4d7c5]">
                Same features with monthly or yearly billing. Use the devices you already have and pay zero OrderNFlow commission on orders.
              </p>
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
                    <p className="display mt-3 text-4xl">US${price.amount}</p>
                    <p className="mt-1 text-sm text-[#e4d7c5]">Per location, billed every {price.period}.</p>
                    <div className="mt-5 border-t border-[#514438] pt-5">
                      <p className="text-sm font-semibold">What&apos;s included</p>
                      <ul className="mt-3 space-y-3 text-sm">
                        {includedFeatures.map(([feature, detail]) => (
                          <li key={feature} className="flex items-start gap-2.5">
                            <span aria-hidden="true" className="shrink-0 font-semibold text-[#edb39f]">✓</span>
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
                Add branches and switch between them from one account. Each location keeps its own menu, table QR codes, kitchen queue, staff access, reports, and subscription.
              </p>
              <p className="mt-3 text-sm font-semibold">
                Two locations cost US${BILLING_PRICES.monthly.amount * 2}/month or US${BILLING_PRICES.yearly.amount * 2}/year when both use the same billing cycle.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link href={signupHref} className="btn btn-chili px-8 py-3 text-base">
                Start 45-day free trial
              </Link>
              <span className="text-xs text-[#c9b89a]">Monthly or yearly billing</span>
            </div>
            {!PAYMENTS_ENABLED && <p className="mt-3 text-sm text-[#c9b89a]">Paid subscriptions open after early access.</p>}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-7xl scroll-mt-16 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-xl">
            <h2 className="display text-3xl tracking-tight sm:text-4xl">
              Got questions? We got answers.
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">
              Still unsure?{" "}
              <a className="font-semibold text-[var(--ink)] underline" href={`mailto:${MAIL.hello}`}>
                Email our team
              </a>
              .
            </p>
          </div>
          <div className="mt-8 grid gap-x-10 md:grid-cols-2">
            {questions.map(([question, answer]) => (
              <details key={question} className="border-b border-[var(--rule)] py-3.5">
                <summary className="cursor-pointer py-1 font-semibold">{question}</summary>
                <p className="pt-2 text-sm leading-6 text-[var(--ink-soft)]">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[var(--chili)] p-7 text-[var(--ticket)] sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="display text-3xl sm:text-4xl">Send your first kitchen ticket</h2>
              <p className="mt-2 max-w-xl text-sm text-[#f8dcd8]">
                Start your 45-day free trial, print table QRs, and test a live ticket on your kitchen screen today.
              </p>
            </div>
            <Link href={signupHref} className="btn shrink-0 bg-[var(--ticket)] px-6 py-3 text-[var(--ink)]">
              Start 45-day free trial
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
