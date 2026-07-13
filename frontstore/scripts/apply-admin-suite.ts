// Creates the store_settings table + seeds row + RLS policies; adds orders.tracking_number.
// Mirrors scripts/apply-orders.ts: reads SUPABASE_DB_URL from storefront/.env and
// runs over bun SQL (session pooler). Safe to re-run (all statements are idempotent).
// Usage: cd frontstore && bun run scripts/apply-admin-suite.ts [admin-email]
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set (storefront/.env)");
  process.exit(1);
}

// Admin email for the store_settings write policy (matches the admin app's
// VITE_ADMIN_EMAIL). Same source/default as the other migration scripts.
const email = (process.argv[2] ?? "admin@trusted-pep.com").trim().toLowerCase();
if (!/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(email)) {
  console.error(`Invalid admin email: ${email}`);
  process.exit(1);
}
const E = email.replace(/'/g, "''");

const statements = [
  // (a) store_settings table ---------------------------------------------------
  // Single-row config table (id=1 always). Holds payment receiver handles and
  // shipping fee / free-shipping threshold. Used by createOrderFn and getStoreSettingsFn.
  `create table if not exists store_settings (
     id int primary key default 1 check (id = 1),
     zelle text,
     cashapp text,
     crypto_btc text,
     crypto_usdt text,
     shipping_fee numeric(10,2) not null default 15,
     free_shipping_threshold numeric(10,2) not null default 300,
     updated_at timestamptz
   )`,

  // (b) seed the single row (id=1) - on conflict do nothing keeps existing data.
  `insert into store_settings (id, zelle, cashapp, crypto_btc, crypto_usdt)
   values (1, 'REPLACE_ME@trusted-pep.com', '$REPLACE_ME', 'REPLACE_ME_BTC_ADDRESS', 'REPLACE_ME_USDT_ADDRESS')
   on conflict (id) do nothing`,

  // (c) enable RLS on store_settings -------------------------------------------
  `alter table store_settings enable row level security`,

  // (d) policies (drop-if-exists then create) ----------------------------------
  // Public read: any visitor (anon or authenticated) can read settings for
  // shipping fee display in cart/checkout without any credentials.
  `drop policy if exists "public read settings" on store_settings`,
  `create policy "public read settings" on store_settings for select using (true)`,

  // Admin write: only the admin (by email in JWT) can insert/update/delete settings.
  `drop policy if exists "admin write settings" on store_settings`,
  `create policy "admin write settings" on store_settings for all to authenticated
     using ((select auth.jwt() ->> 'email') = '${E}')
     with check ((select auth.jwt() ->> 'email') = '${E}')`,

  // (e) orders.tracking_number -------------------------------------------------
  // Nullable text column added to orders for shipment tracking (e.g. USPS, FedEx).
  // Applied idempotently via IF NOT EXISTS.
  `alter table orders add column if not exists tracking_number text`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);

// Verify: store_settings has exactly one row (id=1).
const [{ settings_count }] = await db`select count(*)::int as settings_count from store_settings`;

// Verify: both settings policies exist.
const policies = await db.unsafe(
  `select policyname, tablename from pg_policies
   where schemaname = 'public'
     and tablename = 'store_settings'
     and policyname in ('public read settings', 'admin write settings')`
);

// Verify: orders has tracking_number column.
const cols = await db.unsafe(
  `select column_name from information_schema.columns
   where table_schema = 'public' and table_name = 'orders' and column_name = 'tracking_number'`
);

await db.end();

const hasTrackingNum = cols.length > 0;

console.log("Applied admin-suite DB changes.");
console.log(`  store_settings row count: ${settings_count} (expect 1)`);
for (const p of policies) {
  console.log(`  policy "${p.policyname}" on ${p.tablename}: found`);
}
console.log(`  orders.tracking_number column present: ${hasTrackingNum}`);

if (settings_count !== 1 || policies.length < 2 || !hasTrackingNum) {
  console.error("Verification failed: not all changes are present.");
  process.exit(1);
}
console.log("All checks passed.");
