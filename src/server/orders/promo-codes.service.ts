import { normalizePromoCode, pickupPromoDiscount, type ManagedPickupPromo, type PickupPromo } from '../../lib/promo-codes';
import type { QueryClient } from '../database/database.service';
import { BadRequestException, HttpError, NotFoundException } from '../errors';

const fields = 'code, kind, value, minimum_minor as "minimumMinor"';
const managedFields = fields + ', use_limit as "useLimit", uses, enabled';

function integerWithin(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export async function listPickupPromos(db: QueryClient, restaurantId: string) {
  const result = await db.query<ManagedPickupPromo>(
    `select ${managedFields} from pickup_promos where restaurant_id = $1 order by created_at desc, code`,
    [restaurantId],
  );
  return result.rows;
}

export async function createPickupPromo(db: QueryClient, restaurantId: string, input?: Record<string, unknown>) {
  const code = normalizePromoCode(input?.code);
  const { kind, value, minimumMinor = 0, useLimit = null } = input ?? {};
  if (!code || (kind !== 'percent' && kind !== 'fixed') || !integerWithin(value, 1, kind === 'percent' ? 10_000 : 100_000_000) ||
      !integerWithin(minimumMinor, 0, 100_000_000) || (useLimit !== null && !integerWithin(useLimit, 1, 1_000_000))) {
    throw new BadRequestException('Enter a valid code, discount, minimum and use limit.');
  }
  const promo = await db.one<ManagedPickupPromo>(
    `insert into pickup_promos (restaurant_id, code, kind, value, minimum_minor, use_limit)
     values ($1, $2, $3, $4, $5, $6)
     on conflict (restaurant_id, code) do nothing returning ${managedFields}`,
    [restaurantId, code, kind, value, minimumMinor, useLimit],
  );
  if (!promo) throw new HttpError(409, 'This promo code already exists for this location.');
  return promo;
}

export async function setPickupPromoEnabled(db: QueryClient, restaurantId: string, rawCode: string, enabled: unknown) {
  const code = normalizePromoCode(rawCode);
  if (!code || typeof enabled !== 'boolean') throw new BadRequestException('Invalid promo code or status.');
  const promo = await db.one<ManagedPickupPromo>(
    `update pickup_promos set enabled = $3 where restaurant_id = $1 and code = $2 returning ${managedFields}`,
    [restaurantId, code, enabled],
  );
  if (!promo) throw new NotFoundException('Promo code not found.');
  return promo;
}

const usable = 'restaurant_id = $1 and code = $2 and enabled and (use_limit is null or uses < use_limit)';

function unavailable(): never {
  throw new HttpError(422, 'This promo code is unavailable.', { error: 'promo_unavailable' });
}

export async function findPickupPromo(db: QueryClient, restaurantId: string, rawCode: unknown) {
  const code = normalizePromoCode(rawCode);
  if (!code) unavailable();
  const promo = await db.one<PickupPromo>(`select ${fields} from pickup_promos where ${usable}`, [restaurantId, code]);
  return promo ?? unavailable();
}

// Runs inside the order transaction so concurrent checkouts cannot exceed the limit.
export async function redeemPickupPromo(tx: QueryClient, restaurantId: string, rawCode: unknown, itemsTotalMinor: number) {
  const code = normalizePromoCode(rawCode);
  if (!code) unavailable();
  const promo = await tx.one<PickupPromo>(
    `update pickup_promos set uses = uses + 1 where ${usable} returning ${fields}`,
    [restaurantId, code],
  );
  if (!promo) unavailable();
  const discount = pickupPromoDiscount(promo, itemsTotalMinor);
  if (!discount) {
    throw new HttpError(422, 'This cart does not qualify for the promo code.', { error: 'promo_cart' });
  }
  return { code: promo.code, discount };
}
