"use client";

import { useState } from "react";

type TabId = "qr" | "kitchen" | "floor" | "reports";

const tabs: { id: TabId; label: string; tag: string }[] = [
  { id: "qr", label: "Guest QR Menu", tag: "Zero app download" },
  { id: "kitchen", label: "Kitchen Display", tag: "Real-time timers" },
  { id: "floor", label: "Floor & Takeaway", tag: "Waiter + pickup" },
  { id: "reports", label: "Reports & Tax", tag: "VAT / GST / Sales tax" },
];

export function MarketingShowcase() {
  const [active, setActive] = useState<TabId>("qr");

  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--rule)] bg-[var(--ticket)] p-4 shadow-[var(--shadow)] sm:p-6">
      <div
        role="tablist"
        aria-label="Product tour"
        className="flex flex-wrap gap-2 border-b border-[var(--rule)] pb-4"
      >
        {tabs.map((tab) => {
          const selected = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(tab.id)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-left text-xs font-semibold transition sm:text-sm ${
                selected
                  ? "bg-[var(--ink)] text-[var(--ticket)] shadow-sm"
                  : "bg-[var(--paper)] text-[var(--ink-soft)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`hidden rounded-full px-2 py-0.5 text-[10px] sm:inline-block ${
                  selected ? "bg-white/15 text-[var(--ticket)]" : "bg-[var(--ticket)] text-[var(--ink-soft)]"
                }`}
              >
                {tab.tag}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid items-center gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        {active === "qr" && (
          <>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--chili-dark)]">
                Table QR Ordering
              </p>
              <h3 className="display mt-2 text-2xl sm:text-3xl">
                Guests order in 20 seconds from their own phone.
              </h3>
              <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
                No app store install, no account creation. Guests scan the table QR, pick required or optional modifiers, add allergy notes, and fire directly to your kitchen.
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>86&apos;d items hide from the guest menu automatically</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>Rotate table QR tokens anytime if a code is shared</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>Pause guest ordering during rush without closing the kitchen</span>
                </li>
              </ul>
            </div>
            <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4">
              <div className="mx-auto max-w-sm rounded-2xl border border-[var(--rule)] bg-[var(--ticket)] p-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2.5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--chili-dark)]">Table 6 · Patio</p>
                    <p className="font-semibold">Harbour &amp; Rye</p>
                  </div>
                  <span className="rounded-full bg-[#cfe3d6] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--sage)]">
                    Open now
                  </span>
                </div>
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-[var(--rule)] bg-white p-2.5">
                    <div>
                      <p className="font-semibold text-[var(--ink)]">Flat White</p>
                      <p className="text-[var(--ink-soft)]">Oat milk · Extra shot</p>
                    </div>
                    <span className="font-semibold">$4.80</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[var(--rule)] bg-white p-2.5">
                    <div>
                      <p className="font-semibold text-[var(--ink)]">Crispy Fish Tacos</p>
                      <p className="text-[var(--chili-dark)]">Note: No cilantro</p>
                    </div>
                    <span className="font-semibold">$14.50</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-dashed border-[var(--rule)] bg-[var(--paper)]/60 p-2.5 opacity-60">
                    <div>
                      <p className="font-semibold line-through">Almond Croissant</p>
                      <p>Marked 86&apos;d by kitchen</p>
                    </div>
                    <span className="rounded bg-[var(--rule)] px-1.5 py-0.5 text-[10px] font-semibold">Sold out</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--chili)] px-3.5 py-2.5 text-xs font-semibold text-white">
                  <span>2 items · Tax included</span>
                  <span>Send order →</span>
                </div>
              </div>
            </div>
          </>
        )}

        {active === "kitchen" && (
          <>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--chili-dark)]">
                Browser Kitchen Display
              </p>
              <h3 className="display mt-2 text-2xl sm:text-3xl">
                Color-coded timers keep the pass calm under pressure.
              </h3>
              <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
                Run it on any laptop, tablet, or wall-mounted TV. Tickets arrive via live stream with sound alerts, item-level prep checkboxes, and automatic urgency colors.
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>New → Firing → Ready → Served workflow</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>Check off individual dishes as cooks plate them</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>Auto-reconnect + polling fallback so no ticket is missed</span>
                </li>
              </ul>
            </div>
            <div className="rounded-2xl border border-[#3a3129] bg-[var(--board)] p-4 text-[var(--ticket)]">
              <div className="flex items-center justify-between border-b border-[#3a3129] pb-2.5 text-xs text-[#c9b89a]">
                <span className="font-semibold text-white">Kitchen Board · Live</span>
                <span className="rounded-full bg-[#24392e] px-2 py-0.5 text-[#86efac]">● Connected</span>
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl bg-[var(--ticket)] p-3 text-[var(--ink)]">
                  <div className="flex items-center justify-between border-b border-[var(--rule)] pb-1.5 text-xs font-bold">
                    <span>Table 4</span>
                    <span className="urgency-warn rounded px-1.5 py-0.5">4:52</span>
                  </div>
                  <ul className="mt-2 space-y-1 text-xs">
                    <li className="flex justify-between"><span>2× Smash Burger</span><span className="text-[var(--sage)] font-semibold">Ready</span></li>
                    <li className="flex justify-between"><span>1× Truffle Fries</span><span className="text-[var(--ink-soft)]">Prep</span></li>
                  </ul>
                  <div className="mt-2.5 rounded bg-[var(--amber)] py-1 text-center text-[11px] font-semibold text-white">
                    Mark all ready
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--ticket)] p-3 text-[var(--ink)]">
                  <div className="flex items-center justify-between border-b border-[var(--rule)] pb-1.5 text-xs font-bold">
                    <span>Pickup #18 · Maya</span>
                    <span className="urgency-ok rounded px-1.5 py-0.5">0:42</span>
                  </div>
                  <ul className="mt-2 space-y-1 text-xs">
                    <li>1× Matcha Latte (Iced)</li>
                    <li className="text-[var(--chili-dark)]">• Light ice</li>
                  </ul>
                  <div className="mt-2.5 rounded bg-[var(--chili)] py-1 text-center text-[11px] font-semibold text-white">
                    Start firing
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {active === "floor" && (
          <>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--chili-dark)]">
                Waiter Floor &amp; Takeaway
              </p>
              <h3 className="display mt-2 text-2xl sm:text-3xl">
                Full table service and counter pickup in one queue.
              </h3>
              <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
                Not every guest wants to scan a QR. Staff can ring up dine-in or takeaway orders from any phone, edit active tickets, and hand off pickups using clear tokens.
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>Separate logins for Floor, Kitchen, and Managers</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>Takeaway pickup numbers and ready-for-handover board</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>Multi-branch switching from a single owner account</span>
                </li>
              </ul>
            </div>
            <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4">
              <div className="space-y-3 rounded-xl border border-[var(--rule)] bg-[var(--ticket)] p-4 text-xs">
                <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
                  <span className="font-semibold text-[var(--ink)]">Take order · Floor mode</span>
                  <div className="flex gap-1">
                    <span className="rounded-md bg-[var(--ink)] px-2 py-0.5 text-white">Dine-in</span>
                    <span className="rounded-md bg-[var(--paper)] px-2 py-0.5 text-[var(--ink-soft)]">Takeaway</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-[var(--rule)] bg-white p-2.5">
                    <p className="font-semibold">Ready for pickup</p>
                    <p className="mt-1 text-[var(--sage)] font-semibold">#14 · Arjun</p>
                    <p className="text-[var(--ink-soft)]">2× Cold Brew</p>
                  </div>
                  <div className="rounded-lg border border-[var(--rule)] bg-white p-2.5">
                    <p className="font-semibold">Active tables</p>
                    <p className="mt-1 font-semibold text-[var(--chili-dark)]">Table 2, 4, 7</p>
                    <p className="text-[var(--ink-soft)]">3 open tickets</p>
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--paper-2)] px-3 py-2 text-[var(--ink-soft)]">
                  Staff logins stay scoped per branch — revoke access in 1 click anytime.
                </div>
              </div>
            </div>
          </>
        )}

        {active === "reports" && (
          <>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--chili-dark)]">
                Reports, Tax &amp; Menu Setup
              </p>
              <h3 className="display mt-2 text-2xl sm:text-3xl">
                Local tax math and daily sales without spreadsheets.
              </h3>
              <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
                Configure VAT-inclusive, GST, or US tax-exclusive pricing once during onboarding. Track top sellers, ticket counts, and export CSV reports in your venue&apos;s timezone.
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>Paste your menu text to auto-build categories and prices</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>Business-day reports aligned to your local closing hours</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[var(--sage)]">✓</span>
                  <span>One-click CSV export for accounting</span>
                </li>
              </ul>
            </div>
            <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4">
              <div className="rounded-xl border border-[var(--rule)] bg-[var(--ticket)] p-4 text-xs">
                <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
                  <span className="font-semibold">Today&apos;s service summary</span>
                  <span className="text-[var(--ink-soft)]">Local business day</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-white p-2.5 border border-[var(--rule)]">
                    <p className="text-[11px] text-[var(--ink-soft)]">Tickets</p>
                    <p className="display mt-0.5 text-xl">64</p>
                  </div>
                  <div className="rounded-lg bg-white p-2.5 border border-[var(--rule)]">
                    <p className="text-[11px] text-[var(--ink-soft)]">Gross sales</p>
                    <p className="display mt-0.5 text-xl">$1,480</p>
                  </div>
                  <div className="rounded-lg bg-white p-2.5 border border-[var(--rule)]">
                    <p className="text-[11px] text-[var(--ink-soft)]">Top dish</p>
                    <p className="mt-1 font-semibold truncate">Flat White</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-[var(--ink-soft)]">
                  <span className="rounded-full border border-[var(--rule)] bg-white px-2.5 py-0.5">US · Tax-exclusive</span>
                  <span className="rounded-full border border-[var(--rule)] bg-white px-2.5 py-0.5">UK · 20% VAT incl.</span>
                  <span className="rounded-full border border-[var(--rule)] bg-white px-2.5 py-0.5">India · 5% GST incl.</span>
                  <span className="rounded-full border border-[var(--rule)] bg-white px-2.5 py-0.5">UAE · 5% VAT incl.</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
