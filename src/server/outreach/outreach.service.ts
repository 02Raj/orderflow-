import { randomUUID } from 'node:crypto';
import type { DatabaseService } from '../database/database.service';
import { BadRequestException, NotFoundException } from '../errors';
import {
  cleanEmail,
  FOLLOW_UP_DAYS,
  LEAD_STATUSES,
  MAX_STEPS,
  SEQUENCE_STOPPED,
  withFooter,
  type LeadStatus,
  type OutreachSettings,
} from '../../lib/outreach';
import type { LeadCandidate } from './lead-source';
import type { Draft, DraftLead, PreviousMessage } from './writer';

const PAGE_SIZE = 25;
export const LEAD_VIEWS = ['queue', 'followups', 'drafts', 'walkin', 'all', ...LEAD_STATUSES] as const;
export type LeadView = (typeof LEAD_VIEWS)[number];

type LeadRow = {
  id: string;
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
  searchQuery: string | null;
  fitScore: number;
  status: LeadStatus;
  notes: string | null;
  touches: number;
  lastContactedAt: string | null;
  nextFollowUpAt: string | null;
  createdAt: string;
};

type MessageRow = {
  id: string;
  leadId: string;
  step: number;
  toEmail: string;
  subject: string;
  body: string;
  status: 'draft' | 'sent';
  model: string | null;
  createdAt: string;
  sentAt: string | null;
};

const LEAD_COLUMNS = `
  l.id, l.name, l.category, l.address, l.city, l.country_code as "countryCode", l.phone, l.website, l.email,
  l.other_emails as "otherEmails", l.rating::float as rating, l.review_count as "reviewCount", l.maps_url as "mapsUrl",
  l.search_query as "searchQuery", l.fit_score as "fitScore", l.status, l.notes, l.touches,
  l.last_contacted_at as "lastContactedAt", l.next_follow_up_at as "nextFollowUpAt", l.created_at as "createdAt"`;

const MESSAGE_COLUMNS = `
  id, lead_id as "leadId", step, to_email as "toEmail", subject, body, status, model,
  created_at as "createdAt", sent_at as "sentAt"`;

const DEFAULT_SETTINGS: OutreachSettings = {
  senderName: '',
  senderTitle: 'Founder, OrderNFlow',
  postalAddress: '',
  gmailAccount: '',
  dailyCap: 25,
  offer: '',
  extraContext: '',
};

export class OutreachService {
  constructor(private readonly db: DatabaseService) {}

  async settings(): Promise<OutreachSettings> {
    const row = await this.db.one<OutreachSettings>(`
      select sender_name as "senderName", sender_title as "senderTitle", postal_address as "postalAddress",
             gmail_account as "gmailAccount", daily_cap as "dailyCap", offer, extra_context as "extraContext"
      from outreach_settings where id = 1`);
    return row ?? { ...DEFAULT_SETTINGS };
  }

  async saveSettings(input: Record<string, unknown>): Promise<OutreachSettings> {
    const str = (key: keyof OutreachSettings, max: number) => {
      const value = input[key];
      if (value === undefined) return undefined;
      if (typeof value !== 'string') throw new BadRequestException(`${key} must be text.`);
      if (value.length > max) throw new BadRequestException(`${key} is too long (max ${max} characters).`);
      return value.trim();
    };
    const current = await this.settings();
    const gmailAccount = str('gmailAccount', 200) ?? current.gmailAccount;
    if (gmailAccount && !cleanEmail(gmailAccount)) throw new BadRequestException('Gmail account must be an email address.');
    const dailyCap = input.dailyCap === undefined ? current.dailyCap : Number(input.dailyCap);
    if (!Number.isInteger(dailyCap) || dailyCap < 1 || dailyCap > 100) {
      throw new BadRequestException('Daily cap must be a whole number between 1 and 100.');
    }
    const next: OutreachSettings = {
      senderName: str('senderName', 80) ?? current.senderName,
      senderTitle: str('senderTitle', 80) ?? current.senderTitle,
      postalAddress: str('postalAddress', 200) ?? current.postalAddress,
      gmailAccount,
      dailyCap,
      offer: str('offer', 300) ?? current.offer,
      extraContext: str('extraContext', 2000) ?? current.extraContext,
    };
    await this.db.query(
      `insert into outreach_settings (id, sender_name, sender_title, postal_address, gmail_account, daily_cap, offer, extra_context, updated_at)
       values (1, $1, $2, $3, $4, $5, $6, $7, now())
       on conflict (id) do update set sender_name = $1, sender_title = $2, postal_address = $3, gmail_account = $4,
         daily_cap = $5, offer = $6, extra_context = $7, updated_at = now()`,
      [next.senderName, next.senderTitle, next.postalAddress, next.gmailAccount, next.dailyCap, next.offer, next.extraContext],
    );
    return next;
  }

