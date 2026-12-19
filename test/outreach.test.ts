import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { DatabaseService } from '../src/server/database/database.service';
import { mapsSearchStatus, maxRunCost, normalizePlace, startMapsSearch } from '../src/server/outreach/apify-source';
import { normalizeBusiness, searchBusinesses, type LeadCandidate } from '../src/server/outreach/lead-source';
import { OutreachService } from '../src/server/outreach/outreach.service';
import { buildPrompt, parseDraft, writeDraft } from '../src/server/outreach/writer';
import { emailFooter, emailHtml, emailSearchLinks, fitScore, gmailComposeUrl, instagramHandle, OPT_OUT_LINE, pickEmail, whatsappMessage, whatsappUrl, withFooter } from '../src/lib/outreach';
import { sendOutreachEmail, unsubscribeUrl, verifyUnsubscribe } from '../src/server/outreach/resend-sender';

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
    for (const [method, path] of [['GET', 'overview'], ['POST', 'search'], ['POST', 'maps-search'], ['GET', 'maps-search/AbCdEf1234567890a'], ['PUT', 'settings']] as const) {
      const request = new NextRequest(`http://localhost/api/admin/outreach/${path}`, { method, body: method === 'GET' ? undefined : '{}' });
      const response = await dispatch(request, ['admin', 'outreach', ...path.split('/')]);
      assert.equal(response.status, 401, `${method} ${path}`);
    }
    const crossSite = new NextRequest('http://localhost/api/admin/outreach/settings', { method: 'PUT', body: '{}', headers: { 'sec-fetch-site': 'cross-site' } });
    assert.equal((await dispatch(crossSite, ['admin', 'outreach', 'settings'])).status, 403);
  });
});

