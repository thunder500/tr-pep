-- Trusted-pep: checkout tables (orders, order_items) + RLS. Safe to re-run.
-- Mirrors scripts/apply-orders.ts. Admin email is literal here; the script
-- takes it from argv (defaults to admin@trusted-pep.com).
-- Customer-account additions (apply-accounts.ts):
--   orders.user_id -- ties an order to a logged-in customer (nullable, set null on user delete)
--   policy "owner read orders"      -- authenticated users read only their own orders
--   policy "owner read order_items" -- authenticated users read items belonging to their orders
-- Admin-suite additions (apply-admin-suite.ts):
--   store_settings table            -- single-row (id=1) config: payment handles + shipping fee/threshold
--   policy "public read settings"   -- anon + authenticated can read settings (for cart/checkout display)
--   policy "admin write settings"   -- only admin@trusted-pep.com (by JWT email) can write settings
--   orders.tracking_number          -- nullable text; set by admin when fulfilling/shipping an order
-- Stripe additions (apply-stripe.ts):
--   orders.stripe_session_id        -- Stripe Checkout Session id (cs_...); set at order creation
--   orders.stripe_payment_intent    -- Stripe PaymentIntent id (pi_...); populated by webhook
create extension if not exists "pgcrypto";

-- (a) tables -----------------------------------------------------------------
create table if not exists orders (
  id uuid primary key,
  order_number text not null unique,
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','shipped','cancelled')),
  customer_email text not null,
  customer_name text not null,
  shipping_address1 text not null,
  shipping_address2 text,
  shipping_city text not null,
  shipping_state text not null,
  shipping_zip text not null,
  shipping_country text not null default 'USA',
  customer_phone text,
  payment_method text not null check (payment_method in ('zelle','cashapp','crypto')),
  subtotal numeric(10,2) not null,
  shipping_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  -- added by apply-accounts.ts: links order to a Supabase auth user (nullable)
  user_id uuid references auth.users(id) on delete set null
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_slug text not null,
  product_name text not null,
  variant text not null,
  unit_price numeric(10,2) not null,
  qty int not null check (qty > 0),
  line_total numeric(10,2) not null
);
create index if not exists order_items_order_idx on order_items(order_id);

-- (b) enable RLS -------------------------------------------------------------
alter table orders enable row level security;
alter table order_items enable row level security;

-- (c) policies ---------------------------------------------------------------
-- public create: the storefront places orders WITHOUT login, so the anon role
-- MUST be allowed to insert. There is intentionally NO select policy for anon,
-- so customers can create an order but can never read orders back.
drop policy if exists "public create" on orders;
create policy "public create" on orders for insert to anon, authenticated
  with check (true);
drop policy if exists "public create" on order_items;
create policy "public create" on order_items for insert to anon, authenticated
  with check (true);

-- admin read: only the admin (by email) may read orders/items back.
drop policy if exists "admin read" on orders;
create policy "admin read" on orders for select to authenticated
  using ((SELECT auth.jwt() ->> 'email') = 'admin@trusted-pep.com');
drop policy if exists "admin read" on order_items;
create policy "admin read" on order_items for select to authenticated
  using ((SELECT auth.jwt() ->> 'email') = 'admin@trusted-pep.com');

-- admin update / delete on orders only.
drop policy if exists "admin update" on orders;
create policy "admin update" on orders for update to authenticated
  using ((SELECT auth.jwt() ->> 'email') = 'admin@trusted-pep.com')
  with check ((SELECT auth.jwt() ->> 'email') = 'admin@trusted-pep.com');
drop policy if exists "admin delete" on orders;
create policy "admin delete" on orders for delete to authenticated
  using ((SELECT auth.jwt() ->> 'email') = 'admin@trusted-pep.com');

-- owner read: signed-in customers read only their own orders/items.
-- Applied by scripts/apply-accounts.ts (run separately, idempotent).
-- alter table orders add column if not exists user_id uuid references auth.users(id) on delete set null;
drop policy if exists "owner read orders" on orders;
create policy "owner read orders" on orders for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "owner read order_items" on order_items;
create policy "owner read order_items" on order_items for select to authenticated
  using (exists (
    select 1 from orders o
    where o.id = order_items.order_id
      and o.user_id = (select auth.uid())
  ));

-- =============================================================================
-- Admin-suite additions (scripts/apply-admin-suite.ts)
-- =============================================================================

-- orders.tracking_number: nullable text; populated by admin when fulfilling orders.
-- alter table orders add column if not exists tracking_number text;

-- =============================================================================
-- Stripe additions (scripts/apply-stripe.ts)
-- =============================================================================

-- orders.stripe_session_id: Stripe Checkout Session id (cs_test_... / cs_live_...).
-- Written at order-creation time so the webhook can look the order up by session id.
-- alter table orders add column if not exists stripe_session_id text;

-- orders.stripe_payment_intent: Stripe PaymentIntent id (pi_...).
-- Populated from checkout.session.completed webhook (session.payment_intent).
-- Used for refunds, disputes, and dashboard reconciliation.
-- alter table orders add column if not exists stripe_payment_intent text;

-- store_settings: single-row config table (id always = 1).
-- Holds payment receiver handles (zelle, cashapp, crypto_btc, crypto_usdt)
-- and shipping fee / free-shipping threshold used by createOrderFn + getStoreSettingsFn.
create table if not exists store_settings (
  id int primary key default 1 check (id = 1),
  zelle text,
  cashapp text,
  crypto_btc text,
  crypto_usdt text,
  shipping_fee numeric(10,2) not null default 15,
  free_shipping_threshold numeric(10,2) not null default 300,
  updated_at timestamptz
);

-- Seed the canonical row; on conflict keeps existing admin-configured values.
insert into store_settings (id, zelle, cashapp, crypto_btc, crypto_usdt)
values (1, 'REPLACE_ME@trusted-pep.com', '$REPLACE_ME', 'REPLACE_ME_BTC_ADDRESS', 'REPLACE_ME_USDT_ADDRESS')
on conflict (id) do nothing;

alter table store_settings enable row level security;

-- Public read: any visitor can read settings (needed for shipping fee display in cart).
drop policy if exists "public read settings" on store_settings;
create policy "public read settings" on store_settings for select using (true);

-- Admin write: only admin@trusted-pep.com (verified via JWT email claim) can modify.
drop policy if exists "admin write settings" on store_settings;
create policy "admin write settings" on store_settings for all to authenticated
  using ((select auth.jwt() ->> 'email') = 'admin@trusted-pep.com')
  with check ((select auth.jwt() ->> 'email') = 'admin@trusted-pep.com');
