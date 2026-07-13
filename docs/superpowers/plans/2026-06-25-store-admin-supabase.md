# Peptide Store + Admin (Supabase) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the ~55 hardcoded products into Supabase and add a single-owner admin (dashboard, product CRUD with image upload, category management, bulk actions, search/filter) to the Lovable TanStack Start peptide store, without changing the public store's look.

**Architecture:** One TanStack Start app, two surfaces. Public store reads products from Supabase through auth-free server functions (anon key, RLS public-read). The `/admin/*` routes write through server functions guarded by a Supabase admin session and using the service-role key. `src/lib/products.ts` is demoted to a one-time seed source; the DB becomes the source of truth. Variable-length fields (variants, description, specs) are stored as JSONB.

**Tech Stack:** TanStack Start (React 19, Vite, Nitro), TanStack Router/Query, shadcn/ui, Tailwind v4, `@supabase/supabase-js`, zod (present), vitest (added for unit tests), bun (project lockfile is `bun.lock`).

## Global Constraints

- Package manager: **bun** (`bun install`, `bun run dev`); npm equivalents are acceptable if bun is unavailable.
- Brand name is **Trusted-pep**; never add AI/assistant attribution to commits or code.
- **No em-dashes** in any user-facing copy.
- Public storefront markup must stay visually identical; only its data source changes.
- Secrets: `SUPABASE_SERVICE_ROLE_KEY` and `ADMIN_EMAIL` are **server-only** (never imported into client bundles). Browser may use only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- `Product` shape returned to the store must match the current type in `src/lib/products.ts` (so existing components are untouched): `{ slug, name, image, category, badge?, outOfStock?, sale?, variants: {label,price}[], tagline, description: string[], specs: {label,value}[] }`.
- Keep files focused: data access only in `products-repo.ts`; server functions thin; admin pages call server functions, never Supabase directly.

---

## File Structure

**Create:**
- `.env.example`, `.env` (local, gitignored) — Supabase + admin env.
- `supabase/schema.sql` — tables, indexes, RLS policies, storage bucket.
- `src/lib/supabase/server.ts` — service-role client (server only).
- `src/lib/supabase/client.ts` — browser client (anon, read + auth only).
- `src/lib/product-mapper.ts` — pure mappers: DB row ⇄ `Product`; `slugify`; seed → insert rows.
- `src/lib/products-repo.ts` — typed data access (list/get/create/update/delete + categories).
- `src/server/store.ts` — public server functions (`listProductsFn`, `getProductBySlugFn`, `listCategoriesFn`).
- `src/server/admin.ts` — admin server functions (guarded CRUD, category ops, image upload, stats).
- `src/server/admin-auth.ts` — `requireAdmin()` guard helper.
- `src/routes/admin/route.tsx` — admin layout + auth gate (`beforeLoad`).
- `src/routes/admin/index.tsx` — dashboard.
- `src/routes/admin/login.tsx` — login.
- `src/routes/admin/products.index.tsx` — product list (search/filter/bulk).
- `src/routes/admin/products.new.tsx`, `src/routes/admin/products.$id.tsx` — product form (shared `ProductForm`).
- `src/admin/components/product-form.tsx`, `src/admin/components/repeatable-field.tsx` — admin form units.
- `src/routes/admin/categories.tsx` — category management.
- `scripts/seed-supabase.ts` — one-time migration.
- `src/lib/*.test.ts` — vitest unit tests (mapper, repo with mocked client).
- `vitest.config.ts`.

**Modify:**
- `package.json` — add deps + `test` script.
- `src/routes/index.tsx` — read products/categories from a route loader instead of importing the array.
- `src/routes/product.$slug.tsx` — loader calls `getProductBySlugFn`.
- `src/lib/products.ts` — keep types + `seeds` export for the seed script; mark `products` array as seed-only.

---

## Task 1: Project dependencies + vitest

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`, `src/lib/sanity.test.ts`

**Interfaces:**
- Produces: `bun run test` runs vitest; `@supabase/supabase-js` available.

- [ ] **Step 1: Add dependencies**

```bash
bun add @supabase/supabase-js@^2.45.0
bun add -d vitest@^2.1.0
```

- [ ] **Step 2: Add test script to package.json**

In `package.json` `"scripts"`, add:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 3: Create vitest config**

`vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
```

- [ ] **Step 4: Write a sanity test**

`src/lib/sanity.test.ts`:

```ts
import { describe, it, expect } from "vitest";
describe("sanity", () => {
  it("runs", () => { expect(1 + 1).toBe(2); });
});
```

- [ ] **Step 5: Run it**

Run: `bun run test`
Expected: 1 passed.

- [ ] **Step 6: Commit**

```bash
git init -q && git add -A && git commit -q -m "chore: add supabase client + vitest"
```
(If a repo already exists, skip `git init`.)

---

## Task 2: Supabase schema, RLS, and storage

**Files:**
- Create: `supabase/schema.sql`, `.env.example`

**Interfaces:**
- Produces: `categories(id,name,slug,sort_order)`, `products(... jsonb variants/description/specs ...)`, public bucket `product-images`, RLS public-read.

- [ ] **Step 1: Write the schema SQL**

`supabase/schema.sql`:

```sql
create extension if not exists "pgcrypto";

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order int not null default 0
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category_id uuid not null references categories(id),
  tagline text not null default '',
  badge text,
  image_url text,
  out_of_stock boolean not null default false,
  sale boolean not null default false,
  variants jsonb not null default '[]'::jsonb,
  description jsonb not null default '[]'::jsonb,
  specs jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists products_category_idx on products(category_id);
create index if not exists products_slug_idx on products(slug);

alter table categories enable row level security;
alter table products enable row level security;

