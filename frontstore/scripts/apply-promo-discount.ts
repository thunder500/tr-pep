import { SQL } from "bun";
const db = new SQL(process.env.SUPABASE_DB_URL!);
await db.unsafe(`alter table products add column if not exists promo_percent int not null default 0`);
await db.unsafe(`do $$ begin if not exists (select 1 from pg_constraint where conname='products_promo_pct_chk') then alter table products add constraint products_promo_pct_chk check (promo_percent between 0 and 95); end if; end $$`);
await db.unsafe(`alter table products add column if not exists promo_starts_at timestamptz`);
await db.unsafe(`alter table products add column if not exists promo_ends_at timestamptz`);
const c = await db.unsafe(`select column_name from information_schema.columns where table_name='products' and column_name in ('promo_percent','promo_starts_at','promo_ends_at')`);
console.log("promo columns:", (c as any[]).map((x:any)=>x.column_name).join(", "));
await db.end(); process.exit(0);
