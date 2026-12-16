import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { DatabaseService } from '../src/server/database/database.service';
import { normalizeBusiness, searchBusinesses, type LeadCandidate } from '../src/server/outreach/lead-source';
import { OutreachService } from '../src/server/outreach/outreach.service';
import { buildPrompt, parseDraft, writeDraft } from '../src/server/outreach/writer';
import { emailFooter, fitScore, gmailComposeUrl, OPT_OUT_LINE, pickEmail, withFooter } from '../src/lib/outreach';

delete process.env.DATABASE_URL;
process.env.PGLITE_PATH = mkdtempSync(join(tmpdir(), 'orderflow-outreach-'));

const db = new DatabaseService();
const outreach = new OutreachService(db);

before(async () => { await db.init(); });
after(async () => { await db.close(); });

function candidate(overrides: Partial<LeadCandidate> = {}): LeadCandidate {
  return {
    placeId: `place-${Math.random()}`, name: 'Corner Bistro', category: 'Restaurant', address: '1 High St', city: 'London',
    countryCode: 'GB', phone: '+44 20 0000 0000', website: 'https://cornerbistro.example', email: null, otherEmails: [],
    rating: 4.5, reviewCount: 320, mapsUrl: null, fitScore: 80, ...overrides,
  };
}

const draft = { subject: 'lost tickets', body: 'Hi Corner Bistro team,\n\nShort note.', model: 'test-model' };

describe('lead helpers', () => {
  test('prefers a venue inbox and drops junk addresses', () => {
    const picked = pickEmail(['jobs@venue.com', 'INFO@venue.com', 'noreply@venue.com', 'logo@2x.png', 'not-an-email']);
    assert.equal(picked.email, 'info@venue.com');
    assert.deepEqual(picked.others, ['jobs@venue.com']);
  });

  test('fit score favours reachable, established independents', () => {
    const good = fitScore({ email: 'a@b.com', website: 'https://b.com', rating: 4.6, reviewCount: 300, category: 'Cafe' });
    const chain = fitScore({ email: null, website: 'https://b.com', rating: 4.1, reviewCount: 12000, category: 'Fast food restaurant' });
    assert.ok(good > chain);
    assert.ok(good <= 100);
  });

  test('only normalizes a cited business and does not invent contact details', () => {
    const lead = normalizeBusiness({
      name: ' Masala House ', source_url: 'https://masala.example/', category: 'Indian restaurant', city: 'Mumbai',
      email: 'made-up@masala.example', rating: 5,
    }, 'in', new Set(['https://masala.example/']));
    assert.ok(lead);
    assert.equal(lead.name, 'Masala House');
    assert.equal(lead.placeId, 'https://masala.example/#masala house');
    assert.equal(lead.website, null);
    assert.equal(lead.email, null);
    assert.equal(lead.countryCode, 'IN');
    assert.equal(lead.rating, null);
    assert.equal(normalizeBusiness({ name: 'Fake', source_url: 'https://fake.example/' }, null, new Set(['https://masala.example/'])), null);
  });

  test('search uses Rapid Router web citations and ignores uncited results', async () => {
    process.env.RAPIDROUTER_API_KEY = 'test-key';
    let seen: { url: string; headers: Record<string, string>; body: { model: string; plugins: { id: string; max_results: number }[] } } | null = null;
    const fake = (async (url: string, init: RequestInit) => {
      seen = { url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) };
      return new Response(JSON.stringify({
        web_search: { results_count: 1 },
        choices: [{ message: {
          content: JSON.stringify({ businesses: [
            { name: 'Cafe One', source_url: 'https://cafe.example/' },
            { name: 'Invented Cafe', source_url: 'https://invented.example/' },
          ] }),
          annotations: [{ type: 'url_citation', url: 'https://cafe.example/' }],
        } }],
      }), { status: 200 });
    }) as unknown as typeof fetch;
    const leads = await searchBusinesses({ query: 'cafes in Leeds', region: 'GB', limit: 500 }, fake);
    assert.equal(leads.length, 1);
    const request = seen as unknown as { url: string; headers: Record<string, string>; body: { model: string; plugins: { id: string; max_results: number }[] } };
    assert.equal(request.url, 'https://rapidrouter.ai/api/v1/chat/completions');
    assert.equal(request.headers.Authorization, 'Bearer test-key');
    assert.deepEqual(request.body.plugins, [{ id: 'web', max_results: 10 }]);
    delete process.env.RAPIDROUTER_API_KEY;
  });
});

