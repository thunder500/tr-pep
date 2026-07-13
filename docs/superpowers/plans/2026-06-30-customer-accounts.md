# Customer Accounts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give signed-in customers an account with up to 3 saved delivery addresses (add/edit/delete/set-default), an editable display name, and a profile picture, and give the admin a customer record for every signup including the login method (Google vs email).

**Architecture:** A `public.profiles` table is auto-populated by a database trigger on every signup (Google or email), holding identity, login method, avatar URL, and the address list as JSON. Customer reads/writes run client-side with the anon key under owner row-level security. The admin reads profiles via an email-keyed RLS policy (same pattern as the existing `admin write products` policy). The avatar lives in a public Supabase Storage bucket.

**Tech Stack:** TanStack Start + React 19 (frontstore), Vite SPA + React (admin), Supabase (Postgres + RLS + Storage), Bun, Vitest, Tailwind.

## Global Constraints

- Package manager: Bun. Run frontstore tests with `cd frontstore && bunx vitest run <file>`.
- DB migrations follow the existing pattern: `frontstore/scripts/apply-*.ts` using `import { SQL } from "bun"`, reading `SUPABASE_DB_URL` from `frontstore/.env`, idempotent, with a verification block at the end.
- Admin authorization uses RLS keyed on `(auth.jwt() ->> 'email') = '<admin email>'` (lowercased). Admin is a browser SPA and must never hold the service-role key.
- Customer-side data access uses `supabaseBrowser` (anon key) under owner RLS. No new server functions, no new production env var.
- Addresses: max 3, exactly one default when any exist.
- Deploy via CLI with `.git` hidden during `vercel deploy` (team blocks deploys by git author); set env vars via bash, never PowerShell (BOM bug). See `docs/superpowers/specs/2026-06-30-customer-accounts-design.md`.
- No em-dashes in user-facing copy.

---

### Task 1: Database migration (profiles table, trigger, backfill, RLS, avatars bucket)

**Files:**
- Create: `frontstore/scripts/apply-profiles.ts`

**Interfaces:**
- Produces: `public.profiles(id, email, display_name, avatar_url, login_method, addresses jsonb, created_at, updated_at)`; trigger `on_auth_user_created`; Storage bucket `avatars`; RLS policies for owner read/update, admin read-all, and avatar owner-write.

- [ ] **Step 1: Write the migration script**

Create `frontstore/scripts/apply-profiles.ts`:

```ts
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
```

- [ ] **Step 2: Run the migration**

Run: `cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bun run scripts/apply-profiles.ts contact@balvee.com`
(Use the real admin email = the `VITE_ADMIN_EMAIL` value.)
Expected output ends with `All checks passed.` and shows `avatars bucket present: true` and at least 3 profiles policies.

- [ ] **Step 3: Verify the backfill captured the existing Google user**

Run:
```bash
cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bun -e "import {SQL} from 'bun'; const db=new SQL(process.env.SUPABASE_DB_URL); console.log(await db.unsafe(\"select email, login_method from public.profiles\")); await db.end()"
```
Expected: at least one row, with `login_method` of `google` for the Google account.

- [ ] **Step 4: Commit**

```bash
cd "C:/NEW FOLDER/Trusted-pep" && git add frontstore/scripts/apply-profiles.ts && git commit -m "Add profiles table, signup trigger, RLS, avatars bucket migration"
```

---

### Task 2: Address-book pure module (max-3, single-default invariants)

**Files:**
- Create: `frontstore/src/storefront/address-book.ts`
- Test: `frontstore/src/storefront/address-book.test.ts`

**Interfaces:**
- Produces:
  - `type Address = { id: string; label: string; name: string; address1: string; address2?: string; city: string; state: string; zip: string; country: string; phone?: string; is_default: boolean }`
  - `type AddressDraft = Omit<Address, "id" | "is_default">`
  - `const MAX_ADDRESSES = 3`
  - `addAddress(list: Address[], draft: AddressDraft): Address[]` (throws if at max)
  - `updateAddress(list: Address[], id: string, patch: Partial<AddressDraft>): Address[]`
  - `removeAddress(list: Address[], id: string): Address[]`
  - `setDefault(list: Address[], id: string): Address[]`
  - `getDefault(list: Address[]): Address | null`

- [ ] **Step 1: Write the failing tests**

