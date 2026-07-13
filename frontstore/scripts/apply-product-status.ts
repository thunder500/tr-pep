// Adds a `status` column to products (published | draft) and restricts the
// public read policy to published products only, so draft products are hidden
// from the storefront (listing, product pages, and checkout price lookups —
// all of which use the anon key). The admin keeps full access via its existing
// "admin write products" (FOR ALL) policy. Idempotent; safe to re-run.
// Usage: cd frontstore && bun run scripts/apply-product-status.ts
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set (frontstore/.env)");
  process.exit(1);
}

const statements = [
  // (a) status column, defaulting existing rows to 'published' ---------------
  `alter table products add column if not exists status text not null default 'published'`,
  // (b) constrain to the two valid values (guarded for idempotency) ----------
  `do $$ begin
     if not exists (select 1 from pg_constraint where conname = 'products_status_chk') then
       alter table products add constraint products_status_chk check (status in ('published','draft'));
     end if;
   end $$`,
  // (c) public can only read published products ------------------------------
  `drop policy if exists "public read products" on products`,
  `create policy "public read products" on products for select to public
     using (status = 'published')`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);

const col = await db.unsafe(
  `select column_name from information_schema.columns
   where table_schema='public' and table_name='products' and column_name='status'`
);
const policy = await db.unsafe(
  `select qual from pg_policies where schemaname='public' and tablename='products' and policyname='public read products'`
);
const counts = await db.unsafe(
  `select status, count(*)::int as n from products group by status order by status`
);
await db.end();

console.log("Applied product-status migration.");
console.log(`  products.status column present: ${col.length > 0}`);
console.log(`  public read policy qual: ${policy[0]?.qual ?? "(missing)"}`);
console.log(`  product counts by status: ${JSON.stringify(counts)}`);
if (col.length === 0 || !String(policy[0]?.qual ?? "").includes("status")) {
  console.error("Verification failed.");
  process.exit(1);
}
console.log("All checks passed.");
