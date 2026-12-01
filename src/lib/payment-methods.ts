export interface PaymentMethodOption {
  id: string;
  label: string;
}

const UNIVERSAL_BASE: PaymentMethodOption[] = [
  { id: 'cash', label: 'Cash' },
  { id: 'card_terminal', label: 'Card terminal' },
];

const COUNTRY_METHODS: Record<string, PaymentMethodOption[]> = {
  SA: [
    { id: 'cash', label: 'Cash' },
    { id: 'mada', label: 'Mada / Card' },
    { id: 'apple_pay', label: 'Apple Pay' },
    { id: 'stc_pay', label: 'STC Pay' },
    { id: 'bank_transfer', label: 'Bank transfer' },
  ],
  AE: [
    { id: 'cash', label: 'Cash' },
    { id: 'card_terminal', label: 'Card terminal' },
    { id: 'apple_pay', label: 'Apple Pay' },
    { id: 'bank_transfer', label: 'Bank transfer' },
  ],
  KW: [
    { id: 'cash', label: 'Cash' },
    { id: 'knet', label: 'KNET' },
    { id: 'card_terminal', label: 'Card terminal' },
    { id: 'apple_pay', label: 'Apple Pay' },
  ],
  QA: [
    { id: 'cash', label: 'Cash' },
    { id: 'naps', label: 'NAPS / Card' },
    { id: 'apple_pay', label: 'Apple Pay' },
    { id: 'bank_transfer', label: 'Bank transfer' },
  ],
  BH: [
    { id: 'cash', label: 'Cash' },
    { id: 'benefit_pay', label: 'BenefitPay' },
    { id: 'card_terminal', label: 'Card terminal' },
    { id: 'apple_pay', label: 'Apple Pay' },
  ],
  OM: [
    { id: 'cash', label: 'Cash' },
    { id: 'card_terminal', label: 'Card terminal' },
    { id: 'bank_transfer', label: 'Bank transfer' },
  ],
  IN: [
    { id: 'cash', label: 'Cash' },
    { id: 'upi', label: 'UPI' },
    { id: 'card_terminal', label: 'Card terminal' },
  ],
  US: [
    { id: 'cash', label: 'Cash' },
    { id: 'card_terminal', label: 'Card terminal' },
    { id: 'apple_pay', label: 'Apple Pay / Tap' },
    { id: 'venmo_zelle', label: 'Venmo / Zelle' },
  ],
  CA: [
    { id: 'cash', label: 'Cash' },
    { id: 'interac', label: 'Interac / Card' },
    { id: 'apple_pay', label: 'Apple Pay' },
  ],
  GB: [
    { id: 'cash', label: 'Cash' },
    { id: 'card_terminal', label: 'Card / Contactless' },
    { id: 'apple_pay', label: 'Apple Pay / Google Pay' },
    { id: 'bank_transfer', label: 'Bank transfer' },
  ],
  AU: [
    { id: 'cash', label: 'Cash' },
    { id: 'eftpos', label: 'EFTPOS / Card' },
    { id: 'apple_pay', label: 'Apple Pay / Google Pay' },
    { id: 'payid', label: 'PayID' },
  ],
  NZ: [
    { id: 'cash', label: 'Cash' },
    { id: 'eftpos', label: 'EFTPOS / Card' },
    { id: 'apple_pay', label: 'Apple Pay' },
  ],
  SG: [
    { id: 'cash', label: 'Cash' },
    { id: 'paynow', label: 'PayNow' },
    { id: 'card_terminal', label: 'Card terminal' },
    { id: 'grabpay', label: 'GrabPay' },
  ],
  MY: [
    { id: 'cash', label: 'Cash' },
    { id: 'duitnow', label: 'DuitNow QR' },
    { id: 'card_terminal', label: 'Card terminal' },
    { id: 'tng', label: "Touch 'n Go" },
  ],
  TH: [
    { id: 'cash', label: 'Cash' },
    { id: 'promptpay', label: 'PromptPay' },
    { id: 'card_terminal', label: 'Card terminal' },
  ],
  BR: [
    { id: 'cash', label: 'Cash' },
    { id: 'pix', label: 'Pix' },
    { id: 'card_terminal', label: 'Card terminal' },
  ],
};

const KNOWN_LABELS: Record<string, string> = {
  cash: 'Cash',
  card_terminal: 'Card terminal',
  upi: 'UPI',
  mada: 'Mada / Card',
  apple_pay: 'Apple Pay',
  stc_pay: 'STC Pay',
  bank_transfer: 'Bank transfer',
  knet: 'KNET',
  naps: 'NAPS / Card',
  benefit_pay: 'BenefitPay',
  venmo_zelle: 'Venmo / Zelle',
  interac: 'Interac / Card',
  eftpos: 'EFTPOS / Card',
  payid: 'PayID',
  paynow: 'PayNow',
  duitnow: 'DuitNow QR',
  grabpay: 'GrabPay',
  tng: "Touch 'n Go",
  promptpay: 'PromptPay',
  pix: 'Pix',
  mobile_wallet: 'Mobile wallet',
};

export function defaultPaymentMethodsForCountry(countryCode?: string | null): PaymentMethodOption[] {
  const code = countryCode?.trim().toUpperCase();
  if (code && COUNTRY_METHODS[code]) {
    return COUNTRY_METHODS[code];
  }
  return [
    ...UNIVERSAL_BASE,
    { id: 'mobile_wallet', label: 'Mobile wallet' },
    { id: 'bank_transfer', label: 'Bank transfer' },
  ];
}

export function resolvePaymentMethods(
  configured: PaymentMethodOption[] | null | undefined,
  countryCode?: string | null,
): PaymentMethodOption[] {
  if (Array.isArray(configured) && configured.length > 0) {
    return configured;
  }
  return defaultPaymentMethodsForCountry(countryCode);
}

export function slugifyPaymentMethod(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

export function formatPaymentMethodLabel(
  method: string,
  configured?: PaymentMethodOption[] | null,
): string {
  const custom = configured?.find((m) => m.id === method);
  if (custom) return custom.label;
  if (KNOWN_LABELS[method]) return KNOWN_LABELS[method];
  return method
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