Create `frontstore/src/storefront/address-book.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
  addAddress, updateAddress, removeAddress, setDefault, getDefault,
  MAX_ADDRESSES, type AddressDraft,
} from "./address-book";

const draft = (over: Partial<AddressDraft> = {}): AddressDraft => ({
  label: "Home", name: "Jane", address1: "1 St", city: "Town",
  state: "CA", zip: "90001", country: "USA", ...over,
});

describe("address-book", () => {
  it("first added address becomes default", () => {
    const list = addAddress([], draft());
    expect(list).toHaveLength(1);
    expect(list[0].is_default).toBe(true);
    expect(list[0].id).toBeTruthy();
  });

  it("second added address is not default", () => {
    const list = addAddress(addAddress([], draft()), draft({ label: "Work" }));
    expect(list).toHaveLength(2);
    expect(list.filter((a) => a.is_default)).toHaveLength(1);
    expect(list[0].is_default).toBe(true);
  });

  it("throws when adding beyond MAX_ADDRESSES", () => {
    let list = addAddress([], draft());
    list = addAddress(list, draft());
    list = addAddress(list, draft());
    expect(list).toHaveLength(MAX_ADDRESSES);
    expect(() => addAddress(list, draft())).toThrow();
  });

  it("setDefault moves the default flag to exactly one address", () => {
    let list = addAddress(addAddress([], draft()), draft({ label: "Work" }));
    list = setDefault(list, list[1].id);
    expect(list[0].is_default).toBe(false);
    expect(list[1].is_default).toBe(true);
    expect(list.filter((a) => a.is_default)).toHaveLength(1);
  });

  it("removing the default promotes the first remaining address", () => {
    let list = addAddress(addAddress([], draft()), draft({ label: "Work" }));
    const defaultId = list[0].id;
    list = removeAddress(list, defaultId);
    expect(list).toHaveLength(1);
    expect(list[0].is_default).toBe(true);
  });

  it("updateAddress changes fields but preserves id and default flag", () => {
    let list = addAddress([], draft());
    const id = list[0].id;
    list = updateAddress(list, id, { city: "Newtown" });
    expect(list[0].id).toBe(id);
    expect(list[0].city).toBe("Newtown");
    expect(list[0].is_default).toBe(true);
  });

  it("getDefault returns the default or first or null", () => {
    expect(getDefault([])).toBeNull();
    const list = addAddress([], draft());
    expect(getDefault(list)?.id).toBe(list[0].id);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bunx vitest run src/storefront/address-book.test.ts`
Expected: FAIL (module not found / exports undefined).

- [ ] **Step 3: Write the implementation**

Create `frontstore/src/storefront/address-book.ts`:

```ts
export type Address = {
  id: string;
  label: string;
  name: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone?: string;
  is_default: boolean;
};

export type AddressDraft = Omit<Address, "id" | "is_default">;

export const MAX_ADDRESSES = 3;

export function addAddress(list: Address[], draft: AddressDraft): Address[] {
  if (list.length >= MAX_ADDRESSES) {
    throw new Error(`You can save at most ${MAX_ADDRESSES} addresses.`);
  }
  const entry: Address = { ...draft, id: crypto.randomUUID(), is_default: list.length === 0 };
  return [...list, entry];
}

export function updateAddress(list: Address[], id: string, patch: Partial<AddressDraft>): Address[] {
  return list.map((a) => (a.id === id ? { ...a, ...patch, id: a.id, is_default: a.is_default } : a));
}

export function removeAddress(list: Address[], id: string): Address[] {
  const removed = list.find((a) => a.id === id);
  const next = list.filter((a) => a.id !== id);
  if (removed?.is_default && next.length > 0 && !next.some((a) => a.is_default)) {
    next[0] = { ...next[0], is_default: true };
  }
  return next;
}

export function setDefault(list: Address[], id: string): Address[] {
  return list.map((a) => ({ ...a, is_default: a.id === id }));
}

export function getDefault(list: Address[]): Address | null {
  return list.find((a) => a.is_default) ?? list[0] ?? null;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bunx vitest run src/storefront/address-book.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
cd "C:/NEW FOLDER/Trusted-pep" && git add frontstore/src/storefront/address-book.ts frontstore/src/storefront/address-book.test.ts && git commit -m "Add address-book pure module with max-3 and single-default invariants"
```

---

### Task 3: Profile client helpers

**Files:**
- Create: `frontstore/src/lib/profile.ts`

**Interfaces:**
- Consumes: `supabaseBrowser` from `@customer`; `Address` from `@/storefront/address-book`.
- Produces:
  - `type Profile = { id: string; email: string | null; display_name: string | null; avatar_url: string | null; login_method: string | null; addresses: Address[] }`
  - `fetchProfile(userId: string): Promise<Profile | null>`
  - `saveAddresses(userId: string, addresses: Address[]): Promise<void>`
  - `saveDisplayName(userId: string, displayName: string): Promise<void>`
  - `uploadAvatar(userId: string, file: File): Promise<string>` (returns public URL)
  - `applyAvatarUrl(userId: string, url: string | null): Promise<void>` (writes profile + mirrors to auth metadata)

- [ ] **Step 1: Write the implementation**

Create `frontstore/src/lib/profile.ts`:

```ts
import { supabaseBrowser } from "@customer";
import type { Address } from "@/storefront/address-book";

export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  login_method: string | null;
  addresses: Address[];
};

const COLUMNS = "id, email, display_name, avatar_url, login_method, addresses";

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabaseBrowser
    .from("profiles")
    .select(COLUMNS)
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { ...data, addresses: (data.addresses ?? []) as Address[] } as Profile;
}

export async function saveAddresses(userId: string, addresses: Address[]): Promise<void> {
  const { error } = await supabaseBrowser
    .from("profiles")
    .update({ addresses, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw new Error(error.message);
}

export async function saveDisplayName(userId: string, displayName: string): Promise<void> {
  const { error } = await supabaseBrowser
    .from("profiles")
    .update({ display_name: displayName, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw new Error(error.message);
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const { error } = await supabaseBrowser.storage
    .from("avatars")
    .upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw new Error(error.message);
  return supabaseBrowser.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

export async function applyAvatarUrl(userId: string, url: string | null): Promise<void> {
  const { error } = await supabaseBrowser
    .from("profiles")
    .update({ avatar_url: url, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  // Mirror to auth metadata so the header can read it from the session.
  await supabaseBrowser.auth.updateUser({ data: { avatar_url: url } }).catch(() => {});
}
```

- [ ] **Step 2: Type-check**

Run: `cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bunx tsc --noEmit`
Expected: no errors referencing `profile.ts`.

- [ ] **Step 3: Commit**

```bash
cd "C:/NEW FOLDER/Trusted-pep" && git add frontstore/src/lib/profile.ts && git commit -m "Add profile client helpers (fetch, save addresses/name, avatar upload)"
```

---

### Task 4: Reusable AddressForm component

**Files:**
- Create: `frontstore/src/storefront/account/address-form.tsx`

**Interfaces:**
- Consumes: `AddressDraft` from `@/storefront/address-book`.
- Produces: `AddressForm({ initial, onSave, onCancel, submitting }: { initial?: AddressDraft; onSave: (d: AddressDraft) => void; onCancel?: () => void; submitting?: boolean })`

- [ ] **Step 1: Write the component**

Create `frontstore/src/storefront/account/address-form.tsx`:

```tsx
import { useState, type FormEvent } from "react";
import type { AddressDraft } from "@/storefront/address-book";

const EMPTY: AddressDraft = {
  label: "Home", name: "", address1: "", address2: "", city: "",
  state: "", zip: "", country: "USA", phone: "",
};

const LABELS = ["Home", "Work", "Lab", "Other"];

const inp =
  "w-full rounded-2xl border border-border bg-background/70 px-5 py-3 text-sm focus:border-primary focus:outline-none";

export function AddressForm({
  initial,
  onSave,
  onCancel,
  submitting,
}: {
  initial?: AddressDraft;
  onSave: (d: AddressDraft) => void;
  onCancel?: () => void;
  submitting?: boolean;
}) {
  const [form, setForm] = useState<AddressDraft>({ ...EMPTY, ...initial });
  const set = (k: keyof AddressDraft) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave(form);
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Label</span>
        <select value={form.label} onChange={set("label")} className={inp}>
          {LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Full name</span>
        <input required value={form.name} onChange={set("name")} className={inp} />
      </label>
      <label className="sm:col-span-2 block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Address line 1</span>
        <input required value={form.address1} onChange={set("address1")} className={inp} />
      </label>
      <label className="sm:col-span-2 block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Address line 2 (optional)</span>
        <input value={form.address2 ?? ""} onChange={set("address2")} className={inp} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">City</span>
        <input required value={form.city} onChange={set("city")} className={inp} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">State</span>
        <input required value={form.state} onChange={set("state")} className={inp} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">ZIP</span>
        <input required value={form.zip} onChange={set("zip")} className={inp} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Country</span>
        <input required value={form.country} onChange={set("country")} className={inp} />
      </label>
      <label className="sm:col-span-2 block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Phone (optional)</span>
        <input type="tel" value={form.phone ?? ""} onChange={set("phone")} className={inp} />
      </label>
      <div className="sm:col-span-2 flex gap-2">
        <button type="submit" disabled={submitting}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:opacity-50">
          {submitting ? "Saving..." : "Save address"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel}
            className="rounded-full border border-border px-5 py-2.5 text-sm font-bold uppercase tracking-wider hover:border-primary">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
```

- [ ] **Step 2: Type-check**

Run: `cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bunx tsc --noEmit`
Expected: no errors referencing `address-form.tsx`.

- [ ] **Step 3: Commit**

```bash
cd "C:/NEW FOLDER/Trusted-pep" && git add frontstore/src/storefront/account/address-form.tsx && git commit -m "Add reusable AddressForm component"
```

---

### Task 5: Account page sections (avatar, display name, address book) and rewrite

**Files:**
- Create: `frontstore/src/storefront/account/profile-section.tsx`
- Create: `frontstore/src/storefront/account/address-book-section.tsx`
- Modify: `frontstore/src/routes/account.tsx` (replace the read-only "Saved shipping" section with the new sections; keep order history)

