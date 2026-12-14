import { createHash, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { NextRequest, NextResponse } from 'next/server';
import { BadRequestException, ForbiddenException, NotFoundException, UnauthorizedException, HttpError } from './errors';
import { getServices } from './services';
import { clientKey, throttle } from './throttle';
import { dispatchOutreach } from './outreach/routes';

const SESSION_COOKIE = 'orderflow_platform_admin';
const SESSION_AGE = 4 * 60 * 60;
const AUDIENCE = 'orderflow-platform-admin';
const PAGE_SIZE = 25;

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

function adminConfig() {
  const email = process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.PLATFORM_ADMIN_PASSWORD;
  const secret = process.env.PLATFORM_ADMIN_SESSION_SECRET;
  const production = process.env.NODE_ENV === 'production';
  if (!email || !password || !secret || secret.length < 32 || (production && password.length < 16)) {
    throw new HttpError(503, 'Platform admin sign-in is unavailable.');
  }
  return { email, password, key: digest(JSON.stringify([AUDIENCE, secret, email, password])) };
}

function response(data: unknown) {
  return NextResponse.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
}

function sessionResponse(token: string, maxAge: number) {
  const result = response({ ok: true });
  result.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/admin',
    maxAge,
  });
  return result;
}

async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) throw new UnauthorizedException('Sign in to the platform admin portal.');
  const { key, email } = adminConfig();
  try {
    const { payload } = await jwtVerify(token, key, { audience: AUDIENCE, algorithms: ['HS256'] });
    if (payload.sub === email) return;
  } catch {
    // Invalid or expired sessions receive the same response.
  }
  throw new UnauthorizedException('Your admin session has expired.');
}

export async function dispatchAdmin(request: NextRequest, path: string) {
  if (request.method === 'POST') {
    const site = request.headers.get('sec-fetch-site');
    if (site && site !== 'same-origin' && site !== 'none') {
      throw new ForbiddenException('Open the admin portal directly.');
    }
  }

  if (request.method === 'POST' && path === '/admin/login') {
    throttle(clientKey(request, 'platform-admin-login'), 5, 60);
    throttle('platform-admin-login:global', 20, 60);
    const config = adminConfig();
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!timingSafeEqual(digest(email), digest(config.email)) ||
        !timingSafeEqual(digest(password), digest(config.password))) {
      throw new UnauthorizedException('Invalid admin email or password.');
    }
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience(AUDIENCE)
      .setSubject(config.email)
      .setIssuedAt()
      .setExpirationTime(`${SESSION_AGE}s`)
      .sign(config.key);
    return sessionResponse(token, SESSION_AGE);
  }

  if (request.method === 'POST' && path === '/admin/logout') return sessionResponse('', 0);

  if (path === '/admin/outreach' || path.startsWith('/admin/outreach/')) {
    if (request.method !== 'GET') {
      const site = request.headers.get('sec-fetch-site');
      if (site && site !== 'same-origin' && site !== 'none') throw new ForbiddenException('Open the admin portal directly.');
    }
    await requireAdmin(request);
    return dispatchOutreach(request, path);
  }

  if (request.method === 'GET' && path === '/admin/dashboard') {
    await requireAdmin(request);
    return response(await dashboard(request.nextUrl.searchParams));
  }

  if (request.method === 'GET' && path === '/admin/payments') {
    await requireAdmin(request);
    return response(await paymentLogs(request.nextUrl.searchParams));
  }

  const userStatusMatch = path.match(/^\/admin\/users\/([\da-f-]{36})\/status$/i);
  if (request.method === 'PATCH' && userStatusMatch) {
    await requireAdmin(request);
    const body = await request.json().catch(() => null) as { enabled?: unknown } | null;
    if (typeof body?.enabled !== 'boolean') throw new BadRequestException('enabled boolean is required.');
    return response(await setUserEnabled(userStatusMatch[1], body.enabled));
  }

  const userMatch = path.match(/^\/admin\/users\/([\da-f-]{36})$/i);
  if (request.method === 'DELETE' && userMatch) {
    await requireAdmin(request);
    return response(await deleteUser(userMatch[1]));
  }

  const venueSubMatch = path.match(/^\/admin\/venues\/([\da-f-]{36})\/subscription$/i);
  if (request.method === 'PATCH' && venueSubMatch) {
    await requireAdmin(request);
    const body = await request.json().catch(() => null) as { status?: unknown; extendDays?: unknown } | null;
    return response(await updateVenueSubscription(venueSubMatch[1], body));
  }

  const venueMatch = path.match(/^\/admin\/venues\/([\da-f-]{36})$/i);
  if (request.method === 'DELETE' && venueMatch) {
    await requireAdmin(request);
    return response(await deleteVenue(venueMatch[1]));
  }

  throw new NotFoundException('Not found');
}

