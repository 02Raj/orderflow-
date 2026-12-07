"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, formatMoney } from "@/lib/api";
import type { ManagedPickupPromo } from "@/lib/promo-codes";
import { getToken } from "@/lib/session";

export function PickupPromoManager({ currency, locale }: { currency: string; locale: string }) {
  const [promos, setPromos] = useState<ManagedPickupPromo[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<ManagedPickupPromo["kind"]>("percent");
  const money = (amount: number) => formatMoney(amount, currency, locale);
  const path = "/restaurant/pickup-promos";

  useEffect(() => {
    const controller = new AbortController();
    api<ManagedPickupPromo[]>(path, { token: getToken(), signal: controller.signal })
      .then(setPromos)
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, []);

  async function save(method: "POST" | "PATCH", endpoint: string, json: unknown) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const saved = await api<ManagedPickupPromo>(endpoint, { token: getToken(), method, json });
      setPromos((current) => method === "POST"
        ? [saved, ...(current ?? [])]
        : (current ?? []).map((promo) => promo.code === saved.code ? saved : promo));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this promo code.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const useLimit = data.get("useLimit");
    if (await save("POST", path, {
      code: data.get("code"),
      kind,
      value: Math.round(Number(data.get("value")) * 100),
      minimumMinor: Math.round(Number(data.get("minimum")) * 100),
      useLimit: useLimit ? Number(useLimit) : null,
    })) form.reset();
  }

  return (
    <section className="card p-5" aria-labelledby="pickup-promo-heading">
      <h2 id="pickup-promo-heading" className="display text-2xl">Pickup promo codes</h2>
      <form className="mt-4 space-y-3" onSubmit={create}>
        <fieldset className="grid gap-3 sm:grid-cols-2" disabled={busy || !promos}>
          <label className="text-sm">Code
            <input className="field mt-1 uppercase" name="code" autoComplete="off" required minLength={3} maxLength={32}
              pattern="[A-Za-z0-9][A-Za-z0-9\-]{2,31}" placeholder="COFFEE10" />
          </label>
          <label className="text-sm">Discount type
            <select className="field mt-1" value={kind} onChange={(event) => setKind(event.target.value === "fixed" ? "fixed" : "percent")}>
              <option value="percent">Percentage</option>
              <option value="fixed">Fixed amount</option>
            </select>
          </label>
          <label className="text-sm">{kind === "percent" ? "Discount (%)" : `Discount (${currency})`}
            <input className="field mt-1" name="value" type="number" inputMode="decimal" required min="0.01" step="0.01"
              max={kind === "percent" ? 100 : 1_000_000} />
          </label>
          <label className="text-sm">Minimum items total ({currency})
            <input className="field mt-1" name="minimum" type="number" inputMode="decimal" min="0" step="0.01" max="1000000" placeholder="No minimum" />
          </label>
          <label className="text-sm">Total uses
            <input className="field mt-1" name="useLimit" type="number" min="1" step="1" max="1000000" placeholder="Unlimited" />
          </label>
        </fieldset>
        <button className="btn btn-ink" disabled={busy || !promos}>Create promo code</button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-[var(--chili-dark)]">{error}</p>}
      {promos && promos.length > 0 && (
        <ul className="mt-4 divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
          {promos.map((promo) => (
            <li key={promo.code} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <strong>{promo.code}</strong>
                <p className="text-[var(--ink-soft)]">
                  {promo.kind === "percent" ? `${promo.value / 100}% off` : `${money(promo.value)} off`}
                  {promo.minimumMinor > 0 ? ` · ${money(promo.minimumMinor)} minimum` : ""}
                  {" · "}{promo.uses}{promo.useLimit !== null ? `/${promo.useLimit}` : ""} used
                </p>
              </div>
              <button type="button" className="btn btn-ghost" disabled={busy}
                aria-label={`${promo.enabled ? "Disable" : "Enable"} ${promo.code}`}
                onClick={() => void save("PATCH", `${path}/${promo.code}`, { enabled: !promo.enabled })}>
                {promo.enabled ? "Disable" : "Enable"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
