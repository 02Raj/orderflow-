"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReducer, useState } from "react";
import { BrandLink } from "@/components/brand";
import {
  KdsTicket,
  STATUS_LABEL,
  initialKitchen,
  kitchenReducer,
  nextStep,
  useClock,
  type NewTicket,
  type TicketLine,
  type TicketSource,
  type TicketStatus,
} from "@/components/demo-kitchen";
import { Icons } from "@/components/icons";
import { RegionPicker, useRegion } from "@/components/region-picker";
import { api } from "@/lib/api";
import { ALLERGY_NOTES, DEMO_CATEGORIES, DEMO_MENU, demoItem, type DemoCategory } from "@/lib/demo-menu";
import { formatMoney, localPrice, taxBreakdown, taxHint } from "@/lib/marketing-regions";

type CartLine = { key: number; itemId: string; qty: number; mods: string[] };
type View = "guest" | "kitchen";

const line = (itemId: string, qty: number, mods: string[] = []): TicketLine => ({ itemId, name: demoItem(itemId).name, qty, mods });

const SCENARIO_COFFEE: NewTicket[] = [
  { source: "qr", label: "Table 2", lines: [line("flat-white", 2, ["Oat milk"]), line("almond-croissant", 1, ["Warmed"])], ageSeconds: 200 },
  { source: "pickup", label: "Maya", lines: [line("iced-matcha", 1, ["Light ice"]), line("banana-bread", 1, ["Toasted"])], ageSeconds: 70 },
  { source: "waiter", label: "Table 5", lines: [line("masala-chai", 2, ["Less sugar"]), line("avo-sourdough", 1, ["Add poached egg"])], ageSeconds: 4 },
];

const SCENARIO_DINNER: NewTicket[] = [
  { source: "waiter", label: "Table 3", lines: [line("shakshuka", 2, ["Add feta"])], ageSeconds: 640, status: "firing" },
  {
    source: "qr",
    label: "Table 9",
    lines: [
      line("smash-burger", 2, ["No pickles", "Gluten-free bun"]),
      line("miso-ramen", 1, ["Extra spicy", "No egg"]),
      line("halloumi-salad", 1, ["Dressing on the side"]),
    ],
    allergies: ["Severe nut allergy", "Gluten-free"],
    ageSeconds: 3,
  },
];

const TRACK_STEPS: { status: TicketStatus; guest: string }[] = [
  { status: "new", guest: "Sent" },
  { status: "accepted", guest: "Accepted" },
  { status: "firing", guest: "Cooking" },
  { status: "ready", guest: "Ready" },
];

const SOURCE_OPTIONS: { value: TicketSource; label: string; hint: string }[] = [
  { value: "qr", label: "Guest QR", hint: "Table 4" },
  { value: "waiter", label: "Waiter", hint: "Floor mode" },
  { value: "pickup", label: "Pickup", hint: "Counter" },
];

const PICKUP_NAMES = ["Maya", "Kenji", "Amara", "Liam", "Priya", "Omar", "Sofia"];

