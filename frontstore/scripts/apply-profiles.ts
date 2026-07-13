// Creates public.profiles, an auto-create trigger for every signup (Google or
// email), backfills existing users, RLS (owner read/update + admin read-all),
// and the public `avatars` Storage bucket with owner-write policies.
// Usage: cd frontstore && bun run scripts/apply-profiles.ts you@example.com
import { SQL } from "bun";

const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "").trim();
if (!email) {
  console.error("Pass the admin email: bun run scripts/apply-profiles.ts you@example.com");
  process.exit(1);
}
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set (frontstore/.env)");
  process.exit(1);
}
const E = email.replace(/'/g, "''").toLowerCase();

const statements = [
  // table -------------------------------------------------------------------
  `create table if not exists public.profiles (
     id uuid primary key references auth.users(id) on delete cascade,
     email text,
     display_name text,
     avatar_url text,
     login_method text,
     addresses jsonb not null default '[]'::jsonb,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now(),
     constraint profiles_addresses_max3 check (jsonb_array_length(addresses) <= 3)
   )`,
  `alter table public.profiles enable row level security`,

  // trigger: create a profile row for every new auth user -------------------
  `create or replace function public.handle_new_user()
     returns trigger language plpgsql security definer set search_path = public as $fn$
   begin
     insert into public.profiles (id, email, login_method, display_name, avatar_url)
     values (
       new.id,
       new.email,
       coalesce(new.raw_app_meta_data->>'provider', 'email'),
       coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
       new.raw_user_meta_data->>'avatar_url'
     )
     on conflict (id) do nothing;
     return new;
   end;
   $fn$`,
  `drop trigger if exists on_auth_user_created on auth.users`,
  `create trigger on_auth_user_created after insert on auth.users
     for each row execute function public.handle_new_user()`,

  // backfill existing users -------------------------------------------------
  `insert into public.profiles (id, email, login_method, display_name, avatar_url)
   select u.id, u.email,
          coalesce(u.raw_app_meta_data->>'provider', 'email'),
          coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
          u.raw_user_meta_data->>'avatar_url'
   from auth.users u
   on conflict (id) do nothing`,

  // RLS: owner read/update + admin read-all ---------------------------------
  `drop policy if exists "owner read profile" on public.profiles`,
  `create policy "owner read profile" on public.profiles for select to authenticated
     using (id = (select auth.uid()))`,
  `drop policy if exists "owner update profile" on public.profiles`,
  `create policy "owner update profile" on public.profiles for update to authenticated
     using (id = (select auth.uid())) with check (id = (select auth.uid()))`,
  `drop policy if exists "admin read profiles" on public.profiles`,
  `create policy "admin read profiles" on public.profiles for select to authenticated
     using ((auth.jwt() ->> 'email') = '${E}')`,

  // avatars storage bucket + owner-write policies ---------------------------
  `insert into storage.buckets (id, name, public) values ('avatars','avatars',true)
     on conflict (id) do nothing`,
  `drop policy if exists "avatar public read" on storage.objects`,
  `create policy "avatar public read" on storage.objects for select
     using (bucket_id = 'avatars')`,
  `drop policy if exists "avatar owner insert" on storage.objects`,
  `create policy "avatar owner insert" on storage.objects for insert to authenticated
     with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)`,
  `drop policy if exists "avatar owner update" on storage.objects`,
  `create policy "avatar owner update" on storage.objects for update to authenticated
     using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)`,
  `drop policy if exists "avatar owner delete" on storage.objects`,
  `create policy "avatar owner delete" on storage.objects for delete to authenticated
     using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);

const profileCount = await db.unsafe(`select count(*)::int as n from public.profiles`);
const policies = await db.unsafe(
  `select policyname from pg_policies where schemaname='public' and tablename='profiles'`
);
const bucket = await db.unsafe(`select id from storage.buckets where id='avatars'`);
await db.end();

console.log(`Applied profiles migration.`);
console.log(`  profiles rows after backfill: ${profileCount[0].n}`);
console.log(`  profiles policies: ${policies.map((p: { policyname: string }) => p.policyname).join(", ")}`);
console.log(`  avatars bucket present: ${bucket.length > 0}`);
if (policies.length < 3 || bucket.length === 0) {
  console.error("Verification failed: not all objects present.");
  process.exit(1);
}
console.log("All checks passed.");
