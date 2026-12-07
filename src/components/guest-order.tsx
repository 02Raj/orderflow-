"use client";

import { ModifierPicker } from "@/components/modifier-picker";
import { GuestAllergenInfo } from "@/components/allergen-info";
import { GuestLanguagePicker, GuestLanguageProvider, useGuestLanguage } from "@/components/guest-language";
import { guestTag, type GuestMessage, type GuestValues } from "@/lib/guest-language";
import { GuestAssist } from "@/components/guest-assist";
import { GuestReview } from "@/components/guest-review";
import { TipPicker } from "@/components/tip-picker";
import { ALLERGENS } from "@/lib/allergens";
import { modifierSelectionError } from "@/lib/modifiers";
import { dishThumbnail } from "@/lib/dish-thumbnail";
import { normalizePromoCode, pickupPromoDiscount, type PickupPromo } from "@/lib/promo-codes";

import { ApiError, api, formatMoney } from "@/lib/api";
import { computeBill, formatTaxRate, itemTaxRateBp, venueTaxProfile } from "@/lib/tax";
import { MenuCategory, MenuItem, Order } from "@/lib/types";
import { useNow } from "@/lib/use-order-stream";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

type GuestTicket = Pick<Order, "id" | "orderNumber" | "status" | "rejectionReason">;

