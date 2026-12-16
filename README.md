# OrderNFlow

Browser POS for independent restaurants: **QR on the table → ticket on the kitchen screen**.

A single **Next.js** app (UI + `/api` route handlers) built for fast service without hardware lock-in or per-order commissions. Guest card capture, inventory, payroll, and delivery-app sync are intentionally out of scope.

---

## Core Features

- **Guest QR & Pickup Ordering:** Table-specific QR menus, required/optional modifiers, checkout review when prices or options change, and an opt-in pickup menu that guests can open from a shared link. Pickup orders use the existing counter payment flow.
- **Live Kitchen & Floor Boards:** Real-time ticket flow (`new` → `served` / `cancelled`), line-item readiness (`pending` → `ready`), pause guest orders toggle, and opening-hours enforcement in the venue's local timezone.
- **Menu & Table Management:** Category organization, bulk paste-import menu builder, area grouping, QR token rotation, and multi-branch switching (**Manage locations**).
- **Staff & Role Access:** Owner, manager, floor, and kitchen station logins scoped per location, plus password change and token-based reset.
- **Global Tax & Currency Presets:** VAT/GST-inclusive (e.g. UK, UAE, India) and tax-exclusive (e.g. US NYC, Texas) receipt math.
- **Subscriptions & 45-Day Trial:** Built-in **45-day free trial** (`TRIAL_DAYS=45`) with Dodo Payments checkout (test/live), Stripe fallback, or local mock mode.

---

