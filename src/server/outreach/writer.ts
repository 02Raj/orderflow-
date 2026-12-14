import { HttpError } from '../errors';
import { emailFooter, wordCount, type OutreachSettings } from '../../lib/outreach';

/**
 * Drafts cold emails with any OpenAI-compatible chat completions API.
 * Uses Rapid Router's OpenAI-compatible chat completions API.
 */
const DEFAULT_BASE_URL = 'https://rapidrouter.ai/api/v1';
const DEFAULT_MODEL = 'openai/gpt-4o-mini';

export type DraftLead = {
  name: string;
  category: string | null;
  city: string | null;
  countryCode: string | null;
  rating: number | null;
  reviewCount: number | null;
  website: string | null;
  notes: string | null;
};

export type PreviousMessage = { step: number; subject: string; body: string };
export type Draft = { subject: string; body: string; model: string };

export function writerConfigured(): boolean {
  return Boolean(process.env.RAPIDROUTER_API_KEY?.trim());
}

export function writerModel(): string {
  return process.env.RAPIDROUTER_MODEL?.trim() || DEFAULT_MODEL;
}

const PRODUCT = `OrderNFlow is browser software for independent restaurants. Guests order by table QR code; staff enter walk-in and phone orders. Tickets appear on a kitchen tablet or laptop with sound alerts and a 45-second urgent alarm. Optional thermal printer. Fewer lost or misread tickets and fewer trips to the kitchen. No hardware, contract, or per-order commission; guests pay at the venue as usual. Setup takes about 10 minutes. The solo founder sets up venues personally.`;

const RULES = `Write like a real founder typing a quick personal note, not a marketer.
Hard rules:
- Plain text. No bullet points, no emojis, no exclamation marks, no bold, no links or URLs.
- Greeting: "Hi {venue} team," unless the notes give an owner's first name.
- Use only the facts given about the venue. Never invent details, dishes, people, reviews, awards or numbers.
- At most one sentence about the venue itself; the rest is about their problem and the offer.
- No flattery clichés ("I hope this finds you well", "I came across", "I was impressed", "game-changer", "revolutionize", "streamline").
- No sign-off and no signature: the app appends the founder's signature and opt-out line.
- End with one low-effort question they can answer with a one-line reply.
- Subject: 2–5 words, lowercase except names, no clickbait, no "Re:" or "Fwd:".`;

const STEPS: Record<number, { brief: string; maxTokens: number }> = {
  1: { brief: 'First email, 50–80 words: busy-service ticket pain, the product in one sentence, the offer, then ask about a 2-minute video or demo.', maxTokens: 220 },
  2: { brief: 'Follow-up 1, 30–55 words: use a new angle, such as fewer kitchen trips or one screen for all orders. Do not repeat the first email or guilt-trip.', maxTokens: 180 },
  3: { brief: 'Final follow-up, 25–45 words: close the loop politely, say this is the last note, and leave the door open.', maxTokens: 160 },
};

const MAX_HISTORY_CHARS = 800;

function priorEmail(message: PreviousMessage, settings: OutreachSettings): string {
  const footer = emailFooter(settings);
  const body = message.body.endsWith(`\n\n${footer}`)
    ? message.body.slice(0, -footer.length - 2)
    : message.body;
  const excerpt = body.length > MAX_HISTORY_CHARS
    ? `${body.slice(0, MAX_HISTORY_CHARS).trimEnd()}…`
    : body;
  return `Email ${message.step}: ${message.subject}\n${excerpt}`;
}

function venueFacts(lead: DraftLead): string {
  return [
    `Venue: ${lead.name}`,
    lead.category && `Type: ${lead.category}`,
    lead.city && `City: ${lead.city}`,
    lead.countryCode && `Country: ${lead.countryCode}`,
    lead.rating !== null && `Google rating: ${lead.rating}`,
    lead.reviewCount !== null && `Google reviews: ${lead.reviewCount}`,
    lead.website ? 'Has a website' : 'No website listed',
    lead.notes && `Founder's notes: ${lead.notes}`,
  ].filter(Boolean).join('\n');
}

export function buildPrompt(input: {
  lead: DraftLead;
  step: number;
  settings: OutreachSettings;
  previous: PreviousMessage[];
  trialDays: number;
}): { system: string; user: string } {
  const offer = input.settings.offer.trim() || `${input.trialDays}-day free trial, no card needed, and I set it up with you.`;
  const system = [
    'You write short cold emails for the founder of OrderNFlow to independent restaurant owners.',
    PRODUCT,
    input.settings.extraContext.trim() && `More context from the founder:\n${input.settings.extraContext.trim()}`,
    `Offer: ${offer}`,
    RULES,
    'Reply with JSON only: {"subject": string, "body": string}',
  ].filter(Boolean).join('\n\n');
  const history = input.previous.length
    ? `Emails already sent to this venue (do not repeat them):\n${input.previous
        .map((m) => priorEmail(m, input.settings))
        .join('\n\n')}`
    : '';
  const user = [venueFacts(input.lead), history, STEPS[input.step]?.brief].filter(Boolean).join('\n\n');
  return { system, user };
}

/** Accepts plain JSON or JSON wrapped in a code fence or prose. */
export function parseDraft(content: string): { subject: string; body: string } {
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start === -1 || end <= start) throw new HttpError(502, 'The model did not return a draft. Try again.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(content.slice(start, end + 1));
  } catch {
    throw new HttpError(502, 'The model returned malformed JSON. Try again.');
  }
  const { subject, body } = (parsed ?? {}) as { subject?: unknown; body?: unknown };
  if (typeof subject !== 'string' || typeof body !== 'string' || !subject.trim() || !body.trim()) {
    throw new HttpError(502, 'The model returned an incomplete draft. Try again.');
  }
  const cleanSubject = subject.replace(/^\s*(re|fwd?):\s*/i, '').replace(/[\r\n]+/g, ' ').trim().slice(0, 90);
  const cleanBody = body.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (wordCount(cleanBody) > 140) throw new HttpError(502, 'The model wrote too long a draft. Try again.');
  return { subject: cleanSubject, body: cleanBody };
}

export async function writeDraft(
  input: Parameters<typeof buildPrompt>[0],
  fetcher: typeof fetch = fetch,
): Promise<Draft> {
  const key = process.env.RAPIDROUTER_API_KEY?.trim();
  const model = writerModel();
  if (!key) throw new HttpError(503, 'Add RAPIDROUTER_API_KEY to the server environment to draft emails.');
  const baseUrl = (process.env.RAPIDROUTER_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const { system, user } = buildPrompt(input);

  const response = await fetcher(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      max_tokens: STEPS[input.step]?.maxTokens ?? 220,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  }).catch(() => {
    throw new HttpError(502, 'Could not reach the LLM provider.');
  });
  if (response.status === 401 || response.status === 403) throw new HttpError(502, 'Rapid Router refused the key. Check RAPIDROUTER_API_KEY.');
  if (response.status === 402) throw new HttpError(502, 'The LLM account is out of credit.');
  if (response.status === 429) throw new HttpError(429, 'The LLM provider is rate limiting. Wait a minute and retry.');
  if (!response.ok) throw new HttpError(502, `The Rapid Router request failed (${response.status}). Check RAPIDROUTER_MODEL.`);

  const payload = await response.json().catch(() => null) as {
    choices?: { message?: { content?: unknown } }[];
    model?: unknown;
  } | null;
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new HttpError(502, 'The LLM returned an empty response.');
  return { ...parseDraft(content), model: typeof payload?.model === 'string' ? payload.model : model };
}