interface VenuePayload {
  restaurant: {
    name: string;
    currency: string;
    locale: string;
    taxLabel: string;
    taxInclusive: boolean;
    taxRateBp: number;
    takeawayTaxRateBp?: number | null;
    serviceChargeBp?: number;
    serviceChargeLabel?: string | null;
    municipalityFeeBp?: number;
    feesTaxable?: boolean;
    tipsEnabled?: boolean;
    paymentLinkUrl?: string | null;
    googleReviewUrl?: string | null;
    pickupEstimateMinutes?: number | null;
  };
  table: { id: string; number: number; label: string | null } | null;
  orderingEnabled: boolean;
  orderingReason?: "pickup" | "paused" | "closed";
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

interface GuestTableBill {
  ticketCount: number;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  paidMinor: number;
  balanceDueMinor: number;
  tickets: {
    id: string;
    orderNumber: number;
    status: string;
    totalMinor: number;
    paidMinor: number;
    createdAt: string;
    items: {
      id: string;
      name: string;
      quantity: number;
      lineTotalMinor: number;
      modifiers: string[];
    }[];
  }[];
}

interface PendingAttempt {
  clientRef: string;
  customerName?: string;
  note?: string;
  allergyRequest?: string[];
  allergyNote?: string;
  tipMinor?: number;
  pickupPhone?: string;
  scheduledFor?: string;
  expectedTotalMinor?: number;
  promo?: PickupPromo;
  lines: { menuItemId: string; quantity: number; note?: string; modifierIds: string[]; expectedUnitPriceMinor?: number }[];
  cart: CartLine[];
}

type Notice = { key: GuestMessage; values?: GuestValues };

const billStatusLabels: Readonly<Partial<Record<string, GuestMessage>>> = {
  new: "sent",
  accepted: "accepted",
  preparing: "preparing",
  ready: "ready",
  served: "served",
  cancelled: "cancelled",
  void: "void",
};

function reconcileCart(cart: CartLine[], menu: VenuePayload["menu"]) {
  const items = new Map(menu.items.map((item) => [item.id, item]));
  const notices: Notice[] = [];
  const lines = cart.flatMap((line) => {
    const item = items.get(line.menuItemId);
    if (!item?.isAvailable) {
      notices.push({ key: "itemRemoved", values: { item: line.name } });
      return [];
    }
    const modifiers = item.modifiers.filter((option) => line.modifierIds.includes(option.id));
    if (modifiers.length !== line.modifierIds.length || modifierSelectionError(item.modifierGroups ?? [], item.modifiers, line.modifierIds)) {
      notices.push({ key: "optionsChanged", values: { item: line.name } });
      return [];
    }
    const unitPriceMinor = item.priceMinor + modifiers.reduce((sum, option) => sum + option.priceAdjustmentMinor, 0);
    if (unitPriceMinor !== line.unitPriceMinor) notices.push({ key: "priceChanged", values: { item: item.name } });
    return [{ ...line, name: item.name, unitPriceMinor, modifierNames: modifiers.map((option) => option.name) }];
  });
  return { lines, notices };
}

export default function GuestOrderPage() {
  return <GuestLanguageProvider><GuestOrder /></GuestLanguageProvider>;
}

function GuestOrder() {
  const { language, t } = useGuestLanguage();
  const { slug, token } = useParams<{ slug: string; token?: string }>();
  const pickup = token === undefined;
  const [data, setData] = useState<VenuePayload | null>(null);
  const [error, setError] = useState<(Notice & { detail?: string }) | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [allergyRequest, setAllergyRequest] = useState<string[]>([]);
  const [allergyNote, setAllergyNote] = useState("");
  const [allergyOpen, setAllergyOpen] = useState(false);
  const [tip, setTip] = useState(0);
  const [pickupPhone, setPickupPhone] = useState("");
  const [pickupAt, setPickupAt] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [promo, setPromo] = useState<PickupPromo | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<GuestMessage | null>(null);
  const minuteNow = useNow(60_000);
  const pickupSlots = useMemo(() => {
    const lead = (data?.restaurant.pickupEstimateMinutes ?? 15) * 60_000;
    const step = 15 * 60_000;
    const first = Math.ceil((minuteNow + lead) / step) * step;
    return Array.from({ length: 12 }, (_, index) => new Date(first + index * step).toISOString());
  }, [minuteNow, data?.restaurant.pickupEstimateMinutes]);
  const [placed, setPlaced] = useState<GuestTicket | null>(null);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(false);
  const [attempt, setAttempt] = useState<PendingAttempt | null>(null);
  const [trackingError, setTrackingError] = useState(false);
  const [cartNotices, setCartNotices] = useState<Notice[]>([]);
  const cartNotice = [...new Set(cartNotices.map(({ key, values }) => t(key, values)))].join(" ");
  const [reviewRequired, setReviewRequired] = useState(false);
  const [tableBill, setTableBill] = useState<GuestTableBill | null>(null);
  const [billStatus, setBillStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [billKey, setBillKey] = useState<string | null>(null);
  const [showBill, setShowBill] = useState(false);
  const sending = useRef(false);
  const menuPath = `/public/venues/${encodeURIComponent(slug)}/${pickup ? "pickup" : `tables/${encodeURIComponent(token)}`}`;
  const pendingKey = `orderflow:pending:${slug}:${token ?? "pickup"}`;
  const placedKey = `orderflow:placed:${slug}:${token ?? "pickup"}`;
  const billStorageKey = `orderflow:bill:${slug}:${token}`;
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
        if (!loaded) setError(null);
        loaded = true;
      } catch (err) {
        if (!loaded && !controller.signal.aborted) {
          setError({ key: "menuUnavailable", detail: err instanceof ApiError ? err.message : undefined });
        }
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
    if (pickup || !billKey || !showBill) return;
    let request: AbortController | undefined;
    const loadBill = async () => {
      if (document.visibilityState === "hidden" || request) return;
      const controller = new AbortController();
      request = controller;
      try {
        const result = await api<GuestTableBill | null>(`${menuPath}/bill`, {
          headers: { "X-Guest-Bill-Key": billKey },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        });
        if (controller.signal.aborted) return;
        setTableBill(result);
        setBillStatus("ready");
      } catch {
        if (!controller.signal.aborted) {
          setTableBill(null);
          setBillStatus("unavailable");
        }
      } finally {
        if (request === controller) request = undefined;
      }
    };
    const showUnavailable = () => {
      request?.abort();
      request = undefined;
      setTableBill(null);
      setBillStatus("unavailable");
    };
    const interval = window.setInterval(loadBill, 15_000);
    window.addEventListener("online", loadBill);
    window.addEventListener("offline", showUnavailable);
    document.addEventListener("visibilitychange", loadBill);
    void loadBill();
    return () => {
      request?.abort();
      window.clearInterval(interval);
      window.removeEventListener("online", loadBill);
      window.removeEventListener("offline", showUnavailable);
      document.removeEventListener("visibilitychange", loadBill);
    };
  }, [menuPath, pickup, showBill, billKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!pickup) setBillKey(sessionStorage.getItem(billStorageKey));
      const saved = sessionStorage.getItem(pendingKey);
      if (saved) {
        try {
          const pending = JSON.parse(saved) as PendingAttempt;
          setAttempt(pending);
          setCart(pending.cart);
          setName(pending.customerName ?? "");
          setNote(pending.note ?? "");
          setAllergyRequest(pending.allergyRequest ?? []);
          setAllergyNote(pending.allergyNote ?? "");
          setTip(pending.tipMinor ?? 0);
          setPickupPhone(pending.pickupPhone ?? "");
          setPickupAt(pending.scheduledFor ?? "");
          setPromo(pending.promo ?? null);
          setPromoCode(pending.promo?.code ?? "");
          return;
        } catch { sessionStorage.removeItem(pendingKey); }
      }
      setTrackingId(sessionStorage.getItem(placedKey));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [billStorageKey, pendingKey, pickup, placedKey]);

  function openBill() {
    setTableBill(null);
    setBillStatus("loading");
    setShowBill(true);
  }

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

