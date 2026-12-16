import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { NextRequest } from 'next/server';
import { AuditService } from '../src/server/audit/audit.service';
import { AuthService } from '../src/server/auth/auth.service';
import { BillingService } from '../src/server/billing/billing.service';
import { DatabaseService } from '../src/server/database/database.service';
import { dispatch } from '../src/server/dispatch';
import { Jwt, userFromToken } from '../src/server/jwt';
import { MenuService } from '../src/server/menu/menu.service';
import { MemoryImageStorage } from '../src/server/menu/image-storage';
import { businessDateFor, OrdersService } from '../src/server/orders/orders.service';
import { ReportsService } from '../src/server/reports/reports.service';
import { isOrderingOpen, RestaurantsService } from '../src/server/restaurants/restaurants.service';
import { TablesService } from '../src/server/tables/tables.service';
import { assertWritableSubscription } from '../src/server/subscription';
import { PAYMENTS_ENABLED } from '../src/lib/payments';
import { tableBillVersion } from '../src/lib/table-bill';
import { MAIL, SITE_DOMAIN, SITE_URL } from '../src/lib/site';
import type { AuthenticatedUser } from '../src/server/common/types';

delete process.env.DATABASE_URL;
process.env.JWT_SECRET = 'test-secret-orderflow-operations';
process.env.PGLITE_PATH = mkdtempSync(join(tmpdir(), 'orderflow-test-'));

const db = new DatabaseService();
const audit = new AuditService(db);
const jwt = new Jwt();
const auth = new AuthService(db, jwt, audit);
const restaurants = new RestaurantsService(db, audit);
const menu = new MenuService(db, audit);
const tables = new TablesService(db, audit);
const orders = new OrdersService(db, audit, restaurants);
const reports = new ReportsService(db, restaurants);
const billing = new BillingService(db, audit);

let owner: AuthenticatedUser;
let token: string;
let slug: string;
let tableId: string;
let qrToken: string;
let fishId: string;
let extraId: string;
let lemonadeId: string;

before(async () => {
  await db.init();
});

after(async () => {
  await db.close();
});

describe('site identity', () => {
  test('public domain and mailboxes are ordernflow.com', () => {
    assert.equal(SITE_DOMAIN, 'ordernflow.com');
    assert.equal(SITE_URL, 'https://www.ordernflow.com');
    assert.equal(MAIL.hello, 'hello@ordernflow.com');
    assert.equal(MAIL.privacy, 'hello@ordernflow.com');
    assert.equal(MAIL.security, 'hello@ordernflow.com');
  });

  test('paid checkout stays off until a gateway is wired', () => {
    assert.equal(PAYMENTS_ENABLED, false);
  });
});

describe('auth', () => {
  test('signup creates a GB venue with tables and a usable JWT', async () => {
    const res = await auth.signup({
      email: 'owner@harbour.test',
      password: 'correct-horse',
      fullName: 'Alex Owner',
      restaurantName: 'Harbour Test Kitchen',
      countryCode: 'GB',
    });
    token = res.token;
    owner = res.user;
    const venue = await restaurants.findById(owner.restaurantId);
    slug = venue.slug;
    assert.equal(owner.role, 'owner');
    assert.ok(token.length > 20);
    assert.equal(venue.currency, 'GBP');
    assert.equal(venue.taxInclusive, true);
    const dining = await tables.list(owner.restaurantId);
    assert.equal(dining.length, 8);
    tableId = dining[0].id;
    qrToken = dining[0].qrToken;
  });

  test('duplicate email is rejected', async () => {
    await assert.rejects(
      () =>
        auth.signup({
          email: 'owner@harbour.test',
          password: 'other',
          fullName: 'Other',
          restaurantName: 'Copy',
          countryCode: 'US',
        }),
      /already exists/,
    );
  });

  test('login succeeds with the same password and fails with a wrong one', async () => {
    const ok = await auth.login('owner@harbour.test', 'correct-horse');
    assert.equal(ok.user.id, owner.id);
    await assert.rejects(() => auth.login('owner@harbour.test', 'nope'), /Invalid email/);
  });

  test('owner can add kitchen staff who can log in', async () => {
    const staff = await auth.createStaff(owner, {
      email: 'pass@harbour.test',
      password: 'pass-word-9',
      fullName: 'Kim Pass',
      role: 'kitchen',
    });
    assert.equal(staff.role, 'kitchen');
    const session = await auth.login('pass@harbour.test', 'pass-word-9');
    assert.equal(session.user.role, 'kitchen');
    const listed = await auth.listStaff(owner.restaurantId);
    assert.ok(listed.some((row) => row.email === 'pass@harbour.test'));
  });
});

describe('menu, tables, QR', () => {
  test('a duplicate table number returns a conflict the UI can display', async () => {
    await assert.rejects(() => tables.create(owner, { tableNumber: 1 }), {
      status: 409,
      message: 'Table 1 already exists. Choose a different number.',
    });
  });

  test('invalid table payloads are rejected before writing', async () => {
    for (const payload of [null, {}, { tableNumber: 1.5 }, { tableNumber: 0 }, { tableNumber: 2147483648 }, { tableNumber: 30, area: 4 }]) {
      await assert.rejects(() => tables.create(owner, payload), { status: 400 });
    }
  });

  test('area management preserves the QR through edits and deactivate/reactivate', async () => {
    const created = await tables.create(owner, { tableNumber: 30, label: ' Window ', area: ' Patio ' });
    assert.equal(created.label, 'Window');
    assert.equal(created.area, 'Patio');
    await assert.rejects(() => tables.update(owner, created.id, { tableNumber: 1 }), { status: 409 });
    const moved = await tables.update(owner, created.id, { tableNumber: 31, label: '', area: 'Main Hall' });
    assert.equal(moved.label, null);
    assert.equal(moved.area, 'Main Hall');
    assert.equal(moved.qrToken, created.qrToken);
    assert.equal((await tables.findByToken(slug, created.qrToken))?.tableNumber, 31);
    await tables.update(owner, created.id, { isActive: false });
    assert.equal(await tables.findByToken(slug, created.qrToken), null);
    const reactivated = await tables.update(owner, created.id, { isActive: true, area: null });
    assert.equal(reactivated.area, null);
    assert.equal((await tables.findByToken(slug, created.qrToken))?.tableId, created.id);
  });

  test('paste-import builds categories and prices in minor units', async () => {
    const result = await menu.importFromText(
      owner,
      `Mains:\nFish pie 16.50\nDrinks:\nLemonade 3.5`,
    );
    assert.equal(result.items, 2);
    const full = await menu.getMenu(owner.restaurantId);
    assert.equal(full.categories.length, 2);
    const fish = full.items.find((i) => i.name === 'Fish pie');
    const lemonade = full.items.find((i) => i.name === 'Lemonade');
    assert.ok(fish && lemonade);
    assert.equal(fish.priceMinor, 1650);
    assert.equal(lemonade.priceMinor, 350);
    fishId = fish.id;
    lemonadeId = lemonade.id;
  });

  test('modifier can be added and 86 hides the item from the guest menu', async () => {
    const extra = await menu.addModifier(owner, fishId, {
      name: 'Extra mash',
      priceAdjustmentMinor: 150,
    });
    extraId = extra.id;
    await menu.updateItem(owner, lemonadeId, { isAvailable: false, unavailableReason: '86' });
    const guestMenu = await menu.getPublicMenu(owner.restaurantId);
    assert.ok(guestMenu.items.some((i) => i.id === fishId));
    assert.ok(!guestMenu.items.some((i) => i.id === lemonadeId));
  });

  test('QR token resolves the table; rotate invalidates the old token', async () => {
    const hit = await tables.findByToken(slug, qrToken);
    assert.ok(hit);
    assert.equal(hit.tableId, tableId);
    const rotated = await tables.rotateToken(owner, tableId);
    assert.notEqual(rotated.qrToken, qrToken);
    const stale = await tables.findByToken(slug, qrToken);
    assert.equal(stale, null);
    qrToken = rotated.qrToken;
    const fresh = await tables.findByToken(slug, qrToken);
    assert.ok(fresh);
  });

  test('venue settings save name and phone', async () => {
    const updated = await restaurants.update(owner, {
      name: 'Harbour & Test',
      phone: '+44 20 0000 0000',
    });
    assert.equal(updated.name, 'Harbour & Test');
    assert.equal(updated.phone, '+44 20 0000 0000');
  });
});

describe('guest order → kitchen → reports', () => {
  test('guest QR order prices fish plus modifier VAT-inclusive', async () => {
    const order = await orders.createGuestOrder({
      restaurantId: owner.restaurantId,
      tableId,
      clientRef: 'guest-1',
      customerLabel: 'Table 1',
      note: 'No peas',
      lines: [{ menuItemId: fishId, quantity: 1, modifierIds: [extraId], note: 'Crispy top' }],
    });
    assert.equal(order.status, 'new');
    assert.equal(order.totalMinor, 1800);
    assert.equal(order.subtotalMinor + order.taxMinor, order.totalMinor);
    assert.equal(order.items.length, 1);
    assert.equal(order.items[0].modifiers[0].name, 'Extra mash');
  });

  test('same clientRef is idempotent', async () => {
    const again = await orders.createGuestOrder({
      restaurantId: owner.restaurantId,
      tableId,
      clientRef: 'guest-1',
      lines: [{ menuItemId: fishId, quantity: 9 }],
    });
    assert.equal(again.items[0].quantity, 1);
  });

  test('a failed database transaction rolls back all writes', async () => {
    await assert.rejects(() => db.transaction(async (tx) => {
      await tx.query('insert into order_counters (restaurant_id, business_date, last_number) values ($1, $2, $3)',
        [owner.restaurantId, '2099-01-01', 9]);
      throw new Error('simulate insert failure');
    }), /simulate insert failure/);
    const row = await db.one('select last_number from order_counters where restaurant_id = $1 and business_date = $2',
      [owner.restaurantId, '2099-01-01']);
    assert.equal(row, null);
  });

  test('86d item cannot be ordered', async () => {
    await assert.rejects(
      () =>
        orders.createGuestOrder({
          restaurantId: owner.restaurantId,
          tableId,
          clientRef: 'guest-86',
          lines: [{ menuItemId: lemonadeId, quantity: 1 }],
        }),
      /no longer available/,
    );
  });

  test('kitchen can walk new → served and line items pending → ready', async () => {
    const open = await orders.list(owner.restaurantId, { activeOnly: true });
    assert.equal(open.length, 1);
    const id = open[0].id;
    await orders.setStatus(owner, id, 'accepted');
    await orders.setStatus(owner, id, 'preparing');
    const withItem = await orders.setItemStatus(owner, id, open[0].items[0].id, 'preparing');
    await orders.setItemStatus(owner, id, withItem.items[0].id, 'ready');
    await orders.setStatus(owner, id, 'ready');
    const served = await orders.setStatus(owner, id, 'served');
    assert.equal(served.status, 'served');
    const recalled = await orders.recall(owner, id);
    assert.equal(recalled.status, 'ready');
    assert.equal((await orders.list(owner.restaurantId, { activeOnly: true })).length, 1);
    await orders.setStatus(owner, id, 'served');
    const stillOpen = await orders.list(owner.restaurantId, { activeOnly: true });
    assert.equal(stillOpen.length, 0);
  });

  test('illegal status jump is rejected', async () => {
    const extra = await orders.createGuestOrder({
      restaurantId: owner.restaurantId,
      tableId,
      clientRef: 'guest-2',
      lines: [{ menuItemId: fishId, quantity: 1 }],
    });
    await assert.rejects(() => orders.setStatus(owner, extra.id, 'served'), /Cannot move/);
    await orders.setStatus(owner, extra.id, 'cancelled', 'guest left');
  });

  test('day report counts the served ticket and ignores cancelled', async () => {
    const day = await reports.day(owner.restaurantId);
    assert.equal(day.orderCount, 1);
    assert.equal(day.grossMinor, 1800);
    assert.equal(day.cancelled.count, 1);
    assert.equal(day.topItems[0].name, 'Fish pie');
    assert.equal(day.currency, 'GBP');
  });

  test('staff can create a takeaway with a pickup token and no table', async () => {
    const takeaway = await orders.createStaffOrder(owner, {
      restaurantId: owner.restaurantId,
      fulfillmentType: 'takeaway',
      clientRef: 'takeaway-alex',
      customerLabel: 'Alex',
      lines: [{ menuItemId: fishId, quantity: 1 }],
    });
    assert.equal(takeaway.fulfillmentType, 'takeaway');
    assert.equal(takeaway.tableId, null);
    assert.equal(takeaway.customerLabel, 'Alex');
    assert.ok(takeaway.orderNumber > 0);
    await orders.setStatus(owner, takeaway.id, 'cancelled', 'test cleanup');
  });

  test('takeaway requires a pickup name', async () => {
    await assert.rejects(() => orders.createStaffOrder(owner, {
      restaurantId: owner.restaurantId,
      fulfillmentType: 'takeaway',
      clientRef: 'takeaway-no-name',
      lines: [{ menuItemId: fishId, quantity: 1 }],
    }), /customer name/i);
  });

  test('venue can pause guest orders while staff can still take them', async () => {
    await restaurants.update(owner, { orderingPaused: true });
    const existing = await orders.createGuestOrder({
      restaurantId: owner.restaurantId, tableId, clientRef: 'guest-1',
      lines: [{ menuItemId: fishId, quantity: 1 }],
    });
    assert.equal(existing.items[0].quantity, 1);
    await assert.rejects(() => orders.createGuestOrder({
      restaurantId: owner.restaurantId, tableId, clientRef: 'paused-guest',
      lines: [{ menuItemId: fishId, quantity: 1 }],
    }), /not taking QR orders/);
    const staffOrder = await orders.createStaffOrder(owner, {
      restaurantId: owner.restaurantId, tableId, clientRef: 'paused-staff',
      lines: [{ menuItemId: fishId, quantity: 1 }],
    });
    assert.equal(staffOrder.status, 'new');
    await restaurants.update(owner, { orderingPaused: false });
  });

  test('opening hours use venue local time and support overnight service', () => {
    const hours = { orderingPaused: false, openingTime: '18:00', closingTime: '02:00', timezone: 'UTC' };
    assert.equal(isOrderingOpen(hours, new Date('2026-11-24T23:00:00Z')), true);
    assert.equal(isOrderingOpen(hours, new Date('2026-11-25T01:30:00Z')), true);
    assert.equal(isOrderingOpen(hours, new Date('2026-11-25T10:00:00Z')), false);
  });

  test('active boards keep older open tickets beyond the history limit', async () => {
    const [older, newer] = await Promise.all(['queue-first', 'queue-second'].map((clientRef) =>
      orders.createStaffOrder(owner, {
        restaurantId: owner.restaurantId, tableId, clientRef,
        lines: [{ menuItemId: fishId, quantity: 1 }],
      }),
    ));
    const active = await orders.list(owner.restaurantId, { activeOnly: true, limit: 1 });
    assert.ok(active.some((ticket) => ticket.id === older.id));
    assert.ok(active.some((ticket) => ticket.id === newer.id));
    assert.equal((await orders.list(owner.restaurantId, { limit: 1 })).length, 1);
  });

  test('concurrent acceptance and rejection cannot both commit', async () => {
    const ticket = await orders.createStaffOrder(owner, {
      restaurantId: owner.restaurantId, tableId, clientRef: 'concurrent-ack',
      lines: [{ menuItemId: fishId, quantity: 1 }],
    });
    const results = await Promise.allSettled([
      orders.setStatus(owner, ticket.id, 'accepted'),
      orders.setStatus(owner, ticket.id, 'cancelled', 'Kitchen closed'),
    ]);
    const accepted = results.filter((result) => result.status === 'fulfilled');
    assert.equal(accepted.length, 1);
    assert.equal((await orders.findById(owner.restaurantId, ticket.id)).status, accepted[0].value.status);
  });
});