describe('email writer', () => {
  const settings = { senderName: 'Dev', senderTitle: 'Founder, OrderNFlow', postalAddress: '1 Road, London', gmailAccount: '', dailyCap: 25, offer: '', extraContext: '' };
  const lead = { name: 'Corner Bistro', category: 'Restaurant', city: 'London', countryCode: 'GB', rating: 4.5, reviewCount: 320, website: null, notes: null };

  test('prompt carries only real venue facts, the offer and the step brief', () => {
    const { system, user } = buildPrompt({ lead, step: 1, settings, previous: [], trialDays: 14 });
    assert.match(system, /14-day free trial/);
    assert.match(system, /Never invent/);
    assert.match(user, /Venue: Corner Bistro/);
    assert.match(user, /Google reviews: 320/);
    assert.match(user, /first email/i);
    const followUp = buildPrompt({ lead, step: 2, settings, previous: [{ step: 1, subject: 'lost tickets', body: `Hi\n\n${emailFooter(settings)}` }], trialDays: 14 });
    assert.match(followUp.user, /do not repeat them/);
    assert.match(followUp.user, /follow-up 1/i);
    assert.doesNotMatch(followUp.user, /Reply "no"/);
    const longHistory = buildPrompt({ lead, step: 3, settings, previous: [{ step: 1, subject: 'lost tickets', body: 'x'.repeat(3000) }], trialDays: 14 });
    assert.ok(longHistory.user.length < 1200, 'edited email history is bounded');
  });

  test('parses fenced JSON and strips fake reply prefixes', () => {
    const parsed = parseDraft('```json\n{"subject": "Re: kitchen tickets", "body": "Hi team,\\n\\n\\n\\nQuestion?"}\n```');
    assert.equal(parsed.subject, 'kitchen tickets');
    assert.equal(parsed.body, 'Hi team,\n\nQuestion?');
    assert.throws(() => parseDraft('no json here'));
    assert.throws(() => parseDraft('{"subject": "x"}'));
  });

  test('calls an OpenAI-compatible endpoint with the configured model', async () => {
    process.env.RAPIDROUTER_API_KEY = 'k';
    process.env.RAPIDROUTER_MODEL = 'openai/gpt-4o-mini';
    let sent: { url: string; headers: Record<string, string>; body: { model: string; max_tokens: number; messages: unknown[] } } | null = null;
    const fake = (async (url: string, init: RequestInit) => {
      sent = { url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) };
      return new Response(JSON.stringify({ model: 'openai/gpt-4o-mini', choices: [{ message: { content: '{"subject":"quick one","body":"Hi team, question?"}' } }] }));
    }) as unknown as typeof fetch;
    const result = await writeDraft({ lead, step: 1, settings, previous: [], trialDays: 14 }, fake);
    assert.equal(result.subject, 'quick one');
    const request = sent as unknown as { url: string; headers: Record<string, string>; body: { model: string; max_tokens: number } };
    assert.equal(request.url, 'https://rapidrouter.ai/api/v1/chat/completions');
    assert.equal(request.headers.Authorization, 'Bearer k');
    assert.equal(request.body.model, 'openai/gpt-4o-mini');
    assert.equal(request.body.max_tokens, 220);
    delete process.env.RAPIDROUTER_API_KEY;
    delete process.env.RAPIDROUTER_MODEL;
  });

  test('footer identifies the sender and offers an opt-out', () => {
    const footer = emailFooter(settings);
    assert.match(footer, /Dev\nFounder, OrderNFlow\n1 Road, London/);
    assert.ok(footer.endsWith(OPT_OUT_LINE));
    const once = withFooter('Hello', settings);
    assert.equal(withFooter(once, settings), once, 'footer is never added twice');
  });

  test('Gmail compose link prefills and selects the account', () => {
    const url = new URL(gmailComposeUrl({ to: 'a@b.com', subject: 'hi there', body: 'line 1\nline 2', account: 'me@x.com' }));
    assert.equal(url.searchParams.get('to'), 'a@b.com');
    assert.equal(url.searchParams.get('body'), 'line 1\nline 2');
    assert.equal(url.searchParams.get('authuser'), 'me@x.com');
  });
});