  const itemsTotalMinor = cart.reduce((sum, line) => sum + line.unitPriceMinor * line.quantity, 0);
  const promoDiscount = pickup && promo ? pickupPromoDiscount(promo, itemsTotalMinor) : 0;
  const totals = useMemo(() => {
    if (!data) return null;
    const items = new Map(data.menu.items.map((item) => [item.id, item]));
    return computeBill(
      cart.map((line) => ({
        grossMinor: line.unitPriceMinor * line.quantity,
        taxRateBp: itemTaxRateBp(items.get(line.menuItemId) ?? {}, data.restaurant, pickup),
      })),
      venueTaxProfile(data.restaurant, pickup),
      promoDiscount,
    );
  }, [data, cart, pickup, promoDiscount]);
  const payableTip = Math.min(tip, totals?.totalMinor ?? 0);

  async function applyPromo() {
    if (!pickup || promoBusy || sending.current || attempt) return;
    const code = normalizePromoCode(promoCode);
    if (!code) {
      setPromoError("promoInvalid");
      return;
    }
    setPromoBusy(true);
    setPromoError(null);
    try {
      const matched = await api<PickupPromo>(`${menuPath}/promo`, {
        method: "POST", json: { code }, signal: AbortSignal.timeout(8000),
      });
      setPromo(matched);
      setPromoCode(matched.code);
    } catch (err) {
      setPromoError(err instanceof ApiError && err.status === 422 ? "promoInvalid" : "promoRetry");
    } finally {
      setPromoBusy(false);
    }
  }

  function removePromo() {
    setPromo(null);
    setPromoCode("");
    setPromoError(null);
  }