describe('tenants and billing gate', () => {
  test('second venue cannot read the first venue order or menu', async () => {
    const other = await auth.signup({
      email: 'other@venue.test',
      password: 'other-pass-1',
      fullName: 'Other Owner',
      restaurantName: 'Other Room',
      countryCode: 'US',
      taxRegion: 'TX',
    });
    const otherVenue = await restaurants.findById(other.user.restaurantId);
    assert.equal(otherVenue.currency, 'USD');
    const stolenMenu = await menu.getMenu(other.user.restaurantId);
    assert.equal(stolenMenu.items.length, 0);
    const firstOrders = await orders.list(owner.restaurantId, { limit: 5 });
    assert.ok(firstOrders.length > 0);
    await assert.rejects(
      () => orders.findById(other.user.restaurantId, firstOrders[0].id),
      /not found/i,
    );
  });

  test('expired trial does not block writes while payments are off', async () => {
    await db.query(
      `update subscriptions set trial_ends_at = $2, status = 'trialing' where restaurant_id = $1`,
      [owner.restaurantId, new Date(Date.now() - 86400000).toISOString()],
    );
    const status = await billing.status(owner.restaurantId);
    assert.equal(status.accessBlocked, false);
    await assertWritableSubscription(billing, owner.restaurantId);
    const dining = await tables.list(owner.restaurantId);
    const stillWorks = await orders.createGuestOrder({
      restaurantId: owner.restaurantId,
      tableId: dining[0].id,
      clientRef: 'after-trial',
      lines: [{ menuItemId: fishId, quantity: 1 }],
    });
    assert.equal(stillWorks.status, 'new');
  });
});

describe('password management', () => {
  test('user can change password and reset forgotten password via token', async () => {
    const res = await auth.signup({
      email: 'pw-reset@venue.test',
      password: 'initial-password',
      fullName: 'Reset User',
      restaurantName: 'Reset Room',
      countryCode: 'US',
      taxRegion: 'NYC',
    });

    await assert.rejects(
      () => auth.changePassword(res.user, 'wrong-pass', 'new-password-1'),
      /incorrect/i,
    );

    await auth.changePassword(res.user, 'initial-password', 'changed-password-1');
    await auth.login('pw-reset@venue.test', 'changed-password-1');

    const req = await auth.requestPasswordReset('pw-reset@venue.test');
    assert.equal(req.ok, true);
    assert.ok(req.devResetUrl);
    const token = new URL(req.devResetUrl!).searchParams.get('token')!;
    const attempts = await Promise.allSettled([
      auth.resetPassword(token, 'final-password-2'),
      auth.resetPassword(token, 'final-password-2'),
    ]);
    assert.equal(attempts.filter((result) => result.status === 'fulfilled').length, 1);
    await auth.login('pw-reset@venue.test', 'final-password-2');
    await assert.rejects(() => auth.resetPassword(token, 'reused-token-3'), /invalid|expired/i);
  });
});

describe('live shift corrections and payments', () => {
  test('disabling and re-enabling staff never restores previously issued sessions', async () => {
    const email = 'shift-revocation@venue.test';
    const staff = await auth.createStaff(owner, { email, password: 'staff-password', fullName: 'Shift Staff', role: 'staff' });
    const original = await userFromToken((await auth.login(email, 'staff-password')).token);
    assert.equal(await auth.sessionIsCurrent(staff.id, owner.restaurantId, original.sessionVersion), true);
    await auth.setStaffActive(owner, staff.id, false);
    await assert.rejects(() => auth.login(email, 'staff-password'), /invalid/i);
    await auth.setStaffActive(owner, staff.id, true);
    assert.equal(await auth.sessionIsCurrent(staff.id, owner.restaurantId, original.sessionVersion), false);
    const current = await userFromToken((await auth.login(email, 'staff-password')).token);
    assert.equal(await auth.sessionIsCurrent(staff.id, owner.restaurantId, current.sessionVersion), true);
  });

  test('corrections update kitchen readiness and prevent duplicate external payments', async () => {
    const ticket = await orders.createStaffOrder(owner, {
      restaurantId: owner.restaurantId, tableId, clientRef: randomUUID(),
      lines: [{ menuItemId: fishId, quantity: 1 }],
    });
    await orders.setStatus(owner, ticket.id, 'accepted');
    const preparing = await orders.setStatus(owner, ticket.id, 'preparing');
    await assert.rejects(() => orders.setStatus(owner, ticket.id, 'ready'), /remaining items/);
    await orders.setStatus(owner, ticket.id, 'ready', undefined, true, new Date(preparing.updatedAt).toISOString());
    const itemId = randomUUID();
    const added = await orders.addItem(owner, ticket.id, { menuItemId: fishId, quantity: 1 }, itemId, 'Guest added another');
    assert.equal(added.status, 'preparing');
    assert.equal(added.totalMinor, ticket.totalMinor * 2);
    assert.equal(added.items.find((item) => item.id === itemId)?.status, 'pending');
    assert.match(added.correctionSummary ?? '', /Guest added another/);
    await assert.rejects(() => orders.addItem(owner, ticket.id, { menuItemId: fishId, quantity: 1 }, itemId, 'Retry'), /already been added/);
    const corrected = await orders.correctItem(owner, ticket.id, itemId, { quantity: 0, expectedQuantity: 1, reason: 'Guest changed mind' });
    assert.equal(corrected.items.length, 1);
    assert.equal(corrected.totalMinor, ticket.totalMinor);
    assert.match(corrected.correctionSummary ?? '', /Guest added another[\s\S]*Guest changed mind/);
    await assert.rejects(() => orders.acknowledgeCorrections(owner, ticket.id, added.correctionSummary), /ticket changed/i);
    const acknowledged = await orders.acknowledgeCorrections(owner, ticket.id, corrected.correctionSummary);
    assert.equal(acknowledged.correctionSummary, null);
    await assert.rejects(() => orders.recordPayment(owner, ticket.id, 'cash', added.totalMinor), /ticket has changed/i);

    const payments = await Promise.allSettled([
      orders.recordPayment(owner, ticket.id, 'cash', corrected.totalMinor),
      orders.recordPayment(owner, ticket.id, 'upi', corrected.totalMinor),
    ]);
    assert.equal(payments.filter((result) => result.status === 'fulfilled').length, 1);
    const paid = await orders.findById(owner.restaurantId, ticket.id);
    assert.equal(paid.paidMinor, corrected.totalMinor);
    await assert.rejects(() => orders.setStatus(owner, ticket.id, 'cancelled'), /payment reversal/);
    const date = businessDateFor(new Date(), (await restaurants.findById(owner.restaurantId)).timezone);
    assert.equal((await reports.range(owner.restaurantId, date, date)).collectedMinor, paid.paidMinor);
    const reversed = await orders.reversePayment(owner, ticket.id, 'Incorrect cash entry', new Date(paid.updatedAt).toISOString());
    assert.equal(reversed.paidMinor, 0);
    assert.equal((await reports.range(owner.restaurantId, date, date)).collectedMinor, 0);
    const ledger = (await reports.range(owner.restaurantId, date, date)).paymentsByMethod;
    assert.equal(ledger[0].reversedMinor, paid.paidMinor);
  });
});

test('required modifier groups validate QR, staff and ticket additions while preserving selected option IDs on edit', async () => {
  const latte = await menu.createItem(owner, { name: 'Modifier test latte', priceMinor: 400 });
  const { id: groupId } = await menu.saveModifierGroup(owner, latte.id, {
    name: 'Size', minChoices: 1, maxChoices: 1,
    options: [{ name: 'Regular', priceAdjustmentMinor: 0 }, { name: 'Large', priceAdjustmentMinor: 100 }],
  });
  const item = (await menu.getPublicMenu(owner.restaurantId)).items.find((entry) => entry.id === latte.id)!;
  assert.equal(item.modifierGroups?.[0].id, groupId);
  const large = item.modifiers.find((option) => option.name === 'Large')!;
  const regular = item.modifiers.find((option) => option.name === 'Regular')!;
  const order = (modifierIds: string[]) => ({
    restaurantId: owner.restaurantId, tableId, clientRef: randomUUID(),
    lines: [{ menuItemId: latte.id, quantity: 1, modifierIds }],
  });
  await assert.rejects(() => orders.createGuestOrder(order([])), /Size: choose at least 1/);
  await assert.rejects(() => orders.createStaffOrder(owner, order([large.id, regular.id])), /Size: choose up to 1/);
  const valid = await orders.createStaffOrder(owner, order([large.id]));
  assert.equal(valid.items[0].lineTotalMinor, 500);
  await assert.rejects(() => orders.addItem(owner, valid.id, order([]).lines[0], randomUUID(), 'One more'), /Size: choose at least 1/);
  await menu.saveModifierGroup(owner, latte.id, {
    name: 'Size', minChoices: 1, maxChoices: 1,
    options: [{ id: large.id, name: 'Large', priceAdjustmentMinor: 120 }],
  }, groupId);
  const added = await orders.addItem(owner, valid.id, order([large.id]).lines[0], randomUUID(), 'One more');
  assert.deepEqual(added.items.map((line) => line.lineTotalMinor).sort(), [500, 520]);
  await assert.rejects(() => orders.createStaffOrder(owner, order([regular.id])), /no longer available/);
});

