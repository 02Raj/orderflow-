import { PaymentRequiredException } from './errors';
import type { BillingService } from './billing/billing.service';
import { PAYMENTS_ENABLED } from '../lib/payments';

export async function assertWritableSubscription(
  billing: BillingService,
  restaurantId: string,
): Promise<void> {
  if (!PAYMENTS_ENABLED) return;
  if ((await billing.status(restaurantId)).accessBlocked) throw new PaymentRequiredException();
}
