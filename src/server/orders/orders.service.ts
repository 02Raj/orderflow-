import { BadRequestException, ForbiddenException, HttpError, NotFoundException } from '../errors';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { DatabaseService, type QueryClient } from '../database/database.service';
import { AuditService } from '../audit/audit.service';
import { isOrderingOpen, RestaurantsService } from '../restaurants/restaurants.service';
import { AuthenticatedUser, FulfillmentType, OrderStatus } from '../common/types';
import { computeBill, itemTaxRateBp, venueTaxProfile, type BillLine, type TaxProfile } from '../common/money';
import { modifierSelectionError } from '../../lib/modifiers';
import { normalizeAllergens } from '../../lib/allergens';
import type { ModifierGroup } from '../../lib/types';
import { tableBillVersion } from '../../lib/table-bill';
import { resolvePaymentMethods } from '../../lib/payment-methods';
import { redeemPickupPromo } from './promo-codes.service';

const LEGACY_PAYMENT_METHODS = ['cash', 'card_terminal', 'upi'];

function isMethodSlug(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9_]{1,40}$/.test(value);
}

export interface CreateOrderLine {
  menuItemId: string;
  quantity: number;
  note?: string | null;
  modifierIds?: string[];
  expectedUnitPriceMinor?: number;
}

export interface GuestOrderInput {
  restaurantId: string;
  tableId?: string | null;
  fulfillmentType?: FulfillmentType;
  clientRef: string;
  customerLabel?: string | null;
  note?: string | null;
  lines: CreateOrderLine[];
  channel?: 'qr' | 'staff';
  expectedTotalMinor?: number;
  guestBillKeyHash?: string;
  allergyRequest?: unknown;
  allergyNote?: unknown;
  tipMinor?: unknown;
  pickupPhone?: unknown;
  scheduledFor?: unknown;
  promoCode?: unknown;
}

const isMinor = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;