  /** Saves new candidates. Skips known places, opted-out emails, duplicate emails and existing customers. */
  async importLeads(candidates: LeadCandidate[], searchQuery: string) {
    let added = 0;
    let duplicates = 0;
    let suppressed = 0;
    for (const lead of candidates) {
      if (lead.email) {
        const blocked = await this.db.one(
          `select 1 from outreach_suppressions where email = $1
           union all select 1 from users where lower(email) = $1
           limit 1`,
          [lead.email],
        );
        if (blocked) {
          suppressed++;
          continue;
        }
        const known = await this.db.one('select 1 from outreach_leads where lower(email) = $1 limit 1', [lead.email]);
        if (known) {
          duplicates++;
          continue;
        }
      }
      const result = await this.db.query(
        `insert into outreach_leads (id, place_id, name, category, address, city, country_code, phone, website, email,
           other_emails, rating, review_count, maps_url, search_query, fit_score, notes)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14, $15, $16, $17)
         on conflict (place_id) where place_id is not null do nothing`,
        [randomUUID(), lead.placeId, lead.name, lead.category, lead.address, lead.city, lead.countryCode, lead.phone,
          lead.website, lead.email, JSON.stringify(lead.otherEmails), lead.rating, lead.reviewCount, lead.mapsUrl,
          searchQuery.slice(0, 160), lead.fitScore, lead.notes ?? null],
      );
      if (result.rowCount) added++;
      else duplicates++;
    }
    return {
      found: candidates.length,
      added,
      duplicates,
      suppressed,
      withEmail: candidates.filter((lead) => lead.email).length,
    };
  }

  async overview() {
    const settings = await this.settings();
    const stats = await this.db.one<Record<string, number>>(`
      select
        (select count(*)::int from outreach_messages where status = 'sent' and sent_at >= date_trunc('day', now())) as "sentToday",
        (select count(*)::int from outreach_messages where status = 'sent') as "sentTotal",
        (select count(*)::int from outreach_messages where status = 'sent' and sent_at >= now() - interval '7 days') as "sentWeek",
        (select count(*)::int from outreach_leads) as "leads",
        (select count(*)::int from outreach_leads where email is not null) as "withEmail",
        (select count(*)::int from outreach_leads where status = 'new' and email is not null) as "queue",
        (select count(*)::int from outreach_leads where touches > 0) as "contacted",
        (select count(*)::int from outreach_leads where status in ('replied', 'interested', 'demo', 'trial', 'won')) as "replied",
        (select count(*)::int from outreach_leads where status in ('interested', 'demo', 'trial', 'won')) as "interested",
        (select count(*)::int from outreach_leads where status in ('demo', 'trial', 'won')) as "demos",
        (select count(*)::int from outreach_leads where status in ('trial', 'won')) as "trials",
        (select count(*)::int from outreach_leads where status = 'won') as "won",
        (select count(*)::int from outreach_leads where status = 'opted_out') as "optedOut",
        (select count(*)::int from outreach_leads where status = 'contacted' and touches < ${MAX_STEPS}
           and next_follow_up_at <= now()) as "followUpsDue",
        (select count(*)::int from outreach_messages where status = 'draft') as "drafts"
    `);
    const pipeline = await this.db.many<{ status: LeadStatus; count: number }>(
      'select status, count(*)::int as count from outreach_leads group by status',
    );
    return { settings, stats, pipeline };
  }

