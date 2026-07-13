// Creates the checkout tables (orders, order_items) + RLS policies.
// Mirrors scripts/apply-admin-policies.ts: reads SUPABASE_DB_URL from
// storefront/.env and runs over bun's SQL (session pooler).
// Usage: cd frontstore && bun run scripts/apply-orders.ts admin@trusted-pep.com
import { SQL } from "bun";

const email = (process.argv[2] ?? "admin@trusted-pep.com").trim();
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set (storefront/.env)");
  process.exit(1);
}

const emailRegex = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
if (!emailRegex.test(email)) {
  console.error(`Invalid admin email: ${email}`);
  process.exit(1);
}

const E = email.replace(/'/g, "''").toLowerCase();

const statements = [
  // (0) extension -------------------------------------------------------------
  `create extension if not exists "pgcrypto"`,

  // (a) tables ----------------------------------------------------------------
  `create table if not exists orders (
     id uuid primary key,
     order_number text not null unique,
     status text not null default 'pending_payment',
     customer_email text not null,
     customer_name text not null,
     shipping_address1 text not null,
     shipping_address2 text,
     shipping_city text not null,
     shipping_state text not null,
     shipping_zip text not null,
     shipping_country text not null default 'USA',
     customer_phone text,
     payment_method text not null,
     subtotal numeric(10,2) not null,
     shipping_fee numeric(10,2) not null default 0,
     total numeric(10,2) not null,
     notes text,
     created_at timestamptz not null default now(),
     updated_at timestamptz
   )`,
  `create table if not exists order_items (
     id uuid primary key default gen_random_uuid(),
     order_id uuid not null references orders(id) on delete cascade,
     product_slug text not null,
     product_name text not null,
     variant text not null,
     unit_price numeric(10,2) not null,
     qty int not null check (qty > 0),
     line_total numeric(10,2) not null
   )`,
  `create index if not exists order_items_order_idx on order_items(order_id)`,

  // CHECK constraints (idempotent: drop-if-exists then add) ------------------
  `alter table orders drop constraint if exists orders_status_chk`,
  `alter table orders add constraint orders_status_chk check (status in ('pending_payment','paid','shipped','cancelled'))`,
  `alter table orders drop constraint if exists orders_payment_method_chk`,
  `alter table orders add constraint orders_payment_method_chk check (payment_method in ('zelle','cashapp','crypto'))`,

  // (b) enable RLS ------------------------------------------------------------
  `alter table orders enable row level security`,
  `alter table order_items enable row level security`,

  // (c) policies (drop-if-exists then create) ---------------------------------
  // public create: storefront places orders without login, so anon may insert.
  `drop policy if exists "public create" on orders`,
  `create policy "public create" on orders for insert to anon, authenticated
     with check (true)`,
  `drop policy if exists "public create" on order_items`,
  `create policy "public create" on order_items for insert to anon, authenticated
     with check (true)`,

  // admin read: only the admin (by email) may read orders back.
  `drop policy if exists "admin read" on orders`,
  `create policy "admin read" on orders for select to authenticated
     using ((SELECT auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "admin read" on order_items`,
  `create policy "admin read" on order_items for select to authenticated
     using ((SELECT auth.jwt() ->> 'email') = '${E}')`,

  // admin update / delete on orders only.
  `drop policy if exists "admin update" on orders`,
  `create policy "admin update" on orders for update to authenticated
     using ((SELECT auth.jwt() ->> 'email') = '${E}') with check ((SELECT auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "admin delete" on orders`,
  `create policy "admin delete" on orders for delete to authenticated
     using ((SELECT auth.jwt() ->> 'email') = '${E}')`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);

// Verify: tables exist and (on a fresh apply) are empty.
const [{ orders }] = await db`select count(*)::int as orders from orders`;
const [{ items }] = await db`select count(*)::int as items from order_items`;
await db.end();

console.log(`Applied orders schema + RLS policies for ${email}.`);
console.log(`Verify: orders=${orders}, order_items=${items}.`);
