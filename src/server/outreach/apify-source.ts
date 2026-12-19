import { BadRequestException, HttpError } from '../errors';
import { fitScore, pickEmail } from '../../lib/outreach';
import type { LeadCandidate } from './lead-source';

/**
 * Google Maps lead search through the Apify Actor earlytern/google-maps-leads-scraper.
 * Runs are started asynchronously and polled, so a slow run never hits the server's request timeout.
 * Pricing is per place saved plus per place whose website gave contacts; every run carries a hard cost cap.
 */
const ACTOR = 'earlytern~google-maps-leads-scraper';
const ACTOR_ID = '8H4qP9IuDQLWa5gca';
/** Free Apify plan prices per event (USD); paid plans are cheaper, so these give an upper bound. */
const PRICE_PER_PLACE = 0.003;
const PRICE_PER_CONTACTS = 0.0015;
export const MAX_PLACES_PER_RUN = 50;
const RUN_ID = /^[A-Za-z0-9]{10,32}$/;

export type MapsSearch = {
  searchTerm: string;
  location: string;
  limit?: number;
  minRating?: string;
  enrichContacts?: boolean;
};

export type MapsRun = { runId: string; maxCostUsd: number; label: string };

export type MapsRunStatus =
  | { state: 'running'; status: string }
  | { state: 'done'; candidates: LeadCandidate[]; label: string; usageUsd: number | null }
  | { state: 'failed'; status: string; message: string };

export function apifyConfigured(): boolean {
  return Boolean(process.env.APIFY_API_TOKEN?.trim());
}

/** APIFY_BASE_URL is only for tests (the e2e mock provider). */
function api(): string {
  return (process.env.APIFY_BASE_URL?.trim() || 'https://api.apify.com/v2').replace(/\/+$/, '');
}

function token(): string {
  const value = process.env.APIFY_API_TOKEN?.trim();
  if (!value) throw new HttpError(503, 'Add APIFY_API_TOKEN to the server environment to search Google Maps.');
  return value;
}

/** Upper bound for one run, rounded up to the cent. */
export function maxRunCost(places: number, enrichContacts: boolean): number {
  const perPlace = PRICE_PER_PLACE + (enrichContacts ? PRICE_PER_CONTACTS : 0);
  return Math.ceil(places * perPlace * 100 - 1e-9) / 100;
}

const text = (value: unknown, max = 200) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null);
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

function webUrl(value: unknown): string | null {
  const raw = text(value, 500);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString().slice(0, 500) : null;
  } catch { return null; }
}

/**
 * Maps one dataset row to a lead. Only role addresses (info@, hello@) on the venue's own domain are kept:
 * personal work emails are personal data and add GDPR and PECR duties we don't need for venue outreach.
 */
export function normalizePlace(row: Record<string, unknown>): LeadCandidate | null {
  if (row.status !== 'ok') return null;
  if (row.currentStatus === 'closed_forever' || row.currentStatus === 'temporarily_closed') return null;
  const name = text(row.name);
  const placeId = text(row.placeId, 300);
  if (!name || !placeId) return null;
  const emails = Array.isArray(row.emails) ? row.emails : [];
  const roleEmails = emails.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const email = entry as Record<string, unknown>;
    if (email.kind !== 'role' || email.isDisposable === true || email.domainReceivesMail === false) return [];
    return typeof email.address === 'string' ? [email.address] : [];
  });
  const { email, others } = pickEmail(roleEmails);
  const socials = row.socials && typeof row.socials === 'object' ? row.socials as Record<string, unknown> : {};
  const instagram = webUrl(socials.instagram);
  const facebook = webUrl(socials.facebook);
  const notes = [instagram && `Instagram: ${instagram}`, facebook && `Facebook: ${facebook}`].filter(Boolean).join('\n') || null;
  const countryCode = text(row.countryCode, 2)?.toUpperCase() ?? null;
  const candidate = {
    placeId: `gmaps:${placeId}`,
    name,
    category: text(row.category, 120),
    address: text(row.address, 300),
    city: text(row.city, 120),
    countryCode: countryCode && /^[A-Z]{2}$/.test(countryCode) ? countryCode : null,
    phone: text(row.phone, 60),
    website: webUrl(row.website),
    email,
    otherEmails: others,
    rating: num(row.rating),
    reviewCount: num(row.reviewsCount),
    mapsUrl: webUrl(row.googleMapsUrl),
    notes,
  };
  return { ...candidate, fitScore: fitScore(candidate) };
}

function apifyError(status: number, action: string): HttpError {
  if (status === 401 || status === 403) return new HttpError(502, 'Apify refused the token. Check APIFY_API_TOKEN.');
  if (status === 402) return new HttpError(502, 'The Apify account is out of credit. Add credit or wait for the monthly free usage to reset.');
  if (status === 429) return new HttpError(429, 'Apify is rate limiting. Try again in a minute.');
  return new HttpError(502, `Apify could not ${action} (${status}).`);
}

