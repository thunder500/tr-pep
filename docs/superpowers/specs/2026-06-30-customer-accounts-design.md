# Customer Accounts: profiles, address book, avatars, login tracking

Date: 2026-06-30
Status: Approved (design), pending spec review
Scope: `frontstore` (storefront) + `admin` + Supabase (DB, RLS, Storage)

## Goal

Give signed-in customers a real account: up to 3 saved delivery addresses with
full add/edit/delete/set-default, an editable display name, and a profile
picture. At checkout they pick a saved address or add a new one. The admin gets
a real customer record for every signup (Google or email), including the
**login method**, even before the customer places an order.

## Why (problem being solved)

Today there is **no customers/users table**. The admin "Customers" page is
derived entirely from the `orders` table (`deriveCustomers(orders)` groups by
`customer_email`). Consequences:

- A customer appears in the admin only **after** they place an order.
- Anyone who signs in (Google or email) but has not ordered is invisible.
- Nothing records **how** a customer signed in.

A single shipping address is currently stored in Supabase auth
`user_metadata.shipping`, auto-saved at checkout and shown read-only on the
account page. There is no CRUD, no multiple addresses, and no avatar.

## Non-goals

- Changing login email or password from the account page (not requested).
- A separate normalized `addresses` table (overkill for a 3-item personal list).
- Address autocomplete / map pin (that belongs to the separate cashout project).
- Multiple default addresses, address sharing, or admin-edited customer profiles.

## Approach (chosen: A)

A `public.profiles` table, auto-populated by a database trigger on every signup,
holding identity + login method + avatar + the address list as JSON. The admin
reads profiles directly via an email-keyed RLS policy (same pattern already used
for `admin write products`).

---

## 1. Data model

### `public.profiles`

| column | type | notes |
|---|---|---|
| `id` | uuid PK | references `auth.users(id) on delete cascade` |
| `email` | text | copied from auth at signup |
| `display_name` | text | editable by owner; seeded from Google name if present |
| `avatar_url` | text | public URL; seeded from Google avatar if present |
| `login_method` | text | `google` / `email` (from auth provider) |
| `addresses` | jsonb | default `'[]'`; max 3 (DB check) |
| `created_at` | timestamptz | default now() |
| `updated_at` | timestamptz | default now() |

DB safety check: `check (jsonb_array_length(addresses) <= 3)`.

### Auto-create trigger (handles Google AND email)

`handle_new_user()` runs `after insert on auth.users` (security definer), and
inserts a profile row, reading:
- `login_method` from `raw_app_meta_data->>'provider'` (falls back to `email`),
- `display_name` from `raw_user_meta_data->>'full_name'`/`->>'name'`,
- `avatar_url` from `raw_user_meta_data->>'avatar_url'` (Google provides this).

`on conflict (id) do nothing` so it is safe and idempotent.

### Backfill (existing users, e.g. the current Google login)

One `insert ... select from auth.users on conflict do nothing` run inside the
migration so everyone who already signed in gets a profile with their login
method.

### RLS

- Owner read: `for select using (id = (select auth.uid()))`
- Owner update: `for update using (id = (select auth.uid())) with check (id = (select auth.uid()))`
- Admin read-all: `for select to authenticated using ((auth.jwt() ->> 'email') = '<ADMIN_EMAIL>')`
- No owner INSERT/DELETE policy (rows are created by the trigger, removed via auth user cascade).

### Migration script

`frontstore/scripts/apply-profiles.ts`, following the existing
`apply-accounts.ts` / `apply-admin-policies.ts` pattern: bun `SQL` over
`SUPABASE_DB_URL`, idempotent, takes the admin email as an arg for the admin
read policy. It also creates the avatars Storage bucket + policies (section 4).

---

## 2. Addresses

Stored as a JSON array on `profiles.addresses`. Each entry:

```
{
  id: string,            // generated client-side (crypto.randomUUID)
  label: string,         // "Home" | "Work" | "Lab" | custom free text
  name: string,
  address1: string,
  address2?: string,
  city: string,
  state: string,
  zip: string,
  country: string,
  phone?: string,
  is_default: boolean
}
```

Invariants (enforced in app logic, capped by the DB length check):
- At most **3** addresses.
- When at least one address exists, exactly **one** has `is_default: true`.
- Adding the first address makes it default automatically.
- Setting a new default clears the previous default.
- Deleting the default promotes the first remaining address to default.

