import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/legal";
import { MAIL, SITE_URL } from "@/lib/site";

const title = "Setup and service help | OrderNFlow";
const description =
  "How to set up OrderNFlow for service: send a test ticket, take pickup orders, print kitchen tickets and bills, and keep working when the connection drops.";
const canonical = `${SITE_URL}/help`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical },
  openGraph: { type: "website", siteName: "OrderNFlow", url: canonical, title, description },
};

// One source for the visible answers and the FAQPage JSON-LD, so they never drift apart.
const topics: { q: string; steps?: string[]; a?: string }[] = [
  {
    q: "How do I send a test ticket?",
    steps: [
      "Paste dishes and prices in Menu. Open each dish that needs choices or extras and add its modifiers.",
      "Open Tables, select a table, and preview its guest menu. Print the QR after checking it from a phone.",
      "Open the kitchen board on the device you use during service. Send one test ticket and accept it there.",
    ],
  },
  {
    q: "How do I take pickup orders?",
    a: "In Settings, turn on Online pickup and copy the link to your site or social profile. Guests follow the pickup number on their phone and pay at the counter. Staff can open the pickup display from Floor.",
  },
  {
    q: "How do I print tickets or bills?",
    a: "Connect the printer to the device first and confirm it appears in the browser print dialog. Print a test kitchen ticket or table bill. Select your printer’s paper width in the print settings.",
  },
  {
    q: "What should we do when the connection drops?",
    a: "Take new orders on paper while the kitchen screen shows a sync delay. For a digital ticket with a pending confirmation, check with the kitchen and use Retry same ticket after reconnecting. Compare paper tickets with the recovered digital queue before preparing the same order again.",
  },
];

const structuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${canonical}#faq`,
  url: canonical,
  mainEntity: topics.map(({ q, a, steps }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a ?? steps?.map((step, i) => `${i + 1}. ${step}`).join(" ") },
  })),
};

export default function HelpPage() {
  return <>
    <main className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <Link href="/" className="text-sm font-semibold underline">OrderNFlow</Link>
      <h1 className="display mt-4 text-4xl">Set up for service</h1>
      <div className="mt-8 space-y-5">
        {topics.map(({ q, a, steps }) => (
          <section key={q} className="card space-y-3 p-5">
            <h2 className="display text-2xl">{q}</h2>
            {steps && (
              <ol className="list-decimal space-y-2 pl-5 text-sm">
                {steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
            )}
            {a && <p className="text-sm">{a}</p>}
            {steps && <Link href="/demo" className="inline-block text-sm font-semibold underline">Try the live demo</Link>}
          </section>
        ))}
      </div>
      <a href={`mailto:${MAIL.hello}`} className="mt-7 inline-block text-sm font-semibold underline">Email support</a>
    </main>
    <SiteFooter />
  </>;
}
