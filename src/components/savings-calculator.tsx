"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Icons } from "@/components/icons";
import { RegionPicker, useRegion } from "@/components/region-picker";
import { BILLING_PRICES } from "@/lib/billing-prices";
import { convertUsd, formatMoney, localPrice, type Region } from "@/lib/marketing-regions";

function Slider({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  hint?: string;
}) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-[var(--ink)]">
          {label}
        </label>
        <output htmlFor={id} className="display text-lg font-semibold tabular-nums text-[var(--ink)]">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full accent-[var(--chili)]"
        style={{ background: `linear-gradient(to right, var(--chili) ${pct}%, var(--rule) ${pct}%)` }}
      />
      {hint && <p className="mt-1 text-xs text-[var(--ink-soft)]">{hint}</p>}
    </div>
  );
}

/** "≈ £23" next to a US$ price when the visitor previews another region. */
export function LocalPriceHint({ usd }: { usd: number }) {
  const region = useRegion();
  if (region.currency === "USD") return null;
  return (
    <span className="ml-2 align-middle text-base font-normal text-[#c9b89a]">
      ≈ {formatMoney(convertUsd(usd, region), region, { whole: true })}
    </span>
  );
}

function aovRange(region: Region) {
  const step = region.priceStep >= 1 ? region.priceStep * 10 : 1;
  return { min: localPrice(8, region), max: localPrice(80, region), step, initial: localPrice(24, region) };
}

export function SavingsCalculator({ signupHref }: { signupHref: string }) {
  const region = useRegion();
  const [locations, setLocations] = useState(1);
  const [orders, setOrders] = useState(1500);
  const [commission, setCommission] = useState(15);
  const [aovState, setAovState] = useState<{ region: string; value: number } | null>(null);

  const range = aovRange(region);
  // Reset the order value whenever the visitor switches region so it stays in a believable local range.
  const aov = aovState && aovState.region === region.id ? aovState.value : range.initial;

  const commissionCost = orders * locations * aov * (commission / 100);
  const flatUsd = BILLING_PRICES.monthly.amount * locations;
  const flatLocal = convertUsd(flatUsd, region);
  const monthlySaving = Math.max(0, commissionCost - flatLocal);
  const yearlySaving = monthlySaving * 12;
  const flatShare = commissionCost > 0 ? Math.min(100, (flatLocal / commissionCost) * 100) : 100;
  const whole = { whole: true };

  return (
    <div className="grid overflow-hidden rounded-[var(--radius-lg)] border border-[var(--rule)] bg-[var(--ticket)] shadow-[var(--shadow)] lg:grid-cols-[1.05fr_0.95fr]">
      <div className="space-y-6 p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-[var(--ink)]">Your venue</p>
          <RegionPicker label="Currency" />
        </div>
        <Slider label="Locations" value={locations} display={String(locations)} min={1} max={10} step={1} onChange={setLocations} />
        <Slider
          label="Orders per location / month"
          value={orders}
          display={orders.toLocaleString("en-US")}
          min={200}
          max={8000}
          step={100}
          onChange={setOrders}
          hint="Dine-in QR and pickup orders you take today through a commission-based app."
        />
        <Slider
          label="Average order value"
          value={aov}
          display={formatMoney(aov, region, whole)}
          min={range.min}
          max={range.max}
          step={range.step}
          onChange={(value) => setAovState({ region: region.id, value })}
        />
        <Slider
          label="Commission you pay per order"
          value={commission}
          display={`${commission}%`}
          min={3}
          max={35}
          step={1}
          onChange={setCommission}
          hint="Ordering marketplaces and some QR apps charge a percentage of every order. Check your own contract."
        />
      </div>

      <div className="flex flex-col justify-between gap-6 bg-[var(--board)] p-5 text-[var(--ticket)] sm:p-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#edb39f]">Estimated monthly cost</p>
          <dl className="mt-5 space-y-4">
            <div>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <dt className="text-[#e4d7c5]">Commission at {commission}%</dt>
                <dd className="display text-2xl tabular-nums">{formatMoney(commissionCost, region, whole)}</dd>
              </div>
              <div className="mt-2 h-2.5 rounded-full bg-[var(--chili)]" aria-hidden />
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <dt className="text-[#e4d7c5]">
                  OrderNFlow · US${flatUsd}/mo{region.currency !== "USD" ? " (≈)" : ""}
                </dt>
                <dd className="display text-2xl tabular-nums">{formatMoney(flatLocal, region, whole)}</dd>
              </div>
              <div className="mt-2 h-2.5 rounded-full bg-[#2b241e]" aria-hidden>
                <div className="h-full rounded-full bg-[#86efac] transition-[width] duration-300" style={{ width: `${Math.max(2, flatShare)}%` }} />
              </div>
            </div>
          </dl>

          <div className="mt-7 rounded-2xl border border-[#3a3129] bg-[#1c1713] p-5">
            <p className="text-sm text-[#e4d7c5]">You could keep</p>
            <p className="display mt-1 text-4xl tabular-nums text-white sm:text-5xl" aria-live="polite">
              {formatMoney(yearlySaving, region, whole)}
              <span className="ml-1.5 text-base font-normal text-[#c9b89a]">/ year</span>
            </p>
            <p className="mt-1 text-sm text-[#e4d7c5]">
              {formatMoney(monthlySaving, region, whole)} a month · 0% OrderNFlow commission · no per-screen fees
            </p>
          </div>
        </div>

        <div>
          <Link href={signupHref} className="btn btn-chili min-h-11 w-full px-6 text-base sm:w-auto">
            Start 45-day free trial <Icons.arrowRight size={16} />
          </Link>
          <p className="mt-3 text-xs leading-5 text-[#c9b89a]">
            Estimate only. Billed in US$; {region.currency !== "USD" ? `${region.currency} shown at an indicative exchange rate. ` : ""}
            Card-processing fees from your payment provider still apply, and delivery marketplaces are not replaced.
          </p>
        </div>
      </div>
    </div>
  );
}