export class OrdersService {
  private static readonly buses = new WeakMap<DatabaseService, EventEmitter>();
  readonly events: EventEmitter;

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly restaurants: RestaurantsService,
  ) {
    const existing = OrdersService.buses.get(db);
    this.events = existing ?? new EventEmitter().setMaxListeners(200);
    if (!existing) OrdersService.buses.set(db, this.events);
  }

  async createGuestOrder(input: GuestOrderInput, beforeCreate?: () => Promise<void>) {
    if (!Array.isArray(input.lines) || !input.lines.length) throw new BadRequestException('Add at least one item');
    if (typeof input.clientRef !== 'string' || !input.clientRef || input.clientRef.length > 120) throw new BadRequestException('Invalid order reference');

    const existing = await this.db.one<{ id: string }>(
      'select id from orders where restaurant_id = $1 and client_ref = $2',
      [input.restaurantId, input.clientRef],
    );
    if (existing) return this.findRetriedOrder(input, existing.id);
    await beforeCreate?.();

    const fulfillmentType = input.fulfillmentType ?? 'dine_in';
    if (!['dine_in', 'takeaway'].includes(fulfillmentType)) throw new BadRequestException('Select a valid order type');
    const allergyRequest = input.allergyRequest === undefined ? [] : normalizeAllergens(input.allergyRequest);
    const allergyNote = typeof input.allergyNote === 'string' ? input.allergyNote.trim() : '';
    if (!allergyRequest || (input.allergyNote != null && typeof input.allergyNote !== 'string') || allergyNote.length > 200) {
      throw new BadRequestException('Check the allergy details on your order.');
    }
    const table = input.tableId
      ? await this.db.one<{ id: string; table_number: number }>(
          'select id, table_number from dining_tables where id = $1 and restaurant_id = $2 and is_active = true',
          [input.tableId, input.restaurantId],
        )
      : null;
    if (fulfillmentType === 'dine_in' && !table) throw new BadRequestException('Choose an active table');
    if (fulfillmentType === 'takeaway' && (typeof input.customerLabel !== 'string' || !input.customerLabel.trim())) {
      throw new BadRequestException('Add a customer name for takeaway');
    }

    const restaurant = await this.restaurants.findById(input.restaurantId);
    if (input.channel !== 'staff' && !isOrderingOpen(restaurant)) {
      throw new BadRequestException('This venue is not taking QR orders right now');
    }
    const takeaway = fulfillmentType === 'takeaway';
    if (input.promoCode !== undefined && (!takeaway || input.channel === 'staff')) {
      throw new BadRequestException('Promo codes are for guest pickup orders.');
    }
    const resolvedLines = await this.resolveLines(input.restaurantId, input.lines, (item) => itemTaxRateBp(item, restaurant, takeaway));
    const profile = venueTaxProfile(restaurant, takeaway);
    const billLines = resolvedLines.map((line) => ({ grossMinor: line.unitPriceMinor * line.quantity, taxRateBp: line.taxRateBp }));
    const tipMinor = input.tipMinor ?? 0;
    const phone = typeof input.pickupPhone === 'string' ? input.pickupPhone.trim() : '';
    if ((input.pickupPhone != null && typeof input.pickupPhone !== 'string') || !/^[+\d][\d ()-]{5,24}$|^$/.test(phone)) {
      throw new BadRequestException('Enter a valid phone number, or leave it blank.');
    }
    const scheduledFor = input.scheduledFor == null || input.scheduledFor === '' ? null : new Date(String(input.scheduledFor));
    if (scheduledFor && (Number.isNaN(scheduledFor.getTime()) || scheduledFor.getTime() < Date.now() - 60_000 ||
        scheduledFor.getTime() > Date.now() + 7 * 86_400_000)) {
      throw new BadRequestException('Choose a pickup time within the next 7 days.');
    }
    if ((phone || scheduledFor) && fulfillmentType !== 'takeaway') throw new BadRequestException('Pickup details are for takeaway orders.');
    const createdAt = new Date();
    const businessDate = businessDateFor(createdAt, restaurant.timezone);
    const orderId = randomUUID();
    let committedId: string;
    try {
      committedId = await this.db.transaction(async (tx) => {
        const duplicate = await tx.one<{ id: string }>(
          'select id from orders where restaurant_id = $1 and client_ref = $2',
          [input.restaurantId, input.clientRef],
        );
        if (duplicate) return duplicate.id;
        const promo = input.promoCode === undefined ? null : await redeemPickupPromo(
          tx, input.restaurantId, input.promoCode, billLines.reduce((sum, line) => sum + line.grossMinor, 0),
        );
        const totals = computeBill(billLines, profile, promo?.discount);
        if (!isMinor(tipMinor, totals.totalMinor) || (tipMinor > 0 && !restaurant.tipsEnabled)) {
          throw new BadRequestException('Choose a tip up to the order total.');
        }
        if (input.expectedTotalMinor !== undefined && input.expectedTotalMinor !== totals.totalMinor) {
          throw new HttpError(409, 'Your total changed. Review the updated cart before sending.', { error: 'menu_changed' });
        }
        const sessionId = table && fulfillmentType === 'dine_in'
          ? await this.openTableSession(tx, input.restaurantId, table.id)
          : null;
        const counter = await tx.one<{ last_number: number }>(
          `insert into order_counters (restaurant_id, business_date, last_number)
           values ($1, $2, (select coalesce(max(order_number), 0) + 1 from orders where restaurant_id = $1 and business_date = $2))
           on conflict (restaurant_id, business_date) do update
           set last_number = order_counters.last_number + 1
           returning last_number`,
          [input.restaurantId, businessDate],
        );
        await tx.query(
      `insert into orders (id, restaurant_id, table_id, fulfillment_type, order_number, business_date, channel, status,
                           customer_label, subtotal_minor, tax_minor, total_minor, paid_minor,
                           note, client_ref, created_at, tax_rate_snapshot_bp, tax_inclusive_snapshot, table_session_id, guest_bill_key_hash,
                           allergy_request, allergy_note, service_charge_minor, municipality_fee_minor,
                           service_charge_bp_snapshot, municipality_fee_bp_snapshot, fees_taxable_snapshot,
                           tip_minor, pickup_phone, scheduled_for, discount_minor, discount_reason)
       values ($1, $2, $3, $4, $5, $6, $7, 'new', $8, $9, $10, $11, 0, $12, $13, $14, $15, $16, $17, $18, $19, $20,
               $21, $22, $23, $24, $25, $26, $27, $28, $29, $30)`,
      [
        orderId,
        input.restaurantId,
        table?.id ?? null,
        fulfillmentType,
        counter!.last_number,
        businessDate,
        input.channel ?? 'qr',
        input.customerLabel?.trim() || `Table ${table!.table_number}`,
        totals.subtotalMinor,
        totals.taxMinor,
        totals.totalMinor,
        input.note ?? null,
        input.clientRef,
        createdAt.toISOString(),
        restaurant.taxRateBp,
        restaurant.taxInclusive,
        sessionId,
        sessionId && input.channel !== 'staff' ? input.guestBillKeyHash ?? null : null,
        allergyRequest,
        allergyNote || null,
        totals.serviceChargeMinor,
        totals.municipalityFeeMinor,
        profile.serviceChargeBp,
        profile.municipalityFeeBp,
        profile.feesTaxable,
        tipMinor,
        phone || null,
        scheduledFor?.toISOString() ?? null,
        promo?.discount ?? 0,
        promo ? `Promo code: ${promo.code}` : null,
      ],
        );

        await this.insertLines(tx, input.restaurantId, orderId,
          resolvedLines.map((line) => ({ id: randomUUID(), line })));
        return orderId;
      });
    } catch (error) {
      const duplicate = await this.db.one<{ id: string }>(
        'select id from orders where restaurant_id = $1 and client_ref = $2',
        [input.restaurantId, input.clientRef],
      );
      if (duplicate) return this.findRetriedOrder(input, duplicate.id);
      throw error;
    }

    if (committedId !== orderId) return this.findRetriedOrder(input, committedId);

    const saved = await this.findById(input.restaurantId, orderId);
    this.events.emit(`orders:${input.restaurantId}`, { type: 'created', order: saved });
    return saved;
  }

  private async findRetriedOrder(input: GuestOrderInput, id: string) {
    const order = await this.findById(input.restaurantId, id);
    if (order.channel !== (input.channel ?? 'qr') || order.tableId !== (input.tableId ?? null) ||
        order.fulfillmentType !== (input.fulfillmentType ?? 'dine_in')) {
      throw new BadRequestException('This order reference belongs to a different ticket.');
    }
    return order;
  }

  private async openTableSession(tx: QueryClient, restaurantId: string, tableId: string) {
    const table = await tx.one('select id from dining_tables where id = $1 and restaurant_id = $2 and is_active for update', [tableId, restaurantId]);
    if (!table) throw new BadRequestException('Choose an active table');
    const session = await tx.one<{ id: string }>('select id from table_sessions where table_id = $1 and closed_at is null', [tableId]);
    if (session) return session.id;
    const id = randomUUID();
    await tx.query('insert into table_sessions (id, restaurant_id, table_id) values ($1, $2, $3)', [id, restaurantId, tableId]);
    return id;
  }

  async closeTableBill(user: AuthenticatedUser, sessionId: string, version: unknown, method: unknown, split?: unknown, tipMinor: unknown = 0) {
    if (!isMinor(tipMinor, 10_000_000) || (tipMinor > 0 && !method)) throw new BadRequestException('Enter a valid tip.');
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(sessionId)) throw new NotFoundException('Table bill not found');
    if (typeof version !== 'string' || (method !== null && !isMethodSlug(method))) {
      throw new BadRequestException('Confirm the bill and choose a payment method for any outstanding balance.');
    }
    const second = split as { method?: unknown; amountMinor?: unknown } | null | undefined;
    if (second != null && (!isMethodSlug(second.method) || second.method === method ||
        typeof second.amountMinor !== 'number' || !Number.isSafeInteger(second.amountMinor) || second.amountMinor <= 0)) {
      throw new BadRequestException('Choose a different second method and enter its payment amount.');
    }
    await this.assertMethodsAllowed(user.restaurantId, [
      method as string | null,
      typeof second?.method === 'string' ? second.method : null,
    ]);

    const orderIds = await this.db.transaction(async (tx) => {
      // New tickets and bill closure use the same table lock.
      const table = await tx.one<{ id: string }>(
        `select t.id from dining_tables t join table_sessions s on s.table_id = t.id
         where s.id = $1 and s.restaurant_id = $2 and t.restaurant_id = $2 for update of t`,
        [sessionId, user.restaurantId],
      );
      if (!table) throw new NotFoundException('Table bill not found');
      const session = await tx.one<{ closedAt: string | null }>('select closed_at as "closedAt" from table_sessions where id = $1', [sessionId]);
      if (session?.closedAt) throw new HttpError(409, 'This table bill was already closed. Check the tickets before taking another payment.');

      const orders = (await tx.query<{ id: string; status: string; totalMinor: number; paidMinor: number; updatedAt: string }>(
        `select id, status, total_minor as "totalMinor", paid_minor as "paidMinor", updated_at as "updatedAt"
         from orders where table_session_id = $1 and restaurant_id = $2 order by id for update`,
        [sessionId, user.restaurantId],
      )).rows;
      if (tableBillVersion(orders) !== version) throw new HttpError(409, 'The table bill changed. Review the latest tickets and balance.');
      if (orders.some((order) => !['served', 'cancelled', 'void'].includes(order.status))) {
        throw new BadRequestException('Finish serving or cancel any open tickets before closing the table.');
      }
      const unpaid = orders.filter((order) => order.status === 'served' && order.totalMinor > order.paidMinor);
      if (!!unpaid.length !== !!method) throw new BadRequestException('Confirm the payment method for the current balance.');
      const balance = unpaid.reduce((sum, order) => sum + order.totalMinor - order.paidMinor, 0);
      let secondRemaining = (second?.amountMinor as number | undefined) ?? 0;
      if (second && secondRemaining >= balance) throw new BadRequestException('The second amount must be less than the balance due.');
      if (tipMinor > balance) throw new BadRequestException('Enter a tip up to the balance due.');

      let tipLeft = tipMinor;
      for (const order of unpaid) {
        const due = order.totalMinor - order.paidMinor;
        const secondAmount = Math.min(due, secondRemaining);
        if (due > secondAmount) {
          await this.savePayment(tx, user, order.id, method as string, due - secondAmount, tipLeft);
          tipLeft = 0;
        }
        if (secondAmount > 0) await this.savePayment(tx, user, order.id, second!.method as string, secondAmount);
        secondRemaining -= secondAmount;
      }
      await tx.query('update table_sessions set closed_at = now(), closed_by = $2 where id = $1', [sessionId, user.id]);
      await tx.query('update dining_tables set assistance_requested_at = null, assistance_kind = null where id = (select table_id from table_sessions where id = $1)', [sessionId]);
      await this.audit.record({
        restaurantId: user.restaurantId, userId: user.id, action: 'table_bill.closed',
        entity: 'table_session', entityId: sessionId, metadata: { tableId: table.id, tickets: orders.length },
      }, tx);
      return orders.map((order) => order.id);
    });

    this.events.emit(`orders:${user.restaurantId}`, { type: 'invalidated', order: null });
    return { closed: true, orderIds };
  }

  /** Locks a table bill for settlement and checks staff reviewed its current version. */
  private async lockTableBill(tx: QueryClient, user: AuthenticatedUser, sessionId: string, version: unknown) {
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(sessionId)) throw new NotFoundException('Table bill not found');
    const table = await tx.one<{ id: string }>(
      `select t.id from dining_tables t join table_sessions s on s.table_id = t.id
       where s.id = $1 and s.restaurant_id = $2 and t.restaurant_id = $2 for update of t`,
      [sessionId, user.restaurantId],
    );
    if (!table) throw new NotFoundException('Table bill not found');
    const session = await tx.one<{ closedAt: string | null }>('select closed_at as "closedAt" from table_sessions where id = $1', [sessionId]);
    if (session?.closedAt) throw new HttpError(409, 'This table bill was already closed.');
    const orders = (await tx.query<{ id: string; status: string; totalMinor: number; paidMinor: number; updatedAt: string }>(
      `select id, status, total_minor as "totalMinor", paid_minor as "paidMinor", updated_at as "updatedAt"
       from orders where table_session_id = $1 and restaurant_id = $2 order by created_at, id for update`,
      [sessionId, user.restaurantId],
    )).rows;
    if (tableBillVersion(orders) !== version) throw new HttpError(409, 'The table bill changed. Review the latest tickets and balance.');
    return { tableId: table.id, orders };
  }

  /**
   * Part-pays an open table bill: an amount (split equally) or chosen items (split by item).
   * The table stays open until the balance reaches zero and every ticket is finished.
   */
  async payTableBill(user: AuthenticatedUser, sessionId: string, input: {
    version?: unknown; method?: unknown; amountMinor?: unknown; itemIds?: unknown; tipMinor?: unknown;
  }) {
    const tip = input.tipMinor ?? 0;
    if (!isMethodSlug(input.method) || !isMinor(tip, 10_000_000)) throw new BadRequestException('Choose a payment method and a valid tip.');
    const itemIds = input.itemIds;
    if (itemIds !== undefined && (!Array.isArray(itemIds) || !itemIds.length || itemIds.length > 200 ||
        itemIds.some((id) => typeof id !== 'string'))) {
      throw new BadRequestException('Choose the items being paid for.');
    }
    if (itemIds === undefined && !isMinor(input.amountMinor, 100_000_000)) throw new BadRequestException('Enter the amount being paid.');
    await this.assertMethodsAllowed(user.restaurantId, [input.method]);
    const method = input.method;

    const result = await this.db.transaction(async (tx) => {
      const { orders } = await this.lockTableBill(tx, user, sessionId, input.version);
      const open = orders.filter((order) => !['cancelled', 'void'].includes(order.status) && order.totalMinor > order.paidMinor);
      const balance = open.reduce((sum, order) => sum + order.totalMinor - order.paidMinor, 0);
      const allocations = new Map<string, number>();
      if (itemIds) {
        const { rows: lines } = await tx.query<{ id: string; orderId: string; gross: number; paidAt: string | null }>(
          `select id, order_id as "orderId", line_total_minor as gross, paid_at as "paidAt"
           from order_items where order_id = any($1::uuid[])`, [open.map((order) => order.id)],
        );
        const chosen = new Set(itemIds as string[]);
        if (lines.filter((line) => chosen.has(line.id)).length !== chosen.size || lines.some((line) => chosen.has(line.id) && line.paidAt)) {
          throw new BadRequestException('Some of those items are already paid. Refresh the bill.');
        }
        for (const order of open) {
          const own = lines.filter((line) => line.orderId === order.id);
          const unpaid = own.filter((line) => !line.paidAt);
          const picked = unpaid.filter((line) => chosen.has(line.id));
          if (!picked.length) continue;
          const due = order.totalMinor - order.paidMinor;
          // Each item carries its share of the ticket's tax, fees and discount; the last item settles the rest.
          const gross = own.reduce((sum, line) => sum + line.gross, 0) || 1;
          const amount = picked.length === unpaid.length ? due
            : Math.min(due, picked.reduce((sum, line) => sum + Math.floor((order.totalMinor * line.gross) / gross), 0));
          if (amount > 0) allocations.set(order.id, amount);
        }
        await tx.query('update order_items set paid_at = now() where id = any($1::uuid[])', [[...chosen]]);
      } else {
        let left = input.amountMinor as number;
        if (left <= 0 || left > balance) throw new BadRequestException('Enter an amount up to the balance due.');
        for (const order of open) {
          const amount = Math.min(left, order.totalMinor - order.paidMinor);
          if (amount > 0) allocations.set(order.id, amount);
          left -= amount;
        }
      }
      if (!allocations.size) throw new BadRequestException('Nothing left to pay for those items.');
      let tipLeft = tip;
      for (const [orderId, amount] of allocations) {
        await this.savePayment(tx, user, orderId, method, amount, tipLeft);
        tipLeft = 0;
      }
      const paid = [...allocations.values()].reduce((sum, amount) => sum + amount, 0);
      const finished = orders.every((order) => ['served', 'cancelled', 'void'].includes(order.status));
      const closed = paid === balance && finished;
      if (closed) {
        await tx.query('update table_sessions set closed_at = now(), closed_by = $2 where id = $1', [sessionId, user.id]);
      await tx.query('update dining_tables set assistance_requested_at = null, assistance_kind = null where id = (select table_id from table_sessions where id = $1)', [sessionId]);
        await this.audit.record({
          restaurantId: user.restaurantId, userId: user.id, action: 'table_bill.closed',
          entity: 'table_session', entityId: sessionId, metadata: { tickets: orders.length, split: true },
        }, tx);
      }
      return { paidMinor: paid, balanceMinor: balance - paid, closed };
    });
    this.events.emit(`orders:${user.restaurantId}`, { type: 'invalidated', order: null });
    return result;
  }

  /** Moves an open table bill and its tickets to a free table. */
  async moveTableBill(user: AuthenticatedUser, sessionId: string, targetTableId: unknown) {
    if (typeof targetTableId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(targetTableId)) {
      throw new BadRequestException('Choose a table to move to.');
    }
    const moved = await this.db.transaction(async (tx) => {
      const session = await tx.one<{ tableId: string; closedAt: string | null }>(
        'select table_id as "tableId", closed_at as "closedAt" from table_sessions where id = $1 and restaurant_id = $2',
        [sessionId, user.restaurantId],
      );
      if (!session || session.closedAt) throw new NotFoundException('Open table bill not found');
      if (session.tableId === targetTableId) throw new BadRequestException('The bill is already on that table.');
      // Lock both tables in a fixed order so two moves cannot deadlock.
      const locked = (await tx.query<{ id: string; tableNumber: number }>(
        `select id, table_number as "tableNumber" from dining_tables
         where id = any($1::uuid[]) and restaurant_id = $2 and is_active order by id for update`,
        [[session.tableId, targetTableId], user.restaurantId],
      )).rows;
      const target = locked.find((table) => table.id === targetTableId);
      if (!target) throw new BadRequestException('Choose an active table to move to.');
      if (await tx.one('select id from table_sessions where table_id = $1 and closed_at is null', [targetTableId])) {
        throw new BadRequestException(`Table ${target.tableNumber} already has an open bill.`);
      }
      await tx.query('update table_sessions set table_id = $2 where id = $1', [sessionId, targetTableId]);
      await tx.query(
        `update orders set table_id = $2, updated_at = now(),
           customer_label = case when customer_label = concat('Table ', $4::text) then concat('Table ', $3::text) else customer_label end
         where table_session_id = $1`,
        [sessionId, targetTableId, String(target.tableNumber),
          String(locked.find((table) => table.id === session.tableId)?.tableNumber ?? '')],
      );
      await this.audit.record({
        restaurantId: user.restaurantId, userId: user.id, action: 'table_bill.moved',
        entity: 'table_session', entityId: sessionId, metadata: { from: session.tableId, to: targetTableId },
      }, tx);
      return { tableId: targetTableId, tableNumber: target.tableNumber };
    });
    this.events.emit(`orders:${user.restaurantId}`, { type: 'invalidated', order: null });
    return moved;
  }

  /** Discount or comp on one unpaid ticket. Lowers the taxable price, so tax and fees are recalculated. */
  async setDiscount(user: AuthenticatedUser, orderId: string, input: { amountMinor?: unknown; percentBp?: unknown; reason?: unknown }) {
    const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
    const byPercent = input.percentBp !== undefined;
    if ((byPercent ? !isMinor(input.percentBp, 10_000) : !isMinor(input.amountMinor, 100_000_000)) ||
        (!reason && (byPercent ? input.percentBp : input.amountMinor) !== 0) || reason.length > 160) {
      throw new BadRequestException('Enter a discount and a reason.');
    }
    const restaurant = await this.restaurants.findById(user.restaurantId);
    await this.db.transaction(async (tx) => {
      const order = await tx.one<{
        status: string; paid: number; subtotal: number; tax: number; total: number; rate: number | null; inclusive: boolean | null;
        service: number; municipality: number; serviceBp: number | null; municipalityBp: number | null; feesTaxable: boolean | null;
        discount: number;
      }>(
        `select status, paid_minor as paid, subtotal_minor as subtotal, tax_minor as tax, total_minor as total,
                tax_rate_snapshot_bp as rate, tax_inclusive_snapshot as inclusive,
                service_charge_minor as service, municipality_fee_minor as municipality,
                service_charge_bp_snapshot as "serviceBp", municipality_fee_bp_snapshot as "municipalityBp",
                fees_taxable_snapshot as "feesTaxable", discount_minor as discount
         from orders where id = $1 and restaurant_id = $2 for update`,
        [orderId, user.restaurantId],
      );
      if (!order) throw new NotFoundException('Order not found');
      if (['cancelled', 'void'].includes(order.status) || order.paid > 0) {
        throw new BadRequestException('Discounts can only be applied to unpaid tickets.');
      }
      const { rows } = await tx.query<{ gross: number; rate: number | null }>(
        'select line_total_minor as gross, tax_rate_bp as rate from order_items where order_id = $1', [orderId],
      );
      const lines: BillLine[] = rows.map((row) => ({ grossMinor: row.gross, taxRateBp: row.rate }));
      const gross = lines.reduce((sum, line) => sum + line.grossMinor, 0);
      const tax: TaxProfile = {
        taxRateBp: order.rate ?? restaurant.taxRateBp,
        taxInclusive: order.inclusive ?? restaurant.taxInclusive,
        serviceChargeBp: order.serviceBp ?? 0,
        municipalityFeeBp: order.municipalityBp ?? 0,
        feesTaxable: order.feesTaxable ?? false,
      };
      const original = computeBill(lines, tax, order.discount);
      if (original.totalMinor !== order.total || original.taxMinor !== order.tax) {
        throw new BadRequestException('This ticket uses earlier tax settings and cannot be repriced safely.');
      }
      const discount = byPercent ? Math.round((gross * (input.percentBp as number)) / 10_000) : input.amountMinor as number;
      if (discount > gross) throw new BadRequestException('The discount cannot be more than the items on the ticket.');
      const totals = computeBill(lines, tax, discount);
      await tx.query(
        `update orders set subtotal_minor = $2, tax_minor = $3, total_minor = $4, service_charge_minor = $5,
           municipality_fee_minor = $6, discount_minor = $7, discount_reason = $8, updated_at = now()
         where id = $1`,
        [orderId, totals.subtotalMinor, totals.taxMinor, totals.totalMinor, totals.serviceChargeMinor,
          totals.municipalityFeeMinor, discount, discount ? reason : null],
      );
      await this.audit.record({
        restaurantId: user.restaurantId, userId: user.id, action: discount === gross && discount > 0 ? 'order.comped' : 'order.discounted',
        entity: 'order', entityId: orderId, metadata: { discountMinor: discount, previousMinor: order.discount, reason },
      }, tx);
    });
    return this.publishUpdate(user.restaurantId, orderId);
  }

  /** One private rating per served order. The guest is shown the public review link whatever they rate. */
  async saveFeedback(restaurantId: string, orderId: string, rating: unknown, comment: unknown) {
    const text = typeof comment === 'string' ? comment.trim() : '';
    if (!Number.isInteger(rating) || (rating as number) < 1 || (rating as number) > 5 ||
        (comment != null && typeof comment !== 'string') || text.length > 1000) {
      throw new BadRequestException('Choose 1 to 5 stars.');
    }
    const order = await this.db.one<{ status: string }>('select status from orders where id = $1 and restaurant_id = $2', [orderId, restaurantId]);
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'served') throw new BadRequestException('You can rate your visit once your order is served.');
    const saved = await this.db.query(
      `insert into guest_feedback (id, restaurant_id, order_id, rating, comment) values ($1, $2, $3, $4, $5)
       on conflict (order_id) do nothing`,
      [randomUUID(), restaurantId, orderId, rating, text || null],
    );
    if (!saved.rowCount) throw new HttpError(409, 'Thanks, we already have your feedback for this order.');
    return { saved: true };
  }

  /** Guest "call staff" or "request bill" from the QR table page. */
  async requestAssistance(restaurantId: string, tableId: string, kind: unknown) {
    if (kind !== 'waiter' && kind !== 'bill') throw new BadRequestException('Choose what you need.');
    const result = await this.db.query(
      `update dining_tables set assistance_requested_at = now(), assistance_kind = $3
       where id = $1 and restaurant_id = $2 and is_active`,
      [tableId, restaurantId, kind],
    );
    if (!result.rowCount) throw new NotFoundException('Table not found');
    this.events.emit(`orders:${restaurantId}`, { type: 'invalidated', order: null });
    return { requested: kind };
  }

  async clearAssistance(user: AuthenticatedUser, tableId: string) {
    await this.db.query(
      'update dining_tables set assistance_requested_at = null, assistance_kind = null where id = $1 and restaurant_id = $2',
      [tableId, user.restaurantId],
    );
    this.events.emit(`orders:${user.restaurantId}`, { type: 'invalidated', order: null });
    return { cleared: true };
  }

  private async resolveLines(
    restaurantId: string,
    lines: CreateOrderLine[],
    taxRate: (item: { taxRateBp: number | null; taxCategory: string }) => number,
  ) {
    const idsByLine = lines.map((line) => {
      const ids = line.modifierIds ?? [];
      if (!Array.isArray(ids) || ids.length > 200 || ids.some((id) => typeof id !== 'string') || ids.length !== new Set(ids).size) {
        throw new BadRequestException('Choose each item option at most once.');
      }
      return ids;
    });
    const items = await this.db.many<{
      id: string;
      name: string;
      price_minor: number;
      is_available: boolean;
      archived_at: string | null;
      prep_station: string | null;
      allergens: string[] | null;
      tax_rate_bp: number | null;
      tax_category: string;
      groups: ModifierGroup[];
      options: { id: string; name: string; groupId: string | null; price_adjustment_minor: number }[];
    }>(
      `select i.id, i.name, i.price_minor, i.is_available, i.archived_at, i.prep_station, i.tax_rate_bp, i.tax_category,
         case when i.allergens_confirmed_at is null then null else i.allergens end as allergens,
         coalesce((select json_agg(json_build_object('id', g.id, 'name', g.name, 'minChoices', g.min_choices, 'maxChoices', g.max_choices))
                   from menu_modifier_groups g where g.menu_item_id = i.id), '[]'::json) as groups,
         coalesce((select json_agg(json_build_object('id', m.id, 'name', m.name, 'groupId', m.group_id,
                   'price_adjustment_minor', m.price_adjustment_minor) order by m.name, m.id)
                   from menu_modifiers m where m.menu_item_id = i.id and m.is_active), '[]'::json) as options
       from menu_items i where i.id = any($1::uuid[]) and i.restaurant_id = $2`,
      [[...new Set(lines.map((line) => line.menuItemId))], restaurantId],
    );
    const byId = new Map(items.map((item) => [item.id, item]));
    return lines.map((line, index) => {
      const ids = idsByLine[index];
      const item = byId.get(line.menuItemId.toLowerCase());
      const menuChanged = (message: string) => line.expectedUnitPriceMinor === undefined
        ? new BadRequestException(message)
        : new HttpError(409, message, { error: 'menu_changed' });
      if (!item || item.archived_at || !item.is_available) {
        throw menuChanged('One of the items is no longer available.');
      }

      const modifiers = item.options.filter((option) => ids.includes(option.id));
      if (modifiers.length !== ids.length) {
        throw menuChanged('An option is no longer available. Review the item options and try again.');
      }
      const invalid = modifierSelectionError(item.groups, item.options, ids);
      if (invalid) throw menuChanged(`${item.name} · ${invalid}`);
      if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 99) {
        throw new BadRequestException('Quantity must be between 1 and 99');
      }
      const quantity = line.quantity;
      const unit = item.price_minor + modifiers.reduce((sum, m) => sum + m.price_adjustment_minor, 0);
      if (line.expectedUnitPriceMinor !== undefined && line.expectedUnitPriceMinor !== unit) {
        throw menuChanged(`The price of ${item.name} changed.`);
      }
      return {
        menuItemId: item.id,
        name: item.name,
        unitPriceMinor: unit,
        quantity,
        note: line.note ?? null,
        prepStation: item.prep_station,
        allergens: item.allergens,
        taxRateBp: taxRate({ taxRateBp: item.tax_rate_bp, taxCategory: item.tax_category }),
        modifiers: modifiers.map((option) => {
          const group = item.groups.find((entry) => entry.id === option.groupId);
          return group ? { ...option, name: `${group.name}: ${option.name}` } : option;
        }),
      };
    });
  }

  private async insertLines(
    tx: QueryClient, restaurantId: string, orderId: string,
    items: { id: string; line: Awaited<ReturnType<OrdersService['resolveLines']>>[number] }[],
  ) {
    const rows = items.map(({ id, line }) => ({
      id, menu_item_id: line.menuItemId, name: line.name, unit: line.unitPriceMinor,
      quantity: line.quantity, note: line.note, prep_station: line.prepStation, allergens: line.allergens,
      tax_rate_bp: line.taxRateBp,
    }));
    await tx.query(
      `insert into order_items (id, order_id, restaurant_id, menu_item_id, name_snapshot,
                                unit_price_minor, quantity, line_total_minor, note, status, prep_station, allergens_snapshot, tax_rate_bp)
       select id, $1, $2, menu_item_id, name, unit, quantity, unit * quantity, note, 'pending', prep_station, allergens, tax_rate_bp
       from jsonb_to_recordset($3::jsonb) as line(
         id uuid, menu_item_id uuid, name text, unit integer, quantity integer, note text, prep_station text, allergens text[],
         tax_rate_bp integer
       )`,
      [orderId, restaurantId, JSON.stringify(rows)],
    );
    const modifiers = items.flatMap(({ id, line }) => line.modifiers.map((modifier) => ({
      id: randomUUID(), order_item_id: id, name: modifier.name, adjustment: modifier.price_adjustment_minor,
    })));
    if (!modifiers.length) return;
    await tx.query(
      `insert into order_item_modifiers (id, order_item_id, modifier_name, price_adjustment_minor)
       select id, order_item_id, name, adjustment
       from jsonb_to_recordset($1::jsonb) as modifier(id uuid, order_item_id uuid, name text, adjustment integer)`,
      [JSON.stringify(modifiers)],
    );
  }

  async createStaffOrder(user: AuthenticatedUser, input: GuestOrderInput, beforeCreate?: () => Promise<void>) {
    return this.createGuestOrder({ ...input, restaurantId: user.restaurantId, channel: 'staff' }, beforeCreate);
  }

  async correctItem(user: AuthenticatedUser, orderId: string, itemId: string, patch: {
    quantity: number; expectedQuantity: number; reason: string;
  }, addedLine?: CreateOrderLine) {
    const reason = typeof patch.reason === 'string' ? patch.reason.trim() : '';
    if (!reason || reason.length > 160 || !Number.isInteger(patch.quantity) || patch.quantity < 0 || patch.quantity > 99) {
      throw new BadRequestException('Set a quantity from 0 to 99 and enter a correction reason.');
    }
    const restaurant = await this.restaurants.findById(user.restaurantId);
    const orderType = await this.db.one<{ takeaway: boolean }>(
      `select fulfillment_type = 'takeaway' as takeaway from orders where id = $1 and restaurant_id = $2`,
      [orderId, user.restaurantId],
    );
    if (!orderType) throw new NotFoundException('Order not found');
    const [addition] = addedLine
      ? await this.resolveLines(user.restaurantId, [addedLine], (item) => itemTaxRateBp(item, restaurant, orderType.takeaway))
      : [];
    const summary = await this.db.transaction(async (tx) => {
      const order = await tx.one<{
        status: string; paid: number; subtotal: number; tax: number; total: number; rate: number | null; inclusive: boolean | null;
        service: number; municipality: number; serviceBp: number | null; municipalityBp: number | null; feesTaxable: boolean | null;
        discount: number;
      }>(
        `select status, paid_minor as paid, subtotal_minor as subtotal, tax_minor as tax, total_minor as total,
                tax_rate_snapshot_bp as rate, tax_inclusive_snapshot as inclusive,
                service_charge_minor as service, municipality_fee_minor as municipality,
                service_charge_bp_snapshot as "serviceBp", municipality_fee_bp_snapshot as "municipalityBp",
                fees_taxable_snapshot as "feesTaxable", discount_minor as discount
         from orders where id = $1 and restaurant_id = $2 for update`,
        [orderId, user.restaurantId],
      );
      if (!order) throw new NotFoundException('Order not found');
      if (!['new', 'accepted', 'preparing', 'ready'].includes(order.status) || order.paid > 0) {
        throw new BadRequestException('Only open, unpaid tickets can be corrected.');
      }
      const existing = await tx.one<{ name: string; quantity: number; unit: number }>(
        'select name_snapshot as name, quantity, unit_price_minor as unit from order_items where id = $1 and order_id = $2',
        [itemId, orderId],
      );
      if (addition && existing) throw new BadRequestException('This item has already been added.');
      const line = addition ? { name: addition.name, quantity: 0, unit: addition.unitPriceMinor } : existing;
      if (!line) throw new NotFoundException('Order item not found');
      if (line.quantity !== patch.expectedQuantity || line.quantity === patch.quantity) {
        throw new BadRequestException('Quantity is unchanged or has already changed. Refresh the ticket.');
      }
      const { rows: basket } = await tx.query<{ id: string; gross: number; rate: number | null }>(
        'select id, line_total_minor as gross, tax_rate_bp as rate from order_items where order_id = $1',
        [orderId],
      );
      if (!basket.length || (basket.length === 1 && patch.quantity === 0)) {
        throw new BadRequestException('Cancel the whole ticket to remove its last item.');
      }
      const tax: TaxProfile = {
        taxRateBp: order.rate ?? restaurant.taxRateBp,
        taxInclusive: order.inclusive ?? restaurant.taxInclusive,
        serviceChargeBp: order.serviceBp ?? 0,
        municipalityFeeBp: order.municipalityBp ?? 0,
        feesTaxable: order.feesTaxable ?? false,
      };
      const lines: BillLine[] = basket.map((entry) => ({ grossMinor: entry.gross, taxRateBp: entry.rate }));
      const original = computeBill(lines, tax, order.discount);
      if (original.taxMinor !== order.tax || original.subtotalMinor !== order.subtotal || original.totalMinor !== order.total ||
          original.serviceChargeMinor !== order.service || original.municipalityFeeMinor !== order.municipality) {
        throw new BadRequestException('This ticket uses earlier tax settings and cannot be repriced safely.');
      }
      const changedRate = addition ? addition.taxRateBp : basket.find((entry) => entry.id === itemId)?.rate;
      const totals = computeBill([...lines, { grossMinor: (patch.quantity - line.quantity) * line.unit, taxRateBp: changedRate }], tax, order.discount);
      if (addition) {
        await this.insertLines(tx, user.restaurantId, orderId, [{ id: itemId, line: addition }]);
      } else if (patch.quantity === 0) {
        await tx.query('delete from order_items where id = $1 and order_id = $2', [itemId, orderId]);
      } else {
        await tx.query(
          `update order_items set quantity = $2, line_total_minor = $2 * unit_price_minor,
             status = case when $2 > quantity then 'pending' else status end where id = $1`,
          [itemId, patch.quantity],
        );
      }
      const message = `${line.name}: ${line.quantity} → ${patch.quantity}. ${reason}`;
      await tx.query(
        `update orders set subtotal_minor = $2, tax_minor = $3, total_minor = $4,
           service_charge_minor = $7, municipality_fee_minor = $8,
           correction_summary = concat_ws(chr(10), nullif(correction_summary, ''), $5::text),
           status = case when status = 'ready' and $6 then 'preparing' else status end,
           ready_at = case when status = 'ready' and $6 then null else ready_at end, updated_at = now()
         where id = $1`,
        [orderId, totals.subtotalMinor, totals.taxMinor, totals.totalMinor, message, patch.quantity > line.quantity,
          totals.serviceChargeMinor, totals.municipalityFeeMinor],
      );
      return message;
    });
    await this.audit.record({
      restaurantId: user.restaurantId, userId: user.id, action: 'order.item.corrected',
      entity: 'order', entityId: orderId, metadata: { itemId, summary },
    });
    return this.publishUpdate(user.restaurantId, orderId);
  }

  async addItem(user: AuthenticatedUser, orderId: string, line: CreateOrderLine, itemId: string, reason: string) {
    if (!line || typeof itemId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(itemId)) {
      throw new BadRequestException('Choose a menu item and quantity.');
    }
    return this.correctItem(user, orderId, itemId, { quantity: line.quantity, expectedQuantity: 0, reason }, line);
  }

  private async assertMethodsAllowed(restaurantId: string, methods: Array<string | null | undefined>) {
    const needed = methods.filter((m): m is string => Boolean(m));
    if (!needed.length) return;
    const restaurant = await this.restaurants.findById(restaurantId);
    const allowed = new Set([
      ...LEGACY_PAYMENT_METHODS,
      ...resolvePaymentMethods(restaurant.paymentMethods, restaurant.countryCode).map((m) => m.id),
    ]);
    for (const method of needed) {
      if (!allowed.has(method)) {
        throw new BadRequestException('Choose an active payment method for this venue.');
      }
    }
  }

  async recordPayment(user: AuthenticatedUser, orderId: string, method: string, expectedTotal: number, tipMinor: unknown = 0) {
    if (!isMethodSlug(method) || !Number.isInteger(expectedTotal) || expectedTotal <= 0) {
      throw new BadRequestException('Choose a payment method and confirm the ticket total.');
    }
    if (!isMinor(tipMinor, expectedTotal)) throw new BadRequestException('Enter a tip up to the bill total.');
    await this.assertMethodsAllowed(user.restaurantId, [method]);
    await this.db.transaction(async (tx) => {
      const order = await tx.one<{ status: string; paid: number; total: number; sessionId: string | null }>(
        'select status, paid_minor as paid, total_minor as total, table_session_id as "sessionId" from orders where id = $1 and restaurant_id = $2 for update',
        [orderId, user.restaurantId],
      );
      if (!order) throw new NotFoundException('Order not found');
      if (await this.isTableBillClosed(tx, order.sessionId)) throw new BadRequestException('This table bill is already closed.');
      if (order.paid > 0) throw new BadRequestException('Payment is already recorded for this ticket.');
      if (order.total !== expectedTotal || !['accepted', 'preparing', 'ready', 'served'].includes(order.status)) {
        throw new BadRequestException('The ticket has changed. Check the current balance before recording payment.');
      }
      await this.savePayment(tx, user, orderId, method, expectedTotal, tipMinor);
    });
    return this.publishUpdate(user.restaurantId, orderId);
  }

  private async isTableBillClosed(tx: QueryClient, sessionId: string | null) {
    return !!sessionId && !!await tx.one('select id from table_sessions where id = $1 and closed_at is not null', [sessionId]);
  }

  private async savePayment(tx: QueryClient, user: AuthenticatedUser, orderId: string, method: string, amount: number, tip = 0) {
    await tx.query(
      'insert into payments (id, order_id, restaurant_id, method, amount_minor, received_by, tip_minor) values ($1, $2, $3, $4, $5, $6, $7)',
      [randomUUID(), orderId, user.restaurantId, method, amount, user.id, tip],
    );
    await tx.query('update orders set paid_minor = paid_minor + $2, updated_at = now() where id = $1', [orderId, amount]);
    await this.audit.record({
      restaurantId: user.restaurantId, userId: user.id, action: 'order.payment.recorded',
      entity: 'order', entityId: orderId, metadata: { method, amountMinor: amount, tipMinor: tip },
    }, tx);
  }

  async reversePayment(user: AuthenticatedUser, orderId: string, reason: unknown, expectedUpdatedAt: unknown) {
    const note = typeof reason === 'string' ? reason.trim() : '';
    if (!note || note.length > 160 || typeof expectedUpdatedAt !== 'string' || !Number.isFinite(Date.parse(expectedUpdatedAt))) {
      throw new BadRequestException('Enter a reason and confirm the current payment.');
    }
    await this.db.transaction(async (tx) => {
      const order = await tx.one<{ paid: number; updatedAt: string }>(
        'select paid_minor as paid, updated_at as "updatedAt" from orders where id = $1 and restaurant_id = $2 for update',
        [orderId, user.restaurantId],
      );
      if (!order) throw new NotFoundException('Order not found');
      if (order.paid <= 0 || new Date(order.updatedAt).getTime() !== Date.parse(expectedUpdatedAt)) {
        throw new BadRequestException('The ticket changed. Check the current payment before reversing.');
      }
      const payments = (await tx.query<{ id: string; method: string; amount: number; tip: number }>(
        `select p.id, p.method, p.amount_minor as amount, p.tip_minor as tip from payments p where p.order_id = $1 and p.amount_minor > 0
         and not exists (select 1 from payments r where r.order_id = p.order_id and r.amount_minor < 0
           and r.reference like concat('Reversal of ', p.id::text, ':%'))`, [orderId],
      )).rows;
      if (payments.reduce((sum, payment) => sum + payment.amount, 0) !== order.paid) {
        throw new BadRequestException('Payment history needs manual review.');
      }
      for (const payment of payments) {
        await tx.query(
          `insert into payments (id, order_id, restaurant_id, method, amount_minor, received_by, reference, tip_minor)
           values ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [randomUUID(), orderId, user.restaurantId, payment.method, -payment.amount, user.id, `Reversal of ${payment.id}: ${note}`, -payment.tip],
        );
      }
      await tx.query('update orders set paid_minor = 0, updated_at = now() where id = $1', [orderId]);
      await tx.query('update order_items set paid_at = null where order_id = $1', [orderId]);
      await this.audit.record({
        restaurantId: user.restaurantId, userId: user.id, action: 'order.payment.reversed',
        entity: 'order', entityId: orderId, metadata: { reason: note, amountMinor: order.paid },
      }, tx);
    });
    return this.publishUpdate(user.restaurantId, orderId);
  }

  private async publishUpdate(restaurantId: string, orderId: string) {
    const saved = await this.findById(restaurantId, orderId);
    this.events.emit(`orders:${restaurantId}`, { type: 'updated', order: saved });
    return saved;
  }

  async acknowledgeCorrections(user: AuthenticatedUser, orderId: string, summary: unknown) {
    if (typeof summary !== 'string' || !summary) throw new BadRequestException('Select the corrections you reviewed.');
    const updated = await this.db.one(
      `update orders set correction_summary = null, updated_at = now()
       where id = $1 and restaurant_id = $2 and correction_summary = $3 returning id`,
      [orderId, user.restaurantId, summary],
    );
    if (!updated) throw new BadRequestException('The ticket changed. Review the latest corrections.');
    return this.publishUpdate(user.restaurantId, orderId);
  }

  async setStatus(user: AuthenticatedUser, orderId: string, status: OrderStatus, reason?: string, completeItems = false, expectedUpdatedAt?: string) {
    const order = await this.findById(user.restaurantId, orderId);
    if (status === 'served' && order.fulfillmentType === 'takeaway' && user.role === 'kitchen') {
      throw new ForbiddenException('Counter staff confirm takeaway handover.');
    }
    const allowed = allowedTransitions(order.status as OrderStatus);
    if (!allowed.includes(status)) {
      throw new BadRequestException(`Cannot move an order from ${order.status} to ${status}`);
    }

    const stamp =
      status === 'accepted'
        ? 'accepted_at'
        : status === 'preparing'
          ? 'preparing_at'
          : status === 'ready'
            ? 'ready_at'
            : status === 'served'
              ? 'served_at'
              : status === 'cancelled'
                ? 'voided_at'
                : null;

    await this.db.transaction(async (tx) => {
      const locked = await tx.one<{ status: string; paid_minor: number; updated_at: string }>(
        'select status, paid_minor, updated_at from orders where id = $1 and restaurant_id = $2 for update',
        [orderId, user.restaurantId],
      );
      if (!locked || locked.status !== order.status) throw new BadRequestException('Ticket status changed. Check the latest status and try again.');
      if (status === 'cancelled' && locked.paid_minor > 0) throw new BadRequestException('A paid ticket requires a payment reversal before cancellation.');
      if (status === 'ready') {
        if (completeItems === true) {
          if (new Date(locked.updated_at).getTime() !== Date.parse(expectedUpdatedAt ?? '')) {
            throw new BadRequestException('Ticket changed. Review its items before marking them ready.');
          }
          await tx.query("update order_items set status = 'ready' where order_id = $1", [orderId]);
        }
        else if (await tx.one("select id from order_items where order_id = $1 and status <> 'ready' limit 1", [orderId])) {
          throw new BadRequestException('Finish the remaining items or choose Mark all items ready.');
        }
      }
      await tx.query(
        `update orders
         set status = $1,
             updated_at = now(),
             rejection_reason = coalesce($2, rejection_reason),
             void_reason = case when $1 = 'cancelled' then $2 else void_reason end
             ${stamp ? `, ${stamp} = now()` : ''}
             ${status === 'served' || status === 'cancelled' ? ', closed_at = now()' : ''}
         where id = $3 and restaurant_id = $4`,
        [status, reason ?? null, orderId, user.restaurantId],
      );
    });

    await this.audit.record({
      restaurantId: user.restaurantId,
      userId: user.id,
      action: `order.${status}`,
      entity: 'order',
      entityId: orderId,
      metadata: { from: order.status, reason: reason ?? null },
    });

    const saved = await this.findById(user.restaurantId, orderId);
    this.events.emit(`orders:${user.restaurantId}`, { type: 'updated', order: saved });
    return saved;
  }

  async setItemStatus(
    user: AuthenticatedUser,
    orderId: string,
    itemId: string,
    status: 'pending' | 'preparing' | 'ready',
  ) {
    const order = await this.findById(user.restaurantId, orderId);
    const item = order.items.find((row) => row.id === itemId);
    if (!item) throw new NotFoundException('Order item not found');
    const allowed = allowedItemTransitions(item.status);
    if (!allowed.includes(status)) {
      throw new BadRequestException(`Cannot move an item from ${item.status} to ${status}`);
    }

    await this.db.transaction(async (tx) => {
      const locked = await tx.one<{ status: string }>(
        'select status from orders where id = $1 and restaurant_id = $2 for update', [orderId, user.restaurantId],
      );
      if (!locked || ['ready', 'served', 'cancelled', 'void'].includes(locked.status)) {
        throw new BadRequestException('This ticket is no longer accepting item updates.');
      }
      const changed = await tx.one(
        'update order_items set status = $1 where id = $2 and order_id = $3 and status = $4 and quantity = $5 returning id',
        [status, itemId, orderId, item.status, item.quantity],
      );
      if (!changed) throw new BadRequestException('Item changed. Check the ticket and retry.');
      await tx.query('update orders set updated_at = now() where id = $1', [orderId]);
    });

    await this.audit.record({
      restaurantId: user.restaurantId,
      userId: user.id,
      action: `order.item.${status}`,
      entity: 'order_item',
      entityId: itemId,
      metadata: { orderId, from: item.status },
    });

    const saved = await this.findById(user.restaurantId, orderId);
    this.events.emit(`orders:${user.restaurantId}`, { type: 'updated', order: saved });
    return saved;
  }

  async recall(user: AuthenticatedUser, orderId: string) {
    await this.db.transaction(async (tx) => {
      const order = await tx.one<{ sessionId: string | null }>(
        'select table_session_id as "sessionId" from orders where id = $1 and restaurant_id = $2 for update',
        [orderId, user.restaurantId],
      );
      if (!order || await this.isTableBillClosed(tx, order.sessionId)) throw new BadRequestException('This ticket is no longer available to recall');
      const updated = await tx.query(
      `update orders
       set status = 'ready', updated_at = now(), served_at = null, closed_at = null
       where id = $1 and restaurant_id = $2 and status = 'served'
         and served_at >= now() - interval '30 minutes'
       returning id`,
      [orderId, user.restaurantId],
    );
      if (!updated.rows.length) throw new BadRequestException('This ticket is no longer available to recall');
    });
    await this.audit.record({
      restaurantId: user.restaurantId,
      userId: user.id,
      action: 'order.recalled',
      entity: 'order',
      entityId: orderId,
      metadata: { from: 'served', to: 'ready' },
    });
    const saved = await this.findById(user.restaurantId, orderId);
    this.events.emit(`orders:${user.restaurantId}`, { type: 'updated', order: saved });
    return saved;
  }

  async findById(restaurantId: string, orderId: string) {
    const order = await this.db.one<OrderRow>(`${ORDER_SELECT} where o.id = $1 and o.restaurant_id = $2`, [
      orderId,
      restaurantId,
    ]);
    if (!order) throw new NotFoundException('Order not found');

    const items = await this.db.many<OrderItemRow>(
      `select id, menu_item_id as "menuItemId", name_snapshot as "name",
              unit_price_minor as "unitPriceMinor", quantity, line_total_minor as "lineTotalMinor",
              note, status, prep_station as "prepStation", allergens_snapshot as "allergens", paid_at as "paidAt"
       from order_items where order_id = $1 order by created_at`,
      [orderId],
    );

    const modifiers = items.length
      ? await this.db.many<{ orderItemId: string; name: string; priceAdjustmentMinor: number }>(
          `select oi.id as "orderItemId", m.modifier_name as name, m.price_adjustment_minor as "priceAdjustmentMinor"
           from order_item_modifiers m
           join order_items oi on oi.id = m.order_item_id
           where oi.order_id = $1`,
          [orderId],
        )
      : [];

    return {
      ...order,
      items: items.map((item) => ({
        ...item,
        modifiers: modifiers.filter((m) => m.orderItemId === item.id),
      })),
    };
  }

  async list(
    restaurantId: string,
    filter: {
      status?: string;
      businessDate?: string;
      limit?: number;
      activeOnly?: boolean;
      recentServed?: boolean;
      includeOpenBills?: boolean;
      tableSessionId?: string;
      guestBill?: { tableId: string; keyHash: string };
    },
  ) {
    const conditions = ['o.restaurant_id = $1'];
    const values: unknown[] = [restaurantId];

    if (filter.recentServed) {
      conditions.push("o.status = 'served' and o.served_at >= now() - interval '30 minutes' and s.closed_at is null");
    } else if (filter.activeOnly) {
      conditions.push(`o.status in ('new','accepted','preparing','ready')`);
    } else if (filter.status && filter.status !== 'all') {
      values.push(filter.status);
      conditions.push(`o.status = $${values.length}`);
    }
    if (filter.businessDate) {
      values.push(filter.businessDate);
      conditions.push(`o.business_date = $${values.length}`);
    }
    let limit = '';
    // Service boards need every open ticket. Cap only history queries.
    if (filter.guestBill) {
      const tableParam = values.push(filter.guestBill.tableId);
      const keyParam = values.push(filter.guestBill.keyHash);
      conditions.push(`o.table_id = $${tableParam} and o.guest_bill_key_hash = $${keyParam}
        and s.id is not null and s.closed_at is null and o.status not in ('cancelled', 'void')`);
    } else if (filter.tableSessionId) {
      values.push(filter.tableSessionId);
      conditions.push(`o.table_session_id = $${values.length}`);
    } else if (filter.includeOpenBills) {
      conditions.push(`(o.table_session_id is not null and s.closed_at is null or o.id in (
        select id from orders where restaurant_id = $1 order by created_at desc, id limit 80
      ))`);
    } else if (!filter.activeOnly && !filter.recentServed) {
      values.push(Math.min(filter.limit ?? 80, 200));
      limit = ` limit $${values.length}`;
    }

    const sort = filter.recentServed ? 'o.served_at desc' : 'o.created_at desc';
    const orders = await this.db.many<OrderRow>(
      `${ORDER_SELECT} where ${conditions.join(' and ')} order by ${sort}, o.id${limit}`,
      values,
    );
    if (!orders.length) return [];

    const items = await this.db.many<OrderItemRow & { orderId: string }>(
      `select id, order_id as "orderId", name_snapshot as name, quantity, note, status,
              unit_price_minor as "unitPriceMinor", line_total_minor as "lineTotalMinor", prep_station as "prepStation",
              allergens_snapshot as "allergens", paid_at as "paidAt"
       from order_items where order_id = any($1::uuid[])`,
      [orders.map((o) => o.id)],
    );
    const modifiers = await this.db.many<{ orderItemId: string; name: string }>(
      `select order_item_id as "orderItemId", modifier_name as name
       from order_item_modifiers where order_item_id = any($1::uuid[])`,
      [items.map((i) => i.id)],
    );

    return orders.map((order) => ({
      ...order,
      items: items
        .filter((item) => item.orderId === order.id)
        .map((item) => ({
          ...item,
          modifiers: modifiers.filter((m) => m.orderItemId === item.id),
        })),
    }));
  }

  async currentBusinessDate(restaurantId: string) {
    const restaurant = await this.restaurants.findById(restaurantId);
    return businessDateFor(new Date(), restaurant.timezone);
  }

  async getOpenTableBillForGuest(restaurantId: string, tableId: string, keyHash: string) {
    const billable = await this.list(restaurantId, { guestBill: { tableId, keyHash } });
    if (!billable.length) return null;
    const subtotalMinor = billable.reduce((sum, t) => sum + t.subtotalMinor, 0);
    const taxMinor = billable.reduce((sum, t) => sum + t.taxMinor, 0);
    const serviceChargeMinor = billable.reduce((sum, t) => sum + t.serviceChargeMinor, 0);
    const municipalityFeeMinor = billable.reduce((sum, t) => sum + t.municipalityFeeMinor, 0);
    const totalMinor = billable.reduce((sum, t) => sum + t.totalMinor, 0);
    const paidMinor = billable.reduce((sum, t) => sum + t.paidMinor, 0);
    return {
      ticketCount: billable.length,
      subtotalMinor,
      taxMinor,
      serviceChargeMinor,
      municipalityFeeMinor,
      totalMinor,
      paidMinor,
      balanceDueMinor: Math.max(0, totalMinor - paidMinor),
      tickets: billable.map((t) => ({
        id: t.id,
        orderNumber: t.orderNumber,
        status: t.status,
        totalMinor: t.totalMinor,
        paidMinor: t.paidMinor,
        createdAt: t.createdAt,
        items: t.items.map((item) => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          lineTotalMinor: item.lineTotalMinor,
          modifiers: item.modifiers.map((m) => m.name),
        })),
      })),
    };
  }
}

function allowedItemTransitions(from: string): Array<'pending' | 'preparing' | 'ready'> {
  switch (from) {
    case 'pending':
      return ['preparing'];
    case 'preparing':
      return ['ready'];
    default:
      return [];
  }
}

function allowedTransitions(from: OrderStatus): OrderStatus[] {
  switch (from) {
    case 'new':
      return ['accepted', 'cancelled'];
    case 'accepted':
      return ['preparing', 'cancelled'];
    case 'preparing':
      return ['ready', 'cancelled'];
    case 'ready':
      return ['served', 'cancelled'];
    default:
      return [];
  }
}

interface OrderRow {
  id: string;
  orderNumber: number;
  businessDate: string;
  channel: string;
  fulfillmentType: FulfillmentType;
  status: string;
  customerLabel: string | null;
  tableId: string | null;
  tableSessionId: string | null;
  tableSessionClosedAt: string | null;
  tableNumber: number | null;
  tableLabel: string | null;
  subtotalMinor: number;
  taxMinor: number;
  serviceChargeMinor: number;
  municipalityFeeMinor: number;
  totalMinor: number;
  paidMinor: number;
  correctionSummary: string | null;
  note: string | null;
  allergyRequest: string[];
  allergyNote: string | null;
  tipMinor: number;
  discountMinor: number;
  discountReason: string | null;
  pickupPhone: string | null;
  scheduledFor: string | null;
  rejectionReason: string | null;
  clientRef: string;
  createdAt: string;
  updatedAt: string;
  servedAt: string | null;
  elapsedSeconds: number;
}

interface OrderItemRow {
  prepStation: string | null;
  allergens: string[] | null;
  id: string;
  menuItemId?: string;
  name: string;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
  note: string | null;
  status: string;
  paidAt?: string | null;
}

const ORDER_SELECT = `
  select o.id,
         o.order_number as "orderNumber",
         o.business_date as "businessDate",
         o.channel,
         o.fulfillment_type as "fulfillmentType",
         o.status,
         o.customer_label as "customerLabel",
         o.table_id as "tableId",
         o.table_session_id as "tableSessionId",
         s.closed_at as "tableSessionClosedAt",
         t.table_number as "tableNumber",
         t.label as "tableLabel",
         o.subtotal_minor as "subtotalMinor",
         o.tax_minor as "taxMinor",
         o.service_charge_minor as "serviceChargeMinor",
         o.municipality_fee_minor as "municipalityFeeMinor",
         o.total_minor as "totalMinor",
         o.paid_minor as "paidMinor",
         o.correction_summary as "correctionSummary",
         o.note,
         o.allergy_request as "allergyRequest",
         o.allergy_note as "allergyNote",
         o.tip_minor as "tipMinor",
         o.discount_minor as "discountMinor",
         o.discount_reason as "discountReason",
         o.pickup_phone as "pickupPhone",
         o.scheduled_for as "scheduledFor",
         o.rejection_reason as "rejectionReason",
         o.client_ref as "clientRef",
         o.created_at as "createdAt",
         o.updated_at as "updatedAt",
         o.served_at as "servedAt",
         extract(epoch from (now() - o.created_at))::int as "elapsedSeconds"
  from orders o
  left join dining_tables t on t.id = o.table_id
  left join table_sessions s on s.id = o.table_session_id`;

export function businessDateFor(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
