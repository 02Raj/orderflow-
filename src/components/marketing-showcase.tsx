"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icons } from "@/components/icons";
import { useRegion } from "@/components/region-picker";
import { demoItem } from "@/lib/demo-menu";
import { formatMoney, formatRate, localPrice, taxBreakdown, taxHint, type Region } from "@/lib/marketing-regions";

type TabId = "qr" | "kitchen" | "floor" | "reports";

const tabs: { id: TabId; label: string; tag: string; icon: (p?: { size?: number }) => ReactNode }[] = [
  { id: "qr", label: "Guest QR Menu", tag: "Zero app download", icon: Icons.qr },
  { id: "kitchen", label: "Kitchen Display", tag: "Real-time timers", icon: Icons.kitchen },
  { id: "floor", label: "Floor & Takeaway", tag: "Waiter + pickup", icon: Icons.tables },
  { id: "reports", label: "Reports & Tax", tag: "VAT / GST / Sales tax", icon: Icons.reports },
];

function Points({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-2 text-sm">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2">
          <Icons.check size={16} className="mt-0.5 shrink-0 text-[var(--sage)]" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Intro({ eyebrow, title, copy, points }: { eyebrow: string; title: string; copy: string; points: string[] }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--chili-dark)]">{eyebrow}</p>
      <h3 className="display mt-2 text-2xl sm:text-3xl">{title}</h3>
      <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">{copy}</p>
      <Points items={points} />
    </div>
  );
}

