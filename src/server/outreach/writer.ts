import { HttpError } from '../errors';
import { wordCount, type OutreachSettings } from '../../lib/outreach';

/**
 * Drafts cold emails with any OpenAI-compatible chat completions API.
 * Defaults to OpenRouter; set LLM_BASE_URL to use another provider.
 */
const DEFAULT_BASE_URL = 'https://openrouter.ai/api/v1';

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
  return Boolean(process.env.LLM_API_KEY?.trim() && process.env.LLM_MODEL?.trim());
}

export function writerModel(): string | null {
  return process.env.LLM_MODEL?.trim() || null;
}

const PRODUCT = `OrderNFlow (ordernflow.com) is browser software for independent restaurants:
- Guests scan a QR code on the table, order from their phone, and the ticket appears instantly on a kitchen screen (any tablet or old laptop). Staff can also key orders in for walk-ins and phone orders.
- The point: no lost paper tickets, no misheard modifiers ("no onions"), no running back and forth during the rush. Kitchen gets a sound alert and an urgent alarm if a ticket is not accepted within 45 seconds. Optional thermal printer.
- No hardware to buy, no contract, no commission per order. Guests still pay at the table or counter the way they do today.
- Set-up takes about 10 minutes: paste the menu, print the QR codes.
- Built by a solo founder who sets new venues up personally.`;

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

const STEPS: Record<number, string> = {
  1: 'This is the first email. 50–80 words. Name the pain (tickets lost or misread when it is busy), say what OrderNFlow does in one sentence, mention the offer, and ask whether they would like a 2-minute video or a quick demo.',
  2: 'This is follow-up 1, sent a few days after the first email with no reply. 30–55 words. A different angle from the first email (for example: staff stop walking orders to the kitchen, or orders from phone and walk-ins land on the same screen). Do not repeat the first email or guilt-trip them for not replying.',
  3: 'This is the final follow-up. 25–45 words. Close the loop politely, say this is the last note, and leave the door open. No pressure.',
};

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
        .map((m) => `--- Email ${m.step} ---\nSubject: ${m.subject}\n${m.body}`)
        .join('\n\n')}`
    : '';
  const user = [venueFacts(input.lead), history, STEPS[input.step]].filter(Boolean).join('\n\n');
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
  const key = process.env.LLM_API_KEY?.trim();
  const model = writerModel();
  if (!key || !model) throw new HttpError(503, 'Add LLM_API_KEY and LLM_MODEL to the server environment to draft emails.');
  const baseUrl = (process.env.LLM_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const { system, user } = buildPrompt(input);

  const response = await fetcher(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.APP_PUBLIC_URL || 'https://ordernflow.com',
      'X-Title': 'OrderNFlow admin outreach',
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      max_tokens: 600,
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
  if (response.status === 401 || response.status === 403) throw new HttpError(502, 'The LLM provider refused the key. Check LLM_API_KEY.');
  if (response.status === 402) throw new HttpError(502, 'The LLM account is out of credit.');
  if (response.status === 429) throw new HttpError(429, 'The LLM provider is rate limiting. Wait a minute and retry.');
  if (!response.ok) throw new HttpError(502, `The LLM request failed (${response.status}). Check LLM_MODEL.`);

  const payload = await response.json().catch(() => null) as {
    choices?: { message?: { content?: unknown } }[];
    model?: unknown;
  } | null;
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new HttpError(502, 'The LLM returned an empty response.');
  return { ...parseDraft(content), model: typeof payload?.model === 'string' ? payload.model : model };
}