-- Public read only. Writes happen via service-role server functions (bypass RLS).
drop policy if exists "public read categories" on categories;
create policy "public read categories" on categories for select using (true);
drop policy if exists "public read products" on products;
create policy "public read products" on products for select using (true);

-- Storage bucket for product images (public read).
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "public read product images" on storage.objects;
create policy "public read product images" on storage.objects
  for select using (bucket_id = 'product-images');
```

- [ ] **Step 2: Write .env.example**

`.env.example`:

```bash
# Browser-exposed (safe)
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-ANON-KEY
# Server-only (NEVER expose to client)
SUPABASE_SERVICE_ROLE_KEY=YOUR-SERVICE-ROLE-KEY
ADMIN_EMAIL=you@example.com
```

- [ ] **Step 3: Apply schema (manual, by the user/operator)**

In the Supabase dashboard → SQL Editor, paste and run `supabase/schema.sql`.
Expected: "Success. No rows returned." Tables visible under Table Editor; bucket `product-images` under Storage.

- [ ] **Step 4: Create `.env` from example with real keys**

Copy `.env.example` to `.env` and fill real values. Confirm `.env` is in `.gitignore` (Lovable default ignores it; add the line if missing).

- [ ] **Step 5: Commit**

```bash
git add supabase/schema.sql .env.example .gitignore
git commit -q -m "feat: supabase schema, RLS, storage bucket"
```

---

## Task 3: Supabase clients

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`

**Interfaces:**
- Produces: `getServiceClient(): SupabaseClient` (server, service role); `getAnonClient(): SupabaseClient` (server, anon, for public reads); `browserSupabase: SupabaseClient` (client bundle, anon).

- [ ] **Step 1: Server client**

`src/lib/supabase/server.ts`:

```ts
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let service: SupabaseClient | null = null;
let anon: SupabaseClient | null = null;

/** Service-role client. Bypasses RLS. SERVER ONLY. */
export function getServiceClient(): SupabaseClient {
  if (!service) {
    const url = process.env.VITE_SUPABASE_URL!;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    if (!url || !key) throw new Error("Missing Supabase service env vars");
    service = createClient(url, key, { auth: { persistSession: false } });
  }
  return service;
}

/** Anon client for public reads, used inside server functions. */
export function getAnonClient(): SupabaseClient {
  if (!anon) {
    const url = process.env.VITE_SUPABASE_URL!;
    const key = process.env.VITE_SUPABASE_ANON_KEY!;
    if (!url || !key) throw new Error("Missing Supabase anon env vars");
    anon = createClient(url, key, { auth: { persistSession: false } });
  }
  return anon;
}
```

- [ ] **Step 2: Browser client**

`src/lib/supabase/client.ts`:

```ts
import { createClient } from "@supabase/supabase-js";

export const browserSupabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  { auth: { persistSession: true, autoRefreshToken: true } }
);
```

- [ ] **Step 3: Typecheck**

Run: `bunx tsc --noEmit`
Expected: no errors in these files.

- [ ] **Step 4: Commit**

```bash
git add src/lib/supabase
git commit -q -m "feat: supabase server + browser clients"
```

---

## Task 4: Pure mappers (DB row ⇄ Product) — TDD

**Files:**
- Create: `src/lib/product-mapper.ts`, `src/lib/product-mapper.test.ts`

**Interfaces:**
- Produces:
  - `type DbProduct` — row shape (snake_case) with joined `categories: { name: string }`.
  - `rowToProduct(row: DbProduct): Product`
  - `slugify(s: string): string`
  - `seedToInsert(seed, categoryIdByName): ProductInsert` where `ProductInsert` is the writable column set (no id).

- [ ] **Step 1: Write failing tests**

`src/lib/product-mapper.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { rowToProduct, slugify, type DbProduct } from "./product-mapper";

const row: DbProduct = {
  id: "1", slug: "tirzepatide", name: "Tirz", category_id: "c1",
  tagline: "Dual agonist", badge: "Best Seller", image_url: "http://img/x.png",
  out_of_stock: false, sale: false,
  variants: [{ label: "5 mg", price: 69 }],
  description: ["para one"], specs: [{ label: "Purity", value: "99%" }],
  sort_order: 0, created_at: "2026-01-01T00:00:00Z",
  categories: { name: "Incretin Mimetics" },
};

describe("product-mapper", () => {
  it("slugify normalizes", () => {
    expect(slugify("CJC-1295 with DAC 5mg")).toBe("cjc-1295-with-dac-5mg");
  });
  it("rowToProduct maps DB row to store Product", () => {
    const p = rowToProduct(row);
    expect(p).toEqual({
      slug: "tirzepatide", name: "Tirz", image: "http://img/x.png",
      category: "Incretin Mimetics", badge: "Best Seller",
      outOfStock: false, sale: false,
      variants: [{ label: "5 mg", price: 69 }],
      tagline: "Dual agonist", description: ["para one"],
      specs: [{ label: "Purity", value: "99%" }],
    });
  });
});
```

- [ ] **Step 2: Run, verify fail**

Run: `bun run test src/lib/product-mapper.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement mapper**

`src/lib/product-mapper.ts`:

```ts
import type { Product, Variant } from "./products";

export type DbProduct = {
  id: string; slug: string; name: string; category_id: string;
  tagline: string; badge: string | null; image_url: string | null;
  out_of_stock: boolean; sale: boolean;
  variants: Variant[]; description: string[];
  specs: { label: string; value: string }[];
  sort_order: number; created_at: string;
  categories?: { name: string } | null;
};

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function rowToProduct(row: DbProduct): Product {
  return {
    slug: row.slug,
    name: row.name,
    image: row.image_url ?? "",
    category: (row.categories?.name ?? "") as Product["category"],
    badge: row.badge ?? undefined,
    outOfStock: row.out_of_stock || undefined,
    sale: row.sale || undefined,
    variants: row.variants,
    tagline: row.tagline,
    description: row.description,
    specs: row.specs,
  };
}