async function dashboard(params: URLSearchParams) {
  const { db } = await getServices();
  const view = params.get('view') === 'users' ? 'users' : 'venues';
  const search = (params.get('q') ?? '').trim().toLowerCase().slice(0, 120);
  const status = params.get('status');
  const accountStatus = status === 'enabled' ? true : status === 'disabled' ? false : null;
  const onlyOnlineUsers = status === 'online';
  const onlyNewUsers = status === 'new_today';
  const onlyActiveVenues = status === 'active';
  const onlyTrialVenues = status === 'trialing';
  const venueId = params.get('venue') || '';
  const requestedPage = Number(params.get('page') ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, 100000)
    : 1;
  const offset = (page - 1) * PAGE_SIZE;

  const summary = db.one(`
    select
      (select count(*)::int from restaurants where slug is distinct from 'harbour-and-rye') as "clients",
      (select count(distinct o.restaurant_id)::int from orders o join restaurants r on r.id = o.restaurant_id
       where r.slug is distinct from 'harbour-and-rye'
         and o.created_at >= now() - interval '7 days') as "activeVenues",
      (select count(*)::int from users) as "users",
      (select count(*)::int from users where is_active) as "enabledUsers",
      (select count(*)::int from users where is_active and last_login_at >= now() - interval '7 days') as "recentUsers",
      (select count(*)::int from users where is_active and last_login_at >= now() - interval '15 minutes') as "liveUsers",
      (select count(*)::int from users where is_active and last_login_at >= date_trunc('day', now())) as "todayUsers",
      (select count(*)::int from users where created_at >= date_trunc('day', now())) as "newUsersToday",
      (select count(*)::int from restaurants where slug is distinct from 'harbour-and-rye'
       and created_at >= date_trunc('day', now())) as "newVenuesToday",
      (select count(*)::int from subscriptions where status = 'trialing' and trial_ends_at > now()) as "trials",
      (select count(*)::int from subscriptions where status = 'active') as "paidVenues",
      (select count(*)::int from subscriptions where status = 'suspended'
       or (status = 'trialing' and trial_ends_at <= now())) as "atRiskVenues",
      (select count(*)::int from orders o join restaurants r on r.id = o.restaurant_id
       where r.slug is distinct from 'harbour-and-rye'
         and o.created_at >= date_trunc('day', now())) as "ordersToday",
      (select count(*)::int from orders o join restaurants r on r.id = o.restaurant_id
       where r.slug is distinct from 'harbour-and-rye'
         and o.created_at >= date_trunc('day', now()) - interval '1 day'
         and o.created_at < date_trunc('day', now())) as "ordersYesterday",
      (select count(*)::int from orders o join restaurants r on r.id = o.restaurant_id
       where r.slug is distinct from 'harbour-and-rye'
         and o.created_at >= now() - interval '7 days') as "recentOrders"
  `);

  const directory = view === 'users'
    ? db.many(`
        select u.id, u.full_name as "name", u.email, u.role, u.is_active as "enabled", u.created_at as "createdAt",
               u.last_login_at as "lastLoginAt", r.name as "venueName",
               (u.is_active and u.last_login_at >= now() - interval '15 minutes') as "online",
               coalesce(r.slug = 'harbour-and-rye', false) as demo
        from users u join restaurants r on r.id = u.restaurant_id
        where strpos(lower(concat_ws(' ', u.full_name, u.email, u.role, r.name)), $1) > 0
          and ($2::boolean is null or u.is_active = $2)
          and ($3 = '' or r.id::text = $3)
          and (not $4::boolean or (u.is_active and u.last_login_at >= now() - interval '15 minutes'))
          and (not $5::boolean or u.created_at >= date_trunc('day', now()))
        order by u.created_at desc, u.id
        limit $6 offset $7
      `, [search, accountStatus, venueId, onlyOnlineUsers, onlyNewUsers, PAGE_SIZE + 1, offset])
    : db.many(`
        select r.id, r.name, r.country_code as "country", r.created_at as "createdAt",
               coalesce(r.slug = 'harbour-and-rye', false) as demo,
               coalesce(
                 case when s.status = 'trialing' and s.trial_ends_at <= now() then 'expired' else s.status end,
                 'unavailable'
               ) as "subscription",
               s.trial_ends_at as "trialEndsAt",
               -- Read through to_jsonb so the list still loads before the attribution columns are migrated.
               to_jsonb(r) ->> 'referral_source' as "referralSource",
               to_jsonb(r) ->> 'utm_source' as "utmSource",
               to_jsonb(r) ->> 'utm_medium' as "utmMedium",
               to_jsonb(r) ->> 'utm_campaign' as "utmCampaign",
               staff.total as "users", activity.recent as "recentOrders", activity.latest as "lastOrderAt"
        from restaurants r
        left join subscriptions s on s.restaurant_id = r.id
        cross join lateral (
          select count(*)::int as total from users where restaurant_id = r.id
        ) staff
        cross join lateral (
          select count(*) filter (where created_at >= now() - interval '7 days')::int as recent,
                 max(created_at) as latest
          from orders where restaurant_id = r.id
        ) activity
        where strpos(lower(concat_ws(' ', r.name, r.slug, r.country_code)), $1) > 0
          and (not $2::boolean or activity.recent > 0)
          and (not $3::boolean or (s.status = 'trialing' and s.trial_ends_at > now()))
        order by demo, r.created_at desc, r.id
        limit $4 offset $5
      `, [search, onlyActiveVenues, onlyTrialVenues, PAGE_SIZE + 1, offset]);

  const trend = db.many(`
    with days as (
      select generate_series(
        (current_date - interval '6 days')::date,
        current_date,
        interval '1 day'
      )::date as day
    )
    select to_char(days.day, 'YYYY-MM-DD') as "date",
           count(distinct o.id) filter (where r.id is not null)::int as orders,
           count(distinct u.id)::int as "userSignIns"
    from days
    left join orders o on o.created_at >= days.day and o.created_at < days.day + interval '1 day'
    left join restaurants r on r.id = o.restaurant_id and r.slug is distinct from 'harbour-and-rye'
    left join users u on u.last_login_at >= days.day and u.last_login_at < days.day + interval '1 day'
    group by days.day
    order by days.day
  `);

  const activity = db.many(`
    select * from (
      select 'order' as type, r.name as title,
             concat('Order #', o.order_number, ' · ', initcap(replace(o.status, '_', ' '))) as detail,
             o.created_at as "occurredAt"
      from orders o join restaurants r on r.id = o.restaurant_id
      where r.slug is distinct from 'harbour-and-rye'
      union all
      select 'signin' as type, u.full_name as title,
             concat('Signed in · ', r.name) as detail, u.last_login_at as "occurredAt"
      from users u join restaurants r on r.id = u.restaurant_id
      where u.last_login_at is not null
      union all
      select 'venue' as type, r.name as title,
             concat('New venue · ', r.country_code) as detail, r.created_at as "occurredAt"
      from restaurants r where r.slug is distinct from 'harbour-and-rye'
    ) events
    order by "occurredAt" desc
    limit 10
  `);

  const [totals, rows, trendRows, activityRows] = await Promise.all([summary, directory, trend, activity]);
  return {
    totals,
    trend: trendRows,
    activity: activityRows,
    rows: rows.slice(0, PAGE_SIZE),
    page,
    hasNext: rows.length > PAGE_SIZE,
    generatedAt: new Date().toISOString(),
  };
}

