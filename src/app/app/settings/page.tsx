"use client";

import { PageHeader } from "@/components/ui";
import { OrderingScheduleEditor } from "@/components/ordering-schedule";
import { PickupPromoManager } from "@/components/pickup-promo-manager";
import { api, formatMoney } from "@/lib/api";
import { getToken, saveSession, type SessionUser } from "@/lib/session";
import { readKitchenTargets } from "@/lib/kitchen-targets";
import { resolvePaymentMethods, slugifyPaymentMethod, type PaymentMethodOption } from "@/lib/payment-methods";
import { computeTotals, formatTaxRate, taxGuestHint } from "@/lib/tax";
import { PAYMENTS_ENABLED } from "@/lib/payments";
import { billingPriceLabel, type BillingInterval } from "@/lib/billing-prices";
import { BillingStatus, Restaurant } from "@/lib/types";
import { FormEvent, useEffect, useMemo, useState } from "react";

interface TaxRegion {
  code: string;
  label: string;
  taxRateBp: number;
  timezone?: string;
  taxLabel?: string;
}

interface CountryPreset {
  countryCode: string;
  label: string;
  currency: string;
  taxLabel: string;
  taxRateBp: number;
  taxInclusive: boolean;
  taxNumberLabel: string;
  regionLabel?: string;
  fiscalNote?: string;
  regions?: TaxRegion[];
}

