// Creates contact_messages: storefront Contact form submissions that land in the
// admin Inbox. Anyone (anon) may submit; only the admin can read/update (mark read).
// Idempotent. Usage: cd frontstore && bun run scripts/apply-contact.ts [admin@trusted-pep.com]
import { SQL } from "bun";

const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "admin@trusted-pep.com").trim();
const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set (frontstore/.env)"); process.exit(1); }
const E = email.replace(/'/g, "''").toLowerCase();

const statements = [
  `create table if not exists contact_messages (
     id uuid primary key default gen_random_uuid(),
     name text not null,
     email text not null,
     message text not null,
     is_read boolean not null default false,
     created_at timestamptz not null default now()
   )`,
  `create index if not exists contact_messages_created_idx on contact_messages(created_at desc)`,
  `alter table contact_messages enable row level security`,

  // anyone can submit a message
  `drop policy if exists "public create contact" on contact_messages`,
  `create policy "public create contact" on contact_messages for insert to anon, authenticated
     with check (true)`,

  // only the admin can read + mark read
  `drop policy if exists "admin read contact" on contact_messages`,
  `create policy "admin read contact" on contact_messages for select to authenticated
     using ((select auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "admin update contact" on contact_messages`,
  `create policy "admin update contact" on contact_messages for update to authenticated
     using ((select auth.jwt() ->> 'email') = '${E}')
     with check ((select auth.jwt() ->> 'email') = '${E}')`,
  `drop policy if exists "admin delete contact" on contact_messages`,
  `create policy "admin delete contact" on contact_messages for delete to authenticated
     using ((select auth.jwt() ->> 'email') = '${E}')`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);

const col = await db.unsafe(
  `select column_name from information_schema.columns
   where table_schema='public' and table_name='contact_messages'`
);
const policies = await db.unsafe(
  `select policyname from pg_policies where schemaname='public' and tablename='contact_messages'`
);
await db.end();

console.log("Applied contact_messages migration.");
console.log(`  columns: ${(col as any[]).map((c) => c.column_name).join(", ")}`);
console.log(`  policies: ${(policies as any[]).map((p) => p.policyname).join(", ")}`);
if (col.length === 0 || policies.length < 4) { console.error("Verification failed."); process.exit(1); }
console.log("All checks passed.");