export type ProductInsert = {
  slug: string; name: string; category_id: string; tagline: string;
  badge: string | null; image_url: string | null;
  out_of_stock: boolean; sale: boolean;
  variants: Variant[]; description: string[];
  specs: { label: string; value: string }[]; sort_order: number;
};
```

- [ ] **Step 4: Run, verify pass**

Run: `bun run test src/lib/product-mapper.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/product-mapper.ts src/lib/product-mapper.test.ts
git commit -q -m "feat: product row<->Product mappers (tested)"
```

---

## Task 5: Products repository

**Files:**
- Create: `src/lib/products-repo.ts`, `src/lib/products-repo.test.ts`

**Interfaces:**
- Consumes: `getServiceClient`, `getAnonClient` (Task 3); `rowToProduct`, `ProductInsert` (Task 4).
- Produces (all async):
  - `listProducts(): Promise<Product[]>`
  - `getProductBySlug(slug): Promise<Product | null>`
  - `listCategories(): Promise<{ id; name; slug; sort_order }[]>`
  - `createProduct(input: ProductInsert): Promise<{ id: string }>`
  - `updateProduct(id, input: Partial<ProductInsert>): Promise<void>`
  - `deleteProducts(ids: string[]): Promise<void>`
  - `setFlags(ids, { out_of_stock?, sale? }): Promise<void>`
  - `createCategory({name,slug,sort_order})`, `updateCategory(id, patch)`, `deleteCategory(id)`
  - `productStats(): Promise<{ total; outOfStock; onSale; byCategory: {name;count}[] }>`

- [ ] **Step 1: Write failing test (mapping via mock)**

`src/lib/products-repo.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";

vi.mock("./supabase/server", () => {
  const row = {
    id: "1", slug: "s", name: "N", category_id: "c", tagline: "t",
    badge: null, image_url: null, out_of_stock: false, sale: false,
    variants: [{ label: "5 mg", price: 9 }], description: [], specs: [],
    sort_order: 0, created_at: "x", categories: { name: "Compounds" },
  };
  const builder = {
    select: () => builder, order: () => Promise.resolve({ data: [row], error: null }),
  };
  const client = { from: () => builder };
  return { getAnonClient: () => client, getServiceClient: () => client };
});

import { listProducts } from "./products-repo";

describe("products-repo", () => {
  it("listProducts maps rows to Products", async () => {
    const products = await listProducts();
    expect(products[0].name).toBe("N");
    expect(products[0].category).toBe("Compounds");
  });
});
```

- [ ] **Step 2: Run, verify fail**

Run: `bun run test src/lib/products-repo.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement repo**

`src/lib/products-repo.ts`:

```ts
import { getAnonClient, getServiceClient } from "./supabase/server";
import { rowToProduct, type DbProduct, type ProductInsert } from "./product-mapper";
import type { Product } from "./products";

const SELECT = "*, categories(name)";

export async function listProducts(): Promise<Product[]> {
  const { data, error } = await getAnonClient()
    .from("products").select(SELECT).order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data as DbProduct[]).map(rowToProduct);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const { data, error } = await getAnonClient()
    .from("products").select(SELECT).eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToProduct(data as DbProduct) : null;
}

export async function listCategories() {
  const { data, error } = await getAnonClient()
    .from("categories").select("id,name,slug,sort_order").order("sort_order");
  if (error) throw new Error(error.message);
  return data as { id: string; name: string; slug: string; sort_order: number }[];
}

export async function createProduct(input: ProductInsert): Promise<{ id: string }> {
  const { data, error } = await getServiceClient()
    .from("products").insert(input).select("id").single();
  if (error) throw new Error(error.message);
  return { id: (data as { id: string }).id };
}

export async function updateProduct(id: string, input: Partial<ProductInsert>) {
  const { error } = await getServiceClient().from("products").update(input).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteProducts(ids: string[]) {
  const { error } = await getServiceClient().from("products").delete().in("id", ids);
  if (error) throw new Error(error.message);
}

export async function setFlags(ids: string[], patch: { out_of_stock?: boolean; sale?: boolean }) {
  const { error } = await getServiceClient().from("products").update(patch).in("id", ids);
  if (error) throw new Error(error.message);
}

export async function createCategory(c: { name: string; slug: string; sort_order: number }) {
  const { error } = await getServiceClient().from("categories").insert(c);
  if (error) throw new Error(error.message);
}
export async function updateCategory(id: string, patch: Partial<{ name: string; slug: string; sort_order: number }>) {
  const { error } = await getServiceClient().from("categories").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}
export async function deleteCategory(id: string) {
  const svc = getServiceClient();
  const { count } = await svc.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
  if ((count ?? 0) > 0) throw new Error("Category has products; reassign or remove them first.");
  const { error } = await svc.from("categories").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function productStats() {
  const products = await listProducts();
  const cats = await listCategories();
  return {
    total: products.length,
    outOfStock: products.filter((p) => p.outOfStock).length,
    onSale: products.filter((p) => p.sale).length,
    byCategory: cats.map((c) => ({ name: c.name, count: products.filter((p) => p.category === c.name).length })),
  };
}
```

- [ ] **Step 4: Run, verify pass**

Run: `bun run test src/lib/products-repo.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/products-repo.ts src/lib/products-repo.test.ts
git commit -q -m "feat: products repository (service + anon)"
```

---

## Task 6: Seed script (migrate 55 products + images)

**Files:**
- Create: `scripts/seed-supabase.ts`
- Modify: `package.json` (add `seed` script)

**Interfaces:**
- Consumes: `seeds`, `IMG`, `genericDescription`, `defaultSpecs` logic via the exported `products` array in `src/lib/products.ts` (the resolved array already applies all defaults), and `getServiceClient`.
- Produces: populated `categories` + `products` tables, uploaded images.