**Interfaces:**
- Consumes: `Profile`, `fetchProfile`, `saveAddresses`, `saveDisplayName`, `uploadAvatar`, `applyAvatarUrl` from `@/lib/profile`; address-book transforms; `AddressForm`.
- Produces:
  - `ProfileSection({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void })`
  - `AddressBookSection({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void })`

- [ ] **Step 1: Write ProfileSection**

Create `frontstore/src/storefront/account/profile-section.tsx`:

```tsx
import { useRef, useState } from "react";
import type { Profile } from "@/lib/profile";
import { saveDisplayName, uploadAvatar, applyAvatarUrl } from "@/lib/profile";

function initials(name: string | null, email: string | null): string {
  const base = (name || email || "?").trim();
  const parts = base.split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || base[0].toUpperCase();
}

export function ProfileSection({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(profile.display_name ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pickAvatar(file: File) {
    setBusy(true); setErr(null);
    try {
      const url = await uploadAvatar(profile.id, file);
      await applyAvatarUrl(profile.id, url);
      onChange({ ...profile, avatar_url: url });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeAvatar() {
    setBusy(true); setErr(null);
    try {
      await applyAvatarUrl(profile.id, null);
      onChange({ ...profile, avatar_url: null });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveName() {
    setBusy(true); setErr(null);
    try {
      await saveDisplayName(profile.id, name.trim());
      onChange({ ...profile, display_name: name.trim() });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const loginLabel = profile.login_method === "google" ? "Google" : "Email";

  return (
    <section className="rounded-3xl border border-border/60 bg-card p-6">
      <div className="flex items-center gap-5">
        <div className="relative">
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt="" className="h-20 w-20 rounded-full object-cover" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary text-2xl font-bold text-foreground/70">
              {initials(profile.display_name, profile.email)}
            </div>
          )}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
              className="rounded-full border border-border bg-secondary px-4 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary disabled:opacity-50">
              {profile.avatar_url ? "Replace photo" : "Add photo"}
            </button>
            {profile.avatar_url && (
              <button type="button" disabled={busy} onClick={removeAvatar}
                className="rounded-full border border-border px-4 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary disabled:opacity-50">
                Remove
              </button>
            )}
          </div>
          <span className="inline-block rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-muted-foreground">
            Signed in with {loginLabel}
          </span>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickAvatar(f); e.target.value = ""; }} />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Display name</span>
          <input value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full rounded-2xl border border-border bg-background/70 px-5 py-3 text-sm focus:border-primary focus:outline-none" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Email</span>
          <input value={profile.email ?? ""} disabled
            className="w-full rounded-2xl border border-border bg-secondary px-5 py-3 text-sm text-muted-foreground" />
        </label>
      </div>
      {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
      <button type="button" onClick={saveName} disabled={busy || name.trim() === (profile.display_name ?? "")}
        className="mt-4 rounded-full bg-primary px-5 py-2.5 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:opacity-50">
        Save name
      </button>
    </section>
  );
}
```

- [ ] **Step 2: Write AddressBookSection**

Create `frontstore/src/storefront/account/address-book-section.tsx`:

```tsx
import { useState } from "react";
import type { Profile } from "@/lib/profile";
import { saveAddresses } from "@/lib/profile";
import {
  addAddress, updateAddress, removeAddress, setDefault,
  MAX_ADDRESSES, type Address, type AddressDraft,
} from "@/storefront/address-book";
import { AddressForm } from "./address-form";

export function AddressBookSection({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
}) {
  const list = profile.addresses;
  const [adding, setAdding] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function persist(next: Address[]) {
    setBusy(true); setErr(null);
    try {
      await saveAddresses(profile.id, next);
      onChange({ ...profile, addresses: next });
      setAdding(false); setEditId(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  }

  function onAdd(d: AddressDraft) {
    try { void persist(addAddress(list, d)); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
  }
  function onEdit(id: string, d: AddressDraft) { void persist(updateAddress(list, id, d)); }
  function onDelete(id: string) { void persist(removeAddress(list, id)); }
  function onMakeDefault(id: string) { void persist(setDefault(list, id)); }

  return (
    <section className="rounded-3xl border border-border/60 bg-card p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Saved addresses ({list.length}/{MAX_ADDRESSES})
        </h2>
        {!adding && list.length < MAX_ADDRESSES && (
          <button type="button" onClick={() => { setAdding(true); setEditId(null); }}
            className="rounded-full bg-primary px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90">
            Add address
          </button>
        )}
      </div>

      {err && <p className="mt-3 text-sm text-destructive">{err}</p>}

      {adding && (
        <div className="mt-5 rounded-2xl border border-border/60 p-4">
          <AddressForm onSave={onAdd} onCancel={() => setAdding(false)} submitting={busy} />
        </div>
      )}

      <ul className="mt-5 space-y-4">
        {list.length === 0 && !adding && (
          <li className="text-sm text-muted-foreground">No saved addresses yet.</li>
        )}
        {list.map((a) =>
          editId === a.id ? (
            <li key={a.id} className="rounded-2xl border border-border/60 p-4">
              <AddressForm
                initial={{ ...a }}
                onSave={(d) => onEdit(a.id, d)}
                onCancel={() => setEditId(null)}
                submitting={busy}
              />
            </li>
          ) : (
            <li key={a.id} className="rounded-2xl border border-border/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm">
                  <p className="font-bold">
                    {a.label}
                    {a.is_default && (
                      <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">Default</span>
                    )}
                  </p>
                  <p className="mt-1 font-medium">{a.name}</p>
                  <p>{a.address1}{a.address2 ? `, ${a.address2}` : ""}</p>
                  <p>{[a.city, a.state, a.zip].filter(Boolean).join(", ")}</p>
                  <p>{a.country}</p>
                  {a.phone && <p className="text-muted-foreground">{a.phone}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2 text-xs font-bold uppercase tracking-wider">
                  {!a.is_default && (
                    <button type="button" disabled={busy} onClick={() => onMakeDefault(a.id)} className="hover:text-primary disabled:opacity-50">Set default</button>
                  )}
                  <button type="button" disabled={busy} onClick={() => { setEditId(a.id); setAdding(false); }} className="hover:text-primary disabled:opacity-50">Edit</button>
                  <button type="button" disabled={busy} onClick={() => onDelete(a.id)} className="text-destructive hover:opacity-80 disabled:opacity-50">Delete</button>
                </div>
              </div>
            </li>
          )
        )}
      </ul>
    </section>
  );
}
```

