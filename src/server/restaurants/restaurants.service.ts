import { BadRequestException, NotFoundException } from '../errors';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../common/types';
import { resolveRegion } from '../auth/tax-regions';
import { isOrderingSchedule, WEEKDAYS, type OrderingSchedule } from '../../lib/ordering-hours';
import { slugifyPaymentMethod, type PaymentMethodOption } from '../../lib/payment-methods';

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  countryCode: string;
  currency: string;
  locale: string;
  timezone: string;
  taxLabel: string;
  taxRateBp: number;
  taxInclusive: boolean;
  taxRegion: string | null;
  taxNumber: string | null;
  serviceChargeBp: number;
  serviceChargeLabel: string | null;
  municipalityFeeBp: number;
  feesTaxable: boolean;
  takeawayTaxRateBp: number | null;
  receiptHeader: string | null;
  receiptFooter: string | null;
  tipsEnabled: boolean;
  paymentLinkUrl: string | null;
  googleReviewUrl: string | null;
  phone: string | null;
  address: string | null;
  orderingPaused: boolean;
  pickupEnabled: boolean;
  orderingSchedule: OrderingSchedule | null;
  openingTime: string | null;
  closingTime: string | null;
  kitchenTargetMinutes: number | null;
  kitchenUrgentMinutes: number | null;
  paymentMethods: PaymentMethodOption[] | null;
}

const SELECT = `
  select id,
         name,
         slug,
         country_code as "countryCode",
         currency,
         locale,
         timezone,
         tax_label as "taxLabel",
         tax_rate_bp as "taxRateBp",
         tax_inclusive as "taxInclusive",
         tax_region as "taxRegion",
         tax_number as "taxNumber",
         service_charge_bp as "serviceChargeBp",
         service_charge_label as "serviceChargeLabel",
         municipality_fee_bp as "municipalityFeeBp",
         fees_taxable as "feesTaxable",
         takeaway_tax_rate_bp as "takeawayTaxRateBp",
         receipt_header as "receiptHeader",
         receipt_footer as "receiptFooter",
         tips_enabled as "tipsEnabled",
         payment_link_url as "paymentLinkUrl",
         google_review_url as "googleReviewUrl",
         phone,
         address,
         ordering_paused as "orderingPaused",
         pickup_enabled as "pickupEnabled",
         ordering_schedule as "orderingSchedule",
         opening_time as "openingTime",
         closing_time as "closingTime",
         kitchen_target_minutes as "kitchenTargetMinutes",
         kitchen_urgent_minutes as "kitchenUrgentMinutes",
         payment_methods as "paymentMethods"
  from restaurants`;

