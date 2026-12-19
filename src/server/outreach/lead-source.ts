import { BadRequestException, HttpError } from '../errors';
import { fitScore } from '../../lib/outreach';

const DEFAULT_BASE_URL = 'https://rapidrouter.ai/api/v1';
const DEFAULT_MODEL = 'openai/gpt-4o-mini';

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
  /** Starting notes for the lead, such as social profile links. */
  notes?: string | null;
  fitScore: number;
};

export type LeadSearch = { query: string; region?: string; limit?: number };

export function leadSourceConfigured(): boolean {
  return Boolean(process.env.RAPIDROUTER_API_KEY?.trim());
}

function sourceUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password
      ? url.toString() : null;
  } catch { return null; }
}

/** Only import businesses tied to a URL actually cited by Rapid Router's web search. */
export function normalizeBusiness(raw: Record<string, unknown>, region: string | null, citations: Set<string>): LeadCandidate | null {
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const source = sourceUrl(raw.source_url);
  if (!name || !source || !citations.has(source)) return null;
  const category = typeof raw.category === 'string' ? raw.category.trim().slice(0, 120) || null : null;
  const city = typeof raw.city === 'string' ? raw.city.trim().slice(0, 120) || null : null;
  const candidate = {
    placeId: `${source}#${name.toLowerCase()}`.slice(0, 500),
    name: name.slice(0, 200),
    category,
    address: null,
    city,
    countryCode: region?.toUpperCase() ?? null,
    phone: null,
    website: null,
    email: null,
    otherEmails: [],
    rating: null,
    reviewCount: null,
    mapsUrl: source.slice(0, 500),
  };
  return { ...candidate, fitScore: fitScore(candidate) };
}

export async function searchBusinesses(search: LeadSearch, fetcher: typeof fetch = fetch): Promise<LeadCandidate[]> {
  const key = process.env.RAPIDROUTER_API_KEY?.trim();
  if (!key) throw new HttpError(503, 'Add RAPIDROUTER_API_KEY to the server environment to search for leads.');
  const query = search.query.trim();
  if (query.length < 3 || query.length > 160) {
    throw new BadRequestException('Describe the search, e.g. "independent cafes in Shoreditch, London".');
  }
  const region = search.region?.trim().toLowerCase() || null;
  if (region && !/^[a-z]{2}$/.test(region)) throw new BadRequestException('Region is a two-letter country code, e.g. gb, us, ae, in.');
  const limit = Math.min(Math.max(Math.trunc(search.limit ?? 10), 1), 10);
  const model = process.env.RAPIDROUTER_LEAD_MODEL?.trim() || process.env.RAPIDROUTER_MODEL?.trim() || DEFAULT_MODEL;
  const baseUrl = (process.env.RAPIDROUTER_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const response = await fetcher(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      plugins: [{ id: 'web', max_results: limit }],
      response_format: { type: 'json_object' },
      temperature: 0,
      max_tokens: 1200,
      messages: [
        { role: 'system', content: 'Find real independent restaurants using the supplied web search results. Return JSON only: {"businesses":[{"name":"...","category":"...","city":"...","source_url":"..."}]}. Use only actual business names and exact source URLs from the web results. Never invent businesses, contact details, ratings, or URLs. Omit uncertain results.' },
        { role: 'user', content: `Find up to ${limit} independent restaurant or cafe businesses for: ${query}${region ? ` (country code ${region})` : ''}. Give each business a source_url from the web results.` },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
    cache: 'no-store',
  }).catch(() => { throw new HttpError(502, 'Could not reach Rapid Router for lead search.'); });
  if (response.status === 401 || response.status === 403) throw new HttpError(502, 'Rapid Router refused the key. Check RAPIDROUTER_API_KEY.');
  if (response.status === 402) throw new HttpError(502, 'The Rapid Router account is out of credit. Web search requires a paid model.');
  if (response.status === 429) throw new HttpError(429, 'Rapid Router is rate limiting. Try again later.');
  if (!response.ok) throw new HttpError(502, `Rapid Router lead search failed (${response.status}). Check the lead model and web search support.`);

  const payload = await response.json().catch(() => null) as {
    web_search?: { error?: string; results_count?: number };
    choices?: { message?: { content?: unknown; annotations?: { type?: string; url?: string }[] } }[];
  } | null;
  if (payload?.web_search?.error) throw new HttpError(502, 'Rapid Router web search failed. Try again.');
  const message = payload?.choices?.[0]?.message;
  const citations = new Set((message?.annotations ?? [])
    .filter((item) => item.type === 'url_citation')
    .map((item) => sourceUrl(item.url)).filter((url): url is string => Boolean(url)));
  if (!citations.size) throw new HttpError(502, 'Rapid Router returned no web citations. Try a narrower search.');
  const content = message?.content;
  if (typeof content !== 'string') throw new HttpError(502, 'Rapid Router returned no lead results.');
  let parsed: unknown;
  try { parsed = JSON.parse(content); } catch { throw new HttpError(502, 'Rapid Router returned malformed lead results.'); }
  const businesses = (parsed as { businesses?: unknown } | null)?.businesses;
  if (!Array.isArray(businesses)) throw new HttpError(502, 'Rapid Router returned malformed lead results.');
  const seen = new Set<string>();
  return businesses.slice(0, limit).flatMap((raw: unknown) => {
    const lead = raw && typeof raw === 'object' && !Array.isArray(raw)
      ? normalizeBusiness(raw as Record<string, unknown>, region, citations) : null;
    if (!lead || seen.has(lead.placeId!)) return [];
    seen.add(lead.placeId!);
    return [lead];
  });
}