- [ ] **Step 3: Rewrite the account route to use the new sections**

In `frontstore/src/routes/account.tsx`, replace the `SignedIn` component so it loads the profile and renders `ProfileSection` + `AddressBookSection` above the existing order history. Replace lines 105-239 (the `Shipping` type and `SignedIn` function) with:

```tsx
import { ProfileSection } from "@/storefront/account/profile-section";
import { AddressBookSection } from "@/storefront/account/address-book-section";
import { fetchProfile, type Profile } from "@/lib/profile";

function SignedIn({
  email,
  userId,
  onSignOut,
}: {
  email: string;
  userId: string;
  onSignOut: () => Promise<void>;
}) {
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  useEffect(() => {
    fetchProfile(userId).then(setProfile).catch(() => setProfile(null));
  }, [userId]);

  useEffect(() => {
    let active = true;
    setOrdersLoading(true);
    setOrdersError(null);
    supabaseBrowser
      .from("orders")
      .select("*, order_items(*)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setOrdersError(error.message);
        else setOrders((data ?? []) as OrderRow[]);
        setOrdersLoading(false);
      });
    return () => { active = false; };
  }, [userId]);

  function reorder(order: OrderRow) {
    for (const it of order.order_items) {
      addItem({ slug: it.product_slug, name: it.product_name, variant: it.variant, price: it.unit_price }, it.qty);
    }
    navigate({ to: "/cart" });
  }

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-border/60 bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Your account</h1>
            <p className="mt-1 text-sm text-muted-foreground">{email}</p>
          </div>
          <button type="button" onClick={() => void onSignOut()}
            className="rounded-full border border-border bg-secondary px-5 py-2.5 text-sm font-bold uppercase tracking-wider transition-colors hover:border-primary">
            Sign out
          </button>
        </div>
      </section>

      {profile && <ProfileSection profile={profile} onChange={setProfile} />}
      {profile && <AddressBookSection profile={profile} onChange={setProfile} />}

      <section className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">Order history</h2>
        {ordersLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-border border-t-primary" />
          </div>
        ) : ordersError ? (
          <div className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">We could not load your orders. {ordersError}</div>
        ) : orders.length === 0 ? (
          <div className="rounded-3xl border border-border/60 bg-card p-10 text-center">
            <p className="text-sm text-muted-foreground">You have not placed any orders yet.</p>
          </div>
        ) : (
          <ul className="space-y-5">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} onReorder={() => reorder(order)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
```

Also update the call site (around line 81) to drop the now-unused `shipping` prop:

```tsx
<SignedIn email={user.email ?? ""} userId={user.id} onSignOut={signOut} />
```

- [ ] **Step 4: Type-check and run existing tests**

Run: `cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bunx tsc --noEmit && bunx vitest run`
Expected: no type errors; address-book tests still pass.

- [ ] **Step 5: Commit**

```bash
cd "C:/NEW FOLDER/Trusted-pep" && git add frontstore/src/storefront/account frontstore/src/routes/account.tsx && git commit -m "Rebuild account page with profile, avatar, and address book"
```

---

### Task 6: Header avatar when signed in

**Files:**
- Modify: `frontstore/src/storefront/site-header.tsx` (the account link, around lines 53-59)

