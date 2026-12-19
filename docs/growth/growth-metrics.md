# Growth metrics

Written 2026-12-19. Measure what predicts paying, active venues. Ignore follower counts and likes as goals.

## Funnel and definitions

| Stage | Definition | Measured today? | Source |
| --- | --- | --- | --- |
| 1. Website visitor | Unique visitor to the marketing site | **No** | Needs web analytics (conversion-audit P1) |
| 2. Demo engagement | Sent a test order in the homepage widget or `/demo` | **No** (demo sessions expire and aren't counted) | Needs event `demo_order_sent` |
| 3. Trial signup | New venue created (excluding demo venues) | Yes | `restaurants.created_at` |
| 4. Venue setup | Business details saved; tax number set if the country uses one | Partly | `restaurants.tax_number` |
| 5. Menu created | At least 5 active menu items | Yes | `menu_items` |
| 6. QR generated | Tables exist from signup; QR download isn't tracked | No (download not tracked) | Proxy: first QR order |
| 7. First test order | Any order | Yes | `orders` |
| 8. First real order | An order on a day other than signup day, or a QR order from a table | Yes (proxy) | `orders.channel`, `orders.created_at` |
| 9. **Activated restaurant** | **≥20 orders on ≥3 different days within 21 days of signup** | Yes | `orders` |
| 10. Paid subscription | Subscription status `active` | Yes | `subscriptions.status` |

Retained = activated venue with orders in each of the last 4 weeks.

## SQL you can run today

Run in the Supabase SQL editor (read-only). **Never run a session-level `SET` on the production pooler.** Wrap in `begin transaction read only; ... rollback;` if you want a guarantee. Demo venues are excluded by slug; add any other demo or test slugs you create.

```sql
-- Funnel for venues created in the last 60 days
with v as (
  select r.id, r.name, r.created_at, r.country_code, r.referral_source, r.utm_source, r.utm_medium, r.utm_campaign
  from restaurants r
  where r.slug not in ('harbour-and-rye', 'the-copper-pot')
    and r.created_at >= now() - interval '60 days'
),
m as (select restaurant_id, count(*) as items from menu_items where archived_at is null group by 1),
o as (
  select o.restaurant_id,
         count(*) as orders,
         count(distinct (o.created_at at time zone 'UTC')::date) as order_days,
         count(*) filter (where o.channel = 'qr') as qr_orders,
         min(o.created_at) as first_order_at
  from orders o join v on v.id = o.restaurant_id
  where o.created_at < v.created_at + interval '21 days'
  group by 1
)
select v.name, v.country_code, v.created_at::date as signed_up,
       coalesce(v.referral_source, '-') as heard_from, coalesce(v.utm_source, '-') as utm_source,
       coalesce(m.items, 0) as menu_items,
       coalesce(o.orders, 0) as orders_21d, coalesce(o.order_days, 0) as order_days_21d, coalesce(o.qr_orders, 0) as qr_orders_21d,
       (coalesce(o.orders, 0) >= 20 and coalesce(o.order_days, 0) >= 3) as activated,
       s.status as subscription
from v
left join m on m.restaurant_id = v.id
left join o on o.restaurant_id = v.id
left join subscriptions s on s.restaurant_id = v.id
order by v.created_at desc;
```

```sql
-- Signups and activation by source
select coalesce(utm_source, referral_source, 'unknown') as source,
       count(*) as signups
from restaurants
where slug not in ('harbour-and-rye', 'the-copper-pot')
  and created_at >= now() - interval '90 days'
group by 1 order by 2 desc;
```

The day boundary uses UTC. For a Dubai-only view, use `at time zone 'Asia/Dubai'`.

## Outreach metrics (from the tracker and the admin Outreach tab)

| Metric | Formula | Month-1 guide (hypothesis) |
| --- | --- | --- |
| Response rate | replies ÷ first touches | 5–15% for personal DMs; 1–5% for cold email |
| Qualified lead rate | leads that pass the qualification checklist ÷ researched | 40%+ (else change neighbourhood or query) |
| Conversation rate | conversations ÷ first touches | 10%+ |
| Demo rate | demos ÷ conversations | 30%+ |
| Trial rate | trials ÷ demos | 40%+ |
| Activation rate | activated ÷ trials | 40%+ (the number that matters most) |
| Trial-to-paid | paid ÷ activated trials that reached trial end | 50%+ |

The ranges are planning guesses, not benchmarks for this market. Replace them with your own data after 4 weeks.

## Business metrics

| Metric | How to calculate |
| --- | --- |
| MRR | (monthly subscriptions × US$29) + (yearly subscriptions × US$290 ÷ 12) |
| Customer acquisition cost (CAC) | Money spent on acquisition ÷ new paying venues. Also track **hours per paying venue**: as a solo founder your time is the real cost |
| Retention | Paying venues still active after 1, 3 and 6 months; orders per week per venue |
| Churn reasons | Ask every cancelling venue one question: what made you stop? |

## Tracking gaps and what to add (needs approval)

1. **Web analytics** (visitors, sources, pages): cookie-less tool such as Cloudflare Web Analytics or Vercel Web Analytics.
2. **Events:** `demo_order_sent`, `signup_started`, `signup_step_completed`, `signup_completed`. Send them to the analytics tool; no personal data.
3. **Signup answers** (venue type, goal, current setup, city) saved on the restaurant record instead of only the browser.
4. **QR downloaded** and **first kitchen screen opened** timestamps per venue, to see where setup stalls.
5. **Activation view in the admin dashboard** using the definition above, so you don't need SQL.

Do 1–3 first. Items 4–5 only if trials stall and you can't see why.

## Weekly scorecard (copy into your notes every Sunday)

```
Week of: ____
Researched: __  First touches: __  Replies: __  Conversations: __
Demos: __  Trials (helped): __  Venues with real orders: __  Activated: __  Paid: __
Best channel/message this week: ____
Top owner quote: "____"
Biggest activation blocker: ____
One thing to change next week: ____
```