A small pure module `frontstore/src/storefront/address-book.ts` implements these
transforms (add/update/remove/setDefault) so they are unit-testable without the
DB.

---

## 3. Reads/writes (where the logic runs)

Profile reads and address writes happen **client-side** with `supabaseBrowser`
under owner RLS (consistent with the account page already reading `orders`
client-side). No new server functions are required for the customer side.

- Read profile: `supabaseBrowser.from('profiles').select(...).eq('id', userId).single()`
- Update display name / addresses: `supabaseBrowser.from('profiles').update({...}).eq('id', userId)`
- Avatar: upload to Storage, then update `profiles.avatar_url` and mirror to
  `auth.updateUser({ data: { avatar_url } })` so the header can read it from the
  session without a profile fetch.

---

## 4. Profile picture (Storage)

- Bucket `avatars`, **public read**. Created in the migration via
  `insert into storage.buckets (id, name, public) values ('avatars','avatars',true) on conflict do nothing`.
- Owner-write policies on `storage.objects` scoped by folder = user id:
  `bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text`
  for insert/update/delete.
- Upload path: `${userId}/avatar-${timestamp}.<ext>`. Store the public URL.
- "Remove" sets `avatar_url` to null and clears `user_metadata.avatar_url`
  (the header then falls back to an initials avatar).

---

## 5. Account page (`frontstore/src/routes/account.tsx`)

Split the current single file into focused pieces under
`frontstore/src/storefront/account/`:

- `ProfileSection` — round avatar with upload/replace/remove (`AvatarUploader`),
  editable `display_name` (inline edit + save), read-only email, and a small
  badge showing the login method (Google / Email).
- `AddressBook` — list of saved addresses as cards, each with Edit / Delete /
  "Set default" (default card flagged). An "Add address" button, disabled at 3,
  opens `AddressForm` (a reusable form, also used by checkout).
- Existing order history stays as-is.

---

## 6. Checkout (`frontstore/src/routes/checkout.tsx`)

Replace the always-shown contact/shipping form with:

- Email field (from account, editable).
- An **address chooser**: saved addresses as selectable radio cards, default
  pre-selected. A "+ Add new address" option reveals the shared `AddressForm`.
- On submit:
  - If a new address was entered and the customer has fewer than 3 saved, it is
    saved to the profile (and becomes default if it is their first).
  - The selected/new address is passed to `createCheckoutSessionFn` exactly as
    today (the order still snapshots the address, so server inputs are
    unchanged).
- Removes the old `user_metadata.shipping` write path; the address now comes
  from the profile address book.

---

## 7. Admin (`admin/src/pages/Customers.tsx`)

- New `admin/src/lib/api.ts: listProfiles()` reading the `profiles` table
  (allowed by the admin read-all RLS policy).
- Build the customer list from **profiles** (every registered customer, with
  `login_method`), then merge order-derived stats (orders count, total spent,
  last order) joined by `user_id`/email. Guests (orders with no `user_id` whose
  email is not in profiles) remain listed as before.
- Add a **"Login" column**: `Google` / `Email` / `Guest`.
- Customer detail drawer also shows the login method and the saved addresses
  from the profile (in addition to the latest order shipping snapshot).

---

## 8. Rollout

1. Run `apply-profiles.ts` (table, check, trigger, backfill, RLS, avatars bucket
   + policies, admin read policy) against the Supabase DB.
2. Deploy `frontstore` and `admin` using the documented CLI method (hide `.git`
   during deploy to avoid the team block; set env via bash, not PowerShell, to
   avoid the BOM issue).
3. No new production env var is required: customer reads/writes use the anon key
   under RLS; the admin uses its existing email-keyed RLS.

## 9. Testing

- Unit: `address-book.ts` transforms (max 3, single default, delete-promotes,
  first-becomes-default).
- Manual:
  - New Google signup creates a profile with `login_method = google` and the
    Google name/avatar seeded.
  - New email signup creates a profile with `login_method = email`.
  - Backfill produced a profile for the pre-existing Google user.
  - Account: add/edit/delete/set-default within the 3 cap; avatar
    upload/replace/remove; display name edit; header shows the avatar.
  - Checkout: pick a saved address; add a new one (saved when under 3); order
    completes and snapshots the chosen address.
  - Admin: registered customers appear before ordering; "Login" column shows
    Google/Email/Guest; detail shows saved addresses.

## 10. Open questions

None outstanding. Label presets are Home/Work/Lab plus free text. Avatar is
optional (initials fallback). Default country stays "USA".