export function DemoPlayground() {
  const router = useRouter();
  const region = useRegion();
  const now = useClock();
  const [kitchen, dispatch] = useReducer(kitchenReducer, initialKitchen);

  const [source, setSource] = useState<TicketSource>("qr");
  const [waiterTable, setWaiterTable] = useState(7);
  const [category, setCategory] = useState<DemoCategory>("Coffee & Tea");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartKey, setCartKey] = useState(1);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [customizing, setCustomizing] = useState<string | null>(null);
  const [draftMods, setDraftMods] = useState<string[]>([]);
  const [draftQty, setDraftQty] = useState(1);
  const [trackedId, setTrackedId] = useState<number | null>(null);
  const [view, setView] = useState<View>("guest");
  const [banner, setBanner] = useState<{ text: string; target: View } | null>(null);
  const [flashItem, setFlashItem] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [phonePanel, setPhonePanel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const soldOut = new Set(kitchen.soldOut);
  const cartCount = cart.reduce((sum, l) => sum + l.qty, 0);
  const cartTotal = cart.reduce((sum, l) => sum + l.qty * localPrice(demoItem(l.itemId).usd, region), 0);
  const totals = taxBreakdown(cartTotal, region);
  const tracked = trackedId === null ? null : kitchen.tickets.find((t) => t.id === trackedId) ?? null;
  const step = kitchen.tickets.length > 0 ? 3 : cart.length > 0 ? 2 : 1;
  const pickups = kitchen.tickets.filter((t) => t.source === "pickup");
  const counts = {
    new: kitchen.tickets.filter((t) => t.status === "new").length,
    cooking: kitchen.tickets.filter((t) => t.status === "accepted" || t.status === "firing").length,
    ready: kitchen.tickets.filter((t) => t.status === "ready").length,
  };

  function announce(text: string) {
    setAnnouncement(text);
  }

  function openCustomizer(itemId: string) {
    setCustomizing(itemId);
    setDraftMods([]);
    setDraftQty(1);
  }

  function addToCart() {
    if (!customizing) return;
    const mods = [...draftMods].sort();
    setCart((c) => {
      const same = c.find((l) => l.itemId === customizing && l.mods.join("|") === mods.join("|"));
      if (same) return c.map((l) => (l === same ? { ...l, qty: l.qty + draftQty } : l));
      return [...c, { key: cartKey, itemId: customizing, qty: draftQty, mods }];
    });
    setCartKey((k) => k + 1);
    announce(`${draftQty} × ${demoItem(customizing).name} added to the order.`);
    setCustomizing(null);
  }

  function addSampleCart() {
    setCart([
      { key: cartKey, itemId: "flat-white", qty: 2, mods: ["Oat milk"] },
      { key: cartKey + 1, itemId: "avo-sourdough", qty: 1, mods: ["Add poached egg"] },
    ]);
    setCartKey((k) => k + 2);
    setAllergies(["No nuts"]);
  }

  function ticketLabel(kind: TicketSource) {
    if (kind === "qr") return "Table 4";
    if (kind === "waiter") return `Table ${waiterTable}`;
    return PICKUP_NAMES[kitchen.nextPickup % PICKUP_NAMES.length];
  }

  function placeOrder() {
    if (cart.length === 0) return;
    const ticket: NewTicket = {
      source,
      label: ticketLabel(source),
      lines: cart.map((l) => line(l.itemId, l.qty, l.mods)),
      allergies,
    };
    setTrackedId(kitchen.nextId);
    dispatch({ type: "add", at: Date.now(), tickets: [ticket] });
    setCart([]);
    setAllergies([]);
    if (source === "waiter") setWaiterTable((t) => (t >= 12 ? 1 : t + 1));
    setBanner({ text: "Order sent! Tap Kitchen Screen to accept & cook it", target: "kitchen" });
    announce("Order sent to the kitchen screen.");
  }

  function runScenario(tickets: NewTicket[], message: string) {
    dispatch({ type: "add", at: Date.now(), tickets });
    setView("kitchen");
    setBanner(null);
    announce(message);
  }

  function toggleSoldOut(itemId: string, fromScenario = false) {
    const willBeOut = !soldOut.has(itemId);
    dispatch({ type: "toggleSoldOut", itemId, soldOut: willBeOut });
    if (willBeOut) setCart((c) => c.filter((l) => l.itemId !== itemId));
    if (customizing === itemId && willBeOut) setCustomizing(null);
    setFlashItem(itemId);
    window.setTimeout(() => setFlashItem((current) => (current === itemId ? null : current)), 1600);
    const name = demoItem(itemId).name;
    const text = willBeOut ? `${name} is 86'd — it now shows Sold out on every guest phone` : `${name} is back on the guest menu`;
    announce(text);
    if (fromScenario) {
      setCategory(demoItem(itemId).category);
      setView("guest");
      setBanner({ text, target: "kitchen" });
    }
  }

  function advance(ticketId: number, status: TicketStatus, at: number) {
    const next = nextStep(status);
    if (next.to === "bump") {
      dispatch({ type: "bump", id: ticketId });
      announce("Ticket bumped and cleared from the board.");
    } else {
      dispatch({ type: "advance", id: ticketId, to: next.to, at });
      announce(`Ticket moved to ${STATUS_LABEL[next.to]}.`);
      if (next.to === "ready" && ticketId === trackedId) {
        setBanner({ text: "Ready on the pass! See what the guest sees", target: "guest" });
      }
    }
  }

  function reset() {
    dispatch({ type: "reset" });
    setCart([]);
    setAllergies([]);
    setCustomizing(null);
    setTrackedId(null);
    setBanner(null);
    setSource("qr");
    setCategory("Coffee & Tea");
    setView("guest");
    setPhonePanel(false);
    announce("Demo reset.");
  }

  async function openPhoneDemo() {
    setBusy(true);
    setError("");
    try {
      const { id } = await api<{ id: string }>("/public/demo", { method: "POST", signal: AbortSignal.timeout(8000) });
      router.push(`/demo/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The demo could not be reached. Try again.");
      setBusy(false);
    }
  }

  const customItem = customizing ? demoItem(customizing) : null;
  const scenarioBtn =
    "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-[var(--rule)] bg-[var(--ticket)] px-3.5 text-sm! font-semibold! text-[var(--ink)] transition hover:-translate-y-px hover:border-[var(--ink-soft)] hover:shadow-[var(--shadow-sm)]";

  return (
    <div className="min-h-screen text-[var(--ink)]">
      <header className="border-b border-[var(--rule)] bg-[var(--paper)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <BrandLink />
          <div className="flex items-center gap-3">
            <Link href="/login" className="hidden text-sm font-semibold hover:underline sm:inline">
              Sign in
            </Link>
            <Link href="/signup" className="btn btn-chili min-h-10 px-4">
              Start 45-day trial
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        {/* Intro */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[var(--rule)] bg-[var(--ticket)] px-3 py-1 text-xs font-semibold text-[var(--chili-dark)]">
              <span className="h-2 w-2 rounded-full bg-[var(--sage)]" aria-hidden="true" />
              Live playground · No account needed
            </p>
            <h1 className="display mt-3 text-3xl tracking-tight sm:text-5xl">Order as a guest. Cook it in the kitchen.</h1>
            <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)] sm:text-base">
              Everything runs in this tab. Tap a dish on the guest phone, place the order, then accept and cook it on the kitchen screen.
            </p>
          </div>
          <RegionPicker label="Venue in" />
        </div>

        {/* Scenarios */}
        <section aria-label="Guided scenarios" className="mt-6 rounded-2xl border border-[var(--rule)] bg-[var(--paper-2)]/60 p-3 sm:p-4">
          <div className="flex items-center gap-3">
            <p className="hidden shrink-0 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-soft)] md:block">1-click scenarios</p>
            <div className="-mx-1 flex flex-1 gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:pb-0">
              <button type="button" className={scenarioBtn} onClick={() => runScenario(SCENARIO_COFFEE, "Morning coffee rush: three tickets added to the kitchen.")}>
                <span aria-hidden>☕</span> Morning coffee rush
              </button>
              <button type="button" className={scenarioBtn} onClick={() => runScenario(SCENARIO_DINNER, "Dinner service: two tickets added, one with an allergy alert.")}>
                <span aria-hidden>🍔</span> Dinner + allergy alert
              </button>
              <button type="button" className={scenarioBtn} onClick={() => toggleSoldOut("almond-croissant", true)}>
                <span aria-hidden>🚫</span> {soldOut.has("almond-croissant") ? "Restore 86'd croissant" : "Test 86'd / sold-out sync"}
              </button>
              <button type="button" aria-expanded={phonePanel} aria-controls="phone-demo" className={scenarioBtn} onClick={() => setPhonePanel((v) => !v)}>
                <span aria-hidden>📱</span> Scan on real phone
              </button>
              <button type="button" className={`${scenarioBtn} text-[var(--ink-soft)]`} onClick={reset}>
                <Icons.reset size={15} /> Reset demo
              </button>
            </div>
          </div>

          {phonePanel && (
            <div id="phone-demo" className="rise-in mt-3 grid gap-4 rounded-xl border border-[var(--rule)] bg-[var(--ticket)] p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
              <div>
                <h2 className="display text-xl">Test multi-device sync with your own phone</h2>
                <p className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">
                  We&apos;ll open a temporary demo kitchen with a real Table 4 QR code. Scan it, send the sample order from your phone, and watch this screen update live.
                </p>
              </div>
              <div className="flex flex-col items-start gap-2">
                <button type="button" className="btn btn-chili min-h-11 px-5" disabled={busy} onClick={openPhoneDemo}>
                  <Icons.qr size={16} />
                  {busy ? "Opening…" : "Open demo kitchen"}
                </button>
                {error && (
                  <p className="text-sm text-[var(--chili-dark)]" role="alert">
                    {error}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Guided steps */}
        <ol className="mt-5 hidden items-center gap-2 text-sm lg:flex" aria-label="How to use the playground">
          {["Tap a dish on the guest phone", "Place the order", "Accept & cook it on the kitchen screen"].map((label, index) => {
            const n = index + 1;
            const state = n < step ? "done" : n === step ? "current" : "todo";
            return (
              <li key={label} className="flex items-center gap-2" aria-current={state === "current" ? "step" : undefined}>
                {index > 0 && <span className="h-px w-8 bg-[var(--rule)]" aria-hidden />}
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    state === "done" ? "bg-[var(--sage)] text-white" : state === "current" ? "bg-[var(--chili)] text-white" : "bg-[var(--paper-2)] text-[var(--ink-soft)]"
                  }`}
                >
                  {state === "done" ? <Icons.check size={13} /> : n}
                </span>
                <span className={state === "current" ? "font-semibold" : "text-[var(--ink-soft)]"}>{label}</span>
              </li>
            );
          })}
        </ol>

        {/* Mobile switcher */}
        <div className="sticky top-0 z-20 -mx-4 mt-4 border-b border-[var(--rule)] bg-[var(--paper)]/95 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
          <div role="group" aria-label="Choose screen" className="grid grid-cols-2 rounded-xl border border-[var(--rule)] bg-[var(--ticket)] p-1">
            {(["guest", "kitchen"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => {
                  setView(v);
                  setBanner(null);
                }}
                className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg text-sm! font-semibold! transition ${
                  view === v ? "bg-[var(--ink)] text-[var(--ticket)]" : "text-[var(--ink-soft)]"
                }`}
              >
                {v === "guest" ? <Icons.phone size={16} /> : <Icons.kitchen size={16} />}
                {v === "guest" ? "Guest Phone" : "Kitchen Screen"}
                {v === "kitchen" && kitchen.tickets.length > 0 && (
                  <span className="min-w-5 rounded-full bg-[var(--chili)] px-1.5 text-xs leading-5 text-white">{kitchen.tickets.length}</span>
                )}
              </button>
            ))}
          </div>
          {banner && banner.target !== view && (
            <button
              type="button"
              onClick={() => {
                setView(banner.target);
                setBanner(null);
              }}
              className="rise-in mt-2 flex w-full items-center justify-between gap-2 rounded-lg bg-[var(--sage)] px-3 py-2 text-left text-sm! font-semibold! text-white"
            >
              {banner.text}
              <Icons.arrowRight size={16} className="shrink-0" />
            </button>
          )}
        </div>

        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>

        {/* Split screen */}
        <div className="mt-4 grid gap-6 lg:mt-5 lg:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
          {/* Guest phone */}
          <section aria-labelledby="guest-heading" className={`${view === "guest" ? "block" : "hidden"} lg:block`}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="guest-heading" className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-soft)]">
                Guest phone
              </h2>
              <div role="group" aria-label="Order source" className="inline-flex rounded-lg border border-[var(--rule)] bg-[var(--ticket)] p-0.5">
                {SOURCE_OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={source === o.value}
                    title={o.hint}
                    onClick={() => setSource(o.value)}
                    className={`rounded-md px-2.5 py-1 text-xs! font-semibold! transition ${
                      source === o.value ? "bg-[var(--ink)] text-[var(--ticket)]" : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mx-auto max-w-[400px] rounded-[2.4rem] border-[10px] border-[var(--board)] bg-[var(--board)] shadow-[var(--shadow)]">
              <div className="relative flex h-[680px] flex-col overflow-hidden rounded-[1.8rem] bg-[var(--ticket)]">
                {/* Venue header */}
                <div className="border-b border-[var(--rule)] px-4 pb-3 pt-4">
                  <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-[var(--rule)]" aria-hidden />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--chili-dark)]">
                        {source === "qr" ? "Table 4 · Scanned QR" : source === "waiter" ? `Waiter · Table ${waiterTable}` : "Pickup order"}
                      </p>
                      <p className="display truncate text-xl">{region.venue}</p>
                      <p className="text-xs text-[var(--ink-soft)]">
                        {region.venueKind} · {region.city}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#cfe3d6] px-2.5 py-0.5 text-[11px] font-semibold text-[#1e3d2e]">Open</span>
                  </div>
                  {source === "waiter" && (
                    <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-[var(--ink-soft)]">
                      Table
                      <select
                        value={waiterTable}
                        onChange={(e) => setWaiterTable(Number(e.target.value))}
                        className="rounded-md border border-[var(--rule)] bg-white px-2 py-1 text-[var(--ink)]"
                      >
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>

                {/* Order tracker */}
                {trackedId !== null && (
                  <div className="border-b border-[var(--rule)] bg-[var(--paper)] px-4 py-2.5" aria-label="Your last order">
                    {tracked ? (
                      <>
                        <p className="text-xs font-semibold">
                          Your order · {tracked.label} — <span className="text-[var(--chili-dark)]">{STATUS_LABEL[tracked.status]}</span>
                        </p>
                        <ol className="mt-1.5 grid grid-cols-4 gap-1">
                          {TRACK_STEPS.map((s, i) => {
                            const reached = TRACK_STEPS.findIndex((x) => x.status === tracked.status) >= i;
                            return (
                              <li key={s.status} className="text-center">
                                <span className={`block h-1.5 rounded-full transition-colors ${reached ? "bg-[var(--sage)]" : "bg-[var(--rule)]"}`} />
                                <span className={`mt-1 block text-[10px] font-semibold ${reached ? "text-[var(--ink)]" : "text-[var(--ink-soft)]"}`}>{s.guest}</span>
                              </li>
                            );
                          })}
                        </ol>
                      </>
                    ) : (
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1e3d2e]">
                        <Icons.check size={14} /> Your last order was served. Enjoy!
                      </p>
                    )}
                  </div>
                )}

                {/* Categories */}
                <div className="flex gap-1.5 overflow-x-auto border-b border-[var(--rule)] px-3 py-2" role="group" aria-label="Menu categories">
                  {DEMO_CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={category === c}
                      onClick={() => setCategory(c)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-xs! font-semibold! transition ${
                        category === c ? "bg-[var(--ink)] text-[var(--ticket)]" : "bg-[var(--paper)] text-[var(--ink-soft)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                {/* Menu */}
                <ul className="flex-1 space-y-2 overflow-y-auto px-3 py-3">
                  {DEMO_MENU.filter((i) => i.category === category).map((item) => {
                    const out = soldOut.has(item.id);
                    const inCart = cart.filter((l) => l.itemId === item.id).reduce((s, l) => s + l.qty, 0);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          disabled={out}
                          onClick={() => openCustomizer(item.id)}
                          className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                            out
                              ? "cursor-not-allowed border-dashed border-[var(--rule)] bg-[var(--paper)]/60"
                              : "border-[var(--rule)] bg-white hover:border-[var(--ink-soft)] hover:shadow-[var(--shadow-sm)]"
                          } ${flashItem === item.id ? "cart-pop ring-2 ring-[var(--chili)]" : ""}`}
                        >
                          <span className="min-w-0 flex-1">
                            <span className={`block text-sm font-semibold ${out ? "text-[var(--ink-soft)] line-through" : ""}`}>{item.name}</span>
                            <span className="block truncate text-xs text-[var(--ink-soft)]">{out ? "Sold out today" : item.description}</span>
                            {item.contains && !out && <span className="mt-0.5 block text-[11px] text-[var(--ink-soft)]">Contains: {item.contains}</span>}
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <span className="text-sm font-semibold tabular-nums">{formatMoney(localPrice(item.usd, region), region)}</span>
                            {out ? (
                              <span className="rounded bg-[var(--rule)] px-1.5 py-0.5 text-[10px] font-bold uppercase">Sold out</span>
                            ) : (
                              <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-[var(--ink)] px-1.5 text-xs font-bold text-[var(--ticket)]">
                                {inCart ? inCart : <Icons.plus size={14} />}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {/* Cart */}
                <div className="border-t border-[var(--rule)] bg-[var(--paper)] px-3 pb-3 pt-2.5">
                  {cart.length === 0 ? (
                    <div className="flex items-center justify-between gap-2 py-1 text-xs text-[var(--ink-soft)]">
                      <span>Your order is empty — tap a dish.</span>
                      <button type="button" onClick={addSampleCart} className="font-semibold! text-[var(--ink)] underline">
                        Add a sample order
                      </button>
                    </div>
                  ) : (
                    <>
                      <ul className="max-h-24 space-y-1 overflow-y-auto text-xs">
                        {cart.map((l) => (
                          <li key={l.key} className="flex items-start justify-between gap-2">
                            <span>
                              <strong>{l.qty}×</strong> {demoItem(l.itemId).name}
                              {l.mods.length > 0 && <span className="text-[var(--chili-dark)]"> · {l.mods.join(", ")}</span>}
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${demoItem(l.itemId).name}`}
                              onClick={() => setCart((c) => c.filter((x) => x.key !== l.key))}
                              className="shrink-0 rounded px-1 text-[var(--ink-soft)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]"
                            >
                              ✕
                            </button>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Allergy notes for the kitchen">
                        {ALLERGY_NOTES.map((note) => {
                          const on = allergies.includes(note);
                          return (
                            <button
                              key={note}
                              type="button"
                              aria-pressed={on}
                              onClick={() => setAllergies((a) => (on ? a.filter((x) => x !== note) : [...a, note]))}
                              className={`rounded-full border px-2 py-0.5 text-[11px]! font-semibold! transition ${
                                on ? "border-[var(--chili)] bg-[var(--chili)] text-white" : "border-[var(--rule)] bg-white text-[var(--ink-soft)] hover:text-[var(--ink)]"
                              }`}
                            >
                              {on ? "⚠ " : "+ "}
                              {note}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={placeOrder}
                    className="btn btn-chili mt-2.5 min-h-12 w-full justify-between px-4"
                  >
                    <span>Place order to kitchen</span>
                    <span className="tabular-nums">{cartCount ? `${cartCount} · ${formatMoney(totals.total, region)}` : <Icons.arrowRight size={16} />}</span>
                  </button>
                  <p className="mt-1.5 text-center text-[11px] text-[var(--ink-soft)]">
                    {taxHint(region)} · Pay by {region.payments.toLowerCase()}
                  </p>
                </div>

                {/* Customizer sheet */}
                {customItem && (
                  <div className="absolute inset-0 z-10 flex flex-col justify-end bg-black/35" onClick={() => setCustomizing(null)}>
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="customize-title"
                      className="rise-in rounded-t-2xl bg-[var(--ticket)] p-4 shadow-[var(--shadow)]"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setCustomizing(null);
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 id="customize-title" className="display text-xl">
                            {customItem.name}
                          </h3>
                          <p className="text-xs text-[var(--ink-soft)]">{customItem.description}</p>
                          {customItem.contains && <p className="mt-1 text-[11px] font-semibold text-[var(--chili-dark)]">Contains: {customItem.contains}</p>}
                        </div>
                        <button type="button" aria-label="Close" onClick={() => setCustomizing(null)} className="rounded-md p-1 text-[var(--ink-soft)] hover:bg-[var(--paper)]">
                          ✕
                        </button>
                      </div>
                      <fieldset className="mt-3">
                        <legend className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-soft)]">Options</legend>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {customItem.modifiers.map((mod) => {
                            const on = draftMods.includes(mod);
                            return (
                              <label
                                key={mod}
                                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--ink)] ${
                                  on ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--ticket)]" : "border-[var(--rule)] bg-white hover:border-[var(--ink-soft)]"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  className="sr-only"
                                  checked={on}
                                  onChange={() => setDraftMods((m) => (on ? m.filter((x) => x !== mod) : [...m, mod]))}
                                />
                                {on ? "✓ " : ""}
                                {mod}
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                      <div className="mt-4 flex items-center gap-3">
                        <div className="flex items-center rounded-lg border border-[var(--rule)] bg-white">
                          <button type="button" aria-label="Decrease quantity" onClick={() => setDraftQty((q) => Math.max(1, q - 1))} className="p-2.5">
                            <Icons.minus size={14} />
                          </button>
                          <span className="w-6 text-center text-sm font-bold tabular-nums" aria-live="polite">
                            {draftQty}
                          </span>
                          <button type="button" aria-label="Increase quantity" onClick={() => setDraftQty((q) => Math.min(9, q + 1))} className="p-2.5">
                            <Icons.plus size={14} />
                          </button>
                        </div>
                        <button type="button" autoFocus onClick={addToCart} className="btn btn-ink min-h-11 flex-1 justify-between">
                          <span>Add to order</span>
                          <span className="tabular-nums">{formatMoney(localPrice(customItem.usd, region) * draftQty, region)}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Kitchen display */}
          <section aria-labelledby="kitchen-heading" className={`${view === "kitchen" ? "block" : "hidden"} min-w-0 lg:block`}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="kitchen-heading" className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-soft)]">
                Kitchen screen
              </h2>
              <span className="text-xs text-[var(--ink-soft)]">Cleared this session: {kitchen.cleared}</span>
            </div>

            <div className="kitchen-grid flex min-h-[680px] flex-col rounded-[var(--radius-lg)] border border-[#3a3129] bg-[var(--board)] p-4 text-[var(--ticket)] shadow-[var(--shadow)] sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3a3129] pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#4ade80]" aria-hidden />
                  <p className="font-semibold text-white">Kitchen Display · Live service</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                  <span className="rounded-full bg-[#3b1d18] px-2.5 py-1 text-[#f6b6a8]">{counts.new} new</span>
                  <span className="rounded-full bg-[#3a2e12] px-2.5 py-1 text-[#f3d27a]">{counts.cooking} cooking</span>
                  <span className="rounded-full bg-[#1d3328] px-2.5 py-1 text-[#86efac]">{counts.ready} ready</span>
                  <span className="rounded-full border border-[#51453b] px-2.5 py-1 text-[#c9b89a]">{region.timezone}</span>
                </div>
              </div>

              <div className="mt-4 flex-1">
                {kitchen.tickets.length === 0 ? (
                  <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed border-[#3a3129] p-6 text-center">
                    <Icons.kitchen size={34} className="text-[#7a6a5a]" />
                    <p className="mt-3 text-lg font-semibold text-[#e4d7c5]">No open tickets yet</p>
                    <p className="mt-1 max-w-sm text-sm text-[#c9b89a]">
                      Place an order from the guest phone, or try a 1-click scenario like the morning coffee rush.
                    </p>
                    <button
                      type="button"
                      onClick={() => runScenario(SCENARIO_COFFEE, "Morning coffee rush: three tickets added to the kitchen.")}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#51453b] bg-[#211b16] px-3.5 py-2 text-sm! font-semibold! transition hover:border-[#edb39f]"
                    >
                      <span aria-hidden>☕</span> Start a coffee rush
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {kitchen.tickets.map((ticket) => (
                      <KdsTicket
                        key={ticket.id}
                        ticket={ticket}
                        now={now}
                        step={nextStep(ticket.status)}
                        onStep={(at) => advance(ticket.id, ticket.status, at)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Pickup status strip */}
              <div className="mt-4 rounded-xl border border-[#3a3129] bg-[#1c1713] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#c9b89a]">Pickup screen · what guests at the counter see</p>
                <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-[#c9b89a]">Preparing</p>
                    <p className="mt-1 flex min-h-7 flex-wrap gap-1.5">
                      {pickups.filter((t) => t.status !== "ready").map((t) => (
                        <span key={t.id} className="rounded-md bg-[#3a2e12] px-2 py-0.5 font-mono font-bold text-[#f3d27a]">
                          #{t.pickupNo}
                        </span>
                      ))}
                      {pickups.every((t) => t.status === "ready") && <span className="text-xs text-[#7a6a5a]">—</span>}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#c9b89a]">Ready to collect</p>
                    <p className="mt-1 flex min-h-7 flex-wrap gap-1.5">
                      {pickups.filter((t) => t.status === "ready").map((t) => (
                        <span key={t.id} className="rise-in rounded-md bg-[#1d3328] px-2 py-0.5 font-mono font-bold text-[#86efac]">
                          #{t.pickupNo}
                        </span>
                      ))}
                      {!pickups.some((t) => t.status === "ready") && <span className="text-xs text-[#7a6a5a]">—</span>}
                    </p>
                  </div>
                </div>
              </div>

              {/* 86 board */}
              <div className="mt-3 rounded-xl border border-[#3a3129] bg-[#1c1713] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#c9b89a]">
                  86 board · tap to mark sold out (syncs to the guest menu instantly)
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {DEMO_MENU.map((item) => {
                    const out = soldOut.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={out}
                        onClick={() => toggleSoldOut(item.id)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs! font-semibold! transition ${
                          out ? "border-[var(--chili)] bg-[var(--chili)] text-white" : "border-[#51453b] text-[#e4d7c5] hover:border-[#7a6a5a]"
                        }`}
                      >
                        {out && <Icons.ban size={12} />}
                        {item.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom CTA */}
        <div className="mt-10 flex flex-col items-start justify-between gap-5 rounded-2xl border border-[var(--rule)] bg-[var(--ticket)] p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="display text-2xl sm:text-3xl">Like what you see? Run it in your venue.</h2>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">45-day free trial · No credit card · 0% order commission · Works on devices you already own.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-chili min-h-11 px-6">
              Start 45-day free trial
            </Link>
            <Link href="/" className="btn btn-ghost min-h-11 px-5">
              Back to overview
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
