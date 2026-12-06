/*
 * Tax is configured per restaurant because the same product is sold into VAT-inclusive markets
 * (UK 20%, UAE 5%, AU 10% GST) and tax-exclusive ones (US/Canada sales tax added at the till).
 * Getting this wrong makes receipts legally invalid, so it is computed once, in src/lib/tax.ts,
 * and shared with the browser so guest and staff totals match the server.
 */
export { computeBill, computeTotals, itemTaxRateBp, venueTaxProfile } from '../../lib/tax';
export type { BillLine, BillTotals as OrderTotals, TaxProfile } from '../../lib/tax';

export function formatMinor(amountMinor: number, currency: string, locale = 'en-US'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amountMinor / 100);
}