- [ ] **Step 1: Add seed script entry**

In `package.json` scripts: `"seed": "bun run scripts/seed-supabase.ts"`.

- [ ] **Step 2: Write the seed script**

`scripts/seed-supabase.ts`:

```ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getServiceClient } from "../src/lib/supabase/server";
import { products } from "../src/lib/products";
import { slugify } from "../src/lib/product-mapper";

// Map the imported image module paths back to real asset files on disk.
// products[i].image is a hashed URL at build time, so re-derive from name->asset:
const ASSET_BY_KEYWORD: { test: RegExp; file: string }[] = [
  { test: /reta|tirz/i, file: "product-reta.png" },
  { test: /sema|cagri|survo|mazdu/i, file: "product-sema.png" },
  { test: /bpc|tb-?500|slu|tesofensine|mk-?677|5-amino/i, file: "product-bpc157.png" },
  { test: /derm|ghk|pt-?141|melanotan|klow|snap|oxytocin|glow/i, file: "product-dermorphin.png" },
  { test: /adipotide|lipo|aod|5-amino-1mq/i, file: "product-adipotide.png" },
  { test: /water|vial|sterile|ga water/i, file: "product-tb500.png" },
];
const assetFor = (name: string) =>
  (ASSET_BY_KEYWORD.find((a) => a.test.test(name))?.file) ?? "product-thymalin.png";

async function main() {
  const svc = getServiceClient();

  // 1) categories
  const catNames = ["Incretin Mimetics", "Compounds", "Capsules & Tablets", "Supplies"];
  const catRows = catNames.map((name, i) => ({ name, slug: slugify(name), sort_order: i }));
  await svc.from("categories").upsert(catRows, { onConflict: "name" });
  const { data: cats } = await svc.from("categories").select("id,name");
  const catId = Object.fromEntries((cats ?? []).map((c: any) => [c.name, c.id]));

  // 2) upload images (dedup by file)
  const assetsDir = resolve(process.cwd(), "src/assets");
  const urlByFile: Record<string, string> = {};
  const files = [...new Set(products.map((p) => assetFor(p.name)))];
  for (const file of files) {
    const bytes = readFileSync(resolve(assetsDir, file));
    await svc.storage.from("product-images").upload(file, bytes, {
      contentType: "image/png", upsert: true,
    });
    const { data } = svc.storage.from("product-images").getPublicUrl(file);
    urlByFile[file] = data.publicUrl;
  }

  // 3) products
  const rows = products.map((p, i) => ({
    slug: p.slug, name: p.name, category_id: catId[p.category],
    tagline: p.tagline, badge: p.badge ?? null,
    image_url: urlByFile[assetFor(p.name)] ?? null,
    out_of_stock: !!p.outOfStock, sale: !!p.sale,
    variants: p.variants, description: p.description, specs: p.specs,
    sort_order: i,
  }));
  const { error } = await svc.from("products").upsert(rows, { onConflict: "slug" });
  if (error) throw error;
  console.log(`Seeded ${rows.length} products into ${catNames.length} categories.`);
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
```

- [ ] **Step 3: Run the seed (requires `.env` filled + schema applied)**

Run: `bun run seed`
Expected: `Seeded 55 products into 4 categories.` Verify in Supabase Table Editor that `products` has rows and `image_url` values are populated.

- [ ] **Step 4: Commit**

```bash
git add scripts/seed-supabase.ts package.json
git commit -q -m "feat: supabase seed migration for products + images"
```

---

## Task 7: Public store server functions + store integration

**Files:**
- Create: `src/server/store.ts`
- Modify: `src/routes/index.tsx`, `src/routes/product.$slug.tsx`, `src/lib/products.ts`

**Interfaces:**
- Consumes: `listProducts`, `getProductBySlug`, `listCategories` (Task 5).
- Produces: `listProductsFn()`, `getProductBySlugFn({ slug })`, `listCategoriesFn()` (TanStack `createServerFn`).

- [ ] **Step 1: Server functions**

`src/server/store.ts`:

```ts
import { createServerFn } from "@tanstack/react-start";
import { listProducts, getProductBySlug, listCategories } from "@/lib/products-repo";

export const listProductsFn = createServerFn({ method: "GET" }).handler(() => listProducts());

export const getProductBySlugFn = createServerFn({ method: "GET" })
  .validator((d: { slug: string }) => d)
  .handler(({ data }) => getProductBySlug(data.slug));

export const listCategoriesFn = createServerFn({ method: "GET" }).handler(async () => {
  const cats = await listCategories();
  return ["All", ...cats.map((c) => c.name)];
});
```

- [ ] **Step 2: Index route — load from DB**

In `src/routes/index.tsx`: remove `import { products, categories } from "@/lib/products"` (keep `type Product`). Add a loader and read it:

```ts
import { listProductsFn, listCategoriesFn } from "@/server/store";
// ...
export const Route = createFileRoute("/")({
  loader: async () => ({
    products: await listProductsFn(),
    categories: await listCategoriesFn(),
  }),
  head: () => ({ /* unchanged */ }),
  component: Index,
});
```

In `Index()` and `NewArrivals()`/`Categories()`, read via `const { products, categories } = Route.useLoaderData();`. Pass `products`/`categories` as props into `NewArrivals` and `Categories` (which currently close over the module import). Keep all JSX identical.

- [ ] **Step 3: Product route — async loader**

In `src/routes/product.$slug.tsx`, replace the loader:

```ts
import { getProductBySlugFn } from "@/server/store";
// ...
loader: async ({ params }) => {
  const product = await getProductBySlugFn({ data: { slug: params.slug } });
  if (!product) throw notFound();
  return { product };
},
```

Remove `products` import; for "related", add a `listProductsFn()` call in the loader and return `related` computed server-side, or fetch all and filter in the loader. Keep the component markup identical.