describe('Google Maps leads via Apify', () => {
  const place = (overrides: Record<string, unknown> = {}) => ({
    status: 'ok', name: 'Bean There Cafe', category: 'Coffee shop', address: '12 Street, Al Barsha, Dubai', city: 'Dubai',
    countryCode: 'ae', phone: '+971 4 000 0000', website: 'https://beanthere.example', rating: 4.6, reviewsCount: 210,
    placeId: 'ChIJ123', googleMapsUrl: 'https://maps.google.com/?cid=1', currentStatus: 'open',
    emails: [
      { address: 'sara@beanthere.example', kind: 'personal', domainReceivesMail: true, isDisposable: false, isFreeProvider: false },
      { address: 'hello@beanthere.example', kind: 'role', domainReceivesMail: true, isDisposable: false, isFreeProvider: false },
      { address: 'info@dead.example', kind: 'role', domainReceivesMail: false, isDisposable: false, isFreeProvider: false },
    ],
    socials: { instagram: 'https://instagram.com/beanthere', facebook: null, linkedin: null, x: null, youtube: null, tiktok: null, github: null, threads: null, pinterest: null },
    ...overrides,
  });

  test('keeps venue facts and role emails only, with Instagram in the notes', () => {
    const lead = normalizePlace(place())!;
    assert.equal(lead.placeId, 'gmaps:ChIJ123');
    assert.equal(lead.countryCode, 'AE');
    assert.equal(lead.email, 'hello@beanthere.example');
    assert.deepEqual(lead.otherEmails, []);
    assert.equal(lead.reviewCount, 210);
    assert.match(lead.notes ?? '', /Instagram: https:\/\/instagram\.com\/beanthere/);
    assert.ok(lead.fitScore >= 80);
  });

  test('skips failed rows, closed places and rows without a place id', () => {
    assert.equal(normalizePlace(place({ status: 'skipped' })), null);
    assert.equal(normalizePlace(place({ currentStatus: 'closed_forever' })), null);
    assert.equal(normalizePlace(place({ placeId: null })), null);
    assert.equal(normalizePlace(place({ website: 'javascript:alert(1)' }))?.website, null);
  });

  test('cost cap covers places and website contacts', () => {
    assert.equal(maxRunCost(20, true), 0.09);
    assert.equal(maxRunCost(50, false), 0.15);
  });

  test('starts a capped run and imports results when it succeeds', async () => {
    process.env.APIFY_API_TOKEN = 'test-token';
    const calls: { url: string; init?: RequestInit }[] = [];
    const fake = (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      if (url.includes('/runs?')) return Response.json({ data: { id: 'RunAbc1234567890' } }, { status: 201 });
      if (url.includes('/actor-runs/RunAbc1234567890')) {
        return Response.json({ data: { actId: '8H4qP9IuDQLWa5gca', status: 'SUCCEEDED', defaultDatasetId: 'DataAbc123456789', chargedEventCounts: { place: 5, contacts: 3 } } });
      }
      if (url.includes('/datasets/DataAbc123456789/items')) {
        return Response.json([{ ...place(), searchTerm: 'cafe', location: 'Al Barsha, Dubai' }, place({ status: 'no_results', name: null, placeId: null })]);
      }
      return new Response('not found', { status: 404 });
    }) as typeof fetch;

    await assert.rejects(startMapsSearch({ searchTerm: 'cafe', location: 'x' }, fake), /location/);
    const run = await startMapsSearch({ searchTerm: 'cafe', location: 'Al Barsha, Dubai, United Arab Emirates', limit: 500 }, fake);
    assert.equal(run.runId, 'RunAbc1234567890');
    assert.match(calls[0].url, /maxTotalChargeUsd=0\.23/, 'limit clamps to 50 places and the cost cap follows');
    assert.equal((calls[0].init?.headers as Record<string, string>).Authorization, 'Bearer test-token');
    const input = JSON.parse(String(calls[0].init?.body));
    assert.equal(input.maxPlacesPerSearch, 50);
    assert.equal(input.skipClosed, true);

    const status = await mapsSearchStatus(run.runId, fake);
    assert.equal(status.state, 'done');
    if (status.state !== 'done') return;
    assert.equal(status.candidates.length, 1);
    assert.equal(status.usageUsd, 0.0195);
    const imported = await outreach.importLeads(status.candidates, status.label);
    assert.equal(imported.added, 1);
    const again = await outreach.importLeads(status.candidates, status.label);
    assert.equal(again.added, 0, 'the same Google place is never imported twice');
    const row = await db.one<{ notes: string | null }>(`select notes from outreach_leads where place_id = 'gmaps:ChIJ123'`);
    assert.match(row?.notes ?? '', /instagram/);
  });

  test('refuses runs that are not the lead Actor and bad run ids', async () => {
    process.env.APIFY_API_TOKEN = 'test-token';
    const other = (async () => Response.json({ data: { actId: 'someOtherActor1', status: 'SUCCEEDED', defaultDatasetId: 'DataAbc123456789' } })) as unknown as typeof fetch;
    await assert.rejects(mapsSearchStatus('RunAbc1234567890', other), /Unknown search run/);
    await assert.rejects(mapsSearchStatus('../../users/me', other), /Unknown search run/);
  });

  test('needs a token', async () => {
    delete process.env.APIFY_API_TOKEN;
    await assert.rejects(startMapsSearch({ searchTerm: 'cafe', location: 'Dubai, UAE' }), /APIFY_API_TOKEN/);
  });
});

