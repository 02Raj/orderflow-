"use client";

import { ModifierPicker } from "@/components/modifier-picker";
import { modifierSelectionError } from "@/lib/modifiers";

import { ApiError, api, formatMoney } from "@/lib/api";
import { computeTotals, taxGuestHint } from "@/lib/tax";
import { MenuCategory, MenuItem, Order } from "@/lib/types";
type GuestTicket = Pick<Order, "id" | "orderNumber" | "status" | "rejectionReason">;
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

interface VenuePayload {
  restaurant: {
    name: string;
    currency: string;
    locale: string;
    taxLabel: string;
    taxInclusive: boolean;
    taxRateBp: number;
    pickupEstimateMinutes?: number | null;
  };
  table: { id: string; number: number; label: string | null } | null;
  orderingEnabled: boolean;
  orderingMessage?: string;
  menu: { categories: MenuCategory[]; items: MenuItem[] };
}

interface CartLine {
  key: string;
  menuItemId: string;
  name: string;
  unitPriceMinor: number;
  quantity: number;
  note: string;
  modifierIds: string[];
  modifierNames: string[];
}

interface PendingAttempt {
  clientRef: string;
  customerName?: string;
  note?: string;
  expectedTotalMinor?: number;
  lines: { menuItemId: string; quantity: number; note?: string; modifierIds: string[]; expectedUnitPriceMinor?: number }[];
  cart: CartLine[];
}

function reconcileCart(cart: CartLine[], menu: VenuePayload["menu"]) {
  const items = new Map(menu.items.map((item) => [item.id, item]));
  const notices: string[] = [];
  const lines = cart.flatMap((line) => {
    const item = items.get(line.menuItemId);
    if (!item?.isAvailable) {
      notices.push(`${line.name} is unavailable and was removed.`);
      return [];
    }
    const modifiers = item.modifiers.filter((option) => line.modifierIds.includes(option.id));
    if (modifiers.length !== line.modifierIds.length || modifierSelectionError(item.modifierGroups ?? [], item.modifiers, line.modifierIds)) {
      notices.push(`Options for ${line.name} changed. Add it again to choose your options.`);
      return [];
    }
    const unitPriceMinor = item.priceMinor + modifiers.reduce((sum, option) => sum + option.priceAdjustmentMinor, 0);
    if (unitPriceMinor !== line.unitPriceMinor) notices.push(`The price of ${item.name} changed.`);
    return [{ ...line, name: item.name, unitPriceMinor, modifierNames: modifiers.map((option) => option.name) }];
  });
  return { lines, notices: [...new Set(notices)] };
}

