/**
 * Signup attribution: UTM parameters from the landing URL and the optional
 * "How did you hear about us?" answer. Shared by the browser (capture/store)
 * and the server (validation), so nothing here may touch `window` at import time.
 */

export const REFERRAL_SOURCES = [
  { id: "instagram", label: "Instagram" },
  { id: "google", label: "Google" },
  { id: "facebook", label: "Facebook" },
  { id: "referral", label: "Referral" },
  { id: "other", label: "Other" },
] as const;

export type ReferralSource = (typeof REFERRAL_SOURCES)[number]["id"];

export interface SignupAttribution {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
}

const UTM_PARAMS = [
  ["utm_source", "utmSource"],
  ["utm_medium", "utmMedium"],
  ["utm_campaign", "utmCampaign"],
  ["utm_content", "utmContent"],
] as const;

export const ATTRIBUTION_VALUE_MAX = 120;
export const ATTRIBUTION_STORAGE_KEY = "ordernflow:attribution";
/** Stored UTMs older than this no longer credit a signup. */
export const ATTRIBUTION_TTL_MS = 90 * 24 * 60 * 60 * 1000;

/** Trims, strips control characters and caps length; empty or non-string → undefined. */
export function cleanAttributionValue(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, ATTRIBUTION_VALUE_MAX).trim();
  return cleaned || undefined;
}

/** UTM values from a query string, or null when the URL carries none. */
export function attributionFromSearch(search: string): SignupAttribution | null {
  const params = new URLSearchParams(search);
  const found: SignupAttribution = {};
  for (const [param, key] of UTM_PARAMS) {
    const value = cleanAttributionValue(params.get(param));
    if (value) found[key] = value;
  }
  return Object.keys(found).length ? found : null;
}

/** Server-side guard for whatever the client sent: only known keys, cleaned values. */
export function normalizeAttribution(input: unknown): SignupAttribution {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const source = input as Record<string, unknown>;
  const out: SignupAttribution = {};
  for (const [, key] of UTM_PARAMS) {
    const value = cleanAttributionValue(source[key]);
    if (value) out[key] = value;
  }
  return out;
}

export function normalizeReferralSource(value: unknown): ReferralSource | null {
  if (typeof value !== "string") return null;
  const id = value.trim().toLowerCase();
  return REFERRAL_SOURCES.some((s) => s.id === id) ? (id as ReferralSource) : null;
}

export function referralSourceLabel(id: string | null | undefined): string | null {
  return REFERRAL_SOURCES.find((s) => s.id === id)?.label ?? null;
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // Storage blocked (private mode, disabled cookies).
  }
}

/**
 * Saves the landing URL's UTMs. Last touch wins: a new campaign link replaces
 * the whole stored set, a page without UTMs leaves it alone.
 */
export function captureAttribution(search?: string, now = Date.now()): void {
  const store = storage();
  if (!store) return;
  const found = attributionFromSearch(search ?? window.location.search);
  if (!found) return;
  try {
    store.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify({ ...found, capturedAt: now }));
  } catch {
    // Quota or privacy mode: attribution is best effort.
  }
}

export function storedAttribution(now = Date.now()): SignupAttribution | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { capturedAt?: unknown };
    if (typeof parsed.capturedAt !== "number" || now - parsed.capturedAt > ATTRIBUTION_TTL_MS) {
      store.removeItem(ATTRIBUTION_STORAGE_KEY);
      return null;
    }
    const attribution = normalizeAttribution(parsed);
    return Object.keys(attribution).length ? attribution : null;
  } catch {
    return null;
  }
}

export function clearAttribution(): void {
  try {
    storage()?.removeItem(ATTRIBUTION_STORAGE_KEY);
  } catch {
    // Ignore.
  }
}
