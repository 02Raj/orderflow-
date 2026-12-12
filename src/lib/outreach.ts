/** Shared by the admin outreach UI and server. Pure functions only. */

export const LEAD_STATUSES = [
  "new",
  "contacted",
  "replied",
  "interested",
  "demo",
  "trial",
  "won",
  "lost",
  "opted_out",
  "skipped",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** Statuses that stop the sequence: no more follow-ups are drafted or due. */
export const SEQUENCE_STOPPED: ReadonlySet<LeadStatus> = new Set([
  "replied",
  "interested",
  "demo",
  "trial",
  "won",
  "lost",
  "opted_out",
  "skipped",
]);

/** Days to wait after step N is sent before step N+1 is due. Three touches, then stop. */
export const FOLLOW_UP_DAYS: Record<number, number> = { 1: 3, 2: 4 };
export const MAX_STEPS = 3;

export type OutreachSettings = {
  senderName: string;
  senderTitle: string;
  postalAddress: string;
  gmailAccount: string;
  dailyCap: number;
  offer: string;
  extraContext: string;
};

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
// Addresses that read as a person or a platform rather than the venue's own inbox.
const JUNK_EMAIL = /(@(sentry|wixpress|example|domain|email)\.|\.(png|jpe?g|gif|webp|svg)$|^(noreply|no-reply|donotreply)@)/i;

export function cleanEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase().replace(/^mailto:/, "");
  return EMAIL.test(email) && !JUNK_EMAIL.test(email) ? email : null;
}

/**
 * Picks the address most likely to reach the owner. Generic venue inboxes
 * (info@, hello@) are preferred: under UK PECR guidance they are corporate,
 * not personal, contact points.
 */
export function pickEmail(candidates: unknown[]): { email: string | null; others: string[] } {
  const emails = [...new Set(candidates.map(cleanEmail).filter((e): e is string => Boolean(e)))];
  const rank = (email: string) => {
    const local = email.split("@")[0];
    if (/^(owner|manager|gm|management)$/.test(local)) return 0;
    if (/^(info|hello|contact|enquiries|inquiries|office|admin)$/.test(local)) return 1;
    if (/^(reservations?|bookings?|events?|catering|orders?)$/.test(local)) return 2;
    if (/^(jobs|careers|hr|press|marketing|billing|accounts?)$/.test(local)) return 4;
    return 3;
  };
  emails.sort((a, b) => rank(a) - rank(b));
  return { email: emails[0] ?? null, others: emails.slice(1) };
}

/**
 * 0–100. Rewards what the strategy targets: a reachable, established
 * independent venue. Very high review counts usually mean a chain or a
 * tourist landmark that already runs an enterprise POS.
 */
export function fitScore(lead: {
  email: string | null;
  website: string | null;
  rating: number | null;
  reviewCount: number | null;
  category: string | null;
}): number {
  let score = 0;
  if (lead.email) score += 40;
  if (lead.website) score += 10;
  const reviews = lead.reviewCount ?? 0;
  if (reviews >= 30 && reviews <= 1500) score += 25;
  else if (reviews >= 10 && reviews <= 3000) score += 12;
  if ((lead.rating ?? 0) >= 4) score += 15;
  else if ((lead.rating ?? 0) >= 3.5) score += 8;
  if (lead.category && /restaurant|caf[eé]|coffee|bistro|diner|eatery|kitchen|grill|pizza|burger|bar|pub|bakery|food/i.test(lead.category)) {
    score += 10;
  }
  return Math.min(100, score);
}

export const OPT_OUT_LINE = "Not relevant? Reply \"no\" and I won't email again.";

/** Server-owned footer: identity, postal address and opt-out (CAN-SPAM, UK PECR). */
export function emailFooter(settings: Pick<OutreachSettings, "senderName" | "senderTitle" | "postalAddress">): string {
  const signature = [settings.senderName, settings.senderTitle, settings.postalAddress]
    .map((line) => line.trim())
    .filter(Boolean);
  return signature.length ? `${signature.join("\n")}\n\n${OPT_OUT_LINE}` : OPT_OUT_LINE;
}

export function withFooter(body: string, settings: Pick<OutreachSettings, "senderName" | "senderTitle" | "postalAddress">): string {
  const trimmed = body.trim();
  if (trimmed.includes(OPT_OUT_LINE)) return trimmed;
  return `${trimmed}\n\n${emailFooter(settings)}`;
}

/** Opens a prefilled compose window in the founder's own Gmail. Nothing is sent until they press Send. */
export function gmailComposeUrl(input: { to: string; subject: string; body: string; account?: string }): string {
  const params = new URLSearchParams({ view: "cm", fs: "1", to: input.to, su: input.subject, body: input.body });
  if (input.account) params.set("authuser", input.account);
  return `https://mail.google.com/mail/?${params}`;
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