const PAYMENT_LOG_KINDS: Record<string, string> = {
  checkout: 'checkout.%',
  webhook: 'webhook.%',
  portal: 'portal.%',
  payment: 'payment.%',
  subscription: 'subscription.%',
  refund: 'refund.%',
  dispute: 'dispute.%',
};

/** Payment trace for the platform admin: checkout attempts, provider errors and webhook outcomes. */
async function paymentLogs(params: URLSearchParams) {
  const { db } = await getServices();
  const level = ['info', 'warn', 'error'].includes(params.get('level') ?? '') ? params.get('level') : null;
  const kind = PAYMENT_LOG_KINDS[params.get('kind') ?? ''] ?? null;
  const search = (params.get('q') ?? '').trim().toLowerCase().slice(0, 120);
  const requestedPage = Number(params.get('page') ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 1000) : 1;

  const rows = await db.many(`
    select l.id, l.created_at as "createdAt", l.provider, l.level, l.event, l.outcome,
           l.restaurant_id as "venueId", r.name as "venueName", l.event_id as "eventId",
           l.payment_id as "paymentId", l.subscription_id as "subscriptionId",
           l.customer_email as "customerEmail", l.amount, l.currency,
           l.error_code as "errorCode", l.error_message as "errorMessage", l.detail
    from payment_logs l
    left join restaurants r on r.id = l.restaurant_id
    where ($1::text is null or l.level = $1)
      and ($2::text is null or l.event like $2)
      and ($3 = '' or strpos(lower(concat_ws(' ', r.name, l.customer_email, l.payment_id, l.subscription_id,
                                            l.event_id, l.event, l.outcome, l.error_code, l.error_message)), $3) > 0)
    order by l.created_at desc, l.id
    limit $4 offset $5
  `, [level, kind, search, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE]);

  const summary = await db.one(`
    select
      count(*) filter (where created_at >= now() - interval '24 hours')::int as "events24h",
      count(*) filter (where level = 'error' and created_at >= now() - interval '24 hours')::int as "errors24h",
      count(*) filter (where event = 'payment.failed' and created_at >= now() - interval '7 days')::int as "failedPayments7d",
      count(*) filter (where event = 'payment.succeeded' and created_at >= now() - interval '7 days')::int as "succeededPayments7d",
      count(*) filter (where event = 'checkout.create' and level = 'error' and created_at >= now() - interval '7 days')::int as "checkoutErrors7d",
      count(*) filter (where event = 'webhook.rejected' and created_at >= now() - interval '24 hours')::int as "webhookRejected24h",
      max(created_at) filter (where event not in ('checkout.create', 'portal.session', 'webhook.rejected')) as "lastWebhookAt"
    from payment_logs
  `);

  return {
    summary,
    rows: rows.slice(0, PAGE_SIZE),
    page,
    hasNext: rows.length > PAGE_SIZE,
    mode: process.env.DODO_PAYMENTS_API_KEY ? (process.env.DODO_PAYMENTS_ENV === 'live_mode' ? 'live' : 'test') : 'not configured',
    generatedAt: new Date().toISOString(),
  };
}