describe('business locations', () => {
  test('switches the same owner between separate branches and keeps staff, QR codes and billing scoped', async () => {
    const root = await auth.signup({
      email: 'ss-owner@example.test', password: 'ss-password-1', fullName: 'SS Owner',
      restaurantName: 'SS Cafe Marina', countryCode: 'AE',
    });
    const marina = await userFromToken(root.token);
    const marinaVenue = await restaurants.findById(marina.restaurantId);
    const [marinaTable] = await tables.list(marina.restaurantId);
    const branch = await auth.createLocation(marina, { name: 'SS Cafe JLT', countryCode: 'AE' });
    const switched = await auth.switchLocation(marina, branch.id);
    const jlt = await userFromToken(switched.token);
    assert.equal(jlt.id, marina.id);
    assert.equal(jlt.restaurantId, branch.id);
    assert.equal(jlt.expiresAt, marina.expiresAt);
    assert.deepEqual((await auth.listLocations(jlt)).map(({ id }) => id), [branch.id, marina.restaurantId]);
    assert.equal((await auth.switchLocation(jlt, marina.restaurantId)).user.restaurantId, marina.restaurantId);
    await assert.rejects(() => auth.switchLocation(jlt, owner.restaurantId), /location not found/i);
    await assert.rejects(() => auth.createLocation(jlt, { name: 'SS Cafe JLT', countryCode: 'AE' }), /already has a location/i);

    const jltVenue = await restaurants.findById(jlt.restaurantId);
    const [jltTable] = await tables.list(jlt.restaurantId);
    assert.equal(jltVenue.currency, 'AED');
    assert.notEqual(jltTable.qrToken, marinaTable.qrToken);
    assert.equal((await tables.findByToken(marinaVenue.slug, marinaTable.qrToken))?.restaurantId, marina.restaurantId);
    assert.equal(await tables.findByToken(jltVenue.slug, marinaTable.qrToken), null);

    const category = await menu.createCategory(jlt, 'Coffee');
    const coffee = await menu.createItem(jlt, { categoryId: category.id, name: 'Latte', priceMinor: 1200 });
    const ticket = await orders.createGuestOrder({
      restaurantId: jlt.restaurantId, tableId: jltTable.id, clientRef: randomUUID(),
      lines: [{ menuItemId: coffee.id, quantity: 1 }],
    });
    assert.equal((await orders.findById(jlt.restaurantId, ticket.id)).id, ticket.id);
    await assert.rejects(() => orders.findById(marina.restaurantId, ticket.id), /not found/i);
    assert.equal((await menu.getPublicMenu(marina.restaurantId)).items.length, 0);

    const staff = await auth.createStaff(jlt, {
      email: 'ss-jlt-staff@example.test', password: 'ss-password-2', fullName: 'JLT Staff', role: 'manager',
    });
    const staffSession = await userFromToken((await auth.login(staff.email, 'ss-password-2')).token);
    assert.equal(staffSession.restaurantId, jlt.restaurantId);
    assert.equal(await auth.sessionIsCurrent(staffSession.id, marina.restaurantId, staffSession.sessionVersion), false);
    await assert.rejects(() => auth.switchLocation(staffSession, marina.restaurantId), /location not found/i);
    await assert.rejects(() => auth.createLocation(staffSession, { name: 'Staff branch', countryCode: 'AE' }), /business owner/i);

    await billing.markActive(jlt.restaurantId, { provider: 'mock', billing_interval: 'yearly' });
    assert.equal((await billing.status(jlt.restaurantId)).priceLabel, 'US$290 / year');
    assert.equal((await billing.status(marina.restaurantId)).status, 'trialing');
    const changed = await auth.changePassword(jlt, 'ss-password-1', 'ss-password-3');
    assert.equal(changed.user.restaurantId, jlt.restaurantId);
    assert.equal(await auth.sessionIsCurrent(jlt.id, jlt.restaurantId, jlt.sessionVersion), false);
    assert.equal(await auth.sessionIsCurrent(marina.id, marina.restaurantId, marina.sessionVersion), false);
  });
});

test('a table bill groups QR and staff tickets and settles only the reviewed balance once', async () => {
  const signup = await auth.signup({
    email: 'bill-owner@example.test', password: 'bill-test-password', fullName: 'Bill Owner',
    restaurantName: 'Bill Venue', countryCode: 'GB',
  });
  const actor = await userFromToken(signup.token);
  const restaurantId = actor.restaurantId;
  const [table] = await tables.list(restaurantId);
  const category = await menu.createCategory(actor, 'Coffee');
  const item = await menu.createItem(actor, { categoryId: category.id, name: 'Flat white', priceMinor: 400 });
  await menu.updateItem(actor, item.id, { prepStation: ' Bar ' });
  const base = { restaurantId, tableId: table.id, lines: [{ menuItemId: item.id, quantity: 1 }] };
  const qrRequest = { ...base, clientRef: 'bill-qr-first' };
  const [qr, staff] = await Promise.all([
    orders.createGuestOrder(qrRequest),
    orders.createStaffOrder(actor, { ...base, clientRef: 'bill-staff-second' }),
  ]);
  const sessionId = qr.tableSessionId!;
  assert.ok(sessionId);
  assert.equal(staff.tableSessionId, sessionId);
  assert.equal(qr.items[0].prepStation, 'Bar');
  await menu.updateItem(actor, item.id, { prepStation: 'Kitchen' });
  assert.equal((await orders.findById(restaurantId, qr.id)).items[0].prepStation, 'Bar');
  await assert.rejects(() => orders.closeTableBill(actor, sessionId, tableBillVersion([qr, staff]), 'cash'), /Finish serving/);
  await assert.rejects(() => orders.closeTableBill(owner, sessionId, tableBillVersion([qr, staff]), 'cash'), /not found/);

  for (const ticket of [qr, staff]) {
    await orders.setStatus(actor, ticket.id, 'accepted');
    const preparing = await orders.setStatus(actor, ticket.id, 'preparing');
    await orders.setStatus(actor, ticket.id, 'ready', undefined, true, new Date(preparing.updatedAt).toISOString());
    await orders.setStatus(actor, ticket.id, 'served');
  }
  await assert.rejects(() => orders.closeTableBill(actor, sessionId, tableBillVersion([qr, staff]), 'cash'), /bill changed/);
  const snapshot = await orders.list(restaurantId, { includeOpenBills: true });
  assert.ok(snapshot.every((order) => order.items[0].prepStation === 'Bar'));
  const version = tableBillVersion(snapshot);
  const split = { method: 'upi', amountMinor: 250 };
  await assert.rejects(() => orders.closeTableBill(actor, sessionId, version, 'cash', { ...split, amountMinor: 800 }), /less than the balance/);
  const outcomes = await Promise.allSettled([
    orders.closeTableBill(actor, sessionId, version, 'cash', split),
    orders.closeTableBill(actor, sessionId, version, 'cash', split),
  ]);
  assert.equal(outcomes.filter((outcome) => outcome.status === 'fulfilled').length, 1);
  const settled = await orders.list(restaurantId, { includeOpenBills: true });
  assert.ok(settled.every((order) => order.tableSessionClosedAt && order.paidMinor === 400));
  const date = await orders.currentBusinessDate(restaurantId);
  const report = await reports.range(restaurantId, date, date);
  assert.equal(report.collectedMinor, 800);
  assert.deepEqual(report.paymentsByMethod.map(({ method, netMinor }) => [method, netMinor]), [['cash', 550], ['upi', 250]]);
  const splitTicket = await db.one<{ id: string }>('select order_id as id from payments where restaurant_id = $1 and method = $2', [restaurantId, 'upi']);
  const ticket = settled.find((order) => order.id === splitTicket?.id)!;
  await orders.reversePayment(actor, ticket.id, 'Guest payment refunded', new Date(ticket.updatedAt).toISOString());
  assert.equal((await reports.range(restaurantId, date, date)).collectedMinor, 400);
  await assert.rejects(() => orders.recall(actor, qr.id), /no longer available/);
  assert.equal((await orders.createGuestOrder(qrRequest)).id, qr.id);
  const next = await orders.createGuestOrder({ ...base, clientRef: 'bill-next-party' });
  assert.notEqual(next.tableSessionId, sessionId);
  assert.equal(next.items[0].prepStation, 'Kitchen');
});

