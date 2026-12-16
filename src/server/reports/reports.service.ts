import { DatabaseService } from '../database/database.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { businessDateFor } from '../orders/orders.service';
import { AuthenticatedUser } from '../common/types';
import { BadRequestException } from '../errors';

const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 100_000_000;

export class ReportsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly restaurants: RestaurantsService,
  ) {}

  async day(restaurantId: string, date?: string) {
    const restaurant = await this.restaurants.findById(restaurantId);
    const businessDate = date ?? businessDateFor(new Date(), restaurant.timezone);

    const totals = await this.db.one<{
      orderCount: number;
      grossMinor: number;
      netMinor: number;
      taxMinor: number;
      serviceChargeMinor: number;
      municipalityFeeMinor: number;
    }>(
      `select count(*)::int as "orderCount",
              coalesce(sum(total_minor), 0)::int as "grossMinor",
              coalesce(sum(subtotal_minor), 0)::int as "netMinor",
              coalesce(sum(tax_minor), 0)::int as "taxMinor",
              coalesce(sum(service_charge_minor), 0)::int as "serviceChargeMinor",
              coalesce(sum(municipality_fee_minor), 0)::int as "municipalityFeeMinor"
       from orders
       where restaurant_id = $1 and business_date = $2 and status not in ('cancelled', 'void')`,
      [restaurantId, businessDate],
    );

    const cancelled = await this.db.one<{ count: number; amountMinor: number }>(
      `select count(*)::int as count, coalesce(sum(total_minor), 0)::int as "amountMinor"
       from orders where restaurant_id = $1 and business_date = $2 and status in ('cancelled', 'void')`,
      [restaurantId, businessDate],
    );

    const topItems = await this.db.many<{ name: string; quantity: number; amountMinor: number }>(
      `select oi.name_snapshot as name,
              sum(oi.quantity)::int as quantity,
              sum(oi.line_total_minor)::int as "amountMinor"
       from order_items oi
       join orders o on o.id = oi.order_id
       where oi.restaurant_id = $1 and o.business_date = $2 and o.status not in ('cancelled', 'void')
       group by oi.name_snapshot
       order by quantity desc
       limit 10`,
      [restaurantId, businessDate],
    );

    const byStatus = await this.db.many<{ status: string; count: number }>(
      `select status, count(*)::int as count
       from orders where restaurant_id = $1 and business_date = $2
       group by status`,
      [restaurantId, businessDate],
    );

    const peakHours = await this.db.many<{ hour: number; count: number }>(
      `select extract(hour from created_at)::int as hour, count(*)::int as count
       from orders
       where restaurant_id = $1 and business_date = $2 and status not in ('cancelled', 'void')
       group by 1 order by 1`,
      [restaurantId, businessDate],
    );

    const orderCount = totals?.orderCount ?? 0;
    const grossMinor = totals?.grossMinor ?? 0;

    return {
      businessDate,
      currency: restaurant.currency,
      locale: restaurant.locale,
      taxLabel: restaurant.taxLabel,
      orderCount,
      grossMinor,
      netMinor: totals?.netMinor ?? 0,
      taxMinor: totals?.taxMinor ?? 0,
      serviceChargeMinor: totals?.serviceChargeMinor ?? 0,
      municipalityFeeMinor: totals?.municipalityFeeMinor ?? 0,
      averageTicketMinor: orderCount ? Math.round(grossMinor / orderCount) : 0,
      topItems,
      cancelled: cancelled ?? { count: 0, amountMinor: 0 },
      byStatus,
      peakHours,
    };
  }

  /**
   * End-of-day Z-report: sales, discounts, cancellations, payments by method with tips, and the cash drawer.
   * Payments count on the local date they were recorded; expected cash = opening float + cash taken (incl. cash tips).
   */
  async zReport(restaurantId: string, date?: string) {
    if (date !== undefined && !isDate(date)) throw new BadRequestException('Choose a valid date.');
    const sales = await this.day(restaurantId, date);
    const restaurant = await this.restaurants.findById(restaurantId);
    const args = [restaurantId, sales.businessDate, restaurant.timezone];
    const [discounts, cancellations, payments, drawer] = await Promise.all([
      this.db.one<{ count: number; amountMinor: number; comps: number }>(
        `select count(*) filter (where discount_minor > 0)::int as count, coalesce(sum(discount_minor), 0)::int as "amountMinor",
                count(*) filter (where discount_minor > 0 and total_minor = 0)::int as comps
         from orders where restaurant_id = $1 and business_date = $2 and status not in ('cancelled', 'void')`, args.slice(0, 2),
      ),
      this.db.many<{ status: string; count: number; amountMinor: number }>(
        `select status, count(*)::int as count, coalesce(sum(total_minor), 0)::int as "amountMinor"
         from orders where restaurant_id = $1 and business_date = $2 and status in ('cancelled', 'void') group by status`, args.slice(0, 2),
      ),
      this.db.many<{ method: string; netMinor: number; tipsMinor: number; reversedMinor: number }>(
        `select method, coalesce(sum(amount_minor), 0)::int as "netMinor", coalesce(sum(tip_minor), 0)::int as "tipsMinor",
                coalesce(-sum(amount_minor) filter (where amount_minor < 0), 0)::int as "reversedMinor"
         from payments where restaurant_id = $1 and (created_at at time zone $3)::date = $2::date
         group by method order by method`, args,
      ),
      this.db.one<{ openingFloatMinor: number; countedCashMinor: number | null; note: string | null; updatedAt: string }>(
        `select opening_float_minor as "openingFloatMinor", counted_cash_minor as "countedCashMinor", note, updated_at as "updatedAt"
         from cash_drawer_counts where restaurant_id = $1 and business_date = $2`, args.slice(0, 2),
      ),
    ]);
    const cash = payments.find((payment) => payment.method === 'cash');
    const openingFloatMinor = drawer?.openingFloatMinor ?? 0;
    const expectedCashMinor = openingFloatMinor + (cash?.netMinor ?? 0) + (cash?.tipsMinor ?? 0);
    const countedCashMinor = drawer?.countedCashMinor ?? null;
    return {
      ...sales,
      discounts: discounts ?? { count: 0, amountMinor: 0, comps: 0 },
      cancellations,
      payments,
      tipsMinor: payments.reduce((sum, payment) => sum + payment.tipsMinor, 0),
      takenMinor: payments.reduce((sum, payment) => sum + payment.netMinor, 0),
      cashDrawer: {
        openingFloatMinor,
        countedCashMinor,
        expectedCashMinor,
        varianceMinor: countedCashMinor == null ? null : countedCashMinor - expectedCashMinor,
        note: drawer?.note ?? null,
        updatedAt: drawer?.updatedAt ?? null,
      },
    };
  }

  async feedback(restaurantId: string) {
    const [summary, recent] = await Promise.all([
      this.db.one<{ count: number; average: number | null }>(
        `select count(*)::int as count, round(avg(rating)::numeric, 1)::float as average
         from guest_feedback where restaurant_id = $1 and created_at > now() - interval '30 days'`, [restaurantId],
      ),
      this.db.many<{ rating: number; comment: string | null; createdAt: string; orderNumber: number; tableNumber: number | null }>(
        `select f.rating, f.comment, f.created_at as "createdAt", o.order_number as "orderNumber", t.table_number as "tableNumber"
         from guest_feedback f join orders o on o.id = f.order_id left join dining_tables t on t.id = o.table_id
         where f.restaurant_id = $1 order by f.created_at desc limit 30`, [restaurantId],
      ),
    ]);
    return { count: summary?.count ?? 0, average: summary?.average ?? null, recent };
  }

  async saveCashCount(user: AuthenticatedUser, input: { date?: unknown; openingFloatMinor?: unknown; countedCashMinor?: unknown; note?: unknown }) {
    const note = typeof input.note === 'string' ? input.note.trim() : '';
    if (!isDate(input.date) || !isAmount(input.openingFloatMinor) ||
        (input.countedCashMinor != null && !isAmount(input.countedCashMinor)) || note.length > 200) {
      throw new BadRequestException('Enter the opening float and counted cash as amounts.');
    }
    await this.db.query(
      `insert into cash_drawer_counts (restaurant_id, business_date, opening_float_minor, counted_cash_minor, note, counted_by)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (restaurant_id, business_date) do update
       set opening_float_minor = excluded.opening_float_minor, counted_cash_minor = excluded.counted_cash_minor,
           note = excluded.note, counted_by = excluded.counted_by, updated_at = now()`,
      [user.restaurantId, input.date, input.openingFloatMinor, input.countedCashMinor ?? null, note || null, user.id],
    );
    return this.zReport(user.restaurantId, input.date);
  }

  /**
   * Setup progress for a new venue, used by the launch checklist and the guided tour: menu, first order,
   * first ticket handled by the kitchen, tax number saved and team logins added.
   */
  async setupProgress(restaurantId: string) {
    const row = await this.db.one<{
      menuItems: number; orders: number; kitchenTickets: number; servedOrders: number; taxNumber: boolean; staffLogins: number;
    }>(
      `select (select count(*)::int from menu_items where restaurant_id = $1 and archived_at is null) as "menuItems",
              (select count(*)::int from orders where restaurant_id = $1) as orders,
              (select count(*)::int from orders where restaurant_id = $1
                 and status in ('accepted', 'preparing', 'ready', 'served')) as "kitchenTickets",
              (select count(*)::int from orders where restaurant_id = $1 and status = 'served') as "servedOrders",
              (select coalesce(nullif(trim(tax_number), ''), '') <> '' from restaurants where id = $1) as "taxNumber",
              (select count(*)::int from users where restaurant_id = $1 and role <> 'owner' and is_active) as "staffLogins"`,
      [restaurantId],
    );
    return row
      ? { ...row, taxNumber: Boolean(row.taxNumber) }
      : { menuItems: 0, orders: 0, kitchenTickets: 0, servedOrders: 0, taxNumber: false, staffLogins: 0 };
  }

  /**
   * Tips taken per day, per staff member and per payment method. Supports tip records such as
   * the UK Employment (Allocation of Tips) Act 2023 (keep records for 3 years) and fair sharing.
   * Reversed payments carry negative tips, so totals stay net.
   */
  async tips(restaurantId: string, from: unknown, to: unknown) {
    if (!isDate(from) || !isDate(to) || from > to) throw new BadRequestException('Choose a valid date range');
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    if (days > 1_100) throw new BadRequestException('Choose a range of up to 3 years');
    const restaurant = await this.restaurants.findById(restaurantId);
    const rows = await this.db.many<{ date: string; staffId: string | null; staff: string; method: string; tipMinor: number; payments: number }>(
      `select to_char((p.created_at at time zone $4)::date, 'YYYY-MM-DD') as date,
              p.received_by as "staffId",
              coalesce(u.full_name, 'Not recorded') as staff,
              p.method,
              sum(p.tip_minor)::int as "tipMinor",
              count(*)::int as payments
       from payments p
       left join users u on u.id = p.received_by and u.restaurant_id = p.restaurant_id
       where p.restaurant_id = $1 and p.tip_minor <> 0
         and (p.created_at at time zone $4)::date between $2::date and $3::date
       group by 1, 2, 3, 4
       order by 1, 3, 4`,
      [restaurantId, from, to, restaurant.timezone],
    );
    const byStaff = new Map<string, { staffId: string | null; staff: string; tipMinor: number }>();
    for (const row of rows) {
      const key = row.staffId ?? 'none';
      const entry = byStaff.get(key) ?? { staffId: row.staffId, staff: row.staff, tipMinor: 0 };
      entry.tipMinor += row.tipMinor;
      byStaff.set(key, entry);
    }
    return {
      from,
      to,
      currency: restaurant.currency,
      locale: restaurant.locale,
      rows,
      byStaff: [...byStaff.values()].sort((a, b) => b.tipMinor - a.tipMinor),
      totalMinor: rows.reduce((sum, row) => sum + row.tipMinor, 0),
    };
  }

  async range(restaurantId: string, from: string, to: string) {
    const restaurant = await this.restaurants.findById(restaurantId);
    const paymentsByMethod = await this.db.many<{ method: string; netMinor: number; recordedMinor: number; reversedMinor: number }>(
      `select method, sum(amount_minor)::int as "netMinor",
              coalesce(sum(amount_minor) filter (where amount_minor > 0), 0)::int as "recordedMinor",
              coalesce(-sum(amount_minor) filter (where amount_minor < 0), 0)::int as "reversedMinor"
       from payments
       where restaurant_id = $1 and (created_at at time zone $4)::date between $2::date and $3::date
       group by method order by method`,
      [restaurantId, from, to, restaurant.timezone],
    );
    const totals = await this.db.one<{
      orderCount: number;
      grossMinor: number;
      netMinor: number;
      taxMinor: number;
    }>(
      `select count(*)::int as "orderCount",
              coalesce(sum(total_minor), 0)::int as "grossMinor",
              coalesce(sum(subtotal_minor), 0)::int as "netMinor",
              coalesce(sum(tax_minor), 0)::int as "taxMinor"
       from orders
       where restaurant_id = $1 and business_date between $2::date and $3::date
         and status not in ('cancelled', 'void')`,
      [restaurantId, from, to],
    );

    const cancelled = await this.db.one<{ count: number; amountMinor: number }>(
      `select count(*)::int as count, coalesce(sum(total_minor), 0)::int as "amountMinor"
       from orders
       where restaurant_id = $1 and business_date between $2::date and $3::date
         and status in ('cancelled', 'void')`,
      [restaurantId, from, to],
    );

    const topItems = await this.db.many<{ name: string; quantity: number; amountMinor: number }>(
      `select oi.name_snapshot as name,
              sum(oi.quantity)::int as quantity,
              sum(oi.line_total_minor)::int as "amountMinor"
       from order_items oi
       join orders o on o.id = oi.order_id
       where oi.restaurant_id = $1 and o.business_date between $2::date and $3::date
         and o.status not in ('cancelled', 'void')
       group by oi.name_snapshot
       order by quantity desc
       limit 10`,
      [restaurantId, from, to],
    );

    const byDay = await this.db.many<{
      businessDate: string;
      orderCount: number;
      grossMinor: number;
    }>(
      `select business_date as "businessDate",
              count(*)::int as "orderCount",
              coalesce(sum(total_minor), 0)::int as "grossMinor"
       from orders
       where restaurant_id = $1 and business_date between $2::date and $3::date
         and status not in ('cancelled', 'void')
       group by business_date
       order by business_date`,
      [restaurantId, from, to],
    );

    const orderCount = totals?.orderCount ?? 0;
    const grossMinor = totals?.grossMinor ?? 0;

    return {
      from,
      to,
      collectedMinor: paymentsByMethod.reduce((sum, entry) => sum + entry.netMinor, 0),
      paymentsByMethod,
      currency: restaurant.currency,
      locale: restaurant.locale,
      taxLabel: restaurant.taxLabel,
      orderCount,
      grossMinor,
      netMinor: totals?.netMinor ?? 0,
      taxMinor: totals?.taxMinor ?? 0,
      averageTicketMinor: orderCount ? Math.round(grossMinor / orderCount) : 0,
      cancelled: cancelled ?? { count: 0, amountMinor: 0 },
      topItems,
      byDay,
    };
  }

  async recent(restaurantId: string, days = 14) {
    return this.db.many(
      `select business_date as "businessDate",
              count(*)::int as "orderCount",
              coalesce(sum(total_minor), 0)::int as "grossMinor"
       from orders
       where restaurant_id = $1 and status not in ('cancelled', 'void')
         and business_date >= (current_date - $2::int)
       group by business_date
       order by business_date`,
      [restaurantId, days],
    );
  }
}
