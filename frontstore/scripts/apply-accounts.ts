// Adds the user_id column to orders and owner-read RLS policies for customer accounts.
// Mirrors scripts/apply-orders.ts: reads SUPABASE_DB_URL from storefront/.env and
// runs over bun SQL (session pooler). Safe to re-run (all statements are idempotent).
// Usage: cd frontstore && bun run scripts/apply-accounts.ts
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set (storefront/.env)");
  process.exit(1);
}

const statements = [
  // (a) schema change: add user_id to orders --------------------------------
  // References auth.users so each order can be tied to a logged-in customer.
  // on delete set null: if the user is deleted, orders are preserved with a null owner.
  `alter table orders add column if not exists user_id uuid references auth.users(id) on delete set null`,

  // (b) owner-read policy on orders -----------------------------------------
  // Lets a signed-in customer read only their own orders.
  // Uses (select auth.uid()) subquery form (recommended by Supabase for performance).
  `drop policy if exists "owner read orders" on orders`,
  `create policy "owner read orders" on orders for select to authenticated
     using (user_id = (select auth.uid()))`,

  // (c) owner-read policy on order_items ------------------------------------
  // Lets a signed-in customer read the line items that belong to their orders.
  `drop policy if exists "owner read order_items" on order_items`,
  `create policy "owner read order_items" on order_items for select to authenticated
     using (exists (
       select 1 from orders o
       where o.id = order_items.order_id
         and o.user_id = (select auth.uid())
     ))`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);

// Verify: confirm the column exists and both policies are listed.
const cols = await db.unsafe(
  `select column_name from information_schema.columns
   where table_schema = 'public' and table_name = 'orders' and column_name = 'user_id'`
);
const policies = await db.unsafe(
  `select policyname, tablename from pg_policies
   where schemaname = 'public'
     and policyname in ('owner read orders', 'owner read order_items')`
);
await db.end();

const hasCol = cols.length > 0;
console.log(`Applied customer-account DB changes.`);
console.log(`  orders.user_id column present: ${hasCol}`);
for (const p of policies) {
  console.log(`  policy "${p.policyname}" on ${p.tablename}: found`);
}
if (!hasCol || policies.length < 2) {
  console.error("Verification failed: not all changes are present.");
  process.exit(1);
}
console.log("All checks passed.");
