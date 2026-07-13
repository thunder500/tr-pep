// Creates the vouchers table (admin-managed discount codes) + order columns to
// record the voucher used and the dollar discount. Adds RLS: anon can read only
// ACTIVE vouchers (the storefront validates codes with the anon client); the
// admin (by email) gets full access. Seeds the landing-page code WELCOME20.
// Usage: cd frontstore && bun run scripts/apply-vouchers.ts [admin@email]
import { SQL } from "bun";

const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? process.env.VITE_ADMIN_EMAIL ?? "")
  .trim()
  .toLowerCase();
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set (frontstore/.env)");
  process.exit(1);
}

const db = new SQL(url);

await db.unsafe(`create table if not exists vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  percent int not null default 0,
  active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
)`);
await db.unsafe(
  `do $$ begin if not exists (select 1 from pg_constraint where conname='vouchers_percent_chk') then alter table vouchers add constraint vouchers_percent_chk check (percent between 1 and 95); end if; end $$`
);

await db.unsafe(`alter table orders add column if not exists voucher_code text`);
await db.unsafe(`alter table orders add column if not exists discount numeric(10,2) not null default 0`);

await db.unsafe(`alter table vouchers enable row level security`);
await db.unsafe(`drop policy if exists "anon read active vouchers" on vouchers`);
await db.unsafe(
  `create policy "anon read active vouchers" on vouchers for select to anon using (active = true)`
);
if (email) {
  const E = email.replace(/'/g, "''");
  await db.unsafe(`drop policy if exists "admin all vouchers" on vouchers`);
  await db.unsafe(
    `create policy "admin all vouchers" on vouchers for all to authenticated using ((auth.jwt() ->> 'email') = '${E}') with check ((auth.jwt() ->> 'email') = '${E}')`
  );
} else {
  console.warn("No admin email provided; skipped admin RLS policy (admin CRUD will be blocked).");
}

// Seed the landing-page voucher so the /?voucher=WELCOME20 link works immediately.
await db.unsafe(
  `insert into vouchers (code, percent, active) values ('WELCOME20', 20, true) on conflict (code) do nothing`
);

const v = await db.unsafe(`select code, percent, active from vouchers order by created_at`);
console.log("vouchers:", JSON.stringify(v));
const oc = await db.unsafe(
  `select column_name from information_schema.columns where table_name='orders' and column_name in ('voucher_code','discount')`
);
console.log("order cols:", (oc as any[]).map((x: any) => x.column_name).join(", "));
console.log("admin policy for:", email || "(none)");
await db.end();
process.exit(0);
