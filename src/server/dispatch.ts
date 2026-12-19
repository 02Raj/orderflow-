import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomUUID } from 'node:crypto';
import { dispatchAdmin } from './admin';
import { handleUnsubscribe } from './outreach/routes';
import { sendDailySalesSummaries } from './reports/daily-summary.service';
import { userFromToken, type VenueSession } from './jwt';
import { HttpError, UnauthorizedException, NotFoundException, BadRequestException } from './errors';
import { assertRole } from './roles';
import { clientKey, throttle } from './throttle';
import { MAX_IMAGE_BYTES } from './menu/image-storage';
import { assertWritableSubscription } from './subscription';
import { PAYMENTS_ENABLED } from '../lib/payments';
import { DEMO_ENABLED, DEMO_SLUG } from '../lib/demo';
import { getServices } from './services';
import type { AuthenticatedUser, OrderStatus } from './common/types';
import { isOrderingOpen, type Restaurant } from './restaurants/restaurants.service';
import { createPickupPromo, findPickupPromo, listPickupPromos, setPickupPromoEnabled } from './orders/promo-codes.service';

const PUBLIC_PATHS = new Set([
  'GET /health',
  'GET /auth/country-presets',
  'POST /auth/signup',
  'POST /auth/login',
  'POST /auth/forgot-password',
  'POST /auth/reset-password',
  'GET /billing/mock-confirm',
  'POST /billing/webhook/stripe',
  'POST /billing/webhook/dodo',
  // Alias: the live Dodo dashboard endpoint is registered as /api/billing/webhook.
  'POST /billing/webhook',
]);

const EXISTING_SERVICE_WRITES = [
  ['POST', '/orders/kitchen-screens'],
  ['PATCH', '/orders/:id/status'],
  ['PATCH', '/orders/:id/items/:itemId/status'],
  ['PATCH', '/orders/:id/items/:itemId/correction'],
  ['POST', '/orders/:id/payment'],
  ['POST', '/orders/:id/payment/reversal'],
  ['POST', '/orders/:id/acknowledge-corrections'],
  ['POST', '/orders/table-bills/:id/close'],
  ['POST', '/orders/table-bills/:id/payments'],
  ['POST', '/orders/table-bills/:id/move'],
  ['DELETE', '/tables/:id/assistance'],
];

function isPublic(method: string, path: string) {
  if (PUBLIC_PATHS.has(`${method} ${path}`)) return true;
  if (path.startsWith('/public/')) return true;
  return false;
}

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

function guestTicket(order: { id: string; orderNumber: number; status: string; rejectionReason: string | null }) {
  return { id: order.id, orderNumber: order.orderNumber, status: order.status, rejectionReason: order.rejectionReason };
}

function fail(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json(
      { statusCode: error.status, message: error.message, ...error.extra },
      { status: error.status },
    );
  }
  console.error(error);
  return NextResponse.json({ statusCode: 500, message: 'Internal error' }, { status: 500 });
}

async function readJson<T>(request: NextRequest): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    return {} as T;
  }
}

