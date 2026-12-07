export interface VenueLocation {
  id: string;
  name: string;
  countryCode: string;
  currency: string;
  taxRegion: string | null;
  billingStatus: string | null;
  billingInterval: import('./billing-prices').BillingInterval | null;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  countryCode: string;
  currency: string;
  locale: string;
  timezone: string;
  taxLabel: string;
  taxRateBp: number;
  taxInclusive: boolean;
  taxRegion?: string | null;
  taxNumber?: string | null;
  serviceChargeBp?: number;
  serviceChargeLabel?: string | null;
  municipalityFeeBp?: number;
  feesTaxable?: boolean;
  takeawayTaxRateBp?: number | null;
  receiptHeader?: string | null;
  receiptFooter?: string | null;
  tipsEnabled?: boolean;
  paymentLinkUrl?: string | null;
  googleReviewUrl?: string | null;
  phone: string | null;
  address: string | null;
  orderingPaused: boolean;
  pickupEnabled: boolean;
  orderingSchedule: import('./ordering-hours').OrderingSchedule | null;
  openingTime: string | null;
  closingTime: string | null;
  kitchenTargetMinutes?: number | null;
  kitchenUrgentMinutes?: number | null;
  paymentMethods?: import('./payment-methods').PaymentMethodOption[] | null;
}

export interface MenuModifier {
  id: string;
  name: string;
  priceAdjustmentMinor: number;
  groupId?: string | null;
}

export interface ModifierGroup {
  id: string;
  name: string;
  minChoices: number;
  maxChoices: number;
}

export interface MenuItem {
  prepStation?: string | null;
  id: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  priceMinor: number;
  isAvailable: boolean;
  unavailableReason: string | null;
  imageUrl?: string | null;
  allergens?: string[];
  dietary?: string[];
  allergensConfirmed?: boolean;
  /** Item tax override in basis points; null uses the venue rate. */
  taxRateBp?: number | null;
  taxCategory?: import('./tax').TaxCategory;
  /** Suggested in the "Add a side or drink?" strip at checkout. */
  isUpsell?: boolean;
  modifiers: MenuModifier[];
  modifierGroups?: ModifierGroup[];
}

export interface MenuCategory {
  id: string;
  name: string;
  sortOrder: number;
}

export interface DiningTable {
  id: string;
  tableNumber: number;
  label: string | null;
  area: string | null;
  qrToken: string;
  isActive: boolean;
  assistanceRequestedAt?: string | null;
  assistanceKind?: "waiter" | "bill" | null;
}

export interface OrderItem {
  prepStation?: string | null;
  id: string;
  name: string;
  quantity: number;
  note: string | null;
  status?: string;
  unitPriceMinor?: number;
  lineTotalMinor?: number;
  modifiers?: { name: string; priceAdjustmentMinor?: number }[];
  /** Declared dish allergens at order time; null when the dish had no declaration. */
  allergens?: string[] | null;
  /** Set when the item was settled through split-by-item. */
  paidAt?: string | null;
}

export interface Order {
  id: string;
  orderNumber: number;
  status: string;
  fulfillmentType: "dine_in" | "takeaway";
  customerLabel: string | null;
  tableNumber: number | null;
  tableLabel: string | null;
  tableId: string | null;
  tableSessionId?: string | null;
  tableSessionClosedAt?: string | null;
  totalMinor: number;
  paidMinor: number;
  correctionSummary: string | null;
  taxMinor: number;
  subtotalMinor: number;
  serviceChargeMinor?: number;
  municipalityFeeMinor?: number;
  tipMinor?: number;
  discountMinor?: number;
  discountReason?: string | null;
  pickupPhone?: string | null;
  scheduledFor?: string | null;
  note: string | null;
  allergyRequest?: string[];
  allergyNote?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
  servedAt?: string | null;
  elapsedSeconds: number;
  items: OrderItem[];
}

export interface BillingStatus {
  status: string;
  plan: string;
  trialEndsAt: string;
  daysLeftInTrial: number;
  accessBlocked: boolean;
  priceLabel: string;
  checkoutIntervals: import('./billing-prices').BillingInterval[];
  portalAvailable: boolean;
  mockMode: boolean;
  /** Orders served so far, sent only during the trial. */
  ordersServed?: number;
}