  async listLeads(params: { view?: string | null; q?: string | null; page?: number }) {
    const view: LeadView = (LEAD_VIEWS as readonly string[]).includes(params.view ?? '') ? params.view as LeadView : 'queue';
    const q = (params.q ?? '').trim().toLowerCase().slice(0, 120);
    const page = Number.isSafeInteger(params.page) && (params.page ?? 0) > 0 ? Math.min(params.page!, 10000) : 1;
    const where: Record<string, string> = {
      queue: `l.status = 'new' and l.email is not null`,
      followups: `l.status = 'contacted' and l.touches < ${MAX_STEPS} and l.next_follow_up_at <= now()`,
      drafts: `exists (select 1 from outreach_messages m where m.lead_id = l.id and m.status = 'draft')`,
      walkin: `l.email is null and l.status = 'new'`,
      all: 'true',
    };
    const filter = where[view] ?? `l.status = '${view}'`;
    const order = view === 'queue' || view === 'walkin'
      ? 'l.fit_score desc, l.created_at desc'
      : view === 'followups' ? 'l.next_follow_up_at asc' : 'l.updated_at desc';
    const rows = await this.db.many<LeadRow>(
      `select ${LEAD_COLUMNS} from outreach_leads l
       where ${filter}
         and ($1 = '' or strpos(lower(concat_ws(' ', l.name, l.city, l.category, l.email, l.search_query)), $1) > 0)
       order by ${order}, l.id
       limit $2 offset $3`,
      [q, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE],
    );
    const leads = rows.slice(0, PAGE_SIZE);
    const messages = leads.length
      ? await this.db.many<MessageRow>(
          `select ${MESSAGE_COLUMNS} from outreach_messages where lead_id = any($1::uuid[]) order by created_at`,
          [leads.map((lead) => lead.id)],
        )
      : [];
    return {
      view,
      page,
      hasNext: rows.length > PAGE_SIZE,
      leads: leads.map((lead) => ({ ...lead, messages: messages.filter((m) => m.leadId === lead.id) })),
    };
  }

  private async lead(id: string): Promise<LeadRow> {
    const lead = await this.db.one<LeadRow>(`select ${LEAD_COLUMNS} from outreach_leads l where l.id = $1`, [id]);
    if (!lead) throw new NotFoundException('Lead not found.');
    return lead;
  }

  async updateLead(id: string, input: { status?: unknown; notes?: unknown; email?: unknown }) {
    const lead = await this.lead(id);
    const status = input.status === undefined ? lead.status : input.status;
    if (typeof status !== 'string' || !(LEAD_STATUSES as readonly string[]).includes(status)) {
      throw new BadRequestException('Unknown lead status.');
    }
    let notes = lead.notes;
    if (input.notes !== undefined) {
      if (input.notes !== null && typeof input.notes !== 'string') throw new BadRequestException('Notes must be text.');
      notes = input.notes?.trim().slice(0, 2000) || null;
    }
    let email = lead.email;
    if (input.email !== undefined) {
      if (input.email === null || input.email === '') email = null;
      else {
        email = cleanEmail(input.email);
        if (!email) throw new BadRequestException('That is not a valid email address.');
        if (await this.db.one('select 1 from outreach_suppressions where email = $1', [email])) {
          throw new BadRequestException('This address opted out. It cannot be emailed again.');
        }
      }
    }
    const stopped = SEQUENCE_STOPPED.has(status as LeadStatus);
    await this.db.transaction(async (tx) => {
      await tx.query(
        `update outreach_leads set status = $2, notes = $3, email = $4, updated_at = now(),
           next_follow_up_at = case when $5::boolean then null else next_follow_up_at end
         where id = $1`,
        [id, status, notes, email, stopped],
      );
      if (stopped || email !== lead.email) {
        await tx.query(`delete from outreach_messages where lead_id = $1 and status = 'draft'`, [id]);
      }
      if (status === 'opted_out') {
        for (const address of [email, lead.email, ...lead.otherEmails].filter((a): a is string => Boolean(a))) {
          await tx.query(
            `insert into outreach_suppressions (email) values ($1) on conflict (email) do nothing`,
            [address.toLowerCase()],
          );
        }
      }
    });
    return this.lead(id);
  }