/** Reads an upload body, refusing anything over the photo limit without buffering it. */
async function readImage(request: NextRequest): Promise<Uint8Array> {
  const tooLarge = () => new HttpError(413, 'Photo is too large. The limit is 300 KB.');
  if (Number(request.headers.get('content-length') ?? 0) > MAX_IMAGE_BYTES) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new BadRequestException('Upload a JPEG or WebP photo.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_IMAGE_BYTES) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

function bearer(request: NextRequest): string | null {
  const header = request.headers.get('authorization');
  return header?.startsWith('Bearer ') ? header.slice(7) : null;
}

function guestBillKeyHash(request: Request): string | undefined {
  const key = request.headers.get('x-guest-bill-key');
  if (key === null) return undefined;
  if (!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(key)) {
    throw new BadRequestException('Invalid guest bill key');
  }
  return createHash('sha256').update(key).digest('hex');
}

async function requireUser(request: NextRequest, auth: Awaited<ReturnType<typeof getServices>>['auth']): Promise<VenueSession> {
  const token = bearer(request);
  if (!token) throw new UnauthorizedException('Missing bearer token');
  try {
    const user = await userFromToken(token);
    if (await auth.sessionIsCurrent(user.id, user.restaurantId, user.sessionVersion)) return user;
  } catch {
    throw new UnauthorizedException('Invalid or expired token');
  }
  throw new UnauthorizedException('Session expired. Sign in again.');
}

function match(path: string, pattern: string): Record<string, string> | null {
  const a = path.split('/').filter(Boolean);
  const b = pattern.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (b[i].startsWith(':')) params[b[i].slice(1)] = decodeURIComponent(a[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export async function dispatch(request: NextRequest, segments: string[]): Promise<Response> {
  const path = '/' + segments.join('/');
  const method = request.method.toUpperCase();
  try {
    if (segments[0] === 'admin') return await dispatchAdmin(request, path);
    if ((method === 'GET' || method === 'POST') && path === '/public/unsubscribe') return await handleUnsubscribe(request);
    const svc = await getServices();
    if ((method === 'GET' || method === 'POST') && path === '/cron/daily-summary') {
      const secret = process.env.CRON_SECRET;
      if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
        throw new UnauthorizedException('Invalid cron authorization');
      }
      const date = request.nextUrl.searchParams.get('date') ?? undefined;
      return json(await sendDailySalesSummaries(svc.db, { date }));
    }
    const publicRoute = isPublic(method, path);
    const user = publicRoute ? null : await requireUser(request, svc.auth);

    if (
      user &&
      method !== 'GET' &&
      method !== 'HEAD' &&
      !path.startsWith('/billing') &&
      !path.startsWith('/auth') &&
      !(method === 'POST' && path === '/orders') &&
      !EXISTING_SERVICE_WRITES.some(([verb, pattern]) => method === verb && match(path, pattern))
    ) {
      await assertWritableSubscription(svc.billing, user.restaurantId);
    }

    if (method === 'GET' && path === '/health') {
      const started = Date.now();
      await svc.db.query('select guest_bill_key_hash from orders limit 0');
      return json({
        status: 'ok',
        database: svc.db.mode,
        latencyMs: Date.now() - started,
        paymentsMode: PAYMENTS_ENABLED
          ? svc.billing.dodoEnabled
            ? process.env.DODO_PAYMENTS_ENV === 'live_mode' ? 'dodo-live' : 'dodo-test'
            : process.env.STRIPE_SECRET_KEY
              ? 'stripe'
              : svc.billing.mockMode ? 'mock' : 'misconfigured'
          : 'off',
        trialDays: Number(process.env.TRIAL_DAYS ?? 45),
      });
    }

    if (method === 'POST' && path === '/public/demo') {
      throttle(clientKey(request, 'product-demo'), 10, 60);
      const id = randomUUID();
      await svc.db.query('delete from product_demo_sessions where expires_at < now()');
      await svc.db.query('insert into product_demo_sessions (id) values ($1)', [id]);
      return json({ id }, 201);
    }

    const demo = match(path, '/public/demo/:id');
    if (demo && (method === 'GET' || method === 'PATCH')) {
      if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(demo.id)) throw new NotFoundException('Demo session not found.');
      if (method === 'PATCH') {
        throttle(clientKey(request, `product-demo:${demo.id}`), 30, 60);
        const body = await readJson<{ from?: unknown }>(request);
        const from = body?.from;
        if (typeof from !== 'number' || !Number.isInteger(from) || from < 0 || from > 3) throw new BadRequestException('Invalid demo action.');
        await svc.db.query(
          'update product_demo_sessions set stage = $2 where id = $1 and stage = $3 and expires_at > now()',
          [demo.id, (from + 1) % 4, from],
        );
      }
      const session = await svc.db.one<{ stage: number }>('select stage from product_demo_sessions where id = $1 and expires_at > now()', [demo.id]);
      if (!session) throw new NotFoundException('This demo session ended. Start a new demo.');
      return json(session);
    }

    if (method === 'GET' && path === '/auth/country-presets') {
      return json(svc.auth.countryPresets());
    }

    if (method === 'POST' && path === '/auth/signup') {
      throttle(clientKey(request, 'signup'), 5, 60);
      const body = await readJson<{
        email?: string;
        password?: string;
        fullName?: string;
        restaurantName?: string;
        countryCode?: string;
        taxRegion?: string;
        attribution?: unknown;
        referralSource?: unknown;
      }>(request);
      if (!body.email || !body.password || !body.fullName || !body.restaurantName || !body.countryCode) {
        throw new BadRequestException('Missing required signup fields');
      }
      if (body.password.length < 8) throw new BadRequestException('Password must be at least 8 characters');
      return json(
        await svc.auth.signup({
          email: body.email,
          password: body.password,
          fullName: body.fullName,
          restaurantName: body.restaurantName,
          countryCode: body.countryCode,
          taxRegion: body.taxRegion,
          attribution: body.attribution,
          referralSource: body.referralSource,
        }),
      );
    }

    if (method === 'POST' && path === '/auth/login') {
      throttle(clientKey(request, 'login'), 5, 60);
      const body = await readJson<{ email?: string; password?: string }>(request);
      if (!body.email || !body.password) throw new BadRequestException('Email and password are required');
      return json(await svc.auth.login(body.email, body.password));
    }

    if (method === 'POST' && path === '/auth/forgot-password') {
      throttle(clientKey(request, 'forgot-password'), 5, 60);
      const body = await readJson<{ email?: string }>(request);
      if (!body.email) throw new BadRequestException('Email is required');
      return json(await svc.auth.requestPasswordReset(body.email));
    }

    if (method === 'POST' && path === '/auth/reset-password') {
      throttle(clientKey(request, 'reset-password'), 5, 60);
      const body = await readJson<{ token?: string; newPassword?: string }>(request);
      if (!body.token || !body.newPassword) throw new BadRequestException('Token and new password are required');
      return json(await svc.auth.resetPassword(body.token, body.newPassword));
    }

    if (method === 'POST' && path === '/auth/change-password') {
      const body = await readJson<{ currentPassword?: string; newPassword?: string }>(request);
      if (!body.currentPassword || !body.newPassword) {
        throw new BadRequestException('Current and new password are required');
      }
      return json(await svc.auth.changePassword(user!, body.currentPassword, body.newPassword));
    }

    if (method === 'GET' && path === '/auth/me') return json(user);

    if (method === 'GET' && path === '/auth/locations') {
      assertRole(user!, 'owner');
      return json(await svc.auth.listLocations(user!));
    }

    if (method === 'POST' && path === '/auth/locations') {
      assertRole(user!, 'owner');
      throttle(`create-location:${user!.id}`, 5, 60);
      const body = await readJson<{ name?: unknown; countryCode?: unknown; taxRegion?: unknown }>(request);
      return json(await svc.auth.createLocation(user!, body), 201);
    }

    if (method === 'POST' && path === '/auth/locations/switch') {
      assertRole(user!, 'owner');
      const body = await readJson<{ locationId?: unknown }>(request);
      return json(await svc.auth.switchLocation(user!, body?.locationId));
    }

    if (method === 'GET' && path === '/auth/staff') {
      assertRole(user!, 'manager');
      return json(await svc.auth.listStaff(user!.restaurantId));
    }

    const staffPin = match(path, '/auth/staff/:id/pin');
    if (method === 'PUT' && staffPin) {
      assertRole(user!, 'manager');
      const body = await readJson<{ pin?: unknown }>(request);
      return json(await svc.auth.setStaffPin(user!, staffPin.id, body?.pin ?? null));
    }

    if (method === 'POST' && path === '/auth/pin-switch') {
      throttle(`pin-switch:${user!.restaurantId}`, 10, 60);
      throttle(clientKey(request, 'pin-switch'), 10, 60);
      const body = await readJson<{ pin?: unknown }>(request);
      return json(await svc.auth.switchByPin(user!, body?.pin));
    }

    const staffStatus = match(path, '/auth/staff/:id/status');
    if (method === 'PATCH' && staffStatus) {
      assertRole(user!, 'owner');
      const body = await readJson<{ active: boolean }>(request);
      return json(await svc.auth.setStaffActive(user!, staffStatus.id, body.active));
    }

    if (method === 'POST' && path === '/auth/staff') {
      assertRole(user!, 'owner');
      const body = await readJson<{
        email: string;
        password: string;
        fullName: string;
        role: 'manager' | 'staff' | 'kitchen';
      }>(request);
      return json(await svc.auth.createStaff(user!, body));
    }

    if (method === 'GET' && path === '/restaurant') {
      return json(await svc.restaurants.findById(user!.restaurantId));
    }

    if (method === 'PATCH' && path === '/restaurant/kitchen-targets') {
      assertRole(user!, 'owner');
      const body = await readJson<{ targetMinutes: number; forgottenMinutes: number }>(request);
      return json(await svc.restaurants.setKitchenTargets(user!, body?.targetMinutes, body?.forgottenMinutes));
    }

    if (method === 'PATCH' && path === '/restaurant/payment-methods') {
      assertRole(user!, 'owner');
      const body = await readJson<{ methods: unknown }>(request);
      return json(await svc.restaurants.setPaymentMethods(user!, body?.methods ?? null));
    }

    if (method === 'PATCH' && path === '/restaurant') {
      assertRole(user!, 'owner');
      const body = await readJson<Record<string, unknown>>(request);
      return json(await svc.restaurants.update(user!, body as Partial<Restaurant>));
    }

    if (path === '/restaurant/pickup-promos' && (method === 'GET' || method === 'POST')) {
      assertRole(user!, 'manager');
      if (method === 'GET') return json(await listPickupPromos(svc.db, user!.restaurantId));
      const body = await readJson<Record<string, unknown>>(request);
      return json(await createPickupPromo(svc.db, user!.restaurantId, body), 201);
    }

    const managedPromo = method === 'PATCH' ? match(path, '/restaurant/pickup-promos/:code') : null;
    if (managedPromo) {
      assertRole(user!, 'manager');
      const body = await readJson<{ enabled?: unknown }>(request);
      return json(await setPickupPromoEnabled(svc.db, user!.restaurantId, managedPromo.code, body?.enabled));
    }

    if (method === 'PATCH' && path === '/restaurant/ordering') {
      assertRole(user!, 'manager');
      const body = await readJson<{
        orderingPaused?: boolean;
        pickupEnabled?: boolean;
        orderingSchedule?: Restaurant['orderingSchedule'];
        openingTime?: string | null;
        closingTime?: string | null;
      }>(request);
      if (body.orderingPaused !== undefined && typeof body.orderingPaused !== 'boolean') {
        throw new BadRequestException('Invalid pause setting');
      }
      if ((body.openingTime === null) !== (body.closingTime === null) ||
          (!!body.openingTime !== !!body.closingTime)) {
        throw new BadRequestException('Set both opening and closing times, or leave both empty');
      }
      return json(await svc.restaurants.update(user!, {
        orderingPaused: body.orderingPaused,
        pickupEnabled: body.pickupEnabled,
        orderingSchedule: body.orderingSchedule,
        openingTime: body.openingTime,
        closingTime: body.closingTime,
      }));
    }

    if (method === 'GET' && path === '/restaurant/activity') {
      assertRole(user!, 'manager');
      return json(await svc.audit.list(user!.restaurantId));
    }

    if (method === 'GET' && path === '/menu') {
      return json(await svc.menu.getMenu(user!.restaurantId));
    }

    if (method === 'POST' && path === '/menu/categories') {
      assertRole(user!, 'manager');
      const body = await readJson<{ name: string; sortOrder?: number }>(request);
      return json(await svc.menu.createCategory(user!, body.name, body.sortOrder ?? 0));
    }

    const archiveCat = match(path, '/menu/categories/:id');
    if (method === 'DELETE' && archiveCat) {
      assertRole(user!, 'manager');
      return json(await svc.menu.archiveCategory(user!, archiveCat.id));
    }

    if (method === 'POST' && path === '/menu/items') {
      assertRole(user!, 'manager');
      const body = await readJson<{
        name: string;
        priceMinor: number;
        categoryId?: string;
        description?: string;
        sortOrder?: number;
        imageUrl?: string;
      }>(request);
      return json(await svc.menu.createItem(user!, body));
    }

    const addMod = match(path, '/menu/items/:id/modifiers');
    if (method === 'POST' && addMod) {
      assertRole(user!, 'manager');
      const body = await readJson<{ name: string; priceAdjustmentMinor: number }>(request);
      return json(await svc.menu.addModifier(user!, addMod.id, body));
    }

    const itemGroups = match(path, '/menu/items/:id/modifier-groups');
    const itemGroup = match(path, '/menu/items/:id/modifier-groups/:groupId');
    if ((method === 'POST' && itemGroups) || (method === 'PATCH' && itemGroup)) {
      assertRole(user!, 'manager');
      const body = await readJson<Parameters<typeof svc.menu.saveModifierGroup>[2]>(request);
      return json(await svc.menu.saveModifierGroup(user!, (itemGroups ?? itemGroup)!.id, body, itemGroup?.groupId));
    }
    if (method === 'DELETE' && itemGroup) {
      assertRole(user!, 'manager');
      return json(await svc.menu.removeModifierGroup(user!, itemGroup.id, itemGroup.groupId));
    }

    const itemImage = match(path, '/menu/items/:id/image');
    if (method === 'POST' && itemImage) {
      assertRole(user!, 'manager');
      throttle(`menu-image:${user!.restaurantId}`, 30, 600);
      return json(await svc.menu.setItemImage(user!, itemImage.id, await readImage(request), request.headers.get('content-type')));
    }
    if (method === 'DELETE' && itemImage) {
      assertRole(user!, 'manager');
      return json(await svc.menu.removeItemImage(user!, itemImage.id));
    }

    const itemId = match(path, '/menu/items/:id');
    if (method === 'PATCH' && itemId) {
      const body = await readJson<Record<string, unknown>>(request);
      const changesBeyondAvailability = Object.keys(body).some(
        (key) => !['isAvailable', 'unavailableReason'].includes(key),
      );
      if (changesBeyondAvailability) assertRole(user!, 'manager');
      return json(await svc.menu.updateItem(user!, itemId.id, body as never));
    }

    if (method === 'DELETE' && itemId) {
      assertRole(user!, 'manager');
      return json(await svc.menu.archiveItem(user!, itemId.id));
    }

    if (method === 'POST' && path === '/menu/import') {
      assertRole(user!, 'manager');
      const body = await readJson<{ text: string; replace?: boolean }>(request);
      return json(await svc.menu.importFromText(user!, body.text, body.replace ?? false));
    }

    if (method === 'GET' && path === '/tables/status') {
      return json(await svc.tables.status(user!.restaurantId));
    }

    if (method === 'GET' && path === '/tables') {
      return json(await svc.tables.list(user!.restaurantId));
    }

    if (method === 'POST' && path === '/tables') {
      assertRole(user!, 'manager');
      return json(await svc.tables.create(user!, await readJson<unknown>(request)));
    }

    const rotate = match(path, '/tables/:id/rotate');
    if (method === 'POST' && rotate) {
      assertRole(user!, 'manager');
      return json(await svc.tables.rotateToken(user!, rotate.id));
    }

    const tableId = match(path, '/tables/:id');
    if (method === 'PATCH' && tableId) {
      assertRole(user!, 'manager');
      return json(await svc.tables.update(user!, tableId.id, await readJson<unknown>(request)));
    }

    if (method === 'GET' && path === '/orders/stream') {
      return sse(user!, svc.orders, request.signal, async () => { await requireUser(request, svc.auth); });
    }

    if (path === '/orders/kitchen-screens') {
      if (method === 'GET') {
        return json(await svc.db.one<{ online: number; recent: number }>(
          `select count(*) filter (where last_seen_at >= now() - interval '45 seconds')::int as online,
                  count(*)::int as recent from kitchen_screens
           where restaurant_id = $1 and last_seen_at >= now() - interval '12 hours'`, [user!.restaurantId],
        ));
      }
      if (method === 'POST') {
        const body = await readJson<{ screenId?: unknown }>(request);
        const screenId = body?.screenId;
        if (typeof screenId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(screenId)) {
          throw new BadRequestException('Invalid kitchen screen.');
        }
        await svc.db.transaction(async (tx) => {
          await tx.query("delete from kitchen_screens where restaurant_id = $1 and last_seen_at < now() - interval '12 hours'", [user!.restaurantId]);
          await tx.query(`insert into kitchen_screens (restaurant_id, id) values ($1, $2)
            on conflict (restaurant_id, id) do update set last_seen_at = now()`, [user!.restaurantId, screenId]);
        });
        return json({ ok: true });
      }
    }

    if (method === 'GET' && path === '/orders/business-date') {
      const date = await svc.orders.currentBusinessDate(user!.restaurantId);
      return json({ businessDate: date });
    }

    if (method === 'GET' && path === '/orders') {
      const q = request.nextUrl.searchParams;
      return json(
        await svc.orders.list(user!.restaurantId, {
          status: q.get('status') ?? undefined,
          businessDate: q.get('businessDate') ?? undefined,
          activeOnly: q.get('active') === '1',
          recentServed: q.get('recentServed') === '1',
          includeOpenBills: q.get('openBills') === '1',
        }),
      );
    }

    const tableBillDetails = match(path, '/orders/table-bills/:id');
    if (method === 'GET' && tableBillDetails) {
      assertRole(user!, 'staff');
      if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(tableBillDetails.id)) throw new NotFoundException('Table bill not found');
      const orders = await svc.orders.list(user!.restaurantId, { tableSessionId: tableBillDetails.id });
      if (!orders.length) throw new NotFoundException('Table bill not found');
      return json(orders);
    }

    const tableBill = match(path, '/orders/table-bills/:id/close');
    if (method === 'POST' && tableBill) {
      assertRole(user!, 'staff');
      const body = await readJson<{ version: string; method: string | null; split?: unknown; tipMinor?: unknown }>(request);
      return json(await svc.orders.closeTableBill(user!, tableBill.id, body?.version, body?.method, body?.split, body?.tipMinor ?? 0));
    }

    const tableBillPayment = match(path, '/orders/table-bills/:id/payments');
    if (method === 'POST' && tableBillPayment) {
      assertRole(user!, 'staff');
      const body = await readJson<Parameters<typeof svc.orders.payTableBill>[2]>(request);
      return json(await svc.orders.payTableBill(user!, tableBillPayment.id, body ?? {}));
    }

    const tableBillMove = match(path, '/orders/table-bills/:id/move');
    if (method === 'POST' && tableBillMove) {
      assertRole(user!, 'staff');
      const body = await readJson<{ tableId?: unknown }>(request);
      return json(await svc.orders.moveTableBill(user!, tableBillMove.id, body?.tableId));
    }

    const assistance = match(path, '/tables/:id/assistance');
    if (method === 'DELETE' && assistance) {
      assertRole(user!, 'staff');
      return json(await svc.orders.clearAssistance(user!, assistance.id));
    }

    if (method === 'POST' && path === '/orders') {
      assertRole(user!, 'staff');
      const body = await readJson<{
        clientRef: string;
        tableId?: string | null;
        fulfillmentType?: 'dine_in' | 'takeaway';
        customerLabel?: string;
        note?: string;
        allergyRequest?: unknown;
        allergyNote?: unknown;
        lines: { menuItemId: string; quantity: number; note?: string; modifierIds?: string[] }[];
      }>(request);
      return json(await svc.orders.createStaffOrder(user!, { ...body, restaurantId: user!.restaurantId },
        () => assertWritableSubscription(svc.billing, user!.restaurantId)));
    }

    const itemStatus = match(path, '/orders/:id/items/:itemId/status');
    if (method === 'PATCH' && itemStatus) {
      const body = await readJson<{ status: 'pending' | 'preparing' | 'ready' }>(request);
      return json(await svc.orders.setItemStatus(user!, itemStatus.id, itemStatus.itemId, body.status));
    }

    const orderStatus = match(path, '/orders/:id/status');
    if (method === 'PATCH' && orderStatus) {
      const body = await readJson<{ status: OrderStatus; reason?: string; completeItems?: boolean; expectedUpdatedAt?: string }>(request);
      if (body.status === 'cancelled') assertRole(user!, 'staff');
      return json(await svc.orders.setStatus(user!, orderStatus.id, body.status, body.reason, body.completeItems, body.expectedUpdatedAt));
    }

    const correction = match(path, '/orders/:id/items/:itemId/correction');
    if (method === 'PATCH' && correction) {
      assertRole(user!, 'staff');
      const body = await readJson<{ quantity: number; expectedQuantity: number; reason: string }>(request);
      if (!body) throw new BadRequestException('Enter a quantity and correction reason.');
      return json(await svc.orders.correctItem(user!, correction.id, correction.itemId, body));
    }

    const addOrderItem = match(path, '/orders/:id/items');
    if (method === 'POST' && addOrderItem) {
      assertRole(user!, 'staff');
      const body = await readJson<{ itemId: string; reason: string; line: { menuItemId: string; quantity: number; modifierIds?: string[] } }>(request);
      return json(await svc.orders.addItem(user!, addOrderItem.id, body?.line, body?.itemId, body?.reason));
    }

    const payment = match(path, '/orders/:id/payment');
    if (method === 'POST' && payment) {
      assertRole(user!, 'staff');
      const body = await readJson<{ method: string; expectedTotal: number; tipMinor?: unknown }>(request);
      return json(await svc.orders.recordPayment(user!, payment.id, body?.method, body?.expectedTotal, body?.tipMinor ?? 0));
    }

    const discount = match(path, '/orders/:id/discount');
    if (method === 'POST' && discount) {
      assertRole(user!, 'manager');
      const body = await readJson<{ amountMinor?: unknown; percentBp?: unknown; reason?: unknown }>(request);
      return json(await svc.orders.setDiscount(user!, discount.id, body ?? {}));
    }

    const reversal = match(path, '/orders/:id/payment/reversal');
    if (method === 'POST' && reversal) {
      assertRole(user!, 'manager');
      const body = await readJson<{ reason: string; expectedUpdatedAt: string }>(request);
      return json(await svc.orders.reversePayment(user!, reversal.id, body?.reason, body?.expectedUpdatedAt));
    }

    const orderRecall = match(path, '/orders/:id/recall');
    if (method === 'POST' && orderRecall) {
      return json(await svc.orders.recall(user!, orderRecall.id));
    }
    const ack = match(path, '/orders/:id/acknowledge-corrections');
    if (method === 'POST' && ack) {
      const body = await readJson<{ summary: string }>(request);
      return json(await svc.orders.acknowledgeCorrections(user!, ack.id, body?.summary));
    }

    const orderGet = match(path, '/orders/:id');
    if (method === 'GET' && orderGet) {
      return json(await svc.orders.findById(user!.restaurantId, orderGet.id));
    }

    const guestBillRoute = method === 'GET' ? match(path, '/public/venues/:slug/tables/:token/bill') : null;
    if (guestBillRoute) {
      const keyHash = guestBillKeyHash(request);
      if (!keyHash) throw new UnauthorizedException('Open your bill from the browser tab used to order.');
      const table = await svc.tables.findByToken(guestBillRoute.slug, guestBillRoute.token);
      if (!table) throw new NotFoundException('This QR code is not active');
      const bill = await svc.orders.getOpenTableBillForGuest(table.restaurantId, table.tableId, keyHash);
      return NextResponse.json(bill, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    const feedbackRoute = method === 'POST'
      ? match(path, '/public/venues/:slug/tables/:token/orders/:orderId/feedback') ?? match(path, '/public/venues/:slug/pickup/orders/:orderId/feedback')
      : null;
    if (feedbackRoute) {
      throttle(clientKey(request, 'feedback'), 5, 600);
      if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(feedbackRoute.orderId)) throw new NotFoundException('Order not found');
      const table = feedbackRoute.token ? await svc.tables.findByToken(feedbackRoute.slug, feedbackRoute.token) : null;
      if (feedbackRoute.token && !table) throw new NotFoundException('This QR code is not active');
      const restaurant = table ? await svc.restaurants.findById(table.restaurantId) : await svc.restaurants.findBySlug(feedbackRoute.slug);
      const order = await svc.orders.findById(restaurant.id, feedbackRoute.orderId);
      if (order.tableId !== (table?.tableId ?? null) || (!table && (order.fulfillmentType !== 'takeaway' || order.channel !== 'qr'))) {
        throw new NotFoundException('Order not found');
      }
      const body = await readJson<{ rating?: unknown; comment?: unknown }>(request);
      return json(await svc.orders.saveFeedback(restaurant.id, order.id, body?.rating, body?.comment));
    }

    const assistRoute = method === 'POST' ? match(path, '/public/venues/:slug/tables/:token/assistance') : null;
    if (assistRoute) {
      const table = await svc.tables.findByToken(assistRoute.slug, assistRoute.token);
      if (!table) throw new NotFoundException('This QR code is not active');
      // One alert per table every 2 minutes, and a per-device cap, so the button cannot be used to spam staff.
      throttle(`assist:${table.tableId}`, 1, 120);
      throttle(clientKey(request, 'assist'), 6, 600);
      const body = await readJson<{ kind?: unknown }>(request);
      return json(await svc.orders.requestAssistance(table.restaurantId, table.tableId, body?.kind));
    }

    const promoRoute = method === 'POST' ? match(path, '/public/venues/:slug/pickup/promo') : null;
    if (promoRoute) {
      throttle(clientKey(request, 'pickup-promo'), 20, 60);
      if (!DEMO_ENABLED && promoRoute.slug === DEMO_SLUG) throw new NotFoundException('Restaurant not found');
      const restaurant = await svc.restaurants.findBySlug(promoRoute.slug);
      if (!restaurant.pickupEnabled || !isOrderingOpen(restaurant) || (await svc.billing.status(restaurant.id)).accessBlocked) {
        throw new BadRequestException('This restaurant is not taking pickup orders right now.');
      }
      const body = await readJson<{ code?: unknown }>(request);
      return json(await findPickupPromo(svc.db, restaurant.id, body?.code));
    }

    const suffix = method === 'POST' ? '/orders' : '';
    const guestRoute = method === 'GET' || method === 'POST'
      ? match(path, `/public/venues/:slug/tables/:token${suffix}`) ??
        match(path, `/public/venues/:slug/pickup${suffix}`) ??
        (method === 'GET' ? match(path, '/public/venues/:slug/tables/:token/orders/:orderId') ??
          match(path, '/public/venues/:slug/pickup/orders/:orderId') : null)
      : null;
    if (guestRoute) {
      const pickup = !guestRoute.token;
      const table = pickup ? null : await svc.tables.findByToken(guestRoute.slug, guestRoute.token);
      if (!pickup && !table) throw new NotFoundException('This QR code is not active');
      if (!DEMO_ENABLED && guestRoute.slug === DEMO_SLUG) throw new NotFoundException('Restaurant not found');
      const restaurant = table
        ? await svc.restaurants.findById(table.restaurantId)
        : await svc.restaurants.findBySlug(guestRoute.slug);

      if (guestRoute.orderId) {
        if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(guestRoute.orderId)) throw new NotFoundException('Order not found');
        const order = await svc.orders.findById(restaurant.id, guestRoute.orderId);
        if (order.tableId !== (table?.tableId ?? null) || (pickup && (order.fulfillmentType !== 'takeaway' || order.channel !== 'qr'))) {
          throw new NotFoundException('Order not found');
        }
        return json(guestTicket(order));
      }

      if (method === 'POST') {
        if (pickup) throttle(clientKey(request, `pickup:${restaurant.id}`), 20, 60);
        const body = await readJson<{
          clientRef: string;
          customerName?: string;
          note?: string;
          allergyRequest?: unknown;
          allergyNote?: unknown;
          tipMinor?: unknown;
          pickupPhone?: unknown;
          scheduledFor?: unknown;
          expectedTotalMinor?: number;
          promoCode?: unknown;
          lines: { menuItemId: string; quantity: number; note?: string; modifierIds?: string[]; expectedUnitPriceMinor?: number }[];
        }>(request);
        if (!body || (body.customerName !== undefined && (typeof body.customerName !== 'string' || body.customerName.length > 80)) ||
            (body.note !== undefined && (typeof body.note !== 'string' || body.note.length > 500))) {
          throw new BadRequestException('Check the name and note on your order.');
        }
        return json(guestTicket(await svc.orders.createGuestOrder({
          restaurantId: restaurant.id,
          tableId: table?.tableId,
          fulfillmentType: pickup ? 'takeaway' : 'dine_in',
          clientRef: body.clientRef,
          guestBillKeyHash: table ? guestBillKeyHash(request) : undefined,
          customerLabel: body.customerName,
          note: body.note,
          allergyRequest: body.allergyRequest,
          allergyNote: body.allergyNote,
          tipMinor: body.tipMinor,
          pickupPhone: pickup ? body.pickupPhone : undefined,
          scheduledFor: pickup ? body.scheduledFor : undefined,
          lines: body.lines,
          expectedTotalMinor: body.expectedTotalMinor,
          promoCode: body.promoCode,
        }, async () => {
          if (table) {
            throttle(clientKey(request, `dine-in:${table.tableId}`), 24, 60);
            throttle(`dine-in-table:${table.tableId}`, 60, 60);
          }
          if (pickup && !restaurant.pickupEnabled) throw new BadRequestException('This restaurant is not taking pickup orders right now.');
          if ((await svc.billing.status(restaurant.id)).accessBlocked) {
            throw new BadRequestException('This restaurant is not accepting digital orders right now.');
          }
        })));
      }

      const published = !pickup || restaurant.pickupEnabled;
      const [menu, billing] = await Promise.all([
        published ? svc.menu.getPublicMenu(restaurant.id) : Promise.resolve({ categories: [], items: [] }),
        svc.billing.status(restaurant.id),
      ]);
      return json({
        restaurant: {
          name: restaurant.name,
          slug: restaurant.slug,
          currency: restaurant.currency,
          locale: restaurant.locale,
          taxLabel: restaurant.taxLabel,
          taxInclusive: restaurant.taxInclusive,
          taxRateBp: restaurant.taxRateBp,
          takeawayTaxRateBp: restaurant.takeawayTaxRateBp,
          serviceChargeBp: restaurant.serviceChargeBp,
          serviceChargeLabel: restaurant.serviceChargeLabel,
          municipalityFeeBp: restaurant.municipalityFeeBp,
          feesTaxable: restaurant.feesTaxable,
          tipsEnabled: restaurant.tipsEnabled,
          paymentLinkUrl: pickup ? restaurant.paymentLinkUrl : null,
          googleReviewUrl: restaurant.googleReviewUrl,
          pickupEstimateMinutes: pickup ? restaurant.kitchenTargetMinutes : null,
        },
        table: table ? {
          id: table.tableId,
          number: table.tableNumber,
          label: table.label,
        } : null,
        orderingEnabled: published && !billing.accessBlocked && isOrderingOpen(restaurant),
        orderingReason: pickup ? 'pickup' : billing.accessBlocked ? 'paused' : 'closed',
        orderingMessage: pickup ? 'Online pickup is unavailable right now.' : billing.accessBlocked
          ? 'Digital ordering is unavailable right now.' : 'QR ordering is closed right now. Please order with a team member.',
        menu,
      });
    }

    if (method === 'GET' && path === '/reports/feedback') {
      assertRole(user!, 'manager');
      return json(await svc.reports.feedback(user!.restaurantId));
    }

    if (method === 'GET' && path === '/reports/z') {
      assertRole(user!, 'manager');
      return json(await svc.reports.zReport(user!.restaurantId, request.nextUrl.searchParams.get('date') ?? undefined));
    }

    if (method === 'PUT' && path === '/reports/z/cash') {
      assertRole(user!, 'manager');
      const body = await readJson<Parameters<typeof svc.reports.saveCashCount>[1]>(request);
      return json(await svc.reports.saveCashCount(user!, body ?? {}));
    }

    if (method === 'GET' && path === '/reports/setup') {
      assertRole(user!, 'manager');
      return json(await svc.reports.setupProgress(user!.restaurantId));
    }

    if (method === 'GET' && path === '/reports/tips') {
      assertRole(user!, 'manager');
      const params = request.nextUrl.searchParams;
      const today = new Date().toISOString().slice(0, 10);
      // Default: this month so far.
      return json(await svc.reports.tips(user!.restaurantId, params.get('from') || `${today.slice(0, 8)}01`, params.get('to') || today));
    }

    if (method === 'GET' && path === '/reports/day') {
      assertRole(user!, 'manager');
      return json(await svc.reports.day(user!.restaurantId, request.nextUrl.searchParams.get('date') ?? undefined));
    }

    if (method === 'GET' && path === '/reports/recent') {
      assertRole(user!, 'manager');
      const days = request.nextUrl.searchParams.get('days');
      return json(await svc.reports.recent(user!.restaurantId, days ? Number(days) : 14));
    }

    if (method === 'GET' && path === '/reports/range') {
      assertRole(user!, 'manager');
      const today = new Date().toISOString().slice(0, 10);
      const from = request.nextUrl.searchParams.get('from') || today;
      const to = request.nextUrl.searchParams.get('to') || today;
      return json(await svc.reports.range(user!.restaurantId, from, to));
    }

    if (method === 'GET' && path === '/billing/status') {
      const status = await svc.billing.status(user!.restaurantId);
      // Trial value shown next to the subscribe button; kept out of status() because guards call it per request.
      if (status.status !== 'trialing') return json(status);
      const { servedOrders } = await svc.reports.setupProgress(user!.restaurantId);
      return json({ ...status, ordersServed: servedOrders });
    }

    if (PAYMENTS_ENABLED && method === 'POST' && path === '/billing/portal') {
      assertRole(user!, 'owner');
      throttle(`billing-portal:${user!.id}`, 5, 60);
      return json(await svc.billing.createPortal(user!.restaurantId));
    }

    if (PAYMENTS_ENABLED && method === 'POST' && path === '/billing/checkout') {
      throttle(clientKey(request, 'checkout'), 5, 60);
      assertRole(user!, 'owner');
      const body = await readJson<{ successUrl?: string; cancelUrl?: string; interval?: unknown }>(request);
      const appUrl = process.env.APP_PUBLIC_URL ?? 'http://127.0.0.1:43123';
      return json(
        await svc.billing.createCheckout(
          user!,
          body.successUrl ?? `${appUrl}/app/settings?billing=success`,
          body.cancelUrl ?? `${appUrl}/app/settings?billing=cancelled`,
          body.interval,
        ),
      );
    }

    if (PAYMENTS_ENABLED && method === 'GET' && path === '/billing/mock-confirm') {
      const restaurantId = request.nextUrl.searchParams.get('restaurantId') ?? '';
      const redirect = request.nextUrl.searchParams.get('redirect') || '/';
      if (svc.billing.mockMode && restaurantId) {
        const interval = request.nextUrl.searchParams.get('interval');
        await svc.billing.markActive(restaurantId, {
          provider: 'mock',
          billing_interval: interval === 'yearly' ? 'yearly' : 'monthly',
        });
      }
      const dest = redirect.startsWith('http')
        ? redirect
        : new URL(redirect, request.nextUrl.origin).toString();
      return NextResponse.redirect(dest);
    }

    if (PAYMENTS_ENABLED && method === 'POST' && path === '/billing/webhook/stripe') {
      const signature = request.headers.get('stripe-signature') ?? '';
      const raw = Buffer.from(await request.arrayBuffer());
      return json(await svc.billing.handleStripeEvent(raw, signature));
    }

    if ((PAYMENTS_ENABLED || svc.billing.dodoEnabled) && method === 'POST' && (path === '/billing/webhook/dodo' || path === '/billing/webhook')) {
      const raw = await request.text();
      return json(
        await svc.billing.handleDodoEvent(raw, {
          id: request.headers.get('webhook-id') ?? '',
          timestamp: request.headers.get('webhook-timestamp') ?? '',
          signature: request.headers.get('webhook-signature') ?? '',
        }),
      );
    }

    throw new NotFoundException('Not found');
  } catch (error) {
    return fail(error);
  }
}

function sse(user: AuthenticatedUser, orders: Awaited<ReturnType<typeof getServices>>['orders'], signal: AbortSignal, validateSession: () => Promise<void>) {
  const encoder = new TextEncoder();
  const channel = `orders:${user.restaurantId}`;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let onEvent: ((payload: { type: string; order: unknown }) => void) | undefined;
  let onAbort: (() => void) | undefined;
  let closed = false;
  let sessionCheck: Promise<void> | undefined;
  function cleanup() {
    closed = true;
    if (heartbeat) clearInterval(heartbeat);
    if (onEvent) orders.events.off(channel, onEvent);
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }

  const stream = new ReadableStream({
    start(controller) {
      onAbort = () => {
        if (closed) return;
        cleanup();
        controller.close();
      };
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
      controller.enqueue(encoder.encode(`event: ready\ndata: ${JSON.stringify({ ok: true })}\n\n`));
      const send = async (message: string) => {
        try {
          // A burst can arrive while the current session check is still in flight.
          sessionCheck ??= validateSession().finally(() => { sessionCheck = undefined; });
          await sessionCheck;
          if (!closed) controller.enqueue(encoder.encode(message));
        } catch {
          onAbort?.();
        }
      };
      onEvent = (payload) => {
        void send(`event: order:${payload.type}\ndata: ${JSON.stringify(payload.order)}\n\n`);
      };
      orders.events.on(channel, onEvent);
      heartbeat = setInterval(() => {
        void send(`: ping ${Date.now()}\n\n`);
      }, 15_000);
    },
    cancel: cleanup,
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