export default function SettingsPage() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [billingInterval, setBillingInterval] = useState<BillingInterval>("monthly");
  const [billingBusy, setBillingBusy] = useState(false);
  const [billingError, setBillingError] = useState("");
  const [presets, setPresets] = useState<CountryPreset[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState("");
  const [newMethodLabel, setNewMethodLabel] = useState("");
  const [pmBusy, setPmBusy] = useState(false);
  const [pmMessage, setPmMessage] = useState("");
  const [pmError, setPmError] = useState("");
  const [pwError, setPwError] = useState("");
  const [saved, setSaved] = useState(false);
  const [rateInput, setRateInput] = useState("");
  const [orderingSaving, setOrderingSaving] = useState(false);
  const [orderingMessage, setOrderingMessage] = useState("");
  const [pickupSaving, setPickupSaving] = useState(false);
  const [pickupMessage, setPickupMessage] = useState("");
  const [targetMessage, setTargetMessage] = useState("");
  const [targetSaving, setTargetSaving] = useState(false);
  const [target, setTarget] = useState("");
  const [urgent, setUrgent] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    api<Restaurant>("/restaurant", { token }).then((r) => {
      setRestaurant(r);
      setRateInput((r.taxRateBp / 100).toString());
      const legacy = readKitchenTargets();
      setTarget(String(r.kitchenTargetMinutes ?? legacy.targetMinutes));
      setUrgent(String(r.kitchenUrgentMinutes ?? legacy.forgottenMinutes));
    });
    if (PAYMENTS_ENABLED) {
      api<BillingStatus>("/billing/status", { token }).then((status) => {
        setBilling(status);
        setBillingInterval(status.checkoutIntervals[0] ?? "monthly");
      }).catch(() => setBillingError("Billing status could not be loaded."));
    }
    api<CountryPreset[]>("/auth/country-presets").then(setPresets).catch(() => undefined);
  }, []);

  const preset = presets.find((p) => p.countryCode === restaurant?.countryCode);
  const regions = preset?.regions ?? [];

  const preview = useMemo(() => {
    if (!restaurant) return null;
    return computeTotals(1000, {
      taxRateBp: restaurant.taxRateBp,
      taxInclusive: restaurant.taxInclusive,
    });
  }, [restaurant]);

  async function save(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || !restaurant) return;
    const taxRateBp = Math.round(Number(rateInput) * 100);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const bp = (name: string) => Math.round(Number(form.get(name) || 0) * 100);
    const text = (name: string) => String(form.get(name) ?? "").trim() || null;
    const updated = await api<Restaurant>("/restaurant", {
      method: "PATCH",
      token,
      json: {
        name: restaurant.name,
        phone: restaurant.phone,
        address: restaurant.address,
        taxRegion: restaurant.taxRegion || null,
        taxRateBp: Number.isFinite(taxRateBp) ? Math.max(0, Math.min(3000, taxRateBp)) : restaurant.taxRateBp,
        serviceChargeBp: bp("serviceChargePct"),
        serviceChargeLabel: text("serviceChargeLabel"),
        municipalityFeeBp: bp("municipalityFeePct"),
        feesTaxable: form.get("feesTaxable") === "on",
        takeawayTaxRateBp: form.get("takeawayTaxPct") === "" ? null : bp("takeawayTaxPct"),
        receiptHeader: text("receiptHeader"),
        receiptFooter: text("receiptFooter"),
        tipsEnabled: form.get("tipsEnabled") === "on",
        paymentLinkUrl: text("paymentLinkUrl"),
        googleReviewUrl: text("googleReviewUrl"),
        taxInclusive: restaurant.taxInclusive,
        taxNumber: restaurant.taxNumber || null,
        taxLabel: restaurant.taxLabel,
      },
    });
    setRestaurant(updated);
    setRateInput((updated.taxRateBp / 100).toString());
    setSaved(true);
  }

  function applyRegion(code: string) {
    if (!restaurant) return;
    const region = regions.find((r) => r.code === code);
    setRestaurant({
      ...restaurant,
      taxRegion: code,
      taxRateBp: region?.taxRateBp ?? restaurant.taxRateBp,
      taxLabel: region?.taxLabel ?? restaurant.taxLabel,
    });
    if (region) setRateInput((region.taxRateBp / 100).toString());
  }

  async function openBilling(action: "checkout" | "portal") {
    const token = getToken();
    if (!token || billingBusy) return;
    setBillingBusy(true);
    setBillingError("");
    try {
      const res = await api<{ url: string }>(`/billing/${action}`, {
        method: "POST",
        token,
        ...(action === "checkout" ? { json: { interval: billingInterval } } : {}),
      });
      window.location.assign(res.url);
    } catch (error) {
      setBillingError(error instanceof Error ? error.message : "Billing could not be opened.");
      setBillingBusy(false);
    }
  }

  async function saveOrdering(nextPaused = restaurant?.orderingPaused, includeHours = true) {
    const token = getToken();
    if (!token || !restaurant || nextPaused === undefined) return;
    setOrderingSaving(true);
    setOrderingMessage("");
    try {
      const updated = await api<Restaurant>("/restaurant/ordering", {
        method: "PATCH",
        token,
        json: {
          orderingPaused: nextPaused,
          ...(includeHours ? {
            openingTime: restaurant.openingTime || null,
            closingTime: restaurant.closingTime || null,
          } : {}),
        },
      });
      setRestaurant(updated);
      setOrderingMessage("Guest ordering settings saved.");
    } catch (error) {
      setOrderingMessage(error instanceof Error ? error.message : "Could not save ordering settings.");
    } finally {
      setOrderingSaving(false);
    }
  }

  async function togglePickup() {
    const token = getToken();
    if (!token || !restaurant || pickupSaving) return;
    setPickupSaving(true);
    setPickupMessage("");
    try {
      const updated = await api<Restaurant>("/restaurant/ordering", {
        method: "PATCH", token, json: { pickupEnabled: !restaurant.pickupEnabled },
      });
      setRestaurant((current) => current ? { ...current, pickupEnabled: updated.pickupEnabled } : current);
      setPickupMessage(updated.pickupEnabled ? "Pickup orders are enabled." : "Pickup orders are paused.");
    } catch (error) {
      setPickupMessage(error instanceof Error ? error.message : "Could not change pickup settings.");
    } finally {
      setPickupSaving(false);
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setPwError("");
    setPwMessage("");
    if (newPassword.length < 8) {
      setPwError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }
    const token = getToken();
    if (!token) return;
    setPwSaving(true);
    try {
      const session = await api<{ token: string; user: SessionUser }>("/auth/change-password", {
        method: "POST",
        token,
        json: { currentPassword, newPassword },
      });
      saveSession(session.token, session.user);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMessage("Password updated.");
    } catch (error) {
      setPwError(error instanceof Error ? error.message : "Could not update password.");
    } finally {
      setPwSaving(false);
    }
  }

  async function saveMethods(next: PaymentMethodOption[] | null, msg: string) {
    const token = getToken();
    if (!token || !restaurant) return;
    setPmBusy(true);
    setPmError("");
    setPmMessage("");
    try {
      const updated = await api<Restaurant>("/restaurant/payment-methods", {
        method: "PATCH",
        token,
        json: { methods: next },
      });
      setRestaurant(updated);
      setPmMessage(msg);
    } catch (failure) {
      setPmError(failure instanceof Error ? failure.message : "Could not update payment methods.");
    } finally {
      setPmBusy(false);
    }
  }

  async function saveTargets(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = getToken();
    if (!token) return;
    setTargetSaving(true);
    setTargetMessage("");
    try {
      await api("/restaurant/kitchen-targets", {
        method: "PATCH", token, json: { targetMinutes: Number(target), forgottenMinutes: Number(urgent) },
      });
      setTargetMessage("Kitchen targets saved for all screens.");
    } catch (failure) {
      setTargetMessage(failure instanceof Error ? failure.message : "Could not save kitchen targets.");
    } finally {
      setTargetSaving(false);
    }
  }

  if (!restaurant) {
    return (
      <div className="p-8">
        <div className="skeleton h-10 w-48" />
        <div className="skeleton mt-6 h-64 w-full max-w-xl" />
      </div>
    );
  }

  return (
    <div className="grid gap-8 p-5 md:grid-cols-2 md:p-8">
        <form onSubmit={save}>
          <PageHeader kicker="Venue" title="Settings" copy="Name, contact, and tax for this market." />
          <label className="mt-6 block text-sm">
            Name
            <input
              className="field mt-1"
              value={restaurant.name}
              onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
            />
          </label>
          <label className="mt-3 block text-sm">
            Phone
            <input
              className="field mt-1"
              value={restaurant.phone ?? ""}
              onChange={(e) => setRestaurant({ ...restaurant, phone: e.target.value })}
            />
          </label>
          <label className="mt-3 block text-sm">
            Address
            <input
              className="field mt-1"
              value={restaurant.address ?? ""}
              onChange={(e) => setRestaurant({ ...restaurant, address: e.target.value })}
            />
          </label>
          <p className="mt-4 text-sm text-[var(--ink-soft)]">
            {preset?.label ?? restaurant.countryCode} · {restaurant.currency} · slug /{restaurant.slug}
          </p>

          <div className="card mt-8 p-4">
            <h2 className="font-semibold">Tax on tickets</h2>
            <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">
              OrderNFlow does not collect this tax. It only prints the number the guest and kitchen
              should see. You still file with your accountant / FTA / HMRC / GST portal.
            </p>
            {regions.length ? (
              <label className="mt-4 block text-sm">
                {preset?.regionLabel ?? "Region"}
                <select
                  className="field mt-1"
                  value={restaurant.taxRegion ?? ""}
                  onChange={(e) => applyRegion(e.target.value)}
                >
                  <option value="">Select…</option>
                  {regions.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label} · {formatTaxRate(r.taxRateBp)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="mt-3 block text-sm">
              {restaurant.taxLabel} rate (%)
              <input
                className="field mt-1"
                inputMode="decimal"
                value={rateInput}
                onChange={(e) => {
                  setRateInput(e.target.value);
                  const bp = Math.round(Number(e.target.value) * 100);
                  if (Number.isFinite(bp)) setRestaurant({ ...restaurant, taxRateBp: bp });
                }}
              />
            </label>
            <label className="mt-3 block text-sm">
              {preset?.taxNumberLabel ?? "Tax number"}
              <input
                className="field mt-1"
                value={restaurant.taxNumber ?? ""}
                onChange={(e) => setRestaurant({ ...restaurant, taxNumber: e.target.value })}
              />
            </label>
            {preset?.fiscalNote ? (
              <p role="note" className="mt-3 rounded-xl border border-[var(--rule)] bg-[var(--paper)] px-3 py-2 text-xs leading-5">
                <strong>Till law:</strong> {preset.fiscalNote}
              </p>
            ) : null}
            <label className="mt-3 flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={restaurant.taxInclusive}
                onChange={(e) => setRestaurant({ ...restaurant, taxInclusive: e.target.checked })}
              />
              <span>
                Menu prices already include {restaurant.taxLabel}
                <span className="block text-xs text-[var(--ink-soft)]">
                  On for UK, EU, AU, NZ, India, UAE and GCC. Off for US and Canada (tax added at the
                  till).
                </span>
              </span>
            </label>
            <fieldset className="mt-5 space-y-3 border-t border-[var(--rule)] pt-4">
              <legend className="pt-4 text-sm font-semibold">Fees and mixed rates</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">Service charge (%)
                  <input className="field mt-1" name="serviceChargePct" type="number" min={0} max={30} step={0.01}
                    defaultValue={(restaurant.serviceChargeBp ?? 0) / 100} />
                </label>
                <label className="block text-sm">Service charge name
                  <input className="field mt-1" name="serviceChargeLabel" maxLength={40} placeholder="Service charge"
                    defaultValue={restaurant.serviceChargeLabel ?? ""} />
                </label>
                <label className="block text-sm">Municipality fee (%)
                  <input className="field mt-1" name="municipalityFeePct" type="number" min={0} max={30} step={0.01}
                    defaultValue={(restaurant.municipalityFeeBp ?? 0) / 100} />
                  <span className="mt-1 block text-xs text-[var(--ink-soft)]">Dubai venues: usually 7%. Leave 0 elsewhere.</span>
                </label>
                <label className="block text-sm">Takeaway rate for reduced items (%)
                  <input className="field mt-1" name="takeawayTaxPct" type="number" min={0} max={30} step={0.01} placeholder="Same as dine-in"
                    defaultValue={restaurant.takeawayTaxRateBp == null ? "" : restaurant.takeawayTaxRateBp / 100} />
                  <span className="mt-1 block text-xs text-[var(--ink-soft)]">UK cold takeaway food: 0%. Mark those dishes &ldquo;reduced&rdquo; on the menu.</span>
                </label>
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="feesTaxable" className="mt-1" defaultChecked={restaurant.feesTaxable ?? false} />
                <span>
                  Charge {restaurant.taxLabel} on service charge and fees
                  <span className="block text-xs text-[var(--ink-soft)]">
                    On for UAE and for compulsory service charges. Off for an optional UK service charge. Check with your accountant.
                  </span>
                </span>
              </label>
              <p className="text-xs text-[var(--ink-soft)]">Service charge applies to table orders only, on the net food total.</p>
            </fieldset>
            <fieldset className="mt-5 space-y-3 border-t border-[var(--rule)] pt-4">
              <legend className="pt-4 text-sm font-semibold">Receipt</legend>
              <label className="block text-sm">Receipt header
                <textarea className="field mt-1" name="receiptHeader" rows={2} maxLength={300} defaultValue={restaurant.receiptHeader ?? ""} />
              </label>
              <label className="block text-sm">Receipt footer
                <textarea className="field mt-1" name="receiptFooter" rows={2} maxLength={300} placeholder="Thank you!" defaultValue={restaurant.receiptFooter ?? ""} />
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="tipsEnabled" className="mt-1" defaultChecked={restaurant.tipsEnabled ?? true} />
                <span>Offer tips (10/15/18/20% or custom) at checkout and when settling bills</span>
              </label>
              <label className="block text-sm">Online payment link for pickup (optional)
                <input className="field mt-1" name="paymentLinkUrl" type="url" maxLength={300} placeholder="https://…"
                  defaultValue={restaurant.paymentLinkUrl ?? ""} />
                <span className="mt-1 block text-xs text-[var(--ink-soft)]">e.g. your Stripe, Square or SumUp payment link. Shown as &ldquo;Pay online&rdquo; after a pickup order.</span>
              </label>
              <label className="block text-sm">Google review link (optional)
                <input className="field mt-1" name="googleReviewUrl" type="url" maxLength={300} placeholder="https://g.page/r/…/review"
                  defaultValue={restaurant.googleReviewUrl ?? ""} />
                <span className="mt-1 block text-xs text-[var(--ink-soft)]">After their order is served, guests can rate the visit. Every guest sees this link, as Google&rsquo;s rules require. Low ratings also send you private feedback.</span>
              </label>
              <p className="text-xs text-[var(--ink-soft)]">Bills print &ldquo;TAX INVOICE&rdquo; and your tax number once a tax number is saved.</p>
            </fieldset>
            {preview ? (
              <p className="mt-4 rounded-xl bg-[var(--paper)] px-3 py-2 text-xs leading-5 text-[var(--ink-soft)]">
                {taxGuestHint(restaurant.taxInclusive, restaurant.taxLabel, restaurant.taxRateBp)}{" "}
                Example on {formatMoney(1000, restaurant.currency, restaurant.locale)}: net{" "}
                {formatMoney(preview.subtotalMinor, restaurant.currency, restaurant.locale)},{" "}
                {restaurant.taxLabel}{" "}
                {formatMoney(preview.taxMinor, restaurant.currency, restaurant.locale)}, due{" "}
                {formatMoney(preview.totalMinor, restaurant.currency, restaurant.locale)}.
              </p>
            ) : null}
          </div>

          <button className="btn btn-ink mt-4">Save</button>
          {saved ? <p className="mt-2 text-sm">Saved.</p> : null}
        </form>
        <aside className="space-y-5">
          <form method="post" onSubmit={saveTargets} className="card space-y-3 p-5">
            <h2 className="display text-2xl">Kitchen timers</h2>
            <label className="block text-sm">Target time in minutes
              <input className="field mt-1" type="number" required min={2} max={43} value={target} onChange={(event) => setTarget(event.target.value)} />
            </label>
            <label className="block text-sm">Urgent alert in minutes
              <input className="field mt-1" type="number" required min={Number(target) + 2} max={45} value={urgent} onChange={(event) => setUrgent(event.target.value)} />
            </label>
            <button disabled={targetSaving} className="btn btn-ink">Save kitchen timers</button>
            {targetMessage && <p role="status" className="text-sm">{targetMessage}</p>}
          </form>
          <div className="card p-5">
            <h2 className="display text-2xl">Guest ordering</h2>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">
              Pause guest orders instantly. Staff can still take orders while paused.
            </p>
            <button
              type="button"
              disabled={orderingSaving}
              onClick={() => saveOrdering(!restaurant.orderingPaused, false)}
              className={`btn mt-4 w-full ${restaurant.orderingPaused ? "btn-chili" : "btn-ink"}`}
            >
              {restaurant.orderingPaused ? "Resume guest ordering" : "Pause guest ordering"}
            </button>
            <p className="mt-4 text-sm font-semibold">Daily guest ordering hours</p>
            <p className="mt-1 text-xs text-[var(--ink-soft)]">
              Times use your venue timezone. Leave both blank to accept guest orders all day.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-sm">Opens
                <input type="time" className="field mt-1" value={restaurant.openingTime ?? ""}
                  onChange={(e) => setRestaurant({ ...restaurant, openingTime: e.target.value || null })} />
              </label>
              <label className="text-sm">Closes
                <input type="time" className="field mt-1" value={restaurant.closingTime ?? ""}
                  onChange={(e) => setRestaurant({ ...restaurant, closingTime: e.target.value || null })} />
              </label>
            </div>
            <button type="button" className="btn btn-ghost mt-3 w-full" disabled={orderingSaving}
              onClick={() => saveOrdering()}>Save hours</button>
            {orderingMessage ? <p className="mt-2 text-xs" role="status">{orderingMessage}</p> : null}
            <OrderingScheduleEditor key={restaurant.id} venue={restaurant} onSaved={(updated) => {
              setRestaurant((current) => current ? { ...current, orderingSchedule: updated.orderingSchedule } : current);
            }} />
          </div>
          <div className="card p-5">
            <h2 id="online-pickup" className="display scroll-mt-6 text-2xl">Online pickup</h2>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">Share a menu link so customers can order ahead and pay at the counter. Pickup follows your guest ordering hours.</p>
            <button type="button" className="btn btn-ink mt-3" disabled={pickupSaving} onClick={togglePickup}>
              {restaurant.pickupEnabled ? "Turn pickup orders off" : "Turn pickup orders on"}
            </button>
            {restaurant.pickupEnabled && <div className="mt-3 flex flex-wrap gap-2">
              <a className="btn btn-ghost" href={`/pickup/${restaurant.slug}`} target="_blank" rel="noreferrer">Open pickup menu</a>
              <button type="button" className="btn btn-ghost" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(new URL(`/pickup/${restaurant.slug}`, window.location.origin).href);
                  setPickupMessage("Pickup link copied.");
                } catch {
                  setPickupMessage("Open the pickup menu and copy the address from your browser.");
                }
              }}>Copy pickup link</button>
            </div>}
            {pickupMessage && <p className="mt-2 text-sm" role="status">{pickupMessage}</p>}
          </div>
          <PickupPromoManager key={restaurant.id} currency={restaurant.currency} locale={restaurant.locale} />
        {PAYMENTS_ENABLED ? (
        <div id="billing" className="card scroll-mt-4 p-5">
          <h2 className="display text-2xl">Billing</h2>
          {billing ? (
            <>
              <p className="mt-3 text-sm">
                Status: {billing.status}
                {billing.status === "trialing" ? ` · ${billing.daysLeftInTrial} days left` : ""}
              </p>
              {billing.status === "active" && (
                <p className="mt-1 text-sm text-[var(--ink-soft)]">{billing.priceLabel}</p>
              )}
              {billing.portalAvailable && <button type="button" className="btn btn-ink mt-3" disabled={billingBusy}
                onClick={() => openBilling("portal")}>{billingBusy ? "Opening…" : "Manage subscription and invoices"}</button>}
              {billing.mockMode ? (
                <p className="mt-3 text-xs text-[var(--ink-soft)]">
                  Payment keys are not set. Checkout uses a local mock so you can test the trial →
                  paid gate before adding Dodo Payments credentials.
                </p>
              ) : null}
              {["trialing", "expired", "canceled"].includes(billing.status) && (
                billing.checkoutIntervals.length > 0 ? (
                  <>
                    <label className="mt-4 block text-sm">
                      Billing cycle
                      <select
                        className="field mt-1"
                        value={billingInterval}
                        disabled={billingBusy}
                        onChange={(event) => setBillingInterval(event.target.value === "yearly" ? "yearly" : "monthly")}
                      >
                        {billing.checkoutIntervals.map((interval) => (
                          <option key={interval} value={interval}>{billingPriceLabel(interval)} per location</option>
                        ))}
                      </select>
                    </label>
                    <button type="button" onClick={() => openBilling("checkout")} disabled={billingBusy} className="btn btn-chili mt-5 w-full py-3">
                      {billingBusy ? "Opening checkout…" : "Continue to checkout"}
                    </button>
                  </>
                ) : <p className="mt-3 text-sm">Checkout is currently unavailable.</p>
              )}
            </>
          ) : null}
          {billingError && <p role="alert" className="mt-3 text-sm text-[var(--chili-dark)]">{billingError}</p>}
        </div>
        ) : null}
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="display text-2xl">Payment methods</h2>
              <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">
                Shown when staff record ticket or table payments. Pre-filled for {restaurant.countryCode}.
              </p>
            </div>
            {restaurant.paymentMethods && (
              <button
                type="button"
                disabled={pmBusy}
                onClick={() => void saveMethods(null, "Reset to country defaults.")}
                className="text-xs font-semibold underline"
              >
                Reset defaults
              </button>
            )}
          </div>
          <ul className="mt-4 divide-y divide-[var(--rule)] text-sm">
            {resolvePaymentMethods(restaurant.paymentMethods, restaurant.countryCode).map((m, _, list) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <span className="font-medium">{m.label}</span>
                {list.length > 1 && (
                  <button
                    type="button"
                    disabled={pmBusy}
                    onClick={() => void saveMethods(list.filter((item) => item.id !== m.id), `Removed ${m.label}.`)}
                    className="text-xs text-[var(--chili-dark)] underline"
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const label = newMethodLabel.trim();
              const id = slugifyPaymentMethod(label);
              if (!label || !id) return;
              const current = resolvePaymentMethods(restaurant.paymentMethods, restaurant.countryCode);
              if (current.some((m) => m.id === id)) {
                setPmError(`"${label}" is already in the list.`);
                return;
              }
              setNewMethodLabel("");
              void saveMethods([...current, { id, label }], `Added ${label}.`);
            }}
          >
            <input
              className="field flex-1"
              maxLength={40}
              placeholder="e.g. STC Pay, Voucher, Tabby"
              value={newMethodLabel}
              onChange={(event) => setNewMethodLabel(event.target.value)}
            />
            <button disabled={pmBusy || !newMethodLabel.trim()} className="btn btn-ink shrink-0">
              Add
            </button>
          </form>
          {pmError && <p role="alert" className="mt-3 text-xs text-[var(--chili-dark)]">{pmError}</p>}
          {pmMessage && <p role="status" className="mt-3 text-xs text-[var(--sage)]">{pmMessage}</p>}
        </div>
        <form onSubmit={savePassword} className="card p-5">
          <h2 className="display text-2xl">Password &amp; security</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">
            Update the password for your logged-in account.
          </p>
          <label className="mt-4 block text-sm">
            Current password
            <input
              type="password"
              required
              autoComplete="current-password"
              className="field mt-1"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </label>
          <label className="mt-3 block text-sm">
            New password
            <input
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              className="field mt-1"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
          <label className="mt-3 block text-sm">
            Confirm new password
            <input
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              className="field mt-1"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>
          {pwError ? <p role="alert" className="mt-3 text-xs text-[var(--chili)]">{pwError}</p> : null}
          {pwMessage ? <p role="status" className="mt-3 text-xs text-[var(--sage)]">{pwMessage}</p> : null}
          <button type="submit" disabled={pwSaving} className="btn btn-ink mt-4 w-full">
            {pwSaving ? "Updating…" : "Update password"}
          </button>
        </form>
        </aside>
      </div>
  );
}
