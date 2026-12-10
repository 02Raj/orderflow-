import { LegalLayout } from "@/components/legal";
import { MAIL } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy — OrderNFlow",
  description: "Free trial, subscription cancellation, and refund terms for OrderNFlow.",
};

export default function RefundPage() {
  return (
    <LegalLayout kicker="Billing & Legal" title="Refund & Cancellation Policy" updated="10 December 2026">
      <p>
        OrderNFlow subscriptions are billed through our Merchant of Record, <strong>Dodo Payments</strong>,
        which handles payment processing, applicable taxes, invoices, and refund settlement worldwide.
      </p>

      <h2 className="display pt-4 text-2xl">45-Day Free Trial</h2>
      <p>
        Every new venue receives a 45-day free trial with full access and no credit card required.
        If you do not subscribe before the trial ends, you are not charged.
      </p>

      <h2 className="display pt-4 text-2xl">Cancellation</h2>
      <p>
        You may cancel your monthly (US$29/month per location) or yearly (US$290/year per location)
        subscription at any time from <strong>Settings → Manage billing</strong>. Cancellation stops
        future renewals while keeping your venue active until the end of the current paid billing period.
      </p>

      <h2 className="display pt-4 text-2xl">Refund Eligibility</h2>
      <p>
        Because OrderNFlow offers a 45-day free trial before any payment is required, subscription
        charges are generally non-refundable once a billing period begins. However, we will gladly
        issue a full refund if you contact us within <strong>14 days</strong> of a charge for:
      </p>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>An accidental duplicate charge or billing error.</li>
        <li>A first-time subscription charge where you forgot to cancel and have not used the service during that paid period.</li>
        <li>Unresolved technical issues on our side that prevented normal service operation.</li>
      </ul>

      <h2 className="display pt-4 text-2xl">How to Request a Refund</h2>
      <p>
        Email{" "}
        <a className="underline" href={`mailto:${MAIL.hello}`}>
          {MAIL.hello}
        </a>{" "}
        with your venue email and invoice or subscription ID. Approved refunds are processed back to
        your original payment method via Dodo Payments within 5–10 business days.
      </p>

      <p>
        See also our{" "}
        <Link href="/terms" className="underline">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline">
          Privacy Policy
        </Link>
        .
      </p>
    </LegalLayout>
  );
}