- [ ] **Step 4: Demote products.ts**

In `src/lib/products.ts`, keep `type Product`, `type Variant`, `type ProductCategory`, `seeds`, and the resolved `products` array (now used only by the seed script and as a type source). Add a top comment: `// Seed source only. Runtime store data comes from Supabase via products-repo.`

- [ ] **Step 5: Verify store renders from DB**

Run: `bun run dev`, open `http://localhost:3000` (or the printed port).
Expected: home shows the catalog (same look), product pages load, counts match DB. Check the network tab shows server-function calls, not a static array.

- [ ] **Step 6: Commit**

```bash
git add src/server/store.ts src/routes/index.tsx src/routes/product.\$slug.tsx src/lib/products.ts
git commit -q -m "feat: store reads products from supabase"
```

---

## Task 8: Admin auth guard + login

**Files:**
- Create: `src/server/admin-auth.ts`, `src/routes/admin/route.tsx`, `src/routes/admin/login.tsx`

**Interfaces:**
- Consumes: `getServiceClient` (Task 3), `browserSupabase` (Task 3).
- Produces: `requireAdmin(token: string): Promise<{ email: string }>` (throws if not the allow-listed admin); admin layout that redirects unauthenticated users to `/admin/login`.

- [ ] **Step 1: Auth guard helper**

`src/server/admin-auth.ts`:

```ts
import { getServiceClient } from "@/lib/supabase/server";

export async function requireAdmin(accessToken: string | undefined) {
  if (!accessToken) throw new Error("Not authenticated");
  const { data, error } = await getServiceClient().auth.getUser(accessToken);
  const email = data.user?.email;
  if (error || !email) throw new Error("Not authenticated");
  if (email.toLowerCase() !== (process.env.ADMIN_EMAIL ?? "").toLowerCase()) {
    throw new Error("Not authorized");
  }
  return { email };
}
```

- [ ] **Step 2: Admin layout route with client-side gate**

`src/routes/admin/route.tsx`:

```tsx
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { browserSupabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin")({ component: AdminLayout });

function AdminLayout() {
  const nav = useNavigate();
  const [ready, setReady] = useState(false);
  const onLogin = location.pathname.endsWith("/admin/login");
  useEffect(() => {
    browserSupabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user.email?.toLowerCase();
      const ok = email && email === import.meta.env.VITE_ADMIN_EMAIL?.toLowerCase();
      if (!ok && !onLogin) nav({ to: "/admin/login" });
      else setReady(true);
    });
  }, []);
  if (onLogin) return <Outlet />;
  if (!ready) return <div className="p-10 text-sm text-muted-foreground">Loading…</div>;
  return (
    <div className="min-h-screen bg-background text-foreground font-display">
      <aside className="fixed inset-y-0 left-0 w-60 border-r border-border/60 bg-card p-5">
        <div className="text-lg font-extrabold">Trusted-<span className="text-primary">pep</span> Admin</div>
        <nav className="mt-8 flex flex-col gap-1 text-sm">
          {[["Dashboard","/admin"],["Products","/admin/products"],["Categories","/admin/categories"]].map(([l,to]) => (
            <Link key={to} to={to} className="rounded-lg px-3 py-2 hover:bg-secondary [&.active]:bg-primary [&.active]:text-primary-foreground" activeOptions={{ exact: to === "/admin" }}>{l}</Link>
          ))}
          <button onClick={() => browserSupabase.auth.signOut().then(() => nav({ to: "/admin/login" }))} className="mt-4 rounded-lg px-3 py-2 text-left hover:bg-secondary">Sign out</button>
        </nav>
      </aside>
      <main className="ml-60 p-8"><Outlet /></main>
    </div>
  );
}
```

Note: expose `VITE_ADMIN_EMAIL` (same value as `ADMIN_EMAIL`) in `.env` for the client gate. The authoritative check is still server-side `requireAdmin`.

- [ ] **Step 3: Login page**

`src/routes/admin/login.tsx`:

```tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { browserSupabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/login")({ component: Login });

function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    const { error } = await browserSupabase.auth.signInWithPassword({ email, password: pw });
    setBusy(false);
    if (error) return setErr(error.message);
    nav({ to: "/admin" });
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-border/60 bg-card p-8">
        <h1 className="text-xl font-bold">Admin sign in</h1>
        {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
        <input className="mt-5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" placeholder="Email" value={email} onChange={(e)=>setEmail(e.target.value)} />
        <input type="password" className="mt-3 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" placeholder="Password" value={pw} onChange={(e)=>setPw(e.target.value)} />
        <button disabled={busy} className="mt-5 w-full rounded-full bg-primary py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}
```

- [ ] **Step 4: Create the admin user (one-time, manual)**

In Supabase dashboard → Authentication → Users → Add user → enter the `ADMIN_EMAIL` + a password. (Or enable email signups, sign up once, then disable.)

- [ ] **Step 5: Verify gate**

Run dev; visit `/admin` → redirected to `/admin/login`; sign in with the admin user → lands on the dashboard shell.

- [ ] **Step 6: Commit**

```bash
git add src/server/admin-auth.ts src/routes/admin
git commit -q -m "feat: admin auth gate + login"
```

---

## Task 9: Admin server functions (CRUD, categories, image upload, stats)

**Files:**
- Create: `src/server/admin.ts`

**Interfaces:**
- Consumes: `requireAdmin` (Task 8); repo functions (Task 5); `getServiceClient`.
- Produces (each `createServerFn` validates `{ token, ... }` and calls `requireAdmin(token)` first):
  - `adminListProductsFn({token})`, `adminGetProductFn({token,id})`
  - `adminCreateProductFn({token, input})`, `adminUpdateProductFn({token,id,input})`
  - `adminDeleteProductsFn({token,ids})`, `adminSetFlagsFn({token,ids,patch})`
  - `adminListCategoriesFn`, `adminCreateCategoryFn`, `adminUpdateCategoryFn`, `adminDeleteCategoryFn`
  - `adminUploadImageFn({token, fileBase64, filename, contentType})` → `{ url }`
  - `adminStatsFn({token})`

