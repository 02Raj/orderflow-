import { NextRequest, NextResponse } from 'next/server';
import { NotFoundException } from '../errors';
import { getServices } from '../services';
import { throttle } from '../throttle';
import { apifyConfigured, MAX_PLACES_PER_RUN, mapsSearchStatus, startMapsSearch } from './apify-source';
import { leadSourceConfigured, searchBusinesses } from './lead-source';
import { OutreachService } from './outreach.service';
import { emailSendFrom, sendOutreachEmail, verifyUnsubscribe } from './resend-sender';
import { writeDraft, writerConfigured, writerModel } from './writer';

const UUID = '([\\da-f]{8}-[\\da-f]{4}-[\\da-f]{4}-[\\da-f]{4}-[\\da-f]{12})';

function ok(data: unknown) {
  return NextResponse.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
}

async function body(request: NextRequest): Promise<Record<string, unknown>> {
  const data = await request.json().catch(() => null);
  return data && typeof data === 'object' ? data as Record<string, unknown> : {};
}

/** Platform-admin outreach API. The caller has already checked the admin session. */
export async function dispatchOutreach(request: NextRequest, path: string): Promise<Response> {
  const { db } = await getServices();
  const outreach = new OutreachService(db);
  const method = request.method;
  const route = path.slice('/admin/outreach'.length) || '/';

  if (method === 'GET' && route === '/overview') {
    return ok({
      ...(await outreach.overview()),
      config: {
        leadSearch: leadSourceConfigured(), mapsSearch: apifyConfigured(), mapsMaxPlaces: MAX_PLACES_PER_RUN,
        writer: writerConfigured(), model: writerModel(), emailFrom: emailSendFrom(),
      },
      trialDays: Number(process.env.TRIAL_DAYS ?? 45),
    });
  }

  if (method === 'GET' && route === '/leads') {
    const params = request.nextUrl.searchParams;
    return ok(await outreach.listLeads({ view: params.get('view'), q: params.get('q'), page: Number(params.get('page') ?? 1) }));
  }

  if (method === 'PUT' && route === '/settings') {
    return ok(await outreach.saveSettings(await body(request)));
  }

  if (method === 'POST' && route === '/search') {
    // Rapid Router web search and model tokens may incur charges.
    throttle('outreach-search', 10, 60);
    const input = await body(request);
    const query = typeof input.query === 'string' ? input.query : '';
    const region = typeof input.region === 'string' ? input.region : undefined;
    const limit = typeof input.limit === 'number' ? input.limit : undefined;
    const candidates = await searchBusinesses({ query, region, limit });
    return ok(await outreach.importLeads(candidates, query));
  }

  if (method === 'POST' && route === '/maps-search') {
    // Starts a paid Apify run, capped per run by maxTotalChargeUsd.
    throttle('outreach-maps-search', 6, 60);
    const input = await body(request);
    return ok(await startMapsSearch({
      searchTerm: typeof input.searchTerm === 'string' ? input.searchTerm : '',
      location: typeof input.location === 'string' ? input.location : '',
      limit: typeof input.limit === 'number' ? input.limit : undefined,
      minRating: typeof input.minRating === 'string' ? input.minRating : undefined,
      enrichContacts: input.enrichContacts !== false,
    }));
  }

  let match = route.match(/^\/maps-search\/([A-Za-z0-9]{10,32})$/);
  if (match && method === 'GET') {
    throttle('outreach-maps-status', 60, 60);
    const status = await mapsSearchStatus(match[1]);
    if (status.state !== 'done') return ok(status);
    const imported = await outreach.importLeads(status.candidates, status.label);
    return ok({ state: 'done', usageUsd: status.usageUsd, ...imported });
  }

  match = route.match(new RegExp(`^/leads/${UUID}$`, 'i'));
  if (match && method === 'PATCH') return ok(await outreach.updateLead(match[1], await body(request)));
  if (match && method === 'DELETE') return ok(await outreach.deleteLead(match[1]));

  match = route.match(new RegExp(`^/leads/${UUID}/draft$`, 'i'));
  if (match && method === 'POST') {
    throttle('outreach-draft', 30, 60);
    const context = await outreach.draftContext(match[1]);
    const draft = await writeDraft({
      lead: context.lead,
      step: context.step,
      previous: context.previous,
      settings: context.settings,
      trialDays: Number(process.env.TRIAL_DAYS ?? 45),
    });
    return ok(await outreach.saveDraft(context.lead.id, context.step, context.email, draft));
  }

  match = route.match(new RegExp(`^/messages/${UUID}$`, 'i'));
  if (match && method === 'PATCH') return ok(await outreach.editDraft(match[1], await body(request)));
  if (match && method === 'DELETE') return ok(await outreach.discardDraft(match[1]));

  match = route.match(new RegExp(`^/messages/${UUID}/sent$`, 'i'));
  if (match && method === 'POST') return ok(await outreach.markSent(match[1]));

  match = route.match(new RegExp(`^/messages/${UUID}/send$`, 'i'));
  if (match && method === 'POST') {
    throttle('outreach-send', 20, 60);
    return ok(await outreach.sendNow(match[1], (email) => sendOutreachEmail(email)));
  }

  throw new NotFoundException('Not found');
}

const page = (title: string, text: string, form = '') => new Response(
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
  `<meta name="robots" content="noindex"><title>${title}</title></head>` +
  `<body style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;color:#222;line-height:1.5">` +
  `<h1 style="font-size:22px">${title}</h1><p>${text}</p>${form}</body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
);

/**
 * Public unsubscribe link from outreach emails. GET only shows a button, because
 * link scanners open URLs; POST (the button, or a mail app's one-click unsubscribe) acts.
 */
export async function handleUnsubscribe(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  const email = verifyUnsubscribe(params.get('e'), params.get('t'));
  if (!email) return page('Link not valid', 'This unsubscribe link is incomplete. Reply to the email with "no" and we will not email you again.');
  if (request.method === 'POST') {
    throttle('outreach-unsubscribe', 60, 60);
    const { db } = await getServices();
    await new OutreachService(db).unsubscribe(email);
    return page('You are unsubscribed', 'You will not get any more emails from OrderNFlow outreach.');
  }
  const action = `/api/public/unsubscribe?${new URLSearchParams({ e: params.get('e')!, t: params.get('t')! })}`;
  return page('Unsubscribe', 'Stop all OrderNFlow outreach emails to this address?',
    `<form method="post" action="${action.replace(/&/g, '&amp;')}"><button style="font-size:16px;padding:10px 18px;border-radius:8px;border:0;background:#222;color:#fff;cursor:pointer">Unsubscribe</button></form>`);
}