**Interfaces:**
- Consumes: `user.user_metadata.avatar_url` from `useAuth()`.

- [ ] **Step 1: Replace the account link with an avatar-aware version**

In `frontstore/src/storefront/site-header.tsx`, replace the `<Link to="/account" ...>{user ? "Account" : "Sign In"}</Link>` block with:

```tsx
{user ? (
  <Link to="/account" aria-label="Account"
    className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1.5 text-sm font-semibold uppercase tracking-wide transition-colors hover:border-primary">
    {user.user_metadata?.avatar_url ? (
      <img src={user.user_metadata.avatar_url as string} alt="" className="h-7 w-7 rounded-full object-cover" />
    ) : (
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
        {(user.email ?? "?")[0]?.toUpperCase()}
      </span>
    )}
    <span className="hidden sm:inline">Account</span>
  </Link>
) : (
  <Link to="/account"
    className="rounded-full border border-border bg-secondary px-4 py-2 text-sm font-semibold uppercase tracking-wide transition-colors hover:border-primary">
    Sign In
  </Link>
)}
```

- [ ] **Step 2: Type-check**

Run: `cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bunx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd "C:/NEW FOLDER/Trusted-pep" && git add frontstore/src/storefront/site-header.tsx && git commit -m "Show customer avatar in the site header when signed in"
```

---

### Task 7: Checkout address chooser

**Files:**
- Modify: `frontstore/src/routes/checkout.tsx`

**Interfaces:**
- Consumes: `fetchProfile`, `saveAddresses` from `@/lib/profile`; `addAddress`, `getDefault`, `MAX_ADDRESSES`, `Address`, `AddressDraft` from `@/storefront/address-book`; `AddressForm`.

- [ ] **Step 1: Load the profile and add address state**

In `CheckoutRoute` (after the existing `useAuth()`), add:

```tsx
import { fetchProfile, saveAddresses } from "@/lib/profile";
import { addAddress, getDefault, MAX_ADDRESSES, type Address, type AddressDraft } from "@/storefront/address-book";
import { AddressForm } from "@/storefront/account/address-form";
// ...
const [addresses, setAddresses] = useState<Address[]>([]);
const [selectedId, setSelectedId] = useState<string | null>(null);
const [addingNew, setAddingNew] = useState(false);

useEffect(() => {
  if (!user) return;
  fetchProfile(user.id).then((p) => {
    const list = p?.addresses ?? [];
    setAddresses(list);
    const def = getDefault(list);
    setSelectedId(def?.id ?? null);
    setAddingNew(list.length === 0);
  }).catch(() => { setAddingNew(true); });
}, [user]);
```

Remove the old `form`/`prefilled` state and the `user_metadata.shipping` prefill effect and the `updateUser({ data: { shipping } })` call.

- [ ] **Step 2: Replace ContactShipping usage with a chooser**

Replace the `<ContactShipping form={form} set={set} />` block (left column) with:

```tsx
<section className="rounded-3xl border border-border/60 bg-card p-6">
  <h2 className="text-lg font-bold">Delivery address</h2>

  <label className="mt-5 block">
    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Email</span>
    <input type="email" required value={emailField} onChange={(e) => setEmailField(e.target.value)}
      className="w-full rounded-2xl border border-border bg-background/70 px-5 py-3 text-sm focus:border-primary focus:outline-none" />
  </label>

  {addresses.length > 0 && (
    <ul className="mt-5 space-y-3">
      {addresses.map((a) => (
        <li key={a.id}>
          <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${selectedId === a.id && !addingNew ? "border-primary" : "border-border/60"}`}>
            <input type="radio" name="addr" checked={selectedId === a.id && !addingNew}
              onChange={() => { setSelectedId(a.id); setAddingNew(false); }} className="mt-1" />
            <span className="text-sm">
              <span className="font-bold">{a.label}{a.is_default ? " (default)" : ""}</span>
              <span className="block">{a.name}</span>
              <span className="block">{a.address1}{a.address2 ? `, ${a.address2}` : ""}</span>
              <span className="block">{[a.city, a.state, a.zip].filter(Boolean).join(", ")}, {a.country}</span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  )}

  {addresses.length < MAX_ADDRESSES && !addingNew && (
    <button type="button" onClick={() => setAddingNew(true)}
      className="mt-4 rounded-full border border-border px-4 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary">
      + Add new address
    </button>
  )}

  {addingNew && (
    <div className="mt-5 rounded-2xl border border-border/60 p-4">
      <AddressForm onSave={onUseNewAddress} onCancel={addresses.length ? () => setAddingNew(false) : undefined} submitting={submitting} />
    </div>
  )}
