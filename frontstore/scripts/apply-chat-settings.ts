// Creates the single-row chat_settings config table (public read for the
// storefront endpoint; admin write by email). Seeds id=1. Idempotent.
// Usage: cd frontstore && bun run scripts/apply-chat-settings.ts you@example.com
import { SQL } from "bun";

const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "").trim();
if (!email) { console.error("Pass the admin email"); process.exit(1); }
const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set"); process.exit(1); }
const E = email.replace(/'/g, "''").toLowerCase();

const statements = [
  `create table if not exists public.chat_settings (
     id int primary key default 1,
     enabled boolean not null default true,
     provider text not null default 'google',
     model text not null default 'gemini-2.0-flash',
     persona text not null default '',
     updated_at timestamptz not null default now(),
     constraint chat_settings_singleton check (id = 1)
   )`,
  `insert into public.chat_settings (id) values (1) on conflict (id) do nothing`,
  `alter table public.chat_settings enable row level security`,
  `drop policy if exists "public read chat_settings" on public.chat_settings`,
  `create policy "public read chat_settings" on public.chat_settings for select to public using (true)`,
  `drop policy if exists "admin write chat_settings" on public.chat_settings`,
  `create policy "admin write chat_settings" on public.chat_settings for all to authenticated
     using ((auth.jwt() ->> 'email') = '${E}') with check ((auth.jwt() ->> 'email') = '${E}')`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);
const row = await db.unsafe(`select id, enabled, provider, model from public.chat_settings where id=1`);
await db.end();
console.log("Applied chat_settings migration:", JSON.stringify(row[0]));
if (!row[0]) { console.error("Verification failed"); process.exit(1); }
console.log("All checks passed.");