function TryHint({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ticket)]">
      <Icons.bolt size={12} /> Try it: {children}
    </p>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-[var(--rule)] bg-[var(--paper)] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-2.5 py-1 text-[11px]! font-semibold! transition ${
            value === o.value ? "bg-[var(--ink)] text-[var(--ticket)]" : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Guest QR ---------- */

const QR_ITEMS = ["flat-white", "miso-ramen", "almond-croissant", "banana-bread"];

function QrPreview({ region }: { region: Region }) {
  const [cart, setCart] = useState<Record<string, number>>({ "flat-white": 1, "miso-ramen": 1 });
  const [soldOut, setSoldOut] = useState(true);
  const [sent, setSent] = useState(false);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = Object.entries(cart).reduce((sum, [id, n]) => sum + n * localPrice(demoItem(id).usd, region), 0);

  function add(id: string) {
    setSent(false);
    setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }));
  }

  return (
    <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TryHint>86 a dish from the kitchen</TryHint>
        <button
          type="button"
          aria-pressed={soldOut}
          onClick={() => {
            setSoldOut((v) => !v);
            setCart((c) => {
              const next = { ...c };
              delete next["almond-croissant"];
              return next;
            });
          }}
          className={`mb-3 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px]! font-semibold! transition ${
            soldOut ? "border-[var(--chili)] bg-[#fbe9e5] text-[var(--chili-dark)]" : "border-[var(--rule)] bg-white text-[var(--ink)] hover:border-[var(--ink-soft)]"
          }`}
        >
          <Icons.ban size={12} /> {soldOut ? "Croissant is 86'd · Restore" : "Mark croissant 86'd"}
        </button>
      </div>
      <div className="mx-auto max-w-sm rounded-2xl border border-[var(--rule)] bg-[var(--ticket)] p-4 shadow-sm">
        <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2.5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--chili-dark)]">Table 6 · Terrace</p>
            <p className="font-semibold">{region.venue}</p>
          </div>
          <span className="rounded-full bg-[#cfe3d6] px-2.5 py-0.5 text-[11px] font-semibold text-[#1e3d2e]">Open now</span>
        </div>
        <ul className="mt-3 space-y-2 text-xs">
          {QR_ITEMS.map((id) => {
            const item = demoItem(id);
            const out = soldOut && id === "almond-croissant";
            return (
              <li
                key={id}
                className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
                  out ? "border-dashed border-[var(--rule)] bg-[var(--paper)]/60" : "border-[var(--rule)] bg-white"
                }`}
              >
                <div className={`min-w-0 ${out ? "opacity-60" : ""}`}>
                  <p className={`font-semibold text-[var(--ink)] ${out ? "line-through" : ""}`}>{item.name}</p>
                  <p className="truncate text-[var(--ink-soft)]">{out ? "Sold out — synced from kitchen" : item.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-semibold tabular-nums">{formatMoney(localPrice(item.usd, region), region)}</span>
                  {out ? (
                    <span className="rounded bg-[var(--rule)] px-1.5 py-1 text-[10px] font-semibold">Sold out</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => add(id)}
                      aria-label={`Add ${item.name}`}
                      className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-[var(--ink)] px-1.5 text-[var(--ticket)] transition hover:bg-black"
                    >
                      {cart[id] ? <span className="text-[11px] font-bold">{cart[id]}</span> : <Icons.plus size={13} />}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={() => count && setSent(true)}
          className="mt-3 flex w-full items-center justify-between rounded-xl bg-[var(--chili)] px-3.5 py-2.5 text-xs! font-semibold! text-white transition hover:bg-[var(--chili-dark)]"
        >
          <span>
            {count} items · {formatMoney(total, region)}
          </span>
          <span>{sent ? "Sent to kitchen ✓" : "Send order →"}</span>
        </button>
        <p className="mt-1.5 text-center text-[11px] text-[var(--ink-soft)]">{taxHint(region)}</p>
      </div>
    </div>
  );
}

/* ---------- Kitchen ---------- */

type SampleTicket = { id: number; label: string; timer: string; urgency: string; lines: { text: string; note?: string }[]; stage: 0 | 1 | 2 };

const SAMPLE_TICKETS: SampleTicket[] = [
  { id: 1, label: "Table 4", timer: "4:52", urgency: "urgency-warn", lines: [{ text: "2× Smash Burger", note: "No pickles" }, { text: "1× Spicy Miso Ramen", note: "Extra spicy" }], stage: 1 },
  { id: 2, label: "Pickup #18 · Maya", timer: "0:42", urgency: "urgency-ok", lines: [{ text: "1× Iced Matcha Latte", note: "Light ice" }, { text: "1× Banana Bread" }], stage: 0 },
];

const STAGES = [
  { badge: "New", action: "Start firing", btn: "bg-[var(--chili)] text-white" },
  { badge: "Firing", action: "Mark ready", btn: "bg-[var(--sage)] text-white" },
  { badge: "Ready", action: "Bump · Clear", btn: "bg-[var(--ink)] text-[var(--ticket)]" },
];

function KitchenPreview() {
  const [tickets, setTickets] = useState(SAMPLE_TICKETS);
  const [done, setDone] = useState<Record<string, boolean>>({ "1-0": true });

  function advance(id: number) {
    setTickets((all) =>
      all.flatMap((t) => (t.id !== id ? [t] : t.stage === 2 ? [] : [{ ...t, stage: (t.stage + 1) as 1 | 2 }])),
    );
  }

  return (
    <div className="rounded-2xl border border-[#3a3129] bg-[var(--board)] p-4 text-[var(--ticket)]">
      <div className="flex items-center justify-between border-b border-[#3a3129] pb-2.5 text-xs text-[#c9b89a]">
        <span className="font-semibold text-white">Kitchen Board · Live</span>
        <span className="rounded-full bg-[#24392e] px-2 py-0.5 text-[#86efac]">● Connected</span>
      </div>
      <p className="mt-3 text-[11px] font-semibold text-[#edb39f]">Try it: tick off dishes, then bump the ticket.</p>
      <div className="mt-2 grid min-h-[200px] gap-2.5 sm:grid-cols-2">
        {tickets.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-dashed border-[#3a3129] p-6 text-center">
            <p className="text-sm font-semibold">Pass is clear. Nice service.</p>
            <button
              type="button"
              onClick={() => {
                setTickets(SAMPLE_TICKETS);
                setDone({ "1-0": true });
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#51453b] px-3 py-1.5 text-xs! font-semibold! hover:border-[#edb39f]"
            >
              <Icons.reset size={13} /> Bring back sample tickets
            </button>
          </div>
        ) : (
          tickets.map((t) => {
            const stage = STAGES[t.stage];
            return (
              <div key={t.id} className="rise-in flex flex-col rounded-xl bg-[var(--ticket)] p-3 text-[var(--ink)]">
                <div className="flex items-center justify-between border-b border-[var(--rule)] pb-1.5 text-xs font-bold">
                  <span>{t.label}</span>
                  <span className="flex items-center gap-1.5">
                    <span className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 font-semibold">{stage.badge}</span>
                    <span className={`${t.urgency} rounded px-1.5 py-0.5 font-mono`}>{t.timer}</span>
                  </span>
                </div>
                <ul className="mt-2 flex-1 space-y-1 text-xs">
                  {t.lines.map((line, i) => {
                    const key = `${t.id}-${i}`;
                    const checked = t.stage === 2 || !!done[key];
                    return (
                      <li key={key}>
                        <label className="flex cursor-pointer items-start gap-2 rounded px-1 py-0.5 hover:bg-[var(--paper)]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => setDone((d) => ({ ...d, [key]: !d[key] }))}
                            className="mt-0.5 accent-[var(--sage)]"
                          />
                          <span className={checked ? "text-[var(--ink-soft)] line-through" : ""}>
                            {line.text}
                            {line.note && <span className="block text-[var(--chili-dark)]">• {line.note}</span>}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  onClick={() => advance(t.id)}
                  className={`mt-2.5 min-h-8 rounded-md text-[11px]! font-semibold! transition hover:brightness-110 ${stage.btn}`}
                >
                  {stage.action}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ---------- Floor & takeaway ---------- */

type QueueEntry = { id: number; label: string; source: "QR" | "Waiter" | "Pickup"; ready: boolean };

function FloorPreview() {
  const [mode, setMode] = useState<"dine-in" | "takeaway">("dine-in");
  const [table, setTable] = useState("Table 7");
  const [queue, setQueue] = useState<QueueEntry[]>([
    { id: 1, label: "Table 2", source: "QR", ready: false },
    { id: 2, label: "Pickup #14 · Arjun", source: "Pickup", ready: true },
  ]);
  const [nextId, setNextId] = useState(3);
  const [nextPickup, setNextPickup] = useState(15);
  const names = ["Sofia", "Kenji", "Amara", "Liam", "Priya"];

  function send() {
    if (mode === "dine-in") {
      setQueue((q) => [...q, { id: nextId, label: table, source: "Waiter", ready: false }]);
    } else {
      setQueue((q) => [...q, { id: nextId, label: `Pickup #${nextPickup} · ${names[nextPickup % names.length]}`, source: "Pickup", ready: false }]);
      setNextPickup((n) => n + 1);
    }
    setNextId((n) => n + 1);
  }

  const sourceTone = { QR: "bg-[#f3e3b6] text-[#5c4308]", Waiter: "bg-[var(--paper-2)] text-[var(--ink)]", Pickup: "bg-[#cfe3d6] text-[#1e3d2e]" };

  return (
    <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4">
      <TryHint>send a waiter or pickup order</TryHint>
      <div className="space-y-3 rounded-xl border border-[var(--rule)] bg-[var(--ticket)] p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-2.5">
          <span className="font-semibold text-[var(--ink)]">Take order · Floor mode</span>
          <Segmented
            label="Order type"
            value={mode}
            onChange={setMode}
            options={[
              { value: "dine-in", label: "Dine-in" },
              { value: "takeaway", label: "Takeaway" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === "dine-in" ? (
            ["Table 3", "Table 5", "Table 7"].map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={table === t}
                onClick={() => setTable(t)}
                className={`rounded-md border px-2.5 py-1.5 font-semibold! transition ${
                  table === t ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--ticket)]" : "border-[var(--rule)] bg-white hover:border-[var(--ink-soft)]"
                }`}
              >
                {t}
              </button>
            ))
          ) : (
            <span className="rounded-md border border-[var(--rule)] bg-white px-2.5 py-1.5 text-[var(--ink-soft)]">
              Next pickup number: <strong className="text-[var(--ink)]">#{nextPickup}</strong>
            </span>
          )}
          <button type="button" onClick={send} className="ml-auto inline-flex items-center gap-1 rounded-md bg-[var(--chili)] px-3 py-1.5 font-semibold! text-white transition hover:bg-[var(--chili-dark)]">
            Send to kitchen <Icons.arrowRight size={12} />
          </button>
        </div>
        <div>
          <p className="mb-1.5 font-semibold text-[var(--ink-soft)]">One kitchen queue ({queue.length})</p>
          <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {queue.map((q) => (
              <li key={q.id} className="rise-in flex items-center justify-between gap-2 rounded-lg border border-[var(--rule)] bg-white px-2.5 py-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${sourceTone[q.source]}`}>{q.source}</span>
                  <span className="truncate font-semibold">{q.label}</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    q.ready
                      ? setQueue((all) => all.filter((x) => x.id !== q.id))
                      : setQueue((all) => all.map((x) => (x.id === q.id ? { ...x, ready: true } : x)))
                  }
                  className={`shrink-0 rounded-md px-2 py-1 text-[10px]! font-semibold! transition ${
                    q.ready ? "bg-[var(--sage)] text-white hover:brightness-110" : "border border-[var(--rule)] hover:border-[var(--ink-soft)]"
                  }`}
                >
                  {q.ready ? (q.source === "Pickup" ? "Hand over" : "Served") : "Mark ready"}
                </button>
              </li>
            ))}
            {queue.length === 0 && <li className="rounded-lg border border-dashed border-[var(--rule)] px-2.5 py-3 text-center text-[var(--ink-soft)]">Queue clear.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ---------- Reports & tax ---------- */

function ReportsPreview({ region }: { region: Region }) {
  const [inclusive, setInclusive] = useState(region.taxInclusive);
  const [format, setFormat] = useState<"thermal" | "csv">("thermal");
  const [lastRegion, setLastRegion] = useState(region.id);
  if (lastRegion !== region.id) {
    setLastRegion(region.id);
    setInclusive(region.taxInclusive);
  }

  const gross = localPrice(1480, region);
  const totals = taxBreakdown(gross, region, inclusive);
  const rate = formatRate(region.taxRateBp);
  const flatWhite = localPrice(4.8, region);
  const ramen = localPrice(15.5, region);
  const receipt = taxBreakdown(flatWhite * 2 + ramen, region, inclusive);
  const money = (n: number) => formatMoney(n, region);
  const row = (left: string, right: string) => `${left.padEnd(32 - right.length, " ")}${right}`;

  return (
    <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4">
      <TryHint>switch tax mode and export format</TryHint>
      <div className="rounded-xl border border-[var(--rule)] bg-[var(--ticket)] p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-2.5">
          <span className="font-semibold">Today · {region.city} business day</span>
          <Segmented
            label="Menu price tax mode"
            value={inclusive ? "incl" : "excl"}
            onChange={(v) => setInclusive(v === "incl")}
            options={[
              { value: "incl", label: `${region.taxLabel} inclusive` },
              { value: "excl", label: `${region.taxLabel} exclusive` },
            ]}
          />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-[var(--rule)] bg-white p-2.5">
            <p className="text-[11px] text-[var(--ink-soft)]">Net sales</p>
            <p className="display mt-0.5 text-base sm:text-lg">{money(totals.subtotal)}</p>
          </div>
          <div className="rounded-lg border border-[var(--rule)] bg-white p-2.5">
            <p className="text-[11px] text-[var(--ink-soft)]">
              {region.taxLabel} {rate}
            </p>
            <p className="display mt-0.5 text-base sm:text-lg">{money(totals.tax)}</p>
          </div>
          <div className="rounded-lg border border-[var(--rule)] bg-white p-2.5">
            <p className="text-[11px] text-[var(--ink-soft)]">Total</p>
            <p className="display mt-0.5 text-base sm:text-lg">{money(totals.total)}</p>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-[var(--ink-soft)]">
          Menu prices {inclusive ? `already include ${region.taxLabel}` : `have ${region.taxLabel} added on top`} · 64 tickets · {region.timezone}
        </p>

        <div className="mt-3 flex items-center justify-between">
          <span className="font-semibold">Export preview</span>
          <Segmented
            label="Export format"
            value={format}
            onChange={setFormat}
            options={[
              { value: "thermal", label: "80mm receipt" },
              { value: "csv", label: "CSV" },
            ]}
          />
        </div>
        <pre className="mt-2 h-36 overflow-auto rounded-lg border border-[var(--rule)] bg-white p-3 font-mono text-[11px] leading-5 text-[var(--ink)]">
          {format === "thermal"
            ? [
                `      ${region.venue.toUpperCase()}`,
                "  Table 6 · Terrace · Ticket #0412",
                "--------------------------------",
                row("2x Flat White", money(flatWhite * 2)),
                "   + Oat milk",
                row("1x Spicy Miso Ramen", money(ramen)),
                "--------------------------------",
                row(`${region.taxLabel} ${rate} ${inclusive ? "incl." : "added"}`, money(receipt.tax)),
                row(`TOTAL ${region.currency}`, money(receipt.total)),
              ].join("\n")
            : [
                "date,tickets,net,tax,total,currency,timezone",
                `2026-12-06,64,${totals.subtotal.toFixed(region.decimals)},${totals.tax.toFixed(region.decimals)},${totals.total.toFixed(region.decimals)},${region.currency},${region.timezone}`,
                "",
                "item,qty,gross",
                `Flat White,118,${(flatWhite * 118).toFixed(region.decimals)}`,
                `Spicy Miso Ramen,41,${(ramen * 41).toFixed(region.decimals)}`,
              ].join("\n")}
        </pre>
      </div>
    </div>
  );
}

/* ---------- Showcase ---------- */

export function MarketingShowcase() {
  const [active, setActive] = useState<TabId>("qr");
  const region = useRegion();
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((t) => t.id === active);
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    setActive(tabs[next].id);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--rule)] bg-[var(--ticket)] p-4 shadow-[var(--shadow)] sm:p-6">
      <div
        role="tablist"
        aria-label="Product tour"
        onKeyDown={onKeyDown}
        className="-mx-1 flex gap-2 overflow-x-auto border-b border-[var(--rule)] px-1 pb-4 sm:flex-wrap"
      >
        {tabs.map((tab, index) => {
          const selected = active === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`${baseId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-left text-xs! font-semibold! transition sm:text-sm! ${
                selected
                  ? "bg-[var(--ink)] text-[var(--ticket)] shadow-sm"
                  : "bg-[var(--paper)] text-[var(--ink-soft)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]"
              }`}
            >
              {tab.icon({ size: 16 })}
              <span>{tab.label}</span>
              <span
                className={`hidden rounded-full px-2 py-0.5 text-[10px] md:inline-block ${
                  selected ? "bg-white/15 text-[var(--ticket)]" : "bg-[var(--ticket)] text-[var(--ink-soft)]"
                }`}
              >
                {tab.tag}
              </span>
            </button>
          );
        })}
      </div>

      <div
        id={`${baseId}-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${active}`}
        className="mt-5 grid items-center gap-6 lg:min-h-[440px] lg:grid-cols-[0.9fr_1.1fr]"
      >
        {active === "qr" && (
          <>
            <Intro
              eyebrow="Table QR Ordering"
              title="Guests order in 20 seconds from their own phone."
              copy="No app store install, no account creation. Guests scan the table QR, pick modifiers, add allergy notes, and send straight to your kitchen — with prices in your currency and tax shown the way your country expects."
              points={[
                "86'd dishes show as sold out on every guest phone instantly",
                "Rotate table QR tokens anytime if a code is shared",
                "Pause guest ordering during a rush without closing the kitchen",
              ]}
            />
            <QrPreview region={region} />
          </>
        )}

        {active === "kitchen" && (
          <>
            <Intro
              eyebrow="Browser Kitchen Display"
              title="Color-coded timers keep the pass calm under pressure."
              copy="Run it on any laptop, Android tablet, iPad or wall-mounted TV browser. Tickets arrive live with sound alerts, item-level prep checkboxes, and automatic urgency colours."
              points={[
                "New → Firing → Ready → Served workflow",
                "Check off individual dishes as cooks plate them",
                "Auto-reconnects after a Wi-Fi drop, with a polling fallback",
              ]}
            />
            <KitchenPreview />
          </>
        )}

        {active === "floor" && (
          <>
            <Intro
              eyebrow="Waiter Floor & Takeaway"
              title="Full table service and counter pickup in one queue."
              copy="Not every guest wants to scan a QR. Staff ring up dine-in or takeaway orders from any phone, and every order — QR, waiter or pickup — lands in the same kitchen queue."
              points={[
                "Separate logins for Floor, Kitchen, and Managers",
                "Takeaway pickup numbers and a ready-for-handover board",
                "Multi-branch switching from a single owner account",
              ]}
            />
            <FloorPreview />
          </>
        )}

        {active === "reports" && (
          <>
            <Intro
              eyebrow="Reports, Tax & Menu Setup"
              title="Local tax math and daily sales without spreadsheets."
              copy="Pick your country preset at signup — VAT, GST or sales tax, inclusive or exclusive — then adjust the rate to match how you price your menu. Reports follow your venue's timezone and business day."
              points={[
                "Paste your menu text to auto-build categories and prices",
                "Business-day reports aligned to your local closing hours",
                "CSV export for your accountant, thermal printing for the pass",
              ]}
            />
            <ReportsPreview region={region} />
          </>
        )}
      </div>
    </div>
  );
}
