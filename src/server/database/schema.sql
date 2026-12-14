-- OrderFlow schema. Applied on API boot (PGlite locally, Postgres/Supabase in production).
-- Money is stored in integer minor units to avoid floating-point drift.

create table if not exists restaurants (
  id uuid primary key,
  name text not null,
  slug text unique,
  country_code text not null default 'US',
  currency text not null default 'USD',
  locale text not null default 'en-US',
  timezone text not null default 'America/New_York',
  tax_label text not null default 'Tax',
  tax_rate_bp integer not null default 0,
  tax_inclusive boolean not null default false,
  tax_region text,
  tax_number text,
  service_charge_bp integer not null default 0,
  phone text,
  address text,
  receipt_header text,
  receipt_footer text,
  ordering_paused boolean not null default false,
  opening_time text,
  closing_time text,
  created_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  email text not null unique,
  password_hash text not null,
  full_name text not null,
  role text not null default 'owner',
  staff_pin text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists users_restaurant_idx on users (restaurant_id);

create table if not exists password_reset_tokens (
  id uuid primary key,
  user_id uuid not null references users (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists password_reset_tokens_user_idx on password_reset_tokens (user_id);

create table if not exists subscriptions (
  id uuid primary key,
  restaurant_id uuid not null unique references restaurants (id) on delete cascade,
  status text not null default 'trialing',
  plan text not null default 'starter',
  trial_ends_at timestamptz not null,
  current_period_end timestamptz,
  provider text,
  provider_customer_id text,
  provider_subscription_id text,
  updated_at timestamptz not null default now()
);

alter table subscriptions add column if not exists billing_interval text not null default 'monthly'
  check (billing_interval in ('monthly', 'yearly'));

-- Creation time of the newest provider lifecycle event applied to this row. Webhooks can
-- arrive out of order (retries), so an older event must never overwrite a newer state.
alter table subscriptions add column if not exists provider_event_at timestamptz;

-- Provider webhook delivery IDs are unique. Keeping a receipt prevents retries or
-- concurrent deliveries from applying the same lifecycle transition twice.
create table if not exists billing_webhook_events (
  provider text not null,
  event_id text not null,
  event_type text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  primary key (provider, event_id)
);

-- Payment trace for the platform admin: every checkout attempt, provider error and webhook
-- outcome (including the provider's exact failure reason), kept separate from venue audit logs.
create table if not exists payment_logs (
  id uuid primary key,
  created_at timestamptz not null default now(),
  provider text not null,
  level text not null check (level in ('info', 'warn', 'error')),
  event text not null,
  outcome text,
  restaurant_id uuid references restaurants (id) on delete set null,
  event_id text,
  payment_id text,
  subscription_id text,
  customer_email text,
  amount integer,
  currency text,
  error_code text,
  error_message text,
  detail jsonb not null default '{}'::jsonb
);
create index if not exists payment_logs_created_idx on payment_logs (created_at desc);
create index if not exists payment_logs_restaurant_idx on payment_logs (restaurant_id, created_at desc);

create table if not exists dining_tables (
  id uuid primary key,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  table_number integer not null,
  label text,
  area text,
  qr_token text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists dining_tables_number_idx on dining_tables (restaurant_id, table_number);
create index if not exists dining_tables_restaurant_idx on dining_tables (restaurant_id);

create table if not exists menu_categories (
  id uuid primary key,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists menu_categories_restaurant_idx on menu_categories (restaurant_id);

create table if not exists menu_items (
  id uuid primary key,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  category_id uuid references menu_categories (id) on delete set null,
  name text not null,
  description text,
  price_minor integer not null,
  is_available boolean not null default true,
  unavailable_reason text,
  sort_order integer not null default 0,
  archived_at timestamptz,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists menu_items_restaurant_idx on menu_items (restaurant_id);

create table if not exists menu_modifiers (
  id uuid primary key,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  menu_item_id uuid not null references menu_items (id) on delete cascade,
  name text not null,
  price_adjustment_minor integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists menu_modifiers_item_idx on menu_modifiers (menu_item_id);

create table if not exists orders (
  id uuid primary key,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  table_id uuid references dining_tables (id) on delete set null,
  fulfillment_type text not null default 'dine_in',
  order_number integer not null,
  business_date date not null,
  channel text not null default 'qr',
  status text not null default 'new',
  customer_label text,
  subtotal_minor integer not null default 0,
  tax_minor integer not null default 0,
  total_minor integer not null default 0,
  paid_minor integer not null default 0,
  note text,
  rejection_reason text,
  client_ref text,
  created_by uuid references users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  accepted_at timestamptz,
  preparing_at timestamptz,
  ready_at timestamptz,
  served_at timestamptz,
  closed_at timestamptz,
  voided_at timestamptz,
  void_reason text
);
create unique index if not exists orders_client_ref_idx on orders (restaurant_id, client_ref);
create unique index if not exists orders_number_idx on orders (restaurant_id, business_date, order_number);
create index if not exists orders_restaurant_status_idx on orders (restaurant_id, status);

create table if not exists order_counters (
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  business_date date not null,
  last_number integer not null,
  primary key (restaurant_id, business_date)
);

create table if not exists order_items (
  id uuid primary key,
  order_id uuid not null references orders (id) on delete cascade,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  menu_item_id uuid references menu_items (id) on delete set null,
  name_snapshot text not null,
  unit_price_minor integer not null,
  quantity integer not null default 1,
  line_total_minor integer not null,
  note text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists order_items_order_idx on order_items (order_id);

create table if not exists order_item_modifiers (
  id uuid primary key,
  order_item_id uuid not null references order_items (id) on delete cascade,
  modifier_name text not null,
  price_adjustment_minor integer not null default 0
);

create table if not exists payments (
  id uuid primary key,
  order_id uuid not null references orders (id) on delete cascade,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  method text not null,
  amount_minor integer not null,
  reference text,
  received_by uuid references users (id),
  created_at timestamptz not null default now()
);
create index if not exists payments_restaurant_idx on payments (restaurant_id, created_at);

create table if not exists audit_logs (
  id uuid primary key,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  user_id uuid references users (id),
  action text not null,
  entity text not null,
  entity_id text,
  metadata jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_restaurant_idx on audit_logs (restaurant_id, created_at);

-- Patches for databases created from the earlier counter-POS schema.
create table if not exists menu_modifier_groups (
  id uuid primary key,
  menu_item_id uuid not null references menu_items (id) on delete cascade,
  name text not null,
  min_choices integer not null check (min_choices >= 0),
  max_choices integer not null check (max_choices > 0 and max_choices >= min_choices),
  created_at timestamptz not null default now()
);
create index if not exists menu_modifier_groups_item_idx on menu_modifier_groups (menu_item_id);
alter table menu_modifier_groups enable row level security;
alter table menu_modifiers add column if not exists group_id uuid references menu_modifier_groups (id) on delete cascade;
alter table users add column if not exists last_login_at timestamptz;
alter table users add column if not exists session_version integer not null default 0;
alter table restaurants add column if not exists kitchen_target_minutes integer;
alter table restaurants add column if not exists kitchen_urgent_minutes integer;
alter table restaurants add column if not exists payment_methods jsonb;
-- A venue without a business root is its own primary location.
alter table restaurants add column if not exists business_root_id uuid references restaurants (id) on delete restrict;
create index if not exists restaurants_business_root_idx on restaurants (business_root_id);
-- Signup attribution: last-touch UTMs from the landing URL + the optional "How did you hear about us?" answer.
alter table restaurants add column if not exists utm_source text;
alter table restaurants add column if not exists utm_medium text;
alter table restaurants add column if not exists utm_campaign text;
alter table restaurants add column if not exists utm_content text;
alter table restaurants add column if not exists referral_source text;
alter table orders add column if not exists correction_summary text;
alter table orders add column if not exists tax_rate_snapshot_bp integer;
alter table orders add column if not exists tax_inclusive_snapshot boolean;
alter table dining_tables add column if not exists area text;
alter table restaurants add column if not exists slug text;
alter table restaurants add column if not exists phone text;
alter table restaurants add column if not exists address text;
alter table orders add column if not exists table_id uuid;
alter table orders add column if not exists fulfillment_type text not null default 'dine_in';
alter table orders add column if not exists rejection_reason text;
alter table orders add column if not exists accepted_at timestamptz;
alter table orders add column if not exists preparing_at timestamptz;
alter table orders add column if not exists ready_at timestamptz;
alter table orders add column if not exists served_at timestamptz;
alter table orders add column if not exists closed_at timestamptz;
alter table orders add column if not exists voided_at timestamptz;
alter table orders add column if not exists void_reason text;
alter table restaurants add column if not exists tax_region text;
alter table restaurants add column if not exists ordering_paused boolean not null default false;
alter table restaurants add column if not exists opening_time text;
alter table restaurants add column if not exists closing_time text;
alter table restaurants add column if not exists pickup_enabled boolean not null default false;
alter table restaurants add column if not exists ordering_schedule jsonb;
alter table menu_items add column if not exists description text;
alter table menu_items add column if not exists image_url text;
alter table order_items add column if not exists status text;
update order_items set status = 'pending' where status is null;
update restaurants set slug = concat('venue-', substring(id::text, 1, 8)) where slug is null or slug = '';
create unique index if not exists restaurants_slug_idx on restaurants (slug);

create table if not exists table_sessions (
  id uuid primary key,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  table_id uuid not null references dining_tables (id) on delete cascade,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references users (id)
);
alter table table_sessions enable row level security;
create unique index if not exists table_sessions_open_idx on table_sessions (table_id) where closed_at is null;
create index if not exists table_sessions_venue_idx on table_sessions (restaurant_id, opened_at desc) where closed_at is null;
alter table orders add column if not exists table_session_id uuid references table_sessions (id) on delete set null;
create index if not exists orders_table_session_idx on orders (table_session_id) where table_session_id is not null;
alter table orders add column if not exists guest_bill_key_hash text;
create index if not exists orders_guest_bill_idx on orders (restaurant_id, table_id, guest_bill_key_hash) where guest_bill_key_hash is not null;
alter table menu_items add column if not exists prep_station text;
alter table order_items add column if not exists prep_station text;

create table if not exists product_demo_sessions (
  id uuid primary key,
  stage integer not null default 0 check (stage between 0 and 3),
  expires_at timestamptz not null default now() + interval '30 minutes'
);
create index if not exists product_demo_sessions_expiry_idx on product_demo_sessions (expires_at);
alter table product_demo_sessions enable row level security;

create table if not exists kitchen_screens (
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  id uuid not null,
  last_seen_at timestamptz not null default now(),
  primary key (restaurant_id, id)
);
alter table kitchen_screens enable row level security;

-- Allergen & dietary information (UK FSA / Ireland FSAI 14 allergens).
-- allergens_confirmed_at separates "declared: none" from "not declared yet".
alter table menu_items add column if not exists allergens text[] not null default '{}';
alter table menu_items add column if not exists dietary text[] not null default '{}';
alter table menu_items add column if not exists allergens_confirmed_at timestamptz;
-- Snapshot of the dish's declared allergens when ordered (null = not declared at the time).
alter table order_items add column if not exists allergens_snapshot text[];
-- Guest allergy request, kept separate from the free-text kitchen note.
alter table orders add column if not exists allergy_request text[] not null default '{}';
alter table orders add column if not exists allergy_note text;

-- Fees, mixed tax rates and receipt compliance. Snapshots keep historic orders repriceable;
-- null snapshots (orders before this change) mean no fees and the order-level tax rate.
alter table restaurants add column if not exists municipality_fee_bp integer not null default 0;
alter table restaurants add column if not exists service_charge_label text;
alter table restaurants add column if not exists fees_taxable boolean not null default false;
alter table restaurants add column if not exists takeaway_tax_rate_bp integer;
alter table menu_items add column if not exists tax_rate_bp integer;
alter table menu_items add column if not exists tax_category text not null default 'standard';
alter table order_items add column if not exists tax_rate_bp integer;
alter table orders add column if not exists service_charge_minor integer not null default 0;
alter table orders add column if not exists municipality_fee_minor integer not null default 0;
alter table orders add column if not exists service_charge_bp_snapshot integer;
alter table orders add column if not exists municipality_fee_bp_snapshot integer;
alter table orders add column if not exists fees_taxable_snapshot boolean;

-- Tips, discounts, split settlement, table transfer, guest assistance and pickup details.
-- orders.tip_minor is the tip the guest chose when ordering; payments.tip_minor is the tip actually collected.
alter table restaurants add column if not exists tips_enabled boolean not null default true;
alter table restaurants add column if not exists payment_link_url text;
alter table orders add column if not exists tip_minor integer not null default 0;
alter table payments add column if not exists tip_minor integer not null default 0;
alter table orders add column if not exists discount_minor integer not null default 0;
alter table orders add column if not exists discount_reason text;
alter table order_items add column if not exists paid_at timestamptz;
alter table orders add column if not exists pickup_phone text;
alter table orders add column if not exists scheduled_for timestamptz;
alter table dining_tables add column if not exists assistance_requested_at timestamptz;
alter table dining_tables add column if not exists assistance_kind text;

-- Quick staff switching on shared tablets. PINs are stored as a keyed hash, unique per venue.
-- The legacy plain staff_pin column is left untouched and unused.
alter table users add column if not exists staff_pin_hash text;
create unique index if not exists users_staff_pin_idx on users (restaurant_id, staff_pin_hash) where staff_pin_hash is not null;

-- End-of-day cash drawer count for the Z-report (one per venue per business date).
create table if not exists cash_drawer_counts (
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  business_date date not null,
  opening_float_minor integer not null default 0,
  counted_cash_minor integer,
  note text,
  counted_by uuid references users (id),
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, business_date)
);
alter table cash_drawer_counts enable row level security;

-- Checkout upsell suggestions and post-meal feedback.
alter table menu_items add column if not exists is_upsell boolean not null default false;
alter table restaurants add column if not exists google_review_url text;
create table if not exists guest_feedback (
  id uuid primary key,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  order_id uuid not null unique references orders (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
create index if not exists guest_feedback_restaurant_idx on guest_feedback (restaurant_id, created_at desc);
alter table guest_feedback enable row level security;

create table if not exists daily_summary_emails (
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  business_date date not null,
  sent_at timestamptz not null default now(),
  primary key (restaurant_id, business_date)
);
alter table daily_summary_emails enable row level security;

create table if not exists pickup_promos (
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9][A-Z0-9-]{2,31}$'),
  kind text not null check (kind in ('percent', 'fixed')),
  value integer not null check (value between 1 and 100000000 and (kind <> 'percent' or value <= 10000)),
  minimum_minor integer not null default 0 check (minimum_minor >= 0),
  use_limit integer check (use_limit > 0),
  uses integer not null default 0 check (uses >= 0),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (restaurant_id, code)
);
alter table pickup_promos enable row level security;
-- Repair: an earlier version of this check had a line break inside the regex, so no code could ever match.
alter table pickup_promos drop constraint if exists pickup_promos_code_check;
alter table pickup_promos add constraint pickup_promos_code_check check (code ~ '^[A-Z0-9][A-Z0-9-]{2,31}$');

-- Founder outreach (platform admin only). Leads come from a Maps search, drafts from an LLM,
-- and every message is sent by hand from the founder's own mailbox. Nothing here sends email.
create table if not exists outreach_leads (
  id uuid primary key,
  place_id text,
  name text not null,
  category text,
  address text,
  city text,
  country_code text,
  phone text,
  website text,
  email text,
  other_emails jsonb not null default '[]'::jsonb,
  rating numeric(2, 1),
  review_count integer,
  maps_url text,
  search_query text,
  fit_score integer not null default 0,
  status text not null default 'new' check (status in ('new', 'contacted', 'replied', 'interested', 'demo', 'trial', 'won', 'lost', 'opted_out', 'skipped')),
  notes text,
  touches integer not null default 0,
  last_contacted_at timestamptz,
  next_follow_up_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists outreach_leads_place_idx on outreach_leads (place_id) where place_id is not null;
create index if not exists outreach_leads_status_idx on outreach_leads (status, created_at desc);
create index if not exists outreach_leads_email_idx on outreach_leads (lower(email)) where email is not null;
alter table outreach_leads enable row level security;

create table if not exists outreach_messages (
  id uuid primary key,
  lead_id uuid not null references outreach_leads (id) on delete cascade,
  step integer not null check (step between 1 and 3),
  to_email text not null,
  subject text not null,
  body text not null,
  status text not null default 'draft' check (status in ('draft', 'sent')),
  model text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists outreach_messages_lead_idx on outreach_messages (lead_id, created_at desc);
create index if not exists outreach_messages_sent_idx on outreach_messages (sent_at) where status = 'sent';
alter table outreach_messages enable row level security;

-- Opt-outs outlive the lead row, so a deleted lead is never re-imported and emailed again.
create table if not exists outreach_suppressions (
  email text primary key,
  reason text not null default 'opted_out',
  created_at timestamptz not null default now()
);
alter table outreach_suppressions enable row level security;

create table if not exists outreach_settings (
  id integer primary key default 1 check (id = 1),
  sender_name text not null default '',
  sender_title text not null default 'Founder, OrderNFlow',
  postal_address text not null default '',
  gmail_account text not null default '',
  daily_cap integer not null default 25 check (daily_cap between 1 and 100),
  offer text not null default '',
  extra_context text not null default '',
  updated_at timestamptz not null default now()
);
alter table outreach_settings enable row level security;
