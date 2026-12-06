import { createHmac } from 'node:crypto';

/**
 * Keyed hash of a 4-digit staff PIN, scoped to the venue so the same PIN can exist at other venues.
 * A 4-digit PIN is only ever a convenience switch on an already signed-in device: the switch route is rate limited.
 */
export function staffPinHash(restaurantId: string, pin: string) {
  const key = process.env.JWT_SECRET ?? 'orderflow-dev-secret-change-me';
  return createHmac('sha256', key).update(`staff-pin:${restaurantId}:${pin}`).digest('hex');
}

export const isStaffPin = (value: unknown): value is string => typeof value === 'string' && /^\d{4}$/.test(value);