export default function GuestOrderPage() {
  const { slug, token } = useParams<{ slug: string; token?: string }>();
  const pickup = token === undefined;
  const [data, setData] = useState<VenuePayload | null>(null);
  const [error, setError] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [placed, setPlaced] = useState<GuestTicket | null>(null);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(false);
  const [attempt, setAttempt] = useState<PendingAttempt | null>(null);
  const [trackingError, setTrackingError] = useState(false);
  const [cartNotice, setCartNotice] = useState("");
  const [reviewRequired, setReviewRequired] = useState(false);
  const sending = useRef(false);
  const menuPath = `/public/venues/${encodeURIComponent(slug)}/${pickup ? "pickup" : `tables/${encodeURIComponent(token)}`}`;
  const pendingKey = `orderflow:pending:${slug}:${token ?? "pickup"}`;
  const placedKey = `orderflow:placed:${slug}:${token ?? "pickup"}`;
  const trackingFinished = placed?.status === "served" || placed?.status === "cancelled";

  useEffect(() => {
    const controller = new AbortController();
    let loaded = false;
    let loading = false;
    const refresh = async () => {
      if (loading || sending.current || (loaded && document.visibilityState === "hidden")) return;
      loading = true;
      try {
        const menu = await api<VenuePayload>(menuPath, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) });
        if (controller.signal.aborted || sending.current) return;
        setData(menu);
        if (!loaded) setError("");
        loaded = true;
      } catch (err) {
        if (!loaded && !controller.signal.aborted) setError(err instanceof Error ? err.message : "Menu unavailable");
      } finally {
        loading = false;
      }
    };
    const interval = window.setInterval(refresh, 20_000);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    void refresh();
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [menuPath]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = sessionStorage.getItem(pendingKey);
      if (saved) {
        try {
          const pending = JSON.parse(saved) as PendingAttempt;
          setAttempt(pending);
          setCart(pending.cart);
          setName(pending.customerName ?? "");
          setNote(pending.note ?? "");
          return;
        } catch { sessionStorage.removeItem(pendingKey); }
      }
      setTrackingId(sessionStorage.getItem(placedKey));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pendingKey, placedKey]);

  useEffect(() => {
    if (!trackingId || trackingFinished) return;
    const controller = new AbortController();
    let timer: number;
    async function refresh() {
      try {
        const order = await api<GuestTicket>(`${menuPath}/orders/${trackingId}`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        });
        if (controller.signal.aborted) return;
        setPlaced(order);
        setTrackingError(false);
        if (order.status === "served" || order.status === "cancelled") return;
      } catch (err) {
        if (controller.signal.aborted) return;
        setTrackingError(true);
        if (err instanceof ApiError && err.status === 404) return;
      }
      timer = window.setTimeout(refresh, 3000);
    }
    void refresh();
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [menuPath, trackingFinished, trackingId]);

  function dismissTracking() {
    sessionStorage.removeItem(placedKey);
    setPlaced(null);
    setTrackingId(null);
    setTrackingError(false);
  }

  function clearAttempt() {
    if (attempt) {
      setAttempt(null);
      sessionStorage.removeItem(pendingKey);
    }
  }

  const lineGross = useMemo(
    () => cart.reduce((sum, line) => sum + line.unitPriceMinor * line.quantity, 0),
    [cart],
  );
  const totals = useMemo(() => {
    if (!data) return null;
    return computeTotals(lineGross, {
      taxRateBp: data.restaurant.taxRateBp,
      taxInclusive: data.restaurant.taxInclusive,
    });
  }, [data, lineGross]);

  function addItem(item: MenuItem, modifierIds: string[]) {
    if (attempt) return;
    const mods = item.modifiers.filter((m) => modifierIds.includes(m.id));
    const unit = item.priceMinor + mods.reduce((sum, m) => sum + m.priceAdjustmentMinor, 0);
    const key = `${item.id}:${modifierIds.slice().sort().join(",")}`;
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(99, l.quantity + 1) } : l));
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: item.name,
          unitPriceMinor: unit,
          quantity: 1,
          note: "",
          modifierIds,
          modifierNames: mods.map((m) => m.name),
        },
      ];
    });
    setPop(true);
    window.setTimeout(() => setPop(false), 280);
  }

  function changeQuantity(key: string, delta: number) {
    if (attempt) return;
    setCart((current) => current
      .map((line) => line.key === key ? { ...line, quantity: Math.min(99, line.quantity + delta) } : line)
      .filter((line) => line.quantity > 0));
  }

  async function place() {
    if (!cart.length || sending.current) return;
    if (pickup && !attempt && !reviewRequired && !name.trim()) {
      setError("Enter a pickup name so staff can find your order.");
      return;
    }
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      if (reviewRequired) {
        await reviewCart();
        return;
      }
      const request: PendingAttempt = attempt ?? {
        clientRef: crypto.randomUUID(),
        customerName: name || undefined,
        note: note || undefined,
        expectedTotalMinor: totals?.totalMinor,
        lines: cart.map((line) => ({
          menuItemId: line.menuItemId,
          quantity: line.quantity,
          note: line.note || undefined,
          modifierIds: line.modifierIds,
          expectedUnitPriceMinor: line.unitPriceMinor,
        })),
        cart,
      };
      setAttempt(request);
      sessionStorage.setItem(pendingKey, JSON.stringify(request));
      const order = await api<GuestTicket>(
        `${menuPath}/orders`,
        {
        method: "POST",
        signal: AbortSignal.timeout(10000),
          json: { clientRef: request.clientRef, customerName: request.customerName, note: request.note,
            expectedTotalMinor: request.expectedTotalMinor, lines: request.lines },
        },
      );
      sessionStorage.removeItem(pendingKey);
      sessionStorage.setItem(placedKey, order.id);
      setAttempt(null);
      setPlaced(order);
      setTrackingId(order.id);
      setCart([]);
      setCartNotice("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        sessionStorage.removeItem(pendingKey);
        setAttempt(null);
        setReviewRequired(true);
        await reviewCart();
      } else if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429) {
        clearAttempt();
        sessionStorage.removeItem(pendingKey);
        setAttempt(null);
        setError(err.message);
      } else {
        setError(`${err instanceof Error ? err.message : "Could not confirm the ticket"}. Retry checks the same order, so it will not send a duplicate.`);
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  async function reviewCart() {
    try {
      const latest = await api<VenuePayload>(menuPath, { signal: AbortSignal.timeout(8000) });
      const updated = reconcileCart(cart, latest.menu);
      setData(latest);
      setCart(updated.lines);
      setCartNotice([...(updated.notices.length ? updated.notices : ["The menu or total changed."]),
        ...(updated.lines.length ? ["Review your cart, then send it when you're ready."] : [])].join(" "));
      setReviewRequired(false);
    } catch {
      setCartNotice("We couldn't refresh the menu. Tap Refresh cart to try again.");
    }
  }

  if (trackingId && !placed) {
    return <main className="mx-auto max-w-md px-5 py-16 text-center">
      <h1 className="display text-3xl">Your order</h1>
      <p className="mt-3 text-sm" role="status">{trackingError ? "Status is unavailable. Please check with the restaurant." : "Checking your order status…"}</p>
      {trackingError && <button type="button" className="btn btn-ghost mt-4" onClick={dismissTracking}>Back to the menu</button>}
    </main>;
  }

  if (error && !data) {
    return (
      <main className="mx-auto max-w-md px-5 py-16 text-center">
        <h1 className="display text-3xl">{pickup ? "Pickup is not available" : "This table is not available"}</h1>
        <p className="mt-3 text-sm text-[var(--ink-soft)]">{error}</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="grid min-h-screen place-items-center">
        <div className="w-64">
          <div className="skeleton h-8 w-40" />
          <div className="skeleton mt-4 h-24 w-full" />
        </div>
      </main>
    );
  }

  if (placed) {
    const steps = ["new", "accepted", "preparing", "ready", "served"];
    const step = steps.indexOf(placed.status);
    return (
      <main className="mx-auto max-w-md px-5 py-16 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--chili)]" role="status">
          {placed.status === "cancelled" ? "Ticket cancelled" :
            step < 1 ? "Sent · Waiting for kitchen" : step < 3 ? "Kitchen is preparing" : step === 3 ? "Ready" : "Served"}
        </p>
        <h1 className="display mt-3 text-4xl">#{placed.orderNumber}</h1>
        <ol className="mx-auto mt-8 flex max-w-xs justify-between text-[11px] font-medium text-[var(--ink-soft)]">
          {["Sent", "Kitchen", "Ready"].map((label, i) => (
            <li key={label} className={step >= (i === 0 ? 0 : i === 1 ? 1 : 3) ? "text-[var(--chili)]" : ""}>
              <span className="mx-auto mb-1 block h-2 w-2 rounded-full bg-current" />
              {label}
            </li>
          ))}
        </ol>
        <p className="mt-6 text-[var(--ink-soft)]">
          {placed.status === "cancelled"
            ? placed.rejectionReason || "Please speak to a team member about this order."
            : pickup ? "Show this number at the counter. Pay when you pick up."
              : `Table ${data.table?.number}. Pay at the table as usual.`}
        </p>
        {trackingError ? <p className="mt-3 text-sm text-[var(--chili)]">Status is temporarily unavailable. Your order number is saved here.</p> : null}
        <button className="btn btn-ghost mt-8" onClick={dismissTracking}>
          Order something else
        </button>
      </main>
    );
  }

  return (
    <main className={`mx-auto max-w-lg ${cart.length ? "pb-[60dvh]" : "pb-8"}`}>
      <header className="border-b border-[var(--rule)] px-5 py-7">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--chili)]">
          {pickup ? "Pickup · Pay at counter" : `Table ${data.table?.number}`}
        </p>
        <h1 className="display mt-2 text-3xl">{data.restaurant.name}</h1>
        <p className="mt-2 text-sm text-[var(--ink-soft)]">Tap a dish to add it. No account needed.</p>
        {pickup && data.orderingEnabled && data.restaurant.pickupEstimateMinutes && (
          <p className="mt-2 text-sm text-[var(--ink-soft)]">Estimated prep after acceptance is about {data.restaurant.pickupEstimateMinutes} min.</p>
        )}
        <p className="mt-2 text-xs text-[var(--ink-soft)]">
          {taxGuestHint(
            data.restaurant.taxInclusive,
            data.restaurant.taxLabel,
            data.restaurant.taxRateBp,
          )}{" "}
          Your ticket goes only to this restaurant. We do not take card details.{" "}
          <a href="/privacy" className="underline">
            Privacy
          </a>
        </p>
        {!data.orderingEnabled ? (
          <p className="mt-3 rounded-xl bg-[#f3d0c8] px-3 py-2 text-sm">
            {data.orderingMessage ?? "This venue is not taking digital orders right now."}
          </p>
        ) : null}
      </header>

      {!cart.length && cartNotice && <p className="mx-5 mt-4 rounded-xl bg-[#fff4d6] p-3 text-sm" role="status">{cartNotice}</p>}

      {data.menu.categories.map((cat) => {
        const catItems = data.menu.items.filter((i) => i.categoryId === cat.id);
        if (!catItems.length) return null;
        return (
          <section key={cat.id} className="px-5 py-6">
            <h2 className="display border-b border-[var(--rule)] pb-2 text-2xl">{cat.name}</h2>
            <ul>
              {catItems.map((item) => (
                <GuestItem
                  key={item.id}
                  item={item}
                  currency={data.restaurant.currency}
                  locale={data.restaurant.locale}
                  taxInclusive={data.restaurant.taxInclusive}
                  disabled={!data.orderingEnabled || !!attempt}
                  onAdd={addItem}
                />
              ))}
            </ul>
          </section>
        );
      })}

      {cart.length ? (
        <footer
          className={`fixed inset-x-0 bottom-0 border-t border-[var(--ink)] bg-[var(--ticket)] p-4 ${
            pop ? "cart-pop" : ""
          }`}
        >
          <div className="mx-auto max-h-[55dvh] max-w-lg overflow-y-auto">
            {cartNotice && <p className="rounded-xl bg-[#fff4d6] p-3 text-sm" role="status">{cartNotice}</p>}
            {cart.map((line) => (
              <div key={line.key} className="flex items-center justify-between gap-2 py-1 text-sm">
                <span className="flex-1">{line.name}
                  {line.modifierNames.length ? ` (${line.modifierNames.join(", ")})` : ""}</span>
                <button type="button" className="rounded-lg border border-[var(--rule)] px-2 py-1" disabled={!!attempt}
                  aria-label={`Remove one ${line.name}`} onClick={() => changeQuantity(line.key, -1)}>−</button>
                <span>{line.quantity}</span>
                <button type="button" className="rounded-lg border border-[var(--rule)] px-2 py-1" disabled={!!attempt || line.quantity >= 99}
                  aria-label={`Add one ${line.name}`} onClick={() => changeQuantity(line.key, 1)}>+</button>
                <span>
                  {formatMoney(
                    line.unitPriceMinor * line.quantity,
                    data.restaurant.currency,
                    data.restaurant.locale,
                  )}
                </span>
              </div>
            ))}
            {totals && data.restaurant.taxRateBp > 0 ? (
              <div className="mt-3 space-y-1 border-t border-[var(--rule)] pt-2 text-sm">
                <div className="flex justify-between text-[var(--ink-soft)]">
                  <span>{data.restaurant.taxInclusive ? "Net" : "Subtotal"}</span>
                  <span>
                    {formatMoney(
                      totals.subtotalMinor,
                      data.restaurant.currency,
                      data.restaurant.locale,
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-[var(--ink-soft)]">
                  <span>{data.restaurant.taxLabel}</span>
                  <span>
                    {formatMoney(totals.taxMinor, data.restaurant.currency, data.restaurant.locale)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>{data.restaurant.taxInclusive ? "Total" : pickup ? "Due at pickup" : "Due at table"}</span>
                  <span>
                    {formatMoney(
                      totals.totalMinor,
                      data.restaurant.currency,
                      data.restaurant.locale,
                    )}
                  </span>
                </div>
              </div>
            ) : null}
            <input
              className="field mt-3"
              aria-label={pickup ? "Pickup name" : "Your name (optional)"}
              placeholder={pickup ? "Pickup name (required)" : "Your name (optional)"}
              autoComplete="given-name"
              maxLength={80}
              value={name}
              disabled={!!attempt}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="field mt-2"
              placeholder="Allergies or notes for the kitchen"
              maxLength={500}
              value={note}
              disabled={!!attempt}
              onChange={(e) => setNote(e.target.value)}
            />
            {error ? <p className="mt-2 text-sm text-[var(--chili)]" role="alert">{error}</p> : null}
            <button
              disabled={busy || (!data.orderingEnabled && !attempt && !reviewRequired)}
              onClick={place}
              className="btn btn-chili mt-3 w-full py-3"
            >
              {busy
                ? "Sending…"
                : reviewRequired ? "Refresh cart" : `${attempt ? "Retry same ticket" : pickup ? "Place pickup order" : "Send ticket"} · ${formatMoney(
                    totals?.totalMinor ?? lineGross,
                    data.restaurant.currency,
                    data.restaurant.locale,
                  )}`}
            </button>
          </div>
        </footer>
      ) : null}
    </main>
  );
}

function GuestItem({
  item,
  currency,
  locale,
  taxInclusive,
  disabled,
  onAdd,
}: {
  item: MenuItem;
  currency: string;
  locale: string;
  taxInclusive: boolean;
  disabled: boolean;
  onAdd: (item: MenuItem, modifierIds: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mods, setMods] = useState<string[]>([]);

  return (
    <li className="border-b border-[var(--rule)] py-4">
      <button
        className="flex w-full items-start justify-between gap-3 text-left"
        disabled={disabled}
        onClick={() => {
          if (item.modifiers.length || item.modifierGroups?.length) setOpen((v) => !v);
          else onAdd(item, []);
        }}
      >
        <span className="flex gap-3">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt="" className="h-16 w-16 rounded-xl object-cover" />
          ) : null}
          <span>
            <span className="block font-medium">{item.name}</span>
            {item.description ? (
              <span className="mt-1 block text-sm text-[var(--ink-soft)]">{item.description}</span>
            ) : null}
          </span>
        </span>
        <span className="text-right text-sm">
          {formatMoney(item.priceMinor, currency, locale)}
          {!taxInclusive ? (
            <span className="block text-[10px] font-normal uppercase tracking-wider text-[var(--ink-soft)]">
              + tax
            </span>
          ) : null}
        </span>
      </button>
      {open ? (
        <div className="mt-3 space-y-2">
          <ModifierPicker item={item} selected={mods} onChange={setMods} money={(minor) => formatMoney(minor, currency, locale)} />
          <button
            className="btn btn-ink px-3 py-2 text-xs"
            disabled={disabled || !!modifierSelectionError(item.modifierGroups ?? [], item.modifiers, mods)}
            onClick={() => {
              onAdd(item, mods);
              setOpen(false);
              setMods([]);
            }}
          >
            Add to ticket
          </button>
        </div>
      ) : null}
    </li>
  );
}
