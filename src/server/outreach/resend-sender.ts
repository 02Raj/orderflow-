import { createHmac, timingSafeEqual } from 'node:crypto';
import { cleanEmail, emailHtml } from '../../lib/outreach';
import { BadRequestException, HttpError } from '../errors';

/**
 * Sends founder outreach through Resend, using its own key and sender address so
 * that outreach can sit on a separate Resend account or subdomain from the
 * password-reset and daily-summary mail.
 *
 * Resend's acceptable use policy does not allow cold outreach. The founder chose
 * to use it anyway; see docs/OUTREACH.md for the risk and the safeguards.
 */

function resendBase() {
  return (process.env.OUTREACH_RESEND_BASE_URL || 'https://api.resend.com').replace(/\/$/, '');
}

function fromAddress() {
  return cleanEmail(process.env.OUTREACH_FROM_EMAIL ?? '');
}

function unsubscribeSecret() {
  const secret = process.env.OUTREACH_UNSUBSCRIBE_SECRET || process.env.PLATFORM_ADMIN_SESSION_SECRET || '';
  return secret.length >= 32 ? secret : null;
}

function publicOrigin() {
  const origin = (process.env.APP_PUBLIC_URL ?? '').replace(/\/$/, '');
  if (process.env.NODE_ENV === 'production' && !origin.startsWith('https://')) return null;
  return origin || 'http://127.0.0.1:43123';
}

export function emailSendConfigured(): boolean {
  return Boolean(process.env.OUTREACH_RESEND_API_KEY && fromAddress() && unsubscribeSecret() && publicOrigin());
}

export function emailSendFrom(): string | null {
  return emailSendConfigured() ? fromAddress() : null;
}

function signature(email: string) {
  const secret = unsubscribeSecret();
  if (!secret) throw new HttpError(503, 'Unsubscribe links are not configured.');
  return createHmac('sha256', `ordernflow-outreach-unsubscribe:${secret}`).update(email.toLowerCase()).digest('base64url');
}

export function unsubscribeUrl(email: string): string {
  const origin = publicOrigin();
  if (!origin) throw new HttpError(503, 'Set APP_PUBLIC_URL to the https site address first.');
  const params = new URLSearchParams({ e: Buffer.from(email.toLowerCase()).toString('base64url'), t: signature(email) });
  return `${origin}/api/public/unsubscribe?${params}`;
}

/** Returns the address an unsubscribe link was made for, or null when the link was altered. */
export function verifyUnsubscribe(e: string | null, t: string | null): string | null {
  if (!e || !t || e.length > 400 || t.length > 100) return null;
  const email = cleanEmail(Buffer.from(e, 'base64url').toString('utf8'));
  if (!email) return null;
  const expected = Buffer.from(signature(email));
  const given = Buffer.from(t);
  return expected.length === given.length && timingSafeEqual(expected, given) ? email : null;
}

/** Display names cannot carry quotes or angle brackets into the From header. */
function displayName(name: string) {
  return name.replace(/["<>\r\n\\]/g, '').trim().slice(0, 60);
}

export type OutreachEmail = {
  /** The outreach message id: also the idempotency key, so a retry never sends twice. */
  messageId: string;
  to: string;
  subject: string;
  text: string;
  senderName: string;
  replyTo: string | null;
};

export async function sendOutreachEmail(email: OutreachEmail, fetcher: typeof fetch = fetch): Promise<{ id: string | null }> {
  const key = process.env.OUTREACH_RESEND_API_KEY;
  const from = fromAddress();
  if (!key || !from || !emailSendConfigured()) {
    throw new HttpError(503, 'Email sending is not set up. Add OUTREACH_RESEND_API_KEY and OUTREACH_FROM_EMAIL.');
  }
  const unsubscribe = unsubscribeUrl(email.to);
  const name = displayName(email.senderName);
  const response = await fetcher(`${resendBase()}/emails`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `outreach-${email.messageId}`,
    },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      from: name ? `${name} <${from}>` : from,
      to: [email.to],
      subject: email.subject,
      text: `${email.text}\n\nUnsubscribe: ${unsubscribe}`,
      html: emailHtml(email.text, unsubscribe),
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      headers: {
        'List-Unsubscribe': `<${unsubscribe}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    }),
  });
  const data = await response.json().catch(() => ({})) as { id?: string; message?: string };
  if (!response.ok) {
    const reason = typeof data.message === 'string' ? data.message.slice(0, 200) : `HTTP ${response.status}`;
    throw new BadRequestException(`Resend did not send the email: ${reason}`);
  }
  return { id: typeof data.id === 'string' ? data.id : null };
}