async function setUserEnabled(userId: string, enabled: boolean) {
  const { db } = await getServices();
  const target = await db.one<{ id: string; demo: boolean }>(
    `select u.id, coalesce(r.slug = 'harbour-and-rye', false) as demo
     from users u join restaurants r on r.id = u.restaurant_id
     where u.id = $1`,
    [userId],
  );
  if (!target) throw new NotFoundException('User not found.');
  if (target.demo && !enabled) throw new BadRequestException('Cannot disable the demo venue account.');

  await db.query(
    'update users set is_active = $2, session_version = session_version + 1 where id = $1',
    [userId, enabled],
  );
  return { ok: true, id: userId, enabled };
}

async function deleteUser(userId: string) {
  const { db } = await getServices();
  const target = await db.one<{ id: string; demo: boolean }>(
    `select u.id, coalesce(r.slug = 'harbour-and-rye', false) as demo
     from users u join restaurants r on r.id = u.restaurant_id
     where u.id = $1`,
    [userId],
  );
  if (!target) throw new NotFoundException('User not found.');
  if (target.demo) throw new BadRequestException('Cannot delete demo venue accounts.');

  await db.transaction(async (tx) => {
    await tx.query('update orders set created_by = null where created_by = $1', [userId]);
    await tx.query('update payments set received_by = null where received_by = $1', [userId]);
    await tx.query('update audit_logs set user_id = null where user_id = $1', [userId]);
    await tx.query('update table_sessions set closed_by = null where closed_by = $1', [userId]);
    await tx.query('delete from users where id = $1', [userId]);
  });
  return { ok: true, id: userId };
}

async function updateVenueSubscription(
  venueId: string,
  body: { status?: unknown; extendDays?: unknown } | null,
) {
  const { db } = await getServices();
  const venue = await db.one<{ id: string }>('select id from restaurants where id = $1', [venueId]);
  if (!venue) throw new NotFoundException('Venue not found.');

  if (typeof body?.extendDays === 'number') {
    const days = Math.trunc(body.extendDays);
    if (days < 1 || days > 365) throw new BadRequestException('Extension days must be between 1 and 365.');
    await db.query(
      `insert into subscriptions (restaurant_id, status, trial_ends_at)
       values ($1, 'trialing', now() + ($2 || ' days')::interval)
       on conflict (restaurant_id) do update
       set status = 'trialing',
           trial_ends_at = greatest(subscriptions.trial_ends_at, now()) + ($2 || ' days')::interval`,
      [venueId, days],
    );
    return { ok: true, id: venueId };
  }

  const nextStatus = body?.status;
  if (nextStatus !== 'active' && nextStatus !== 'suspended' && nextStatus !== 'trialing') {
    throw new BadRequestException('Choose active, suspended, or trialing.');
  }
  await db.query(
    `insert into subscriptions (restaurant_id, status, trial_ends_at)
     values ($1, $2, now() + interval '45 days')
     on conflict (restaurant_id) do update set status = $2`,
    [venueId, nextStatus],
  );
  return { ok: true, id: venueId, status: nextStatus };
}

async function deleteVenue(venueId: string) {
  const { db } = await getServices();
  const venue = await db.one<{ id: string; slug: string }>(
    'select id, slug from restaurants where id = $1',
    [venueId],
  );
  if (!venue) throw new NotFoundException('Venue not found.');
  if (venue.slug === 'harbour-and-rye') throw new BadRequestException('Cannot delete the demo venue.');

  await db.transaction(async (tx) => {
    await tx.query('update restaurants set business_root_id = null where business_root_id = $1', [venueId]);
    await tx.query('delete from restaurants where id = $1', [venueId]);
  });
  return { ok: true, id: venueId };
}