  async deleteLead(id: string) {
    await this.lead(id);
    await this.db.query('delete from outreach_leads where id = $1', [id]);
    return { ok: true, id };
  }

  /** Works out what the next email for this lead would be, and refuses when none should be sent. */
  async draftContext(id: string): Promise<{ lead: DraftLead & { id: string }; email: string; step: number; previous: PreviousMessage[]; settings: OutreachSettings }> {
    const lead = await this.lead(id);
    const email = lead.email;
    if (!email) throw new BadRequestException('This lead has no email address. Add one, or visit or call instead.');
    if (SEQUENCE_STOPPED.has(lead.status)) throw new BadRequestException(`This lead is marked ${lead.status.replace('_', ' ')}; the sequence has stopped.`);
    if (await this.db.one('select 1 from outreach_suppressions where email = $1', [email])) {
      throw new BadRequestException('This address opted out. It cannot be emailed again.');
    }
    const step = lead.touches + 1;
    if (step > MAX_STEPS) throw new BadRequestException(`All ${MAX_STEPS} emails have been sent. Stop here, or try a call or visit.`);
    const previous = await this.db.many<PreviousMessage>(
      `select step, subject, body from outreach_messages where lead_id = $1 and status = 'sent' order by step`,
      [id],
    );
    return { lead, email, step, previous, settings: await this.settings() };
  }

  async saveDraft(leadId: string, step: number, toEmail: string, draft: Draft) {
    const id = randomUUID();
    await this.db.transaction(async (tx) => {
      await tx.query(`delete from outreach_messages where lead_id = $1 and status = 'draft'`, [leadId]);
      await tx.query(
        `insert into outreach_messages (id, lead_id, step, to_email, subject, body, model) values ($1, $2, $3, $4, $5, $6, $7)`,
        [id, leadId, step, toEmail, draft.subject, draft.body, draft.model],
      );
      await tx.query('update outreach_leads set updated_at = now() where id = $1', [leadId]);
    });
    return this.message(id);
  }

  private async message(id: string): Promise<MessageRow> {
    const message = await this.db.one<MessageRow>(`select ${MESSAGE_COLUMNS} from outreach_messages where id = $1`, [id]);
    if (!message) throw new NotFoundException('Message not found.');
    return message;
  }

  async editDraft(id: string, input: { subject?: unknown; body?: unknown }) {
    const message = await this.message(id);
    if (message.status !== 'draft') throw new BadRequestException('A sent email cannot be edited.');
    const subject = typeof input.subject === 'string' ? input.subject.replace(/[\r\n]+/g, ' ').trim() : message.subject;
    const body = typeof input.body === 'string' ? input.body.replace(/\r\n/g, '\n').trim() : message.body;
    if (!subject || subject.length > 120) throw new BadRequestException('Subject must be 1–120 characters.');
    if (!body || body.length > 3000) throw new BadRequestException('Body must be 1–3000 characters.');
    await this.db.query('update outreach_messages set subject = $2, body = $3 where id = $1', [id, subject, body]);
    return this.message(id);
  }

  async discardDraft(id: string) {
    const message = await this.message(id);
    if (message.status !== 'draft') throw new BadRequestException('A sent email cannot be discarded.');
    await this.db.query('delete from outreach_messages where id = $1', [id]);
    return { ok: true, id };
  }