test('guest bill access follows each browser and closes with its table session', async (t) => {
  const processState = globalThis as typeof globalThis & { orderflowDb?: DatabaseService };
  const previousDb = processState.orderflowDb;
  processState.orderflowDb = db;
  t.after(() => { processState.orderflowDb = previousDb; });

  const { user } = await auth.signup({
    email: 'private-bill@example.test', password: 'private-bill-password', fullName: 'Private Bill Owner',
    restaurantName: 'Private Bill Venue', countryCode: 'GB',
  });
  const venue = await restaurants.findById(user.restaurantId);
  const [table, otherTable] = await tables.list(venue.id);
  const category = await menu.createCategory(user, 'Coffee');
  const item = await menu.createItem(user, { categoryId: category.id, name: 'Flat white', priceMinor: 400 });
  const path = `/public/venues/${venue.slug}/tables/${table.qrToken}`;
  const lines = [{ menuItemId: item.id, quantity: 1 }];
  const guestKey = randomUUID();
  const otherKey = randomUUID();

  const request = (route: string, key?: string, data?: unknown, address = '192.0.2.1') => {
    const req = new NextRequest(`http://localhost/api${route}`, {
      method: data === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': address, ...(key ? { 'x-guest-bill-key': key } : {}) },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    return dispatch(req, req.nextUrl.pathname.slice(5).split('/'));
  };
  const order = (key: string, clientRef: string, address?: string, expectedTotalMinor = 400) =>
    request(`${path}/orders`, key, { clientRef, lines, expectedTotalMinor }, address);
  const readBill = (key?: string) => request(`${path}/bill`, key);

  assert.equal((await readBill()).status, 401);
  assert.equal((await readBill('malformed')).status, 400);
  const first = await order(guestKey, 'private-first');
  const second = await order(guestKey, 'private-second');
  const other = await order(otherKey, 'private-other');
  for (const response of [first, second, other]) assert.equal(response.status, 200);
  const [firstTicket, secondTicket, otherTicket] = await Promise.all([first.json(), second.json(), other.json()]);
  const staffTicket = await orders.createStaffOrder(user, { restaurantId: venue.id, tableId: table.id, clientRef: 'private-staff', lines });
  const billResponse = await readBill(guestKey);
  assert.equal(billResponse.headers.get('cache-control'), 'private, no-store');
  const bill = await billResponse.json();
  assert.equal(bill.balanceDueMinor, 800);
  assert.deepEqual(new Set(bill.tickets.map((ticket: { id: string }) => ticket.id)), new Set([firstTicket.id, secondTicket.id]));
  assert.deepEqual((await (await readBill(otherKey)).json()).tickets.map((ticket: { id: string }) => ticket.id), [otherTicket.id]);
  assert.equal(await (await readBill(randomUUID())).json(), null);
  assert.equal(await (await request(`/public/venues/${venue.slug}/tables/${otherTable.qrToken}/bill`, guestKey)).json(), null);

  const limitedAddress = '192.0.2.2';
  for (let i = 0; i < 24; i++) {
    assert.equal((await order(guestKey, `wrong-price-${i}`, limitedAddress, 999)).status, 409);
  }
  assert.equal((await order(guestKey, 'limited-new', limitedAddress)).status, 429);
  assert.equal((await (await order(guestKey, 'private-first', limitedAddress)).json()).id, firstTicket.id);

  const sessionId = staffTicket.tableSessionId!;
  const tickets = await orders.list(venue.id, { tableSessionId: sessionId });
  assert.equal(tickets.length, 4);
  for (const ticket of tickets) await orders.setStatus(user, ticket.id, 'cancelled', 'End practice order');
  const cancelled = await orders.list(venue.id, { tableSessionId: sessionId });
  await orders.closeTableBill(user, sessionId, tableBillVersion(cancelled), null);
  assert.equal((await order(randomUUID(), 'new-party')).status, 200);
  assert.equal(await (await readBill(guestKey)).json(), null);
  assert.equal(await (await readBill(otherKey)).json(), null);
});

test('weekly guest hours persist and handle split shifts, overnight service, and closures', async () => {
  const venue = await auth.signup({
    email: 'schedule-owner@example.test', password: 'hours-test-password', fullName: 'Schedule Owner',
    restaurantName: 'Schedule Cafe', countryCode: 'GB',
  });
  const weekly = [[], [{ opens: '09:00', closes: '13:00' }, { opens: '18:00', closes: '02:00' }], [], [], [], [], []];
  const orderingSchedule = { weekly, closedDates: ['2026-12-14'] };
  const saved = await restaurants.update(venue.user, { orderingSchedule });
  assert.deepEqual(saved.orderingSchedule, orderingSchedule);
  for (const [time, open] of [
    ['2026-12-07T10:00:00Z', true], ['2026-12-07T15:00:00Z', false], ['2026-12-08T01:00:00Z', true],
    ['2026-12-08T02:00:00Z', false], ['2026-12-14T10:00:00Z', false], ['2026-12-15T01:00:00Z', false],
  ] as const) assert.equal(isOrderingOpen(saved, new Date(time)), open, time);
  const fixedHours = { ...saved, openingTime: '18:00', closingTime: '02:00', orderingSchedule: { ...orderingSchedule, weekly: null } };
  assert.equal(isOrderingOpen(fixedHours, new Date('2026-12-15T01:00:00Z')), false);
});

test('expired paid access blocks new tickets and still lets staff settle existing orders', { skip: !PAYMENTS_ENABLED }, async (t) => {
  const processState = globalThis as typeof globalThis & { orderflowDb?: DatabaseService };
  const previousDb = processState.orderflowDb;
  processState.orderflowDb = db;
  t.after(() => { processState.orderflowDb = previousDb; });
  const venue = await auth.signup({
    email: 'expired-owner@example.test', password: 'expired-test-password', fullName: 'Service Owner',
    restaurantName: 'Service Cafe', countryCode: 'GB',
  });
  const category = await menu.createCategory(venue.user, 'Food');
  const item = await menu.createItem(venue.user, { name: 'Toast', priceMinor: 500, categoryId: category.id });
  const send = (path: string, method: string, body: unknown) => dispatch(new NextRequest(`http://localhost/api${path}`, {
    method, headers: { authorization: `Bearer ${venue.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }), path.slice(1).split('/'));
  const input = { clientRef: randomUUID(), fulfillmentType: 'takeaway', customerLabel: 'Sam', lines: [{ menuItemId: item.id, quantity: 1 }] };
  const original = await send('/orders', 'POST', input);
  assert.equal(original.status, 200);
  const order = await original.json();
  await db.query("update subscriptions set trial_ends_at = now() - interval '1 day' where restaurant_id = $1", [venue.user.restaurantId]);

  assert.equal((await send('/orders', 'POST', { ...input, clientRef: randomUUID() })).status, 402);
  assert.equal((await (await send('/orders', 'POST', input)).json()).id, order.id);
  let updatedAt = order.updatedAt;
  for (const status of ['accepted', 'preparing', 'ready', 'served']) {
    const response = await send(`/orders/${order.id}/status`, 'PATCH', { status, completeItems: status === 'ready', expectedUpdatedAt: updatedAt });
    const result = await response.json();
    assert.equal(response.status, 200, result.message);
    updatedAt = result.updatedAt;
  }
  const settled = await send(`/orders/${order.id}/payment`, 'POST', { method: 'cash', expectedTotal: 500 });
  assert.equal(settled.status, 200);
  assert.equal((await settled.json()).paidMinor, 500);
});

test('rush through the API delivers unique tickets live to the correct branch', async (t) => {
  // Use the same isolated database for separately dispatched HTTP requests.
  const processState = globalThis as typeof globalThis & { orderflowDb?: DatabaseService };
  const previousDb = processState.orderflowDb;
  processState.orderflowDb = db;
  t.after(() => { processState.orderflowDb = previousDb; });
  const primary = await auth.signup({
    email: 'rush-owner@example.test', password: 'rush-test-password', fullName: 'Rush Owner',
    restaurantName: 'Rush Marina', countryCode: 'AE',
  });
  const branch = await auth.createLocation(await userFromToken(primary.token), { name: 'Rush JLT', countryCode: 'AE' });
  const secondary = await auth.switchLocation(await userFromToken(primary.token), branch.id);
  const request = (path: string, token?: string, body?: unknown, method?: string) => {
    const req = new NextRequest(`http://localhost/api${path}`, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return dispatch(req, req.nextUrl.pathname.slice(5).split('/'));
  };
  const perBranch = 24;
  const branches = [];
  for (const [index, session] of [primary, secondary].entries()) {
    const venue = await restaurants.findById(session.user.restaurantId);
    const [table] = await tables.list(venue.id);
    const category = await menu.createCategory(session.user, 'Lunch');
    const lines = [];
    for (const name of ['Coffee', 'Sandwich', 'Cookie']) {
      const item = await menu.createItem(session.user, { categoryId: category.id, name, priceMinor: 1000 });
      lines.push({ menuItemId: item.id, quantity: 1 });
    }
    const stream = await request('/orders/stream', session.token);
    assert.equal(stream.status, 200);
    const reader = stream.body!.getReader();
    t.after(() => reader.cancel());
    assert.match(new TextDecoder().decode((await reader.read()).value), /event: ready/);
    branches.push({ index, session, venue, table, lines, reader });
  }
  const start = performance.now();
  const collect = async (reader: ReadableStreamDefaultReader<Uint8Array>) => {
    const decoder = new TextDecoder();
    const arrived: string[] = [];
    while (arrived.length < perBranch) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const message = decoder.decode(chunk.value);
      if (!message.startsWith('event: order:created\n')) continue;
      arrived.push((JSON.parse(message.split('\n')[1].slice(6)) as { id: string }).id);
    }
    return arrived;
  };
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const notifications = Promise.all(branches.map(({ reader }) => collect(reader)));
    const posts = Promise.all(branches.map(async ({ index, session, venue, table, lines }) => {
      // Six of the 24 requests per branch are also submitted again at the same time.
      const send = async (i: number) => {
        const body = { clientRef: `rush-${index}-${i}`, lines, tableId: table.id };
        const started = performance.now();
        const response = i % 2 === 0
          ? await request(`/public/venues/${venue.slug}/tables/${table.qrToken}/orders`, undefined, body)
          : await request('/orders', session.token, body);
        const result = await response.json() as { id: string; message?: string; orderNumber: number };
        assert.equal(response.status, 200, result.message);
        return { ...result, ms: performance.now() - started };
      };
      return Promise.all([
        ...Array.from({ length: perBranch }, (_, i) => send(i)),
        ...Array.from({ length: 6 }, (_, i) => send(i)),
      ]);
    }));
    const timeout = new Promise<never>((_, reject) => {
      deadline = setTimeout(() => reject(new Error('Kitchen stream did not deliver the rush tickets within 15 seconds')), 15000);
    });
    const [responses, events] = await Promise.race([Promise.all([posts, notifications]), timeout]);
    const burstMs = performance.now() - start;
    for (const [index, { session }] of branches.entries()) {
      const tickets = responses[index];
      const ids = new Set(tickets.map(({ id }) => id));
      assert.equal(ids.size, perBranch);
      assert.equal(new Set(tickets.map(({ orderNumber }) => orderNumber)).size, perBranch);
      for (let i = 0; i < 6; i++) assert.equal(tickets[i].id, tickets[perBranch + i].id);
      assert.equal(events[index].length, perBranch);
      assert.deepEqual(new Set(events[index]), ids);
      const snapshot = await request('/orders?active=1', session.token);
      assert.equal(snapshot.status, 200);
      const active = await snapshot.json() as { id: string; items: unknown[] }[];
      assert.deepEqual(new Set(active.map(({ id }) => id)), ids);
      assert.ok(active.every(({ items }) => items.length === 3));
      const accepted = await request(`/orders/${tickets[0].id}/status`, session.token, { status: 'accepted' }, 'PATCH');
      assert.equal(accepted.status, 200);
    }
    const latencies = responses.flat().map(({ ms }) => ms).sort((a, b) => a - b);
    t.diagnostic(`60 concurrent submissions including 12 retries, 48 live tickets across 2 branches in ${Math.round(burstMs)} ms; submit p95 ${Math.round(latencies[Math.ceil(latencies.length * 0.95) - 1])} ms`);
  } finally {
    clearTimeout(deadline);
  }
});

describe('dodo payments webhook', () => {
  test('opens a hosted billing portal for the stored branch customer', async (t) => {
    const venue = await auth.signup({
      email: 'portal-owner@example.test', password: 'portal-test-password', fullName: 'Billing Owner',
      restaurantName: 'Portal Cafe', countryCode: 'GB',
    });
    const previousKey = process.env.DODO_PAYMENTS_API_KEY;
    const previousMode = process.env.DODO_PAYMENTS_ENV;
    process.env.DODO_PAYMENTS_API_KEY = 'dodo-portal-test-key';
    process.env.DODO_PAYMENTS_ENV = 'test_mode';
    t.after(() => {
      if (previousKey === undefined) delete process.env.DODO_PAYMENTS_API_KEY;
      else process.env.DODO_PAYMENTS_API_KEY = previousKey;
      if (previousMode === undefined) delete process.env.DODO_PAYMENTS_ENV;
      else process.env.DODO_PAYMENTS_ENV = previousMode;
    });
    assert.equal((await billing.status(venue.user.restaurantId)).portalAvailable, false);
    await billing.markActive(venue.user.restaurantId, { provider: 'dodo', provider_customer_id: 'cus_portal_test' });
    const fetchPortal = t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      assert.equal(input, 'https://test.dodopayments.com/customers/cus_portal_test/customer-portal/session');
      return Response.json({ link: 'https://customer.example.test/session' });
    });

    assert.equal((await billing.status(venue.user.restaurantId)).portalAvailable, true);
    assert.deepEqual(await billing.createPortal(venue.user.restaurantId), { url: 'https://customer.example.test/session' });
    assert.equal(fetchPortal.mock.calls.length, 1);
  });

  test('verifies Standard Webhooks signature and activates / cancels subscription', async () => {
    const secretRaw = Buffer.from('test-dodo-webhook-secret-32-bytes!!').toString('base64');
    process.env.DODO_PAYMENTS_WEBHOOK_KEY = `whsec_${secretRaw}`;

    const sign = (id: string, ts: string, body: string) => {
      const mac = createHmac('sha256', Buffer.from(secretRaw, 'base64'))
        .update(`${id}.${ts}.${body}`)
        .digest('base64');
      return `v1,${mac}`;
    };

    const ts = String(Math.floor(Date.now() / 1000));
    const activeBody = JSON.stringify({
      type: 'subscription.active',
      data: {
        subscription_id: 'sub_dodo_123',
        customer: { customer_id: 'cus_dodo_123' },
        metadata: { restaurant_id: owner.restaurantId, billing_interval: 'yearly' },
      },
    });

    await assert.rejects(
      () => billing.handleDodoEvent(activeBody, { id: 'msg_1', timestamp: ts, signature: 'v1,bad' }),
      /invalid/i,
    );

    const accepted = await billing.handleDodoEvent(activeBody, {
      id: 'msg_1',
      timestamp: ts,
      signature: sign('msg_1', ts, activeBody),
    });
    assert.deepEqual(accepted, { received: true });

    const duplicate = await billing.handleDodoEvent(activeBody, {
      id: 'msg_1',
      timestamp: ts,
      signature: sign('msg_1', ts, activeBody),
    });
    assert.deepEqual(duplicate, { received: true, duplicate: true });

    const active = await billing.status(owner.restaurantId);
    assert.equal(active.status, 'active');
    assert.equal(active.provider, 'dodo');
    assert.equal(active.priceLabel, 'US$290 / year');

    const planBody = JSON.stringify({
      type: 'subscription.plan_changed',
      data: { subscription_id: 'sub_dodo_123', metadata: { billing_interval: 'monthly' } },
    });
    await billing.handleDodoEvent(planBody, {
      id: 'msg_plan',
      timestamp: ts,
      signature: sign('msg_plan', ts, planBody),
    });
    const switched = await billing.status(owner.restaurantId);
    assert.equal(switched.status, 'active');
    assert.equal(switched.priceLabel, 'US$29 / month');

    const cancelBody = JSON.stringify({
      type: 'subscription.cancelled',
      data: { subscription_id: 'sub_dodo_123' },
    });
    await billing.handleDodoEvent(cancelBody, {
      id: 'msg_2',
      timestamp: ts,
      signature: sign('msg_2', ts, cancelBody),
    });

    const canceled = await billing.status(owner.restaurantId);
    assert.equal(canceled.status, 'canceled');

    // Out-of-order delivery: a retried, older renewal must not undo a newer cancellation.
    const deliver = async (id: string, payload: object) => {
      const body = JSON.stringify(payload);
      return billing.handleDodoEvent(body, { id, timestamp: ts, signature: sign(id, ts, body) });
    };
    await deliver('msg_cancel_t2', {
      type: 'subscription.cancelled',
      timestamp: '2026-03-02T00:00:00Z',
      data: { subscription_id: 'sub_dodo_123' },
    });
    await deliver('msg_renew_t1', {
      type: 'subscription.renewed',
      timestamp: '2026-03-01T00:00:00Z',
      data: { subscription_id: 'sub_dodo_123' },
    });
    assert.equal((await billing.status(owner.restaurantId)).status, 'canceled');

    await deliver('msg_active_t3', {
      type: 'subscription.active',
      timestamp: '2026-03-03T00:00:00Z',
      data: { subscription_id: 'sub_dodo_123' },
    });
    assert.equal((await billing.status(owner.restaurantId)).status, 'active');
    delete process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  });

  test('records payment failures, checkout errors and rejected webhooks in payment_logs', async () => {
    const secretRaw = Buffer.from('test-dodo-webhook-secret-32-bytes!!').toString('base64');
    process.env.DODO_PAYMENTS_WEBHOOK_KEY = `whsec_${secretRaw}`;
    const ts = String(Math.floor(Date.now() / 1000));
    const sign = (id: string, body: string) =>
      `v1,${createHmac('sha256', Buffer.from(secretRaw, 'base64')).update(`${id}.${ts}.${body}`).digest('base64')}`;
    type LogRow = { level: string; event: string; outcome: string; restaurant_id: string | null; error_code: string | null; error_message: string | null; amount: number | null; payment_id: string | null };
    const latest = (event: string) => db.one<LogRow>('select * from payment_logs where event = $1 order by created_at desc limit 1', [event]);

    const failedBody = JSON.stringify({
      type: 'payment.failed',
      timestamp: new Date().toISOString(),
      data: {
        payment_id: 'pay_failed_1', status: 'failed', total_amount: 2900, currency: 'USD',
        error_code: 'INSUFFICIENT_FUNDS', error_message: 'Your card has insufficient funds.',
        customer: { customer_id: 'cus_x', email: 'owner@example.test' },
        metadata: { restaurant_id: owner.restaurantId },
      },
    });
    await billing.handleDodoEvent(failedBody, { id: 'msg_pay_failed', timestamp: ts, signature: sign('msg_pay_failed', failedBody) });
    const failed = await latest('payment.failed');
    assert.equal(failed?.level, 'error');
    assert.equal(failed?.error_code, 'INSUFFICIENT_FUNDS');
    assert.equal(failed?.error_message, 'Your card has insufficient funds.');
    assert.equal(failed?.amount, 2900);
    assert.equal(failed?.payment_id, 'pay_failed_1');
    assert.equal(failed?.restaurant_id, owner.restaurantId);

    await assert.rejects(() => billing.handleDodoEvent('{}', { id: 'msg_forged', timestamp: ts, signature: 'v1,forged' }), /invalid/i);
    const rejected = await latest('webhook.rejected');
    assert.equal(rejected?.outcome, 'invalid_signature');
    delete process.env.DODO_PAYMENTS_WEBHOOK_KEY;

    const originalFetch = globalThis.fetch;
    process.env.DODO_PAYMENTS_API_KEY = 'test_api_key';
    process.env.DODO_PRODUCT_ID = 'pdt_monthly_test';
    await db.query(`update subscriptions set status = 'trialing', provider_subscription_id = null where restaurant_id = $1`, [owner.restaurantId]);
    globalThis.fetch = async () => Response.json({ code: 'INVALID_REQUEST_PARAMETERS', message: 'product_id not found' }, { status: 422 });
    try {
      await assert.rejects(() => billing.createCheckout(owner, '/', '/'), /could not be created/);
      const checkout = await latest('checkout.create');
      assert.equal(checkout?.level, 'error');
      assert.equal(checkout?.outcome, 'http_422');
      assert.equal(checkout?.error_code, 'INVALID_REQUEST_PARAMETERS');
      assert.equal(checkout?.error_message, 'product_id not found');
    } finally {
      globalThis.fetch = originalFetch;
      delete process.env.DODO_PAYMENTS_API_KEY;
      delete process.env.DODO_PRODUCT_ID;
    }
  });

  test('platform admin can list and filter payment logs', async (t) => {
    const processState = globalThis as typeof globalThis & { orderflowDb?: DatabaseService };
    const previousDb = processState.orderflowDb;
    processState.orderflowDb = db;
    const previousEnv = { e: process.env.PLATFORM_ADMIN_EMAIL, p: process.env.PLATFORM_ADMIN_PASSWORD, s: process.env.PLATFORM_ADMIN_SESSION_SECRET };
    process.env.PLATFORM_ADMIN_EMAIL = 'platform-admin@example.test';
    process.env.PLATFORM_ADMIN_PASSWORD = 'platform-admin-password-long';
    process.env.PLATFORM_ADMIN_SESSION_SECRET = 'x'.repeat(40);
    t.after(() => {
      processState.orderflowDb = previousDb;
      for (const [key, value] of [['PLATFORM_ADMIN_EMAIL', previousEnv.e], ['PLATFORM_ADMIN_PASSWORD', previousEnv.p], ['PLATFORM_ADMIN_SESSION_SECRET', previousEnv.s]] as const) {
        if (value === undefined) delete process.env[key]; else process.env[key] = value;
      }
    });
    const { dispatchAdmin } = await import('../src/server/admin');

    await billing.logPayment({
      provider: 'dodo', level: 'error', event: 'payment.failed', outcome: 'recorded', restaurantId: owner.restaurantId,
      paymentId: 'pay_admin_trace', errorCode: 'CARD_DECLINED', errorMessage: 'Do not honour', amount: 29000, currency: 'USD',
    });

    const login = await dispatchAdmin(new NextRequest('http://127.0.0.1:43123/api/admin/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: process.env.PLATFORM_ADMIN_EMAIL, password: process.env.PLATFORM_ADMIN_PASSWORD }),
    }), '/admin/login');
    const cookie = login.headers.get('set-cookie')?.split(';')[0] ?? '';
    assert.match(cookie, /^orderflow_platform_admin=/);

    const unauthorised = dispatchAdmin(new NextRequest('http://127.0.0.1:43123/api/admin/payments'), '/admin/payments');
    await assert.rejects(unauthorised, /sign in/i);

    const result = await dispatchAdmin(new NextRequest('http://127.0.0.1:43123/api/admin/payments?level=error&kind=payment&q=pay_admin_trace', { headers: { cookie } }), '/admin/payments');
    const body = await result.json() as { rows: { paymentId: string; errorCode: string; venueName: string }[]; summary: { failedPayments7d: number } };
    assert.equal(body.rows.length, 1);
    assert.equal(body.rows[0].paymentId, 'pay_admin_trace');
    assert.equal(body.rows[0].errorCode, 'CARD_DECLINED');
    assert.ok(body.rows[0].venueName);
    assert.ok(body.summary.failedPayments7d >= 1);
  });

  test('creates a test checkout with remaining trial and tax collection enabled', async () => {
    const originalFetch = globalThis.fetch;
    const originalAppUrl = process.env.APP_PUBLIC_URL;
    process.env.DODO_PAYMENTS_API_KEY = 'test_api_key';
    process.env.DODO_PRODUCT_ID = 'pdt_monthly_test';
    process.env.DODO_YEARLY_PRODUCT_ID = 'pdt_yearly_test';
    process.env.DODO_PAYMENTS_ENV = 'test_mode';
    process.env.APP_PUBLIC_URL = 'http://127.0.0.1:43123';
    await db.query(
      `update subscriptions
       set status = 'trialing', trial_ends_at = $2, provider_subscription_id = null
       where restaurant_id = $1`,
      [owner.restaurantId, new Date(Date.now() + 10 * 86400000).toISOString()],
    );

    let requestUrl = '';
    let requestBody: Record<string, unknown> = {};
    globalThis.fetch = async (input, init) => {
      requestUrl = String(input);
      requestBody = JSON.parse(String(init?.body));
      return Response.json({
        session_id: 'cks_test_123',
        checkout_url: 'https://test.checkout.dodopayments.com/session/cks_test_123',
      });
    };

    try {
      const checkout = await billing.createCheckout(
        owner,
        'http://127.0.0.1:43123/app/settings?billing=success',
        'https://attacker.example/steal',
      );
      assert.equal(checkout.mode, 'dodo');
      assert.match(checkout.url, /test\.checkout\.dodopayments\.com/);
      assert.equal(requestUrl, 'https://test.dodopayments.com/checkouts');
      assert.deepEqual(requestBody.product_cart, [{ product_id: 'pdt_monthly_test', quantity: 1 }]);
      assert.deepEqual(requestBody.subscription_data, { trial_period_days: 10 });
      assert.equal((requestBody.feature_flags as { allow_tax_id: boolean }).allow_tax_id, true);
      assert.match(String(requestBody.cancel_url), /^http:\/\/127\.0\.0\.1:43123\//);
      await billing.createCheckout(owner, '/app/settings', '/app/settings', 'yearly');
      assert.deepEqual(requestBody.product_cart, [{ product_id: 'pdt_yearly_test', quantity: 1 }]);
      assert.deepEqual(requestBody.metadata, { restaurant_id: owner.restaurantId, billing_interval: 'yearly' });
      await assert.rejects(() => billing.createCheckout(owner, '/', '/', 'high_volume'), /monthly or yearly/);
      delete process.env.DODO_YEARLY_PRODUCT_ID;
      await assert.rejects(() => billing.createCheckout(owner, '/', '/', 'yearly'), /currently unavailable/);
    } finally {
      globalThis.fetch = originalFetch;
      delete process.env.DODO_PAYMENTS_API_KEY;
      delete process.env.DODO_PRODUCT_ID;
      delete process.env.DODO_YEARLY_PRODUCT_ID;
      delete process.env.DODO_PAYMENTS_ENV;
      if (originalAppUrl === undefined) delete process.env.APP_PUBLIC_URL;
      else process.env.APP_PUBLIC_URL = originalAppUrl;
    }
  });
});

describe('allergens and dietary tags', () => {
  let dishId: string;

  test('undeclared dishes are distinct from dishes declared allergen-free', async () => {
    const dish = await menu.createItem(owner, { name: 'Satay skewers', priceMinor: 900 });
    dishId = dish.id;
    assert.equal(dish.allergensConfirmed, false);
    assert.deepEqual(dish.allergens, []);

    const none = await menu.updateItem(owner, dishId, { allergens: [] } as never);
    assert.equal(none.allergensConfirmed, true);

    const declared = await menu.updateItem(owner, dishId, {
      allergens: ['sesame', 'peanuts', 'peanuts'], dietary: ['halal'],
    } as never);
    assert.deepEqual(declared.allergens, ['peanuts', 'sesame']);
    assert.deepEqual(declared.dietary, ['halal']);
    assert.equal(declared.allergensConfirmed, true);

    const withdrawn = await menu.updateItem(owner, dishId, { allergens: null } as never);
    assert.equal(withdrawn.allergensConfirmed, false);
    await menu.updateItem(owner, dishId, { allergens: ['peanuts', 'sesame'] } as never);
  });

  test('unknown allergen or dietary keys are rejected', async () => {
    await assert.rejects(menu.updateItem(owner, dishId, { allergens: ['coriander'] } as never), /14 listed allergens/);
    await assert.rejects(menu.updateItem(owner, dishId, { dietary: ['keto'] } as never), /dietary tags/);
    await assert.rejects(menu.updateItem(owner, dishId, { allergens: 'peanuts' } as never), /14 listed allergens/);
  });

  test('public menu exposes declarations and allergen changes are audited', async () => {
    const item = (await menu.getPublicMenu(owner.restaurantId)).items.find((i) => i.id === dishId);
    assert.deepEqual(item?.allergens, ['peanuts', 'sesame']);
    const logs = await db.many<{ action: string }>(
      "select action from audit_logs where restaurant_id = $1 and entity_id = $2 and action = 'menu.item.allergens'",
      [owner.restaurantId, dishId],
    );
    assert.ok(logs.length >= 3);
  });

  test('orders keep the guest allergy request apart from the dish snapshot', async () => {
    const order = await orders.createStaffOrder(owner, {
      restaurantId: owner.restaurantId,
      fulfillmentType: 'takeaway',
      customerLabel: 'Allergy test',
      clientRef: `allergy-${randomUUID()}`,
      note: 'Extra napkins',
      allergyRequest: ['peanuts', 'milk'],
      allergyNote: ' Anaphylactic ',
      lines: [{ menuItemId: dishId, quantity: 1 }, { menuItemId: fishId, quantity: 1 }],
    });
    assert.deepEqual(order.allergyRequest, ['milk', 'peanuts']);
    assert.equal(order.allergyNote, 'Anaphylactic');
    assert.equal(order.note, 'Extra napkins');
    const satay = order.items.find((i) => i.menuItemId === dishId);
    const fish = order.items.find((i) => i.menuItemId === fishId);
    assert.deepEqual(satay?.allergens, ['peanuts', 'sesame']);
    assert.equal(fish?.allergens, null, 'undeclared dishes snapshot as null, not as allergen-free');

    // Later menu edits do not rewrite what the kitchen was told.
    await menu.updateItem(owner, dishId, { allergens: ['sesame'] } as never);
    const listed = (await orders.list(owner.restaurantId, { activeOnly: true })).find((o) => o.id === order.id);
    assert.deepEqual(listed?.items.find((i) => i.name === 'Satay skewers')?.allergens, ['peanuts', 'sesame']);
    assert.deepEqual(listed?.allergyRequest, ['milk', 'peanuts']);
  });

  test('invalid allergy requests are rejected', async () => {
    await assert.rejects(orders.createStaffOrder(owner, {
      restaurantId: owner.restaurantId, fulfillmentType: 'takeaway', customerLabel: 'X',
      clientRef: `allergy-${randomUUID()}`, allergyRequest: ['nuts'], lines: [{ menuItemId: dishId, quantity: 1 }],
    }), /allergy details/);
    await assert.rejects(orders.createStaffOrder(owner, {
      restaurantId: owner.restaurantId, fulfillmentType: 'takeaway', customerLabel: 'X',
      clientRef: `allergy-${randomUUID()}`, allergyNote: 'x'.repeat(201), lines: [{ menuItemId: dishId, quantity: 1 }],
    }), /allergy details/);
  });
});

describe('dish photos', () => {
  const store = new MemoryImageStorage();
  const photos = new MenuService(db, audit, store);
  const jpeg = (size = 2048) => Object.assign(new Uint8Array(size), { 0: 0xff, 1: 0xd8, 2: 0xff });
  const webp = () => new Uint8Array([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBPVP8 ')]);
  let dishId: string;

  test('uploads go under the venue folder and replacement removes the old object', async () => {
    dishId = (await photos.createItem(owner, { name: 'Photo bun', priceMinor: 500 })).id;
    const first = await photos.setItemImage(owner, dishId, jpeg(), 'image/jpeg');
    const firstPath = store.pathFromUrl(first.imageUrl!)!;
    assert.ok(firstPath.startsWith(`${owner.restaurantId}/${dishId}/`) && firstPath.endsWith('.jpg'), firstPath);
    const second = await photos.setItemImage(owner, dishId, webp(), 'image/webp');
    assert.ok(second.imageUrl!.endsWith('.webp'));
    assert.equal(store.objects.has(firstPath), false);
    assert.equal(store.objects.size, 1);
  });

  test('rejects wrong types, spoofed signatures and oversized files', async () => {
    await assert.rejects(photos.setItemImage(owner, dishId, jpeg(), 'image/webp'), /JPEG or WebP/);
    await assert.rejects(photos.setItemImage(owner, dishId, new TextEncoder().encode('<svg/>'), 'image/jpeg'), /JPEG or WebP/);
    await assert.rejects(photos.setItemImage(owner, dishId, jpeg(300 * 1024 + 1), 'image/jpeg'), /300 KB/);
    assert.equal(store.objects.size, 1);
  });

  test('another venue cannot upload to or clear this dish', async () => {
    const other = await userFromToken((await auth.signup({
      email: 'photo-other@venue.test', password: 'photo-other-1', fullName: 'Photo Other',
      restaurantName: 'Photo Other', countryCode: 'GB',
    })).token);
    await assert.rejects(photos.setItemImage(other, dishId, jpeg(), 'image/jpeg'), /not found/);
    await assert.rejects(photos.removeItemImage(other, dishId), /not found/);
    assert.equal(store.objects.size, 1);
  });

  test('a failed upload keeps the current photo and foreign URLs are never deleted', async () => {
    const before = (await photos.getMenu(owner.restaurantId)).items.find((i) => i.id === dishId)!.imageUrl;
    store.failNextPut = true;
    await assert.rejects(photos.setItemImage(owner, dishId, jpeg(), 'image/jpeg'), /upload failed/);
    assert.equal((await photos.getMenu(owner.restaurantId)).items.find((i) => i.id === dishId)!.imageUrl, before);

    const foreign = store.publicUrl(`${randomUUID()}/${randomUUID()}/${randomUUID()}.jpg`);
    store.objects.set(store.pathFromUrl(foreign)!, { bytes: jpeg(), contentType: 'image/jpeg' });
    await photos.updateItem(owner, dishId, { imageUrl: foreign });
    const cleared = await photos.removeItemImage(owner, dishId);
    assert.equal(cleared.imageUrl, null);
    assert.equal(store.objects.has(store.pathFromUrl(foreign)!), true);
  });

  test('upload route needs a manager, caps the body and reports missing storage', async (t) => {
    const processState = globalThis as typeof globalThis & { orderflowDb?: DatabaseService };
    const previousDb = processState.orderflowDb;
    processState.orderflowDb = db;
    t.after(() => { processState.orderflowDb = previousDb; });
    const send = (body: Uint8Array) => {
      const req = new NextRequest(`http://localhost/api/menu/items/${dishId}/image`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'image/jpeg' },
        body: body as BodyInit,
      });
      return dispatch(req, req.nextUrl.pathname.slice(5).split('/'));
    };
    assert.equal((await send(jpeg(300 * 1024 + 10))).status, 413);
    assert.equal((await send(jpeg())).status, 503);
  });
});

describe('service charge, fees and mixed tax rates', () => {
  test('orders snapshot fees and corrections reprice them; takeaway skips service charge', async () => {
    const before = await restaurants.findById(owner.restaurantId);
    await restaurants.update(owner, {
      taxRateBp: 500, taxInclusive: false, serviceChargeBp: 1000, municipalityFeeBp: 700, feesTaxable: true, takeawayTaxRateBp: 0,
    });
    try {
      const dish = await menu.createItem(owner, { name: 'Fee test plate', priceMinor: 10000 });
      const salad = await menu.createItem(owner, { name: 'Fee test salad', priceMinor: 1000 });
      await menu.updateItem(owner, salad.id, { taxCategory: 'reduced' });
      const dine = await orders.createStaffOrder(owner, {
        restaurantId: owner.restaurantId, tableId, clientRef: 'fee-dine', lines: [{ menuItemId: dish.id, quantity: 1 }],
      });
      assert.equal(dine.serviceChargeMinor, 1000);
      assert.equal(dine.municipalityFeeMinor, 700);
      assert.equal(dine.taxMinor, 585);
      assert.equal(dine.totalMinor, 12285);

      const lineId = dine.items[0].id;
      const corrected = await orders.correctItem(owner, dine.id, lineId, { quantity: 2, expectedQuantity: 1, reason: 'Second plate' });
      assert.equal(corrected.serviceChargeMinor, 2000);
      assert.equal(corrected.totalMinor, 24570);

      const takeaway = await orders.createStaffOrder(owner, {
        restaurantId: owner.restaurantId, fulfillmentType: 'takeaway', customerLabel: 'Fee', clientRef: 'fee-takeaway',
        lines: [{ menuItemId: salad.id, quantity: 1 }],
      });
      // Reduced item on takeaway: 0% tax; no service charge; municipality fee 70 taxed at 5% = 4.
      assert.equal(takeaway.serviceChargeMinor, 0);
      assert.equal(takeaway.municipalityFeeMinor, 70);
      assert.equal(takeaway.taxMinor, 4);
      assert.equal(takeaway.totalMinor, 1074);
      await assert.rejects(restaurants.update(owner, { serviceChargeBp: 9000 }), /0% and 30%/);
    } finally {
      await restaurants.update(owner, {
        taxRateBp: before.taxRateBp, taxInclusive: before.taxInclusive, serviceChargeBp: 0, municipalityFeeBp: 0,
        feesTaxable: false, takeawayTaxRateBp: null,
      });
    }
  });
});

describe('tips, discounts, split bills and table moves', () => {
  let actor: AuthenticatedUser;
  let restaurantId: string;
  let tableA: string;
  let tableB: string;
  let coffee: string;
  let cake: string;
  const serve = async (id: string) => {
    await orders.setStatus(actor, id, 'accepted');
    const preparing = await orders.setStatus(actor, id, 'preparing');
    await orders.setStatus(actor, id, 'ready', undefined, true, new Date(preparing.updatedAt).toISOString());
    await orders.setStatus(actor, id, 'served');
  };
  const openBill = async (sessionId: string) => orders.list(restaurantId, { tableSessionId: sessionId });

  before(async () => {
    const signup = await auth.signup({
      email: 'split-owner@venue.test', password: 'split-owner-1', fullName: 'Split Owner', restaurantName: 'Split Cafe', countryCode: 'GB',
    });
    actor = await userFromToken(signup.token);
    restaurantId = actor.restaurantId;
    [{ id: tableA }, { id: tableB }] = await tables.list(restaurantId);
    coffee = (await menu.createItem(actor, { name: 'Coffee', priceMinor: 300 })).id;
    cake = (await menu.createItem(actor, { name: 'Cake', priceMinor: 600 })).id;
  });

  test('a discount lowers VAT and survives a later correction; comps are audited', async () => {
    const order = await orders.createStaffOrder(actor, {
      restaurantId, fulfillmentType: 'takeaway', customerLabel: 'Disc', clientRef: 'disc-1',
      lines: [{ menuItemId: coffee, quantity: 1 }, { menuItemId: cake, quantity: 1 }],
    });
    assert.equal(order.totalMinor, 900);
    const discounted = await orders.setDiscount(actor, order.id, { amountMinor: 300, reason: 'Regular' });
    assert.equal(discounted.totalMinor, 600);
    assert.equal(discounted.taxMinor, 100);
    assert.equal(discounted.discountReason, 'Regular');
    const corrected = await orders.correctItem(actor, order.id, discounted.items.find((i) => i.name === 'Coffee')!.id,
      { quantity: 2, expectedQuantity: 1, reason: 'Another' });
    assert.equal(corrected.totalMinor, 900);
    await assert.rejects(orders.setDiscount(actor, order.id, { amountMinor: 100 }), /reason/);
    await assert.rejects(orders.setDiscount(actor, order.id, { amountMinor: 5000, reason: 'Too much' }), /more than/);
    const comped = await orders.setDiscount(actor, order.id, { percentBp: 10_000, reason: 'Complaint' });
    assert.equal(comped.totalMinor, 0);
    const log = await db.one<{ count: number }>("select count(*)::int as count from audit_logs where entity_id = $1 and action = 'order.comped'", [order.id]);
    assert.equal(log?.count, 1);
  });

  test('pickup phone and time are validated and stored', async () => {
    const at = new Date(Date.now() + 3_600_000).toISOString();
    const order = await orders.createGuestOrder({
      restaurantId, fulfillmentType: 'takeaway', customerLabel: 'Pat', clientRef: 'pickup-slot', pickupPhone: '+44 7700 900123',
      scheduledFor: at, lines: [{ menuItemId: coffee, quantity: 1 }], channel: 'staff',
    });
    assert.equal(order.pickupPhone, '+44 7700 900123');
    assert.equal(new Date(order.scheduledFor!).toISOString(), at);
    await assert.rejects(orders.createGuestOrder({
      restaurantId, fulfillmentType: 'takeaway', customerLabel: 'Pat', clientRef: 'pickup-bad', pickupPhone: 'call me',
      lines: [{ menuItemId: coffee, quantity: 1 }], channel: 'staff',
    }), /phone/);
    await assert.rejects(orders.createGuestOrder({
      restaurantId, tableId: tableA, clientRef: 'tip-too-big', tipMinor: 5000, lines: [{ menuItemId: coffee, quantity: 1 }], channel: 'staff',
    }), /tip/);
  });

  test('split by item, then equally, with tips; table closes at zero balance', async () => {
    const first = await orders.createStaffOrder(actor, {
      restaurantId, tableId: tableA, clientRef: 'split-1', lines: [{ menuItemId: coffee, quantity: 1 }, { menuItemId: cake, quantity: 1 }],
    });
    const second = await orders.createStaffOrder(actor, {
      restaurantId, tableId: tableA, clientRef: 'split-2', lines: [{ menuItemId: cake, quantity: 1 }],
    });
    const sessionId = first.tableSessionId!;
    await orders.requestAssistance(restaurantId, tableA, 'bill');
    assert.equal((await tables.list(restaurantId)).find((t) => t.id === tableA)?.assistanceKind, 'bill');

    const cakeLine = first.items.find((i) => i.name === 'Cake')!.id;
    const byItem = await orders.payTableBill(actor, sessionId, {
      version: tableBillVersion(await openBill(sessionId)), method: 'card_terminal', itemIds: [cakeLine], tipMinor: 60,
    });
    assert.deepEqual(byItem, { paidMinor: 600, balanceMinor: 900, closed: false });
    await assert.rejects(orders.payTableBill(actor, sessionId, {
      version: tableBillVersion(await openBill(sessionId)), method: 'card_terminal', itemIds: [cakeLine],
    }), /already paid/);
    await assert.rejects(orders.payTableBill(actor, sessionId, { version: 'stale', method: 'cash', amountMinor: 100 }), /changed/);

    const half = await orders.payTableBill(actor, sessionId, { version: tableBillVersion(await openBill(sessionId)), method: 'cash', amountMinor: 450 });
    assert.equal(half.balanceMinor, 450);
    await serve(first.id);
    await serve(second.id);
    const rest = await orders.payTableBill(actor, sessionId, { version: tableBillVersion(await openBill(sessionId)), method: 'cash', amountMinor: 450 });
    assert.deepEqual(rest, { paidMinor: 450, balanceMinor: 0, closed: true });
    assert.equal((await tables.list(restaurantId)).find((t) => t.id === tableA)?.assistanceKind, null);
    const tips = await db.one<{ tips: number }>(
      'select coalesce(sum(tip_minor), 0)::int as tips from payments where order_id = any($1::uuid[])', [[first.id, second.id]],
    );
    assert.equal(tips?.tips, 60);
  });

  test('an open bill moves to a free table; a busy table is refused; tips reverse with payments', async () => {
    const order = await orders.createStaffOrder(actor, {
      restaurantId, tableId: tableA, clientRef: 'move-1', lines: [{ menuItemId: coffee, quantity: 1 }],
    });
    const moved = await orders.moveTableBill(actor, order.tableSessionId!, tableB);
    assert.equal(moved.tableId, tableB);
    const after = await orders.findById(restaurantId, order.id);
    assert.equal(after.tableId, tableB);
    const number = (await tables.list(restaurantId)).find((t) => t.id === tableB)!.tableNumber;
    assert.equal(after.customerLabel, `Table ${number}`);
    const blocker = await orders.createStaffOrder(actor, {
      restaurantId, tableId: tableA, clientRef: 'move-2', lines: [{ menuItemId: coffee, quantity: 1 }],
    });
    await assert.rejects(orders.moveTableBill(actor, blocker.tableSessionId!, tableB), /already has an open bill/);

    await orders.setStatus(actor, order.id, 'accepted');
    const paid = await orders.recordPayment(actor, order.id, 'card_terminal', 300, 45);
    await orders.reversePayment(actor, order.id, 'Wrong card', new Date(paid.updatedAt).toISOString());
    const tips = await db.one<{ tips: number }>('select sum(tip_minor)::int as tips from payments where order_id = $1', [order.id]);
    assert.equal(tips?.tips, 0);
  });
});

describe('staff PIN switch, table status and Z-report', () => {
  let actor: AuthenticatedUser;
  let cook: { id: string };

  before(async () => {
    const signup = await auth.signup({
      email: 'pin-owner@venue.test', password: 'pin-owner-1', fullName: 'Pin Owner', restaurantName: 'Pin Cafe', countryCode: 'GB',
    });
    actor = await userFromToken(signup.token);
    cook = await auth.createStaff(actor, { email: 'pin-cook@venue.test', password: 'pin-cook-1', fullName: 'Cook', role: 'kitchen' });
  });

  test('PINs are unique per venue, switch the session and respect role limits', async () => {
    await auth.setStaffPin(actor, cook.id, '4321');
    await assert.rejects(auth.setStaffPin(actor, actor.id, '4321'), /already used/);
    await assert.rejects(auth.setStaffPin(actor, cook.id, '12a4'), /4-digit/);
    const switched = await auth.switchByPin(actor, '4321');
    assert.equal(switched.user.id, cook.id);
    assert.equal((await userFromToken(switched.token)).role, 'kitchen');
    await assert.rejects(auth.switchByPin(actor, '0000'), /not recognised/);
    // Another venue cannot use this venue's PIN.
    await assert.rejects(auth.switchByPin(owner, '4321'), /not recognised/);
    const staffRows = await auth.listStaff(actor.restaurantId) as { id: string; hasPin: boolean }[];
    assert.equal(staffRows.find((row) => row.id === cook.id)?.hasPin, true);
    await auth.setStaffActive(actor, cook.id, false);
    await assert.rejects(auth.switchByPin(actor, '4321'), /not recognised/);
  });

  test('table status shows open bills, kitchen progress and guest requests', async () => {
    const [table] = await tables.list(actor.restaurantId);
    const dish = await menu.createItem(actor, { name: 'Status toast', priceMinor: 500 });
    await orders.createStaffOrder(actor, {
      restaurantId: actor.restaurantId, tableId: table.id, clientRef: 'status-1', lines: [{ menuItemId: dish.id, quantity: 2 }],
    });
    await orders.requestAssistance(actor.restaurantId, table.id, 'waiter');
    const status = (await tables.status(actor.restaurantId)).find((row) => row.id === table.id)!;
    assert.ok(status.sessionId);
    assert.equal(status.balanceMinor, 1000);
    assert.equal(status.awaitingKitchen, 1);
    assert.equal(status.assistanceKind, 'waiter');
    await assert.rejects(orders.requestAssistance(actor.restaurantId, table.id, 'pizza'), /what you need/);
    const others = (await tables.status(actor.restaurantId)).filter((row) => row.id !== table.id);
    assert.ok(others.every((row) => row.sessionId === null && row.balanceMinor === 0));
  });

  test('Z-report reconciles the cash drawer including cash tips', async () => {
    const dish = await menu.createItem(actor, { name: 'Z coffee', priceMinor: 300 });
    const order = await orders.createStaffOrder(actor, {
      restaurantId: actor.restaurantId, fulfillmentType: 'takeaway', customerLabel: 'Z', clientRef: 'z-1',
      lines: [{ menuItemId: dish.id, quantity: 1 }],
    });
    await orders.setStatus(actor, order.id, 'accepted');
    await orders.recordPayment(actor, order.id, 'cash', 300, 50);
    const date = (await reports.zReport(actor.restaurantId)).businessDate;
    const counted = await reports.saveCashCount(actor, { date, openingFloatMinor: 10000, countedCashMinor: 10300 });
    assert.equal(counted.cashDrawer.expectedCashMinor, 10350);
    assert.equal(counted.cashDrawer.varianceMinor, -50);
    assert.equal(counted.tipsMinor, 50);
    await assert.rejects(reports.saveCashCount(actor, { date: 'today', openingFloatMinor: 1 }), /amounts/);
  });

  test('launch checklist progress starts empty for a new venue and fills from real data', async () => {
    const fresh = await auth.signup({
      email: 'launch@checklist.test', password: 'correct-horse', fullName: 'Lee Launch', restaurantName: 'Launch Cafe', countryCode: 'DE',
    });
    assert.deepEqual(await reports.setupProgress(fresh.user.restaurantId), {
      menuItems: 0, orders: 0, kitchenTickets: 0, servedOrders: 0, taxNumber: false, staffLogins: 0,
    });
    await db.query(`update restaurants set tax_number = '  ' where id = $1`, [fresh.user.restaurantId]);
    assert.equal((await reports.setupProgress(fresh.user.restaurantId)).taxNumber, false, 'blank tax number is not set');
    await db.query(`update restaurants set tax_number = 'DE123456789' where id = $1`, [fresh.user.restaurantId]);
    assert.equal((await reports.setupProgress(fresh.user.restaurantId)).taxNumber, true);
    const progress = await reports.setupProgress(actor.restaurantId);
    assert.ok(progress.menuItems > 0 && progress.kitchenTickets > 0);
  });

  test('presets flag countries that need a certified fiscal till', () => {
    const presets = auth.countryPresets();
    assert.match(presets.find((p) => p.countryCode === 'DE')?.fiscalNote ?? '', /TSE/);
    assert.match(presets.find((p) => p.countryCode === 'FR')?.fiscalNote ?? '', /NF525/);
    for (const code of ['GB', 'IE', 'NL', 'US', 'AE']) {
      assert.equal(presets.find((p) => p.countryCode === code)?.fiscalNote, undefined, code);
    }
  });

  test('tips record groups tips by staff member, day and method for export', async () => {
    const dish = await menu.createItem(actor, { name: 'Tip tea', priceMinor: 400 });
    const order = await orders.createStaffOrder(actor, {
      restaurantId: actor.restaurantId, fulfillmentType: 'takeaway', customerLabel: 'Tip', clientRef: 'tips-1',
      lines: [{ menuItemId: dish.id, quantity: 1 }],
    });
    await orders.setStatus(actor, order.id, 'accepted');
    const date = (await reports.zReport(actor.restaurantId)).businessDate;
    const before = await reports.tips(actor.restaurantId, date, date);
    await orders.recordPayment(actor, order.id, 'card_terminal', 400, 120);
    const after = await reports.tips(actor.restaurantId, date, date);
    assert.equal(after.totalMinor - before.totalMinor, 120);
    const mine = after.byStaff.find((row) => row.staffId === actor.id);
    assert.ok(mine && mine.tipMinor >= 120 && mine.staff.length > 0);
    assert.ok(after.rows.some((row) => row.date === date && row.method === 'card_terminal' && row.tipMinor >= 120));
    // Other venues' tips never leak in.
    assert.equal((await reports.tips(owner.restaurantId, date, date)).rows.some((row) => row.staffId === actor.id), false);
    await assert.rejects(reports.tips(actor.restaurantId, '2026-02-01', '2026-01-01'), /date range/);
    await assert.rejects(reports.tips(actor.restaurantId, '2020-01-01', '2026-01-01'), /3 years/);
  });
});

describe('upsell and guest feedback', () => {
  test('upsell flag is public and feedback is one per served order', async () => {
    const dish = await menu.createItem(owner, { name: 'Upsell fries', priceMinor: 350 });
    await menu.updateItem(owner, dish.id, { isUpsell: true });
    assert.equal((await menu.getPublicMenu(owner.restaurantId)).items.find((item) => item.id === dish.id)?.isUpsell, true);
    await assert.rejects(menu.updateItem(owner, dish.id, { isUpsell: 'yes' } as never), /upsell/);

    const order = await orders.createStaffOrder(owner, {
      restaurantId: owner.restaurantId, fulfillmentType: 'takeaway', customerLabel: 'Rate', clientRef: 'feedback-1',
      lines: [{ menuItemId: dish.id, quantity: 1 }],
    });
    await assert.rejects(orders.saveFeedback(owner.restaurantId, order.id, 5, null), /served/);
    await orders.setStatus(owner, order.id, 'accepted');
    const preparing = await orders.setStatus(owner, order.id, 'preparing');
    await orders.setStatus(owner, order.id, 'ready', undefined, true, new Date(preparing.updatedAt).toISOString());
    await orders.setStatus(owner, order.id, 'served');
    await assert.rejects(orders.saveFeedback(owner.restaurantId, order.id, 6, null), /1 to 5/);
    await orders.saveFeedback(owner.restaurantId, order.id, 2, 'Cold fries');
    await assert.rejects(orders.saveFeedback(owner.restaurantId, order.id, 5, null), /already/);
    const feedback = await reports.feedback(owner.restaurantId);
    assert.equal(feedback.recent[0].comment, 'Cold fries');
    assert.equal(feedback.average, 2);
    await assert.rejects(restaurants.update(owner, { googleReviewUrl: 'http://not-secure.example' }), /https/);
  });
});

describe('signup attribution', () => {
  test('reads UTMs from a landing URL and cleans what the client sends', async () => {
    const { attributionFromSearch, normalizeAttribution, normalizeReferralSource, ATTRIBUTION_VALUE_MAX } = await import('../src/lib/attribution');
    assert.deepEqual(
      attributionFromSearch('?utm_source=instagram&utm_medium=dm&utm_campaign=launch&utm_content=angle-a&fbclid=x'),
      { utmSource: 'instagram', utmMedium: 'dm', utmCampaign: 'launch', utmContent: 'angle-a' },
    );
    assert.equal(attributionFromSearch('?ref=home&utm_source=%20%20'), null);
    assert.deepEqual(
      normalizeAttribution({ utmSource: ' ig\u0000 ', utmMedium: 42, utmCampaign: 'x'.repeat(500), evil: 'drop me' }),
      { utmSource: 'ig', utmCampaign: 'x'.repeat(ATTRIBUTION_VALUE_MAX) },
    );
    assert.deepEqual(normalizeAttribution(['instagram']), {});
    assert.deepEqual(normalizeAttribution('utm_source=instagram'), {});
    assert.equal(normalizeReferralSource(' Instagram '), 'instagram');
    assert.equal(normalizeReferralSource('tiktok'), null);
    assert.equal(normalizeReferralSource(undefined), null);
  });

  test('browser store keeps the last campaign touch until it expires', async (t) => {
    const lib = await import('../src/lib/attribution');
    const memory = new Map<string, string>();
    const g = globalThis as unknown as { window?: unknown };
    const previousWindow = g.window;
    g.window = {
      location: { search: '' },
      localStorage: {
        getItem: (k: string) => memory.get(k) ?? null,
        setItem: (k: string, v: string) => void memory.set(k, v),
        removeItem: (k: string) => void memory.delete(k),
      },
    };
    t.after(() => { g.window = previousWindow; });

    const day = 24 * 60 * 60 * 1000;
    lib.captureAttribution('?utm_source=google&utm_medium=cpc', 1_000);
    lib.captureAttribution('?page=pricing', 2_000); // no UTMs: keeps the earlier touch
    assert.deepEqual(lib.storedAttribution(3_000), { utmSource: 'google', utmMedium: 'cpc' });
    lib.captureAttribution('?utm_source=instagram&utm_campaign=launch', 4_000); // new campaign replaces the whole set
    assert.deepEqual(lib.storedAttribution(5_000), { utmSource: 'instagram', utmCampaign: 'launch' });
    assert.equal(lib.storedAttribution(4_000 + lib.ATTRIBUTION_TTL_MS + day), null);
    assert.equal(memory.size, 0, 'expired attribution is removed');
    lib.captureAttribution('?utm_source=instagram', 10_000);
    lib.clearAttribution();
    assert.equal(lib.storedAttribution(10_001), null);
  });

  test('signup API saves UTMs and the referral answer on the venue, and keeps the 45-day trial', async (t) => {
    const processState = globalThis as typeof globalThis & { orderflowDb?: DatabaseService };
    const previousDb = processState.orderflowDb;
    processState.orderflowDb = db;
    t.after(() => { processState.orderflowDb = previousDb; });

    const signup = (body: Record<string, unknown>) => dispatch(new NextRequest('http://localhost/api/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `203.0.113.${Math.floor(Math.random() * 200) + 1}` },
      body: JSON.stringify({ password: 'attribution-pass-1', fullName: 'Ana Source', countryCode: 'US', ...body }),
    }), ['auth', 'signup']);
    const venueRow = (restaurantId: string) => db.one<Record<string, string | null>>(
      `select r.utm_source, r.utm_medium, r.utm_campaign, r.utm_content, r.referral_source,
              s.status, s.trial_ends_at::text as trial_ends_at
         from restaurants r join subscriptions s on s.restaurant_id = r.id where r.id = $1`,
      [restaurantId],
    );

    const res = await signup({
      email: 'ig-owner@attribution.test', restaurantName: 'Instagram Cafe',
      attribution: { utmSource: 'instagram', utmMedium: 'dm', utmCampaign: 'launch', utmContent: 'angle-a' },
      referralSource: 'instagram',
    });
    const created = await res.json();
    assert.equal(res.status, 200, created.message);
    const row = await venueRow(created.user.restaurantId);
    assert.equal(row?.utm_source, 'instagram');
    assert.equal(row?.utm_medium, 'dm');
    assert.equal(row?.utm_campaign, 'launch');
    assert.equal(row?.utm_content, 'angle-a');
    assert.equal(row?.referral_source, 'instagram');
    assert.equal(row?.status, 'trialing');
    const trialDaysLeft = (Date.parse(row!.trial_ends_at!) - Date.now()) / 86_400_000;
    assert.ok(trialDaysLeft > 44.9 && trialDaysLeft <= 45, `trial is ${trialDaysLeft} days`);
    const auditRow = await db.one<{ metadata: Record<string, unknown> }>(
      "select metadata from audit_logs where restaurant_id = $1 and action = 'signup'", [created.user.restaurantId],
    );
    assert.equal(auditRow?.metadata.utmSource, 'instagram');
    assert.equal(auditRow?.metadata.referralSource, 'instagram');

    // Junk is dropped, not rejected: the owner still gets their venue.
    const junk = await signup({
      email: 'junk@attribution.test', restaurantName: 'Junk Cafe',
      attribution: { utmSource: 'y'.repeat(300), utmMedium: { nested: true } }, referralSource: 'tiktok',
    });
    const junkBody = await junk.json();
    assert.equal(junk.status, 200, junkBody.message);
    const junkRow = await venueRow(junkBody.user.restaurantId);
    assert.equal(junkRow?.utm_source?.length, 120);
    assert.equal(junkRow?.utm_medium, null);
    assert.equal(junkRow?.referral_source, null);

    // Old clients that send neither field are unchanged.
    const plain = await signup({ email: 'plain@attribution.test', restaurantName: 'Plain Cafe' });
    const plainBody = await plain.json();
    assert.equal(plain.status, 200, plainBody.message);
    const plainRow = await venueRow(plainBody.user.restaurantId);
    assert.equal(plainRow?.utm_source, null);
    assert.equal(plainRow?.referral_source, null);
    assert.equal(plainRow?.status, 'trialing');
  });

  test('signup still works on a database without the attribution columns', async (t) => {
    const columns = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'referral_source'];
    await db.query(`alter table restaurants ${columns.map((c) => `drop column ${c}`).join(', ')}`);
    t.after(async () => {
      for (const c of columns) await db.query(`alter table restaurants add column if not exists ${c} text`);
    });
    const warn = t.mock.method(console, 'warn', () => undefined);
    const res = await auth.signup({
      email: 'premigration@attribution.test', password: 'premigration-pass', fullName: 'Pre Migration',
      restaurantName: 'Pre Migration Cafe', countryCode: 'GB',
      attribution: { utmSource: 'instagram' }, referralSource: 'instagram',
    });
    assert.ok(res.token);
    assert.equal(warn.mock.callCount(), 1);
    const auditRow = await db.one<{ metadata: Record<string, unknown> }>(
      "select metadata from audit_logs where restaurant_id = $1 and action = 'signup'", [res.user.restaurantId],
    );
    assert.equal(auditRow?.metadata.utmSource, 'instagram', 'audit log keeps a copy');

    const { dispatchAdmin } = await import('../src/server/admin');
    const processState = globalThis as typeof globalThis & { orderflowDb?: DatabaseService };
    const previousDb = processState.orderflowDb;
    processState.orderflowDb = db;
    const previousEnv = { e: process.env.PLATFORM_ADMIN_EMAIL, p: process.env.PLATFORM_ADMIN_PASSWORD, s: process.env.PLATFORM_ADMIN_SESSION_SECRET };
    process.env.PLATFORM_ADMIN_EMAIL = 'platform-admin@example.test';
    process.env.PLATFORM_ADMIN_PASSWORD = 'platform-admin-password-long';
    process.env.PLATFORM_ADMIN_SESSION_SECRET = 'x'.repeat(40);
    t.after(() => {
      processState.orderflowDb = previousDb;
      for (const [key, value] of [['PLATFORM_ADMIN_EMAIL', previousEnv.e], ['PLATFORM_ADMIN_PASSWORD', previousEnv.p], ['PLATFORM_ADMIN_SESSION_SECRET', previousEnv.s]] as const) {
        if (value === undefined) delete process.env[key]; else process.env[key] = value;
      }
    });
    const login = await dispatchAdmin(new NextRequest('http://127.0.0.1:43123/api/admin/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: process.env.PLATFORM_ADMIN_EMAIL, password: process.env.PLATFORM_ADMIN_PASSWORD }),
    }), '/admin/login');
    const cookie = login.headers.get('set-cookie')?.split(';')[0] ?? '';
    const listed = await dispatchAdmin(new NextRequest('http://127.0.0.1:43123/api/admin/dashboard?q=pre%20migration', { headers: { cookie } }), '/admin/dashboard');
    const body = await listed.json() as { rows: { name: string; referralSource: string | null }[] };
    assert.equal(body.rows[0]?.name, 'Pre Migration Cafe', 'admin venue list loads before the migration');
    assert.equal(body.rows[0]?.referralSource, null);
  });

  test('platform admin venue list shows the signup source', async (t) => {
    const processState = globalThis as typeof globalThis & { orderflowDb?: DatabaseService };
    const previousDb = processState.orderflowDb;
    processState.orderflowDb = db;
    const previousEnv = { e: process.env.PLATFORM_ADMIN_EMAIL, p: process.env.PLATFORM_ADMIN_PASSWORD, s: process.env.PLATFORM_ADMIN_SESSION_SECRET };
    process.env.PLATFORM_ADMIN_EMAIL = 'platform-admin@example.test';
    process.env.PLATFORM_ADMIN_PASSWORD = 'platform-admin-password-long';
    process.env.PLATFORM_ADMIN_SESSION_SECRET = 'x'.repeat(40);
    t.after(() => {
      processState.orderflowDb = previousDb;
      for (const [key, value] of [['PLATFORM_ADMIN_EMAIL', previousEnv.e], ['PLATFORM_ADMIN_PASSWORD', previousEnv.p], ['PLATFORM_ADMIN_SESSION_SECRET', previousEnv.s]] as const) {
        if (value === undefined) delete process.env[key]; else process.env[key] = value;
      }
    });
    const { dispatchAdmin } = await import('../src/server/admin');
    const login = await dispatchAdmin(new NextRequest('http://127.0.0.1:43123/api/admin/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: process.env.PLATFORM_ADMIN_EMAIL, password: process.env.PLATFORM_ADMIN_PASSWORD }),
    }), '/admin/login');
    const cookie = login.headers.get('set-cookie')?.split(';')[0] ?? '';
    await auth.signup({
      email: 'admin-source@attribution.test', password: 'admin-source-pass', fullName: 'Admin Source',
      restaurantName: 'Admin Source Cafe', countryCode: 'US',
      attribution: { utmSource: 'instagram', utmMedium: 'dm', utmCampaign: 'launch' }, referralSource: 'instagram',
    });
    const listed = await dispatchAdmin(new NextRequest('http://127.0.0.1:43123/api/admin/dashboard?q=admin%20source%20cafe', { headers: { cookie } }), '/admin/dashboard');
    const body = await listed.json() as { rows: { name: string; referralSource: string; utmSource: string; utmMedium: string; utmCampaign: string }[] };
    assert.equal(body.rows[0]?.name, 'Admin Source Cafe');
    assert.equal(body.rows[0]?.referralSource, 'instagram');
    assert.equal(body.rows[0]?.utmSource, 'instagram');
    assert.equal(body.rows[0]?.utmMedium, 'dm');
    assert.equal(body.rows[0]?.utmCampaign, 'launch');
  });
});