describe('outreach pipeline', () => {
  test('import dedupes by place and email', async () => {
    const first = await outreach.importLeads([candidate({ placeId: 'p1', email: 'info@one.example' })], 'q');
    assert.equal(first.added, 1);
    const again = await outreach.importLeads([
      candidate({ placeId: 'p1', email: 'info@one.example' }),
      candidate({ placeId: 'p2', email: 'info@one.example' }),
    ], 'q');
    assert.equal(again.added, 0);
    assert.equal(again.duplicates, 2);
  });

  test('sending requires sender identity, then schedules follow-ups and respects the daily cap', async () => {
    await outreach.importLeads([
      candidate({ placeId: 'cap-1', email: 'info@cap1.example' }),
      candidate({ placeId: 'cap-2', email: 'info@cap2.example' }),
    ], 'cap');
    const { leads } = await outreach.listLeads({ view: 'queue', q: 'cap', page: 1 });
    assert.equal(leads.length, 2);
    const [a, b] = leads;

    const ctx = await outreach.draftContext(a.id);
    assert.equal(ctx.step, 1);
    const message = await outreach.saveDraft(a.id, ctx.step, ctx.email, draft);
    await assert.rejects(outreach.markSent(message.id), /postal address/);

    await outreach.saveSettings({ senderName: 'Dev', postalAddress: '1 Road, London', dailyCap: 1 });
    after(() => outreach.saveSettings({ dailyCap: 25 }));
    const result = await outreach.markSent(message.id);
    assert.equal(result.sentToday >= 1, true);

    const { leads: [sentLead] } = await outreach.listLeads({ view: "all", q: a.email!, page: 1 });
    assert.equal(sentLead.status, "contacted");
    assert.equal(sentLead.touches, 1);
    assert.ok(sentLead.nextFollowUpAt, 'follow-up scheduled');
    assert.match(sentLead.messages[0].body, /Reply "no"/, 'sent body is stored with the footer');
    assert.equal((await outreach.draftContext(a.id)).step, 2);

    const bCtx = await outreach.draftContext(b.id);
    const bMessage = await outreach.saveDraft(b.id, bCtx.step, bCtx.email, draft);
    await assert.rejects(outreach.markSent(bMessage.id), /Daily cap/);
    await outreach.saveSettings({ dailyCap: 25 });
  });

  test('opting out stops the sequence and blocks the address forever', async () => {
    await outreach.importLeads([candidate({ placeId: 'opt-1', email: 'owner@optout.example', otherEmails: ['info@optout.example'] })], 'opt');
    const { leads: [lead] } = await outreach.listLeads({ view: 'all', q: 'optout', page: 1 });
    const ctx = await outreach.draftContext(lead.id);
    await outreach.saveDraft(lead.id, ctx.step, ctx.email, draft);

    await outreach.updateLead(lead.id, { status: 'opted_out' });
    const { leads: [stopped] } = await outreach.listLeads({ view: 'all', q: 'optout', page: 1 });
    assert.equal(stopped.messages.length, 0, 'pending draft removed');
    await assert.rejects(outreach.draftContext(lead.id), /opted out/);

    await outreach.deleteLead(lead.id);
    const reimport = await outreach.importLeads([
      candidate({ placeId: 'opt-2', email: 'owner@optout.example' }),
      candidate({ placeId: 'opt-3', email: 'info@optout.example' }),
    ], 'opt');
    assert.equal(reimport.added, 0);
    assert.equal(reimport.suppressed, 2);
  });

  test('a reply stops follow-ups', async () => {
    await outreach.importLeads([candidate({ placeId: 'reply-1', email: 'info@reply.example' })], 'reply');
    const { leads: [lead] } = await outreach.listLeads({ view: 'all', q: 'reply.example', page: 1 });
    const ctx = await outreach.draftContext(lead.id);
    const message = await outreach.saveDraft(lead.id, ctx.step, ctx.email, draft);
    await outreach.markSent(message.id);
    const replied = await outreach.updateLead(lead.id, { status: 'replied' });
    assert.equal(replied.nextFollowUpAt, null);
    await assert.rejects(outreach.draftContext(lead.id), /sequence has stopped/);
  });

  test('settings validate input', async () => {
    await assert.rejects(outreach.saveSettings({ dailyCap: 500 }), /between 1 and 100/);
    await assert.rejects(outreach.saveSettings({ gmailAccount: 'nope' }), /email address/);
  });
});

describe('outreach API access', () => {
  test('every outreach route needs a platform admin session', async () => {
    const { NextRequest } = await import('next/server');
    const { dispatch } = await import('../src/server/dispatch');
    process.env.PLATFORM_ADMIN_EMAIL = 'admin@test.example';
    process.env.PLATFORM_ADMIN_PASSWORD = 'a-long-test-password';
    process.env.PLATFORM_ADMIN_SESSION_SECRET = 'x'.repeat(40);
    for (const [method, path] of [['GET', 'overview'], ['POST', 'search'], ['PUT', 'settings']] as const) {
      const request = new NextRequest(`http://localhost/api/admin/outreach/${path}`, { method, body: method === 'GET' ? undefined : '{}' });
      const response = await dispatch(request, ['admin', 'outreach', path]);
      assert.equal(response.status, 401, `${method} ${path}`);
    }
    const crossSite = new NextRequest('http://localhost/api/admin/outreach/settings', { method: 'PUT', body: '{}', headers: { 'sec-fetch-site': 'cross-site' } });
    assert.equal((await dispatch(crossSite, ['admin', 'outreach', 'settings'])).status, 403);
  });
});