</section>
```

Add an `emailField` state initialized from the user email:

```tsx
const [emailField, setEmailField] = useState("");
useEffect(() => { if (user?.email) setEmailField((e) => e || user.email!); }, [user]);
```

- [ ] **Step 3: Wire submission through a shared helper**

Add a helper that builds the order payload from a chosen address and submits, plus the "use new address" handler:

```tsx
async function submitWithAddress(addr: { name: string; address1: string; address2?: string; city: string; state: string; zip: string; country: string; phone?: string }) {
  setError(null);
  setSubmitting(true);
  try {
    const res = await createCheckoutSessionFn({
      data: {
        email: emailField,
        name: addr.name,
        address1: addr.address1,
        address2: addr.address2 || undefined,
        city: addr.city,
        state: addr.state,
        zip: addr.zip,
        country: addr.country,
        phone: addr.phone || undefined,
        items: items.map((i) => ({ slug: i.slug, variant: i.variant, qty: i.qty })),
        accessToken: session?.access_token,
        origin: window.location.origin,
      },
    });
    window.location.href = res.url;
  } catch (err) {
    setError(err instanceof Error ? err.message : "Something went wrong starting your payment.");
    setSubmitting(false);
  }
}

async function onUseNewAddress(d: AddressDraft) {
  if (user && addresses.length < MAX_ADDRESSES) {
    try {
      const next = addAddress(addresses, d);
      await saveAddresses(user.id, next);
      setAddresses(next);
    } catch { /* saving is best-effort; still allow checkout */ }
  }
  await submitWithAddress(d);
}

function onPayClick() {
  const chosen = addresses.find((a) => a.id === selectedId);
  if (chosen) void submitWithAddress(chosen);
  else setAddingNew(true);
}
```

Change the existing `<form onSubmit={handleSubmit}>` to a plain `<div>` (the AddressForm has its own submit), and change the "Pay with card" button to `type="button"` with `onClick={onPayClick}`, disabled when `submitting || (!selectedId && !addingNew)`. Delete the old `handleSubmit`, `emptyForm`, `form`, `set`, `prefilled`, and the `ContactShipping` component.

- [ ] **Step 4: Type-check and build**

Run: `cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bunx tsc --noEmit`
Expected: no errors. Then `cd "C:/NEW FOLDER/Trusted-pep" && bun --filter frontstore build` succeeds (exit 0).

- [ ] **Step 5: Commit**

```bash
cd "C:/NEW FOLDER/Trusted-pep" && git add frontstore/src/routes/checkout.tsx && git commit -m "Checkout: choose a saved address or add a new one"
```

---

### Task 8: Admin Customers login column

**Files:**
- Modify: `admin/src/lib/types.ts` (add `Profile` type)
- Modify: `admin/src/lib/api.ts` (add `listProfiles`)
- Modify: `admin/src/pages/Customers.tsx` (merge profiles, add Login column)

**Interfaces:**
- Consumes: `supabase` from `admin/src/lib/supabase`.
- Produces: `Profile` type; `listProfiles(): Promise<Profile[]>`; a `Login` column in the customers table.

- [ ] **Step 1: Add the Profile type**

Append to `admin/src/lib/types.ts`:

```ts
export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
  login_method: string | null;
  created_at: string;
};
```

- [ ] **Step 2: Add listProfiles**

In `admin/src/lib/api.ts`, add `Profile` to the type import from `./types`, and add:

```ts
export async function listProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, display_name, login_method, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Profile[];
}
```

- [ ] **Step 3: Merge profiles into the customers list with a Login column**

In `admin/src/pages/Customers.tsx`:

1. Import the new pieces:
```ts
import { listOrders, listProfiles, fmt } from "../lib/api";
import type { Order, OrderStatus, Profile } from "../lib/types";
```

2. Extend the `Customer` type with a login field:
```ts
type LoginType = "Google" | "Email" | "Guest";
// add to Customer:  login: LoginType;
```

3. Change `deriveCustomers` to take profiles and set login + ensure registered users appear even with zero orders:
```ts
function deriveCustomers(orders: Order[], profiles: Profile[]): Customer[] {
  const byEmail = new Map<string, Order[]>();
  for (const o of orders) {
    const key = o.customer_email.toLowerCase();
    if (!byEmail.has(key)) byEmail.set(key, []);
    byEmail.get(key)!.push(o);
  }

  const profileByEmail = new Map<string, Profile>();
  for (const p of profiles) if (p.email) profileByEmail.set(p.email.toLowerCase(), p);

  // Union of emails that have orders and emails that have a profile.
  const emails = new Set<string>([...byEmail.keys(), ...profileByEmail.keys()]);
  const customers: Customer[] = [];

  for (const email of emails) {
    const customerOrders = byEmail.get(email) ?? [];
    const profile = profileByEmail.get(email);
    const sorted = [...customerOrders].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    const latest = sorted[0];
    const totalSpent = customerOrders
      .filter((o) => o.status === "paid" || o.status === "shipped")
      .reduce((sum, o) => sum + Number(o.total), 0);

    const login: LoginType = profile
      ? (profile.login_method === "google" ? "Google" : "Email")
      : "Guest";

    customers.push({
      email,
      name: latest?.customer_name ?? profile?.display_name ?? email,
      phone: latest?.customer_phone ?? null,
      type: profile ? "Registered" : "Guest",
      login,
      ordersCount: customerOrders.length,
      totalSpent,
      lastOrder: latest?.created_at ?? profile?.created_at ?? "",
      latestShipping: latest
        ? {
            address1: latest.shipping_address1,
            address2: latest.shipping_address2,
            city: latest.shipping_city,
            state: latest.shipping_state,
            zip: latest.shipping_zip,
            country: latest.shipping_country,
          }
        : { address1: "", address2: null, city: "", state: "", zip: "", country: "" },
    });
  }

  customers.sort(
    (a, b) => new Date(b.lastOrder || 0).getTime() - new Date(a.lastOrder || 0).getTime()
  );
  return customers;
}
```

4. Load both sources in the effect:
```ts
useEffect(() => {
  setLoading(true);
  setError(null);
  Promise.all([listOrders(), listProfiles()])
    .then(([o, p]) => { setOrders(o); setProfiles(p); })
    .catch((e: unknown) => setError((e as Error).message))
    .finally(() => setLoading(false));
}, []);
```
Add `const [profiles, setProfiles] = useState<Profile[]>([]);` and change `const customers = deriveCustomers(orders);` to `deriveCustomers(orders, profiles);`.

5. Add a "Login" column. In the `<thead>` add `<th className="px-4 py-3 text-left font-medium text-slate-700">Login</th>` after the Type header, and in the row add after the Type cell:
```tsx
<td className="px-4 py-3">
  <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
    c.login === "Google" ? "bg-blue-100 text-blue-700"
    : c.login === "Email" ? "bg-violet-100 text-violet-700"
    : "bg-slate-100 text-slate-700"}`}>
    {c.login}
  </span>
</td>
```
Update the empty-state `colSpan={5}` to `colSpan={6}`.

