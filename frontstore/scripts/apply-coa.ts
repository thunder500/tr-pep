// Adds a `coa_url` column to products (public URL of the uploaded Certificate of
// Analysis PDF, nullable = none yet) and creates the public `coa` Storage bucket
// with public-read + admin-only-write policies. The admin app uploads as the
// authenticated admin user, so writes are gated on the admin JWT email.
// Idempotent; safe to re-run.
// Usage: cd frontstore && bun run scripts/apply-coa.ts [admin@trusted-pep.com]
import { SQL } from "bun";

const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "admin@trusted-pep.com").trim();
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set (frontstore/.env)");
  process.exit(1);
}
const E = email.replace(/'/g, "''").toLowerCase();

const statements = [
  // (a) coa_url column (nullable) -------------------------------------------
  `alter table products add column if not exists coa_url text`,

  // (b) coa storage bucket (public read) ------------------------------------
  `insert into storage.buckets (id, name, public) values ('coa','coa',true)
     on conflict (id) do nothing`,

  // (c) public read, admin-only write --------------------------------------
  `drop policy if exists "coa public read" on storage.objects`,
  `create policy "coa public read" on storage.objects for select
     using (bucket_id = 'coa')`,
  `drop policy if exists "coa admin insert" on storage.objects`,
  `create policy "coa admin insert" on storage.objects for insert to authenticated
     with check (bucket_id = 'coa' and (auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "coa admin update" on storage.objects`,
  `create policy "coa admin update" on storage.objects for update to authenticated
     using (bucket_id = 'coa' and (auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "coa admin delete" on storage.objects`,
  `create policy "coa admin delete" on storage.objects for delete to authenticated
     using (bucket_id = 'coa' and (auth.jwt() ->> 'email') = '${E}')`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);

const col = await db.unsafe(
  `select column_name from information_schema.columns
   where table_schema='public' and table_name='products' and column_name='coa_url'`
);
const bucket = await db.unsafe(`select id from storage.buckets where id='coa'`);
const policies = await db.unsafe(
  `select policyname from pg_policies
   where schemaname='storage' and tablename='objects' and policyname like 'coa %'`
);
await db.end();

console.log("Applied COA migration.");
console.log(`  products.coa_url column present: ${col.length > 0}`);
console.log(`  coa bucket present: ${bucket.length > 0}`);
console.log(`  coa storage policies: ${policies.map((p: { policyname: string }) => p.policyname).join(", ")}`);
if (col.length === 0 || bucket.length === 0 || policies.length < 4) {
  console.error("Verification failed: not all objects present.");
  process.exit(1);
}
console.log("All checks passed.");
