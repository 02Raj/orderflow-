// Sample region presets for the marketing site and public playground.
// Tax rates mirror OrderNFlow's default country presets (src/server/auth/country-presets.ts).
// Menu prices and exchange rates are illustrative only.

export type RegionId = "us" | "uk" | "eu" | "in" | "au" | "ae" | "jp";

export type Region = {
  id: RegionId;
  /** Pill label, e.g. "GBP £ · UK VAT" */
  label: string;
  currency: string;
  symbol: string;
  symbolAfter: boolean;
  decimals: number;
  decimalSep: string;
  groupSep: string;
  grouping: "western" | "indian";
  taxLabel: string;
  taxRateBp: number;
  taxInclusive: boolean;
  timezone: string;
  city: string;
  venue: string;
  venueKind: string;
  payments: string;
  /** Multiplier from the USD sample menu to a believable local menu price */
  priceFactor: number;
  /** Rounding step for local menu prices */
  priceStep: number;
  /** Indicative units of local currency per 1 USD */
  fxPerUsd: number;
};

export const REGIONS: Region[] = [
  {
    id: "us",
    label: "USD $ · US Sales Tax",
    currency: "USD",
    symbol: "$",
    symbolAfter: false,
    decimals: 2,
    decimalSep: ".",
    groupSep: ",",
    grouping: "western",
    taxLabel: "Sales tax",
    taxRateBp: 854,
    taxInclusive: false,
    timezone: "America/New_York",
    city: "New York",
    venue: "Bowery Counter",
    venueKind: "All-day café",
    payments: "Card terminal, cash, Apple Pay",
    priceFactor: 1,
    priceStep: 0.1,
    fxPerUsd: 1,
  },
  {
    id: "uk",
    label: "GBP £ · UK VAT",
    currency: "GBP",
    symbol: "£",
    symbolAfter: false,
    decimals: 2,
    decimalSep: ".",
    groupSep: ",",
    grouping: "western",
    taxLabel: "VAT",
    taxRateBp: 2000,
    taxInclusive: true,
    timezone: "Europe/London",
    city: "London",
    venue: "The Fox & Lantern",
    venueKind: "Gastro-pub",
    payments: "Card terminal, contactless, cash",
    priceFactor: 0.78,
    priceStep: 0.1,
    fxPerUsd: 0.79,
  },
  {
    id: "eu",
    label: "EUR € · EU VAT",
    currency: "EUR",
    symbol: "€",
    symbolAfter: true,
    decimals: 2,
    decimalSep: ",",
    groupSep: ".",
    grouping: "western",
    taxLabel: "TVA",
    taxRateBp: 1000,
    taxInclusive: true,
    timezone: "Europe/Paris",
    city: "Paris",
    venue: "Bistrot du Canal",
    venueKind: "Neighbourhood bistro",
    payments: "Card terminal, contactless, cash",
    priceFactor: 0.9,
    priceStep: 0.1,
    fxPerUsd: 0.92,
  },
  {
    id: "in",
    label: "INR ₹ · GST",
    currency: "INR",
    symbol: "₹",
    symbolAfter: false,
    decimals: 0,
    decimalSep: ".",
    groupSep: ",",
    grouping: "indian",
    taxLabel: "GST",
    taxRateBp: 500,
    taxInclusive: true,
    timezone: "Asia/Kolkata",
    city: "Mumbai",
    venue: "Chai & Tiffin Co.",
    venueKind: "Café & tiffin bar",
    payments: "UPI, card terminal, cash",
    priceFactor: 55,
    priceStep: 10,
    fxPerUsd: 84,
  },
  {
    id: "au",
    label: "AUD A$ · GST",
    currency: "AUD",
    symbol: "A$",
    symbolAfter: false,
    decimals: 2,
    decimalSep: ".",
    groupSep: ",",
    grouping: "western",
    taxLabel: "GST",
    taxRateBp: 1000,
    taxInclusive: true,
    timezone: "Australia/Melbourne",
    city: "Melbourne",
    venue: "Laneway Espresso",
    venueKind: "Espresso bar",
    payments: "EFTPOS, card, cash",
    priceFactor: 1.15,
    priceStep: 0.1,
    fxPerUsd: 1.52,
  },
  {
    id: "ae",
    label: "AED · VAT",
    currency: "AED",
    symbol: "AED ",
    symbolAfter: false,
    decimals: 2,
    decimalSep: ".",
    groupSep: ",",
    grouping: "western",
    taxLabel: "VAT",
    taxRateBp: 500,
    taxInclusive: true,
    timezone: "Asia/Dubai",
    city: "Dubai",
    venue: "Marina Terrace Café",
    venueKind: "Terrace café",
    payments: "Card terminal, Apple Pay, cash",
    priceFactor: 3.5,
    priceStep: 0.5,
    fxPerUsd: 3.6725,
  },
  {
    id: "jp",
    label: "JPY ¥ · Consumption tax",
    currency: "JPY",
    symbol: "¥",
    symbolAfter: false,
    decimals: 0,
    decimalSep: ".",
    groupSep: ",",
    grouping: "western",
    taxLabel: "Consumption tax",
    taxRateBp: 1000,
    taxInclusive: true,
    timezone: "Asia/Tokyo",
    city: "Tokyo",
    venue: "Kōji Ramen Counter",
    venueKind: "Ramen counter",
    payments: "IC card, card terminal, cash",
    priceFactor: 95,
    priceStep: 10,
    fxPerUsd: 150,
  },
];