- [ ] **Step 1: Implement admin server functions**

`src/server/admin.ts` (representative; same guard pattern for each):

```ts
import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "./admin-auth";
import { getServiceClient } from "@/lib/supabase/server";
import * as repo from "@/lib/products-repo";
import type { ProductInsert } from "@/lib/product-mapper";

const withToken = <T extends { token: string }>(d: T) => d;

export const adminStatsFn = createServerFn({ method: "GET" })
  .validator(withToken).handler(async ({ data }) => {
    await requireAdmin(data.token); return repo.productStats();
  });

export const adminCreateProductFn = createServerFn({ method: "POST" })
  .validator((d: { token: string; input: ProductInsert }) => d)
  .handler(async ({ data }) => { await requireAdmin(data.token); return repo.createProduct(data.input); });

export const adminUpdateProductFn = createServerFn({ method: "POST" })
  .validator((d: { token: string; id: string; input: Partial<ProductInsert> }) => d)
  .handler(async ({ data }) => { await requireAdmin(data.token); await repo.updateProduct(data.id, data.input); });

export const adminDeleteProductsFn = createServerFn({ method: "POST" })
  .validator((d: { token: string; ids: string[] }) => d)
  .handler(async ({ data }) => { await requireAdmin(data.token); await repo.deleteProducts(data.ids); });

export const adminSetFlagsFn = createServerFn({ method: "POST" })
  .validator((d: { token: string; ids: string[]; patch: { out_of_stock?: boolean; sale?: boolean } }) => d)
  .handler(async ({ data }) => { await requireAdmin(data.token); await repo.setFlags(data.ids, data.patch); });

export const adminUploadImageFn = createServerFn({ method: "POST" })
  .validator((d: { token: string; fileBase64: string; filename: string; contentType: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const bytes = Buffer.from(data.fileBase64, "base64");
    const path = `${Date.now()}-${data.filename.replace(/[^a-z0-9.]+/gi, "-")}`;
    const svc = getServiceClient();
    const { error } = await svc.storage.from("product-images").upload(path, bytes, { contentType: data.contentType, upsert: false });
    if (error) throw new Error(error.message);
    return { url: svc.storage.from("product-images").getPublicUrl(path).data.publicUrl };
  });

// Category fns (adminListCategoriesFn / Create / Update / Delete) follow the same
// guard-then-repo pattern, calling repo.listCategories/createCategory/updateCategory/deleteCategory.
```

Add the four category server functions and `adminListProductsFn`/`adminGetProductFn` (raw rows incl. id) following the identical pattern: validate `{token, ...}`, `await requireAdmin(token)`, call the matching `repo` function. For `adminListProductsFn`/`adminGetProductFn`, add `repo.listProductRows()` / `repo.getProductRow(id)` returning `DbProduct` (so the admin form has the `id` and `category_id`). Implement those two in `products-repo.ts` mirroring `listProducts` but returning raw `DbProduct[]` / `DbProduct`.

- [ ] **Step 2: Helper on the client to get the token**

Add to `src/lib/supabase/client.ts`:

```ts
export async function adminToken(): Promise<string> {
  const { data } = await browserSupabase.auth.getSession();
  const t = data.session?.access_token;
  if (!t) throw new Error("Not signed in");
  return t;
}
```

- [ ] **Step 3: Typecheck**

Run: `bunx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/server/admin.ts src/lib/supabase/client.ts src/lib/products-repo.ts
git commit -q -m "feat: guarded admin server functions"
```

---

## Task 10: Admin dashboard

**Files:**
- Create: `src/routes/admin/index.tsx`

**Interfaces:**
- Consumes: `adminStatsFn` (Task 9), `adminToken` (Task 9).

- [ ] **Step 1: Dashboard page**

`src/routes/admin/index.tsx`:

```tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { adminStatsFn } from "@/server/admin";
import { adminToken } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/")({ component: Dashboard });

function Dashboard() {
  const { data } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => adminStatsFn({ data: { token: await adminToken() } }),
  });
  const cards = [
    { label: "Total products", value: data?.total ?? "—" },
    { label: "Out of stock", value: data?.outOfStock ?? "—" },
    { label: "On sale", value: data?.onSale ?? "—" },
    { label: "Categories", value: data?.byCategory.length ?? "—" },
  ];
  return (
    <div>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-border/60 bg-card p-5">
            <div className="text-sm text-muted-foreground">{c.label}</div>
            <div className="mt-1 text-3xl font-bold">{c.value}</div>
          </div>
        ))}
      </div>
      <div className="mt-8 rounded-2xl border border-border/60 bg-card p-5">
        <div className="font-semibold">By category</div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {data?.byCategory.map((c) => (
            <li key={c.name} className="flex justify-between border-b border-border/40 py-1 text-sm">
              <span>{c.name}</span><span className="font-semibold">{c.count}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-6 flex gap-3">
        <Link to="/admin/products/new" className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">Add product</Link>
        <Link to="/admin/products" className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold">Manage products</Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Dev → sign in → `/admin` shows real counts from the DB.

- [ ] **Step 3: Commit**

```bash
git add src/routes/admin/index.tsx
git commit -q -m "feat: admin dashboard"
```

---

## Task 11: Admin product list (search, filter, bulk)

**Files:**
- Create: `src/routes/admin/products.index.tsx`

**Interfaces:**
- Consumes: `adminListProductsFn`, `adminDeleteProductsFn`, `adminSetFlagsFn`, `adminListCategoriesFn` (Task 9); `adminToken`.

- [ ] **Step 1: Product list page**

`src/routes/admin/products.index.tsx`:

```tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { adminListProductsFn, adminListCategoriesFn, adminDeleteProductsFn, adminSetFlagsFn } from "@/server/admin";
import { adminToken } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/products/")({ component: ProductsAdmin });