export class RestaurantsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  async findById(id: string): Promise<Restaurant> {
    const restaurant = await this.db.one<Restaurant>(`${SELECT} where id = $1`, [id]);
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    return restaurant;
  }

  async setKitchenTargets(user: AuthenticatedUser, target: number, urgent: number) {
    if (!Number.isInteger(target) || !Number.isInteger(urgent) || target < 2 || urgent > 45 || urgent < target + 2) {
      throw new BadRequestException('Use a target of at least 2 minutes and an urgent alert 2 or more minutes later, up to 45 minutes.');
    }
    await this.db.query('update restaurants set kitchen_target_minutes = $2, kitchen_urgent_minutes = $3 where id = $1',
      [user.restaurantId, target, urgent]);
    return this.findById(user.restaurantId);
  }

  async setPaymentMethods(user: AuthenticatedUser, methods: unknown) {
    if (methods === null) {
      await this.db.query('update restaurants set payment_methods = null where id = $1', [user.restaurantId]);
      return this.findById(user.restaurantId);
    }
    if (!Array.isArray(methods) || methods.length < 1 || methods.length > 15) {
      throw new BadRequestException('Keep between 1 and 15 payment methods.');
    }
    const normalized: PaymentMethodOption[] = [];
    const seen = new Set<string>();
    for (const entry of methods) {
      const label = typeof (entry as { label?: unknown })?.label === 'string'
        ? (entry as { label: string }).label.trim().slice(0, 40)
        : '';
      const rawId = typeof (entry as { id?: unknown })?.id === 'string'
        ? (entry as { id: string }).id
        : label;
      const id = slugifyPaymentMethod(rawId || label);
      if (!label || !id) throw new BadRequestException('Each payment method needs a name.');
      if (seen.has(id)) throw new BadRequestException(`Duplicate payment method "${label}".`);
      seen.add(id);
      normalized.push({ id, label });
    }
    await this.db.query('update restaurants set payment_methods = $2::jsonb where id = $1', [
      user.restaurantId,
      JSON.stringify(normalized),
    ]);
    return this.findById(user.restaurantId);
  }

  async findBySlug(slug: string): Promise<Restaurant> {
    const restaurant = await this.db.one<Restaurant>(`${SELECT} where slug = $1`, [slug]);
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    return restaurant;
  }

  async update(user: AuthenticatedUser, patch: Partial<Restaurant>): Promise<Restaurant> {
    const current = await this.findById(user.restaurantId);
    if (patch.taxRegion) {
      const region = resolveRegion(current.countryCode, patch.taxRegion);
      if (region) {
        if (patch.taxRateBp === undefined) patch.taxRateBp = region.taxRateBp;
        if (patch.taxLabel === undefined && region.taxLabel) patch.taxLabel = region.taxLabel;
        if (patch.timezone === undefined && region.timezone) patch.timezone = region.timezone;
      }
    }
    const columns: Record<string, string> = {
      name: 'name',
      countryCode: 'country_code',
      currency: 'currency',
      locale: 'locale',
      timezone: 'timezone',
      taxLabel: 'tax_label',
      taxRateBp: 'tax_rate_bp',
      taxInclusive: 'tax_inclusive',
      taxRegion: 'tax_region',
      taxNumber: 'tax_number',
      serviceChargeBp: 'service_charge_bp',
      serviceChargeLabel: 'service_charge_label',
      municipalityFeeBp: 'municipality_fee_bp',
      feesTaxable: 'fees_taxable',
      takeawayTaxRateBp: 'takeaway_tax_rate_bp',
      receiptHeader: 'receipt_header',
      receiptFooter: 'receipt_footer',
      tipsEnabled: 'tips_enabled',
      paymentLinkUrl: 'payment_link_url',
      googleReviewUrl: 'google_review_url',
      phone: 'phone',
      address: 'address',
      orderingPaused: 'ordering_paused',
      pickupEnabled: 'pickup_enabled',
      orderingSchedule: 'ordering_schedule',
      openingTime: 'opening_time',
      closingTime: 'closing_time',
    };

    const updates: string[] = [];
    const values: unknown[] = [];
    for (const [key, value] of Object.entries(patch)) {
      const column = columns[key];
      if (!column || value === undefined) continue;
      if ((key === 'paymentLinkUrl' || key === 'googleReviewUrl') && value !== null && value !== '' &&
          (typeof value !== 'string' || value.length > 300 || !/^https:\/\/[^\s]+$/.test(value.trim()))) {
        throw new BadRequestException('Enter a link starting with https://');
      }
      if ((key === 'pickupEnabled' || key === 'feesTaxable' || key === 'taxInclusive' || key === 'tipsEnabled') && typeof value !== 'boolean') {
        throw new BadRequestException('Invalid setting');
      }
      if ((key === 'serviceChargeBp' || key === 'municipalityFeeBp' || key === 'taxRateBp' ||
          (key === 'takeawayTaxRateBp' && value !== null)) &&
          (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 3000)) {
        throw new BadRequestException('Enter a rate between 0% and 30%.');
      }
      if (['taxNumber', 'serviceChargeLabel', 'receiptHeader', 'receiptFooter'].includes(key) && value !== null &&
          (typeof value !== 'string' || value.length > (key === 'taxNumber' || key === 'serviceChargeLabel' ? 40 : 300))) {
        throw new BadRequestException('That text is too long.');
      }
      if (key === 'orderingSchedule' && value !== null && !isOrderingSchedule(value)) {
        throw new BadRequestException('Enter valid opening and closing times and closure dates. Use midnight to midnight for an all-day window.');
      }
      if ((key === 'openingTime' || key === 'closingTime') && value !== null &&
          (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))) {
        throw new BadRequestException('Opening and closing times must use HH:mm');
      }
      const text = typeof value === 'string' && key !== 'orderingSchedule' ? value.trim() : value;
      values.push(key === 'orderingSchedule' && value !== null ? JSON.stringify(value)
        : ['taxNumber', 'serviceChargeLabel', 'receiptHeader', 'receiptFooter', 'paymentLinkUrl', 'googleReviewUrl'].includes(key) ? text || null : text);
      updates.push(`${column} = $${values.length}`);
    }

    if (updates.length) {
      values.push(user.restaurantId);
      await this.db.query(
        `update restaurants set ${updates.join(', ')} where id = $${values.length}`,
        values,
      );
      await this.audit.record({
        restaurantId: user.restaurantId,
        userId: user.id,
        action: 'settings.update',
        entity: 'restaurant',
        entityId: user.restaurantId,
        metadata: patch as Record<string, unknown>,
      });
    }

    return this.findById(user.restaurantId);
  }
}

export function isOrderingOpen(restaurant: Pick<Restaurant, 'orderingPaused' | 'openingTime' | 'closingTime' | 'timezone'> & Partial<Pick<Restaurant, 'orderingSchedule'>>, now = new Date()): boolean {
  if (restaurant.orderingPaused) return false;
  const schedule = restaurant.orderingSchedule;
  if (schedule?.weekly || schedule?.closedDates.length) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: restaurant.timezone, weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now);
    const local = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const localDate = `${local.year}-${local.month}-${local.day}`;
    if (schedule.closedDates.includes(localDate)) return false;
    const time = `${local.hour}:${local.minute}`;
    const previousDate = new Date(Date.parse(`${localDate}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const previousClosed = schedule.closedDates.includes(previousDate);
    if (schedule.weekly) {
      const day = WEEKDAYS.findIndex((name) => name === local.weekday);
      return schedule.weekly[day].some(({ opens, closes }) => opens === closes || (time >= opens && (opens > closes || time < closes))) ||
        (!previousClosed && schedule.weekly[(day + 6) % 7].some(({ opens, closes }) => closes < opens && time < closes));
    }
    if (previousClosed && restaurant.openingTime && restaurant.closingTime && restaurant.openingTime > restaurant.closingTime && time < restaurant.closingTime) return false;
  }
  if (!restaurant.openingTime || !restaurant.closingTime) return true;
  const localTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: restaurant.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  const open = restaurant.openingTime;
  const close = restaurant.closingTime;
  if (open === close) return true;
  return open < close ? localTime >= open && localTime < close : localTime >= open || localTime < close;
}