## Run Locally

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:43123](http://127.0.0.1:43123)

**Demo venue (seeded on first boot):**
- **Email:** `owner@harbourandrye.demo`
- **Password:** `harbour-demo`

Open **Tables**, tap **Open guest menu** on a phone or second tab, send a test order, and watch it land on **Kitchen**.

### Useful Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js dev server on port `43123` (`0.0.0.0`) |
| `npm run build` | Build production bundle |
| `npm run start` | Start production Node server on port `43123` |
| `npm run lint` | Run ESLint |
| `npm test` | Run unit & integration suite (`test/core.test.ts`, `test/operations.test.ts`) |
| `npx tsc --noEmit` | Run TypeScript typecheck |

---

## Environment Variables

Copy `.env.example` to `.env.local` and configure as needed:

### Core, Auth & App

| Variable | Required? | Purpose |
| --- | --- | --- |
| `JWT_SECRET` | Production | Strong random secret for venue/staff session tokens. |
| `JWT_EXPIRES_IN` | No | Session lifetime (default `12h`). |
| `APP_PUBLIC_URL` | Production | Public app origin (e.g. `https://ordernflow.com`) used for QR links & billing callbacks. |
| `TRIAL_DAYS` | No | Default `45`. Checkout preserves only the remaining trial days. |

### Database

| Variable | Required? | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Production | Leave unset for local embedded PGlite. In production, set to your **Supabase Transaction Pooler URI** (port `6543`). |
| `PGLITE_PATH` | No | Local PGlite data directory (default `.data/pglite`). |

### Dish photo uploads

Set `IMAGEKIT_PRIVATE_KEY` in the server environment, then open **Menu → dish → Upload photo**. The browser compresses photos to at most 300 KB before upload. ImageKit returns the delivery URL used by both the table QR and pickup menus. Server uploads use the private key alone. Supabase Storage remains available with `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and the existing bucket settings.

### Blog images

Give each new article a cover that matches its subject, including its share preview. The image themes, style and publishing checklist are in [docs/BLOG.md](docs/BLOG.md).

### Email & Platform Admin (Optional)

All public contact links and app email senders use `hello@ordernflow.com`.
Verify the `ordernflow.com` domain with Resend and set `RESEND_API_KEY` to enable outbound email.

| Variable | Required? | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | For outbound email | Resend API key for password reset emails and daily summaries. |
| `PLATFORM_ADMIN_EMAIL` | Optional | Enables platform admin console when paired with password & session secret. |
| `PLATFORM_ADMIN_PASSWORD` | Optional | Strong password (16+ chars) for platform admin. |
| `PLATFORM_ADMIN_SESSION_SECRET` | Optional | Random secret (32+ chars) for platform admin sessions. |

### Founder outreach (Admin → Outreach)

Lead research through Rapid Router web search, Rapid Router-drafted cold emails sent by hand from your own Gmail, and follow-up and reply tracking. Set `RAPIDROUTER_API_KEY`; the default model is `openai/gpt-4o-mini`. Search results include cited sources, and you add verified emails manually. Setup and the daily routine are in [docs/OUTREACH.md](docs/OUTREACH.md).

### Billing (Dodo Payments / Stripe Fallback)

| Variable | Required? | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_PAYMENTS_ENABLED` | With billing | Set to `true` to enable live/test checkout UI and trial enforcement. |
| `DODO_PAYMENTS_ENV` | With Dodo | Use `test_mode` while validating; switch to `live_mode` at launch. |
| `DODO_PAYMENTS_API_KEY` | With Dodo | Server-side Dodo test/live API key. |
| `DODO_PRODUCT_ID` | With Dodo | Monthly recurring product ID (US$29/month). |
| `DODO_YEARLY_PRODUCT_ID` | Optional | Yearly recurring product ID (US$290/year). Hidden in UI if unset. |
| `DODO_PAYMENTS_WEBHOOK_KEY` | With Dodo | Standard Webhooks signing secret for `/api/billing/webhook/dodo`. |
| `STRIPE_SECRET_KEY` | Optional fallback | Used only if Dodo is not configured; unset providers use mock checkout in non-prod. |
| `STRIPE_PRICE_ID` | With Stripe | Recurring monthly Stripe price ID. |
| `STRIPE_YEARLY_PRICE_ID` | Optional | Recurring yearly Stripe price ID. |
| `STRIPE_WEBHOOK_SECRET` | With Stripe | Stripe webhook signature verification secret. |

> **Billing note:** Checkout dynamically passes each venue's remaining trial days (`trial_period_days`) to Dodo Payments—no separate trial config is needed in the Dodo dashboard. Always verify amounts and intervals in `test_mode` before switching to `live_mode`.

---

## Database Setup

- **Local Development:** Leave `DATABASE_URL` unset. Embedded **PGlite** initializes automatically on first boot.
- **Production (Supabase Postgres):**
  1. Set `DATABASE_URL` in `.env.local` (use the Supabase **Transaction Pooler** connection string on port `6543`).
  2. Apply the schema and Row-Level Security policies:
     ```bash
     node --env-file=.env.local setup-db.mjs
     ```
     *(Or run `src/server/database/schema.sql` followed by `src/server/database/rls.sql` manually in the Supabase SQL Editor.)*

Existing Postgres deployments should apply updated schema migrations before deploying app updates (`restaurants.business_root_id` powers multi-branch switching while keeping existing venue IDs and QR codes valid).

Run `node --env-file=.env.local setup-db.mjs` before deploying table bills and kitchen stations to an existing Postgres database. New dine-in tickets open or join a table bill automatically. Existing tickets can still be settled individually. In Menu, use **Assign station** on an item, then select that station on the Kitchen screen.

Apply the schema before deploying guest bill access. Guests see orders placed from their browser tab while the table session is open. Staff can see and settle the combined bill, including orders placed before this migration.

The same schema update adds online pickup, ordering schedules, kitchen screen check-ins, and the public product demo. Turn on pickup in **Settings → Online pickup** and copy the venue's link. Set split shifts and holidays in **Settings → Guest ordering → Weekly hours and closures**. The no-signup demo at `/demo` uses short-lived sample sessions with no venue data.

Seeded demo staff sign-ins are enabled in development and off by default in production. Set `NEXT_PUBLIC_DEMO_DEPLOYMENT=true` at build and runtime only on a separate demo deployment with a dedicated database. The public sample workflow at `/demo` uses its own temporary sessions.

---

## Deploy

- **App Hosting:** Deploy on **Vercel** or any Node.js host running `npm run start`.
  - API routes live at `/api/*` on the same origin.
  - Kitchen boards use **Server-Sent Events (SSE)** with a five-second polling fallback. Immediate events and app-level guest order limits are local to each Node process. For a multi-instance deployment, verify polling latency across instances and enforce shared order rate limits at the edge with a trusted forwarding proxy. Make sure the proxy passes SSE through without buffering.
- **Production Checklist:**
  1. Set `JWT_SECRET`, `DATABASE_URL`, and the canonical HTTPS `APP_PUBLIC_URL` for each environment. Decide the value of `NEXT_PUBLIC_PAYMENTS_ENABLED` before building.
  2. Apply `setup-db.mjs` to staging Postgres and verify a backup restore to an isolated database. Apply the same schema to production before deploying the build. Check that `/api/health` returns `status: ok`, `database: postgres`, and the intended payment mode.
  3. Configure `RESEND_API_KEY` and verify `ordernflow.com` in Resend so `hello@ordernflow.com` can send. Request a reset from a staging staff account, confirm receipt, and use the delivered HTTPS link.
  4. If subscriptions are enabled, verify Dodo test checkout, signed webhook delivery to `/api/billing/webhook/dodo`, subscription state, cancellation, and invoice access. Switch to live keys, product IDs, and signing secret together. For Stripe, register `/api/billing/webhook/stripe` and check the billing portal.
  5. Rehearse a shift on staging with printed QRs, an iPhone, an Android phone, a kitchen tablet and the venue's printer. Check chime, kitchen ticket and bill printing, concurrent dine-in and pickup orders, reconnect after Wi-Fi loss, and recovery after a server restart. Confirm each order reaches the kitchen once, then compare recorded payments with cash and terminal totals.

---

## Product Bet

See `docs/STRATEGY.md`. The first objective is onboarding real independent restaurants onto the **45-day free trial** during live service, proving value on the floor and kitchen before converting to **$29/month**.
