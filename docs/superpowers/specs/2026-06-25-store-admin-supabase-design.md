# Design: Peptide Store + Admin on Supabase

Date: 2026-06-25
Project: `C:\NEW FOLDER\Trusted-pep` (Lovable-generated)
Status: Approved (pending spec review)

## 1. Goal & context

The project is a Lovable-generated peptide storefront built on **TanStack Start**
(React 19, Vite, Nitro server), **shadcn/ui**, **Tailwind v4**. Today ~55 products
are hardcoded in `src/lib/products.ts`. We are adding:

1. A **data layer** so products live in a database, not in code.
2. A **single-owner admin** to manage products (and categories), with a dashboard,
   bulk actions, and search/filter.
3. **Payment / cart / checkout** — explicitly **deferred** to a later phase.

Product management (full info: name, variants, pricing, tagline, description
paragraphs, specs, badges, stock/sale flags, image) is the centerpiece.

## 2. Decisions (locked)

- **Backend:** Supabase (managed Postgres + Auth + Storage).
- **Admin access:** single owner — one allow-listed Supabase Auth email.
- **Admin scope (phase B):** product CRUD + image upload, dashboard with stats,
  category management, bulk actions, search/filter.
- **Payment:** later (phase C). Not in this spec beyond leaving room for it.

## 3. Architecture

One app, two surfaces:

- **Store (public):** existing `/` and `/product/$slug` routes read products from
  Supabase (replacing the hardcoded array). Public read only.
- **Admin (`/admin/*`):** new routes in the same app. All writes go through
  **TanStack Start server functions** that (a) verify the caller's admin session
  and (b) use the Supabase **service-role key** (server-side only) to write.
- `src/lib/products.ts` is demoted to a **seed source** consumed once by a seed
  script, then the database is the source of truth. The exported `Product` /
  `Variant` / `ProductCategory` types are kept (and re-pointed at the DB shape).

Boundaries / units:
- `src/lib/supabase/server.ts` — server-side Supabase client (service role).
- `src/lib/supabase/client.ts` — browser client (anon key, read + auth only).
- `src/lib/products-repo.ts` — typed data access (list/get/create/update/delete,
  category ops). The only module that talks to product tables.
- `src/server/admin/*.ts` — server functions (auth-guarded) the admin UI calls.
- `src/routes/admin/*` — admin pages (thin; call server functions).

## 4. Data model (Supabase Postgres)

**`categories`**
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| name | text unique | e.g. "Incretin Mimetics" |
| slug | text unique | url-safe |
| sort_order | int | display order |

**`products`**
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| slug | text unique | url key |
| name | text | |
| category_id | uuid fk → categories | |
| tagline | text | |
| badge | text null | "Best Seller", "New", … |
| image_url | text null | Supabase Storage public URL |
| out_of_stock | bool default false | |
| sale | bool default false | |
| variants | jsonb | `[{label, price}]` |
| description | jsonb | `[paragraph, …]` |
| specs | jsonb | `[{label, value}]` |
| sort_order | int default 0 | |
| created_at | timestamptz default now() | |

Rationale: variants/description/specs are variable-length and only ever read/written
as a whole product, so JSONB keeps one row per product and a simple admin form. No
per-variant inventory is needed yet (YAGNI); revisit if/when payment needs stock.

**Storage:** public bucket `product-images`. Uploads return a public URL stored in
`products.image_url`.

## 5. Security (RLS)

- `products`, `categories`: **public SELECT** (storefront is public). No public
  INSERT/UPDATE/DELETE.
- All writes happen **only** through server functions using the service-role key,
  which bypass RLS but are themselves guarded by an admin-session check
  (`session.user.email === ADMIN_EMAIL`, from a server env var).
- Service-role key and `ADMIN_EMAIL` live in server env only, never shipped to the
  browser. Browser uses the anon key (read + auth).

## 6. Admin (`/admin`)

- **`/admin/login`** — Supabase email/password. Non-allow-listed emails are rejected.
- **`/admin`** (dashboard) — cards: total products, out-of-stock count, on-sale
  count, count per category; quick links to add product / manage categories.
- **`/admin/products`** — table with **search** (name) and **filters**
  (category, stock, sale); row actions edit/delete; **bulk select** →
  delete / toggle out-of-stock / toggle sale.
- **`/admin/products/new`** & **`/admin/products/$id`** — full form: name, slug
  (auto from name, editable), category (select), tagline, badge, image upload
  (to Storage), out_of_stock + sale toggles, and **repeatable** editors for
  variants `{label, price}`, description paragraphs, and specs `{label, value}`.
- **`/admin/categories`** — list + add / rename / reorder / delete (delete blocked
  if products reference it, or reassigns — see Edge cases).

Built with the existing shadcn/ui components (table, dialog, form, input, select,
switch, button, sonner toasts).

## 7. Store integration

- A loader/server function `listProducts()` and `getProductBySlug()` read from
  `products-repo`, returning the same `Product` shape the UI already expects (with
  `category` resolved to the category name). The home and product pages change only
  their data source, not their markup.
- Categories list for the storefront filter comes from the `categories` table.

## 8. Migration / seed

A script (`scripts/seed-supabase.ts`, run once) that:
1. Inserts the 4 categories.
2. Uploads the 7 bundled images (`src/assets/product-*.png`) to the
   `product-images` bucket; captures their public URLs.
3. Inserts all ~55 products from the current `seeds` array, mapping each image
   reference to its uploaded URL and resolving `category` → `category_id`,
   applying the existing defaults (tagline/description/specs) so nothing is lost.

## 9. Error handling

- Server functions return typed `{ ok, error }`; admin surfaces errors via toasts.
- Form validation with zod (already a dependency) before write.
- Image upload: validate type/size; on failure keep the previous `image_url`.
- Category delete with referencing products: block with a clear message (MVP);
  reassignment can come later.

## 10. Phasing

- **Phase A:** Supabase project + schema (SQL migration) + RLS + seed + store reads
  from DB. Store looks identical, now DB-driven.
- **Phase B:** Admin — auth gate, product CRUD + image upload, categories,
  dashboard, bulk actions, search/filter.
- **Phase C (later, separate spec):** cart + checkout + payment (high-risk
  processor / crypto, per the broader project constraint).

## 11. Prerequisites from the user

A free **Supabase project**: Project URL, anon (publishable) key, and service-role
key, plus the chosen **admin email**. These go into server env
(`.env` / Nitro runtime config); the anon key + URL are the only browser-exposed
values.

## 12. Out of scope (this spec)

Cart, checkout, payment, orders, customers, multi-user roles, per-variant inventory,
discounts/coupons. Categories stay simple (no nesting).
