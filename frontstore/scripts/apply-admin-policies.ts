// Grants the admin (by email) write access to products/categories/storage via RLS.
// Usage: cd frontstore && bun run scripts/apply-admin-policies.ts you@example.com
import { SQL } from "bun";

const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "").trim();
if (!email) {
  console.error("Pass the admin email: bun run scripts/apply-admin-policies.ts you@example.com");
  process.exit(1);
}
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set (storefront/.env)");
  process.exit(1);
}

const E = email.replace(/'/g, "''").toLowerCase();
const statements = [
  `drop policy if exists "admin write products" on products`,
  `create policy "admin write products" on products for all to authenticated
     using ((auth.jwt() ->> 'email') = '${E}') with check ((auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "admin write categories" on categories`,
  `create policy "admin write categories" on categories for all to authenticated
     using ((auth.jwt() ->> 'email') = '${E}') with check ((auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "admin insert images" on storage.objects`,
  `create policy "admin insert images" on storage.objects for insert to authenticated
     with check (bucket_id = 'product-images' and (auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "admin update images" on storage.objects`,
  `create policy "admin update images" on storage.objects for update to authenticated
     using (bucket_id = 'product-images' and (auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "admin delete images" on storage.objects`,
  `create policy "admin delete images" on storage.objects for delete to authenticated
     using (bucket_id = 'product-images' and (auth.jwt() ->> 'email') = '${E}')`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);
await db.end();
console.log(`Applied admin write policies for ${email}.`);
