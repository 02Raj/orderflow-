export interface PickupPromo {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  minimumMinor: number;
}

export interface ManagedPickupPromo extends PickupPromo {
  useLimit: number | null;
  uses: number;
  enabled: boolean;
}

export function normalizePromoCode(value: unknown) {
  if (typeof value !== "string" || value.length > 64) return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{2,31}$/.test(code) ? code : null;
}

export function pickupPromoDiscount(promo: PickupPromo, itemsTotalMinor: number) {
  if (itemsTotalMinor < promo.minimumMinor) return 0;
  const amount = promo.kind === "percent" ? Math.round(itemsTotalMinor * promo.value / 10_000) : promo.value;
  return Math.min(itemsTotalMinor, amount);
}