export const DEFAULT_REGION_ID: RegionId = "us";

const byId = new Map(REGIONS.map((r) => [r.id, r]));

export function isRegionId(value: unknown): value is RegionId {
  return typeof value === "string" && byId.has(value as RegionId);
}

export function getRegion(id: RegionId): Region {
  return byId.get(id) ?? REGIONS[0];
}

function roundTo(value: number, step: number, decimals: number) {
  return Number((Math.round(value / step) * step).toFixed(decimals));
}

/** Converts a USD sample menu price into a believable local menu price. */
export function localPrice(usd: number, region: Region) {
  return roundTo(usd * region.priceFactor, region.priceStep, region.decimals);
}

/** Converts a USD amount at the indicative exchange rate (used for subscription comparisons). */
export function convertUsd(usd: number, region: Region) {
  return usd * region.fxPerUsd;
}

function groupDigits(int: string, grouping: Region["grouping"], sep: string) {
  if (grouping === "indian" && int.length > 3) {
    const head = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, sep);
    return `${head}${sep}${int.slice(-3)}`;
  }
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

/** Deterministic money formatter (identical on server and client, unlike Intl across ICU builds). */
export function formatMoney(amount: number, region: Region, opts: { whole?: boolean } = {}) {
  const decimals = opts.whole ? 0 : region.decimals;
  const [int, frac] = Math.abs(amount).toFixed(decimals).split(".");
  const num = groupDigits(int, region.grouping, region.groupSep) + (frac ? region.decimalSep + frac : "");
  const sign = amount < 0 ? "−" : "";
  return region.symbolAfter ? `${sign}${num} ${region.symbol}` : `${sign}${region.symbol}${num}`;
}

export function formatRate(bp: number) {
  const pct = bp / 100;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}%`;
}

/** Mirrors computeTotals() in src/lib/tax.ts, in major units. */
export function taxBreakdown(amount: number, region: Region, inclusive = region.taxInclusive) {
  const rate = region.taxRateBp / 10_000;
  const factor = 10 ** region.decimals;
  if (inclusive) {
    const tax = Math.round((amount * rate) / (1 + rate) * factor) / factor;
    return { subtotal: amount - tax, tax, total: amount };
  }
  const tax = Math.round(amount * rate * factor) / factor;
  return { subtotal: amount, tax, total: amount + tax };
}

export function taxHint(region: Region, inclusive = region.taxInclusive) {
  const rate = formatRate(region.taxRateBp);
  return inclusive ? `${region.taxLabel} ${rate} included` : `+ ${region.taxLabel} ${rate} at payment`;
}
