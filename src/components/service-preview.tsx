"use client";

import Link from "next/link";
import { useReducer, useState } from "react";
import { KdsTicket, initialKitchen, kitchenReducer, useClock, type TicketLine, type TicketStatus } from "@/components/demo-kitchen";
import { Icons } from "@/components/icons";
import { useRegion } from "@/components/region-picker";
import { demoItem } from "@/lib/demo-menu";
import { formatMoney, localPrice, taxBreakdown, taxHint } from "@/lib/marketing-regions";

const HERO_ITEMS = [
  { id: "flat-white", mod: "Oat milk" },
  { id: "miso-ramen", mod: "Extra spicy" },
  { id: "halloumi-salad", mod: "Dressing on the side" },
  { id: "almond-croissant", mod: "Warmed" },
] as const;

type HeroItemId = (typeof HERO_ITEMS)[number]["id"];

// The hero shows the short flow; the full Accept step lives in /demo.
const HERO_STEP: Record<TicketStatus, { label: string; to: TicketStatus | "bump"; className: string }> = {
  new: { label: "Start firing", to: "firing", className: "bg-[var(--chili)] text-white hover:bg-[var(--chili-dark)]" },
  accepted: { label: "Start firing", to: "firing", className: "bg-[var(--chili)] text-white hover:bg-[var(--chili-dark)]" },
  firing: { label: "Mark ready", to: "ready", className: "bg-[var(--sage)] text-white hover:brightness-110" },
  ready: { label: "Bump · Clear", to: "bump", className: "bg-[var(--ink)] text-[var(--ticket)] hover:bg-black" },
};