  // Upsell suggestions: flagged dishes not already in the cart that need no option choices.
  const upsells = (data?.menu.items ?? []).filter((item) => item.isUpsell && !cart.some((line) => line.menuItemId === item.id) &&
    !modifierSelectionError(item.modifierGroups ?? [], item.modifiers, [])).slice(0, 6);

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
    if (!cart.length || sending.current || promoBusy || (promo && !promoDiscount && !attempt && !reviewRequired)) return;
    if (pickup && !attempt && !reviewRequired && !name.trim()) {
      setError({ key: "pickupNameError" });
      return;
    }
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      if (reviewRequired) {
        await reviewCart();
        return;
      }
      const request: PendingAttempt = attempt ?? {
        clientRef: crypto.randomUUID(),
        customerName: name || undefined,
        note: note || undefined,
        allergyRequest: allergyRequest.length ? allergyRequest : undefined,
        allergyNote: allergyRequest.length && allergyNote.trim() ? allergyNote.trim() : undefined,
        tipMinor: payableTip || undefined,
        pickupPhone: pickup && pickupPhone.trim() ? pickupPhone.trim() : undefined,
        scheduledFor: pickup && pickupAt ? pickupAt : undefined,
        expectedTotalMinor: totals?.totalMinor,
        promo: promoDiscount ? promo ?? undefined : undefined,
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
      const billAccessKey = pickup ? null : sessionStorage.getItem(billStorageKey) ?? crypto.randomUUID();
      if (billAccessKey) sessionStorage.setItem(billStorageKey, billAccessKey);
      const order = await api<GuestTicket>(
        `${menuPath}/orders`,
        {
          method: "POST",
          signal: AbortSignal.timeout(10_000),
          headers: billAccessKey ? { "X-Guest-Bill-Key": billAccessKey } : undefined,
          json: {
            clientRef: request.clientRef,
            customerName: request.customerName,
            note: request.note,
            allergyRequest: request.allergyRequest,
            allergyNote: request.allergyNote,
            tipMinor: request.tipMinor,
            pickupPhone: request.pickupPhone,
            scheduledFor: request.scheduledFor,
            expectedTotalMinor: request.expectedTotalMinor,
            promoCode: request.promo?.code,
            lines: request.lines,
          },
        },
      );
      sessionStorage.removeItem(pendingKey);
      sessionStorage.setItem(placedKey, order.id);
      setAttempt(null);
      setPlaced(order);
      setTrackingId(order.id);
      setCart([]);
      removePromo();
      setCartNotices([]);
      setBillKey(billAccessKey);
    } catch (err) {
      const errorCode = err instanceof ApiError && err.body !== null && typeof err.body === "object" && "error" in err.body
        ? err.body.error : null;
      if (errorCode === "promo_unavailable" || errorCode === "promo_cart") {
        clearAttempt();
        sessionStorage.removeItem(pendingKey);
        setAttempt(null);
        setPromo(null);
        setPromoError(errorCode === "promo_cart" ? "promoCart" : "promoInvalid");
      } else if (err instanceof ApiError && err.status === 409) {
        sessionStorage.removeItem(pendingKey);
        setAttempt(null);
        setReviewRequired(true);
        await reviewCart();
      } else if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429) {
        clearAttempt();
        sessionStorage.removeItem(pendingKey);
        setAttempt(null);
        setError({ key: "orderError", detail: err.message });
      } else {
        setError({ key: "retryError" });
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
      setCartNotices([
        ...(updated.notices.length ? updated.notices : [{ key: "menuChanged" } as const]),
        ...(updated.lines.length ? [{ key: "reviewCart" } as const] : []),
      ]);
      setReviewRequired(false);
    } catch {
      setCartNotices([{ key: "refreshFailed" }]);
    }
  }

  if (trackingId && !placed) {
    return <main className="mx-auto max-w-md px-5 py-16 text-center">
      <div className="mb-4 flex justify-end"><GuestLanguagePicker /></div>
      <h1 className="display text-3xl">{t("yourOrder")}</h1>
      <p className="mt-3 text-sm" role="status">{trackingError ? t("trackingUnavailable") : t("checkingOrder")}</p>
      {trackingError && <button type="button" className="btn btn-ghost mt-4" onClick={dismissTracking}>{t("backToMenu")}</button>}
    </main>;
  }

  if (error && !data) {
    return (
      <main className="mx-auto max-w-md px-5 py-16 text-center">
        <div className="mb-4 flex justify-end"><GuestLanguagePicker /></div>
        <h1 className="display text-3xl">{pickup ? t("pickupUnavailable") : t("tableUnavailable")}</h1>
        <p className="mt-3 text-sm text-[var(--ink-soft)]">{language === "en" && error.detail ? error.detail : t(error.key)}</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="grid min-h-screen place-items-center">
        <div className="w-64" role="status" aria-label={t("loadingMenu")}>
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
        <div className="mb-4 flex justify-end"><GuestLanguagePicker /></div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--chili)]" role="status">
          {placed.status === "cancelled" ? t("ticketCancelled") :
            step < 1 ? t("waitingKitchen") : step < 3 ? t("preparing") : step === 3 ? t("ready") : t("served")}
        </p>
        <h1 className="display mt-3 text-4xl">#{placed.orderNumber}</h1>
        <ol className="mx-auto mt-8 flex max-w-xs justify-between text-[11px] font-medium text-[var(--ink-soft)]">
          {[t("sent"), t("kitchen"), t("ready")].map((label, i) => (
            <li key={i} className={step >= (i === 0 ? 0 : i === 1 ? 1 : 3) ? "text-[var(--chili)]" : ""}>
              <span className="mx-auto mb-1 block h-2 w-2 rounded-full bg-current" />
              {label}
            </li>
          ))}
        </ol>
        <p className="mt-6 text-[var(--ink-soft)]">
          {placed.status === "cancelled"
            ? placed.rejectionReason || t("askAboutOrder")
            : pickup ? t("pickupInstructions")
              : t("tableInstructions", { number: data.table?.number ?? "" })}
        </p>
        {trackingError ? <p className="mt-3 text-sm text-[var(--chili)]">{t("trackingSaved")}</p> : null}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button className="btn btn-ghost" onClick={dismissTracking}>
            {t("orderMore")}
          </button>
          {!pickup && billKey && (
            <button type="button" className="btn btn-ink" aria-haspopup="dialog" onClick={openBill}>
              {t("viewBill")}
            </button>
          )}
          {pickup && data.restaurant.paymentLinkUrl && placed.status !== "cancelled" && (
            <a className="btn btn-ink" href={data.restaurant.paymentLinkUrl} target="_blank" rel="noopener noreferrer">{t("payOnline")}</a>
          )}
        </div>
        {!pickup && placed.status !== "served" ? <GuestAssist path={menuPath} /> : null}
        {placed.status === "served" ? <GuestReview path={`${menuPath}/orders/${placed.id}`} reviewUrl={data.restaurant.googleReviewUrl} /> : null}
        <GuestTableBillModal
          open={showBill}
          bill={tableBill}
          status={billStatus}
          tableNumber={data.table?.number}
          currency={data.restaurant.currency}
          locale={data.restaurant.locale}
          taxLabel={data.restaurant.taxLabel}
          onClose={() => setShowBill(false)}
        />
      </main>
    );
  }

  return (
    <main className={`mx-auto max-w-lg ${cart.length ? "pb-[60dvh]" : "pb-8"}`}>
      <header className="border-b border-[var(--rule)] px-5 py-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--chili)]">
            {pickup ? t("pickupCounter") : t("table", { number: data.table?.number ?? "" })}
          </p>
          <GuestLanguagePicker />
        </div>
        <h1 className="display mt-2 text-3xl"><bdi>{data.restaurant.name}</bdi></h1>
        <p className="mt-2 text-sm text-[var(--ink-soft)]">{t("tapDish")}</p>
        {!pickup ? <GuestAssist path={menuPath} compact /> : null}
        {pickup && data.orderingEnabled && data.restaurant.pickupEstimateMinutes && (
          <p className="mt-2 text-sm text-[var(--ink-soft)]">{t("pickupEstimate", { minutes: data.restaurant.pickupEstimateMinutes })}</p>
        )}
        <p className="mt-2 text-xs text-[var(--ink-soft)]">
          {data.restaurant.taxRateBp <= 0 ? t("pricesAsShown") : t(
            data.restaurant.taxInclusive ? "pricesIncludeTax" : "pricesBeforeTax",
            { tax: data.restaurant.taxLabel, rate: formatTaxRate(data.restaurant.taxRateBp) },
          )}{" "}
          {t("ticketPrivacy")}{" "}
          <a href="/privacy" className="underline">
            {t("privacy")}
          </a>
        </p>
        {!data.orderingEnabled ? (
          <p className="mt-3 rounded-xl bg-[#f3d0c8] px-3 py-2 text-sm">
            {t(data.orderingReason === "pickup" || pickup ? "pickupUnavailable" :
              data.orderingReason === "closed" ? "orderingClosed" : "orderingPaused")}
          </p>
        ) : null}
        {!pickup && billKey ? (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={openBill}
            className="mt-4 flex w-full items-center justify-between rounded-xl border border-[var(--rule)] bg-[var(--ticket)] px-4 py-3 text-start text-sm shadow-xs transition hover:border-[var(--ink)]"
          >
            <span>
              <strong className="block font-semibold text-[var(--ink)]">
                {t("viewBill")}
              </strong>
              <span className="text-xs text-[var(--ink-soft)]">
                {t("ordersFromTab")}
              </span>
            </span>
            <span aria-hidden="true" className="font-semibold text-[var(--chili-dark)]">{language === "ar" ? "←" : "→"}</span>
          </button>
        ) : null}
      </header>

      {!cart.length && cartNotice && <p className="mx-5 mt-4 rounded-xl bg-[#fff4d6] p-3 text-sm" role="status">{cartNotice}</p>}

      <section className="mx-5 mt-4 rounded-xl border border-[var(--rule)] bg-[var(--ticket)] p-3" aria-labelledby="allergy-heading">
        <button
          type="button"
          aria-expanded={allergyOpen}
          aria-controls="allergy-picker"
          onClick={() => setAllergyOpen((open) => !open)}
          className="flex w-full items-center justify-between gap-3 text-start text-sm"
        >
          <span>
            <strong id="allergy-heading" className="block font-semibold">{t("foodAllergy")}</strong>
            <span className="text-xs text-[var(--ink-soft)]">
              {allergyRequest.length
                ? t("kitchenAlert", { allergens: allergyRequest.map((key) => guestTag(language, key)).join(", ") })
                : t("flagDishes")}
            </span>
          </span>
          <span aria-hidden="true" className="font-semibold text-[var(--chili-dark)]">{allergyOpen ? "−" : "+"}</span>
        </button>
        {allergyOpen ? (
          <div id="allergy-picker" className="mt-3 border-t border-[var(--rule)] pt-3">
            <fieldset disabled={!!attempt}>
              <legend className="sr-only">{t("yourAllergies")}</legend>
              <div className="grid grid-cols-2 gap-1.5">
                {ALLERGENS.map((allergen) => (
                  <label key={allergen.key} className="flex min-h-9 items-center gap-2 rounded-lg border border-[var(--rule)] bg-white px-2 text-xs has-[:checked]:border-[var(--chili)] has-[:checked]:bg-[#fbe9e5]">
                    <input
                      type="checkbox"
                      className="accent-[var(--chili)]"
                      checked={allergyRequest.includes(allergen.key)}
                      onChange={(e) => setAllergyRequest((current) => e.target.checked
                        ? [...current, allergen.key]
                        : current.filter((key) => key !== allergen.key))}
                    />
                    {t(allergen.key)}
                  </label>
                ))}
              </div>
              {allergyRequest.length ? (
                <input
                  className="field mt-2"
                  dir="auto"
                  aria-label={t("allergyDetails")}
                  placeholder={t("allergyPlaceholder")}
                  maxLength={200}
                  value={allergyNote}
                  onChange={(e) => setAllergyNote(e.target.value)}
                />
              ) : null}
            </fieldset>
            <p className="mt-2 text-xs text-[var(--ink-soft)]">
              {t("allergyAdvice")}
            </p>
          </div>
        ) : null}
      </section>

      {data.menu.categories.map((cat) => {
        const catItems = data.menu.items.filter((i) => i.categoryId === cat.id);
        if (!catItems.length) return null;
        return (
          <section key={cat.id} className="px-5 py-6">
            <h2 className="display border-b border-[var(--rule)] pb-2 text-2xl"><bdi>{cat.name}</bdi></h2>
            <ul>
              {catItems.map((item) => (
                <GuestItem
                  key={item.id}
                  item={item}
                  currency={data.restaurant.currency}
                  locale={data.restaurant.locale}
                  taxInclusive={data.restaurant.taxInclusive}
                  disabled={!data.orderingEnabled || !!attempt}
                  requested={allergyRequest}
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
                <span className="flex-1"><bdi>{line.name}</bdi>
                  {line.modifierNames.length ? ` (${line.modifierNames.join(", ")})` : ""}</span>
                <button type="button" className="rounded-lg border border-[var(--rule)] px-2 py-1" disabled={!!attempt}
                  aria-label={t("removeOne", { item: line.name })} onClick={() => changeQuantity(line.key, -1)}>−</button>
                <span>{line.quantity}</span>
                <button type="button" className="rounded-lg border border-[var(--rule)] px-2 py-1" disabled={!!attempt || line.quantity >= 99}
                  aria-label={t("addOne", { item: line.name })} onClick={() => changeQuantity(line.key, 1)}>+</button>
                <span>
                  {formatMoney(
                    line.unitPriceMinor * line.quantity,
                    data.restaurant.currency,
                    data.restaurant.locale,
                  )}
                </span>
              </div>
            ))}
            {upsells.length && !attempt ? (
              <div className="mt-3">
                <p className="text-sm font-semibold">{t("addSide")}</p>
                <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1">
                  {upsells.map((item) => (
                    <button key={item.id} type="button" onClick={() => addItem(item, [])}
                      className="min-h-10 shrink-0 rounded-full border border-[var(--rule)] bg-white px-3 text-sm">
                      + <bdi>{item.name}</bdi> · {formatMoney(item.priceMinor, data.restaurant.currency, data.restaurant.locale)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {pickup && (
              <div className="mt-3 border-t border-[var(--rule)] pt-2 text-sm">
                {promo ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{promoDiscount ? t("promoApplied") : t("promoLabel")} <bdi className="font-semibold">{promo.code}</bdi></span>
                    <button type="button" className="min-h-10 px-2 underline" onClick={removePromo} disabled={!!attempt || busy}>
                      {t("promoRemove")}
                    </button>
                  </div>
                ) : (
                  <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void applyPromo(); }}>
                    <label className="min-w-0 flex-1">
                      {t("promoLabel")}
                      <input className="field mt-1 uppercase" dir="ltr" autoComplete="off" maxLength={32} value={promoCode}
                        onChange={(event) => { setPromoCode(event.target.value); setPromoError(null); }}
                        disabled={promoBusy || busy || !!attempt || !data.orderingEnabled} />
                    </label>
                    <button className="btn btn-ghost min-h-10" disabled={!promoCode.trim() || promoBusy || busy || !!attempt || !data.orderingEnabled}>
                      {promoBusy ? t("promoApplying") : t("promoApply")}
                    </button>
                  </form>
                )}
                {promoError && <p className="mt-1 text-[var(--chili)]" role="alert">{t(promoError)}</p>}
                {promo && !promoDiscount && <p className="mt-1 text-[var(--chili)]" role="status">
                  {itemsTotalMinor < promo.minimumMinor
                    ? t("promoMinimum", { amount: formatMoney(promo.minimumMinor, data.restaurant.currency, data.restaurant.locale) })
                    : t("promoCart")}
                </p>}
                {promoDiscount > 0 && (
                  <div className="mt-1 flex justify-between gap-2 text-[var(--sage)]">
                    <span>{t("promoDiscount")}</span>
                    <span>−{formatMoney(promoDiscount, data.restaurant.currency, data.restaurant.locale)}</span>
                  </div>
                )}
              </div>
            )}
            {totals && (data.restaurant.taxRateBp > 0 || totals.serviceChargeMinor > 0 || totals.municipalityFeeMinor > 0) ? (
              <div className="mt-3 space-y-1 border-t border-[var(--rule)] pt-2 text-sm">
                <div className="flex justify-between text-[var(--ink-soft)]">
                  <span>{data.restaurant.taxInclusive ? t("net") : t("subtotal")}</span>
                  <span>
                    {formatMoney(
                      totals.subtotalMinor,
                      data.restaurant.currency,
                      data.restaurant.locale,
                    )}
                  </span>
                </div>
                {totals.serviceChargeMinor > 0 ? (
                  <div className="flex justify-between text-[var(--ink-soft)]">
                    <span>{data.restaurant.serviceChargeLabel || t("serviceCharge")}</span>
                    <span>{formatMoney(totals.serviceChargeMinor, data.restaurant.currency, data.restaurant.locale)}</span>
                  </div>
                ) : null}
                {totals.municipalityFeeMinor > 0 ? (
                  <div className="flex justify-between text-[var(--ink-soft)]">
                    <span>{t("municipalityFee")}</span>
                    <span>{formatMoney(totals.municipalityFeeMinor, data.restaurant.currency, data.restaurant.locale)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-[var(--ink-soft)]">
                  <span>{data.restaurant.taxLabel}</span>
                  <span>
                    {formatMoney(totals.taxMinor, data.restaurant.currency, data.restaurant.locale)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>{data.restaurant.taxInclusive && totals.totalMinor === totals.subtotalMinor + totals.taxMinor ? t("total") : pickup ? t("duePickup") : t("dueTable")}</span>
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
              dir="auto"
              aria-label={pickup ? t("pickupName") : t("guestName")}
              placeholder={pickup ? t("pickupNameRequired") : t("guestName")}
              autoComplete="given-name"
              maxLength={80}
              value={name}
              disabled={!!attempt}
              onChange={(e) => setName(e.target.value)}
            />
            {pickup ? <div className="mt-2 grid grid-cols-2 gap-2">
              <input className="field" type="tel" dir="ltr" inputMode="tel" autoComplete="tel" maxLength={25}
                aria-label={t("phone")} placeholder={t("phone")} value={pickupPhone} disabled={!!attempt}
                onChange={(e) => setPickupPhone(e.target.value)} />
              <select className="field" aria-label={t("pickupTime")} value={pickupAt} disabled={!!attempt} onChange={(e) => setPickupAt(e.target.value)}>
                <option value="">{t("pickupAsap")}</option>
                {pickupSlots.map((slot) => <option key={slot} value={slot}>
                  {new Date(slot).toLocaleTimeString(language === "en" ? data.restaurant.locale : language, { hour: "numeric", minute: "2-digit" })}
                </option>)}
              </select>
            </div> : null}
            {data.restaurant.tipsEnabled && totals ? <div className="mt-3">
              <TipPicker baseMinor={totals.subtotalMinor} value={payableTip} disabled={!!attempt} onChange={setTip}
                money={(minor) => formatMoney(minor, data.restaurant.currency, data.restaurant.locale)} />
            </div> : null}
            <input
              className="field mt-2"
              dir="auto"
              aria-label={t("kitchenNotes")}
              placeholder={allergyRequest.length ? t("otherKitchenNotes") : t("kitchenNotesAllergy")}
              maxLength={500}
              value={note}
              disabled={!!attempt}
              onChange={(e) => setNote(e.target.value)}
            />
            {error ? <p className="mt-2 text-sm text-[var(--chili)]" role="alert">{language === "en" && error.detail ? error.detail : t(error.key)}</p> : null}
            <button
              disabled={busy || promoBusy || (!reviewRequired && !attempt && (!data.orderingEnabled || (!!promo && !promoDiscount)))}
              onClick={place}
              className="btn btn-chili mt-3 w-full py-3"
            >
              {busy
                ? t("sending")
                : reviewRequired ? t("refreshCart") : `${attempt ? t("retryTicket") : pickup ? t("placePickup") : t("sendTicket")} · ${formatMoney(
                    (totals?.totalMinor ?? 0) + payableTip,
                    data.restaurant.currency,
                    data.restaurant.locale,
                  )}`}
            </button>
          </div>
        </footer>
      ) : null}
      <GuestTableBillModal
        open={showBill}
        bill={tableBill}
        status={billStatus}
        tableNumber={data.table?.number}
        currency={data.restaurant.currency}
        locale={data.restaurant.locale}
        taxLabel={data.restaurant.taxLabel}
        onClose={() => setShowBill(false)}
      />
    </main>
  );
}

function GuestTableBillModal({
  open,
  bill,
  status,
  tableNumber,
  currency,
  locale,
  taxLabel,
  onClose,
}: {
  open: boolean;
  bill: GuestTableBill | null;
  status: "loading" | "ready" | "unavailable";
  tableNumber?: number;
  currency: string;
  locale: string;
  taxLabel: string;
  onClose: () => void;
}) {
  const { t } = useGuestLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (open && element && !element.open) element.showModal();
    if (!open && element?.open) element.close();
  }, [open]);
  const money = (minor: number) => formatMoney(minor, currency, locale);
  const statusText = (status: string) => {
    const label = billStatusLabels[status];
    return label ? t(label) : status;
  };
  return (
    <dialog
      ref={dialog}
      aria-labelledby="guest-table-bill-title"
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-[var(--rule)] bg-[var(--ticket)] p-0 text-start text-[var(--ink)] shadow-[var(--shadow)] backdrop:bg-black/50 sm:inset-0 sm:m-auto sm:max-w-md sm:rounded-2xl"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--rule)] pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--chili-dark)]">
              {t("tableYourOrders", { number: tableNumber ?? "" })}
            </p>
            <h2 id="guest-table-bill-title" className="display text-2xl">
              {t("yourBill")}
            </h2>
          </div>
          <button type="button" onClick={() => dialog.current?.close()} className="btn btn-ghost min-h-11 px-3 text-sm">
            {t("close")}
          </button>
        </div>

        {status === "loading" ? (
          <p className="mt-4 text-sm" role="status">{t("checkingBill")}</p>
        ) : status === "unavailable" ? (
          <p className="mt-4 text-sm" role="alert">{t("billUnavailable")}</p>
        ) : !bill ? (
          <p className="mt-4 text-sm" role="status">{t("noOpenOrders")}</p>
        ) : <>
        <div className="mt-4 space-y-4">
          {bill.tickets.map((ticket) => (
            <div key={ticket.id} className="rounded-xl border border-[var(--rule)] bg-white p-3.5 text-sm">
              <div className="flex items-center justify-between border-b border-dashed border-[var(--rule)] pb-2 text-xs">
                <strong className="font-semibold">{t("orderNumber", { number: ticket.orderNumber })}</strong>
                <span className="rounded-full bg-[var(--paper-2)] px-2 py-0.5 font-medium capitalize">
                  {statusText(ticket.status)}
                </span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {ticket.items.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-3">
                    <span>
                      <span>{item.quantity}× <bdi>{item.name}</bdi></span>
                      {item.modifiers.length > 0 && (
                        <span className="block text-xs text-[var(--ink-soft)]">
                          {item.modifiers.join(", ")}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 font-medium">{money(item.lineTotalMinor)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-1.5 border-t border-[var(--rule)] pt-3 text-sm">
          <div className="flex justify-between text-[var(--ink-soft)]">
            <span>{t("subtotal")}</span>
            <span>{money(bill.subtotalMinor)}</span>
          </div>
          {bill.taxMinor > 0 && (
            <div className="flex justify-between text-[var(--ink-soft)]">
              <span>{taxLabel}</span>
              <span>{money(bill.taxMinor)}</span>
            </div>
          )}
          {bill.paidMinor > 0 && (
            <div className="flex justify-between text-[var(--sage)]">
              <span>{t("paid")}</span>
              <span>-{money(bill.paidMinor)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1 text-base font-bold">
            <span>{t("balanceDue")}</span>
            <span>{money(bill.balanceDueMinor)}</span>
          </div>
        </div>

        <p className="mt-3 text-xs text-[var(--ink-soft)]">
          {t("billScope")}
        </p>
        </>}
      </div>
    </dialog>
  );
}

function GuestItem({
  item,
  currency,
  locale,
  taxInclusive,
  disabled,
  requested,
  onAdd,
}: {
  item: MenuItem;
  currency: string;
  locale: string;
  taxInclusive: boolean;
  disabled: boolean;
  requested: string[];
  onAdd: (item: MenuItem, modifierIds: string[]) => void;
}) {
  const { t } = useGuestLanguage();
  const [open, setOpen] = useState(false);
  const [mods, setMods] = useState<string[]>([]);

  return (
    <li className="border-b border-[var(--rule)] py-4">
      <button
        className="flex w-full items-start justify-between gap-3 text-start"
        disabled={disabled}
        onClick={() => {
          if (item.modifiers.length || item.modifierGroups?.length) setOpen((v) => !v);
          else onAdd(item, []);
        }}
      >
        <span className="flex gap-3">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img {...dishThumbnail(item.imageUrl, 64)} alt="" loading="lazy" decoding="async" className="h-16 w-16 rounded-xl object-cover" />
          ) : null}
          <span>
            <span className="block font-medium"><bdi>{item.name}</bdi></span>
            {item.description ? (
              <span className="mt-1 block text-sm text-[var(--ink-soft)]"><bdi>{item.description}</bdi></span>
            ) : null}
            <GuestAllergenInfo item={item} requested={requested} />
          </span>
        </span>
        <span className="text-end text-sm">
          {formatMoney(item.priceMinor, currency, locale)}
          {!taxInclusive ? (
            <span className="block text-[10px] font-normal uppercase tracking-wider text-[var(--ink-soft)]">
              {t("plusTax")}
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
            {t("addToTicket")}
          </button>
        </div>
      ) : null}
    </li>
  );
}