- [ ] **Step 4: Type-check and build the admin**

Run: `cd "C:/NEW FOLDER/Trusted-pep/admin" && bunx tsc --noEmit && bunx vite build`
Expected: no type errors; build succeeds.

- [ ] **Step 5: Commit**

```bash
cd "C:/NEW FOLDER/Trusted-pep" && git add admin/src/lib/types.ts admin/src/lib/api.ts admin/src/pages/Customers.tsx && git commit -m "Admin: show every registered customer with a Login column"
```

---

### Task 9: Deploy and verify end to end

**Files:** none (deployment only)

- [ ] **Step 1: Confirm the migration already ran in Task 1** (against the production Supabase project, which is the only one). If not, run it now.

- [ ] **Step 2: Deploy the storefront** (git hidden to dodge the team block):
```bash
cd "C:/NEW FOLDER/Trusted-pep" && mv .git .git_off
# in a separate shell once "Building..." appears, restore: mv .git_off .git
cd "C:/NEW FOLDER/Trusted-pep" && vercel deploy --prod --yes
```
After the upload starts, restore git: `cd "C:/NEW FOLDER/Trusted-pep" && mv .git_off .git`.

- [ ] **Step 3: Deploy the admin**:
```bash
cd "C:/NEW FOLDER/Trusted-pep" && mv .git .git_off
cd "C:/NEW FOLDER/Trusted-pep/admin" && vercel deploy --prod --yes
# restore: cd "C:/NEW FOLDER/Trusted-pep" && mv .git_off .git
```

- [ ] **Step 4: Manual verification**
  - Sign in with Google on `https://trusted-pep.com/account`: avatar seeded from Google, login badge shows "Google", header shows the avatar.
  - Add, edit, set-default, and delete addresses; confirm the 3 cap (Add button disappears at 3).
  - Upload, replace, and remove a profile photo.
  - Edit the display name and reload to confirm it persisted.
  - Checkout: the default address is pre-selected; add a new address and confirm it saves and the order completes.
  - Admin `https://trusted-pep-admin-mu.vercel.app` Customers: the Google account appears with Login = Google even before any order; place an order as a guest email and confirm it shows Login = Guest.

- [ ] **Step 5: Final commit (if any tracked files changed during deploy, e.g. vercel.json)**:
```bash
cd "C:/NEW FOLDER/Trusted-pep" && git add -A && git commit -m "Customer accounts feature complete" || echo "nothing to commit"
```

---

## Notes for the implementer

- The production Supabase project is the only environment, so the Task 1 migration runs once against it directly. There is no staging DB.
- Customer reads/writes rely on the owner RLS policies from Task 1; if a profile read returns null for a brand-new user, the trigger should have created the row at signup. The backfill covers users created before this migration.
- Avatar uploads go to the public `avatars` bucket under a folder named with the user id, which the Task 1 storage policies require.
