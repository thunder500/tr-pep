import { SQL } from "bun";
const db = new SQL(process.env.SUPABASE_DB_URL!);
await db.unsafe(`alter table products add column if not exists promo boolean not null default false`);
const c = await db.unsafe(`select column_name from information_schema.columns where table_name='products' and column_name='promo'`);
console.log("products.promo present:", (c as any[]).length>0);
await db.end(); process.exit(0);