export async function startMapsSearch(search: MapsSearch, fetcher: typeof fetch = fetch): Promise<MapsRun> {
  const key = token();
  const searchTerm = search.searchTerm?.trim() ?? '';
  const location = search.location?.trim() ?? '';
  if (searchTerm.length < 2 || searchTerm.length > 80) throw new BadRequestException('Enter what to search for, e.g. "cafe" or "restaurant".');
  if (location.length < 3 || location.length > 160) {
    throw new BadRequestException('Enter a location as Area, City, Country, e.g. "Al Barsha, Dubai, United Arab Emirates".');
  }
  const limit = Math.min(Math.max(Math.trunc(Number(search.limit) || 20), 1), MAX_PLACES_PER_RUN);
  const minRating = ['any', '3', '3.5', '4', '4.5'].includes(search.minRating ?? '') ? search.minRating! : 'any';
  const enrichContacts = search.enrichContacts !== false;
  const maxCostUsd = maxRunCost(limit, enrichContacts);
  const params = new URLSearchParams({ timeout: '600', memory: '512', maxTotalChargeUsd: String(maxCostUsd) });
  const response = await fetcher(`${api()}/acts/${ACTOR}/runs?${params}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      searchTerms: [searchTerm],
      locations: [location],
      maxPlacesPerSearch: limit,
      enrichContacts,
      minRating,
      website: 'all',
      skipClosed: true,
      onlyMatchingCategory: false,
      language: 'en',
    }),
    signal: AbortSignal.timeout(30_000),
    cache: 'no-store',
  }).catch(() => { throw new HttpError(502, 'Could not reach Apify.'); });
  if (!response.ok) throw apifyError(response.status, 'start the Google Maps search');
  const payload = await response.json().catch(() => null) as { data?: { id?: unknown } } | null;
  const runId = typeof payload?.data?.id === 'string' ? payload.data.id : '';
  if (!RUN_ID.test(runId)) throw new HttpError(502, 'Apify returned no run id.');
  return { runId, maxCostUsd, label: `${searchTerm} · ${location} (Google Maps)` };
}

export async function mapsSearchStatus(runId: string, fetcher: typeof fetch = fetch): Promise<MapsRunStatus> {
  const key = token();
  if (!RUN_ID.test(runId)) throw new BadRequestException('Unknown search run.');
  const headers = { Authorization: `Bearer ${key}` };
  const response = await fetcher(`${api()}/actor-runs/${runId}`, { headers, signal: AbortSignal.timeout(20_000), cache: 'no-store' })
    .catch(() => { throw new HttpError(502, 'Could not reach Apify.'); });
  if (response.status === 404) throw new BadRequestException('Unknown search run.');
  if (!response.ok) throw apifyError(response.status, 'read the search run');
  const run = (await response.json().catch(() => null) as { data?: Record<string, unknown> } | null)?.data;
  // Only read datasets from runs of the lead Actor, never an arbitrary run on the account.
  if (!run || run.actId !== ACTOR_ID) throw new BadRequestException('Unknown search run.');
  const status = String(run.status ?? '');
  if (status === 'READY' || status === 'RUNNING') return { state: 'running', status };
  if (status !== 'SUCCEEDED') {
    const message = status === 'TIMED-OUT' ? 'The search timed out. Try fewer places or a smaller area.' : 'The search did not finish. Try again.';
    return { state: 'failed', status, message };
  }
  const datasetId = typeof run.defaultDatasetId === 'string' ? run.defaultDatasetId : '';
  if (!RUN_ID.test(datasetId)) throw new HttpError(502, 'Apify returned no results for this run.');
  const items = await fetcher(`${api()}/datasets/${datasetId}/items?clean=true&format=json&limit=${MAX_PLACES_PER_RUN * 2}`, {
    headers, signal: AbortSignal.timeout(30_000), cache: 'no-store',
  }).catch(() => { throw new HttpError(502, 'Could not reach Apify.'); });
  if (!items.ok) throw apifyError(items.status, 'read the search results');
  const rows = await items.json().catch(() => null);
  if (!Array.isArray(rows)) throw new HttpError(502, 'Apify returned malformed results.');
  const seen = new Set<string>();
  const candidates = rows.flatMap((row: unknown) => {
    const lead = row && typeof row === 'object' && !Array.isArray(row) ? normalizePlace(row as Record<string, unknown>) : null;
    if (!lead || seen.has(lead.placeId!)) return [];
    seen.add(lead.placeId!);
    return [lead];
  });
  // Pay-per-event charges are listed in chargedEventCounts; estimate them at Free plan prices (an upper bound).
  const events = run.chargedEventCounts && typeof run.chargedEventCounts === 'object' ? run.chargedEventCounts as Record<string, unknown> : null;
  const usage = events
    ? Math.round(((num(events.place) ?? 0) * PRICE_PER_PLACE + (num(events.contacts) ?? 0) * PRICE_PER_CONTACTS) * 10000) / 10000
    : num(run.usageTotalUsd);
  const first = rows.find((row) => row && typeof row === 'object') as Record<string, unknown> | undefined;
  const label = first ? `${text(first.searchTerm, 80) ?? 'search'} · ${text(first.location, 160) ?? ''} (Google Maps)` : 'Google Maps search';
  return { state: 'done', candidates, label, usageUsd: usage };
}
