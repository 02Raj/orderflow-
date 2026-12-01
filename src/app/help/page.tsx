import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/legal";
import { MAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Setup and service help | OrderNFlow" };

export default function HelpPage() {
  return <>
    <main className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
      <Link href="/" className="text-sm font-semibold underline">OrderNFlow</Link>
      <h1 className="display mt-4 text-4xl">Set up for service</h1>
      <div className="mt-8 space-y-5">
        <section className="card space-y-3 p-5">
          <h2 className="display text-2xl">Send a test ticket</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>Paste dishes and prices in Menu. Open each dish that needs choices or extras and add its modifiers.</li>
            <li>Open Tables, select a table, and preview its guest menu. Print the QR after checking it from a phone.</li>
            <li>Open the kitchen board on the device you use during service. Send one test ticket and accept it there.</li>
          </ol>
          <Link href="/demo" className="inline-block text-sm font-semibold underline">Try the live demo</Link>
        </section>
        <section className="card space-y-2 p-5">
          <h2 className="display text-2xl">Take pickup orders</h2>
          <p className="text-sm">In Settings, turn on Online pickup and copy the link to your site or social profile. Guests follow the pickup number on their phone and pay at the counter. Staff can open the pickup display from Floor.</p>
        </section>
        <section className="card space-y-2 p-5">
          <h2 className="display text-2xl">Print tickets or bills</h2>
          <p className="text-sm">Connect the printer to the device first and confirm it appears in the browser print dialog. Print a test kitchen ticket or table bill. Select your printer’s paper width in the print settings.</p>
        </section>
        <section className="card space-y-2 p-5">
          <h2 className="display text-2xl">When the connection drops</h2>
          <p className="text-sm">Take new orders on paper while the kitchen screen shows a sync delay. For a digital ticket with a pending confirmation, check with the kitchen and use Retry same ticket after reconnecting. Compare paper tickets with the recovered digital queue before preparing the same order again.</p>
        </section>
      </div>
      <a href={`mailto:${MAIL.hello}`} className="mt-7 inline-block text-sm font-semibold underline">Email support</a>
    </main>
    <SiteFooter />
  </>;
}