  /** Every check a send must pass: sender identity, sequence state, opt-outs and the daily cap. */
  private async prepareSend(id: string) {
    const message = await this.message(id);
    if (message.status !== 'draft') throw new BadRequestException('This email is already marked as sent.');
    const settings = await this.settings();
    if (!settings.senderName || !settings.postalAddress) {
      throw new BadRequestException('Add your name and postal address in Outreach settings first. Cold email must identify the sender.');
    }
    const lead = await this.lead(message.leadId);
    if (SEQUENCE_STOPPED.has(lead.status)) throw new BadRequestException(`This lead is marked ${lead.status.replace('_', ' ')}.`);
    if (await this.db.one('select 1 from outreach_suppressions where email = $1', [message.toEmail.toLowerCase()])) {
      throw new BadRequestException('This address opted out. Do not send.');
    }
    const today = await this.db.one<{ count: number }>(
      `select count(*)::int as count from outreach_messages where status = 'sent' and sent_at >= date_trunc('day', now())`,
    );
    const sentToday = today?.count ?? 0;
    if (sentToday >= settings.dailyCap) {
      throw new BadRequestException(`Daily cap of ${settings.dailyCap} reached. Stop for today to protect your inbox reputation.`);
    }
    return { message, settings, lead, sentToday, body: withFooter(message.body, settings) };
  }

  private async recordSent(message: MessageRow, leadId: string, body: string) {
    const waitDays = FOLLOW_UP_DAYS[message.step];
    await this.db.transaction(async (tx) => {
      await tx.query(`update outreach_messages set status = 'sent', sent_at = now(), body = $2 where id = $1`, [message.id, body]);
      await tx.query(
        `update outreach_leads set status = 'contacted', touches = greatest(touches, $2), last_contacted_at = now(),
           next_follow_up_at = case when $3::int is null then null else now() + ($3::int || ' days')::interval end,
           updated_at = now()
         where id = $1`,
        [leadId, message.step, waitDays ?? null],
      );
    });
  }

  /**
   * Records that the founder pressed Send in Gmail. Enforces the daily cap,
   * the opt-out list and the sender identity the law requires.
   */
  async markSent(id: string) {
    const { message, settings, lead, sentToday, body } = await this.prepareSend(id);
    await this.recordSent(message, lead.id, body);
    return { ok: true, id, sentToday: sentToday + 1, dailyCap: settings.dailyCap };
  }

  /**
   * Sends the draft from the admin portal (Resend), after the same checks as markSent.
   * A short-lived claim on sent_at stops a double click from sending twice; the
   * provider's idempotency key covers retries.
   */
  async sendNow(id: string, send: (input: { messageId: string; to: string; subject: string; text: string; senderName: string; replyTo: string | null }) => Promise<{ id: string | null }>) {
    const { message, settings, lead, sentToday, body } = await this.prepareSend(id);
    const claim = await this.db.query(
      `update outreach_messages set sent_at = now()
       where id = $1 and status = 'draft' and (sent_at is null or sent_at < now() - interval '2 minutes')`,
      [id],
    );
    if (!claim.rowCount) throw new BadRequestException('This email is already being sent.');
    try {
      await send({
        messageId: id,
        to: message.toEmail,
        subject: message.subject,
        text: body,
        senderName: settings.senderName,
        replyTo: cleanEmail(process.env.OUTREACH_REPLY_TO ?? '') ?? (settings.gmailAccount || null),
      });
    } catch (failure) {
      await this.db.query(`update outreach_messages set sent_at = null where id = $1 and status = 'draft'`, [id]);
      throw failure;
    }
    await this.recordSent(message, lead.id, body);
    return { ok: true, id, sentToday: sentToday + 1, dailyCap: settings.dailyCap };
  }

  /** One-click unsubscribe: blocks the address forever and stops every lead that uses it. */
  async unsubscribe(email: string) {
    const address = email.toLowerCase();
    await this.db.transaction(async (tx) => {
      await tx.query(
        `insert into outreach_suppressions (email, reason) values ($1, 'unsubscribed') on conflict (email) do nothing`,
        [address],
      );
      await tx.query(
        `delete from outreach_messages where status = 'draft'
           and lead_id in (select id from outreach_leads where lower(email) = $1)`,
        [address],
      );
      await tx.query(
        `update outreach_leads set status = 'opted_out', next_follow_up_at = null, updated_at = now() where lower(email) = $1`,
        [address],
      );
    });
    return { ok: true };
  }
}
