import { DatabaseService } from '../database/database.service';
import { businessDateFor } from '../orders/orders.service';

export interface DailySummaryResult {
  checkedVenues: number;
  sent: number;
  skippedNoSales: number;
  skippedAlreadySent: number;
}

type SendFn = (to: string, subject: string, html: string, text: string) => Promise<void>;

function formatCurrency(minor: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale || 'en-US', {
      style: 'currency',
      currency: currency || 'USD',
    }).format(minor / 100);
  } catch {
    return `${currency || 'USD'} ${(minor / 100).toFixed(2)}`;
  }
}

async function defaultResendSend(to: string, subject: string, html: string, text: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  const from = process.env.PASSWORD_RESET_FROM || 'OrderNFlow <hello@ordernflow.com>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Resend failed (${res.status}): ${body.slice(0, 300)}`);
  }
}

/**
 * Sends a daily sales summary email to venue owners ONLY when the venue had
 * at least one non-cancelled order on that business date (and hasn't been sent yet).
 */
export async function sendDailySalesSummaries(
  db: DatabaseService,
  options?: { date?: string; send?: SendFn },
): Promise<DailySummaryResult> {
  const send = options?.send ?? defaultResendSend;
  const hasResend = Boolean(process.env.RESEND_API_KEY) || Boolean(options?.send);
  if (!hasResend) {
    return { checkedVenues: 0, sent: 0, skippedNoSales: 0, skippedAlreadySent: 0 };
  }

  const yesterdayUtc = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const venues = await db.many<{
    id: string;
    name: string;
    currency: string;
    locale: string;
    timezone: string;
  }>(
    `select id, name, currency, locale, timezone
     from restaurants
     where slug is distinct from 'harbour-and-rye'`,
  );

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_PUBLIC_URL || 'https://app.ordernflow.com').replace(/\/$/, '');
  let sent = 0;
  let skippedNoSales = 0;
  let skippedAlreadySent = 0;

  for (const venue of venues) {
    const businessDate = options?.date ?? businessDateFor(yesterdayUtc, venue.timezone);

    // 1. Check sales first — skip immediately if 0 orders/sales
    const stats = await db.one<{ orderCount: number; grossMinor: number }>(
      `select count(*)::int as "orderCount",
              coalesce(sum(total_minor), 0)::int as "grossMinor"
       from orders
       where restaurant_id = $1
         and business_date = $2::date
         and status not in ('cancelled', 'void')`,
      [venue.id, businessDate],
    );
    if (!stats || stats.orderCount <= 0) {
      skippedNoSales++;
      continue;
    }

    // 2. Skip if already sent for this (restaurant_id, business_date)
    const already = await db.one<{ sent_at: string }>(
      `select sent_at from daily_summary_emails where restaurant_id = $1 and business_date = $2::date`,
      [venue.id, businessDate],
    );
    if (already) {
      skippedAlreadySent++;
      continue;
    }

    const owners = await db.many<{ email: string; full_name: string }>(
      `select email, full_name from users
       where restaurant_id = $1 and role = 'owner' and is_active = true`,
      [venue.id],
    );
    if (!owners.length) continue;

    const topItem = await db.one<{ name: string; qty: number }>(
      `select oi.name_snapshot as name, sum(oi.quantity)::int as qty
       from order_items oi
       join orders o on o.id = oi.order_id
       where o.restaurant_id = $1
         and o.business_date = $2::date
         and o.status not in ('cancelled', 'void')
       group by oi.name_snapshot
       order by qty desc, name asc
       limit 1`,
      [venue.id, businessDate],
    );

    const grossText = formatCurrency(stats.grossMinor, venue.currency, venue.locale);
    const subject = `${venue.name} — ${businessDate} sales: ${grossText} (${stats.orderCount} orders)`;
    const topLine = topItem ? `Top dish: ${topItem.name} (${topItem.qty} sold)` : '';
    const text = [
      `Daily Summary for ${venue.name} (${businessDate})`,
      `Orders: ${stats.orderCount}`,
      `Gross sales: ${grossText}`,
      topLine,
      `View full report & Z-report: ${appUrl}/app/reports`,
    ].filter(Boolean).join('\n');

    const html = `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1a1612;background:#fffaf1;border:1px solid #ddd0bc;border-radius:12px;">
        <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.12em;color:#9b2c21;margin:0 0 8px;">OrderNFlow Daily Summary</p>
        <h2 style="margin:0 0 12px;">${venue.name} · ${businessDate}</h2>
        <p style="margin:0 0 16px;font-size:15px;">
          <strong>${stats.orderCount}</strong> orders · <strong>${grossText}</strong> gross sales
        </p>
        ${topLine ? `<p style="margin:0 0 16px;font-size:14px;color:#6a6158;">${topLine}</p>` : ''}
        <a href="${appUrl}/app/reports" style="display:inline-block;background:#c23a2b;color:#fffaf1;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:14px;">
          Open Reports →
        </a>
      </div>
    `;

    for (const owner of owners) {
      await send(owner.email, subject, html, text);
    }

    await db.query(
      `insert into daily_summary_emails (restaurant_id, business_date)
       values ($1, $2::date)
       on conflict (restaurant_id, business_date) do nothing`,
      [venue.id, businessDate],
    );
    sent++;
  }

  return {
    checkedVenues: venues.length,
    sent,
    skippedNoSales,
    skippedAlreadySent,
  };
}
