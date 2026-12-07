export interface TaxProfile {
  taxRateBp: number;
  taxInclusive: boolean;
  /** Percentage of the net (ex-tax) food total, e.g. UK/US service charge or UAE 10%. */
  serviceChargeBp?: number;
  /** Dubai-style municipality fee on the net food total. */
  municipalityFeeBp?: number;
  /** Whether service charge and fees attract tax at the venue rate (e.g. UAE VAT, compulsory UK service). */
  feesTaxable?: boolean;
}

export interface BillLine {
  /** Line price as shown on the menu (tax-inclusive or exclusive per the venue). */
  grossMinor: number;
  /** Line tax rate; null or undefined uses the venue rate. */
  taxRateBp?: number | null;
}

export interface BillTotals {
  subtotalMinor: number;
  serviceChargeMinor: number;
  municipalityFeeMinor: number;
  taxMinor: number;
  totalMinor: number;
}

const pct = (amount: number, bp: number) => Math.round((amount * bp) / 10_000);

/**
 * The single bill calculation shared by guests, staff tills and the server, so totals always agree.
 * Tax is worked out per rate (mixed-rate menus such as UK takeaway or German food vs drinks),
 * then service charge and municipality fee are applied to the net, then optional tax on those fees.
 */
export function computeBill(lines: BillLine[], profile: TaxProfile, discountMinor = 0): BillTotals {
  const byRate = new Map<number, number>();
  for (const line of lines) {
    const rate = line.taxRateBp ?? profile.taxRateBp;
    byRate.set(rate, (byRate.get(rate) ?? 0) + line.grossMinor);
  }
  // A discount or comp lowers the taxable price, spread across rates in proportion to their share.
  const grossTotal = [...byRate.values()].reduce((sum, gross) => sum + gross, 0);
  const discount = Math.min(Math.max(0, discountMinor), grossTotal);
  if (discount > 0) {
    let discountLeft = discount;
    let grossLeft = grossTotal;
    for (const [rate, gross] of byRate) {
      grossLeft -= gross;
      const rounded = Math.round((discount * gross) / grossTotal);
      // Each rate can absorb only its own gross, and the remaining rates need enough to absorb the remainder.
      const share = Math.max(discountLeft - grossLeft, Math.min(gross, discountLeft, rounded));
      discountLeft -= share;
      byRate.set(rate, gross - share);
    }
  }
  let netMinor = 0;
  let taxMinor = 0;
  for (const [rate, gross] of byRate) {
    const tax = rate <= 0 ? 0 : profile.taxInclusive ? Math.round((gross * rate) / (10_000 + rate)) : pct(gross, rate);
    netMinor += profile.taxInclusive ? gross - tax : gross;
    taxMinor += tax;
  }
  const serviceChargeMinor = pct(netMinor, profile.serviceChargeBp ?? 0);
  const municipalityFeeMinor = pct(netMinor, profile.municipalityFeeBp ?? 0);
  if (profile.feesTaxable && profile.taxRateBp > 0) taxMinor += pct(serviceChargeMinor + municipalityFeeMinor, profile.taxRateBp);
  return {
    subtotalMinor: netMinor,
    serviceChargeMinor,
    municipalityFeeMinor,
    taxMinor,
    totalMinor: netMinor + serviceChargeMinor + municipalityFeeMinor + taxMinor,
  };
}

export function computeTotals(grossOrNetMinor: number, profile: TaxProfile): BillTotals {
  return computeBill([{ grossMinor: grossOrNetMinor }], profile);
}

export type TaxCategory = "standard" | "reduced" | "zero";
export const TAX_CATEGORIES: readonly TaxCategory[] = ["standard", "reduced", "zero"];

/**
 * Rate for one menu item. "zero" is always 0%; "reduced" items switch to the venue's takeaway rate
 * on takeaway orders (UK cold food); otherwise the item override or the venue rate applies.
 */
export function itemTaxRateBp(
  item: { taxRateBp?: number | null; taxCategory?: string | null },
  venue: { taxRateBp: number; takeawayTaxRateBp?: number | null },
  takeaway: boolean,
): number {
  if (item.taxCategory === "zero") return 0;
  if (takeaway && item.taxCategory === "reduced" && venue.takeawayTaxRateBp != null) return venue.takeawayTaxRateBp;
  return item.taxRateBp ?? venue.taxRateBp;
}

export const TIP_PRESETS_BP = [1000, 1500, 1800, 2000] as const;

/** Tip on the amount before tax and fees, rounded to the minor unit. */
export function tipFor(subtotalMinor: number, bp: number) {
  return pct(subtotalMinor, bp);
}

/** The venue's bill profile for one order. Service charge applies to table service only. */
export function venueTaxProfile(
  venue: { taxRateBp: number; taxInclusive: boolean; serviceChargeBp?: number; municipalityFeeBp?: number; feesTaxable?: boolean },
  takeaway: boolean,
): TaxProfile {
  return {
    taxRateBp: venue.taxRateBp,
    taxInclusive: venue.taxInclusive,
    serviceChargeBp: takeaway ? 0 : venue.serviceChargeBp ?? 0,
    municipalityFeeBp: venue.municipalityFeeBp ?? 0,
    feesTaxable: venue.feesTaxable ?? false,
  };
}

export function formatTaxRate(taxRateBp: number) {
  const pct = taxRateBp / 100;
  if (Number.isInteger(pct)) return `${pct}%`;
  return `${pct.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}%`;
}

export function taxGuestHint(taxInclusive: boolean, taxLabel: string, taxRateBp: number) {
  const rate = formatTaxRate(taxRateBp);
  if (taxRateBp <= 0) return "Menu prices are what you pay at the table.";
  if (taxInclusive) return `Prices include ${taxLabel} (${rate}).`;
  return `Prices before ${taxLabel}. ${rate} is added when you pay at the table.`;
}
