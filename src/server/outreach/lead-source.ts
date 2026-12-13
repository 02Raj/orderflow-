import { BadRequestException, HttpError } from '../errors';
import { fitScore, pickEmail } from '../../lib/outreach';

/**
 * Google Maps business search through RapidAPI ("Local Business Data" by
 * OpenWeb Ninja). With extract_emails_and_contacts=true the provider also
 * crawls each venue's website for public emails, which costs an extra credit
 * per business and makes the call slower.
 */
const DEFAULT_HOST = 'local-business-data.p.rapidapi.com';

export type LeadCandidate = {
  placeId: string | null;
  name: string;
  category: string | null;
  address: string | null;
  city: string | null;
  countryCode: string | null;
  phone: string | null;
  website: string | null;
  email: string | null;
  otherEmails: string[];
  rating: number | null;
  reviewCount: number | null;
  mapsUrl: string | null;
  fitScore: number;
};

export type LeadSearch = { query: string; region?: string; limit?: number };

export function leadSourceConfigured(): boolean {
  return Boolean(process.env.RAPIDAPI_KEY?.trim());
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);
const num = (value: unknown) => {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

/** Maps one provider row to our lead shape. Tolerant of missing fields: providers change. */
export function normalizeBusiness(raw: Record<string, unknown>, region: string | null): LeadCandidate | null {
  const name = text(raw.name);
  if (!name) return null;
  const contacts = (raw.emails_and_contacts ?? {}) as Record<string, unknown>;
  const { email, others } = pickEmail([
    ...(Array.isArray(contacts.emails) ? contacts.emails : []),
    ...(Array.isArray(raw.emails) ? raw.emails : []),
    raw.email,
  ]);
  const subtypes = Array.isArray(raw.subtypes) ? raw.subtypes.filter((s): s is string => typeof s === 'string') : [];
  const category = text(raw.type) ?? subtypes[0] ?? null;
  const website = text(raw.website);
  const rating = num(raw.rating);
  const reviewCount = num(raw.review_count);
  const country = text(raw.country) ?? region;
  const candidate = {
    placeId: text(raw.place_id) ?? text(raw.business_id) ?? text(raw.google_id),
    name: name.slice(0, 200),
    category: category?.slice(0, 120) ?? null,
    address: (text(raw.full_address) ?? text(raw.address))?.slice(0, 300) ?? null,
    city: text(raw.city)?.slice(0, 120) ?? null,
    countryCode: country && /^[a-z]{2}$/i.test(country) ? country.toUpperCase() : null,
    phone: (text(raw.phone_number) ?? text(raw.phone))?.slice(0, 40) ?? null,
    website: website && /^https?:\/\//i.test(website) ? website.slice(0, 300) : null,
    email,
    otherEmails: others.slice(0, 5),
    rating: rating !== null && rating >= 0 && rating <= 5 ? Math.round(rating * 10) / 10 : null,
    reviewCount: reviewCount !== null && reviewCount >= 0 ? Math.round(reviewCount) : null,
    mapsUrl: text(raw.place_link)?.slice(0, 500) ?? null,
  };
  return { ...candidate, fitScore: fitScore(candidate) };
}

export async function searchBusinesses(search: LeadSearch, fetcher: typeof fetch = fetch): Promise<LeadCandidate[]> {
  const key = process.env.RAPIDAPI_KEY?.trim();
  if (!key) throw new HttpError(503, 'Add RAPIDAPI_KEY to the server environment to search for leads.');
  const query = search.query.trim();
  if (query.length < 3 || query.length > 160) {
    throw new BadRequestException('Describe the search, e.g. "independent cafes in Shoreditch, London".');
  }
  const region = search.region?.trim().toLowerCase() || null;
  if (region && !/^[a-z]{2}$/.test(region)) throw new BadRequestException('Region is a two-letter country code, e.g. gb, us, ae, in.');
  const limit = Math.min(Math.max(Math.trunc(search.limit ?? 20), 1), 50);
  // A host name in production; a full base URL (e.g. a local mock) in tests.
  const configured = process.env.RAPIDAPI_LOCAL_BUSINESS_HOST?.trim() || DEFAULT_HOST;
  const baseUrl = /^https?:\/\//i.test(configured) ? configured.replace(/\/+$/, '') : `https://${configured}`;
  const host = new URL(baseUrl).host;

  const params = new URLSearchParams({
    query,
    limit: String(limit),
    language: 'en',
    extract_emails_and_contacts: 'true',
  });
  if (region) params.set('region', region);

  const response = await fetcher(`${baseUrl}/search?${params}`, {
    headers: { 'x-rapidapi-key': key, 'x-rapidapi-host': host },
    signal: AbortSignal.timeout(120_000),
    cache: 'no-store',
  }).catch((error: unknown) => {
    throw new HttpError(502, error instanceof Error && error.name === 'TimeoutError'
      ? 'The lead search timed out. Try a smaller limit.'
      : 'Could not reach the lead search provider.');
  });
  if (response.status === 401 || response.status === 403) {
    throw new HttpError(502, 'RapidAPI refused the key. Check RAPIDAPI_KEY and that you are subscribed to Local Business Data.');
  }
  if (response.status === 429) throw new HttpError(429, 'RapidAPI quota or rate limit reached. Try again later or upgrade the plan.');
  if (!response.ok) throw new HttpError(502, `Lead search failed (${response.status}).`);

  const payload = await response.json().catch(() => null) as { data?: unknown } | null;
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  return rows
    .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
    .map((row) => normalizeBusiness(row, region))
    .filter((lead): lead is LeadCandidate => Boolean(lead));
}