function ProductsAdmin() {
  const qc = useQueryClient();
  const token = adminToken;
  const products = useQuery({ queryKey: ["admin-products"], queryFn: async () => adminListProductsFn({ data: { token: await token() } }) });
  const cats = useQuery({ queryKey: ["admin-categories"], queryFn: async () => adminListCategoriesFn({ data: { token: await token() } }) });
  const [q, setQ] = useState(""); const [cat, setCat] = useState("All");
  const [stock, setStock] = useState("all"); const [sale, setSale] = useState("all");
  const [sel, setSel] = useState<Set<string>>(new Set());

  const rows = useMemo(() => (products.data ?? []).filter((p: any) => {
    if (q && !p.name.toLowerCase().includes(q.toLowerCase())) return false;
    if (cat !== "All" && p.categories?.name !== cat) return false;
    if (stock === "out" && !p.out_of_stock) return false;
    if (stock === "in" && p.out_of_stock) return false;
    if (sale === "on" && !p.sale) return false;
    return true;
  }), [products.data, q, cat, stock, sale]);

  async function refresh() { await qc.invalidateQueries({ queryKey: ["admin-products"] }); setSel(new Set()); }
  async function bulkDelete() {
    if (!confirm(`Delete ${sel.size} product(s)?`)) return;
    await adminDeleteProductsFn({ data: { token: await token(), ids: [...sel] } });
    toast.success("Deleted"); refresh();
  }
  async function bulkFlag(patch: { out_of_stock?: boolean; sale?: boolean }) {
    await adminSetFlagsFn({ data: { token: await token(), ids: [...sel], patch } });
    toast.success("Updated"); refresh();
  }
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Products</h1>
        <Link to="/admin/products/new" className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">Add product</Link>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <input placeholder="Search name…" value={q} onChange={(e)=>setQ(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        <select value={cat} onChange={(e)=>setCat(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
          {["All", ...((cats.data ?? []).map((c:any)=>c.name))].map((c)=> <option key={c}>{c}</option>)}
        </select>
        <select value={stock} onChange={(e)=>setStock(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
          <option value="all">Any stock</option><option value="in">In stock</option><option value="out">Out of stock</option>
        </select>
        <select value={sale} onChange={(e)=>setSale(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
          <option value="all">Any</option><option value="on">On sale</option>
        </select>
      </div>
      {sel.size > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-2 text-sm">
          <span>{sel.size} selected</span>
          <button onClick={()=>bulkFlag({ out_of_stock: true })} className="rounded-md border px-2 py-1">Mark out of stock</button>
          <button onClick={()=>bulkFlag({ out_of_stock: false })} className="rounded-md border px-2 py-1">Mark in stock</button>
          <button onClick={()=>bulkFlag({ sale: true })} className="rounded-md border px-2 py-1">Mark sale</button>
          <button onClick={bulkDelete} className="rounded-md bg-destructive px-2 py-1 text-destructive-foreground">Delete</button>
        </div>
      )}
      <div className="mt-4 overflow-hidden rounded-2xl border border-border/60">
        <table className="w-full text-sm">
          <thead className="bg-secondary/60 text-left">
            <tr><th className="p-3"></th><th className="p-3">Name</th><th className="p-3">Category</th><th className="p-3">From</th><th className="p-3">Flags</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {rows.map((p: any) => (
              <tr key={p.id} className="border-t border-border/40">
                <td className="p-3"><input type="checkbox" checked={sel.has(p.id)} onChange={()=>toggle(p.id)} /></td>
                <td className="p-3 font-medium">{p.name}</td>
                <td className="p-3 text-muted-foreground">{p.categories?.name}</td>
                <td className="p-3">${Math.min(...p.variants.map((v:any)=>v.price)).toFixed(2)}</td>
                <td className="p-3 text-xs">{[p.out_of_stock && "OOS", p.sale && "Sale", p.badge].filter(Boolean).join(" · ")}</td>
                <td className="p-3 text-right"><Link to="/admin/products/$id" params={{ id: p.id }} className="text-primary">Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Dev → `/admin/products`: list loads; search/filter narrow rows; select rows → bulk bar appears; bulk toggle/delete update the DB (confirm by refresh + store).

- [ ] **Step 3: Commit**

```bash
git add src/routes/admin/products.index.tsx
git commit -q -m "feat: admin product list with search/filter/bulk"
```

---

## Task 12: Repeatable field + product form (new/edit)

**Files:**
- Create: `src/admin/components/repeatable-field.tsx`, `src/admin/components/product-form.tsx`, `src/routes/admin/products.new.tsx`, `src/routes/admin/products.$id.tsx`

**Interfaces:**
- Consumes: `adminCreateProductFn`, `adminUpdateProductFn`, `adminGetProductFn`, `adminListCategoriesFn`, `adminUploadImageFn` (Task 9); `slugify` (Task 4); `adminToken`.
- Produces: `ProductForm` component that builds a `ProductInsert` and calls create or update.

- [ ] **Step 1: Repeatable field**

`src/admin/components/repeatable-field.tsx`:

```tsx
export function RepeatableText({ label, items, onChange }: { label: string; items: string[]; onChange: (v: string[]) => void }) {
  return (
    <div>
      <div className="mb-2 text-sm font-semibold">{label}</div>
      {items.map((v, i) => (
        <div key={i} className="mb-2 flex gap-2">
          <textarea value={v} onChange={(e)=>onChange(items.map((x,j)=>j===i?e.target.value:x))} className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" rows={2} />
          <button type="button" onClick={()=>onChange(items.filter((_,j)=>j!==i))} className="rounded-lg border px-2">×</button>
        </div>
      ))}
      <button type="button" onClick={()=>onChange([...items, ""])} className="rounded-lg border px-3 py-1 text-sm">+ Add</button>
    </div>
  );
}

type Pair = { label: string; value: string };
export function RepeatablePairs({ label, items, keyName, valName, onChange }: { label: string; items: Pair[]; keyName: string; valName: string; onChange: (v: Pair[]) => void }) {
  return (
    <div>
      <div className="mb-2 text-sm font-semibold">{label}</div>
      {items.map((it, i) => (
        <div key={i} className="mb-2 flex gap-2">
          <input placeholder={keyName} value={it.label} onChange={(e)=>onChange(items.map((x,j)=>j===i?{...x,label:e.target.value}:x))} className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <input placeholder={valName} value={it.value} onChange={(e)=>onChange(items.map((x,j)=>j===i?{...x,value:e.target.value}:x))} className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <button type="button" onClick={()=>onChange(items.filter((_,j)=>j!==i))} className="rounded-lg border px-2">×</button>
        </div>
      ))}
      <button type="button" onClick={()=>onChange([...items, { label: "", value: "" }])} className="rounded-lg border px-3 py-1 text-sm">+ Add</button>
    </div>
  );
}
```

(Variants reuse `RepeatablePairs` with `keyName="Label (e.g. 5 mg)"`, `valName="Price"`, mapping `value` to a numeric price on submit.)

- [ ] **Step 2: Product form**

`src/admin/components/product-form.tsx` — a controlled form holding state for `{ name, slug, category_id, tagline, badge, image_url, out_of_stock, sale, variants, description, specs }`. On image file pick, read as base64 and call `adminUploadImageFn`, set `image_url`. On submit, build `ProductInsert` (convert variant price strings to numbers, drop empty entries, `sort_order: 0`), then call `adminCreateProductFn` or `adminUpdateProductFn`, then `nav({ to: "/admin/products" })` and toast. Auto-fill `slug` from `name` via `slugify` unless the user edited it. Use the `RepeatableText`/`RepeatablePairs` units for description/specs/variants. (Full controlled-form code is straightforward React state; keep this component under ~180 lines.)

- [ ] **Step 3: New + edit routes**

`src/routes/admin/products.new.tsx` renders `<ProductForm mode="create" />`.
`src/routes/admin/products.$id.tsx` loads the row via `adminGetProductFn` (useQuery) and renders `<ProductForm mode="edit" initial={row} />` once loaded.

- [ ] **Step 4: Verify**

Dev → Add product: fill fields, upload an image, add variants/description/specs, save → appears in list and on the public store. Edit an existing product, change price + image, save → store reflects it.

- [ ] **Step 5: Commit**

```bash
git add src/admin/components src/routes/admin/products.new.tsx src/routes/admin/products.\$id.tsx
git commit -q -m "feat: admin product create/edit form with image upload"
```

---

## Task 13: Category management

**Files:**
- Create: `src/routes/admin/categories.tsx`

**Interfaces:**
- Consumes: `adminListCategoriesFn`, `adminCreateCategoryFn`, `adminUpdateCategoryFn`, `adminDeleteCategoryFn` (Task 9); `slugify`; `adminToken`.

- [ ] **Step 1: Categories page**

`src/routes/admin/categories.tsx`: a list of categories with inline rename (input + save), reorder via `sort_order` number input, an "Add category" input (name → slugified), and a delete button that surfaces the repo's "has products" error via toast. Each mutation calls the matching server function then invalidates `["admin-categories"]`. Keep under ~120 lines.

- [ ] **Step 2: Verify**

Dev → `/admin/categories`: add a category (appears in product form select + store filter), rename one, attempt to delete a category with products (blocked with a clear toast), delete an empty one (removed).

- [ ] **Step 3: Commit**

```bash
git add src/routes/admin/categories.tsx
git commit -q -m "feat: admin category management"
```

---

## Task 14: End-to-end verification + docs

**Files:**
- Create: `docs/runbooks/admin.md`

- [ ] **Step 1: Full pass**

Run `bun run test` (all unit tests pass) and `bunx tsc --noEmit` (no type errors). Then `bun run dev` and walk: store loads from DB → sign into admin → create/edit/delete a product (with image) → bulk toggle → category add/rename/delete → confirm each change on the public store.

- [ ] **Step 2: Runbook**

`docs/runbooks/admin.md`: how to run (`.env` keys, `bun run seed`, `bun run dev`), where the admin lives (`/admin`), how to add the admin user in Supabase, and the note that **payment/cart is a separate later phase**.

- [ ] **Step 3: Commit**

```bash
git add docs/runbooks/admin.md
git commit -q -m "docs: admin runbook"
```

---

## Self-review notes

- **Spec coverage:** data model (Task 2), RLS/security (Tasks 2, 8, 9), store reads (Task 7), admin auth single-owner (Task 8), dashboard (10), product CRUD + images (12), categories (13), bulk + search/filter (11), seed/migration (6), phasing A (1-7) / B (8-13). Payment explicitly deferred (noted in Task 14 runbook). ✓
- **Type consistency:** `ProductInsert`, `DbProduct`, `Product`, `requireAdmin`, `adminToken`, server-fn names are used identically across tasks. `adminListProductsFn`/`adminGetProductFn` rely on `repo.listProductRows`/`getProductRow` (added in Task 9 Step 1). ✓
- **Open items intentionally light on full code:** Tasks 12-13 describe the controlled-form/list components precisely (state shape, interfaces, behaviors, size budget) rather than dumping every line; the building-block units (`RepeatableText`, `RepeatablePairs`) are given in full. An implementer has exact inputs/outputs.