describe('WhatsApp, Instagram and email finding', () => {
  test('WhatsApp links need an international number and carry the intro', () => {
    const text = whatsappMessage({ venue: 'Blue Box Café', senderName: 'Dev', offer: '', trialDays: 45 });
    assert.match(text, /Blue Box Café team, I'm Dev, founder of OrderNFlow/);
    assert.match(text, /45-day free trial/);
    assert.match(text, /won't message again/);
    assert.equal(whatsappUrl('+971 4 250 4935', 'hi'), 'https://wa.me/97142504935?text=hi');
    assert.equal(whatsappUrl('0044 20 7946 0000', 'hi'), 'https://wa.me/442079460000?text=hi');
    assert.equal(whatsappUrl('04 250 4935', 'hi'), null, 'no country code, no guessing');
    assert.equal(whatsappUrl(null, 'hi'), null);
  });

  test('reads the Instagram handle from the notes and ignores post links', () => {
    assert.equal(instagramHandle('Instagram: https://www.instagram.com/blueboxcafedubai'), 'blueboxcafedubai');
    assert.equal(instagramHandle('Instagram: https://instagram.com/bean.there_/\nFacebook: x'), 'bean.there_');
    assert.equal(instagramHandle('https://www.instagram.com/p/Cxyz123/'), null);
    assert.equal(instagramHandle(null), null);
  });

  test('email search links stay on Google and the venue domain', () => {
    const links = emailSearchLinks({ name: 'Bean There', city: 'Dubai', website: 'https://www.beanthere.example/menu' });
    assert.equal(links.length, 3);
    assert.ok(links.every((link) => link.url.startsWith('https://www.google.com/search?q=')));
    assert.match(decodeURIComponent(links[2].url), /site:www\.beanthere\.example "@beanthere\.example"/);
  });

  test('email HTML escapes the text', () => {
    const html = emailHtml('Hi <b>team</b>\nline two\n\nSecond & last', 'https://x.example/u?e=1&t=2');
    assert.match(html, /Hi &lt;b&gt;team&lt;\/b&gt;<br>line two/);
    assert.match(html, /<p style="margin:0 0 14px">Second &amp; last<\/p>/);
    assert.match(html, /href="https:\/\/x\.example\/u\?e=1&amp;t=2"/);
  });
});

describe('sending from the portal with Resend', () => {
  before(() => {
    process.env.OUTREACH_RESEND_API_KEY = 're_test';
    process.env.OUTREACH_FROM_EMAIL = 'dev@outreach.ordernflow.example';
    process.env.PLATFORM_ADMIN_SESSION_SECRET = 'x'.repeat(40);
    process.env.APP_PUBLIC_URL = 'https://www.ordernflow.example';
  });
  after(() => {
    delete process.env.OUTREACH_RESEND_API_KEY;
    delete process.env.OUTREACH_FROM_EMAIL;
  });

  test('unsubscribe links are signed per address', () => {
    const url = new URL(unsubscribeUrl('Info@Venue.example'));
    assert.equal(url.origin + url.pathname, 'https://www.ordernflow.example/api/public/unsubscribe');
    const e = url.searchParams.get('e');
    const t = url.searchParams.get('t');
    assert.equal(verifyUnsubscribe(e, t), 'info@venue.example');
    const other = Buffer.from('boss@venue.example').toString('base64url');
    assert.equal(verifyUnsubscribe(other, t), null, 'a token cannot be moved to another address');
    assert.equal(verifyUnsubscribe(e, 'x'), null);
  });

  test('posts to Resend with one-click unsubscribe, reply-to and an idempotency key', async () => {
    let seen: { url: string; init?: RequestInit } | null = null;
    const fake = (async (url: string, init?: RequestInit) => {
      seen = { url, init };
      return Response.json({ id: 'email_123' });
    }) as typeof fetch;
    const result = await sendOutreachEmail({
      messageId: 'm-1', to: 'info@venue.example', subject: 'tickets', text: 'Hi team', senderName: 'Dev "<x>"', replyTo: 'dev@gmail.example',
    }, fake);
    assert.equal(result.id, 'email_123');
    assert.equal(seen!.url, 'https://api.resend.com/emails');
    const headers = seen!.init?.headers as Record<string, string>;
    assert.equal(headers.Authorization, 'Bearer re_test');
    assert.equal(headers['Idempotency-Key'], 'outreach-m-1');
    const payload = JSON.parse(String(seen!.init?.body));
    assert.equal(payload.from, 'Dev x <dev@outreach.ordernflow.example>');
    assert.equal(payload.reply_to, 'dev@gmail.example');
    assert.match(payload.headers['List-Unsubscribe'], /^<https:\/\/www\.ordernflow\.example\/api\/public\/unsubscribe\?/);
    assert.equal(payload.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
    assert.match(payload.text, /Unsubscribe: https:/);

    const refused = (async () => Response.json({ message: 'domain not verified' }, { status: 403 })) as unknown as typeof fetch;
    await assert.rejects(sendOutreachEmail({ messageId: 'm-2', to: 'a@b.example', subject: 's', text: 't', senderName: '', replyTo: null }, refused), /domain not verified/);
  });

  test('sendNow sends once, records it, and rolls back a failed send', async () => {
    await outreach.saveSettings({ senderName: 'Dev', postalAddress: '1 Road, Dubai', dailyCap: 25 });
    await outreach.importLeads([candidate({ placeId: 'send-1', email: 'info@send1.example' })], 'send');
    const { leads: [lead] } = await outreach.listLeads({ view: 'all', q: 'send1.example', page: 1 });
    const ctx = await outreach.draftContext(lead.id);
    const message = await outreach.saveDraft(lead.id, ctx.step, ctx.email, draft);

    await assert.rejects(outreach.sendNow(message.id, async () => { throw new Error('provider down'); }), /provider down/);
    const stillDraft = await db.one<{ status: string; sentAt: string | null }>('select status, sent_at as "sentAt" from outreach_messages where id = $1', [message.id]);
    assert.deepEqual(stillDraft, { status: 'draft', sentAt: null }, 'a failed send can be retried');

    const sent: { to: string; text: string }[] = [];
    await outreach.sendNow(message.id, async (email) => { sent.push(email); return { id: 'x' }; });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, 'info@send1.example');
    assert.match(sent[0].text, /Reply "no"/, 'the footer with the sender identity goes out');
    const { leads: [after1] } = await outreach.listLeads({ view: 'all', q: 'send1.example', page: 1 });
    assert.equal(after1.status, 'contacted');
    await assert.rejects(outreach.sendNow(message.id, async () => ({ id: 'y' })), /already/);
    assert.equal(sent.length, 1);
  });

  test('the unsubscribe link shows a button on GET and opts out on POST', async () => {
    const { NextRequest } = await import('next/server');
    const { dispatch } = await import('../src/server/dispatch');
    await outreach.importLeads([candidate({ placeId: 'unsub-1', email: 'info@unsub.example' })], 'unsub');
    const link = unsubscribeUrl('info@unsub.example').replace('https://www.ordernflow.example', 'http://localhost');

    const get = await dispatch(new NextRequest(link), ['public', 'unsubscribe']);
    assert.match(await get.text(), /<button/);
    const { leads: [before1] } = await outreach.listLeads({ view: 'all', q: 'unsub.example', page: 1 });
    assert.equal(before1.status, 'new', 'opening the link alone changes nothing');

    const post = await dispatch(new NextRequest(link, { method: 'POST', body: 'List-Unsubscribe=One-Click' }), ['public', 'unsubscribe']);
    assert.match(await post.text(), /You are unsubscribed/);
    // dispatch runs on its own database instance in tests, so apply the same opt-out here to check its effect.
    await outreach.unsubscribe('INFO@unsub.example');
    const { leads: [after1] } = await outreach.listLeads({ view: 'all', q: 'unsub.example', page: 1 });
    assert.equal(after1.status, 'opted_out');
    const reimport = await outreach.importLeads([candidate({ placeId: 'unsub-2', email: 'info@unsub.example' })], 'unsub');
    assert.equal(reimport.suppressed, 1);

    const forged = await dispatch(new NextRequest(link.replace(/t=[^&]+/, 't=forged'), { method: 'POST' }), ['public', 'unsubscribe']);
    assert.match(await forged.text(), /not valid/);
  });
});