export function ServicePreview() {
  const region = useRegion();
  const now = useClock();
  const [kitchen, dispatch] = useReducer(kitchenReducer, initialKitchen);
  const [qty, setQty] = useState<Record<HeroItemId, number>>({ "flat-white": 0, "miso-ramen": 0, "halloumi-salad": 0, "almond-croissant": 0 });
  const [mods, setMods] = useState<Record<HeroItemId, boolean>>({ "flat-white": true, "miso-ramen": false, "halloumi-salad": false, "almond-croissant": false });
  const [noNuts, setNoNuts] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [table, setTable] = useState(4);

  const cartCount = Object.values(qty).reduce((sum, n) => sum + n, 0);
  const cartTotal = HERO_ITEMS.reduce((sum, { id }) => sum + qty[id] * localPrice(demoItem(id).usd, region), 0);
  const totals = taxBreakdown(cartTotal, region);
  const visible = kitchen.tickets.slice(-2).reverse();
  const hidden = kitchen.tickets.length - visible.length;

  function sendOrder() {
    let lines: TicketLine[] = HERO_ITEMS.filter(({ id }) => qty[id] > 0).map(({ id, mod }) => ({
      itemId: id,
      name: demoItem(id).name,
      qty: qty[id],
      mods: mods[id] ? [mod] : [],
    }));
    let allergies = noNuts ? ["No nuts"] : [];
    if (lines.length === 0) {
      lines = [
        { itemId: "flat-white", name: "Flat White", qty: 2, mods: ["Oat milk"] },
        { itemId: "miso-ramen", name: "Spicy Miso Ramen", qty: 1, mods: ["Extra spicy"] },
      ];
      allergies = ["No nuts"];
    }
    dispatch({ type: "add", at: Date.now(), tickets: [{ source: "qr", label: `Table ${table}`, lines, allergies }] });
    setAnnouncement(`Order for Table ${table} sent to the kitchen screen.`);
    setQty({ "flat-white": 0, "miso-ramen": 0, "halloumi-salad": 0, "almond-croissant": 0 });
    setNoNuts(false);
    setTable((t) => (t >= 12 ? 2 : t + 1));
  }

  return (
    <section
      id="service-preview"
      aria-labelledby="preview-heading"
      className="ticket-shadow min-w-0 scroll-mt-24 overflow-hidden rounded-[var(--radius-lg)] border border-[#3a3129] bg-[var(--board)] p-4 text-[var(--ticket)] sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#3a3129] pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4ade80] opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#4ade80]" />
          </span>
          <h2 id="preview-heading" className="display text-xl sm:text-2xl">
            Tap a dish. Watch the kitchen.
          </h2>
        </div>
        <span className="rounded-full border border-[#51453b] bg-[#211b16] px-3 py-1 text-xs font-medium text-[#e4d7c5]">
          {region.venue} · {region.city}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Guest side */}
        <div className="flex flex-col rounded-xl border border-[#3a3129] bg-[#1c1713] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#c9b89a]">1 · Guest phone · Table {table}</p>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#c9b89a]">
              <Icons.qr size={12} /> No app
            </span>
          </div>

          <ul className="mt-2.5 space-y-1.5">
            {HERO_ITEMS.map(({ id, mod }) => {
              const item = demoItem(id);
              const count = qty[id];
              return (
                <li key={id} className={`flex items-center gap-2 rounded-lg border p-2 transition ${count ? "border-[#7a4a3c] bg-[#2a1f19]" : "border-transparent bg-[#17130f]"}`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{item.name}</p>
                    <button
                      type="button"
                      aria-pressed={mods[id]}
                      onClick={() => setMods((m) => ({ ...m, [id]: !m[id] }))}
                      className={`mt-1 rounded-full border px-2 py-0.5 text-[11px]! font-medium! transition ${
                        mods[id] ? "border-[#edb39f] bg-[#edb39f]/15 text-[#f6cbbd]" : "border-[#51453b] text-[#c9b89a] hover:border-[#7a6a5a]"
                      }`}
                    >
                      {mods[id] ? "✓ " : "+ "}
                      {mod}
                    </button>
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-[#e4d7c5]">{formatMoney(localPrice(item.usd, region), region)}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => ({ ...q, [id]: Math.min(9, q[id] + 1) }))}
                    aria-label={`Add ${item.name}${count ? `, ${count} in order` : ""}`}
                    className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--ticket)] text-[var(--ink)] transition hover:bg-white"
                  >
                    {count ? <span className="text-sm font-bold">{count}</span> : <Icons.plus size={16} />}
                  </button>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            aria-pressed={noNuts}
            onClick={() => setNoNuts((v) => !v)}
            className={`mt-2 inline-flex items-center gap-1.5 self-start rounded-full border px-2.5 py-1 text-[11px]! font-semibold! transition ${
              noNuts ? "border-[#f3a291] bg-[var(--chili)] text-white" : "border-[#51453b] text-[#e4d7c5] hover:border-[#7a6a5a]"
            }`}
          >
            <Icons.alert size={12} /> Allergy note: no nuts
          </button>

          <div className="mt-auto pt-3">
            <p className="mb-2 flex justify-between text-[11px] text-[#c9b89a]">
              <span>
                {cartCount ? `${cartCount} item${cartCount > 1 ? "s" : ""} · ${formatMoney(totals.total, region)}` : "Cart empty"}
              </span>
              <span>{taxHint(region)}</span>
            </p>
            <button type="button" onClick={sendOrder} className="btn btn-chili min-h-11 w-full">
              {cartCount ? "Send to kitchen" : "Send test order"}
              <Icons.arrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Kitchen side */}
        <div className="kitchen-grid flex min-h-[300px] flex-col rounded-xl border border-[#3a3129] bg-[#17130f] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#c9b89a]">2 · Kitchen screen</p>
            <span className="rounded-full bg-[#24392e] px-2 py-0.5 text-[11px] font-semibold text-[#86efac]">
              {kitchen.tickets.length} open
            </span>
          </div>

          <div className="mt-2.5 flex flex-1 flex-col gap-2.5">
            {visible.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[#3a3129] p-4 text-center">
                <Icons.kitchen size={26} className="text-[#7a6a5a]" />
                <p className="mt-2 text-sm font-semibold text-[#e4d7c5]">Waiting for the first ticket</p>
                <p className="mt-1 text-xs text-[#c9b89a]">Add a dish or tap “Send test order”.</p>
              </div>
            ) : (
              visible.map((ticket) => {
                const step = HERO_STEP[ticket.status];
                return (
                  <KdsTicket
                    key={ticket.id}
                    compact
                    ticket={ticket}
                    now={now}
                    step={step}
                    onStep={(at) =>
                      step.to === "bump"
                        ? dispatch({ type: "bump", id: ticket.id })
                        : dispatch({ type: "advance", id: ticket.id, to: step.to, at })
                    }
                  />
                );
              })
            )}
            {hidden > 0 && <p className="text-center text-[11px] text-[#c9b89a]">+{hidden} more in the queue</p>}
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/demo"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#51453b] bg-[#211b16] px-3.5 text-sm font-semibold text-[var(--ticket)] transition hover:border-[#edb39f]"
        >
          Open full split-screen demo <Icons.arrowRight size={15} />
        </Link>
        <span className="text-xs text-[#c9b89a]">No signup · runs in this tab</span>
      </div>
    </section>
  );
}
